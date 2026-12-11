import { describe, expect, test } from "vitest"
import { rapiPanel, type Panel } from "./figur"
import { cakupanDari, durasiSoal, rencanaBebas, namaCakupan, CETAK_BIRU, FAKTOR_PETUNJUK, bacaTabel, aspekTerlemah, butirPercobaan, rekapAspek, INFO_SUBTES, SUBTES, durasiCakupan, kelompokRiwayat, nilaiLatihan, progresHarian, rapikanSoal, ratakan, rencanaBagian, tahapTryout, type Keluaran } from "./latihan"

type SoalUji = Omit<Partial<Keluaran["soal"][number]>, "pilihan"> & { pilihan?: string[] }
const soal = ({ pilihan = ["benar", "b", "c", "d", "e"], ...s }: SoalUji): Keluaran["soal"][number] => ({
  subtes: "TWK",
  topik: "Pilar negara",
  tanya: "Pembukaan UUD 1945 alinea keempat memuat?",
  gambar: "",
  pilihan: pilihan.map((teks) => ({ teks, alasan: teks === "e" ? " " : `kenapa ${teks}` })),
  bahas: "Karena …",
  figur: null,
  visual: null,
  rujukan: [],
  ...s,
})

test("a question keeps its official sources, and one without any stores none", () => {
  const { soal: [dengan, tanpa] } = rapikanSoal({
    soal: [soal({ rujukan: [{ sumber: "uud-1945", bagian: " Pembukaan  alinea keempat " }] }), soal({})],
  })
  expect(dengan.rujukan).toEqual([{ sumber: "uud-1945", bagian: "Pembukaan alinea keempat" }])
  expect(tanpa).not.toHaveProperty("rujukan")
})

test("each option keeps its own reason through the shuffle, and a blank reason is left out", () => {
  const { soal: [hasil] } = rapikanSoal({ soal: [soal({})] }, () => 0)
  for (const p of hasil.pilihan) expect(p.alasan).toBe(p.teks === "e" ? undefined : `kenapa ${p.teks}`)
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
    { urutan: 0, subtes: "TWK" as const, topik: "a", jumlah: 1, soal: [s[0]], galat: null, menyusun: false },
    { urutan: 1, subtes: "TWK" as const, topik: "b", jumlah: 1, soal: [s[1]], galat: null, menyusun: false },
  ]
  expect(ratakan(bagian, { "1:0": 2 })).toEqual({ soal: s, kunci: ["0:0", "1:0"], jawaban: [null, 2], petunjuk: [false, false] })
})

