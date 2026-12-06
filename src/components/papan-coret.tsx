"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowUUpLeftIcon, EraserIcon, PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { useKonfirmasi } from "@/components/ui/konfirmasi"
import { Spinner } from "@/components/ui/spinner"
import { AntreanCoretan, type StatusSimpan } from "@/lib/antrean-coretan"
import {
  LEBAR,
  TINGGI,
  WARNA,
  kenaHapus,
  keTitikPapan,
  lebarGaris,
  muatLagi,
  tambahTitik,
  type Coretan,
  type Goresan,
  type Papan,
  type Warna,
} from "@/lib/coretan"
import { cn } from "@/lib/utils"

const TEBAL = 4
const JARI_HAPUS = 14
/** Satu goresan paling banyak 3000 titik; sisanya diabaikan sampai pena diangkat. */
const MAKS_TITIK = 9000

const NAMA_WARNA: Record<Warna, string> = { tinta: "Hitam", merah: "Merah", biru: "Biru" }
const WARNA_TERANG: Record<Exclude<Warna, "tinta">, string> = { merah: "#dc2626", biru: "#2563eb" }
const WARNA_GELAP: Record<Exclude<Warna, "tinta">, string> = { merah: "#f87171", biru: "#60a5fa" }

type Alat = { jenis: "pena"; warna: Warna } | { jenis: "hapus" }

/**
 * Penolakan telapak tangan: begitu pena pernah dipakai di halaman ini, sentuhan jari tidak lagi
 * menggambar di papan mana pun, karena telapak yang menempel saat menulis juga terbaca sebagai jari.
 */
let adaPena = false

/** Warna kanvas menurut tema; tinta mengambil warna teks elemen papan. */
function useWarnaKanvas(ref: React.RefObject<HTMLElement | null>) {
  const [tema, setTema] = useState(0)
  useEffect(() => {
    const amati = new MutationObserver(() => setTema((n) => n + 1))
    amati.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] })
    return () => amati.disconnect()
  }, [])
  return useCallback(
    (w: Warna) => {
      void tema
      if (w === "tinta") return ref.current ? getComputedStyle(ref.current).color : "#111"
      return (document.documentElement.classList.contains("dark") ? WARNA_GELAP : WARNA_TERANG)[w]
    },
    [ref, tema],
  )
}

/**
 * Satu goresan: kurva kuadrat lewat titik tengah antartitik, jadi garisnya halus tanpa sudut.
 * Lebar mengikuti tekanan pena. Ruas berturut-turut yang lebarnya sama (dibulatkan ke seperempat
 * piksel) digambar sebagai satu path, karena sambungan antar-path tampak sebagai bintik.
 */
