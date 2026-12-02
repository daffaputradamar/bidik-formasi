import { z } from "zod"
import { JENIS_VISUAL, KOLOM_VISUAL, rapiVisual, type Visual } from "./visual"

/**
 * Petunjuk interaktif satu soal, disusun AI saat diminta lalu disimpan di soalnya. AI memilih blok
 * dari kosakata tetap dan aplikasi menggambar tiap blok sebagai komponen; blok dibuka satu per satu,
 * dari bantuan paling ringan ke paling kuat.
 */
export type Blok =
  /** Potongan teks soal yang perlu diperhatikan; disorot di soalnya. */
  | { jenis: "fokus"; judul: string; kutipan: string; isi: string }
  | { jenis: "langkah"; judul: string; isi: string }
  /** Pertanyaan antara yang dijawab di dalam petunjuk; bukan pertanyaan soalnya. */
  | { jenis: "cek"; judul: string; tanya: string; pilihan: string[]; benar: number; umpan: string }
  /** Gambar yang sama jenisnya dengan visual soal, dengan lebih banyak posisi yang sudah pasti terisi. */
  | Visual

export interface Petunjuk {
  blok: Blok[]
}

export const JENIS_BLOK = ["fokus", "langkah", "cek", ...JENIS_VISUAL] as const

/** Bentuk keluaran model: satu objek datar per blok, kolom yang tidak dipakai jenisnya dikosongkan. */
export const SkemaPetunjuk = z.object({
  blok: z
    .array(
      z.object({
        jenis: z.enum(JENIS_BLOK),
        judul: z.string().describe("judul pendek blok, 2-5 kata"),
        isi: z.string().describe("fokus dan langkah: penjelasan 1-2 kalimat. Kosong untuk jenis lain"),
        kutipan: z.string().describe("fokus: potongan teks soal yang disalin PERSIS, 2-12 kata. Kosong untuk jenis lain"),
        ...KOLOM_VISUAL,
        tanya: z.string().describe("cek: pertanyaan antara tentang cara berpikir, BUKAN pertanyaan soalnya. Kosong untuk jenis lain"),
        pilihan: z.array(z.string()).describe("cek: 2-4 pilihan pendek. Kosong untuk jenis lain"),
        benar: z.number().int().describe("cek: indeks pilihan yang benar, mulai 0. 0 untuk jenis lain"),
        umpan: z.string().describe("cek: 1-2 kalimat yang menjelaskan jawaban cek dan mengarah ke langkah berikutnya. Kosong untuk jenis lain"),
      }),
    )
    .describe("2-4 blok, dari bantuan paling ringan ke paling kuat"),
})

const PALING_BANYAK = 4

/**
 * Menyaring keluaran model menjadi blok yang pasti bisa digambar: kutipan yang tidak ada di soal
 * menjadi langkah biasa, visual yang tidak bisa digambar dan cek yang tidak masuk akal dibuang.
 * Null bila tidak ada blok yang tersisa.
 */
export function rapiPetunjuk(keluaran: z.infer<typeof SkemaPetunjuk>, teksSoal: string): Petunjuk | null {
  const blok = keluaran.blok.flatMap((b): Blok[] => {
    const judul = b.judul.trim() || "Petunjuk"
    switch (b.jenis) {
      case "fokus": {
        const kutipan = b.kutipan.trim()
        if (kutipan && teksSoal.includes(kutipan)) return [{ jenis: "fokus", judul, kutipan, isi: b.isi.trim() }]
        return b.isi.trim() ? [{ jenis: "langkah", judul, isi: b.isi.trim() }] : []
      }
      case "langkah":
        return b.isi.trim() ? [{ jenis: "langkah", judul, isi: b.isi.trim() }] : []
      case "cek": {
        const pilihan = b.pilihan.map((x) => x.trim()).filter(Boolean)
        const sah = b.tanya.trim() && pilihan.length >= 2 && pilihan.length <= 4 && b.benar >= 0 && b.benar < pilihan.length
        return sah ? [{ jenis: "cek", judul, tanya: b.tanya.trim(), pilihan, benar: b.benar, umpan: b.umpan.trim() }] : []
      }
      default: {
        const v = rapiVisual(b.jenis, { ...b, judul })
        return v ? [v] : []
      }
    }
  })
  return blok.length ? { blok: blok.slice(0, PALING_BANYAK) } : null
}

