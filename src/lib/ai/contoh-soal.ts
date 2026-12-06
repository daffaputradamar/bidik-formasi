/** Bahasa pagar kode yang dipakai AI untuk satu contoh soal; panel obrolan menggambarnya sebagai kartu latihan. */
export const BAHASA_CONTOH_SOAL = "soal"

export interface ContohSoal {
  tanya: string
  pilihan: { huruf: string; teks: string }[]
  /** Huruf jawaban benar; null selama blok masih dialirkan. */
  kunci: string | null
  bahas: string
}

const PILIHAN = /^\s*\(?([A-Ea-e])[.)]\s+(.+)$/
/** Label "Kunci:" atau "Pembahasan:", boleh ditebalkan dengan titik dua di dalam atau di luar **. */
const LABEL = String.raw`\s*(?::\**|\**\s*:)\s*`
const KUNCI = new RegExp(String.raw`^\s*\**kunci(?: jawaban)?${LABEL}\**\(?([A-Ea-e])\b`, "i")
const BAHAS = new RegExp(String.raw`^\s*\**pembahasan${LABEL}(.*)$`, "i")

/**
 * Membaca isi blok ```soal:
 *   pertanyaan (boleh beberapa baris)
 *   A. … sampai E. …
 *   Kunci: B
 *   Pembahasan: … (sampai akhir blok)
 * Blok yang belum selesai dialirkan tetap terbaca sebagian.
 */
export function bacaContohSoal(isi: string): ContohSoal {
  const tanya: string[] = []
  const pilihan: ContohSoal["pilihan"] = []
  const bahas: string[] = []
  let kunci: string | null = null
  let tahap: "tanya" | "pilihan" | "bahas" = "tanya"

  for (const baris of isi.split("\n")) {
    if (tahap === "bahas") {
      bahas.push(baris)
      continue
    }
    const k = KUNCI.exec(baris)
    if (k) {
      kunci = k[1].toUpperCase()
      continue
    }
    const b = BAHAS.exec(baris)
    if (b) {
      tahap = "bahas"
      bahas.push(b[1])
      continue
    }
    const p = PILIHAN.exec(baris)
    if (p && (tahap === "pilihan" || p[1].toUpperCase() === "A")) {
      tahap = "pilihan"
      pilihan.push({ huruf: p[1].toUpperCase(), teks: p[2].trim() })
      continue
    }
    if (tahap === "tanya") tanya.push(baris)
    else if (baris.trim() && pilihan.length) pilihan[pilihan.length - 1].teks += ` ${baris.trim()}`
  }

  return {
    tanya: tanya.join("\n").trim(),
    pilihan,
    kunci: kunci && pilihan.some((p) => p.huruf === kunci) ? kunci : null,
    bahas: bahas.join("\n").trim(),
  }
}

/** Aturan untuk model: format yang dibaca `bacaContohSoal`. */
export const ATURAN_CONTOH_SOAL = `- Setiap contoh soal atau soal latihan yang kamu buat ditulis dalam blok kode bertanda ${BAHASA_CONTOH_SOAL}, satu blok per soal, persis dengan susunan ini. Aplikasi menggambarnya sebagai kartu yang bisa dijawab peserta, lalu membuka kunci dan pembahasannya setelah ia memilih, jadi jangan menulis kunci atau pembahasan di luar blok.
\`\`\`${BAHASA_CONTOH_SOAL}
**1.** Teks soal, boleh beberapa baris.
A. pilihan pertama
B. pilihan kedua
C. pilihan ketiga
D. pilihan keempat
E. pilihan kelima
Kunci: B
Pembahasan: kenapa B benar dan jebakan di pilihan lain, 1-3 kalimat.
\`\`\`
- Soal SKD memakai lima pilihan A-E. Untuk soal TKP, kunci adalah sikap terbaik dan pembahasan menyebut urutan nilainya. Judul bagian atau pengantar boleh ditulis di luar blok.`
