import { expect, test } from "vitest"
import { arahanPetunjuk, bacaPetunjuk, rapiPetunjuk, SkemaPetunjuk } from "./petunjuk"
import type { z } from "zod"

type BlokAi = z.infer<typeof SkemaPetunjuk>["blok"][number]
const kosong: BlokAi = {
  jenis: "langkah", judul: "", isi: "", kutipan: "", tanya: "", pilihan: [], benar: 0, umpan: "",
  kolom: [], baris: [], bentuk: "bundar", kursi: [], urutan: [], catatan: [], himpunan: [], hubungan: [], nilai: [], satuan: "",
}
const blok = (b: Partial<BlokAi>): BlokAi => ({ ...kosong, ...b })
const SOAL = "Di Kelurahan A, warga yang rutin bersepeda jarang sakit flu."

test("a focus quote that is not in the question becomes a plain step, and empty blocks are dropped", () => {
  const p = rapiPetunjuk(
    {
      blok: [
        blok({ jenis: "fokus", judul: "Lihat", kutipan: "rutin bersepeda", isi: "Ini datanya." }),
        blok({ jenis: "fokus", judul: "Salah kutip", kutipan: "tidak ada di soal", isi: "Tetap berguna." }),
        blok({ jenis: "langkah", judul: "Kosong" }),
      ],
    },
    SOAL,
  )
  expect(p?.blok.map((b) => b.jenis)).toEqual(["fokus", "langkah"])
})

test("tables are trimmed to their columns and a check needs a valid right answer", () => {
  const p = rapiPetunjuk(
    {
      blok: [
        blok({ jenis: "tabel", judul: "Fakta", kolom: ["Fakta", "Ciri"], baris: [["A", "sepeda", "lebih"], ["B"], ["", ""]] }),
        blok({ jenis: "cek", judul: "Cek", tanya: "Apa samanya?", pilihan: ["x", "y"], benar: 2 }),
        blok({ jenis: "cek", judul: "Cek", tanya: "Apa samanya?", pilihan: ["x", "y"], benar: 1, umpan: "Tepat." }),
      ],
    },
    SOAL,
  )
  expect(p?.blok).toEqual([
    { jenis: "tabel", judul: "Fakta", kolom: ["Fakta", "Ciri"], baris: [["A", "sepeda"], ["B", ""]] },
    { jenis: "cek", judul: "Cek", tanya: "Apa samanya?", pilihan: ["x", "y"], benar: 1, umpan: "Tepat." },
  ])
  expect(rapiPetunjuk({ blok: [blok({ jenis: "langkah" })] }, SOAL)).toBeNull()
})

test("a seating hint draws the same table with the settled seats, and a hint stored as a table still reads", () => {
  const p = rapiPetunjuk(
    { blok: [blok({ jenis: "meja", judul: " ", bentuk: "bundar", kursi: ["Ani", "Budi", "", "Cici", "", "Dodi"] }), blok({ jenis: "meja", kursi: ["A"] })] },
    SOAL,
  )
  expect(p?.blok).toEqual([{ jenis: "meja", judul: "Petunjuk", bentuk: "bundar", kursi: ["Ani", "Budi", "", "Cici", "", "Dodi"] }])
  const lama = { blok: [{ jenis: "tabel", judul: "Fakta", kolom: ["A", "B"], baris: [["1", "2"]] }] }
  expect(bacaPetunjuk(lama)).toEqual(lama)
})

test("a one-sentence hint stored before interactive hints reads as one step", () => {
  expect(bacaPetunjuk("Ingat isi alinea terakhir.")).toEqual({ blok: [{ jenis: "langkah", judul: "Petunjuk", isi: "Ingat isi alinea terakhir." }] })
  expect(bacaPetunjuk("  ")).toBeUndefined()
  expect(bacaPetunjuk(undefined)).toBeUndefined()
})

test("penalaran induktif gets its own guidance before the general TIU verbal rules", () => {
  expect(arahanPetunjuk("TIU", "Verbal: penalaran induktif")).toMatch(/SEMUA fakta/)
  expect(arahanPetunjuk("TIU", "Numerik: deret angka")).toMatch(/Selisih/)
  expect(arahanPetunjuk("TKP", "Pelayanan publik")).toMatch(/BerAKHLAK/)
})
