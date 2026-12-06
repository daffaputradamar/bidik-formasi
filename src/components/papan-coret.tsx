"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type PointerEvent as PointerEventReact } from "react"
import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CornersInIcon,
  CornersOutIcon,
  DotsSixIcon,
  EraserIcon,
  FrameCornersIcon,
  HandIcon,
  PencilSimpleIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react"
import { getStroke } from "perfect-freehand"
import { Button } from "@/components/ui/button"
import { useKonfirmasi } from "@/components/ui/konfirmasi"
import { Spinner } from "@/components/ui/spinner"
import { AntreanCoretan, type StatusSimpan } from "@/lib/antrean-coretan"
import {
  PANDANG_AWAL,
  WARNA,
  cubit,
  geser,
  kenaHapus,
  keTitik,
  muatLagi,
  pandangBuka,
  pasKeIsi,
  tambahTitik,
  tebalUntuk,
  zoom,
  zoomDi,
  type Coretan,
  type Goresan,
  type Pandang,
  type Papan,
  type Warna,
} from "@/lib/coretan"
import { bacaTata, jepit, tataAwal, ubahUkuran, type Pegangan, type Tata } from "@/lib/jendela"
import { cn } from "@/lib/utils"

/** Tebal pena dan jari-jari penghapus dalam piksel layar; di dunia mengikuti perbesaran saat menulis. */
const TEBAL_PX = 2
const HAPUS_PX = 7
/** Satu goresan paling banyak 3000 titik; sisanya diabaikan sampai pena diangkat. */
const MAKS_TITIK = 9000

const NAMA_WARNA: Record<Warna, string> = { tinta: "Hitam", merah: "Merah", biru: "Biru" }
const WARNA_TERANG: Record<Exclude<Warna, "tinta">, string> = { merah: "#dc2626", biru: "#2563eb" }
const WARNA_GELAP: Record<Exclude<Warna, "tinta">, string> = { merah: "#f87171", biru: "#60a5fa" }

type Alat = { jenis: "pena"; warna: Warna } | { jenis: "hapus" } | { jenis: "geser" }
type Xy = [number, number]

/**
 * Satu gerakan di papan. Menulis dan menghapus dipegang satu pointer; menggeser dan mencubit
 * dipegang satu atau dua pointer (`jari`), dengan pandangan saat jumlah jari terakhir berubah (v0, m0, d0)
 * dan pandangan sebelum gerakan (`asal`) untuk membatalkan geseran telapak tangan.
 */
type Gerak =
  | { jenis: "tulis"; id: number; perangkat: string; pos: Xy; g: Goresan }
  | { jenis: "hapus"; id: number; perangkat: string; pos: Xy }
  | { jenis: "geser"; perangkat: string; jari: Map<number, Xy>; asal: Pandang; v0: Pandang; m0: Xy; d0: number }

/**
 * Begitu pena pernah dipakai di halaman ini, jari tidak lagi menulis di papan mana pun: satu jari
 * menggeser, dua jari menggeser dan mencubit, dan telapak yang menempel saat menulis diabaikan.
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
 * Bentuk satu goresan dalam satuan dunia: garis tepi berisi dari perfect-freehand, yang lebarnya
 * mengikuti tekanan (tekanan baku menghasilkan `tebal`). Goresan yang sudah jadi tidak berubah,
 * jadi bentuknya disimpan dan menggeser atau memperbesar hanya menggambar ulang.
 */
const bentukJadi = new WeakMap<Goresan, Path2D>()

function bentuk(g: Goresan, jadi: boolean): Path2D {
  const ada = jadi ? bentukJadi.get(g) : undefined
  if (ada) return ada
  const t = g.titik
  const p = new Path2D()
  if (t.length === 3) {
    p.arc(t[0], t[1], (g.tebal * (0.4 + (1.2 * t[2]) / 100)) / 2, 0, Math.PI * 2)
  } else {
    const titik: [number, number, number][] = []
    for (let i = 0; i < t.length; i += 3) titik.push([t[i], t[i + 1], t[i + 2] / 100])
    const tepi = getStroke(titik, { size: g.tebal, thinning: 0.6, smoothing: 0.5, streamline: 0.3, simulatePressure: false, last: jadi })
    if (tepi.length > 0) {
      p.moveTo(tepi[0][0], tepi[0][1])
      for (let i = 1; i < tepi.length; i++) {
        const [ax, ay] = tepi[i]
        const [bx, by] = tepi[(i + 1) % tepi.length]
        p.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
      }
      p.closePath()
    }
  }
  if (jadi) bentukJadi.set(g, p)
  return p
}

