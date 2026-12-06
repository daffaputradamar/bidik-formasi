"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  ArrowCounterClockwiseIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowsClockwiseIcon,
  CaretLeftIcon,
  GridFourIcon,
  CheckCircleIcon,
  NotePencilIcon,
  PlayIcon,
  TimerIcon,
  WarningIcon,
  XCircleIcon,
} from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { useKonfirmasi } from "@/components/ui/konfirmasi"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import {
  FAKTOR_PETUNJUK,
  INFO_SUBTES,
  bacaTabel,
  nilaiSoal,
  rapiNilai,
  butirPercobaan,
  rekapAspek,
  batasWaktu,
  nilaiTotal,
  percobaanTerakhir,
  ratakan,
  tahapTryout,
  type Percobaan,
  type Soal,
  type Tryout,
} from "@/lib/latihan"
import { DaftarAspek } from "./aspek"
import { FigurSoal, KotakFigur } from "./figur"
import { MintaPetunjuk, PanelPetunjuk, TeksSorot, kutipanTerbuka } from "./petunjuk"
import { GambarVisual } from "./visual"
import type { Petunjuk } from "@/lib/petunjuk"
import type { Ringkasan } from "@/lib/ringkasan"
import type { Visual } from "@/lib/visual"
import { Lipat } from "./kolom"
import { mintaJson } from "./latihan-skd"
import { JendelaPapan, MemuatPapan, PapanCoret, useCoretan, usePapanTerbuka } from "./papan-coret"
import { RingkasanPercobaan } from "./ringkasan-percobaan"
import { ModeFokus } from "./mode-fokus"
import { useLaporSoalDibahas } from "./soal-dibahas"
import { DaftarSumber } from "./daftar-sumber"
import { tautanRujukan } from "@/lib/rujukan"

const HURUF = "ABCDE"
const tanggal = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
const PARALEL = 5
const TUNGGU_SEDANG_MS = 10_000
/** Ringkasan disusun sendiri hanya untuk percobaan yang baru selesai; percobaan lama lewat tombol, supaya membuka riwayat tidak memakai jatah AI. */
const RINGKASAN_OTOMATIS_MS = 6 * 60 * 60 * 1000
const baruSelesai = (x: Percobaan) => x.selesai != null && Date.now() - new Date(x.selesai).getTime() < RINGKASAN_OTOMATIS_MS

type StatusBagian = "antre" | "menyusun" | "tersusun" | "gagal"

const jumlahSoal = (t: Tryout) => t.bagian.reduce((n, b) => n + b.jumlah, 0)

function jam(ms: number) {
  const d = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(d / 60)
  return `${m}:${String(d % 60).padStart(2, "0")}`
}

