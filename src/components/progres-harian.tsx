"use client"

import { useState } from "react"
import { BrainIcon, CheckCircleIcon, FireIcon, FlagBannerIcon, UserFocusIcon, type Icon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { INFO_SUBTES, SUBTES, durasiCakupan, type Progres, type Subtes, type TitikHarian } from "@/lib/latihan"

/** Warna dan ikon tiap subtes; warnanya hanya penanda kategori, bukan baik/buruk. */
export const GAYA_SUBTES: Record<Subtes, { ikon: Icon; teks: string; latar: string; isi: string }> = {
  TWK: { ikon: FlagBannerIcon, teks: "text-twk", latar: "bg-twk/12", isi: "bg-twk" },
  TIU: { ikon: BrainIcon, teks: "text-tiu", latar: "bg-tiu/12", isi: "bg-tiu" },
  TKP: { ikon: UserFocusIcon, teks: "text-tkp", latar: "bg-tkp/12", isi: "bg-tkp" },
}

const tglPendek = (hari: string) =>
  new Date(`${hari}T12:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })

/** Grafik yang ditampilkan memuat paling banyak sekian hari latihan terakhir. */
const HARI_TERLIHAT = 14

/** Latihan harian per subtes dan grafik nilainya dari hari ke hari. */
export function ProgresHarian({
  progres,
  sibuk,
  onLatih,
}: {
  progres: Progres
  sibuk: boolean
  onLatih: (s: Subtes) => void
}) {
  const { saran, sudahHariIni, beruntun } = progres
  return (
    <section aria-label="Progres harian" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-heading text-xl font-bold">Latihan harian</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Satu subtes sehari, misalnya TWK hari ini, TIU besok, TKP lusa. Jumlah soal dan waktunya sama dengan bagian
            itu di SKD, jadi nilainya bisa dibandingkan dari hari ke hari.
          </p>
        </div>
        {beruntun > 0 && (
          <p className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm font-semibold">
            <FireIcon weight="fill" className="text-twk" /> {beruntun} hari berturut-turut
          </p>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {SUBTES.map((s) => (
          <KartuProgres
            key={s}
            subtes={s}
            titik={progres.perSubtes[s]}
            disarankan={s === saran && sudahHariIni.length === 0}
            sudah={sudahHariIni.includes(s)}
            sibuk={sibuk}
            onLatih={() => onLatih(s)}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Grafik memakai percobaan pertama tiap tryout, termasuk bagian dari tryout SKD lengkap. Mengulang soal yang sama
        tidak dihitung karena nilainya naik tanpa kemampuan ikut naik. Garis putus-putus adalah ambang batas.
      </p>
    </section>
  )
}

function KartuProgres({
  subtes,
  titik,
  disarankan,
  sudah,
  sibuk,
  onLatih,
}: {
  subtes: Subtes
  titik: TitikHarian[]
  disarankan: boolean
  sudah: boolean
  sibuk: boolean
  onLatih: () => void
}) {
  const gaya = GAYA_SUBTES[subtes]
  const info = INFO_SUBTES[subtes]
  const Ikon = gaya.ikon
  const terlihat = titik.slice(-HARI_TERLIHAT)
  const [aktif, setAktif] = useState<number | null>(null)
  const dipilih = terlihat[aktif ?? terlihat.length - 1]
  const sebelum = terlihat[(aktif ?? terlihat.length - 1) - 1]
  const selisih = dipilih && sebelum ? dipilih.nilai - sebelum.nilai : null

  return (
    <article
      aria-label={`Progres ${subtes}`}
      className={cn("flex flex-col gap-3 rounded-2xl border p-4", disarankan && "border-primary ring-1 ring-primary")}
    >
      <header className="flex items-center gap-3">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", gaya.latar, gaya.teks)}>
          <Ikon weight="duotone" className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading leading-tight font-bold">{subtes}</p>
          <p className="text-xs text-muted-foreground">
            {info.soal} soal · {durasiCakupan(subtes)} menit
          </p>
        </div>
        {disarankan && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">Saran hari ini</span>}
        {sudah && (
          <span className="flex items-center gap-1 rounded-full bg-good-soft px-2 py-0.5 text-xs font-bold text-good">
            <CheckCircleIcon weight="fill" /> Hari ini
          </span>
        )}
      </header>

      {dipilih ? (
        <>
          <div aria-live="polite">
            <p className="font-heading text-3xl font-extrabold tabular-nums">
              {dipilih.nilai}
              <span className="text-sm font-semibold text-muted-foreground"> / {info.soal * 5}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {tglPendek(dipilih.hari)}
              {dipilih.tryout > 1 && ` · rata-rata ${dipilih.tryout} tryout`}
              {selisih !== null && (
                <b className={cn("ml-1", selisih > 0 ? "text-good" : selisih < 0 ? "text-destructive" : "text-foreground")}>
                  {selisih > 0 ? `naik ${selisih}` : selisih < 0 ? `turun ${-selisih}` : "sama"} dari {tglPendek(sebelum.hari)}
                </b>
              )}
            </p>
          </div>
          <Grafik titik={terlihat} ambang={info.ambang} warna={gaya.teks} aktif={aktif} onAktif={setAktif} subtes={subtes} />
        </>
      ) : (
        <p className="flex h-[132px] items-center justify-center rounded-xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
          Belum ada nilai {subtes}. Grafiknya muncul setelah latihan pertamamu.
        </p>
      )}

      <Button variant={disarankan ? "default" : "outline"} disabled={sibuk} onClick={onLatih}>
        {sibuk && <Spinner />} Latihan {subtes}
      </Button>
    </article>
  )
}

const W = 300
const H = 110
const PAD = { kiri: 6, kanan: 6, atas: 10, bawah: 18 }

function Grafik({
  titik,
  ambang,
  warna,
  aktif,
  onAktif,
  subtes,
}: {
  titik: TitikHarian[]
  ambang: number
  warna: string
  aktif: number | null
  onAktif: (i: number | null) => void
  subtes: Subtes
}) {
  const nilai = titik.map((t) => t.nilai)
  // Sumbu tidak dari nol: nilai SKD jarang di bawah separuh, dan dari nol garisnya jadi datar.
  const bawah = Math.max(0, Math.floor((Math.min(ambang, ...nilai) - 10) / 10) * 10)
  const atas = Math.ceil((Math.max(ambang, ...nilai) + 10) / 10) * 10
  const x = (i: number) =>
    titik.length === 1 ? W / 2 : PAD.kiri + (i * (W - PAD.kiri - PAD.kanan)) / (titik.length - 1)
  const y = (n: number) => PAD.atas + ((atas - n) * (H - PAD.atas - PAD.bawah)) / (atas - bawah)
  const garis = titik.map((t, i) => `${i ? "L" : "M"}${x(i)},${y(t.nilai)}`).join(" ")
  const terpilih = aktif ?? titik.length - 1

  function dekat(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    let i = 0
    for (let k = 1; k < titik.length; k++) if (Math.abs(x(k) - px) < Math.abs(x(i) - px)) i = k
    onAktif(i)
  }

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={cn("w-full touch-none overflow-visible", warna)}
        role="img"
        aria-label={`Nilai ${subtes} per hari, ${titik.length} hari latihan`}
        onPointerMove={dekat}
        onPointerDown={dekat}
        onPointerLeave={() => onAktif(null)}
      >
        <line x1={0} x2={W} y1={y(ambang)} y2={y(ambang)} className="stroke-muted-foreground/60" strokeDasharray="4 4" />
        <text x={W} y={y(ambang) - 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
          ambang {ambang}
        </text>
        <line x1={x(terpilih)} x2={x(terpilih)} y1={PAD.atas} y2={H - PAD.bawah} className="stroke-border" />
        {titik.length > 1 && <path d={garis} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />}
        {titik.map((t, i) => (
          <circle
            key={t.hari}
            cx={x(i)}
            cy={y(t.nilai)}
            r={i === terpilih ? 5 : 4}
            fill="currentColor"
            className="stroke-card"
            strokeWidth={2}
          />
        ))}
        <text x={x(0)} y={H - 2} textAnchor={titik.length === 1 ? "middle" : "start"} className="fill-muted-foreground text-[10px]">
          {tglPendek(titik[0].hari)}
        </text>
        {titik.length > 1 && (
          <text x={x(titik.length - 1)} y={H - 2} textAnchor="end" className="fill-muted-foreground text-[10px]">
            {tglPendek(titik.at(-1)!.hari)}
          </text>
        )}
      </svg>
      <table className="sr-only">
        <caption>Nilai {subtes} per hari</caption>
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Nilai</th>
          </tr>
        </thead>
        <tbody>
          {titik.map((t) => (
            <tr key={t.hari}>
              <td>{tglPendek(t.hari)}</td>
              <td>{t.nilai}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