/** Kanvas selebar elemennya (dikali DPR), kosong, dengan transformasi dunia ke layar pandangan `v`. */
function siapkanKanvas(c: HTMLCanvasElement, v: Pandang) {
  const dpr = window.devicePixelRatio || 1
  const w = Math.round(c.clientWidth * dpr)
  const h = Math.round(c.clientHeight * dpr)
  if (c.width !== w || c.height !== h) {
    c.width = w
    c.height = h
  }
  const ctx = c.getContext("2d")!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const s = v.k * dpr
  ctx.setTransform(s, 0, 0, s, -v.x * s, -v.y * s)
  return ctx
}

/** Jarak titik grid di dunia: kelipatan dua dari 40 satuan, supaya di layar selalu 14 sampai 28 px. */
function jarakGrid(k: number) {
  let g = 40
  while (g * k < 14) g *= 2
  while (g * k >= 28) g /= 2
  return g
}

const bisaDiketik = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))

/**
 * Papan coret tak berbatas satu soal. Tanpa `onUbah` papan hanya bisa digeser dan diperbesar.
 * Kanvas bawah menggambar goresan yang sudah jadi; kanvas atas hanya goresan yang sedang ditulis.
 * Pandangan (geser dan perbesaran) hanya ada di layar: mengubahnya tidak pernah menyimpan apa pun.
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
  const lembar = useRef<HTMLDivElement>(null)
  const bawah = useRef<HTMLCanvasElement>(null)
  const atas = useRef<HTMLCanvasElement>(null)
  const teksZoom = useRef<HTMLSpanElement>(null)
  const warnaKanvas = useWarnaKanvas(bingkai)
  const [alat, setAlat] = useState<Alat>({ jenis: "pena", warna: "tinta" })
  const [riwayat, setRiwayat] = useState<Papan[]>([])
  const [tanya, dialogKonfirmasi] = useKonfirmasi()
  const [spasi, setSpasi] = useState(false)
  const [menggeser, setMenggeser] = useState(false)
  const pandang = useRef<Pandang | null>(null)
  /** Papan yang tergambar: prop terbaru, atau papan selama satu gerakan menghapus. */
  const papan = useRef(goresan)
  const sementara = useRef<Papan | null>(null)
  const gerak = useRef<Gerak | null>(null)
  const diAtas = useRef(false)
  const bingkaiGambar = useRef(0)
  const bisaUbah = !!onUbah
  const penuh = !muatLagi(goresan)

  const gambar = useCallback(() => {
    bingkaiGambar.current = 0
    const v = pandang.current
    const cb = bawah.current
    const ca = atas.current
    if (!v || !cb || !ca || cb.clientWidth === 0) return
    const ctxB = siapkanKanvas(cb, v)
    for (const g of sementara.current ?? papan.current) {
      ctxB.fillStyle = warnaKanvas(g.warna)
      ctxB.fill(bentuk(g, true))
    }
    const ctxA = siapkanKanvas(ca, v)
    const s = gerak.current
    if (s?.jenis === "tulis") {
      ctxA.fillStyle = warnaKanvas(s.g.warna)
      ctxA.fill(bentuk(s.g, false))
    }
    const l = lembar.current
    if (l) {
      const jarak = jarakGrid(v.k) * v.k
      const ox = (((-v.x * v.k) % jarak) + jarak) % jarak
      const oy = (((-v.y * v.k) % jarak) + jarak) % jarak
      l.style.backgroundSize = `${jarak}px ${jarak}px`
      l.style.backgroundPosition = `${ox - jarak / 2}px ${oy - jarak / 2}px`
    }
    if (teksZoom.current) teksZoom.current.textContent = `${Math.round(zoom(v) * 100)}%`
  }, [warnaKanvas])

  const jadwal = useCallback(() => {
    if (!bingkaiGambar.current) bingkaiGambar.current = requestAnimationFrame(gambar)
  }, [gambar])

  const ubahPandang = (v: Pandang) => {
    pandang.current = v
    jadwal()
  }

  useEffect(() => {
    papan.current = goresan
    jadwal()
  }, [goresan, jadwal])

  useEffect(() => () => cancelAnimationFrame(bingkaiGambar.current), [])

  // Papan dibuka dipaskan ke isinya begitu ukurannya diketahui; setelah itu ukuran berubah hanya menggambar ulang.
  useEffect(() => {
    const l = lembar.current
    if (!l) return
    const amati = new ResizeObserver(() => {
      if (l.clientWidth === 0) return
      pandang.current ??= pandangBuka(papan.current, l.clientWidth, l.clientHeight)
      gambar()
    })
    amati.observe(l)
    return () => amati.disconnect()
  }, [gambar])

  // Roda menggeser; ctrl/cmd + roda (juga cubitan trackpad) memperbesar di sekitar kursor.
  // Pendengar sendiri karena onWheel React pasif dan tidak bisa mencegah halaman ikut bergulir.
  useEffect(() => {
    const c = atas.current
    if (!c) return
    const roda = (e: WheelEvent) => {
      const v = pandang.current
      if (!v) return
      e.preventDefault()
      const satuan = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? c.clientHeight : 1
      if (e.ctrlKey || e.metaKey) {
        const r = c.getBoundingClientRect()
        const dy = Math.max(-50, Math.min(50, e.deltaY * satuan))
        ubahPandang(zoomDi(v, e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * 0.01)))
      } else {
        ubahPandang(geser(v, -e.deltaX * satuan, -e.deltaY * satuan))
      }
    }
    // Safari iOS: cubitan di papan tidak boleh memperbesar halaman.
    const cegah = (e: Event) => e.preventDefault()
    c.addEventListener("wheel", roda, { passive: false })
    c.addEventListener("gesturestart", cegah)
    return () => {
      c.removeEventListener("wheel", roda)
      c.removeEventListener("gesturestart", cegah)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Spasi ditahan saat kursor di atas papan: menyeret dengan mouse menggeser.
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.code !== "Space") return
      if (e.type === "keyup") return setSpasi(false)
      if (!diAtas.current || bisaDiketik(e.target)) return
      e.preventDefault()
      setSpasi(true)
    }
    addEventListener("keydown", tekan)
    addEventListener("keyup", tekan)
    return () => {
      removeEventListener("keydown", tekan)
      removeEventListener("keyup", tekan)
    }
  }, [])

  const posisi = (e: { clientX: number; clientY: number }): Xy => {
    const r = atas.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }

  const titikDari = (e: PointerEvent | React.PointerEvent) => {
    const [sx, sy] = posisi(e)
    return keTitik(pandang.current!, sx, sy, e.pointerType === "pen" ? e.pressure : null)
  }

  const simpan = (baru: Papan) => {
    setRiwayat((r) => [...r.slice(-49), goresan])
    onUbah?.(baru)
  }

  const hapusDi = (x: number, y: number) => {
    const sekarang = sementara.current ?? papan.current
    const sisa = sekarang.filter((g) => !kenaHapus(g, x, y, HAPUS_PX / pandang.current!.k))
    if (sisa.length === sekarang.length) return
    sementara.current = sisa
    jadwal()
  }

  /** Pandangan acuan sebuah geseran diperbarui setiap kali jumlah jarinya berubah. */
  const dasarGeser = (g: Extract<Gerak, { jenis: "geser" }>) => {
    const [a, b] = [...g.jari.values()]
    g.v0 = pandang.current!
    g.m0 = b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a
    g.d0 = b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }

  const mulaiGeser = (perangkat: string, jari: [number, Xy][]) => {
    const g: Gerak = { jenis: "geser", perangkat, jari: new Map(jari), asal: pandang.current!, v0: pandang.current!, m0: [0, 0], d0: 0 }
    dasarGeser(g)
    gerak.current = g
    setMenggeser(true)
  }

  /** Membatalkan gerakan berjalan tanpa meninggalkan jejak: goresan dibuang, hapusan dan geseran dikembalikan. */
  const batalkan = () => {
    const g = gerak.current
    if (g?.jenis === "geser") pandang.current = g.asal
    sementara.current = null
    gerak.current = null
    setMenggeser(false)
    jadwal()
  }

  const aksiUntuk = (e: React.PointerEvent): "tulis" | "hapus" | "geser" | null => {
    if (e.pointerType === "mouse") {
      if (e.button === 1 || spasi) return "geser"
      if (e.button !== 0) return null
    }
    if (e.pointerType === "touch" && adaPena) return "geser"
    if (!bisaUbah || alat.jenis === "geser") return "geser"
    return alat.jenis === "hapus" ? "hapus" : "tulis"
  }

  function turun(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!pandang.current) return
    const pos = posisi(e)
    let g = gerak.current
    if (e.pointerType === "pen") {
      adaPena = true
      // Telapak tangan yang lebih dulu menyentuh papan dibatalkan begitu pena turun.
      if (g?.perangkat === "touch") {
        batalkan()
        g = null
      }
    }
    if (g) {
      // Jari kedua: goresan jari pertama dibuang, keduanya menggeser dan mencubit.
      if (e.pointerType !== "touch" || g.perangkat !== "touch") return
      e.currentTarget.setPointerCapture(e.pointerId)
      if (g.jenis === "geser") {
        if (g.jari.size >= 2) return
        g.jari.set(e.pointerId, pos)
        dasarGeser(g)
        return
      }
      const pertama: [number, Xy] = [g.id, g.pos]
      batalkan()
      mulaiGeser("touch", [pertama, [e.pointerId, pos]])
      return
    }
    const aksi = aksiUntuk(e)
    if (!aksi) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    if (aksi === "geser") return mulaiGeser(e.pointerType, [[e.pointerId, pos]])
    const [x, y, p] = titikDari(e)
    if (aksi === "hapus") {
      gerak.current = { jenis: "hapus", id: e.pointerId, perangkat: e.pointerType, pos }
      hapusDi(x, y)
      return
    }
    if (penuh) return
    const tebal = tebalUntuk(pandang.current, TEBAL_PX)
    gerak.current = { jenis: "tulis", id: e.pointerId, perangkat: e.pointerType, pos, g: { warna: alat.jenis === "pena" ? alat.warna : "tinta", tebal, titik: [x, y, p] } }
    jadwal()
  }

  function gerakPointer(e: React.PointerEvent<HTMLCanvasElement>) {
    const g = gerak.current
    if (!g) return
    if (g.jenis === "geser") {
      if (!g.jari.has(e.pointerId)) return
      g.jari.set(e.pointerId, posisi(e))
      const [a, b] = [...g.jari.values()]
      const m: Xy = b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a
      ubahPandang(cubit(g.v0, g.m0, g.d0, m, b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0))
      return
    }
    if (g.id !== e.pointerId) return
    g.pos = posisi(e)
    const daftar = e.nativeEvent.getCoalescedEvents?.() ?? []
    const jarakMin = Math.max(1, 1 / pandang.current!.k)
    for (const ev of daftar.length ? daftar : [e.nativeEvent]) {
      const titik = titikDari(ev)
      if (g.jenis === "hapus") hapusDi(titik[0], titik[1])
      else if (g.g.titik.length < MAKS_TITIK) tambahTitik(g.g.titik, titik, jarakMin)
    }
    if (g.jenis === "tulis") jadwal()
  }

  function naik(e: React.PointerEvent<HTMLCanvasElement>) {
    const g = gerak.current
    if (!g) return
    if (g.jenis === "geser") {
      if (!g.jari.delete(e.pointerId)) return
      if (g.jari.size > 0) return dasarGeser(g)
      gerak.current = null
      setMenggeser(false)
      return
    }
    if (g.id !== e.pointerId) return
    gerak.current = null
    if (g.jenis === "hapus") {
      const sisa = sementara.current
      sementara.current = null
      if (sisa) {
        papan.current = sisa
        simpan(sisa)
      }
      return
    }
    if (e.type !== "pointercancel") {
      // Goresan langsung pindah ke kanvas bawah supaya tidak berkedip sebelum papan baru tiba lewat prop.
      papan.current = [...goresan, g.g]
      simpan(papan.current)
    }
    gambar()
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

  function pusatkan() {
    const l = lembar.current
    if (l) ubahPandang(goresan.length ? pasKeIsi(goresan, l.clientWidth, l.clientHeight) : PANDANG_AWAL)
  }

  const teksStatus = useMemo(() => {
    if (!status) return null
    if (status === "menyimpan") return "Menyimpan…"
    if (status === "gagal") return "Belum tersimpan, mencoba lagi…"
    return "Tersimpan"
  }, [status])

  const tombolAlat = (a: Alat, nama: string, ikon: ReactNode) => {
    const aktif = alat.jenis === a.jenis && (a.jenis !== "pena" || (alat.jenis === "pena" && alat.warna === a.warna))
    return (
      <Button
        key={nama}
        variant="ghost"
        size="icon-sm"
        aria-label={nama}
        aria-pressed={aktif}
        onClick={() => setAlat(a)}
        className={cn("shrink-0", aktif && "bg-muted ring-2 ring-ring")}
      >
        {ikon}
      </Button>
    )
  }

  const kursor = menggeser ? "cursor-grabbing" : spasi || alat.jenis === "geser" || !bisaUbah ? "cursor-grab" : "cursor-crosshair"

  return (
    <div ref={bingkai} className={cn("flex min-h-0 flex-col gap-2 text-foreground", className)}>
      {bisaUbah && (
        <div role="toolbar" aria-label="Alat coret" className="flex shrink-0 items-center gap-1 overflow-x-auto">
          {WARNA.map((w) =>
            tombolAlat(
              { jenis: "pena", warna: w },
              `Pena ${NAMA_WARNA[w].toLowerCase()}`,
              <PencilSimpleIcon weight="fill" style={{ color: w === "tinta" ? undefined : WARNA_TERANG[w] }} className="size-5" />,
            ),
          )}
          {tombolAlat({ jenis: "hapus" }, "Penghapus", <EraserIcon weight="fill" className="size-5" />)}
          {tombolAlat({ jenis: "geser" }, "Geser", <HandIcon weight="fill" className="size-5" />)}
          <span className="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden="true" />
          <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label="Urungkan" disabled={riwayat.length === 0} onClick={urungkan}>
            <ArrowUUpLeftIcon weight="bold" className="size-5" />
          </Button>
          <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label="Bersihkan papan" disabled={goresan.length === 0} onClick={bersihkan}>
            <TrashIcon weight="bold" className="size-5" />
          </Button>
          <span className="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden="true" />
          <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label="Pusatkan" title="Pusatkan semua coretan" onClick={pusatkan}>
            <FrameCornersIcon weight="bold" className="size-5" />
          </Button>
          <span ref={teksZoom} aria-label="Perbesaran" className="w-11 shrink-0 text-center text-xs text-muted-foreground tabular-nums">
            100%
          </span>
        </div>
      )}
      <div
        ref={lembar}
        className="relative min-h-0 flex-1 overflow-hidden rounded-xl border bg-card [-webkit-touch-callout:none] select-none"
        style={{ backgroundImage: "radial-gradient(circle, color-mix(in oklab, currentColor 16%, transparent) 1px, transparent 1.5px)" }}
      >
        <canvas ref={bawah} aria-hidden="true" className="absolute inset-0 size-full" />
        <canvas
          ref={atas}
          role="img"
          aria-label={`${label}: ${goresan.length} goresan`}
          data-goresan={goresan.length}
          className={cn("absolute inset-0 size-full touch-none", kursor)}
          onPointerDown={turun}
          onPointerMove={gerakPointer}
          onPointerUp={naik}
          onPointerCancel={naik}
          onPointerEnter={() => (diAtas.current = true)}
          onPointerLeave={() => (diAtas.current = false)}
          onContextMenu={(e) => e.preventDefault()}
        />
        {bisaUbah && goresan.length === 0 && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
            Coret hitunganmu di sini. Papannya tak berbatas: geser dengan dua jari, cubit untuk memperbesar.
          </p>
        )}
        {teksStatus && (
          <span
            role="status"
            className={cn(
              "pointer-events-none absolute bottom-2 left-2 rounded-md bg-card/90 px-1.5 py-0.5 text-xs",
              status === "gagal" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {teksStatus}
          </span>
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

const KUNCI_TATA = "bidik:papan-jendela"

/**
 * Jendela papan coret yang mengambang di atas tryout (dan di atas lapisan mode fokus, di bawah dialog).
 * Diseret dari judulnya, diubah ukurannya dari sisi kanan, bawah, atau sudut, tetap di dalam layar dan
 * safe area. Letak dan ukurannya satu untuk semua soal, diingat di perangkat ini; tidak pernah dikirim.
 */
/**
 * Saat diperbesar, `soal` (kartu soal yang sama, pilihannya tetap bisa dijawab) tampil di samping papan
 * pada layar mendatar dan di atasnya pada layar tegak; `pindah` menambah tombol soal sebelumnya/berikutnya.
 */
export function JendelaPapan({
  nomor,
  onTutup,
  children,
  soal,
  pindah,
}: {
  nomor: number
  onTutup: () => void
  children: ReactNode
  soal?: ReactNode
  pindah?: { sebelumnya?: () => void; berikutnya?: () => void }
}) {
  const [soalTampil, setSoalTampil] = useState(true)
  const area = useRef<HTMLDivElement>(null)
  const [layar, setLayar] = useState<{ w: number; h: number } | null>(null)
  const [simpanan, setSimpanan] = useState<Tata | null>(() =>
    typeof window === "undefined" ? null : bacaTata(localStorage.getItem(KUNCI_TATA)),
  )
  const [besar, setBesar] = useState(false)
  const seret = useRef<{ id: number; px: number; py: number; awal: Tata; pegangan: Pegangan | null; akhir: Tata } | null>(null)

  useEffect(() => {
    const a = area.current
    if (!a) return
    const amati = new ResizeObserver(() => setLayar({ w: a.clientWidth, h: a.clientHeight }))
    amati.observe(a)
    return () => amati.disconnect()
  }, [])

  useEffect(() => {
    if (!besar) return
    const tekan = (e: KeyboardEvent) => e.key === "Escape" && setBesar(false)
    addEventListener("keydown", tekan)
    return () => removeEventListener("keydown", tekan)
  }, [besar])

  const tata = layar && jepit(simpanan ?? tataAwal(layar.w, layar.h), layar.w, layar.h)

  const mulai = (pegangan: Pegangan | null, e: React.PointerEvent<HTMLElement>) => {
    if (!tata || besar || (e.pointerType === "mouse" && e.button !== 0)) return
    if (pegangan === null && (e.target as HTMLElement).closest("button")) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    seret.current = { id: e.pointerId, px: e.clientX, py: e.clientY, awal: tata, pegangan, akhir: tata }
  }
  const geserJendela = (e: React.PointerEvent<HTMLElement>) => {
    const s = seret.current
    if (!s || s.id !== e.pointerId || !layar) return
    const dx = e.clientX - s.px
    const dy = e.clientY - s.py
    s.akhir = s.pegangan
      ? ubahUkuran(s.awal, s.pegangan, dx, dy, layar.w, layar.h)
      : jepit({ ...s.awal, x: s.awal.x + dx, y: s.awal.y + dy }, layar.w, layar.h)
    setSimpanan(s.akhir)
  }
  const lepas = (e: React.PointerEvent<HTMLElement>) => {
    const s = seret.current
    if (s?.id !== e.pointerId) return
    seret.current = null
    try {
      localStorage.setItem(KUNCI_TATA, JSON.stringify(s.akhir))
    } catch {}
  }
  const pegangan = (p: Pegangan, kelas: string, nama?: string) => (
    <div
      aria-hidden={nama ? undefined : true}
      aria-label={nama}
      role={nama ? "separator" : undefined}
      className={cn("absolute touch-none", kelas)}
      onPointerDown={(e) => mulai(p, e)}
      onPointerMove={geserJendela}
      onPointerUp={lepas}
      onPointerCancel={lepas}
    />
  )

  return (
    <div
      ref={area}
      className="pointer-events-none fixed z-[45]"
      style={{
        top: "calc(env(safe-area-inset-top) + 0.5rem)",
        right: "calc(env(safe-area-inset-right) + 0.5rem)",
        bottom: "calc(env(safe-area-inset-bottom) + 0.5rem)",
        left: "calc(env(safe-area-inset-left) + 0.5rem)",
      }}
    >
      {tata && (
        <section
          aria-label={`Papan coret soal ${nomor}`}
          data-jendela={besar ? "besar" : "mengambang"}
          className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-2xl ring-1 ring-black/5"
          style={besar ? { left: 0, top: 0, width: "100%", height: "100%" } : { left: tata.x, top: tata.y, width: tata.w, height: tata.h }}
        >
          <header
            className={cn("flex shrink-0 touch-none items-center gap-1 border-b py-1 pr-1 pl-3 select-none", !besar && "cursor-move")}
            onPointerDown={(e) => mulai(null, e)}
            onPointerMove={geserJendela}
            onPointerUp={lepas}
            onPointerCancel={lepas}
            onDoubleClick={(e) => !(e.target as HTMLElement).closest("button") && setBesar((b) => !b)}
          >
            {!besar && <DotsSixIcon weight="bold" className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">Coretan · Soal {nomor}</h2>
            {besar && pindah && (
              <>
                <Button variant="ghost" size="icon-sm" aria-label="Soal sebelumnya" disabled={!pindah.sebelumnya} onClick={pindah.sebelumnya}>
                  <CaretLeftIcon weight="bold" className="size-5" />
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label="Soal berikutnya" disabled={!pindah.berikutnya} onClick={pindah.berikutnya}>
                  <CaretRightIcon weight="bold" className="size-5" />
                </Button>
              </>
            )}
            {besar && soal && (
              <Button variant="ghost" size="sm" aria-pressed={soalTampil} onClick={() => setSoalTampil((b) => !b)}>
                {soalTampil ? "Sembunyikan soal" : "Tampilkan soal"}
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label={besar ? "Kecilkan" : "Perbesar"} onClick={() => setBesar((b) => !b)}>
              {besar ? <CornersInIcon weight="bold" className="size-5" /> : <CornersOutIcon weight="bold" className="size-5" />}
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Tutup" title="Tutup papan coret" onClick={onTutup}>
              <XIcon weight="bold" className="size-5" />
            </Button>
          </header>
          {besar && soal && soalTampil ? (
            <BagiSoal nomor={nomor} soal={soal}>
              {children}
            </BagiSoal>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col p-2">{children}</div>
          )}
          {!besar && (
            <>
              {pegangan("kanan", "top-0 right-0 bottom-4 w-2 cursor-ew-resize")}
              {pegangan("bawah", "right-4 bottom-0 left-0 h-2 cursor-ns-resize")}
              {pegangan("sudut", "right-0 bottom-0 size-6 cursor-nwse-resize", "Ubah ukuran papan")}
              <span aria-hidden="true" className="pointer-events-none absolute right-1 bottom-1 size-3 rounded-br-lg border-r-2 border-b-2 border-muted-foreground/50" />
            </>
          )}
        </section>
      )}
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

/** Papan coret dibuka atau ditutup, diingat di perangkat ini. Bawaannya tertutup. */
export function usePapanTerbuka() {
  const [terbuka, setTerbuka] = useState(() => typeof window !== "undefined" && localStorage.getItem(KUNCI_TERBUKA) === "1")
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
    <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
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

const KUNCI_BAGI = "bidik:papan-bagi"
const BAGI_AWAL = { mendatar: 0.4, tegak: 0.42 }
const BAGI_MIN = 0.15
const BAGI_MAKS = 0.8
const jepitBagi = (n: number) => Math.min(BAGI_MAKS, Math.max(BAGI_MIN, n))

const MEDIA_MENDATAR = "(orientation: landscape)"
const ikutiOrientasi = (ubah: () => void) => {
  const m = matchMedia(MEDIA_MENDATAR)
  m.addEventListener("change", ubah)
  return () => m.removeEventListener("change", ubah)
}

function bacaBagi(): typeof BAGI_AWAL {
  try {
    const x = JSON.parse(localStorage.getItem(KUNCI_BAGI) ?? "null")
    if (typeof x?.mendatar === "number" && typeof x?.tegak === "number") return { mendatar: jepitBagi(x.mendatar), tegak: jepitBagi(x.tegak) }
  } catch {}
  return BAGI_AWAL
}

/**
 * Papan yang diperbesar dibagi dua: soal di kiri (mendatar) atau di atas (tegak), papan di sisanya.
 * Garis pembaginya bisa digeser; bagian soal disimpan per orientasi di perangkat ini.
 */
function BagiSoal({ nomor, soal, children }: { nomor: number; soal: ReactNode; children: ReactNode }) {
  const mendatar = useSyncExternalStore(ikutiOrientasi, () => matchMedia(MEDIA_MENDATAR).matches, () => true)
  const [bagi, setBagi] = useState(bacaBagi)
  const wadah = useRef<HTMLDivElement>(null)
  const sisi = mendatar ? "mendatar" : "tegak"
  const nilai = bagi[sisi]

  const atur = (n: number, simpan: boolean) =>
    setBagi((b) => {
      const baru = { ...b, [sisi]: jepitBagi(n) }
      if (simpan) localStorage.setItem(KUNCI_BAGI, JSON.stringify(baru))
      return baru
    })

  const ukur = (e: PointerEventReact) => {
    const r = wadah.current!.getBoundingClientRect()
    return mendatar ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height
  }

  return (
    <div ref={wadah} className={cn("flex min-h-0 flex-1", mendatar ? "flex-row" : "flex-col")}>
      <aside
        aria-label={`Soal ${nomor}`}
        className="shrink-0 overflow-y-auto overscroll-contain bg-background/60 p-2"
        style={mendatar ? { width: `${nilai * 100}%` } : { height: `${nilai * 100}%` }}
      >
        {soal}
      </aside>
      <div
        role="separator"
        aria-label="Geser pembatas soal dan papan"
        aria-orientation={mendatar ? "vertical" : "horizontal"}
        aria-valuemin={BAGI_MIN * 100}
        aria-valuemax={BAGI_MAKS * 100}
        aria-valuenow={Math.round(nilai * 100)}
        tabIndex={0}
        className={cn(
          "group relative z-10 flex shrink-0 touch-none items-center justify-center bg-border outline-ring/50 select-none focus-visible:outline-2",
          mendatar ? "w-px cursor-col-resize" : "h-px cursor-row-resize",
        )}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          e.preventDefault()
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && atur(ukur(e), false)}
        onPointerUp={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          e.currentTarget.releasePointerCapture(e.pointerId)
          atur(ukur(e), true)
        }}
        onKeyDown={(e) => {
          const langkah = { ArrowLeft: -0.05, ArrowUp: -0.05, ArrowRight: 0.05, ArrowDown: 0.05 }[e.key]
          if (langkah == null) return
          e.preventDefault()
          atur(nilai + langkah, true)
        }}
      >
        <span aria-hidden="true" className={cn("absolute", mendatar ? "inset-y-0 -inset-x-3" : "inset-x-0 -inset-y-3")} />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none rounded-full bg-muted-foreground/45 group-hover:bg-muted-foreground/70 group-active:bg-primary",
            mendatar ? "h-12 w-1.5" : "h-1.5 w-12",
          )}
        />
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col p-2">{children}</div>
    </div>
  )
}
