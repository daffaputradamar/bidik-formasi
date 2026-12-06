import { z } from "zod"

/**
 * Coretan: papan tulis tak berbatas per soal per percobaan, tempat menghitung dengan pena atau jari.
 *
 * Satu papan adalah Goresan[]. Koordinat goresan adalah koordinat dunia: bilangan bulat bebas dalam
 * ±BATAS, tidak bergantung pada ukuran layar, geseran, maupun perbesaran. `titik` datar berisi
 * [x, y, tekanan, x, y, tekanan, ...], tekanan 0 sampai 100. Papan lama (0..1000 persegi) sudah sah
 * sebagai koordinat dunia. Pandangan (geser dan perbesaran) hanya keadaan layar, tidak disimpan.
 */

export const BATAS = 100_000
/** Piksel CSS per satuan dunia pada perbesaran 100%: papan lama 1000 satuan tampil kira-kira selebar 500 px, seperti dulu. */
export const SKALA_AWAL = 0.5
export const ZOOM_MIN = 0.25
export const ZOOM_MAKS = 4

/** "tinta" mengikuti tema (hitam di terang, putih di gelap). */
export const WARNA = ["tinta", "merah", "biru"] as const
export type Warna = (typeof WARNA)[number]

export interface Goresan {
  warna: Warna
  tebal: number
  titik: number[]
}

export type Papan = Goresan[]
/** { "<urutan bagian>:<indeks soal>": Papan } untuk satu percobaan. */
export type Coretan = Record<string, Papan>

export const MAKS_GORESAN = 500
export const MAKS_ANGKA = 80_000
export const TEKANAN_BAKU = 50

export const KunciSoal = z.string().regex(/^\d{1,3}:\d{1,3}$/)

const SkemaGoresan = z.object({
  warna: z.enum(WARNA),
  tebal: z.number().int().min(1).max(40),
  titik: z
    .array(z.number().int())
    .min(3)
    .max(MAKS_ANGKA)
    .refine((t) => t.length % 3 === 0, "titik harus kelipatan tiga")
    .refine(
      (t) => t.every((n, i) => (i % 3 === 2 ? n >= 0 && n <= 100 : Math.abs(n) <= BATAS)),
      "titik di luar papan",
    ),
})

/** Papan dari luar (badan permintaan): ditolak utuh bila ada yang tidak sah. */
export const SkemaPapan = z
  .array(SkemaGoresan)
  .max(MAKS_GORESAN)
  .refine((p) => jumlahAngka(p) <= MAKS_ANGKA, "papan terlalu penuh")

export const jumlahAngka = (p: Papan) => p.reduce((n, g) => n + g.titik.length, 0)

/** Papan masih bisa menerima satu goresan lagi. */
export const muatLagi = (p: Papan) => p.length < MAKS_GORESAN && jumlahAngka(p) < MAKS_ANGKA - 3000

const batas = (n: number, min: number, maks: number) => Math.min(maks, Math.max(min, Math.round(n)))

// ---------- pandangan: dunia <-> layar

/** Titik dunia di pojok kiri atas papan, dan `k` piksel CSS per satuan dunia. */
export interface Pandang {
  x: number
  y: number
  k: number
}

export const PANDANG_AWAL: Pandang = { x: 0, y: 0, k: SKALA_AWAL }

/** Perbesaran untuk pengguna: 1 berarti 100%. */
export const zoom = (v: Pandang) => v.k / SKALA_AWAL

export const keDunia = (v: Pandang, sx: number, sy: number): [number, number] => [v.x + sx / v.k, v.y + sy / v.k]
export const keLayar = (v: Pandang, wx: number, wy: number): [number, number] => [(wx - v.x) * v.k, (wy - v.y) * v.k]

/** Menggeser isi papan sejauh (dx, dy) piksel layar. */
export const geser = (v: Pandang, dx: number, dy: number): Pandang => ({ ...v, x: v.x - dx / v.k, y: v.y - dy / v.k })

/** Mengalikan perbesaran dengan `faktor` (dibatasi ZOOM_MIN..ZOOM_MAKS) sambil menahan titik layar (sx, sy) di tempatnya. */
export function zoomDi(v: Pandang, sx: number, sy: number, faktor: number): Pandang {
  const k = Math.min(SKALA_AWAL * ZOOM_MAKS, Math.max(SKALA_AWAL * ZOOM_MIN, v.k * faktor))
  const [wx, wy] = keDunia(v, sx, sy)
  return { x: wx - sx / k, y: wy - sy / k, k }
}

/**
 * Dua jari: pandangan saat gerakan dimulai (`v0`, titik tengah m0, jarak d0) ke titik tengah m dan jarak d.
 * Titik dunia yang tadinya di bawah m0 kini di bawah m, diperbesar d / d0.
 */
export const cubit = (v0: Pandang, m0: [number, number], d0: number, m: [number, number], d: number) =>
  zoomDi(geser(v0, m[0] - m0[0], m[1] - m0[1]), m[0], m[1], d0 > 0 ? d / d0 : 1)