export function TryoutView({ id, onKembali }: { id: string; onKembali: () => void }) {
  const [tryout, setTryout] = useState<Tryout | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const [sekarang, setSekarang] = useState(() => Date.now())

  useEffect(() => {
    mintaJson<Tryout>(`/api/latihan/${id}`)
      .then(setTryout)
      .catch((e: Error) => setGalat(e.message))
  }, [id])

  useEffect(() => {
    const t = setInterval(() => setSekarang(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  if (galat) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Kembali onKembali={onKembali} />
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          Tryout gagal dimuat: {galat}
        </p>
      </div>
    )
  }
  if (!tryout) {
    return (
      <p className="flex items-center gap-2 py-16 text-muted-foreground">
        <Spinner /> Membuka tryout…
      </p>
    )
  }

  const lengkap = tryout.bagian.every((b) => b.soal)
  const tahap = tahapTryout({ ...tryout, lengkap }, sekarang)

  return (
    <div className="flex flex-col gap-4">
      <Kembali onKembali={onKembali} />
      {tahap === "menyusun" ? (
        <Penyusunan tryout={tryout} onSelesai={setTryout} />
      ) : tahap === "siap" ? (
        <Siap tryout={tryout} onMulai={setTryout} />
      ) : tahap === "selesai" ? (
        <Pembahasan
          key={tryout.percobaan.length}
          tryout={tryout}
          onUlang={setTryout}
          onRingkasan={(ke, ringkasan) =>
            setTryout((t) => t && { ...t, percobaan: t.percobaan.map((x) => (x.ke === ke ? { ...x, ringkasan } : x)) })
          }
        />
      ) : (
        <ModeFokus>
          <Pengerjaan
            key={tryout.percobaan.length}
            tryout={tryout}
            percobaan={percobaanTerakhir(tryout)!}
            sekarang={sekarang}
            onUbah={setTryout}
          />
        </ModeFokus>
      )}
    </div>
  )
}

function Kembali({ onKembali }: { onKembali: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="-ml-2 self-start" onClick={onKembali}>
      <CaretLeftIcon weight="bold" /> Riwayat tryout
    </Button>
  )
}

/**
 * Menyusun bagian yang belum ada soalnya, beberapa sekaligus. Tiap bagian disusun lewat
 * permintaan sendiri yang aman diulang, jadi menutup halaman di tengah jalan tidak merusak apa pun:
 * saat dibuka lagi, hanya bagian yang belum tersusun yang dikerjakan.
 */
function Penyusunan({ tryout, onSelesai }: { tryout: Tryout; onSelesai: (t: Tryout) => void }) {
  const awal = () =>
    Object.fromEntries(tryout.bagian.map((b) => [b.urutan, (b.soal ? "tersusun" : b.galat ? "gagal" : "antre") as StatusBagian]))
  const [status, setStatus] = useState<Record<number, StatusBagian>>(awal)
  const [galat, setGalat] = useState<Record<number, string>>(() =>
    Object.fromEntries(tryout.bagian.flatMap((b) => (b.galat ? [[b.urutan, b.galat]] : []))),
  )
  const [putaran, setPutaran] = useState(0)
  const berjalan = useRef(false)

  useEffect(() => {
    if (berjalan.current) return
    berjalan.current = true
    let batal = false
    const antre = tryout.bagian.filter((b) => !b.soal && status[b.urutan] !== "tersusun").map((b) => b.urutan)

    async function susun(urutan: number) {
      setStatus((s) => ({ ...s, [urutan]: "menyusun" }))
      for (;;) {
        const res = await fetch(`/api/latihan/${tryout.id}/susun`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urutan }),
        }).catch(() => null)
        if (batal) return
        if (res?.status === 202) {
          await new Promise((r) => setTimeout(r, TUNGGU_SEDANG_MS))
          continue
        }
        if (res?.ok) {
          setStatus((s) => ({ ...s, [urutan]: "tersusun" }))
        } else {
          const json = await res?.json().catch(() => null)
          setGalat((g) => ({ ...g, [urutan]: json?.error ?? "Koneksi terputus." }))
          setStatus((s) => ({ ...s, [urutan]: "gagal" }))
        }
        return
      }
    }

    async function pekerja() {
      for (let u = antre.shift(); u !== undefined && !batal; u = antre.shift()) await susun(u)
    }

    Promise.all(Array.from({ length: PARALEL }, pekerja)).then(async () => {
      berjalan.current = false
      if (batal) return
      const baru = await mintaJson<Tryout>(`/api/latihan/${tryout.id}`).catch(() => null)
      if (baru?.bagian.every((b) => b.soal)) onSelesai(baru)
    })
    return () => {
      batal = true
      berjalan.current = false
    }
    // Sengaja hanya bergantung pada putaran: "Coba lagi" memulai putaran baru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [putaran])

  const total = jumlahSoal(tryout)
  const tersusun = tryout.bagian.filter((b) => status[b.urutan] === "tersusun").reduce((n, b) => n + b.jumlah, 0)
  const adaGagal = Object.values(status).includes("gagal")
  const sedang = Object.values(status).some((s) => s === "menyusun" || s === "antre")

  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6" aria-label="Penyusunan soal">
      <div>
        <h2 className="font-heading text-xl font-bold">AI sedang menyusun {total} soal</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Biasanya selesai dalam 3 sampai 5 menit. Kamu boleh meninggalkan halaman ini; penyusunan berlanjut saat tryout
          dibuka lagi. Waktu pengerjaan baru berjalan setelah kamu menekan “Mulai”.
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(tersusun / total) * 100}%` }} />
      </div>
      <p className="text-sm font-semibold tabular-nums">
        {tersusun} dari {total} soal tersusun
      </p>
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {tryout.bagian.map((b) => (
          <li key={b.urutan} className="flex items-center gap-2">
            {status[b.urutan] === "tersusun" ? (
              <CheckCircleIcon weight="fill" className="size-4 shrink-0 text-good" />
            ) : status[b.urutan] === "gagal" ? (
              <WarningIcon weight="fill" className="size-4 shrink-0 text-destructive" />
            ) : status[b.urutan] === "menyusun" ? (
              <Spinner className="size-4 shrink-0" />
            ) : (
              <span className="size-4 shrink-0 rounded-full border" />
            )}
            <span className="min-w-0">
              {b.subtes} · {b.topik} ({b.jumlah})
              {status[b.urutan] === "gagal" && galat[b.urutan] && (
                <span className="block text-xs text-destructive">{galat[b.urutan]}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {adaGagal && !sedang && (
        <Button className="self-start" onClick={() => setPutaran((p) => p + 1)}>
          <ArrowsClockwiseIcon weight="bold" /> Coba lagi bagian yang gagal
        </Button>
      )}
    </section>
  )
}

function Siap({ tryout, onMulai }: { tryout: Tryout; onMulai: (t: Tryout) => void }) {
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  async function mulai() {
    setSibuk(true)
    try {
      onMulai(await ubah(tryout.id, { jenis: "mulai" }))
    } catch (e) {
      setGalat((e as Error).message)
      setSibuk(false)
    }
  }
  return (
    <section className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="font-heading text-xl font-bold">Soal siap. Kerjakan seperti ujian sungguhan.</h2>
      <ul className="list-disc pl-5 text-sm text-muted-foreground">
        <li>
          {jumlahSoal(tryout)} soal, waktu {tryout.durasiMenit} menit. Waktu berjalan terus sejak kamu menekan “Mulai”, termasuk
          bila halaman ditutup.
        </li>
        <li>Soal boleh dikerjakan acak; pakai nomor soal untuk berpindah. Jawaban tersimpan otomatis.</li>
        <li>TWK dan TIU: benar 5, salah atau kosong 0. TKP: setiap pilihan bernilai 1 sampai 5, kosong 0.</li>
        <li>
          Ambang batas: TWK {INFO_SUBTES.TWK.ambang}, TIU {INFO_SUBTES.TIU.ambang}, TKP {INFO_SUBTES.TKP.ambang}.
        </li>
      </ul>
      {galat && <p role="alert" className="text-sm text-destructive">{galat}</p>}
      <Button size="lg" disabled={sibuk} onClick={mulai}>
        {sibuk ? <Spinner /> : <PlayIcon weight="fill" />} Mulai tryout
      </Button>
    </section>
  )
}

const ubah = (id: string, body: object, keepalive = false) =>
  mintaJson<Tryout>(`/api/latihan/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive,
  })

