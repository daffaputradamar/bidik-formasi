"use client"

import { Fragment, useState, type ReactNode } from "react"
import { ArrowDownIcon, CheckCircleIcon, LightbulbIcon, XCircleIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import type { Tabel as DataTabel } from "@/lib/latihan"
import type { Blok, Petunjuk } from "@/lib/petunjuk"

/** Teks soal dengan potongan `kutipan` yang disorot. */
export function TeksSorot({ teks, kutipan }: { teks: string; kutipan: string[] }) {
  const potong: ReactNode[] = []
  let sisa = teks
  for (;;) {
    const kena = kutipan
      .map((k) => ({ k, i: sisa.indexOf(k) }))
      .filter((x) => x.k && x.i >= 0)
      .sort((a, b) => a.i - b.i)[0]
    if (!kena) break
    potong.push(sisa.slice(0, kena.i), <mark key={potong.length} className="rounded bg-fair-soft px-0.5 text-foreground ring-1 ring-fair/50">{kena.k}</mark>)
    sisa = sisa.slice(kena.i + kena.k.length)
  }
  potong.push(sisa)
  return potong.map((x, i) => <Fragment key={i}>{x}</Fragment>)
}

/** Kutipan dari blok fokus yang sudah terbuka, untuk disorot di teks soal. */
export const kutipanTerbuka = (petunjuk: Petunjuk | undefined, terlihat: number) =>
  (petunjuk?.blok.slice(0, terlihat) ?? []).flatMap((b) => (b.jenis === "fokus" ? [b.kutipan] : []))

export function Tabel({ kolom, baris, className }: DataTabel & { className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse text-left text-sm tabular-nums">
        <thead>
          <tr>
            {kolom.map((k, i) => (
              <th key={i} scope="col" className="border-b px-2 py-1.5 font-semibold">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {baris.map((r, i) => (
            <tr key={i} className="even:bg-muted/60">
              {r.map((x, j) => (
                <td key={j} className="px-2 py-1.5 align-top">
                  {x}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Cek({ b }: { b: Extract<Blok, { jenis: "cek" }> }) {
  const [pilih, setPilih] = useState<number | null>(null)
  const tepat = pilih === b.benar
  return (
    <div>
      <p className="font-medium">{b.tanya}</p>
      <div role="group" aria-label={b.tanya} className="mt-2 flex flex-wrap gap-2">
        {b.pilihan.map((x, i) => {
          const dipilih = pilih === i
          return (
            <button
              key={i}
              type="button"
              aria-pressed={dipilih}
              disabled={pilih !== null && tepat}
              onClick={() => setPilih(i)}
              className={cn(
                "rounded-full border bg-card px-3 py-1 text-sm transition-colors hover:bg-muted disabled:cursor-default",
                dipilih && tepat && "border-good bg-good-soft text-good hover:bg-good-soft",
                dipilih && !tepat && "border-destructive bg-destructive/10 text-destructive",
                pilih !== null && tepat && !dipilih && "opacity-60",
              )}
            >
              {x}
            </button>
          )
        })}
      </div>
      {pilih !== null && (
        <p role="status" className="mt-2 flex gap-1.5 text-sm">
          {tepat ? (
            <CheckCircleIcon weight="fill" className="mt-0.5 size-4 shrink-0 text-good" />
          ) : (
            <XCircleIcon weight="fill" className="mt-0.5 size-4 shrink-0 text-destructive" />
          )}
          <span>{tepat ? b.umpan || "Tepat." : "Belum tepat, coba pilih yang lain."}</span>
        </p>
      )}
    </div>
  )
}

function IsiBlok({ b }: { b: Blok }) {
  switch (b.jenis) {
    case "fokus":
      return (
        <>
          <blockquote className="border-l-2 border-fair pl-2 italic">“{b.kutipan}”</blockquote>
          {b.isi && <p className="mt-1">{b.isi}</p>}
        </>
      )
    case "langkah":
      return <p>{b.isi}</p>
    case "tabel":
      return <Tabel kolom={b.kolom} baris={b.baris} />
    case "cek":
      return <Cek b={b} />
  }
}

/**
 * Petunjuk yang sudah dipakai: blok dibuka satu per satu, dari bantuan paling ringan.
 * `terlihat` dipegang pemanggil supaya kutipan blok fokus ikut disorot di teks soal.
 */
export function PanelPetunjuk({
  petunjuk,
  terlihat,
  onLanjut,
  poin,
}: {
  petunjuk: Petunjuk
  terlihat: number
  onLanjut?: () => void
  /** Poin paling banyak untuk soal ini setelah memakai petunjuk, misalnya "2,5". */
  poin: string
}) {
  const sisa = petunjuk.blok.length - terlihat
  return (
    <section aria-label="Petunjuk" className="mt-3 rounded-xl border border-fair/40 bg-fair-soft/50 p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <LightbulbIcon weight="fill" className="size-4 text-fair" />
        <b>Petunjuk</b>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground">poin maks. {poin}</span>
      </p>
      <ol className="mt-2 flex flex-col gap-2">
        {petunjuk.blok.slice(0, terlihat).map((b, i) => (
          <li key={i} className="flex gap-2 rounded-lg bg-card p-2.5 shadow-xs">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-fair text-[11px] font-bold text-background">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{b.judul}</p>
              <IsiBlok b={b} />
            </div>
          </li>
        ))}
      </ol>
      {sisa > 0 && onLanjut && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onLanjut}>
          <ArrowDownIcon weight="bold" /> Bantu lagi <span className="text-xs font-normal text-muted-foreground">{sisa} langkah lagi</span>
        </Button>
      )}
    </section>
  )
}

/** Tombol meminta petunjuk, keadaan menyusun, atau galatnya. */
export function MintaPetunjuk({
  onMinta,
  memuat,
  galat,
  poin,
}: {
  onMinta?: () => void
  memuat: boolean
  galat: string | null
  poin: string
}) {
  if (memuat) {
    return (
      <p role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-fair/40 bg-fair-soft/50 p-3 text-sm">
        <Spinner /> Menyiapkan petunjuk untuk soal ini…
      </p>
    )
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={!onMinta} onClick={onMinta}>
        <LightbulbIcon weight="duotone" /> {galat ? "Coba minta lagi" : "Minta petunjuk"}
        <span className="text-xs font-normal text-muted-foreground">poin maks. {poin}</span>
      </Button>
      {galat && (
        <span role="alert" className="text-xs text-destructive">
          {galat}
        </span>
      )}
    </div>
  )
}
