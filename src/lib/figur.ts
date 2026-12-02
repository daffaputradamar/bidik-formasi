import { z } from "zod"

/**
 * Gambar soal figural sebagai data, digambar aplikasi sebagai SVG. Satu kotak (panel) berisi
 * beberapa bentuk di kisi 3x3; soal figural adalah deretan kotak dengan satu kotak "?" dan lima
 * kotak pilihan.
 */

export const BENTUK = [
  "lingkaran",
  "setengah lingkaran",
  "persegi",
  "segitiga",
  "belah ketupat",
  "segilima",
  "segienam",
  "bintang",
  "panah",
  "silang",
  "garis",
] as const
export const ISI = ["penuh", "kosong", "arsir"] as const
export const UKURAN = ["kecil", "sedang", "besar"] as const

export const SkemaElemen = z.object({
  bentuk: z.enum(BENTUK),
  isi: z.enum(ISI).describe("penuh = hitam, kosong = garis tepi saja, arsir = bergaris miring. Silang dan garis tidak punya bagian dalam, jadi isinya selalu penuh"),
  posisi: z
    .number()
    .int()
    .describe("letak di kisi 3x3 kotak, seperti tombol telepon: 1 kiri atas, 2 atas tengah, 3 kanan atas, 5 tengah, 9 kanan bawah"),
  putar: z
    .number()
    .int()
    .describe("putaran searah jarum jam dalam derajat, kelipatan 45. Pada 0 panah, segitiga dan garis menunjuk ke atas, sisi datar setengah lingkaran di bawah"),
  ukuran: z.enum(UKURAN).describe("besar hanya untuk satu bentuk di posisi 5 yang memenuhi kotak"),
})
export const SkemaPanel = z.array(SkemaElemen).describe("isi satu kotak gambar, 0 sampai 9 bentuk")
export const SkemaFigur = z.object({
  soal: z
    .array(SkemaPanel.nullable())
    .describe("kotak-kotak soal berurutan dari kiri ke kanan, baris demi baris; tepat satu null untuk kotak '?' yang dicari"),
  kolom: z
    .number()
    .int()
    .describe("jumlah kotak per baris: 3 untuk matriks 3x3, sama dengan jumlah kotak soal untuk serial dan analogi"),
  pilihan: z
    .array(SkemaPanel)
    .describe("tepat 5 kotak pilihan, urutannya sama dengan daftar 'pilihan' teks: kotak yang benar di urutan pertama"),
})

export type Elemen = z.infer<typeof SkemaElemen>
export type Panel = Elemen[]
export interface Figur {
  /** null adalah kotak "?". */
  soal: (Panel | null)[]
  kolom: number
}

const batas = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

/** Bentuk garis tanpa bagian dalam: isi apa pun tergambar sama. */
const TANPA_ISI: readonly Elemen["bentuk"][] = ["silang", "garis"]

/**
 * Merapikan satu kotak: posisi 1-9, putaran kelipatan 45 dalam 0-315, paling banyak 9 bentuk, dan
 * isi silang dan garis selalu penuh supaya dua kotak yang tergambar sama juga dianggap sama.
 */
export function rapiPanel(panel: Panel): Panel {
  return panel.slice(0, 9).map((e) => ({
    ...e,
    isi: TANPA_ISI.includes(e.bentuk) ? "penuh" : e.isi,
    posisi: batas(e.posisi, 1, 9),
    putar: (((Math.round(e.putar / 45) * 45) % 360) + 360) % 360,
  }))
}

/** Dua kotak dengan bentuk yang sama, apa pun urutan penulisannya, punya kunci yang sama. */
export const kunciPanel = (panel: Panel) =>
  rapiPanel(panel)
    .map((e) => `${e.bentuk}|${e.isi}|${e.posisi}|${e.putar}|${e.ukuran}`)
    .sort()
    .join(";")

/**
 * Figur yang bisa dipakai: tepat satu kotak "?", tepat lima pilihan yang semuanya berbeda.
 * Mengembalikan null bila tidak layak, supaya soalnya dibuang.
 */
export function rapiFigur(f: z.infer<typeof SkemaFigur>): { figur: Figur; pilihan: Panel[] } | null {
  if (f.soal.filter((p) => p === null).length !== 1 || f.pilihan.length !== 5) return null
  if (new Set(f.pilihan.map(kunciPanel)).size !== 5) return null
  return {
    figur: { soal: f.soal.map((p) => p && rapiPanel(p)), kolom: batas(f.kolom, 1, Math.min(5, f.soal.length)) },
    pilihan: f.pilihan.map(rapiPanel),
  }
}
