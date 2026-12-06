import { expect, test } from "vitest"
import { ATURAN_CONTOH_SOAL, bacaContohSoal } from "./contoh-soal"

test("a practice question reads into its question, options, key and explanation", () => {
  const s = bacaContohSoal(
    [
      "**1.** Penulisan jam yang benar menurut EYD V adalah ....",
      "",
      "A. pukul 09,30",
      "B. pukul 09.30",
      "C. pukul 09-30",
      "D. pukul 09;30",
      "Kunci: B",
      "Pembahasan: Jam dan menit dipisah titik.",
      "Titik dua juga boleh [1].",
    ].join("\n"),
  )
  expect(s).toEqual({
    tanya: "**1.** Penulisan jam yang benar menurut EYD V adalah ....",
    pilihan: [
      { huruf: "A", teks: "pukul 09,30" },
      { huruf: "B", teks: "pukul 09.30" },
      { huruf: "C", teks: "pukul 09-30" },
      { huruf: "D", teks: "pukul 09;30" },
    ],
    kunci: "B",
    bahas: "Jam dan menit dipisah titik.\nTitik dua juga boleh [1].",
  })
})

test("a question that is still streaming has no key yet, so it cannot be answered", () => {
  const s = bacaContohSoal("Deret 2, 4, 8, ... berikutnya?\nA. 10\nB. 16\nC. 1")
  expect(s.pilihan.map((p) => p.huruf)).toEqual(["A", "B", "C"])
  expect(s.kunci).toBeNull()
})

test("a question line that starts like an option stays in the question until option A, and a key outside the options is ignored", () => {
  const s = bacaContohSoal("Perhatikan kalimat berikut.\nB. J. Habibie lahir di Parepare.\nKalimat itu ....\na) benar\nb) salah\n**Kunci jawaban:** (E)")
  expect(s.tanya).toBe("Perhatikan kalimat berikut.\nB. J. Habibie lahir di Parepare.\nKalimat itu ....")
  expect(s.pilihan).toEqual([{ huruf: "A", teks: "benar" }, { huruf: "B", teks: "salah" }])
  expect(s.kunci).toBeNull()
})

test("the example in the model's instructions reads as a complete question, so prompt and parser agree", () => {
  const contoh = ATURAN_CONTOH_SOAL.split("```")[1].replace(/^soal\n/, "")
  const s = bacaContohSoal(contoh)
  expect(s.pilihan).toHaveLength(5)
  expect(s.kunci).toBe("B")
  expect(s.bahas).not.toBe("")
})