describe("latihan harian", () => {
  const skor = (subtes: "TWK" | "TIU" | "TKP", nilai: number) => ({ subtes, soal: 1, dijawab: 1, nilai, maks: 5, ambang: 1, lulus: true })
  const tryout = (selesai: string, hasil: ReturnType<typeof skor>[], ulang?: ReturnType<typeof skor>[]) => ({
    percobaan: [
      { ke: 1, mulai: selesai, selesai, skor: hasil },
      ...(ulang ? [{ ke: 2, mulai: selesai, selesai, skor: ulang }] : []),
    ],
  })

  test("a one-subtes tryout holds only that subtes' questions, in a time share that adds up to 100 minutes", () => {
    expect(rencanaBagian("TIU").every((b) => b.subtes === "TIU")).toBe(true)
    expect(rencanaBagian("TIU").reduce((n, b) => n + b.jumlah, 0)).toBe(INFO_SUBTES.TIU.soal)
    expect(rencanaBagian().reduce((n, b) => n + b.jumlah, 0)).toBe(110)
    expect(SUBTES.map(durasiCakupan)).toEqual([27, 32, 41])
    expect(durasiCakupan("SKD")).toBe(100)
  })

  test("each day shows the first attempt's score per subtes, averaged, and full SKD tryouts count for all three", () => {
    const p = progresHarian(
      [
        tryout("2026-11-30T03:00:00Z", [skor("TWK", 80)]),
        tryout("2026-11-30T05:00:00Z", [skor("TWK", 90)], [skor("TWK", 150)]),
        tryout("2026-12-01T03:00:00Z", [skor("TWK", 100), skor("TIU", 110), skor("TKP", 170)]),
      ],
      Date.parse("2026-12-01T10:00:00Z"),
    )
    expect(p.perSubtes.TWK).toEqual([
      { hari: "2026-11-30", nilai: 85, tryout: 2 },
      { hari: "2026-12-01", nilai: 100, tryout: 1 },
    ])
    expect(p.perSubtes.TIU).toEqual([{ hari: "2026-12-01", nilai: 110, tryout: 1 }])
    expect(p.sudahHariIni).toEqual(["TWK", "TIU", "TKP"])
  })

  test("a free practice never shows on the daily chart, since its score is not on the subtes scale", () => {
    const p = progresHarian([{ ...tryout("2026-12-01T03:00:00Z", [skor("TIU", 40)]), cakupan: "Bebas" as const }], Date.parse("2026-12-01T10:00:00Z"))
    expect(p.perSubtes.TIU).toEqual([])
  })

  test("days are counted in WIB, so a late-night session belongs to that evening", () => {
    const p = progresHarian([tryout("2026-11-30T16:30:00Z", [skor("TWK", 80)])], Date.parse("2026-12-01T01:00:00Z"))
    expect(p.perSubtes.TWK[0].hari).toBe("2026-11-30")
  })

  test("the streak runs back from today, or from yesterday when today is not done yet", () => {
    const daftar = [
      tryout("2026-11-28T03:00:00Z", [skor("TWK", 80)]),
      tryout("2026-11-30T03:00:00Z", [skor("TIU", 80)]),
      tryout("2026-12-01T03:00:00Z", [skor("TKP", 80)]),
    ]
    expect(progresHarian(daftar, Date.parse("2026-12-01T10:00:00Z")).beruntun).toBe(2)
    expect(progresHarian(daftar, Date.parse("2026-12-02T03:00:00Z")).beruntun).toBe(2)
    expect(progresHarian(daftar, Date.parse("2026-12-03T03:00:00Z")).beruntun).toBe(0)
  })

  test("today's suggestion rotates to the subtes practiced longest ago, starting with ones never practiced", () => {
    const now = Date.parse("2026-12-02T03:00:00Z")
    expect(progresHarian([], now).saran).toBe("TWK")
    expect(progresHarian([tryout("2026-12-01T03:00:00Z", [skor("TWK", 80)])], now).saran).toBe("TIU")
    expect(
      progresHarian(
        [tryout("2026-11-30T03:00:00Z", [skor("TWK", 80)]), tryout("2026-11-29T03:00:00Z", [skor("TIU", 80)]), tryout("2026-12-01T03:00:00Z", [skor("TKP", 80)])],
        now,
      ).saran,
    ).toBe("TIU")
  })
})

test("history groups by type in SKD, TWK, TIU, TKP order, newest first, numbered by creation within the group", () => {
  const t = (id: string, cakupan: "SKD" | "TWK" | "TIU", dibuat: string) => ({ id, cakupan, dibuat })
  const grup = kelompokRiwayat([t("a", "TWK", "2026-12-01"), t("b", "SKD", "2026-11-30"), t("c", "TWK", "2026-12-02"), t("d", "TIU", "2026-11-29")])
  expect(grup.map((g) => [g.cakupan, g.isi.map((x) => `${x.t.id}${x.nomor}`)])).toEqual([
    ["SKD", ["b1"]],
    ["TWK", ["c2", "a1"]],
    ["TIU", ["d1"]],
  ])
})

