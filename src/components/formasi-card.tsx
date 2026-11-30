"use client"

import { HeartIcon, MapPinIcon, UsersThreeIcon, ScalesIcon, WalletIcon, CaretRightIcon } from "@phosphor-icons/react"
import { cn, rapi, rentangGaji } from "@/lib/utils"
import { WARNA_NADA, labelPeluang, labelSaingan, type RincianSkor } from "@/lib/skor"
import type { FormasiSlim } from "@/lib/types"

export interface Baris extends FormasiSlim {
  nJurusan: number
  semuaJurusan: boolean
  cocokJurusan: boolean
  cocokUsia: boolean | null
  prov: string | null
  cocokLokasi: boolean | null
  skor: RincianSkor
}

export function PilPeluang({ total, besar }: { total: number; besar?: boolean }) {
  const p = labelPeluang(total)
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full font-semibold",
        besar ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-1 text-xs",
        WARNA_NADA[p.nada].pil,
      )}
      title={`Nilai ${total} dari 100`}
    >
      <span className={cn("size-2 rounded-full", WARNA_NADA[p.nada].isi)} />
      {p.teks}
    </span>
  )
}

export function FormasiCard({
  f,
  disimpan,
  onBuka,
  onSimpan,
}: {
  f: Baris
  disimpan: boolean
  onBuka: () => void
  onSimpan: () => void
}) {
  const s = labelSaingan(f.nJurusan, f.semuaJurusan)
  const peringatan = [
    !f.cocokJurusan && "Jurusanmu tidak termasuk",
    f.cocokUsia === false && "Usiamu di luar batas",
    f.jenis !== "UMUM" && `Khusus ${rapi(f.jenis).toLowerCase()}`,
  ].filter(Boolean) as string[]

  return (
    <article
      className={cn(
        "relative flex flex-col rounded-2xl border bg-card p-4 shadow-xs transition-shadow hover:shadow-md sm:p-5",
        disimpan && "border-primary/60 ring-1 ring-primary/30",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <PilPeluang total={f.skor.total} />
        <button
          type="button"
          onClick={onSimpan}
          aria-pressed={disimpan}
          aria-label={disimpan ? "Hapus dari Pilihanku" : "Simpan ke Pilihanku"}
          title={disimpan ? "Hapus dari Pilihanku" : "Simpan ke Pilihanku"}
          className={cn(
            "-mt-1 -mr-1 rounded-full p-2 transition-colors",
            disimpan ? "text-rose-500" : "text-muted-foreground hover:bg-muted hover:text-rose-500",
          )}
        >
          <HeartIcon weight={disimpan ? "fill" : "regular"} className="size-5" />
        </button>
      </div>

      <button type="button" onClick={onBuka} className="mt-2 flex flex-1 flex-col text-left">
        <h3 className="font-heading text-lg leading-snug font-bold">{rapi(f.jabatan)}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{f.instansi}</p>

        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          <li className="flex items-start gap-2">
            <MapPinIcon weight="duotone" className={cn("mt-0.5 size-[18px] shrink-0", f.cocokLokasi ? "text-good" : "text-muted-foreground")} />
            <span className="line-clamp-2">
              {f.prov ? <b className={cn(f.cocokLokasi && "text-good")}>{f.prov}</b> : <b>Kantor pusat / belum jelas</b>}
              <span className="text-muted-foreground"> · {rapi(f.unit || f.lokasi)}</span>
            </span>
          </li>
          <li className="flex items-center gap-2">
            <UsersThreeIcon weight="duotone" className="size-[18px] shrink-0 text-muted-foreground" />
            <span>
              Dibutuhkan <b>{f.jumlah.toLocaleString("id-ID")} orang</b>
            </span>
          </li>
          <li className="flex items-center gap-2">
            <ScalesIcon weight="duotone" className={cn("size-[18px] shrink-0", WARNA_NADA[s.nada].teks)} />
            <span>
              <b className={WARNA_NADA[s.nada].teks}>{s.teks}</b>
              <span className="text-muted-foreground"> · {s.rinci}</span>
            </span>
          </li>
          {(f.gajiMin != null || f.gajiMax != null) && (
            <li className="flex items-center gap-2">
              <WalletIcon weight="duotone" className="size-[18px] shrink-0 text-muted-foreground" />
              <span>{rentangGaji(f.gajiMin, f.gajiMax)} / bulan</span>
            </li>
          )}
        </ul>

        {peringatan.length > 0 && (
          <p className="mt-3 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive">
            {peringatan.join(" · ")}
          </p>
        )}

        <span className="mt-auto flex items-center gap-1 pt-3 text-sm font-semibold text-primary">
          Lihat selengkapnya <CaretRightIcon weight="bold" className="size-3.5" />
        </span>
      </button>
    </article>
  )
}