function gambarGoresan(ctx: CanvasRenderingContext2D, g: Goresan, warna: string, skala: number) {
  const t = g.titik
  ctx.strokeStyle = warna
  ctx.fillStyle = warna
  if (t.length < 6) {
    ctx.beginPath()
    ctx.arc(t[0] * skala, t[1] * skala, (lebarGaris(g.tebal, t[2]) * skala) / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  const n = t.length / 3
  let ax = t[0] * skala
  let ay = t[1] * skala
  let lebar = -1
  for (let i = 1; i < n; i++) {
    const x = t[i * 3] * skala
    const y = t[i * 3 + 1] * skala
    const akhir = i === n - 1
    const mx = akhir ? x : (x + t[(i + 1) * 3] * skala) / 2
    const my = akhir ? y : (y + t[(i + 1) * 3 + 1] * skala) / 2
    const l = Math.max(0.5, Math.round(lebarGaris(g.tebal, t[i * 3 + 2]) * skala * 4) / 4)
    if (l !== lebar) {
      if (lebar > 0) ctx.stroke()
      ctx.beginPath()
      ctx.lineWidth = lebar = l
      ctx.moveTo(ax, ay)
    }
    ctx.quadraticCurveTo(x, y, mx, my)
    ax = mx
    ay = my
  }
  ctx.stroke()
}

function siapkanKanvas(c: HTMLCanvasElement) {
  const lebar = c.clientWidth
  const dpr = window.devicePixelRatio || 1
  const w = Math.round(lebar * dpr)
  const h = Math.round(((lebar * TINGGI) / LEBAR) * dpr)
  if (c.width !== w || c.height !== h) {
    c.width = w
    c.height = h
  }
  const ctx = c.getContext("2d")!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  return { ctx, skala: w / LEBAR }
}

/**
 * Papan coret satu soal. Tanpa `onUbah` papan hanya menampilkan coretan.
 * Kanvas bawah menggambar goresan yang sudah jadi; kanvas atas hanya goresan yang sedang ditulis,
 * jadi menulis tidak menggambar ulang seluruh papan di setiap gerakan.
 */
export function PapanCoret({
  goresan,
  onUbah,
  status,
  label,
  className,
}: {
  goresan: Papan
  onUbah?: (p: Papan) => void
  status?: StatusSimpan
  label: string
  className?: string
}) {
  const bingkai = useRef<HTMLDivElement>(null)
  const bawah = useRef<HTMLCanvasElement>(null)
  const atas = useRef<HTMLCanvasElement>(null)
  const warnaKanvas = useWarnaKanvas(bingkai)
  const [alat, setAlat] = useState<Alat>({ jenis: "pena", warna: "tinta" })
  const [riwayat, setRiwayat] = useState<Papan[]>([])
  const [tanya, dialogKonfirmasi] = useKonfirmasi()
  const [ukuran, setUkuran] = useState(0)
  /** Papan selama satu gerakan menghapus; ditulis sekali saat jari diangkat. */
  const sementara = useRef<Papan | null>(null)
  const sedang = useRef<{ id: number; jenis: string; g: Goresan } | null>(null)
  const bisaUbah = !!onUbah
  const penuh = !muatLagi(goresan)

  const gambarBawah = useCallback(
    (papan: Papan) => {
      const c = bawah.current
      if (!c || c.clientWidth === 0) return
      const { ctx, skala } = siapkanKanvas(c)
      for (const g of papan) gambarGoresan(ctx, g, warnaKanvas(g.warna), skala)
    },
    [warnaKanvas],
  )

  useEffect(() => {
    const c = bawah.current
    if (!c) return
    const amati = new ResizeObserver(() => setUkuran(c.clientWidth))
    amati.observe(c)
    return () => amati.disconnect()
  }, [])

  useEffect(() => {
    gambarBawah(sementara.current ?? goresan)
  }, [goresan, gambarBawah, ukuran])

  const gambarAtas = () => {
    const c = atas.current
    if (!c) return
    const { ctx, skala } = siapkanKanvas(c)
    const s = sedang.current
    if (s) gambarGoresan(ctx, s.g, warnaKanvas(s.g.warna), skala)
  }

  const titikDari = (e: React.PointerEvent<HTMLCanvasElement> | PointerEvent) => {
    const r = atas.current!.getBoundingClientRect()
    return keTitikPapan(e.clientX - r.left, e.clientY - r.top, r.width, e.pointerType === "pen" ? e.pressure : null)
  }

  const simpan = (baru: Papan) => {
    setRiwayat((r) => [...r.slice(-49), goresan])
    onUbah?.(baru)
  }

  const hapusDi = (x: number, y: number) => {
    const papan = sementara.current ?? goresan
    const sisa = papan.filter((g) => !kenaHapus(g, x, y, JARI_HAPUS))
    if (sisa.length === papan.length) return
    sementara.current = sisa
    gambarBawah(sisa)
  }

  function turun(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!bisaUbah) return
    if (e.pointerType === "pen") {
      adaPena = true
      // Telapak tangan yang lebih dulu menyentuh papan dibatalkan begitu pena turun.
      if (sedang.current?.jenis === "touch") {
        sedang.current = null
        gambarAtas()
      }
    } else if (e.pointerType === "touch" && adaPena) {
      return
    }
    if (sedang.current) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const [x, y, p] = titikDari(e)
    if (alat.jenis === "hapus") {
      sedang.current = { id: e.pointerId, jenis: e.pointerType, g: { warna: "tinta", tebal: 1, titik: [] } }
      hapusDi(x, y)
      return
    }
    if (penuh) return
    sedang.current = { id: e.pointerId, jenis: e.pointerType, g: { warna: alat.warna, tebal: TEBAL, titik: [x, y, p] } }
    gambarAtas()
  }

  function gerak(e: React.PointerEvent<HTMLCanvasElement>) {
    const s = sedang.current
    if (!s || s.id !== e.pointerId) return
    const daftar = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of daftar.length ? daftar : [e.nativeEvent]) {
      const titik = titikDari(ev)
      if (alat.jenis === "hapus") hapusDi(titik[0], titik[1])
      else if (s.g.titik.length < MAKS_TITIK) tambahTitik(s.g.titik, titik)
    }
    if (alat.jenis === "pena") gambarAtas()
  }

  function naik(e: React.PointerEvent<HTMLCanvasElement>) {
    const s = sedang.current
    if (!s || s.id !== e.pointerId) return
    sedang.current = null
    if (alat.jenis === "hapus") {
      const sisa = sementara.current
      sementara.current = null
      if (sisa) simpan(sisa)
      return
    }
    if (e.type !== "pointercancel") {
      // Goresan langsung pindah ke kanvas bawah supaya tidak berkedip sebelum papan baru tergambar.
      const c = bawah.current
      if (c && c.width > 0) gambarGoresan(c.getContext("2d")!, s.g, warnaKanvas(s.g.warna), c.width / LEBAR)
      simpan([...goresan, s.g])
    }
    gambarAtas()
  }

  async function bersihkan() {
    const yakin = await tanya({
      judul: "Bersihkan papan ini?",
      keterangan: "Semua coretan di soal ini dihapus. Kamu masih bisa mengurungkannya selama soal ini terbuka.",
      setuju: "Bersihkan",
      bahaya: true,
    })
    if (yakin) simpan([])
  }

  function urungkan() {
    const sebelum = riwayat.at(-1)
    if (!sebelum) return
    setRiwayat((r) => r.slice(0, -1))
    onUbah?.(sebelum)
  }

  const teksStatus = useMemo(() => {
    if (!status) return null
    if (status === "menyimpan") return "Menyimpan…"
    if (status === "gagal") return "Belum tersimpan, mencoba lagi…"
    return "Tersimpan"
  }, [status])

  return (
    <div ref={bingkai} className={cn("flex flex-col gap-2 text-foreground", className)}>
      {bisaUbah && (
        <div role="toolbar" aria-label="Alat coret" className="flex flex-wrap items-center gap-1">
          {WARNA.map((w) => {
            const aktif = alat.jenis === "pena" && alat.warna === w
            return (
              <Button
                key={w}
                variant="ghost"
                size="icon"
                aria-label={`Pena ${NAMA_WARNA[w].toLowerCase()}`}
                aria-pressed={aktif}
                onClick={() => setAlat({ jenis: "pena", warna: w })}
                className={cn(aktif && "bg-muted ring-2 ring-ring")}
              >
                <PencilSimpleIcon weight="fill" style={{ color: w === "tinta" ? undefined : WARNA_TERANG[w] }} className="size-5" />
              </Button>
            )
          })}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Penghapus"
            aria-pressed={alat.jenis === "hapus"}
            onClick={() => setAlat({ jenis: "hapus" })}
            className={cn(alat.jenis === "hapus" && "bg-muted ring-2 ring-ring")}
          >
            <EraserIcon weight="fill" className="size-5" />
          </Button>
          <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
          <Button variant="ghost" size="icon" aria-label="Urungkan" disabled={riwayat.length === 0} onClick={urungkan}>
            <ArrowUUpLeftIcon weight="bold" className="size-5" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Bersihkan papan" disabled={goresan.length === 0} onClick={bersihkan}>
            <TrashIcon weight="bold" className="size-5" />
          </Button>
          {teksStatus && (
            <span role="status" className={cn("ml-auto text-xs", status === "gagal" ? "text-destructive" : "text-muted-foreground")}>
              {teksStatus}
            </span>
          )}
        </div>
      )}
      <div
        className="relative w-full overflow-hidden rounded-xl border bg-card [-webkit-touch-callout:none] select-none"
        style={{ aspectRatio: `${LEBAR} / ${TINGGI}` }}
      >
        <canvas ref={bawah} aria-hidden="true" className="absolute inset-0 size-full" />
        <canvas
          ref={atas}
          role="img"
          aria-label={`${label}: ${goresan.length} goresan`}
          data-goresan={goresan.length}
          className={cn("absolute inset-0 size-full", bisaUbah && "cursor-crosshair touch-none")}
          onPointerDown={turun}
          onPointerMove={gerak}
          onPointerUp={naik}
          onPointerCancel={naik}
          onContextMenu={(e) => e.preventDefault()}
        />
        {bisaUbah && goresan.length === 0 && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
            Coret hitunganmu di sini dengan pena atau jari.
          </p>
        )}
        {penuh && bisaUbah && (
          <p className="pointer-events-none absolute right-2 bottom-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
            Papan penuh. Hapus beberapa coretan dulu.
          </p>
        )}
      </div>
      {dialogKonfirmasi}
    </div>
  )
}

