import { expect, test } from "vitest"
import { teksSoalDibahas } from "./soal"
import type { Soal } from "../latihan"

const soal = (s: Partial<Soal> = {}): Soal => ({
  subtes: "TIU",
  topik: "Verbal: penalaran induktif",
  tanya: "Kesimpulan yang paling tepat adalah ....",
  gambar: "",
  pilihan: [
    { teks: "Sebagian besar pengunjung Sabtu puas", nilai: 0, alasan: "Melampaui sampel." },
    { teks: "Pengunjung Sabtu di tiga mal itu puas", nilai: 5, alasan: "Sesuai cakupan sampel." },
    { teks: "c", nilai: 0 },
    { teks: "d", nilai: 0 },
    { teks: "e", nilai: 0 },
  ],
  bahas: "Generalisasi hanya sejauh sampelnya.",
  ...s,
})

test("the question reads with the letters she saw, the key, her answer and each option's reason", () => {
  const t = teksSoalDibahas({ soal: soal(), jawaban: 0, pakaiPetunjuk: false })
  expect(t).toContain("A. Sebagian besar pengunjung Sabtu puas [salah] Alasan: Melampaui sampel.")
  expect(t).toContain("B. Pengunjung Sabtu di tiga mal itu puas [KUNCI] Alasan: Sesuai cakupan sampel.")
  expect(t).toContain("C. c [salah]\n")
  expect(t).toContain("Jawaban peserta: A (nilai 0 dari 5).")
  expect(t).toContain("Pembahasan di aplikasi: Generalisasi hanya sejauh sampelnya.")
})

test("TKP options show their points, and a hinted answer shows the halving", () => {
  const tkp = soal({ subtes: "TKP", pilihan: [5, 4, 3, 2, 1].map((nilai) => ({ teks: `sikap ${nilai}`, nilai })) })
  const t = teksSoalDibahas({ soal: tkp, jawaban: 1, pakaiPetunjuk: true })
  expect(t).toContain("B. sikap 4 [nilai 4]")
  expect(t).toContain("Jawaban peserta: B (nilai 2 dari 5, memakai petunjuk sehingga dikali 0,5).")
})

test("a skipped question says so", () => {
  expect(teksSoalDibahas({ soal: soal(), jawaban: null, pakaiPetunjuk: false })).toContain("Jawaban peserta: tidak dijawab (nilai 0).")
})

test("the question's official sources are numbered as the app lists them under the answer", () => {
  const t = teksSoalDibahas({ soal: soal({ rujukan: [{ sumber: "uud-1945", bagian: "Pasal 24C ayat (1)" }, { sumber: "kbbi", bagian: "efektif" }] }), jawaban: 0, pakaiPetunjuk: false })
  expect(t).toContain("[1] UUD NRI Tahun 1945 (satu naskah, Setjen MPR), Pasal 24C ayat (1)\n[2] KBBI VI Daring, entri \"efektif\"")
})
