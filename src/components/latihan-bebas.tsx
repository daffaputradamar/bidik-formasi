"use client"

import { useState } from "react"
import { ListChecksIcon, PlusIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import {
  CETAK_BIRU,
  INFO_SUBTES,
  MAKS_SOAL_BEBAS,
  MAKS_SOAL_BEBAS_ASPEK,
  SOAL_BEBAS_BAWAAN,
  SUBTES,
  durasiSoal,
  type PilihanBebas,
} from "@/lib/latihan"
import { GAYA_SUBTES } from "./progres-harian"

const kotak = "size-4 shrink-0 cursor-pointer accent-primary"

/** Latihan bebas: centang subtes atau aspeknya, atur jumlah soal per aspek, lalu AI menyusunnya. */
export function LatihanBebas({ sibuk, onBuat }: { sibuk: boolean; onBuat: (pilihan: PilihanBebas[]) => void }) {
  const [jumlah, setJumlah] = useState<Record<string, number>>({})
  const pilihan = CETAK_BIRU.filter((c) => c.topik in jumlah).map((c) => ({ topik: c.topik, jumlah: jumlah[c.topik] }))
  const total = pilihan.reduce((n, p) => n + p.jumlah, 0)
  const kebanyakan = total > MAKS_SOAL_BEBAS

  const centang = (topik: string[], aktif: boolean) =>
    setJumlah((j) => {
      const baru = { ...j }
      for (const t of topik) {
        if (aktif) baru[t] ??= SOAL_BEBAS_BAWAAN
        else delete baru[t]
      }
      return baru
    })

  return (
    <section aria-label="Latihan bebas" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
          <ListChecksIcon weight="duotone" className="size-6 text-primary" /> Latihan bebas
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Centang subtes atau aspek yang ingin dilatih. Tiap aspek berisi {SOAL_BEBAS_BAWAAN} soal; angkanya bisa diubah
          sampai {MAKS_SOAL_BEBAS_ASPEK}. Bukan simulasi resmi: nilainya tidak ikut grafik harian, tapi tetap masuk nilai
          per aspek.
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {SUBTES.map((s) => {
          const aspek = CETAK_BIRU.filter((c) => c.subtes === s).map((c) => c.topik)
          const dipilih = aspek.filter((t) => t in jumlah).length
          const Ikon = GAYA_SUBTES[s].ikon
          return (
            <fieldset key={s} className="flex flex-col gap-1 rounded-xl border p-3">
              <legend className="sr-only">{INFO_SUBTES[s].nama}</legend>
              <label className="flex cursor-pointer items-center gap-2 py-1 font-semibold">
                <input
                  type="checkbox"
                  className={kotak}
                  checked={dipilih === aspek.length}
                  ref={(el) => {
                    if (el) el.indeterminate = dipilih > 0 && dipilih < aspek.length
                  }}
                  onChange={(e) => centang(aspek, e.target.checked)}
                />
                <Ikon weight="duotone" className={cn("size-4", GAYA_SUBTES[s].teks)} />
                Semua {s}
              </label>
              {aspek.map((t) => (
                <div key={t} className="flex min-h-9 items-center gap-2 pl-6 text-sm">
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input type="checkbox" className={kotak} checked={t in jumlah} onChange={(e) => centang([t], e.target.checked)} />
                    {t}
                  </label>
                  {t in jumlah && (
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={`Jumlah soal ${t}`}
                        min={1}
                        max={MAKS_SOAL_BEBAS_ASPEK}
                        value={jumlah[t]}
                        onChange={(e) => {
                          const n = Math.min(MAKS_SOAL_BEBAS_ASPEK, Math.max(1, Math.round(Number(e.target.value) || 1)))
                          setJumlah((j) => ({ ...j, [t]: n }))
                        }}
                        className="h-8 w-16 rounded-lg border bg-background px-2 text-right tabular-nums text-foreground"
                      />
                      soal
                    </span>
                  )}
                </div>
              ))}
            </fieldset>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm tabular-nums", kebanyakan ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
          {total === 0
            ? "Belum ada aspek yang dipilih."
            : kebanyakan
              ? `${total} soal: paling banyak ${MAKS_SOAL_BEBAS} soal sekali latihan.`
              : `${pilihan.length} aspek · ${total} soal · ${durasiSoal(total)} menit`}
        </p>
        <Button disabled={sibuk || total === 0 || kebanyakan} onClick={() => onBuat(pilihan)}>
          {sibuk ? <Spinner /> : <PlusIcon weight="bold" />} Buat latihan bebas
        </Button>
      </div>
    </section>
  )
}