/**
 * Coretan satu percobaan: dimuat sekali, diubah per soal, disimpan lewat AntreanCoretan.
 * Saat halaman ditutup, yang belum terkirim dikirim dengan keepalive.
 */
export function useCoretan(id: string, ke: number) {
  const untuk = `${id}:${ke}`
  const [muatan, setMuatan] = useState<{ untuk: string; peta: Coretan } | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const [status, setStatus] = useState<Record<string, StatusSimpan>>({})
  const [ulang, setUlang] = useState(0)

  const antrean = useMemo(
    () =>
      new AntreanCoretan(
        async (kunci, goresan, keepalive) => {
          const body = JSON.stringify({ ke, kunci, goresan })
          const res = await fetch(`/api/latihan/${id}/coretan`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body,
            // Peramban menolak keepalive di atas 64 KB; papan sebesar itu dikirim biasa.
            keepalive: keepalive && body.length < 60_000,
          })
          if (!res.ok) throw new Error(`Server membalas ${res.status}`)
        },
        (k, s) => setStatus((x) => (x[k] === s ? x : { ...x, [k]: s })),
      ),
    [id, ke],
  )

  useEffect(() => {
    const lepas = () => antrean.lepas()
    addEventListener("pagehide", lepas)
    return () => {
      removeEventListener("pagehide", lepas)
      antrean.segera()
    }
  }, [antrean])

  useEffect(() => {
    let batal = false
    fetch(`/api/latihan/${id}/coretan?ke=${ke}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error ?? `Server membalas ${res.status}`)
        if (!batal) {
          setGalat(null)
          setMuatan({ untuk: `${id}:${ke}`, peta: json as Coretan })
        }
      })
      .catch((e: Error) => !batal && setGalat(e.message))
    return () => {
      batal = true
    }
  }, [id, ke, ulang])

  const peta = muatan?.untuk === untuk ? muatan.peta : null
  return {
    peta,
    galat: peta ? null : galat,
    status,
    muatUlang: () => setUlang((n) => n + 1),
    ubah: (kunci: string, papan: Papan) => {
      setMuatan((m) => m && { ...m, peta: { ...m.peta, [kunci]: papan } })
      antrean.ubah(kunci, papan)
    },
    segera: () => antrean.segera(),
  }
}

const KUNCI_TERBUKA = "bidik:papan-coret"

/** Papan coret dibuka atau ditutup, diingat di perangkat ini. Bawaannya terbuka. */
export function usePapanTerbuka() {
  const [terbuka, setTerbuka] = useState(() => typeof window === "undefined" || localStorage.getItem(KUNCI_TERBUKA) !== "0")
  const ubah = (b: boolean) => {
    setTerbuka(b)
    try {
      localStorage.setItem(KUNCI_TERBUKA, b ? "1" : "0")
    } catch {}
  }
  return [terbuka, ubah] as const
}

export function MemuatPapan({ galat, onUlang }: { galat: string | null; onUlang: () => void }) {
  return (
    <div
      className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground"
      style={{ aspectRatio: `${LEBAR} / ${TINGGI}` }}
    >
      {galat ? (
        <>
          <p role="alert" className="text-destructive">
            Coretan gagal dimuat: {galat}
          </p>
          <Button variant="outline" size="sm" onClick={onUlang}>
            Coba lagi
          </Button>
        </>
      ) : (
        <p className="flex items-center gap-2">
          <Spinner /> Memuat coretan…
        </p>
      )}
    </div>
  )
}
