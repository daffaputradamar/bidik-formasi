import { expect, test } from "vitest"
import { nilaiLatihan, ratakan, type Percobaan, type Soal, type Tryout } from "./latihan"
import { bahanRingkasan, rapiRingkasan } from "./ringkasan"

const soal = (subtes: Soal["subtes"], topik: string, n: number, tanya = `Soal ${topik} ${n}`): Soal => ({
  subtes,
  topik,
  tanya,
  gambar: "",
  pilihan: (subtes === "TKP" ? [5, 4, 3, 2, 1] : [5, 0, 0, 0, 0]).map((nilai, i) => ({ teks: `${topik} ${n} pilihan ${i + 1}`, nilai })),
  bahas: "",
})

function tryoutUji(jawaban: Record<string, number>, petunjuk: string[] = []): { tryout: Tryout; percobaan: Percobaan } {
  const bagian = [
    { urutan: 0, subtes: "TIU" as const, topik: "Deret", jumlah: 4, galat: null, menyusun: false, soal: [0, 1, 2, 3].map((n) => soal("TIU", "Deret", n, n === 0 ? "panjang ".repeat(40) : undefined)) },
    { urutan: 1, subtes: "TIU" as const, topik: "Silogisme", jumlah: 15, galat: null, menyusun: false, soal: Array.from({ length: 15 }, (_, n) => soal("TIU", "Silogisme", n)) },
    { urutan: 2, subtes: "TKP" as const, topik: "Pelayanan publik", jumlah: 2, galat: null, menyusun: false, soal: [0, 1].map((n) => soal("TKP", "Pelayanan publik", n)) },
  ]
  const r = ratakan(bagian, jawaban, petunjuk)
  const skor = nilaiLatihan(r.soal, r.jawaban, r.petunjuk)
  const lama: Percobaan = {
    ke: 1, mulai: "2026-12-01T00:00:00Z", selesai: "2026-12-01T01:00:00Z", jawaban: {}, petunjuk: [], ringkasan: null,
    skor: nilaiLatihan(r.soal, r.soal.map(() => null)),
  }
  const percobaan: Percobaan = { ke: 2, mulai: "2026-12-02T00:00:00Z", selesai: "2026-12-02T01:00:00Z", jawaban, petunjuk, skor, ringkasan: null }
  return { tryout: { id: "t", dibuat: "", cakupan: "SKD", durasiMenit: 100, bagian, percobaan: [lama, percobaan] }, percobaan }
}

test("the summary input counts right answers, hints and blanks per aspect, and averages TKP points", () => {
  // Deret: 0 right with a hint, 1 wrong, 2 right, 3 blank. TKP: 4 points and 2 points.
  const { tryout, percobaan } = tryoutUji({ "0:0": 0, "0:1": 1, "0:2": 0, "2:0": 1, "2:1": 3 }, ["0:0"])
  const bahan = bahanRingkasan(tryout, percobaan)
  expect(bahan.topik.find((t) => t.topik === "Deret")).toEqual({ subtes: "TIU", topik: "Deret", soal: 4, kosong: 1, petunjuk: 1, benar: 2 })
  expect(bahan.topik.find((t) => t.topik === "Pelayanan publik")).toEqual({
    subtes: "TKP", topik: "Pelayanan publik", soal: 2, kosong: 0, petunjuk: 0, rataPoin: 3,
  })
  expect(bahan.kosong).toBe(16)
  expect(bahan.sebelumnya).toBe(0)
  expect(bahan.total).toBe(2.5 + 5 + 4 + 2)
  expect(bahan.subtes.map((s) => s.subtes)).toEqual(["TIU", "TKP"])
})

test("wrong examples name the chosen and best option, shorten long questions, and rotate across aspects up to 12", () => {
  const jawaban: Record<string, number> = { "0:0": 1, "0:1": 1, "0:2": 1, "0:3": 1, "2:0": 4, "2:1": 1 }
  for (let n = 0; n < 15; n++) jawaban[`1:${n}`] = 2
  const { tryout, percobaan } = tryoutUji(jawaban)
  const { salah } = bahanRingkasan(tryout, percobaan)
  expect(salah).toHaveLength(12)
  expect(salah.slice(0, 3).map((s) => s.topik)).toEqual(["Deret", "Silogisme", "Pelayanan publik"])
  // TKP 4 points counts as fine; only the 1-point answer is an example.
  expect(salah.filter((s) => s.topik === "Pelayanan publik")).toEqual([
    {
      subtes: "TKP", topik: "Pelayanan publik", tanya: "Soal Pelayanan publik 0",
      dipilih: "Pelayanan publik 0 pilihan 5", terbaik: "Pelayanan publik 0 pilihan 1", poin: 1, petunjuk: false,
    },
  ])
  expect(salah[0].tanya.length).toBeLessThanOrEqual(160)
  expect(salah[0].tanya.endsWith("…")).toBe(true)
  expect(salah[0]).toMatchObject({ dipilih: "Deret 0 pilihan 2", terbaik: "Deret 0 pilihan 1" })
})

test("empty points from the model are dropped and an empty summary is unusable", () => {
  expect(
    rapiRingkasan({ kuat: [{ judul: " Deret ", isi: "Benar 4 dari 4." }, { judul: "", isi: "x" }], perbaiki: [], langkah: [" Latih silogisme. ", ""] }),
  ).toEqual({ kuat: [{ judul: "Deret", isi: "Benar 4 dari 4." }], perbaiki: [], langkah: ["Latih silogisme."] })
  expect(rapiRingkasan({ kuat: [], perbaiki: [{ judul: "x", isi: " " }], langkah: ["a"] })).toBeNull()
})