function Pengerjaan({
  tryout,
  percobaan,
  sekarang,
  onUbah,
}: {
  tryout: Tryout
  percobaan: Percobaan
  sekarang: number
  onUbah: (t: Tryout) => void
}) {
  const { ke } = percobaan
  const { soal, kunci } = useMemo(() => ratakan(tryout.bagian), [tryout.bagian])
  const [jawaban, setJawaban] = useState<Record<string, number>>(percobaan.jawaban)
  const [dipakai, setDipakai] = useState(percobaan.petunjuk)
  /** Petunjuk yang baru disusun di percobaan ini; yang lama sudah ada di soalnya. */
  const [isiBaru, setIsiBaru] = useState<Record<string, Petunjuk>>({})
  const [membuka, setMembuka] = useState<string | null>(null)
  const [galatPetunjuk, setGalatPetunjuk] = useState<{ kunci: string; pesan: string } | null>(null)
  const [no, setNo] = useState(0)
  const [simpan, setSimpan] = useState<"tersimpan" | "menyimpan" | "gagal">("tersimpan")
  const [mengakhiri, setMengakhiri] = useState(false)
  const [tanya, dialogKonfirmasi] = useKonfirmasi()
  const tunda = useRef<ReturnType<typeof setTimeout>>(undefined)
  const terbaru = useRef(jawaban)
  const coretan = useCoretan(tryout.id, ke)
  const [papanTerbuka, setPapanTerbuka] = usePapanTerbuka()
  const pindah = (i: number) => {
    coretan.segera()
    setNo(i)
  }
  const adaCoretan = (i: number) => (coretan.peta?.[kunci[i]]?.length ?? 0) > 0

  const kirim = (j: Record<string, number>) => {
    setSimpan("menyimpan")
    return ubah(tryout.id, { jenis: "jawab", ke, jawaban: j })
      .then(() => setSimpan("tersimpan"))
      .catch(() => setSimpan("gagal"))
  }

  function jawab(i: number, p: number) {
    const baru = { ...terbaru.current, [kunci[i]]: p }
    terbaru.current = baru
    setJawaban(baru)
    setSimpan("menyimpan")
    clearTimeout(tunda.current)
    tunda.current = setTimeout(() => {
      tunda.current = undefined
      kirim(baru)
    }, 700)
  }

  async function mintaPetunjuk(i: number) {
    const k = kunci[i]
    const maks = nilaiTerbaik(soal[i])
    const ulang = galatPetunjuk?.kunci === k
    const yakin =
      ulang ||
      (await tanya({
        judul: "Pakai petunjuk untuk soal ini?",
        keterangan: `Petunjuk menuntunmu langkah demi langkah tanpa memberi tahu jawabannya. Kalau jawabanmu benar, soal ini dapat ${rapiNilai(maks * FAKTOR_PETUNJUK)} poin, bukan ${maks}.`,
        setuju: "Pakai petunjuk",
      }))
    if (!yakin) return
    setMembuka(k)
    setGalatPetunjuk(null)
    try {
      const r = await mintaJson<{ petunjuk: Petunjuk; dipakai: string[] }>(`/api/latihan/${tryout.id}/petunjuk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ke, kunci: k }),
      })
      setIsiBaru((x) => ({ ...x, [k]: r.petunjuk }))
      setDipakai(r.dipakai)
    } catch (e) {
      setGalatPetunjuk({ kunci: k, pesan: e instanceof Error ? e.message : "Petunjuk gagal dimuat." })
    } finally {
      setMembuka(null)
    }
  }

  async function akhiri(karenaWaktu = false) {
    setMengakhiri(true)
    coretan.segera()
    clearTimeout(tunda.current)
    tunda.current = undefined
    try {
      if (!karenaWaktu) await ubah(tryout.id, { jenis: "jawab", ke, jawaban: terbaru.current })
      onUbah(await ubah(tryout.id, { jenis: "selesai", ke }))
    } catch {
      setSimpan("gagal")
      setMengakhiri(false)
    }
  }

  // Jawaban yang belum terkirim ikut dikirim saat pengguna meninggalkan tryout: pindah bagian
  // (unmount) maupun menutup atau memuat ulang halaman (pagehide, yang tidak menjalankan unmount).
  useEffect(() => {
    const kirimSisa = () => {
      if (!tunda.current) return
      clearTimeout(tunda.current)
      tunda.current = undefined
      void ubah(tryout.id, { jenis: "jawab", ke, jawaban: terbaru.current }, true).catch(() => {})
    }
    addEventListener("pagehide", kirimSisa)
    return () => {
      removeEventListener("pagehide", kirimSisa)
      kirimSisa()
    }
  }, [tryout.id, ke])

  // Waktu habis: jawaban terakhir yang tersimpan yang dinilai, seperti CAT.
  const batas = batasWaktu(percobaan, tryout.durasiMenit)
  useEffect(() => {
    const t = setTimeout(() => akhiri(true), Math.max(0, batas - Date.now()))
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batas])

  const sisa = batas - sekarang
  const dijawab = kunci.filter((k) => jawaban[k] != null).length
  const s = soal[no]

  const propsKartu = {
    soal: s,
    nomor: no + 1,
    pilih: jawaban[kunci[no]] ?? null,
    onPilih: (p: number) => jawab(no, p),
    dipakai: dipakai.includes(kunci[no]),
    petunjuk: isiBaru[kunci[no]] ?? s.petunjuk,
    minta: {
      memuat: membuka === kunci[no],
      galat: galatPetunjuk?.kunci === kunci[no] ? galatPetunjuk.pesan : null,
      onMinta: membuka ? undefined : () => mintaPetunjuk(no),
    },
  }

  return (
    <>
      <section className="sticky top-[4.5rem] z-10 flex flex-wrap lg:top-2 group-data-[fokus]/fokus:top-2 items-center gap-x-4 gap-y-2 rounded-2xl border bg-card/95 p-3 shadow-sm backdrop-blur sm:p-4">
        <span
          role="timer"
          aria-label="Sisa waktu"
          className={cn("flex items-center gap-1.5 font-heading text-lg font-bold tabular-nums", sisa < 10 * 60_000 && "text-destructive")}
        >
          <TimerIcon weight="duotone" className="size-5" /> {jam(sisa)}
        </span>
        <span className="text-sm text-muted-foreground">
          {ke > 1 && <b className="text-foreground">Percobaan ke-{ke} · </b>}
          {dijawab} dari {soal.length} dijawab ·{" "}
          {simpan === "menyimpan" ? "menyimpan…" : simpan === "gagal" ? <span className="text-destructive">gagal menyimpan</span> : "tersimpan"}
        </span>
        <TombolPapan className="ml-auto" terbuka={papanTerbuka} onUbah={setPapanTerbuka} />
        <Button
          disabled={mengakhiri}
          onClick={async () => {
            const kosong = soal.length - dijawab
            const yakin =
              kosong === 0 ||
              (await tanya({
                judul: "Akhiri tryout sekarang?",
                keterangan: `Masih ada ${kosong} soal kosong, dan soal kosong bernilai 0. Setelah diakhiri, jawaban tidak bisa diubah lagi.`,
                setuju: "Akhiri dan nilai",
                batal: "Lanjut mengerjakan",
              }))
            if (yakin) akhiri()
          }}
        >
          {mengakhiri ? <Spinner /> : <CheckCircleIcon weight="bold" />} Akhiri dan nilai
        </Button>
        {dialogKonfirmasi}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_17rem]">
        <KartuSoal key={kunci[no]} {...propsKartu} />
        <Navigasi
          className="hidden lg:block"
          aktif={no}
          onPilih={pindah}
          kelas={(i) => (jawaban[kunci[i]] != null ? "bg-primary text-primary-foreground border-primary" : "")}
          tanda={adaCoretan}
          soal={soal}
        />
      </div>
      {papanTerbuka && (
        <PanelPapan
          nomor={no + 1}
          kunci={kunci[no]}
          coretan={coretan}
          onTutup={() => setPapanTerbuka(false)}
          soal={<KartuSoal key={kunci[no]} {...propsKartu} salinan />}
          pindah={geserSoal(no, soal.length, pindah)}
        />
      )}
      <PindahSoal
        no={no}
        onPilih={pindah}
        soal={soal}
        ringkas={`${dijawab} dari ${soal.length} soal dijawab. Nomor yang terisi sudah dijawab; titik menandai soal yang ada coretannya.`}
        kelas={(i) => (jawaban[kunci[i]] != null ? "bg-primary text-primary-foreground border-primary" : "")}
        tanda={adaCoretan}
      />
    </>
  )
}

function Pembahasan({
  tryout,
  onUlang,
  onRingkasan,
}: {
  tryout: Tryout
  onUlang: (t: Tryout) => void
  onRingkasan: (ke: number, r: Ringkasan) => void
}) {
  const selesai = tryout.percobaan.filter((x) => x.skor)
  const keTerakhir = selesai.at(-1)!.ke
  const [ke, setKe] = useState(keTerakhir)
  const dilihat = selesai.find((x) => x.ke === ke)!
  const coretan = useCoretan(tryout.id, ke)
  const [papanTerbuka, setPapanTerbuka] = usePapanTerbuka()
  const { soal, kunci, jawaban, petunjuk } = useMemo(
    () => ratakan(tryout.bagian, dilihat.jawaban, dilihat.petunjuk),
    [tryout.bagian, dilihat],
  )
  const butir = useMemo(() => butirPercobaan(soal, jawaban, petunjuk), [soal, jawaban, petunjuk])
  const aspek = useMemo(() => rekapAspek(butir), [butir])
  const kartu = useRef<HTMLDivElement>(null)
  const kelasNilai = (i: number) => {
    const j = jawaban[i]
    if (j == null) return "border-dashed text-muted-foreground"
    const n = soal[i].pilihan[j].nilai
    if (n === 5 && !petunjuk[i]) return "bg-good-soft text-good border-good"
    return (soal[i].subtes === "TKP" && n >= 3) || n === 5 ? "bg-fair-soft text-fair border-fair" : "bg-destructive/10 text-destructive border-destructive"
  }
  const [no, setNo] = useState(0)
  const pindah = (i: number) => {
    coretan.segera()
    setNo(i)
  }
  const adaCoretan = (i: number) => (coretan.peta?.[kunci[i]]?.length ?? 0) > 0
  useLaporSoalDibahas({ tryoutId: tryout.id, ke, kunci: kunci[no], nomor: no + 1, topik: soal[no].topik })
  const skor = dilihat.skor ?? []
  const lulus = skor.length > 0 && skor.every((h) => h.lulus)
  const [tanya, dialogKonfirmasi] = useKonfirmasi()
  const [mengulang, setMengulang] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  async function ulang() {
    const berikut = tryout.percobaan.length + 1
    const yakin = await tanya({
      judul: `Mulai percobaan ke-${berikut}?`,
      keterangan: `Soalnya sama dengan tryout ini, dan waktu ${tryout.durasiMenit} menit langsung berjalan. Hasil percobaan sebelumnya tetap tersimpan.`,
      setuju: "Mulai ulang",
    })
    if (!yakin) return
    setMengulang(true)
    setGalat(null)
    try {
      onUlang(await ubah(tryout.id, { jenis: "mulai" }))
    } catch (e) {
      setGalat(`Tryout gagal diulang: ${(e as Error).message}`)
      setMengulang(false)
    }
  }

  const propsKartu = { soal: soal[no], nomor: no + 1, pilih: jawaban[no], dipakai: petunjuk[no], petunjuk: soal[no].petunjuk, dinilai: true }

  return (
    <>
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6" aria-label="Hasil tryout">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-muted-foreground">
              Nilai total{selesai.length > 1 && ` · percobaan ke-${dilihat.ke}`}
            </p>
            <p className="font-heading text-4xl font-extrabold tabular-nums">
              {rapiNilai(nilaiTotal(skor))}
              <span className="text-lg font-semibold text-muted-foreground"> / {skor.reduce((n, h) => n + h.maks, 0)}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-3 py-1 text-sm font-bold", lulus ? "bg-good-soft text-good" : "bg-destructive/10 text-destructive")}>
              {lulus ? "Lolos semua ambang batas" : "Belum lolos ambang batas"}
            </span>
            <Button disabled={mengulang} onClick={ulang}>
              {mengulang ? <Spinner /> : <ArrowCounterClockwiseIcon weight="bold" />} Ulangi tryout
            </Button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {skor.map((h) => (
            <div key={h.subtes} className="rounded-xl bg-muted p-3">
              <p className="text-sm font-semibold">{INFO_SUBTES[h.subtes].nama}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold tabular-nums">
                {rapiNilai(h.nilai)}
                <span className="text-sm font-semibold text-muted-foreground"> / {h.maks}</span>
              </p>
              <p className={cn("flex items-center gap-1 text-sm font-semibold", h.lulus ? "text-good" : "text-destructive")}>
                {h.lulus ? <CheckCircleIcon weight="fill" /> : <XCircleIcon weight="fill" />}
                Ambang {h.ambang} · {h.dijawab}/{h.soal} dijawab
              </p>
            </div>
          ))}
        </div>
        <Lipat judul="Nilai per aspek" className="text-sm">
          <p className="mt-2 text-xs text-muted-foreground">Pilih aspek untuk melompat ke soalnya yang belum bernilai penuh.</p>
          <DaftarAspek
            hasil={aspek}
            onPilih={(h) => {
              const idx = soal.flatMap((s, i) => (s.topik === h.topik ? [i] : []))
              pindah(idx.find((i) => butir[i].nilai < 5) ?? idx[0])
              kartu.current?.scrollIntoView({ behavior: "smooth", block: "start" })
            }}
          />
        </Lipat>
        {galat && (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {galat}
          </p>
        )}
        {dialogKonfirmasi}
      </section>

      <RingkasanPercobaan
        key={dilihat.ke}
        tryoutId={tryout.id}
        ke={dilihat.ke}
        ringkasan={dilihat.ringkasan}
        otomatis={dilihat.ke === keTerakhir && baruSelesai(dilihat)}
        onTersimpan={(r) => onRingkasan(dilihat.ke, r)}
      />

      {selesai.length > 1 && (
        <RiwayatPercobaan
          percobaan={selesai}
          dilihat={ke}
          onPilih={(k) => {
            coretan.segera()
            setKe(k)
            setNo(0)
          }}
        />
      )}

      <div className="flex justify-end">
        <TombolPapan terbuka={papanTerbuka} onUbah={setPapanTerbuka} ada={adaCoretan(no)} />
      </div>
      <div ref={kartu} className="grid scroll-mt-24 gap-4 lg:grid-cols-[1fr_17rem]">
        <KartuSoal key={no} {...propsKartu} />
        <Navigasi className="hidden lg:block" aktif={no} onPilih={pindah} soal={soal} kelas={kelasNilai} tanda={adaCoretan} />
      </div>
      {papanTerbuka && (
        <PanelPapan
          nomor={no + 1}
          kunci={kunci[no]}
          coretan={coretan}
          onTutup={() => setPapanTerbuka(false)}
          soal={<KartuSoal key={no} {...propsKartu} salinan />}
          pindah={geserSoal(no, soal.length, pindah)}
        />
      )}
      <PindahSoal
        no={no}
        onPilih={pindah}
        soal={soal}
        ringkas="Hijau benar, kuning sebagian (TKP atau benar dengan petunjuk), merah salah, garis putus kosong. Titik menandai soal yang ada coretannya."
        kelas={kelasNilai}
        tanda={adaCoretan}
      />
    </>
  )
}

type PropsNavigasi = {
  aktif: number
  onPilih: (i: number) => void
  kelas: (i: number) => string
  /** Soal yang ada coretannya, ditandai titik. */
  tanda?: (i: number) => boolean
  soal: Soal[]
}

function Navigasi({ aktif, onPilih, kelas, tanda, soal, className }: PropsNavigasi & { className?: string }) {
  return (
    <nav aria-label="Nomor soal" className={cn("h-fit rounded-2xl border bg-card p-3 lg:sticky lg:top-24", className)}>
      {(["TWK", "TIU", "TKP"] as const).map((sub) => {
        const idx = soal.flatMap((s, i) => (s.subtes === sub ? [i] : []))
        if (idx.length === 0) return null
        return (
          <div key={sub} className="mb-2 last:mb-0">
            <p className="mb-1 text-xs font-bold text-muted-foreground">{sub}</p>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-6 lg:gap-1">
              {idx.map((i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Soal ${i + 1}${tanda?.(i) ? ", ada coretan" : ""}`}
                  aria-current={i === aktif ? "step" : undefined}
                  onClick={() => onPilih(i)}
                  className={cn(
                    "relative flex h-10 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors hover:bg-muted lg:h-8 lg:rounded-md lg:text-xs",
                    kelas(i),
                    i === aktif && "ring-2 ring-ring ring-offset-1 ring-offset-card",
                  )}
                >
                  {i + 1}
                  {tanda?.(i) && <span aria-hidden="true" className="absolute top-1 right-1 size-1.5 rounded-full bg-current" />}
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

/**
 * Sebelumnya / Berikutnya. Di ponsel tombol tengah membuka nomor soal dalam lembar dari bawah,
 * supaya 110 nomor tidak mendorong soal keluar layar; di layar lebar nomor soal ada di samping.
 */
function PindahSoal({ no, onPilih, soal, kelas, tanda, ringkas }: Omit<PropsNavigasi, "aktif"> & { no: number; ringkas: string }) {
  const [buka, setBuka] = useState(false)
  return (
    <div className="sticky bottom-[6.75rem] z-10 group-data-[fokus]/fokus:bottom-3 flex items-center justify-between gap-2 rounded-2xl border bg-card/95 p-2 shadow-md backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
      <Button variant="outline" disabled={no === 0} onClick={() => onPilih(no - 1)} aria-label="Soal sebelumnya">
        <ArrowLeftIcon weight="bold" /> <span className="hidden sm:inline">Sebelumnya</span>
      </Button>
      <Button variant="outline" className="lg:hidden" onClick={() => setBuka(true)}>
        <GridFourIcon weight="bold" /> Soal {no + 1} / {soal.length}
      </Button>
      <Button variant="outline" disabled={no === soal.length - 1} onClick={() => onPilih(no + 1)} aria-label="Soal berikutnya">
        <span className="hidden sm:inline">Berikutnya</span> <ArrowRightIcon weight="bold" />
      </Button>
      <Sheet side="bottom" open={buka} onOpenChange={setBuka}>
        <SheetContent className="h-auto max-h-[85dvh] rounded-t-3xl sm:max-w-none">
          <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/30" />
          <SheetHeader className="px-5 pt-2 pb-2">
            <SheetTitle>Nomor soal</SheetTitle>
            <SheetDescription>{ringkas}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <Navigasi
              className="border-0 p-0"
              aktif={no}
              soal={soal}
              kelas={kelas}
              tanda={tanda}
              onPilih={(i) => {
                onPilih(i)
                setBuka(false)
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function TombolPapan({
  terbuka,
  onUbah,
  ada = false,
  className,
}: {
  terbuka: boolean
  onUbah: (b: boolean) => void
  ada?: boolean
  className?: string
}) {
  return (
    <Button variant="outline" aria-pressed={terbuka} className={cn(terbuka && "border-primary bg-primary/10 text-primary hover:bg-primary/15", className)} onClick={() => onUbah(!terbuka)}>
      <NotePencilIcon weight={terbuka ? "fill" : "bold"} /> Papan coret
      {ada && !terbuka && <span className="size-1.5 rounded-full bg-primary" aria-label="ada coretan" />}
    </Button>
  )
}

/** Papan coret soal yang sedang dibuka, dalam jendela yang mengambang di atas soal dan mengikuti soal aktif. */
const geserSoal = (no: number, jumlah: number, pindah: (i: number) => void) => ({
  sebelumnya: no > 0 ? () => pindah(no - 1) : undefined,
  berikutnya: no < jumlah - 1 ? () => pindah(no + 1) : undefined,
})

function PanelPapan({
  nomor,
  kunci,
  coretan,
  onTutup,
  soal,
  pindah,
}: {
  nomor: number
  kunci: string
  coretan: ReturnType<typeof useCoretan>
  onTutup: () => void
  soal: ReactNode
  pindah: { sebelumnya?: () => void; berikutnya?: () => void }
}) {
  return (
    <JendelaPapan nomor={nomor} onTutup={onTutup} soal={soal} pindah={pindah}>
      {coretan.peta ? (
        <PapanCoret
          key={kunci}
          className="flex-1"
          label={`Coretan soal ${nomor}`}
          goresan={coretan.peta[kunci] ?? []}
          onUbah={(p) => coretan.ubah(kunci, p)}
          status={coretan.status[kunci]}
        />
      ) : (
        <MemuatPapan galat={coretan.galat} onUlang={coretan.muatUlang} />
      )}
    </JendelaPapan>
  )
}

/** Soal lama menyimpan tabelnya sebagai teks berkolom "|" di `gambar`. */
const tabelLama = (gambar: string): Visual | null => {
  const t = bacaTabel(gambar)
  return t && { jenis: "tabel", judul: "", ...t }
}

const nilaiTerbaik = (s: Soal) => Math.max(...s.pilihan.map((p) => p.nilai))

function KartuSoal({
  soal: s,
  nomor,
  pilih,
  onPilih,
  dinilai = false,
  dipakai = false,
  petunjuk,
  minta,
  salinan = false,
}: {
  soal: Soal
  nomor: number
  /** Salinan di papan yang diperbesar: grup radionya diberi nama lain supaya tidak bercampur dengan kartu di halaman. */
  salinan?: boolean
  pilih: number | null
  onPilih?: (p: number) => void
  dinilai?: boolean
  /** Petunjuk dipakai untuk soal ini di percobaan ini, jadi nilainya separuh. */
  dipakai?: boolean
  /** Isi petunjuk soal ini, bila pernah disusun. Hanya tampil bila `dipakai`. */
  petunjuk?: Petunjuk
  /** Saat mengerjakan: tombol meminta petunjuk. */
  minta?: { memuat: boolean; galat: string | null; onMinta?: () => void }
}) {
  const terbaik = nilaiTerbaik(s)
  const poin = rapiNilai(terbaik * FAKTOR_PETUNJUK)
  const bergambar = s.pilihan.some((p) => p.panel)
  const visual = s.visual ?? tabelLama(s.gambar)
  const tampil = dipakai ? petunjuk : undefined
  // Petunjuk yang dibuka sebelum kartu ini tampil langsung terbuka semua; yang baru tiba dibuka satu per satu.
  const [terlihat, setTerlihat] = useState(() => (dinilai ? Infinity : (tampil?.blok.length ?? 1)))
  const kutipan = kutipanTerbuka(tampil, terlihat)
  return (
    <article className="rounded-2xl border bg-card p-4 shadow-xs sm:p-5" aria-label={`Soal ${nomor}`}>
      <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
        <span className="rounded-full bg-muted px-2 py-0.5 text-foreground">Soal {nomor}</span>
        {s.subtes} · {s.topik}
      </p>
      <p className="mt-3 leading-relaxed whitespace-pre-line">
        <TeksSorot teks={s.tanya} kutipan={kutipan} />
      </p>
      {visual ? (
        <figure className="mt-3 rounded-xl border bg-card p-3">
          {visual.judul && <figcaption className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{visual.judul}</figcaption>}
          <GambarVisual visual={visual} className="mx-auto" />
        </figure>
      ) : (
        s.gambar && <pre className="mt-3 overflow-x-auto rounded-xl bg-muted p-3 font-mono text-lg leading-snug">{s.gambar}</pre>
      )}
      {s.figur && (
        <FigurSoal
          figur={s.figur}
          deskripsi={`Gambar soal: ${s.figur.soal.length} kotak, kotak ke-${s.figur.soal.indexOf(null) + 1} yang dicari`}
        />
      )}
      {tampil ? (
        <PanelPetunjuk
          petunjuk={tampil}
          terlihat={terlihat}
          poin={poin}
          onLanjut={dinilai ? undefined : () => setTerlihat((n) => n + 1)}
        />
      ) : (
        minta && <MintaPetunjuk {...minta} poin={poin} />
      )}
      <fieldset className={cn("mt-4 gap-2", bergambar ? "grid grid-cols-3 sm:grid-cols-5" : "flex flex-col")} disabled={dinilai}>
        <legend className="sr-only">Pilihan jawaban soal {nomor}</legend>
        {s.pilihan.map((p, k) => {
          const dipilih = pilih === k
          const kunci = dinilai && p.nilai === terbaik
          return (
            <label
              key={k}
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                bergambar ? "flex-col items-center gap-2 p-2" : "items-start",
                !dinilai && (dipilih ? "border-primary bg-primary/5" : "hover:bg-muted"),
                dinilai && "cursor-default",
                kunci && "border-good bg-good-soft",
                dinilai && dipilih && !kunci && "border-destructive bg-destructive/10",
              )}
            >
              <input type="radio" name={`soal-${nomor}${salinan ? "-papan" : ""}`} className="sr-only" checked={dipilih} onChange={() => onPilih?.(k)} />
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                  dipilih && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {HURUF[k]}
              </span>
              {p.panel ? (
                <>
                  <KotakFigur panel={p.panel} ukuran={64} />
                  <span className="sr-only">{p.teks}</span>
                </>
              ) : (
                <span className="flex-1 pt-0.5">
                  <span className="whitespace-pre-line">{p.teks}</span>
                  {dinilai && p.alasan && (
                    <span
                      className={cn(
                        "mt-1.5 block border-l-2 pl-2 text-[13px] leading-relaxed text-muted-foreground",
                        kunci ? "border-good" : dipilih ? "border-destructive" : "border-border",
                      )}
                    >
                      <b className={cn("font-semibold", kunci ? "text-good" : dipilih ? "text-destructive" : "text-foreground")}>
                        {s.subtes === "TKP" ? `Nilai ${p.nilai}. ` : kunci ? "Benar. " : "Salah. "}
                      </b>
                      {p.alasan}
                    </span>
                  )}
                </span>
              )}
              {dinilai && <span className="pt-0.5 text-xs font-semibold tabular-nums text-muted-foreground">+{p.nilai}</span>}
            </label>
          )
        })}
      </fieldset>
      {dinilai && (
        <div className="mt-4 rounded-xl bg-muted p-3 text-sm">
          <p className="font-semibold">
            {pilih == null ? (
              <span className="flex items-center gap-1 text-fair">
                <WarningIcon weight="fill" /> Tidak dijawab
              </span>
            ) : (
              `Nilaimu ${rapiNilai(nilaiSoal(s, pilih, dipakai))} dari ${terbaik}${dipakai ? " · dengan petunjuk" : ""}`
            )}
          </p>
          <p className="mt-1 leading-relaxed">{s.bahas}</p>
          {bergambar && s.pilihan.some((p) => p.alasan) && (
            <ul className="mt-2 flex flex-col gap-1 leading-relaxed">
              {s.pilihan.map((p, k) => p.alasan && (
                <li key={k}>
                  <b className={cn(p.nilai === terbaik && "text-good")}>{HURUF[k]}.</b> {p.alasan}
                </li>
              ))}
            </ul>
          )}
          {s.rujukan?.length ? <DaftarSumber judul="Rujukan" tautan={s.rujukan.map(tautanRujukan)} className="mt-3 border-t border-border pt-2" /> : null}
        </div>
      )}
    </article>
  )
}

/** Semua percobaan yang sudah dinilai, dengan selisih nilai dari percobaan sebelumnya. */
function RiwayatPercobaan({
  percobaan,
  dilihat,
  onPilih,
}: {
  percobaan: Percobaan[]
  dilihat: number
  onPilih: (ke: number) => void
}) {
  const nilai = percobaan.map((x) => nilaiTotal(x.skor ?? []))
  const terbaik = Math.max(...nilai)
  return (
    <section aria-label="Riwayat percobaan" className="flex flex-col gap-2 rounded-2xl border bg-card p-4 sm:p-5">
      <h3 className="font-heading font-bold">Riwayat percobaan</h3>
      <p className="text-sm text-muted-foreground">Pilih satu percobaan untuk melihat jawaban dan pembahasannya.</p>
      <ol className="flex flex-col gap-1.5">
        {percobaan.map((x, i) => {
          const selisih = i > 0 ? nilai[i] - nilai[i - 1] : null
          const lulus = (x.skor ?? []).every((h) => h.lulus)
          return (
            <li key={x.ke}>
              <button
                type="button"
                aria-pressed={x.ke === dilihat}
                onClick={() => onPilih(x.ke)}
                className={cn(
                  "flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border p-3 text-left text-sm transition-colors hover:bg-muted",
                  x.ke === dilihat && "border-primary bg-primary/5",
                )}
              >
                <span className="font-semibold">Percobaan ke-{x.ke}</span>
                <span className="text-muted-foreground">{tanggal(x.selesai ?? x.mulai)}</span>
                <span className="ml-auto flex items-center gap-2">
                  {selisih != null && (
                    <span
                      className={cn(
                        "text-xs font-bold tabular-nums",
                        selisih > 0 ? "text-good" : selisih < 0 ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {selisih > 0 ? `+${rapiNilai(selisih)}` : selisih === 0 ? "±0" : rapiNilai(selisih)}
                    </span>
                  )}
                  <span className="font-heading text-base font-extrabold tabular-nums">{rapiNilai(nilai[i])}</span>
                  {nilai[i] === terbaik && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">Terbaik</span>
                  )}
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", lulus ? "bg-good-soft text-good" : "bg-destructive/10 text-destructive")}>
                    {lulus ? "Lolos" : "Belum lolos"}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
