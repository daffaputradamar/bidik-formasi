import { expect, test } from "vitest"
import { tandaDari, urutkanTanda } from "./tanda"
import { rapi } from "./utils"

test("TOEFL requirements carry their minimum score when the text gives one", () => {
  expect(
    tandaDari("Sertifikat TOEFL ITP dengan skor minimal 500 atau Sertifikat IELTS dengan skor minimal 5,5 yang masih berlaku"),
  ).toEqual(["TOEFL min. 500"])
  expect(
    tandaDari("Sertifikat TOEFL (ITP atau prediction) paling rendah 450 atau skor IELTS paling rendah 5.0"),
  ).toEqual(["TOEFL min. 450"])
  expect(tandaDari("Sertifikat asli TOEFL iBT, TOEFL PBT (Prediction), TOEFL CBT, IELTS, atau TOEIC yang masih berlaku")).toEqual([
    "Perlu TOEFL/IELTS",
  ])
})

test("other special conditions are picked up, and HTML in the text is ignored", () => {
  expect(tandaDari("SERTIFIKAT BAHASA SPANYOL")).toEqual(["Sertifikat bahasa Spanyol"])
  expect(tandaDari("Surat Keterangan <b>Tidak Buta Warna</b>")).toEqual(["Tidak buta warna"])
  expect(tandaDari("Surat Keterangan Belum Pernah Menikah yang diterbitkan oleh Lurah")).toEqual(["Belum menikah"])
  expect(
    tandaDari("Bukti predikat lulusan terbaik (cum laude); dan Bukti akreditasi perguruan tinggi dan program studi masing-masing A/Unggul"),
  ).toEqual(["Cum laude, akreditasi A/Unggul"])
  expect(tandaDari("Surat Keterangan Dokter yang memuat hasil pengukuran tinggi badan, berat badan")).toEqual([
    "Ada syarat tinggi/berat badan",
  ])
})

test("ordinary documents produce no tag", () => {
  expect(tandaDari("Ijazah asli (bukan legalisir) sesuai dengan kualifikasi pendidikan")).toEqual([])
  expect(
    tandaDari("Transkrip nilai asli yang memuat IPK. Wajib melampirkan sertifikat atau tangkapan layar akreditasi perguruan tinggi dan/atau program studi"),
  ).toEqual([])
  expect(tandaDari("Surat Pernyataan Kesediaan Penempatan")).toEqual([])
})

test("tags are de-duplicated with language requirements first", () => {
  expect(urutkanTanda(["Tidak buta warna", "TOEFL min. 500", "Tidak buta warna", "Belum menikah"])).toEqual([
    "TOEFL min. 500",
    "Belum menikah",
    "Tidak buta warna",
  ])
})

test("rapi title-cases shouted words and leaves mixed-case words and acronyms alone", () => {
  expect(rapi("PENATA LAYANAN OPERASIONAL (Wali Asrama)")).toBe("Penata Layanan Operasional (Wali Asrama)")
  expect(rapi("S-1 TEKNIK INFORMATIKA")).toBe("S-1 Teknik Informatika")
  expect(rapi("PENATA KELOLA SISTEM DAN TEKNOLOGI INFORMASI")).toBe("Penata Kelola Sistem dan Teknologi Informasi")
  expect(rapi("KPPG Kelas II Kota Malang")).toBe("KPPG Kelas II Kota Malang")
})
