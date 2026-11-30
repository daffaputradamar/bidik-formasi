"use client"

import { useEffect, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { PaperPlaneRightIcon, StopIcon } from "@phosphor-icons/react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import type { Profil } from "@/lib/types"

export interface LingkupAi {
  judul: string
  ids: string[]
}

interface Pesan {
  role: "user" | "assistant"
  content: string
}

const SARAN_BANYAK = [
  "Bandingkan semuanya dan rekomendasikan 3 teratas beserta alasan dan risikonya.",
  "Mana yang persaingannya kira-kira paling ringan? Jelaskan dasar perkiraannya.",
  "Adakah persyaratan khusus yang berat atau bisa menggugurkan?",
  "Kalau prioritas utama penempatan, pilih yang mana?",
]
const SARAN_SATU = [
  "Nilai formasi ini: peluang, persaingan, penempatan, dan risikonya.",
  "Jelaskan uraian tugasnya dengan bahasa sehari-hari. Cocok untuk jurusanku?",
  "Dokumen apa saja yang perlu disiapkan dan mana yang paling merepotkan?",
]

export function AiSheet({
  lingkup,
  profil,
  onClose,
}: {
  lingkup: LingkupAi | null
  profil: Profil
  onClose: () => void
}) {
  const [pesan, setPesan] = useState<Pesan[]>([])
  const [input, setInput] = useState("")
  const [sibuk, setSibuk] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const ujung = useRef<HTMLDivElement>(null)

  // Komponen ini di-remount (lewat `key`) tiap lingkup berganti, jadi percakapan
  // selalu mulai kosong; permintaan yang masih berjalan dibatalkan saat dilepas.
  useEffect(() => () => abort.current?.abort(), [])

  useEffect(() => {
    ujung.current?.scrollIntoView({ block: "end" })
  }, [pesan])

  async function kirim(teks: string) {
    const pertanyaan = teks.trim()
    if (!pertanyaan || sibuk || !lingkup) return
    const riwayat = pesan
    setPesan([...riwayat, { role: "user", content: pertanyaan }, { role: "assistant", content: "" }])
    setInput("")
    setSibuk(true)
    const ac = new AbortController()
    abort.current = ac

    const tulis = (isi: string) =>
      setPesan((p) => [...p.slice(0, -1), { role: "assistant", content: isi }])

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pertanyaan, ids: lingkup.ids, profil, riwayat }),
        signal: ac.signal,
      })
      if (!res.ok || !res.body) {
        tulis(`**Gagal:** ${(await res.text()) || `server membalas ${res.status}`}`)
        return
      }
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let isi = ""
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        isi += dec.decode(value, { stream: true })
        tulis(isi)
      }
      if (!isi.trim()) tulis("_AI tidak mengembalikan jawaban._")
    } catch (e) {
      if ((e as Error).name !== "AbortError") tulis(`**Gagal:** ${(e as Error).message}`)
    } finally {
      setSibuk(false)
    }
  }

  const saran = lingkup && lingkup.ids.length > 1 ? SARAN_BANYAK : SARAN_SATU

  return (
    <Sheet open={lingkup != null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle className="text-xl font-bold">Pendapat AI</SheetTitle>
          <SheetDescription>{lingkup?.judul}</SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4">
          {pesan.length === 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground">
                AI membaca rincian formasi yang kamu pilih (jumlah kursi, jurusan, tugas, dan persyaratan) beserta
                data dirimu, lalu memberi pendapat. Pilih pertanyaan di bawah atau tulis sendiri.
              </p>
              {saran.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => kirim(s)}
                  className="rounded-xl border bg-card p-3 text-left text-sm font-medium transition-colors hover:border-primary hover:bg-secondary"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {pesan.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="ml-8 self-end rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm text-primary-foreground">
                {m.content}
              </div>
            ) : (
              <div key={i} className={cn("md text-sm", !m.content && "text-muted-foreground")}>
                {m.content ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                ) : (
                  <span className="flex items-center gap-2">
                    <Spinner /> Sedang membaca dan menimbang…
                  </span>
                )}
              </div>
            ),
          )}
          <div ref={ujung} />
        </div>

        <form
          className="flex items-end gap-2 border-t p-4"
          onSubmit={(e) => {
            e.preventDefault()
            kirim(input)
          }}
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                kirim(input)
              }
            }}
            placeholder="Tanyakan apa saja tentang formasi ini…"
            className="max-h-40 min-h-9"
          />
          {sibuk ? (
            <Button type="button" variant="outline" size="icon" onClick={() => abort.current?.abort()} aria-label="Hentikan">
              <StopIcon weight="fill" />
            </Button>
          ) : (
            <Button type="submit" size="icon" disabled={!input.trim()} aria-label="Kirim">
              <PaperPlaneRightIcon weight="fill" />
            </Button>
          )}
        </form>
      </SheetContent>
    </Sheet>
  )
}
