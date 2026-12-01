/** Satu baris NDJSON dari /api/ai ke panel obrolan. */
export type Peristiwa =
  | { t: "teks"; d: string }
  | { t: "langkah"; d: string }
  | { t: "formasi"; judul: string; ids: string[] }
  | { t: "saran"; d: string[] }
  | { t: "galat"; d: string }

/** Isi satu balasan AI, urut seperti yang dialami pengguna. */
export type Bagian =
  | { jenis: "teks"; teks: string }
  | { jenis: "langkah"; teks: string }
  | { jenis: "formasi"; judul: string; ids: string[] }

export interface Pesan {
  role: "user" | "assistant"
  bagian: Bagian[]
}

/** Dari mana obrolan dibuka: judul untuk header, formasi yang sedang dilihat, dan saringan halaman saat itu. */
export interface KonteksAi {
  judul: string
  fokus: string[]
  saringan: string
}

/** Riwayat dikirim ke server sebagai teks; kartu yang pernah ditampilkan ditulis dengan id-nya. */
export function pesanKeTeks(p: Pesan): string {
  return p.bagian
    .flatMap((b) =>
      b.jenis === "teks" ? [b.teks] : b.jenis === "formasi" ? [`[Kartu ditampilkan: ${b.judul} — ${b.ids.join(", ")}]`] : [],
    )
    .join("\n\n")
}
