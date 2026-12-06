import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { AntreanCoretan, type StatusSimpan } from "./antrean-coretan"
import {
  BATAS,
  MAKS_GORESAN,
  PANDANG_AWAL,
  SKALA_AWAL,
  SkemaPapan,
  TEKANAN_BAKU,
  ZOOM_MAKS,
  ZOOM_MIN,
  cubit,
  geser,
  kenaHapus,
  keDunia,
  keLayar,
  keTitik,
  pandangBuka,
  pasKeIsi,
  tambahTitik,
  tebalUntuk,
  zoomDi,
  type Goresan,
  type Pandang,
} from "./coretan"

const garis = (titik: number[], tebal = 4): Goresan => ({ warna: "tinta", tebal, titik })
const dekat = (a: number[], b: number[]) => a.forEach((n, i) => expect(n).toBeCloseTo(b[i], 6))

test("screen to world to screen returns the same point at any pan and zoom", () => {
  for (const v of [PANDANG_AWAL, { x: -300, y: 1200, k: 0.125 }, { x: 4567.5, y: -89, k: 2 }, { x: 0.3, y: 0.7, k: 0.77 }]) {
    for (const [sx, sy] of [[0, 0], [123.4, 567.8], [-20, 900]]) dekat(keLayar(v, ...keDunia(v, sx, sy)), [sx, sy])
  }
  expect(keDunia(PANDANG_AWAL, 250, 100)).toEqual([500, 200])
  expect(keDunia({ x: -1000, y: 50, k: 2 }, 10, 20)).toEqual([-995, 60])
})

test("panning moves the content with the finger: the world point under it follows", () => {
  const v = { x: 100, y: 100, k: 0.5 }
  const w = keDunia(v, 50, 60)
  dekat(keLayar(geser(v, 30, -40), ...w), [80, 20])
})

test("zooming around a point keeps that point fixed and stays within 25%..400%", () => {
  const v: Pandang = { x: 40, y: -70, k: 0.5 }
  for (const f of [1.7, 0.6, 3]) {
    const z = zoomDi(v, 210, 330, f)
    expect(z.k).toBeCloseTo(0.5 * f)
    dekat(keDunia(z, 210, 330), keDunia(v, 210, 330))
  }
  expect(zoomDi(v, 0, 0, 100).k).toBe(SKALA_AWAL * ZOOM_MAKS)
  expect(zoomDi(v, 0, 0, 0.001).k).toBe(SKALA_AWAL * ZOOM_MIN)
  const terbatas = zoomDi(v, 300, 200, 100)
  dekat(keDunia(terbatas, 300, 200), keDunia(v, 300, 200))
})

test("a two-finger pinch keeps the world point under the fingers' midpoint and scales by their spread", () => {
  const v0: Pandang = { x: 10, y: 20, k: 0.5 }
  const w = keDunia(v0, 200, 200)
  const v = cubit(v0, [200, 200], 100, [260, 150], 200)
  expect(v.k).toBeCloseTo(1)
  dekat(keLayar(v, ...w), [260, 150])
})

test("fit to content centres every stroke in view, never zooms in past 100%, and an empty board opens at the origin", () => {
  const papan = [garis([-2000, -1000, 50, 3000, 1500, 50])]
  const v = pasKeIsi(papan, 800, 600)
  const [x0, y0] = keLayar(v, -2000, -1000)
  const [x1, y1] = keLayar(v, 3000, 1500)
  for (const n of [x0, y0]) expect(n).toBeGreaterThanOrEqual(0)
  expect(x1).toBeLessThanOrEqual(800)
  expect(y1).toBeLessThanOrEqual(600)
  expect((x0 + x1) / 2).toBeCloseTo(400)
  expect((y0 + y1) / 2).toBeCloseTo(300)
  expect(pasKeIsi([garis([10, 10, 50, 20, 20, 50])], 800, 600).k).toBe(SKALA_AWAL)
  const raksasa = pasKeIsi([garis([-BATAS, 0, 50, BATAS, 0, 50])], 800, 600)
  expect(raksasa.k).toBe(SKALA_AWAL * ZOOM_MIN)
  dekat(keLayar(raksasa, 0, 0), [400, 300])
  expect(pasKeIsi([], 800, 600)).toEqual(PANDANG_AWAL)
  expect(pandangBuka([], 300, 300)).toEqual(PANDANG_AWAL)
})

