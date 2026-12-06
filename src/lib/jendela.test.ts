import { expect, test } from "vitest"
import { LEBAR_MIN, TINGGI_MIN, bacaTata, jepit, tataAwal, ubahUkuran } from "./jendela"

test("a window dragged past an edge stays fully inside the screen", () => {
  expect(jepit({ x: -50, y: 900, w: 400, h: 300 }, 1000, 700)).toEqual({ x: 0, y: 400, w: 400, h: 300 })
  expect(jepit({ x: 800, y: -10, w: 400, h: 300 }, 1000, 700)).toEqual({ x: 600, y: 0, w: 400, h: 300 })
})

test("rotating to a smaller screen shrinks the window to fit but not below the minimum", () => {
  expect(jepit({ x: 500, y: 100, w: 600, h: 900 }, 750, 1000)).toEqual({ x: 150, y: 100, w: 600, h: 900 })
  expect(jepit({ x: 500, y: 300, w: 900, h: 900 }, 700, 500)).toEqual({ x: 0, y: 0, w: 700, h: 500 })
  expect(jepit({ x: 0, y: 0, w: 100, h: 50 }, 1000, 700)).toEqual({ x: 0, y: 0, w: LEBAR_MIN, h: TINGGI_MIN })
})

test("resizing from the corner, right or bottom edge changes only that side, with a minimum and the screen as the limit", () => {
  const awal = { x: 100, y: 100, w: 400, h: 300 }
  expect(ubahUkuran(awal, "sudut", 50, 80, 1000, 700)).toEqual({ x: 100, y: 100, w: 450, h: 380 })
  expect(ubahUkuran(awal, "kanan", 50, 80, 1000, 700)).toEqual({ x: 100, y: 100, w: 450, h: 300 })
  expect(ubahUkuran(awal, "bawah", 50, 80, 1000, 700)).toEqual({ x: 100, y: 100, w: 400, h: 380 })
  expect(ubahUkuran(awal, "sudut", -1000, -1000, 1000, 700)).toEqual({ x: 100, y: 100, w: LEBAR_MIN, h: TINGGI_MIN })
  expect(ubahUkuran(awal, "sudut", 5000, 5000, 1000, 700)).toEqual({ x: 100, y: 100, w: 900, h: 600 })
})

test("the first layout sits inside the screen at a usable size, on a phone and on a tablet", () => {
  for (const [w, h] of [[360, 640], [1024, 768], [768, 1024]]) {
    const t = tataAwal(w, h)
    expect(t.x).toBeGreaterThanOrEqual(0)
    expect(t.y).toBeGreaterThanOrEqual(0)
    expect(t.x + t.w).toBeLessThanOrEqual(w)
    expect(t.y + t.h).toBeLessThanOrEqual(h)
    expect(t.w).toBeGreaterThanOrEqual(Math.min(LEBAR_MIN, w))
  }
})

test("a stored layout is read back, and a missing or damaged one is ignored", () => {
  expect(bacaTata(JSON.stringify({ x: 1, y: 2, w: 300, h: 400 }))).toEqual({ x: 1, y: 2, w: 300, h: 400 })
  expect(bacaTata(null)).toBeNull()
  expect(bacaTata("{")).toBeNull()
  expect(bacaTata(JSON.stringify({ x: 1, y: "a", w: 3, h: 4 }))).toBeNull()
})
