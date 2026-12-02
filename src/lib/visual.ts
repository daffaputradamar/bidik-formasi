import { z } from "zod"

/**
 * Gambar data yang dipakai bersama oleh soal dan petunjuk. Petunjuk memakai jenis yang sama dengan
 * soalnya, dengan lebih banyak posisi terisi, supaya peserta melihat gambar yang sama berkembang.
 */
export type Visual =
  | { jenis: "tabel"; judul: string; kolom: string[]; baris: string[][] }
  /** `kursi` searah jarum jam dari kursi paling atas (bundar) atau dari kiri (berjajar); "" kosong. */
  | { jenis: "meja"; judul: string; bentuk: "bundar" | "berjajar"; kursi: string[] }
  /** Dari peringkat 1; nama "" adalah posisi yang belum diketahui. */
  | { jenis: "peringkat"; judul: string; urutan: { nama: string; catatan: string }[] }
  /** Suku dari kiri, "" yang dicari; `selisih[i]` di antara suku i dan i+1, kosong bila tidak digambar. */
  | { jenis: "deret"; judul: string; suku: string[]; selisih: string[] }
  /** `hubungan` untuk pasangan (0,1), lalu (0,2) dan (1,2); "di dalam" berarti himpunan pertama di dalam yang kedua. */
  | { jenis: "venn"; judul: string; himpunan: string[]; hubungan: Hubungan[] }
  /** Dari yang paling awal; nama atau waktu "" adalah yang dicari. */
  | { jenis: "garis waktu"; judul: string; peristiwa: { nama: string; waktu: string }[] }
  | { jenis: "grafik"; judul: string; satuan: string; batang: { label: string; nilai: number }[] }

export const JENIS_VISUAL = ["tabel", "meja", "peringkat", "deret", "venn", "garis waktu", "grafik"] as const
export const BENTUK_MEJA = ["bundar", "berjajar"] as const
export const HUBUNGAN = ["di dalam", "beririsan", "terpisah"] as const
export type Hubungan = (typeof HUBUNGAN)[number]

/** Pasangan himpunan yang hubungannya disebut, sejajar dengan `hubungan`. */
export const PASANGAN = [[0, 1], [0, 2], [1, 2]] as const

/**
 * Kolom visual pada keluaran model, datar: kolom yang tidak dipakai jenisnya dikosongkan.
 * Disebar ke dalam skema soal dan skema blok petunjuk.
 */
export const KOLOM_VISUAL = {
  kolom: z.array(z.string()).describe("tabel: 2-4 judul kolom. Kosong untuk jenis lain"),
  baris: z.array(z.array(z.string())).describe("tabel: 2-8 baris, tiap baris sepanjang kolom. Kosong untuk jenis lain"),
  bentuk: z.enum(BENTUK_MEJA).describe("meja: bundar untuk duduk melingkar, berjajar untuk satu baris kursi, antrean atau rak. 'bundar' untuk jenis lain"),
  kursi: z
    .array(z.string())
    .describe("meja: 4-10 kursi, bundar searah jarum jam dari kursi paling atas, berjajar dari kiri. Isi nama orangnya, atau string kosong bila belum diketahui. Kosong untuk jenis lain"),
  urutan: z
    .array(z.string())
    .describe(
      "peringkat: nama dari peringkat 1 ke bawah, 3-10 posisi. deret: suku dari kiri, 4-9 suku. garis waktu: peristiwa dari yang paling awal, 3-8. grafik: label batang dari kiri, 2-8. String kosong untuk posisi, suku atau peristiwa yang belum diketahui. Kosong untuk jenis lain",
    ),
  catatan: z
    .array(z.string())
    .describe(
      "peringkat: keterangan tiap posisi sejajar dengan urutan (nilai, waktu, tinggi). garis waktu: tanggal atau tahun tiap peristiwa sejajar dengan urutan. deret: selisih atau operasi di antara dua suku bertetangga (misalnya '+3', 'x2'), satu lebih sedikit dari urutan. String kosong bila tidak ditampilkan. Kosong untuk jenis lain",
    ),
  himpunan: z.array(z.string()).describe("venn: 2-3 nama himpunan, yang paling dalam lebih dulu. Kosong untuk jenis lain"),
  hubungan: z
    .array(z.enum(HUBUNGAN))
    .describe(
      "venn: hubungan pasangan himpunan (1,2), lalu (1,3) dan (2,3) bila ada tiga. 'di dalam' berarti himpunan pertama pasangan seluruhnya di dalam yang kedua. Kosong untuk jenis lain",
    ),
  nilai: z.array(z.number()).describe("grafik: nilai tiap batang sejajar dengan urutan, tidak negatif. Kosong untuk jenis lain"),
  satuan: z.string().describe("grafik: satuan nilai, misalnya 'unit' atau 'juta rupiah', atau string kosong. Kosong untuk jenis lain"),
}

