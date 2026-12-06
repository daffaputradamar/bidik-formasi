"use client"

import { useEffect, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { ArrowClockwiseIcon, ArrowSquareOutIcon, CaretRightIcon, CheckCircleIcon, MagnifyingGlassIcon, PaperPlaneRightIcon, StopIcon } from "@phosphor-icons/react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import { cn, rapi } from "@/lib/utils"
import { MAKS_RIWAYAT, pesanKeTeks, type Bagian, type KonteksAi, type Peristiwa, type Pesan } from "@/lib/ai/peristiwa"
import type { Baris } from "@/lib/nilai"
import type { Profil } from "@/lib/types"
import { PilPeluang } from "./formasi-card"
import { TombolSimpan } from "./kolom"

const SARAN_AWAL = {
  umum: [
    "Carikan 5 formasi dengan peluang terbaik untukku dari semua instansi.",
    "Formasi mana yang saingannya kira-kira paling ringan untuk jurusanku?",
    "Bandingkan pilihan terbaik di daerah pilihanku dengan yang di luar daerah.",
  ],
  satu: [
    "Nilai formasi ini: peluang, persaingan, penempatan, dan risikonya.",
    "Adakah formasi serupa dengan peluang lebih baik?",
    "Dokumen apa yang perlu disiapkan dan mana yang paling merepotkan?",
  ],
  soal: [
    "Kenapa jawabanku salah, dan bagaimana cara berpikir yang benar?",
    "Jelaskan konsep di soal ini dengan contoh lain.",
    "Beri aku satu soal latihan serupa, jawabannya di akhir.",
  ],
  banyak: [
    "Bandingkan formasi-formasi ini dan rekomendasikan 3 teratas.",
    "Mana yang persyaratannya paling berat atau bisa menggugurkan?",
    "Adakah formasi lain di luar daftar ini yang lebih layak?",
  ],
}

function terapkan(bagian: Bagian[], p: Peristiwa): Bagian[] {
  const akhir = bagian.at(-1)
  switch (p.t) {
    case "teks":
      return akhir?.jenis === "teks" ? [...bagian.slice(0, -1), { jenis: "teks", teks: akhir.teks + p.d }] : [...bagian, { jenis: "teks", teks: p.d }]
    case "langkah":
      return [...bagian, { jenis: "langkah", teks: p.d }]
    case "formasi":
      return [...bagian, { jenis: "formasi", judul: p.judul, ids: p.ids }]
    case "sumber":
      return [...bagian, { jenis: "sumber", tautan: p.d }]
    case "galat":
      return [...bagian, { jenis: "teks", teks: `\n\n**Gagal:** ${p.d}` }]
    case "saran":
      return bagian
  }
}

function KartuMini({
  f,
  disimpan,
  onSimpan,
  onBuka,
}: {
  f: Baris
  disimpan: boolean
  onSimpan: () => void
  onBuka: () => void
}) {
  return (
    <article className="flex flex-col gap-1.5 rounded-xl border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <PilPeluang total={f.skor.total} />
        <TombolSimpan disimpan={disimpan} onUbah={onSimpan} nama={`${rapi(f.jabatan)} di ${rapi(f.unit || f.lokasi)}`} className="-mt-1.5 -mr-1.5" />
      </div>
      <h4 className="font-heading leading-snug font-bold">{rapi(f.jabatan)}</h4>
      <p className="text-xs text-muted-foreground">
        {f.instansi} · {f.prov ?? "Kantor pusat / belum jelas"}
      </p>
      <p className="text-xs">
        <b>{f.jumlah.toLocaleString("id-ID")} kursi</b> · {f.semuaJurusan ? "semua jurusan" : `${f.nJurusan} jurusan`}
      </p>
      <Button variant="plain" onClick={onBuka} className="mt-auto flex items-center gap-1 self-start text-sm font-semibold text-primary">
        Lihat selengkapnya <CaretRightIcon weight="bold" className="size-3.5" />
      </Button>
    </article>
  )
}

export function AiSheet({
  open,
  konteks,
  profil,
  perId,
  disimpan,
  onSimpan,
  onBuka,
  onClose,
}: {
  open: boolean
  konteks: KonteksAi
  profil: Profil
  perId: Map<string, Baris>
  disimpan: (id: string) => boolean
  onSimpan: (id: string) => void
  onBuka: (id: string) => void
  onClose: () => void
}) {
  const [pesan, setPesan] = useState<Pesan[]>([])
  const [saran, setSaran] = useState<string[]>([])
  const [input, setInput] = useState("")
  const [sibuk, setSibuk] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const ujung = useRef<HTMLDivElement>(null)

  const layar = useLayarTerlihat(open)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    ujung.current?.scrollIntoView({ block: "end" })
  }, [pesan, layar?.tinggi])

  async function kirim(teks: string) {
    const pertanyaan = teks.trim()
    if (!pertanyaan || sibuk) return
    const riwayat = pesan
      .map((p) => ({ role: p.role, content: pesanKeTeks(p) }))
      .filter((p) => p.content)
      .slice(-MAKS_RIWAYAT)
    setPesan((p) => [...p, { role: "user", bagian: [{ jenis: "teks", teks: pertanyaan }] }, { role: "assistant", bagian: [] }])
    setSaran([])
    setInput("")
    setSibuk(true)
    const ac = new AbortController()
    abort.current = ac
    const ubahAkhir = (f: (b: Bagian[]) => Bagian[]) =>
      setPesan((p) => [...p.slice(0, -1), { role: "assistant", bagian: f(p.at(-1)!.bagian) }])

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pertanyaan, profil, riwayat, konteks }),
        signal: ac.signal,
      })
      if (!res.ok || !res.body) {
        const isi = (await res.text()) || `server membalas ${res.status}`
        ubahAkhir((b) => terapkan(b, { t: "galat", d: isi }))
        return
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let sisa = ""
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        const baris = (sisa + value).split("\n")
        sisa = baris.pop() ?? ""
        for (const b of baris.filter(Boolean)) {
          const p = JSON.parse(b) as Peristiwa
          if (p.t === "saran") setSaran(p.d)
          else ubahAkhir((x) => terapkan(x, p))
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") ubahAkhir((b) => terapkan(b, { t: "galat", d: (e as Error).message }))
    } finally {
      setSibuk(false)
    }
  }

  const mulaiBaru = () => {
    abort.current?.abort()
    setPesan([])
    setSaran([])
  }

  const awal = konteks.soal ? SARAN_AWAL.soal : konteks.fokus.length === 0 ? SARAN_AWAL.umum : konteks.fokus.length === 1 ? SARAN_AWAL.satu : SARAN_AWAL.banyak
  const tombolSaran = pesan.length === 0 ? awal : sibuk ? [] : saran

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="sm:max-w-2xl" style={layar ? { top: layar.atas, height: layar.tinggi } : undefined}>
        <SheetHeader className="flex-row items-start justify-between gap-3 pr-12">
          <div>
            <SheetTitle className="text-xl">Tanya AI</SheetTitle>
            <SheetDescription>{konteks.judul}</SheetDescription>
          </div>
          {pesan.length > 0 && (
            <Button variant="outline" size="sm" onClick={mulaiBaru}>
              <ArrowClockwiseIcon weight="bold" /> Mulai baru
            </Button>
          )}
        </SheetHeader>

        <div role="log" aria-label="Percakapan dengan AI" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-2">
          {pesan.length === 0 && konteks.soal && (
            <p className="text-muted-foreground">
              AI sudah membaca soal ini: pertanyaan, pilihan, kunci, jawabanmu, dan pembahasannya. Tanyakan bagian yang
              belum jelas, atau pilih pertanyaan di bawah.
            </p>
          )}
          {pesan.length === 0 && !konteks.soal && (
            <p className="text-muted-foreground">
              AI bisa mencari di semua {perId.size.toLocaleString("id-ID")} formasi, membaca rincian dan pengumuman
              instansinya, lalu menimbang dengan data dirimu. Pilih pertanyaan di bawah atau tulis sendiri.
            </p>
          )}

          {pesan.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="ml-8 self-end rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm text-primary-foreground">
                {m.bagian.map((b) => (b.jenis === "teks" ? b.teks : "")).join("")}
              </div>
            ) : (
              <div key={i} className="flex flex-col gap-2.5">
                {m.bagian.map((b, j) => {
                  if (b.jenis === "langkah") {
                    const jalan = sibuk && i === pesan.length - 1 && j === m.bagian.length - 1
                    return (
                      <p key={j} className="flex items-center gap-2 text-xs text-muted-foreground">
                        {jalan ? <Spinner /> : b.teks.startsWith("Mencari") ? <MagnifyingGlassIcon weight="bold" /> : <CheckCircleIcon weight="bold" />}
                        {b.teks}
                      </p>
                    )
                  }
                  if (b.jenis === "sumber") {
                    return (
                      <section key={j} aria-label="Sumber dari internet" className="flex flex-col gap-1 rounded-xl bg-muted/60 p-3 text-xs">
                        <p className="font-semibold">Sumber</p>
                        <ul className="flex flex-col gap-1">
                          {b.tautan.map((t) => (
                            <li key={t.url}>
                              <a href={t.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">
                                {t.judul} <ArrowSquareOutIcon weight="bold" className="size-3" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )
                  }
                  if (b.jenis === "formasi") {
                    const daftar = b.ids.map((id) => perId.get(id)).filter((x) => x !== undefined)
                    return (
                      <section key={j} aria-label={b.judul} className="flex flex-col gap-2">
                        <h3 className="text-sm font-bold">{b.judul}</h3>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {daftar.map((f) => (
                            <KartuMini key={f.id} f={f} disimpan={disimpan(f.id)} onSimpan={() => onSimpan(f.id)} onBuka={() => onBuka(f.id)} />
                          ))}
                        </div>
                      </section>
                    )
                  }
                  return (
                    <div key={j} className="md text-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{b.teks}</ReactMarkdown>
                    </div>
                  )
                })}
                {sibuk && i === pesan.length - 1 && m.bagian.length === 0 && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner /> Sedang berpikir…
                  </p>
                )}
              </div>
            ),
          )}

          {tombolSaran.length > 0 && (
            <div className={cn("flex flex-col gap-2", pesan.length > 0 && "items-start")}>
              {tombolSaran.map((s) => (
                <Button
                  key={s}
                  variant="outline"
                  onClick={() => kirim(s)}
                  className={cn("h-auto justify-start text-left font-medium whitespace-normal", pesan.length > 0 ? "rounded-full px-3 py-1.5 text-sm" : "p-3")}
                >
                  {s}
                </Button>
              ))}
            </div>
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
            onValueChange={setInput}
            aria-label="Pertanyaan untuk AI"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                kirim(input)
              }
            }}
            placeholder={konteks.soal ? "Tanyakan tentang soal ini…" : "Tanyakan apa saja, mis. 'carikan yang di Surabaya dengan kursi terbanyak'"}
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

/**
 * Bagian layar yang benar-benar terlihat. Di iPad dan iPhone, papan ketik menutupi bagian bawah halaman
 * tanpa memperkecil tingginya, jadi panel dipasang ke visualViewport supaya kotak tanya tetap di atas
 * papan ketik (dan bisa ditekan lama untuk menempel teks).
 */
function useLayarTerlihat(aktif: boolean) {
  const [layar, setLayar] = useState<{ atas: number; tinggi: number } | null>(null)
  useEffect(() => {
    const v = window.visualViewport
    if (!aktif || !v) return
    const ubah = () => setLayar({ atas: v.offsetTop, tinggi: v.height })
    ubah()
    v.addEventListener("resize", ubah)
    v.addEventListener("scroll", ubah)
    return () => {
      v.removeEventListener("resize", ubah)
      v.removeEventListener("scroll", ubah)
      setLayar(null)
    }
  }, [aktif])
  return layar
}