test("an old 0..1000 board opens exactly as before when it fits, and is fitted when it does not", () => {
  const lama = [garis([100, 100, 50, 900, 800, 50])]
  expect(pandangBuka(lama, 500, 500)).toEqual(PANDANG_AWAL)
  const sempit = pandangBuka(lama, 300, 600)
  expect(sempit.k).toBeLessThan(SKALA_AWAL)
  expect(keLayar(sempit, 900, 800)[0]).toBeLessThanOrEqual(300)
  expect(pandangBuka([garis([-50, 10, 50])], 500, 500)).not.toEqual(PANDANG_AWAL)
})

test("a pointer maps to world units at the current view, clamped to the world bounds", () => {
  expect(keTitik(PANDANG_AWAL, 250, 100, 0.5)).toEqual([500, 200, 50])
  expect(keTitik({ x: -2000, y: 300, k: 2 }, 10, 20, null)).toEqual([-1995, 310, TEKANAN_BAKU])
  expect(keTitik({ x: BATAS, y: -BATAS, k: 0.125 }, 9999, -9999, 1.2)).toEqual([BATAS, -BATAS, 100])
})

test("new strokes keep about the same on-screen width at any zoom", () => {
  expect(tebalUntuk(PANDANG_AWAL, 2)).toBe(4)
  expect(tebalUntuk({ x: 0, y: 0, k: 2 }, 2)).toBe(1)
  expect(tebalUntuk({ x: 0, y: 0, k: 0.125 }, 2)).toBe(16)
})

test("points closer than the minimum distance are skipped but keep the highest pressure", () => {
  const t = tambahTitik([], [10, 10, 20])
  tambahTitik(t, [11, 10, 60])
  expect(t).toEqual([10, 10, 60])
  tambahTitik(t, [20, 10, 30])
  expect(t).toEqual([10, 10, 60, 20, 10, 30])
})

test("the eraser hits a stroke near any of its segments, a dot near its point, and misses far ones", () => {
  const g = garis([0, 0, 50, 100, 0, 50, 100, 100, 50])
  expect(kenaHapus(g, 50, 5, 4)).toBe(true)
  expect(kenaHapus(g, 105, 60, 4)).toBe(true)
  expect(kenaHapus(g, 50, 50, 4)).toBe(false)
  expect(kenaHapus(garis([300, 300, 50]), 305, 300, 4)).toBe(true)
})

test("the eraser works in world units at any zoom: the same screen touch hits the same stroke", () => {
  const g = garis([-4000, 2000, 50, -3000, 2000, 50], 2)
  const hapusPx = 7
  for (const k of [0.125, 0.5, 2]) {
    const v: Pandang = { x: -3600 - 100 / k, y: 2000 - 100 / k, k }
    const [lx, ly] = keLayar(v, -3500, 2000)
    const kena = (dyPx: number) => kenaHapus(g, ...keDunia(v, lx, ly + dyPx), hapusPx / k)
    expect(kena(5)).toBe(true)
    expect(kena(-30)).toBe(false)
  }
})

