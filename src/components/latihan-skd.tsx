"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ArrowsLeftRightIcon,
  BankIcon,
  BookOpenTextIcon,
  CaretDownIcon,
  BriefcaseIcon,
  CalculatorIcon,
  CheckCircleIcon,
  DevicesIcon,
  ExamIcon,
  FlagIcon,
  GlobeHemisphereEastIcon,
  GridNineIcon,
  HandshakeIcon,
  ListNumbersIcon,
  MagnifyingGlassIcon,
  PeaceIcon,
  PlusIcon,
  PuzzlePieceIcon,
  ScalesIcon,
  ShapesIcon,
  ShieldCheckIcon,
  ShieldStarIcon,
  TextAaIcon,
  TimerIcon,
  TrashIcon,
  TreeStructureIcon,
  UsersThreeIcon,
  XCircleIcon,
  type Icon,
} from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { useKonfirmasi } from "@/components/ui/konfirmasi"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import {
  CAKUPAN,
  CETAK_BIRU,
  DURASI_SKD_MENIT,
  INFO_SUBTES,
  PERSAINGAN,
  SUBTES,
  SUMBER_SKD,
  TOTAL_SOAL_SKD,
  namaCakupan,
  nilaiTotal,
  kelompokRiwayat,
  percobaanTerakhir,
  progresHarian,
  type Cakupan,
  type RingkasTryout,
  type Subtes,
} from "@/lib/latihan"
import { Lipat } from "./kolom"
import { GAYA_SUBTES, ProgresHarian } from "./progres-harian"
import { TryoutView } from "./tryout-view"

const GAYA_SKD = { ikon: ExamIcon, teks: "text-primary", latar: "bg-primary/10" }

const angka = (n: number) => n.toLocaleString("id-ID")
const tanggal = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })

export async function mintaJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error ?? `Server membalas ${res.status}`)
  return json as T
}

/** Riwayat tryout dan pintu masuk ke satu tryout. */
export function LatihanSkd() {
  const [daftar, setDaftar] = useState<RingkasTryout[] | null>(null)
  const [dibuka, setDibuka] = useState<string | null>(null)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [tanya, dialogKonfirmasi] = useKonfirmasi()

  const muat = useCallback(
    () =>
      mintaJson<RingkasTryout[]>("/api/latihan")
        .then(setDaftar)
        .catch((e: Error) => setGalat(`Riwayat tryout gagal dimuat: ${e.message}`)),
    [],
  )
  useEffect(() => {
    muat()
  }, [muat])

  const progres = useMemo(() => daftar && progresHarian(daftar), [daftar])

  async function buat(cakupan: Cakupan) {
    setSibuk(true)
    setGalat(null)
    try {
      const { id } = await mintaJson<{ id: string }>("/api/latihan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cakupan }),
      })
      setDibuka(id)
    } catch (e) {
      setGalat(`Tryout gagal dibuat: ${(e as Error).message}`)
    } finally {
      setSibuk(false)
    }
  }

  async function hapus(t: RingkasTryout, nama: string) {
    const yakin = await tanya({
      judul: `Hapus ${nama}?`,
      keterangan: "Soal, jawaban dan nilainya ikut terhapus dan tidak bisa dikembalikan.",
      setuju: "Hapus",
      bahaya: true,
    })
    if (!yakin) return
    setDaftar((d) => d?.filter((x) => x.id !== t.id) ?? null)
    await mintaJson(`/api/latihan/${t.id}`, { method: "DELETE" }).catch((e: Error) => {
      setGalat(`Tryout gagal dihapus: ${e.message}`)
      muat()
    })
  }

  if (dibuka) {
    return (
      <TryoutView
        id={dibuka}
        onKembali={() => {
          setDibuka(null)
          muat()
        }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
              <ExamIcon weight="duotone" className="size-6 text-primary" /> Tryout SKD lengkap
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Persis seperti SKD CPNS 2026: <b className="text-foreground">{TOTAL_SOAL_SKD} soal</b> dalam{" "}
              <b className="text-foreground">{DURASI_SKD_MENIT} menit</b> ({SUBTES.map((s) => `${INFO_SUBTES[s].soal} ${s}`).join(", ")}
              ), dinilai dengan ambang batas resmi TWK {INFO_SUBTES.TWK.ambang}, TIU {INFO_SUBTES.TIU.ambang}, TKP{" "}
              {INFO_SUBTES.TKP.ambang}. AI menyusun soal baru untuk setiap tryout, lengkap dengan pembahasan. Semua tryout
              tersimpan di akunmu.
            </p>
          </div>
          <Button size="lg" disabled={sibuk} onClick={() => buat("SKD")}>
            {sibuk ? <Spinner /> : <PlusIcon weight="bold" />} Buat tryout baru
          </Button>
        </div>
        <Persaingan />
        <Lipat judul="Sebaran 110 soal per aspek" className="text-sm">
          <Sebaran />
        </Lipat>
        {galat && (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {galat}
          </p>
        )}
      </section>

      {progres && <ProgresHarian progres={progres} sibuk={sibuk} onLatih={buat} />}

      <section aria-label="Riwayat tryout" className="flex flex-col gap-3">
        <h3 className="font-heading text-lg font-bold">Riwayat tryout</h3>
        {daftar == null ? (
          <p className="flex items-center gap-2 py-8 text-muted-foreground">
            <Spinner /> Memuat riwayat…
          </p>
        ) : daftar.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
            Belum ada tryout. Tekan “Buat tryout baru” untuk mulai.
          </div>
        ) : (
          <RiwayatTryout daftar={daftar} onBuka={setDibuka} onHapus={hapus} />
        )}
        {dialogKonfirmasi}
      </section>
    </div>
  )
}

