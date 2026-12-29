"use client"

import { GraduationCapIcon, IdentificationCardIcon, MapPinIcon, TranslateIcon, UsersThreeIcon, ScalesIcon, WalletIcon, CaretRightIcon, UserListIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { TombolSimpan } from "./kolom"
import { cn, rapi, rapiIpk, rentangGaji } from "@/lib/utils"
import { rapiPelamar } from "@/lib/pelamar"
import { WARNA_NADA, labelPeluang, labelSaingan } from "@/lib/skor"
import type { Baris } from "@/lib/nilai"
import type { SyaratAkreditasi } from "@/lib/akreditasi"
import { teksMinimal } from "@/lib/aturan"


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

/** Teks singkat syarat akreditasi untuk kartu dan panel detail. */
export const TEKS_AKREDITASI: Record<SyaratAkreditasi, { judul: string; rinci: string }> = {
  unggul: { judul: "A / Unggul + cum laude", rinci: "kampus dan prodi" },
  bukti: { judul: "Wajib bukti akreditasi", rinci: "nilai minimal di pengumuman instansi" },
  tidak: { judul: "Tidak diminta", rinci: "tidak ada dokumen akreditasi" },
}

function SyaratKartu({ f }: { f: Baris }) {
  const k = f.ketentuan[0]
  const nada = (ok: boolean | null) => cn(ok === false && "text-destructive", ok && "text-good")
  const portalLebihKetat = f.ak === "unggul"
  const min = k && !portalLebihKetat ? teksMinimal(k) : null
  return (
    <span>
      Akreditasi <b className={nada(f.cocokAkreditasi)}>{min ?? TEKS_AKREDITASI[f.ak].judul}</b>
      {!min && <span className="text-muted-foreground"> · {TEKS_AKREDITASI[f.ak].rinci}</span>}
      {k?.ipkMin != null && (
        <>
          {" "}
          · IPK min. <b className={nada(f.cocokIpk)}>{rapiIpk(k.ipkMin)}</b>
        </>
      )}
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
  const s = labelSaingan(f)
  const peringatan = [
    !f.cocokJurusan && "Jurusanmu tidak termasuk",
    f.cocokUsia === false && "Usiamu di luar batas usia",
    f.cocokAkreditasi === false && "Akreditasi atau predikat lulusmu belum memenuhi",
    f.cocokIpk === false && "IPK-mu di bawah minimal",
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
        <TombolSimpan
          disimpan={disimpan}
          onUbah={onSimpan}
          nama={`${rapi(f.jabatan)} di ${rapi(f.unit || f.lokasi)}`}
          className="-mt-2 -mr-2"
        />
      </div>

      <Button variant="plain" onClick={onBuka} className="mt-2 flex flex-1 flex-col items-stretch">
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
          {f.pelamar && (
            <li className="flex items-center gap-2">
              <UserListIcon weight="duotone" className="size-[18px] shrink-0 text-muted-foreground" />
              <span>
                <b>{rapiPelamar(f.pelamar).submit} orang</b> sudah submit di instansi ini
                <span className="text-muted-foreground"> · {rapiPelamar(f.pelamar).perKursi} per kursi</span>
              </span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <IdentificationCardIcon weight="duotone" className="size-[18px] shrink-0 text-muted-foreground" />
            <span>
              Usia{" "}
              <b className={cn(f.cocokUsia === false && "text-destructive")}>
                {f.usiaMin ?? "?"}–{f.usiaMax ?? "?"} tahun
              </b>
              {f.jenjang.length > 0 && <span className="text-muted-foreground"> · {f.jenjang.join(" / ")}</span>}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <GraduationCapIcon
              weight="duotone"
              className={cn(
                "size-[18px] shrink-0",
                f.cocokAkreditasi === false || f.cocokIpk === false
                  ? "text-destructive"
                  : f.cocokAkreditasi || f.cocokIpk
                    ? "text-good"
                    : "text-muted-foreground",
              )}
            />
            <SyaratKartu f={f} />
          </li>
          {(f.gajiMin != null || f.gajiMax != null) && (
            <li className="flex items-center gap-2">
              <WalletIcon weight="duotone" className="size-[18px] shrink-0 text-muted-foreground" />
              <span>{rentangGaji(f.gajiMin, f.gajiMax)} / bulan</span>
            </li>
          )}
        </ul>

        {(f.tanda.length > 0 || f.pengadaan !== "CPNS") && (
          <ul aria-label="Syarat khusus" className="mt-3 flex flex-wrap gap-1.5">
            {f.pengadaan !== "CPNS" && (
              <li className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{f.pengadaan}</li>
            )}
            {f.tanda.map((t) => (
              <li
                key={t}
                className={cn(
                  "flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                  /TOEFL|bahasa/i.test(t) ? "bg-fair-soft text-fair" : "bg-muted text-foreground",
                )}
              >
                {/TOEFL|bahasa/i.test(t) && <TranslateIcon weight="bold" className="size-3.5" />}
                {t}
              </li>
            ))}
          </ul>
        )}

        {peringatan.length > 0 && (
          <p className="mt-3 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive">
            {peringatan.join(" · ")}
          </p>
        )}

        <span className="mt-auto flex items-center gap-1 pt-3 text-sm font-semibold text-primary">
          Lihat selengkapnya <CaretRightIcon weight="bold" className="size-3.5" />
        </span>
      </Button>
    </article>
  )
}
