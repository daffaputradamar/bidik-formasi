"use client"

import { createContext, useContext, useState } from "react"
import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown"
import remarkGfm from "remark-gfm"
import { CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { BAHASA_CONTOH_SOAL, bacaContohSoal } from "@/lib/ai/contoh-soal"

/** Isi blok ```soal bila `pre` ini memang blok contoh soal. */
function isiContohSoal(node: ExtraProps["node"]): string | null {
  const code = node?.children[0]
  if (code?.type !== "element" || code.tagName !== "code") return null
  const kelas = code.properties.className
  if (!Array.isArray(kelas) || !kelas.includes(`language-${BAHASA_CONTOH_SOAL}`)) return null
  return code.children.map((c) => (c.type === "text" ? c.value : "")).join("")
}

const Mengalir = createContext(false)

/** Tetap di luar render: tipe komponen yang berganti tiap render akan me-mount ulang kartu dan menghapus jawabannya. */
const KOMPONEN: Components = {
  pre({ node, children, ...rest }) {
    const isi = isiContohSoal(node)
    return isi == null ? <pre {...rest}>{children}</pre> : <KartuContohSoal isi={isi} />
  },
}

/** Jawaban AI dalam Markdown; blok ```soal digambar sebagai kartu latihan yang bisa dijawab. */
export function MarkdownAi({ teks, mengalir }: { teks: string; mengalir: boolean }) {
  return (
    <Mengalir value={mengalir}>
      <div className="md text-sm">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={KOMPONEN}>
          {teks}
        </ReactMarkdown>
      </div>
    </Mengalir>
  )
}

function KartuContohSoal({ isi }: { isi: string }) {
  const mengalir = useContext(Mengalir)
  const s = bacaContohSoal(isi)
  const [pilih, setPilih] = useState<string | null>(null)
  const bisaDijawab = s.kunci != null && s.pilihan.length >= 2

  return (
    <section aria-label="Contoh soal" className="rounded-xl border bg-card p-3">
      <div className="md">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.tanya}</ReactMarkdown>
      </div>
      <fieldset className="mt-2 flex flex-col gap-1.5" disabled={!bisaDijawab || pilih != null}>
        <legend className="sr-only">Pilihan contoh soal</legend>
        {s.pilihan.map((p) => {
          const kunci = pilih != null && p.huruf === s.kunci
          const salah = pilih === p.huruf && !kunci
          return (
            <label
              key={p.huruf}
              className={cn(
                "flex items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                pilih == null && bisaDijawab && "cursor-pointer hover:bg-muted",
                kunci && "border-good bg-good-soft",
                salah && "border-destructive bg-destructive/10",
              )}
            >
              <input type="radio" className="sr-only" checked={pilih === p.huruf} onChange={() => setPilih(p.huruf)} />
              <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold", pilih === p.huruf && "border-primary bg-primary text-primary-foreground")}>
                {p.huruf}
              </span>
              <span className="flex-1 pt-0.5 leading-snug">{p.teks}</span>
            </label>
          )
        })}
      </fieldset>
      {!bisaDijawab &&
        (mengalir ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Spinner /> Menyusun soal…
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Kunci soal ini tidak terbaca.</p>
        ))}
      {pilih != null && (
        <div role="status" className="mt-2 rounded-lg bg-muted p-2.5">
          <p className={cn("flex items-center gap-1.5 font-semibold", pilih === s.kunci ? "text-good" : "text-destructive")}>
            {pilih === s.kunci ? <CheckCircleIcon weight="fill" /> : <XCircleIcon weight="fill" />}
            {pilih === s.kunci ? "Benar." : `Belum tepat. Jawabannya ${s.kunci}.`}
          </p>
          {s.bahas && (
            <div className="md mt-1">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.bahas}</ReactMarkdown>
            </div>
          )}
          <Button variant="plain" onClick={() => setPilih(null)} className="mt-1 text-xs font-semibold text-primary">
            Coba lagi
          </Button>
        </div>
      )}
    </section>
  )
}
