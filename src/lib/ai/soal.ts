import { FAKTOR_PETUNJUK, nilaiSoal, rapiNilai, type Soal } from "../latihan"
import { tautanRujukan } from "../rujukan"

const HURUF = "ABCDE"

/** Soal dari percobaan yang sudah selesai, beserta jawaban peserta, untuk dibahas AI. */
export interface SoalUntukAi {
  soal: Soal
  /** Indeks pilihan yang dijawab, atau null bila dilewati. */
  jawaban: number | null
  pakaiPetunjuk: boolean
}

/**
 * Soal yang sedang dibuka di pembahasan, ditulis untuk model dengan huruf pilihan yang sama dengan
 * yang dilihat peserta (urutan pilihan sudah diacak dan disimpan saat soal disusun).
 */
export function teksSoalDibahas({ soal: s, jawaban, pakaiPetunjuk }: SoalUntukAi): string {
  const terbaik = Math.max(...s.pilihan.map((p) => p.nilai))
  const baris = [
    `Subtes: ${s.subtes}. Aspek: ${s.topik}.`,
    `Pertanyaan:
${s.tanya}`,
    s.gambar && `Teks berhuruf tetap di soal:
${s.gambar}`,
    s.visual && `Gambar data soal (digambar aplikasi, "" berarti kosong/ditanyakan): ${JSON.stringify(s.visual)}`,
    s.figur && `Soal figural bergambar; pilihan di bawah adalah deskripsi kotak gambarnya. Kotak soal: ${JSON.stringify(s.figur)}`,
    "Pilihan:",
    ...s.pilihan.map((p, k) => {
      const tanda = s.subtes === "TKP" ? `nilai ${p.nilai}` : p.nilai === terbaik ? "KUNCI" : "salah"
      return `${HURUF[k]}. ${p.teks} [${tanda}]${p.alasan ? ` Alasan: ${p.alasan}` : ""}`
    }),
    jawaban == null
      ? "Jawaban peserta: tidak dijawab (nilai 0)."
      : `Jawaban peserta: ${HURUF[jawaban]} (nilai ${rapiNilai(nilaiSoal(s, jawaban, pakaiPetunjuk))} dari ${terbaik}${pakaiPetunjuk ? `, memakai petunjuk sehingga dikali ${rapiNilai(FAKTOR_PETUNJUK)}` : ""}).`,
    `Pembahasan di aplikasi: ${s.bahas}`,
    s.rujukan?.length &&
      `Rujukan resmi soal ini (ditampilkan aplikasi di bawah jawabanmu dengan nomor yang sama):\n${s.rujukan.map((r, i) => `[${i + 1}] ${tautanRujukan(r).judul}`).join("\n")}`,
  ]
  return baris.filter(Boolean).join("\n")
}
