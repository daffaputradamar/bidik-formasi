import { expect, test } from "vitest"
import { CETAK_BIRU, INFO_SUBTES, SUBTES, nilaiLatihan, rapikanSoal, ratakan, tahapTryout, type Keluaran } from "./latihan"

const soal = (s: Partial<Keluaran["soal"][number]>): Keluaran["soal"][number] => ({
  subtes: "TWK",
  topik: "Pilar negara",
  tanya: "Pembukaan UUD 1945 alinea keempat memuat?",
  gambar: "",
  pilihan: ["benar", "b", "c", "d", "e"],
  bahas: "Karena …",
  ...s,
})

test("the first option of a TWK/TIU question is the only correct one, wherever the shuffle puts it", () => {
  const { soal: [hasil] } = rapikanSoal({ soal: [soal({})] }, () => 0)
  expect(hasil.pilihan.map((p) => p.nilai).sort()).toEqual([0, 0, 0, 0, 5])
  expect(hasil.pilihan.find((p) => p.nilai === 5)?.teks).toBe("benar")
  expect(hasil.pilihan[0].teks).not.toBe("benar")
})

test("TKP options score 5 down to 1 in the order the model ranked them", () => {
  const { soal: [hasil] } = rapikanSoal({ soal: [soal({ subtes: "TKP", pilihan: ["ideal", "baik", "cukup", "kurang", "buruk"] })] })
  const nilai = Object.fromEntries(hasil.pilihan.map((p) => [p.teks, p.nilai]))
  expect(nilai).toEqual({ ideal: 5, baik: 4, cukup: 3, kurang: 2, buruk: 1 })
})

test("questions the app cannot score fairly are dropped and counted", () => {
  const rusak = [
    soal({ pilihan: ["a", "b", "c", "d"] }),
    soal({ pilihan: ["a", "A", "c", "d", "e"] }),
    soal({ pilihan: ["a", " ", "c", "d", "e"] }),
    soal({ tanya: "  " }),
  ]
  expect(rapikanSoal({ soal: [...rusak, soal({})] })).toMatchObject({ dibuang: 4, soal: [{ subtes: "TWK" }] })
})

test("the score per subtest compares to the passing grade scaled to the number of questions", () => {
  const { soal: paket } = rapikanSoal({ soal: [soal({}), soal({}), soal({ subtes: "TKP" })] }, () => 0.99)
  const terbaik = paket.map((s) => s.pilihan.findIndex((p) => p.nilai === 5))
  const [twk, tkp] = nilaiLatihan(paket, [terbaik[0], null, terbaik[2]])
  expect(twk).toMatchObject({ subtes: "TWK", soal: 2, dijawab: 1, nilai: 5, maks: 10, ambang: 5, lulus: true })
  expect(tkp).toMatchObject({ subtes: "TKP", soal: 1, nilai: 5, ambang: 4, lulus: true })
})

test("the blueprint adds up to the official 30/35/45 per subtest, in CAT order", () => {
  for (const s of SUBTES) {
    expect(CETAK_BIRU.filter((c) => c.subtes === s).reduce((n, c) => n + c.jumlah, 0)).toBe(INFO_SUBTES[s].soal)
  }
  expect([...new Set(CETAK_BIRU.map((c) => c.subtes))]).toEqual(["TWK", "TIU", "TKP"])
})

test("a tryout moves from composing to ready, running, out of time and finished", () => {
  const dasar = { durasiMenit: 100, lengkap: true }
  const mulai = "2026-12-02T01:00:00.000Z"
  const t0 = Date.parse(mulai)
  expect(tahapTryout({ ...dasar, lengkap: false, percobaan: [] }, t0)).toBe("menyusun")
  expect(tahapTryout({ ...dasar, percobaan: [] }, t0)).toBe("siap")
  expect(tahapTryout({ ...dasar, percobaan: [{ mulai, selesai: null }] }, t0 + 99 * 60_000)).toBe("berjalan")
  expect(tahapTryout({ ...dasar, percobaan: [{ mulai, selesai: null }] }, t0 + 100 * 60_000)).toBe("waktu-habis")
  expect(tahapTryout({ ...dasar, percobaan: [{ mulai, selesai: mulai }] }, t0)).toBe("selesai")
})

test("a retry follows the newest attempt: running again until it is finished", () => {
  const selesai = { mulai: "2026-12-02T01:00:00.000Z", selesai: "2026-12-02T02:00:00.000Z" }
  const ulang = { mulai: "2026-12-03T01:00:00.000Z", selesai: null }
  const t = Date.parse(ulang.mulai) + 60_000
  expect(tahapTryout({ durasiMenit: 100, lengkap: true, percobaan: [selesai, ulang] }, t)).toBe("berjalan")
  expect(tahapTryout({ durasiMenit: 100, lengkap: true, percobaan: [selesai, { ...ulang, selesai: ulang.mulai }] }, t)).toBe("selesai")
})

test("answers are keyed per section and question, so sections can be filled in any order", () => {
  const { soal: s } = rapikanSoal({ soal: [soal({}), soal({})] })
  const bagian = [
    { urutan: 0, subtes: "TWK" as const, topik: "a", jumlah: 1, soal: [s[0]], galat: null },
    { urutan: 1, subtes: "TWK" as const, topik: "b", jumlah: 1, soal: [s[1]], galat: null },
  ]
  expect(ratakan(bagian, { "1:0": 2 })).toEqual({ soal: s, kunci: ["0:0", "1:0"], jawaban: [null, 2] })
})