describe("nilai per aspek", () => {
  const b = (topik: string, nilai: number, subtes: "TWK" | "TIU" | "TKP" = "TIU") => ({ subtes, topik, nilai })

  test("sums each aspect in blueprint order, counting full-score answers as correct", () => {
    const hasil = rekapAspek([b("Numerik: deret angka", 5), b("Verbal: silogisme", 0), b("Numerik: deret angka", 0), b("Pelayanan publik", 4, "TKP")])
    expect(hasil.map((h) => [h.topik, h.benar, h.soal, h.nilai, h.maks])).toEqual([
      ["Verbal: silogisme", 0, 1, 0, 5],
      ["Numerik: deret angka", 1, 2, 5, 10],
      ["Pelayanan publik", 0, 1, 4, 5],
    ])
  })

  test("a skipped question scores 0 for its aspect", () => {
    const soal = [{ subtes: "TWK" as const, topik: "Integritas", tanya: "?", gambar: "", bahas: "", pilihan: [5, 0, 0, 0, 0].map((nilai) => ({ teks: `${nilai}`, nilai })) }]
    expect(butirPercobaan([soal[0], soal[0]], [0, null])).toEqual([b("Integritas", 5, "TWK"), b("Integritas", 0, "TWK")])
  })

  test("the weakest aspects skip full scores and ones with too few questions to judge", () => {
    const hasil = rekapAspek([
      ...[5, 0, 0, 0].map((n) => b("Numerik: deret angka", n)),
      ...[5, 5, 5].map((n) => b("Verbal: silogisme", n)),
      ...[5, 0, 5].map((n) => b("Verbal: analitis", n)),
      b("Figural: analogi", 0),
    ])
    expect(aspekTerlemah(hasil).map((h) => h.topik)).toEqual(["Numerik: deret angka", "Verbal: analitis"])
  })
})

describe("petunjuk", () => {
  test("a question answered after opening its hint scores half, and a blank one still scores 0", () => {
    const { soal: [s] } = rapikanSoal({ soal: [soal({})] }, () => 0)
    const benar = s.pilihan.findIndex((p) => p.nilai === 5)
    const [hasil] = nilaiLatihan([s, s, s], [benar, benar, null], [true, false, true])
    expect(FAKTOR_PETUNJUK).toBe(0.5)
    expect(hasil.nilai).toBe(7.5)
  })

  test("ratakan marks which questions had their hint opened", () => {
    const { soal: [s] } = rapikanSoal({ soal: [soal({})] })
    const { petunjuk } = ratakan([{ urutan: 0, soal: [s, s] }, { urutan: 1, soal: [s] }], {}, ["1:0"])
    expect(petunjuk).toEqual([false, false, true])
  })
})

describe("figural bergambar", () => {
  const e = (bentuk: "segitiga" | "lingkaran", putar = 0, isi: "penuh" | "kosong" = "penuh") => ({ bentuk, isi, posisi: 5, putar, ukuran: "sedang" as const })
  const figur = (pilihan: Panel[] = [0, 90, 180, 270, 45].map((p) => [e("segitiga", p)])) => ({
    soal: [[e("segitiga", 0)], [e("segitiga", 90)], [e("segitiga", 180)], null],
    kolom: 4,
    pilihan,
  })
  const tiu = (f: ReturnType<typeof figur> | null) =>
    soal({ subtes: "TIU", topik: "Figural: serial", pilihan: ["benar", "b", "c", "d", "e"], figur: f })

  test("each option keeps its own picture through the shuffle, so the correct picture still scores 5", () => {
    const { soal: [s] } = rapikanSoal({ soal: [tiu(figur())] }, () => 0)
    const benar = s.pilihan.find((p) => p.nilai === 5)!
    expect(benar.teks).toBe("benar")
    expect(benar.panel).toEqual([e("segitiga", 0)])
    expect(s.figur).toEqual({ soal: figur().soal, kolom: 4 })
  })

  test("a figural question is dropped when two options draw the same picture or no box is the '?'", () => {
    const kembar = figur([[e("segitiga", 0)], [e("segitiga", 360)], [e("lingkaran")], [e("lingkaran", 0, "kosong")], [e("segitiga", 90)]])
    const tanpaTanya = { ...figur(), soal: [[e("segitiga", 0)]] }
    expect(rapikanSoal({ soal: [tiu(kembar), tiu(tanpaTanya), tiu(figur())] }).dibuang).toBe(2)
  })

  test("options that draw the same picture count as twins, even when only their unseen fill differs", () => {
    const silang = (isi: "penuh" | "kosong" | "arsir") => [{ bentuk: "silang" as const, isi, posisi: 5, putar: 0, ukuran: "sedang" as const }]
    const f = figur([silang("arsir"), silang("kosong"), [e("lingkaran")], [e("segitiga")], [e("segitiga", 90)]])
    expect(rapikanSoal({ soal: [tiu(f)] }).dibuang).toBe(1)
  })

  test("rotations snap to 45 degrees and positions stay inside the 3x3 grid", () => {
    expect(rapiPanel([{ ...e("segitiga"), putar: -100, posisi: 12 }])).toEqual([{ ...e("segitiga"), putar: 270, posisi: 9 }])
  })
})