/**
 * Petunjuk yang tersimpan di soal. Soal yang disusun sebelum petunjuk interaktif menyimpan satu
 * kalimat; kalimat itu dibaca sebagai satu langkah.
 */
export function bacaPetunjuk(x: unknown): Petunjuk | undefined {
  if (typeof x === "string") return x.trim() ? { blok: [{ jenis: "langkah", judul: "Petunjuk", isi: x.trim() }] } : undefined
  if (x && typeof x === "object" && Array.isArray((x as Petunjuk).blok)) return x as Petunjuk
  return undefined
}

/** Arahan petunjuk per jenis soal; kuncinya awal nama aspek. */
const ARAHAN: [string, string][] = [
  [
    "Verbal: penalaran induktif",
    "Mulai dengan 'tabel' yang memecah setiap fakta di soal menjadi kolom Fakta dan Ciri yang diamati. Lalu 'cek' yang menanyakan ciri mana yang muncul di SEMUA fakta. Tutup dengan 'langkah' tentang batas simpulan: simpulan induktif hanya sejauh yang didukung data, jadi waspadai kata 'semua', 'pasti', 'selalu' atau hubungan sebab yang tidak teramati.",
  ],
  [
    "Verbal: silogisme",
    "Pakai 'tabel' yang menulis ulang tiap premis ke bentuk baku (Semua A adalah B, Sebagian A..., Jika P maka Q). Untuk premis berkuantor, gambar 'venn' dari himpunan di premis: 'Semua A adalah B' berarti A di dalam B, 'Sebagian' beririsan, 'Tidak ada' terpisah; hubungan yang tidak dinyatakan premis jangan digambar sebagai simpulan. Lalu 'cek' tentang kuantor atau arah implikasi, misalnya apakah 'Jika P maka Q' membolehkan simpulan dari Q ke P.",
  ],
  [
    "Verbal: analitis",
    "Mulai dengan 'langkah' yang menyebut aturan paling mengikat dari soal ini untuk dipakai lebih dulu. Lalu gambar posisinya: 'meja' (bundar untuk duduk melingkar, berjajar untuk satu baris atau antrean) atau 'peringkat' untuk urutan, sama dengan visual soalnya bila ada, dengan posisi yang sudah dipastikan aturan itu terisi dan sisanya kosong. Tutup dengan 'cek' tentang satu posisi berikutnya yang sudah bisa dipastikan, bukan posisi yang ditanyakan. Untuk jadwal pakai 'tabel'.",
  ],
  ["Numerik: deret", "Pakai 'deret' dengan suku yang sama dengan soalnya dan Selisih (atau rasio) beberapa suku pertama terisi, selisih menuju suku yang dicari tetap kosong. Lalu 'cek' apakah selisihnya tetap, bertingkat, atau berselang-seling."],
  ["Numerik", "Pakai 'fokus' pada angka atau kata kunci yang menentukan, lalu 'langkah' berisi langkah pertama perhitungan atau trik yang mempercepat dengan angka soal ini. Bila soalnya punya 'grafik' atau 'tabel', ulangi visual itu dengan batang atau baris yang perlu dibandingkan saja. Jangan tulis hasil akhirnya."],
  ["Figural", "Pakai 'cek' yang menanyakan sifat apa yang berubah dari kotak ke kotak (bentuk, isi, posisi, putaran, atau jumlah), lalu 'langkah' tentang arah atau besar perubahannya, tanpa menyebut gambar jawabannya."],
  ["TWK", "Pakai 'fokus' pada kata kunci soal, lalu 'langkah' tentang konsep, nilai, sila atau pasal yang relevan, dan bila cocok 'cek' yang membedakan dua konsep yang sering tertukar. Soal sejarah memakai 'garis waktu' dengan peristiwa di sekitar yang ditanyakan terisi, peristiwa yang ditanyakan tetap kosong."],
  ["TKP", "Pakai 'fokus' pada inti situasinya, lalu 'cek' tentang nilai ASN BerAKHLAK atau kepentingan siapa yang paling utama di situasi itu, dan 'langkah' tentang ciri sikap terbaik (inisiatif, tanggung jawab sendiri, tuntas)."],
]

export const arahanPetunjuk = (subtes: string, topik: string) =>
  ARAHAN.find(([awal]) => topik.startsWith(awal))?.[1] ?? ARAHAN.find(([awal]) => awal === subtes)?.[1] ?? ""
