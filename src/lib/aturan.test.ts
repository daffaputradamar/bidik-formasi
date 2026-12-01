import { expect, test } from "vitest"
import data from "@/data/aturan-instansi.json"
import { AturanInstansi, ketentuanUntuk, kodeJenjang, nilaiSyarat, teksMinimal, type Ketentuan } from "./aturan"

const k = (o: Partial<Ketentuan>): Ketentuan => ({
  jenis: ["UMUM"],
  jenjang: [],
  jabatan: null,
  akreditasiPt: "baik-sekali",
  akreditasiProdi: "baik-sekali",
  ipkMin: 3,
  kutipan: "Formasi Umum Minimal B/Sangat Baik",
  ...o,
})

const aturan = (ketentuan: Ketentuan[]): AturanInstansi => ({
  instansi: "Kejaksaan Republik Indonesia",
  event: "Seleksi CASN Nasional 2026",
  status: "ditemukan",
  sumber: { url: "https://rekrutmen.kejaksaan.go.id/x.pdf", judul: "Pengumuman", nomor: null, tanggal: null },
  ketentuan,
  lainnya: [],
  catatan: null,
})

test("the collected announcement data matches its schema", () => {
  for (const a of data as unknown[]) expect(() => AturanInstansi.parse(a)).not.toThrow()
})

test("portal and announcement spellings of an education level meet on one code", () => {
  expect(kodeJenjang("Diploma III/Sarjana Muda")).toEqual(["D3"])
  expect(kodeJenjang("D-III")).toEqual(["D3"])
  expect(kodeJenjang("S-1/Sarjana")).toEqual(["S1"])
  expect(kodeJenjang("Diploma IV")).toEqual(["D4"])
  expect(kodeJenjang("SLTA Kejuruan")).toEqual(["SLTA"])
})

test("a formasi gets the rules for its jenis and jenjang, the most specific first", () => {
  const a = aturan([
    k({ ipkMin: 3 }),
    k({ jenjang: ["D-III"], ipkMin: 2.75 }),
    k({ jenis: ["PENYANDANG DISABILITAS", "PUTRA/PUTRI PAPUA"], ipkMin: 2.75 }),
    k({ jabatan: "Dokter", akreditasiProdi: "unggul" }),
  ])
  const umumD3 = ketentuanUntuk(a, { jenis: "UMUM", jenjang: ["Diploma III/Sarjana Muda"], jabatan: "Pranata Komputer Terampil" })
  expect(umumD3.map((x) => x.ipkMin)).toEqual([2.75, 3])
  expect(ketentuanUntuk(a, { jenis: "PUTRA/PUTRI PAPUA", jenjang: ["S-1/Sarjana"], jabatan: "Analis" })).toHaveLength(1)
  expect(ketentuanUntuk(a, { jenis: "UMUM", jenjang: ["Profesi"], jabatan: "DOKTER AHLI PERTAMA" })[0].jabatan).toBe("Dokter")
  expect(ketentuanUntuk(undefined, { jenis: "UMUM", jenjang: [], jabatan: "x" })).toEqual([])
})

test("akreditasi and IPK are judged against the announcement's minimum only when both sides are known", () => {
  const b = k({})
  const saya = (pt: "unggul" | "baik-sekali" | "baik" | null, prodi: typeof pt) => ({ pt, prodi, cumlaude: false })
  expect(nilaiSyarat("bukti", b, saya("unggul", "baik-sekali"), 3.2)).toEqual({ akreditasi: true, ipk: true })
  expect(nilaiSyarat("bukti", b, saya("unggul", "baik"), 2.9)).toEqual({ akreditasi: false, ipk: false })
  expect(nilaiSyarat("bukti", b, saya("unggul", null), null)).toEqual({ akreditasi: null, ipk: null })
  expect(nilaiSyarat("bukti", k({ akreditasiPt: "terakreditasi", akreditasiProdi: null }), saya("baik", null), null).akreditasi).toBe(true)
  expect(nilaiSyarat("unggul", k({ akreditasiPt: "unggul", akreditasiProdi: "unggul" }), saya("unggul", "unggul"), null).akreditasi).toBe(false)
  expect(nilaiSyarat("bukti", undefined, saya("baik", "baik"), 2).akreditasi).toBe(null)
})

test("the minimum reads as one phrase when campus and prodi agree", () => {
  expect(teksMinimal(k({}))).toBe("min. B / Baik Sekali")
  expect(teksMinimal(k({ akreditasiPt: "terakreditasi", akreditasiProdi: "terakreditasi" }))).toBe("asal terakreditasi")
  expect(teksMinimal(k({ akreditasiPt: "baik-sekali", akreditasiProdi: "unggul" }))).toBe(
    "kampus min. B / Baik Sekali, prodi min. A / Unggul",
  )
  expect(teksMinimal(k({ akreditasiPt: null, akreditasiProdi: null }))).toBe(null)
})