describe("tabel data soal", () => {
  test("a pipe table, plain or Markdown-style, reads as a header row and data rows", () => {
    const polos = "Kecamatan | Layanan daring | Rata-rata antrean (menit)\nP | Ada | 15\nQ | Tidak ada | 45"
    const md = "| Kecamatan | Layanan daring | Rata-rata antrean (menit) |\n|---|:---:|---:|\n| P | Ada | 15 |\n| Q | Tidak ada | 45 |"
    const harap = { kolom: ["Kecamatan", "Layanan daring", "Rata-rata antrean (menit)"], baris: [["P", "Ada", "15"], ["Q", "Tidak ada", "45"]] }
    expect(bacaTabel(polos)).toEqual(harap)
    expect(bacaTabel(md)).toEqual(harap)
  })

  test("text that is not an even table stays as text", () => {
    expect(bacaTabel("")).toBeNull()
    expect(bacaTabel("2, 4, 8, 16, ?")).toBeNull()
    expect(bacaTabel("A | B\n1 | 2 | 3")).toBeNull()
  })
})

test("a question keeps its drawable visual, and loses only the visual when it cannot be drawn", () => {
  const meja = { jenis: "meja" as const, judul: "Meja", kolom: [], baris: [], bentuk: "bundar" as const, urutan: [], catatan: [], himpunan: [], hubungan: [], nilai: [], satuan: "" }
  const { soal: hasil, dibuang } = rapikanSoal({
    soal: [soal({ visual: { ...meja, kursi: ["A", "", "B", "", "", ""] } }), soal({ visual: { ...meja, kursi: ["A"] } })],
  })
  expect(dibuang).toBe(0)
  expect(hasil[0].visual).toEqual({ jenis: "meja", judul: "Meja", bentuk: "bundar", kursi: ["A", "", "B", "", "", ""] })
  expect(hasil[1].visual).toBeUndefined()
})

test("a free practice follows the blueprint's order and splits an aspect above 10 questions into separate requests", () => {
  const rencana = rencanaBebas([
    { topik: "Numerik: deret angka", jumlah: 25 },
    { topik: "Bela negara", jumlah: 10 },
  ])
  expect(rencana).toEqual([
    { subtes: "TWK", topik: "Bela negara", jumlah: 10 },
    { subtes: "TIU", topik: "Numerik: deret angka", jumlah: 10 },
    { subtes: "TIU", topik: "Numerik: deret angka", jumlah: 10 },
    { subtes: "TIU", topik: "Numerik: deret angka", jumlah: 5 },
  ])
  expect(rencanaBebas([{ topik: "bukan aspek", jumlah: 10 }])).toEqual([])
})

test("a free practice gets time at the SKD pace, at least 5 minutes, and keeps its own name even with one subtes", () => {
  expect(durasiSoal(110)).toBe(100)
  expect(durasiSoal(30)).toBe(27)
  expect(durasiSoal(2)).toBe(5)
  expect(cakupanDari(["TIU"], true)).toBe("Bebas")
  expect(cakupanDari(["TIU"])).toBe("TIU")
  expect(namaCakupan("Bebas")).toBe("Latihan bebas")
  expect(namaCakupan("Bebas", true)).toBe("latihan bebas")
})
