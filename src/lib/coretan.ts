import { z } from "zod"

/**
 * Coretan: papan tulis per soal per percobaan, tempat menghitung dengan pena atau jari.
 *
 * Satu papan adalah Goresan[]. Koordinat memakai satuan papan yang tetap (LEBAR x TINGGI, persegi), jadi
 * coretan yang ditulis di iPad tegak tampil sama di iPad mendatar; gambar diskalakan ke elemennya.
 * `titik` datar berisi bilangan bulat [x, y, tekanan, x, y, tekanan, ...], tekanan 0 sampai 100.
 */

export const LEBAR = 1000
export const TINGGI = 1000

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
      (t) => t.every((n, i) => n >= 0 && n <= [LEBAR, TINGGI, 100][i % 3]),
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

const batas = (n: number, maks: number) => Math.min(maks, Math.max(0, Math.round(n)))

/**
 * Titik pointer (piksel relatif terhadap elemen selebar `lebarPx`) dalam satuan papan.
 * `tekanan` adalah PointerEvent.pressure 0..1; null untuk mouse dan jari, yang memakai tekanan baku.
 */
export function keTitikPapan(x: number, y: number, lebarPx: number, tekanan: number | null): [number, number, number] {
  const k = LEBAR / lebarPx
  return [batas(x * k, LEBAR), batas(y * k, TINGGI), tekanan == null ? TEKANAN_BAKU : batas(tekanan * 100, 100)]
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

/** Lebar garis dalam satuan papan pada satu tekanan; tekanan baku menghasilkan `tebal`. */
export const lebarGaris = (tebal: number, tekanan: number) => tebal * (0.4 + (1.2 * tekanan) / 100)

/** Goresan yang tersentuh penghapus berjari-jari `r` di (x, y), dalam satuan papan. */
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