/** Kotak yang memuat semua goresan beserta tebalnya, dalam satuan dunia; null bila papan kosong. */
export function kotakIsi(p: Papan): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const g of p) {
    const r = lebarGaris(g.tebal, 100) / 2
    for (let i = 0; i < g.titik.length; i += 3) {
      x0 = Math.min(x0, g.titik[i] - r)
      x1 = Math.max(x1, g.titik[i] + r)
      y0 = Math.min(y0, g.titik[i + 1] - r)
      y1 = Math.max(y1, g.titik[i + 1] + r)
    }
  }
  return x0 === Infinity ? null : { x0, y0, x1, y1 }
}

const TEPI_PAS = 24

/**
 * Semua goresan masuk ke papan selebar `lebar` x `tinggi` piksel dan berada di tengah. Tidak diperbesar
 * melewati 100%, jadi satu goresan kecil tidak tiba-tiba memenuhi layar. Papan kosong: pandangan awal.
 */
export function pasKeIsi(p: Papan, lebar: number, tinggi: number): Pandang {
  const kotak = kotakIsi(p)
  if (!kotak) return PANDANG_AWAL
  const w = Math.max(1, kotak.x1 - kotak.x0)
  const h = Math.max(1, kotak.y1 - kotak.y0)
  const k = Math.max(
    SKALA_AWAL * ZOOM_MIN,
    Math.min(SKALA_AWAL, (lebar - 2 * TEPI_PAS) / w, (tinggi - 2 * TEPI_PAS) / h),
  )
  return { x: (kotak.x0 + kotak.x1) / 2 - lebar / 2 / k, y: (kotak.y0 + kotak.y1) / 2 - tinggi / 2 / k, k }
}

/**
 * Pandangan saat papan dibuka: papan yang muat di pandangan awal tampil persis seperti dulu
 * (titik 0,0 di pojok kiri atas, 100%); papan yang lebih luas dipaskan ke isinya.
 */
export function pandangBuka(p: Papan, lebar: number, tinggi: number): Pandang {
  const kotak = kotakIsi(p)
  if (!kotak) return PANDANG_AWAL
  const [kiri, atas] = keLayar(PANDANG_AWAL, kotak.x0, kotak.y0)
  const [kanan, bawah] = keLayar(PANDANG_AWAL, kotak.x1, kotak.y1)
  return kiri >= 0 && atas >= 0 && kanan <= lebar && bawah <= tinggi ? PANDANG_AWAL : pasKeIsi(p, lebar, tinggi)
}

/**
 * Titik pointer (piksel layar relatif terhadap papan) dalam satuan dunia, dibatasi ±BATAS.
 * `tekanan` adalah PointerEvent.pressure 0..1; null untuk mouse dan jari, yang memakai tekanan baku.
 */
export function keTitik(v: Pandang, sx: number, sy: number, tekanan: number | null): [number, number, number] {
  const [wx, wy] = keDunia(v, sx, sy)
  return [batas(wx, -BATAS, BATAS), batas(wy, -BATAS, BATAS), tekanan == null ? TEKANAN_BAKU : batas(tekanan * 100, 0, 100)]
}

/**
 * Menambah titik ke goresan yang sedang ditulis. Titik yang terlalu dekat dengan titik sebelumnya
 * dilewati supaya papan tidak cepat penuh; tekanannya tetap diperbarui.
 */
export function tambahTitik(titik: number[], [x, y, p]: [number, number, number], jarakMin = 2): number[] {
  const n = titik.length
  if (n >= 3 && Math.hypot(x - titik[n - 3], y - titik[n - 2]) < jarakMin) {
    titik[n - 1] = Math.max(titik[n - 1], p)
    return titik
  }
  titik.push(x, y, p)
  return titik
}

/** Lebar garis dalam satuan dunia pada satu tekanan; tekanan baku menghasilkan `tebal`. */
export const lebarGaris = (tebal: number, tekanan: number) => tebal * (0.4 + (1.2 * tekanan) / 100)

/** Tebal goresan baru dalam satuan dunia, supaya di layar selalu kira-kira `px` piksel pada perbesaran apa pun. */
export const tebalUntuk = (v: Pandang, px: number) => batas(px / v.k, 1, 40)

/** Goresan yang tersentuh penghapus berjari-jari `r` di (x, y), dalam satuan dunia. */
export function kenaHapus(g: Goresan, x: number, y: number, r: number): boolean {
  const t = g.titik
  const jangkau = r + lebarGaris(g.tebal, 100) / 2
  if (t.length === 3) return Math.hypot(x - t[0], y - t[1]) <= jangkau
  for (let i = 3; i < t.length; i += 3) {
    if (jarakKeRuas(x, y, t[i - 3], t[i - 2], t[i], t[i + 1]) <= jangkau) return true
  }
  return false
}

function jarakKeRuas(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const pj = dx * dx + dy * dy
  const u = pj === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / pj))
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy))
}