test("the API accepts negative and large world coordinates and rejects bad colours, odd lists, out-of-range points, and oversize boards", () => {
  expect(SkemaPapan.safeParse([garis([1, 2, 3, 4, 5, 6])]).success).toBe(true)
  expect(SkemaPapan.safeParse([garis([-BATAS, BATAS, 0, -42_000, 99_999, 100])]).success).toBe(true)
  expect(SkemaPapan.safeParse([]).success).toBe(true)
  expect(SkemaPapan.safeParse([{ warna: "hijau", tebal: 4, titik: [1, 2, 3] }]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1, 2, 3, 4])]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([BATAS + 1, 2, 3])]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1, -BATAS - 1, 3])]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1, 2, 101])]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1, 2, -1])]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1.5, 2, 3])]).success).toBe(false)
  expect(SkemaPapan.safeParse(Array.from({ length: MAKS_GORESAN + 1 }, () => garis([1, 2, 3]))).success).toBe(false)
  expect(SkemaPapan.safeParse(Array.from({ length: 3 }, () => garis(Array.from({ length: 30_000 }, () => 1)))).success).toBe(false)
})

// ---------- antrean simpan

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

type Kiriman = { kunci: string; papan: Goresan[]; keepalive: boolean; selesai: (ok: boolean) => void }

function siapkan() {
  const kiriman: Kiriman[] = []
  const status: Record<string, StatusSimpan> = {}
  const antrean = new AntreanCoretan(
    (kunci, papan, keepalive) =>
      new Promise<void>((res, rej) => {
        kiriman.push({ kunci, papan, keepalive, selesai: (ok) => (ok ? res() : rej(new Error("gagal"))) })
      }),
    (k, s) => {
      status[k] = s
    },
    800,
  )
  return { kiriman, status, antrean }
}

const papan = (n: number) => Array.from({ length: n }, () => garis([1, 2, 3]))

test("strokes save once, 800 ms after the last one", async () => {
  const { kiriman, status, antrean } = siapkan()
  antrean.ubah("0:0", papan(1))
  await vi.advanceTimersByTimeAsync(500)
  antrean.ubah("0:0", papan(2))
  await vi.advanceTimersByTimeAsync(799)
  expect(kiriman).toHaveLength(0)
  expect(status["0:0"]).toBe("menyimpan")
  await vi.advanceTimersByTimeAsync(1)
  expect(kiriman.map((k) => k.papan.length)).toEqual([2])
  kiriman[0].selesai(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(status["0:0"]).toBe("tersimpan")
})

test("only one request per board is in flight; the latest board follows when it returns", async () => {
  const { kiriman, status, antrean } = siapkan()
  antrean.ubah("0:0", papan(1))
  await vi.advanceTimersByTimeAsync(800)
  antrean.ubah("0:0", papan(2))
  antrean.ubah("0:0", papan(3))
  await vi.advanceTimersByTimeAsync(2000)
  expect(kiriman).toHaveLength(1)
  kiriman[0].selesai(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(kiriman.map((k) => k.papan.length)).toEqual([1, 3])
  expect(status["0:0"]).toBe("menyimpan")
  kiriman[1].selesai(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(status["0:0"]).toBe("tersimpan")
})

test("a failed save keeps the board and retries it", async () => {
  const { kiriman, status, antrean } = siapkan()
  antrean.ubah("0:0", papan(2))
  await vi.advanceTimersByTimeAsync(800)
  kiriman[0].selesai(false)
  await vi.advanceTimersByTimeAsync(0)
  expect(status["0:0"]).toBe("gagal")
  await vi.advanceTimersByTimeAsync(2000)
  expect(kiriman.map((k) => k.papan.length)).toEqual([2, 2])
  kiriman[1].selesai(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(status["0:0"]).toBe("tersimpan")
})

test("switching question sends at once, and leaving the page sends what is left with keepalive", async () => {
  const { kiriman, antrean } = siapkan()
  antrean.ubah("0:0", papan(1))
  antrean.segera("0:0")
  expect(kiriman).toHaveLength(1)
  antrean.ubah("0:1", papan(4))
  antrean.lepas()
  expect(kiriman.map((k) => [k.kunci, k.keepalive])).toEqual([
    ["0:0", false],
    ["0:1", true],
  ])
  await vi.advanceTimersByTimeAsync(5000)
  expect(kiriman).toHaveLength(2)
})
