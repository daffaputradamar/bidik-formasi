/** Satu baris NDJSON dari /api/ai ke panel obrolan. */
export type Peristiwa =
  | { t: "teks"; d: string }
  | { t: "langkah"; d: string }
  | { t: "formasi"; judul: string; ids: string[] }
  | { t: "saran"; d: string[] }
  | { t: "sumber"; d: Tautan[] }
  | { t: "galat"; d: string }

export interface Tautan {
  url: string
  judul: string
}

/** Isi satu balasan AI, urut seperti yang dialami pengguna. */
export type Bagian =
  | { jenis: "teks"; teks: string }
  | { jenis: "langkah"; teks: string }
  | { jenis: "formasi"; judul: string; ids: string[] }
  | { jenis: "sumber"; tautan: Tautan[] }

export interface Pesan {
  role: "user" | "assistant"
  bagian: Bagian[]
}

/** Dari mana obrolan dibuka: judul untuk header, formasi yang sedang dilihat, dan saringan halaman saat itu. */
export interface KonteksAi {
  judul: string
  fokus: string[]
  saringan: string
  /** Soal yang sedang dibuka di pembahasan; server memuat isinya sendiri dari tryout milik pengguna. */
  soal?: RujukanSoal
}

/** Satu soal dari percobaan yang sudah selesai: kunci "<urutan bagian>:<indeks soal>". */
export interface RujukanSoal {
  tryoutId: string
  ke: number
  kunci: string
}

/** 50 tanya-jawab: satu pesan pengguna dan satu balasan AI masing-masing. */
export const MAKS_RIWAYAT = 100

function bagianKeTeks(b: Bagian): string {
  switch (b.jenis) {
    case "teks":
      return b.teks
    case "formasi":
      return `[Kartu ditampilkan: ${b.judul} — ${b.ids.join(", ")}]`
    case "sumber":
      return `[Sumber: ${b.tautan.map((t) => t.url).join(", ")}]`
    case "langkah":
      return ""
  }
}

/** Riwayat dikirim ke server sebagai teks; kartu dan sumber yang pernah ditampilkan ditulis dengan id atau alamatnya. */
export function pesanKeTeks(p: Pesan): string {
  return p.bagian.map(bagianKeTeks).filter(Boolean).join("\n\n")
}