type Saring = "semua" | "belum" | Cakupan

/** Riwayat yang tampil per kelompok sebelum "Tampilkan semua". */
const RINGKAS = 3

const belumSelesai = (t: RingkasTryout) => !percobaanTerakhir(t)?.selesai

function RiwayatTryout({
  daftar,
  onBuka,
  onHapus,
}: {
  daftar: RingkasTryout[]
  onBuka: (id: string) => void
  onHapus: (t: RingkasTryout, nama: string) => void
}) {
  const [saring, setSaring] = useState<Saring>("semua")
  const [dibentang, setDibentang] = useState<Cakupan[]>([])
  const pilihan = [
    { kunci: "semua" as Saring, label: "Semua", n: daftar.length },
    ...CAKUPAN.map((c) => ({ kunci: c as Saring, label: c === "SKD" ? "SKD lengkap" : c, n: daftar.filter((t) => t.cakupan === c).length })),
    { kunci: "belum" as Saring, label: "Belum selesai", n: daftar.filter(belumSelesai).length },
  ].filter((x) => x.kunci === "semua" || x.n > 0)
  // Pilihan yang isinya habis (misalnya setelah menghapus) kembali ke "Semua".
  const aktif = pilihan.some((x) => x.kunci === saring) ? saring : "semua"
  // Nomor dihitung dari seluruh riwayat, jadi "Latihan TWK ke-3" tetap ke-3 saat disaring.
  const kelompok = kelompokRiwayat(daftar)
    .filter((k) => aktif === "semua" || aktif === "belum" || k.cakupan === aktif)
    .map((k) => ({ ...k, isi: aktif === "belum" ? k.isi.filter((x) => belumSelesai(x.t)) : k.isi }))
    .filter((k) => k.isi.length > 0)

  return (
    <>
      {pilihan.length > 2 && (
        <div role="group" aria-label="Saring riwayat" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {pilihan.map((x) => (
            <button
              key={x.kunci}
              type="button"
              aria-pressed={x.kunci === aktif}
              onClick={() => setSaring(x.kunci)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-muted",
                x.kunci === aktif && "border-primary bg-primary/10 text-primary hover:bg-primary/15",
              )}
            >
              {x.label}
              <span className="text-xs tabular-nums opacity-70">{x.n}</span>
            </button>
          ))}
        </div>
      )}
      {kelompok.map(({ cakupan, isi }) => {
        const gaya = cakupan === "SKD" ? GAYA_SKD : GAYA_SUBTES[cakupan]
        const Ikon = gaya.ikon
        const judul = cakupan === "SKD" ? "Tryout SKD lengkap" : `Latihan ${cakupan}`
        const ringkas = aktif === "semua" && !dibentang.includes(cakupan) && isi.length > RINGKAS
        return (
          <section key={cakupan} aria-label={judul} className="flex flex-col gap-2">
            <h4 className="flex items-center gap-2 font-heading font-bold">
              <span className={cn("flex size-7 items-center justify-center rounded-lg", gaya.latar, gaya.teks)}>
                <Ikon weight="duotone" className="size-[18px]" />
              </span>
              {judul}
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">{isi.length}</span>
            </h4>
            <ul className="flex flex-col gap-2">
              {(ringkas ? isi.slice(0, RINGKAS) : isi).map(({ t, nomor }) => {
                const nama = `${namaCakupan(cakupan, true)} ke-${nomor}`
                return (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold">{`${namaCakupan(cakupan)} ke-${nomor}`}</span>
                        <span className="text-xs text-muted-foreground">{tanggal(t.dibuat)}</span>
                      </p>
                      <StatusTryout t={t} />
                    </div>
                    <Button variant="outline" onClick={() => onBuka(t.id)}>
                      {labelBuka(t)}
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Hapus ${nama}`} onClick={() => onHapus(t, nama)}>
                      <TrashIcon />
                    </Button>
                  </li>
                )
              })}
            </ul>
            {ringkas && (
              <Button variant="ghost" className="self-start" onClick={() => setDibentang((d) => [...d, cakupan])}>
                <CaretDownIcon /> Tampilkan semua {isi.length} {namaCakupan(cakupan, true)}
              </Button>
            )}
          </section>
        )
      })}
    </>
  )
}

function labelBuka(t: RingkasTryout) {
  const p = percobaanTerakhir(t)
  if (p) return p.selesai ? "Lihat pembahasan" : "Lanjutkan"
  return t.soalTersusun < t.soalTotal ? "Lanjut susun" : "Mulai"
}

function StatusTryout({ t }: { t: RingkasTryout }) {
  const p = percobaanTerakhir(t)
  const dinilai = t.percobaan.filter((x) => x.skor)
  const ulangan =
    dinilai.length > 1 ? `${dinilai.length} percobaan · terbaik ${Math.max(...dinilai.map((x) => nilaiTotal(x.skor!)))}` : null
  if (p?.skor) {
    const lulus = p.skor.every((h) => h.lulus)
    return (
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-heading text-base font-extrabold tabular-nums">
          {nilaiTotal(p.skor)} <span className="text-xs font-semibold text-muted-foreground">/ {p.skor.reduce((n, h) => n + h.maks, 0)}</span>
        </span>
        {p.skor.map((h) => (
          <span key={h.subtes} className={cn("flex items-center gap-1 tabular-nums", h.lulus ? "text-good" : "text-destructive")}>
            {h.lulus ? <CheckCircleIcon weight="fill" /> : <XCircleIcon weight="fill" />}
            {h.subtes} {h.nilai}
          </span>
        ))}
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", lulus ? "bg-good-soft text-good" : "bg-destructive/10 text-destructive")}>
          {lulus ? "Lolos ambang batas" : "Belum lolos"}
        </span>
        {ulangan && <span className="text-muted-foreground">{ulangan}</span>}
      </div>
    )
  }
  const teks =
    t.soalTersusun < t.soalTotal
      ? `Soal tersusun ${t.soalTersusun} dari ${t.soalTotal}`
      : p
        ? `${p.ke > 1 ? `Percobaan ke-${p.ke} sedang` : "Sedang"} dikerjakan sejak ${tanggal(p.mulai)}`
        : "Siap dikerjakan"
  return (
    <p className="mt-1 text-sm text-muted-foreground">
      {teks}
      {ulangan && ` · ${ulangan}`}
    </p>
  )
}

export const IKON_ASPEK: Record<string, Icon> = {
  Nasionalisme: FlagIcon,
  Integritas: ShieldCheckIcon,
  "Bela negara": ShieldStarIcon,
  "Empat konsensus kebangsaan": BankIcon,
  "Bahasa Indonesia": TextAaIcon,
  "Verbal: silogisme": TreeStructureIcon,
  "Verbal: penalaran induktif": MagnifyingGlassIcon,
  "Verbal: analitis": PuzzlePieceIcon,
  "Numerik: berhitung": CalculatorIcon,
  "Numerik: deret angka": ListNumbersIcon,
  "Numerik: perbandingan kuantitatif": ScalesIcon,
  "Numerik: soal cerita": BookOpenTextIcon,
  "Figural: serial": ShapesIcon,
  "Figural: analogi": ArrowsLeftRightIcon,
  "Figural: penalaran matriks": GridNineIcon,
  "Pelayanan publik": HandshakeIcon,
  "Jejaring kerja": UsersThreeIcon,
  "Sosial budaya": GlobeHemisphereEastIcon,
  "Adaptasi terhadap perkembangan TIK": DevicesIcon,
  Profesionalisme: BriefcaseIcon,
  "Anti radikalisme": PeaceIcon,
}

const PALING_BANYAK = Math.max(...CETAK_BIRU.map((c) => c.jumlah))

function Sebaran() {
  return (
    <div className="mt-3 flex flex-col gap-4">
      <div>
        <div className="flex h-3 overflow-hidden rounded-full" aria-hidden="true">
          {SUBTES.map((s) => (
            <div key={s} className={cn(GAYA_SUBTES[s].isi, "border-r-2 border-card last:border-r-0")} style={{ flexGrow: INFO_SUBTES[s].soal }} />
          ))}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {SUBTES.map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", GAYA_SUBTES[s].isi)} />
              <b className="text-foreground">{s}</b> {INFO_SUBTES[s].soal} soal
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <TimerIcon className="size-3.5" /> {TOTAL_SOAL_SKD} soal dalam {DURASI_SKD_MENIT} menit
          </span>
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {SUBTES.map((s) => (
          <KartuSubtes key={s} subtes={s} />
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Jumlah per subtes dan daftar aspeknya resmi dari{" "}
        <a href={SUMBER_SKD.url} target="_blank" rel="noreferrer" className="underline">
          {SUMBER_SKD.nama}
        </a>
        . Pembagian per aspek tidak diatur resmi; angka di atas mengikuti kebiasaan penyusun tryout. Soal figural
        ditampilkan sebagai pola simbol, bukan gambar.
      </p>
    </div>
  )
}

function KartuSubtes({ subtes }: { subtes: Subtes }) {
  const gaya = GAYA_SUBTES[subtes]
  const info = INFO_SUBTES[subtes]
  const Ikon = gaya.ikon
  // "Verbal: silogisme" dikelompokkan di bawah judul "Verbal".
  const kelompok = new Map<string, { nama: string; topik: string; jumlah: number }[]>()
  for (const c of CETAK_BIRU.filter((c) => c.subtes === subtes)) {
    const [grup, nama] = c.topik.includes(": ") ? c.topik.split(": ") : ["", c.topik]
    kelompok.set(grup, [...(kelompok.get(grup) ?? []), { nama, topik: c.topik, jumlah: c.jumlah }])
  }
  return (
    <section aria-label={info.nama} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <header className="flex items-center gap-3">
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", gaya.latar, gaya.teks)}>
          <Ikon weight="duotone" className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="font-heading leading-tight font-bold">{info.nama}</p>
          <p className="text-xs text-muted-foreground">
            <b className={gaya.teks}>{info.soal} soal</b> · ambang batas {info.ambang}
          </p>
        </div>
      </header>
      {[...kelompok].map(([grup, aspek]) => (
        <div key={grup} className="flex flex-col gap-2">
          {grup && <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">{grup}</p>}
          <ul className="flex flex-col gap-2.5">
            {aspek.map((a) => {
              const IkonAspek = IKON_ASPEK[a.topik] ?? Ikon
              return (
                <li key={a.topik} className="flex items-center gap-2.5">
                  <IkonAspek weight="duotone" aria-hidden="true" className={cn("size-[18px] shrink-0", gaya.teks)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="leading-snug first-letter:uppercase">{a.nama}</span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{a.jumlah} soal</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className={cn("h-full rounded-full", gaya.isi)} style={{ width: `${(a.jumlah / PALING_BANYAK) * 100}%` }} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}

function Persaingan() {
  const p = PERSAINGAN
  return (
    <div className="rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground">
      <p>
        Sampai {p.per}, <b>{angka(p.terdaftar)} orang</b> sudah mendaftar CPNS 2026 dan <b>{angka(p.submit)}</b> sudah
        submit, untuk <b>{angka(p.kebutuhan)} kursi</b>. Pendaftaran baru ditutup {p.tutup}. BKN memperkirakan pelamar
        tembus <b>{angka(p.perkiraan / 1e6)} juta</b>, sekitar{" "}
        <b>{angka(Math.round(p.perkiraan / p.kebutuhan))} orang per kursi</b>. Lolos ambang batas saja belum cukup, karena
        yang lanjut ke SKB hanya peringkat teratas (maksimal 3 kali jumlah kursi). Targetkan nilai jauh di atas ambang.
      </p>
      <p className="mt-1 text-xs opacity-75">
        Sumber:{" "}
        {p.sumber.map((s, i) => (
          <span key={s.url}>
            {i > 0 && ", "}
            <a href={s.url} target="_blank" rel="noreferrer" className="underline">
              {s.nama}
            </a>
          </span>
        ))}
        .
      </p>
    </div>
  )
}
