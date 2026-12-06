import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { AntreanCoretan, type StatusSimpan } from "./antrean-coretan"
import { LEBAR, MAKS_GORESAN, SkemaPapan, TEKANAN_BAKU, TINGGI, kenaHapus, keTitikPapan, tambahTitik, type Goresan } from "./coretan"

const garis = (titik: number[], tebal = 4): Goresan => ({ warna: "tinta", tebal, titik })

test("a pointer position maps to board units at any element width, clamped to the board", () => {
  expect(keTitikPapan(250, 100, 500, 0.5)).toEqual([500, 200, 50])
  expect(keTitikPapan(250, 100, 1000, null)).toEqual([250, 100, TEKANAN_BAKU])
  expect(keTitikPapan(-5, 9999, 500, 1.2)).toEqual([0, TINGGI, 100])
  expect(keTitikPapan(9999, 0, 500, 0)).toEqual([LEBAR, 0, 0])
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

test("the API accepts a real board and rejects bad colours, odd point lists, points off the board, and oversize boards", () => {
  expect(SkemaPapan.safeParse([garis([1, 2, 3, 4, 5, 6])]).success).toBe(true)
  expect(SkemaPapan.safeParse([]).success).toBe(true)
  expect(SkemaPapan.safeParse([{ warna: "hijau", tebal: 4, titik: [1, 2, 3] }]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1, 2, 3, 4])]).success).toBe(false)
  expect(SkemaPapan.safeParse([garis([1, TINGGI + 1, 3])]).success).toBe(false)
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