type KeluaranVisual = { [K in keyof typeof KOLOM_VISUAL]: z.infer<(typeof KOLOM_VISUAL)[K]> } & { judul: string }

const dalam = (h: Hubungan[], i: number, j: number) => i < j && h[PASANGAN.findIndex(([a, b]) => a === i && b === j)] === "di dalam"
const pisah = (h: Hubungan[], i: number, j: number) => h[PASANGAN.findIndex(([a, b]) => a === Math.min(i, j) && b === Math.max(i, j))] === "terpisah"

/** Tiga himpunan yang hubungannya mustahil, misalnya A di dalam B, B terpisah dari C, tapi A beririsan dengan C. */
function vennMustahil(h: Hubungan[], n: number) {
  if (n < 3) return false
  const urut = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  return urut.some(
    ([x, y, z]) =>
      (dalam(h, x, y) && dalam(h, y, z) && !dalam(h, x, z)) ||
      (dalam(h, x, y) && pisah(h, y, z) && !pisah(h, x, z)) ||
      (dalam(h, x, y) && dalam(h, x, z) && pisah(h, y, z)),
  )
}

/** Satu visual yang pasti bisa digambar, atau null bila datanya tidak cukup untuk jenisnya. */
export function rapiVisual(jenis: Visual["jenis"], v: KeluaranVisual): Visual | null {
  const judul = v.judul.trim()
  const urutan = v.urutan.map((x) => x.trim())
  const catatan = (n: number) => Array.from({ length: n }, (_, i) => v.catatan[i]?.trim() ?? "")
  const muat = (min: number, maks: number) => urutan.length >= min && urutan.length <= maks
  switch (jenis) {
    case "tabel": {
      const kolom = v.kolom.map((k) => k.trim()).filter(Boolean)
      const baris = v.baris.filter((r) => r.some((x) => x.trim())).map((r) => kolom.map((_, i) => r[i]?.trim() ?? ""))
      return kolom.length >= 2 && baris.length >= 1 ? { jenis, judul, kolom, baris } : null
    }
    case "meja": {
      const kursi = v.kursi.map((k) => k.trim())
      return kursi.length >= 3 && kursi.length <= 12 ? { jenis, judul, bentuk: v.bentuk, kursi } : null
    }
    case "peringkat": {
      const c = catatan(urutan.length)
      return muat(2, 12) ? { jenis, judul, urutan: urutan.map((nama, i) => ({ nama, catatan: c[i] })) } : null
    }
    case "deret": {
      const selisih = catatan(urutan.length - 1)
      return muat(3, 10) ? { jenis, judul, suku: urutan, selisih: selisih.some(Boolean) ? selisih : [] } : null
    }
    case "venn": {
      const himpunan = v.himpunan.map((x) => x.trim())
      const hubungan = v.hubungan.slice(0, himpunan.length === 2 ? 1 : 3)
      const sah =
        (himpunan.length === 2 || himpunan.length === 3) &&
        himpunan.every(Boolean) &&
        hubungan.length === (himpunan.length === 2 ? 1 : 3) &&
        !vennMustahil(hubungan, himpunan.length)
      return sah ? { jenis, judul, himpunan, hubungan } : null
    }
    case "garis waktu": {
      const c = catatan(urutan.length)
      return muat(2, 10) && urutan.every((nama, i) => nama || c[i]) ? { jenis, judul, peristiwa: urutan.map((nama, i) => ({ nama, waktu: c[i] })) } : null
    }
    case "grafik": {
      const sah = muat(2, 10) && urutan.every(Boolean) && v.nilai.length === urutan.length && v.nilai.every((n) => Number.isFinite(n) && n >= 0)
      return sah ? { jenis, judul, satuan: v.satuan.trim(), batang: urutan.map((label, i) => ({ label, nilai: v.nilai[i] })) } : null
    }
  }
}
