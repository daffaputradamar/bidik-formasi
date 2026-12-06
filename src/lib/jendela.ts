/**
 * Letak jendela papan coret yang mengambang: posisi dan ukuran dalam piksel CSS, relatif terhadap
 * area aman layar (layar dikurangi safe area). Satu tata letak untuk semua soal, diingat di perangkat.
 */
export interface Tata {
  x: number
  y: number
  w: number
  h: number
}

export const LEBAR_MIN = 280
export const TINGGI_MIN = 240

/** Menjaga jendela tetap utuh di dalam area `lebar` x `tinggi`: mengecilkannya bila perlu, lalu menggesernya masuk. */
export function jepit(t: Tata, lebar: number, tinggi: number): Tata {
  const w = Math.round(Math.max(Math.min(LEBAR_MIN, lebar), Math.min(t.w, lebar)))
  const h = Math.round(Math.max(Math.min(TINGGI_MIN, tinggi), Math.min(t.h, tinggi)))
  return {
    w,
    h,
    x: Math.round(Math.min(Math.max(0, t.x), lebar - w)),
    y: Math.round(Math.min(Math.max(0, t.y), tinggi - h)),
  }
}

/** Letak pertama: di kanan, setinggi sebagian besar layar, tidak lebih lebar dari separuh layar lebar. */
export function tataAwal(lebar: number, tinggi: number): Tata {
  const w = Math.min(lebar, Math.max(LEBAR_MIN, Math.min(520, lebar / 2)))
  const h = Math.min(tinggi, Math.max(TINGGI_MIN, Math.min(640, tinggi * 0.7)))
  return jepit({ x: lebar - w, y: tinggi - h, w, h }, lebar, tinggi)
}

/** Sisi jendela yang ditarik: arah perubahan lebar dan tinggi. */
export type Pegangan = "kanan" | "bawah" | "sudut"

/** Jendela `awal` setelah pegangan ditarik (dx, dy) piksel, tidak lebih kecil dari ukuran minimum. */
export function ubahUkuran(awal: Tata, pegangan: Pegangan, dx: number, dy: number, lebar: number, tinggi: number): Tata {
  const w = pegangan === "bawah" ? awal.w : Math.min(lebar - awal.x, Math.max(LEBAR_MIN, awal.w + dx))
  const h = pegangan === "kanan" ? awal.h : Math.min(tinggi - awal.y, Math.max(TINGGI_MIN, awal.h + dy))
  return jepit({ ...awal, w, h }, lebar, tinggi)
}

/** Tata dari localStorage; null bila tidak ada atau rusak. */
export function bacaTata(teks: string | null): Tata | null {
  if (!teks) return null
  try {
    const t = JSON.parse(teks)
    return [t?.x, t?.y, t?.w, t?.h].every((n) => Number.isFinite(n)) ? { x: t.x, y: t.y, w: t.w, h: t.h } : null
  } catch {
    return null
  }
}
