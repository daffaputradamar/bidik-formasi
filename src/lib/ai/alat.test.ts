import { describe, expect, test, vi } from "vitest"
import { nilaiSemua } from "../nilai"
import { PROFIL_AWAL, type FormasiPayload, type FormasiSlim } from "../types"
import { buatAlat } from "./alat"
import type { Peristiwa } from "./peristiwa"

vi.mock("../data", () => ({ detailBanyak: vi.fn(async () => []) }))

const formasi = (o: Partial<FormasiSlim>): FormasiSlim => ({
  id: "x",
  event: "Seleksi CASN Nasional 2026",
  instansi: "Badan Pusat Statistik",
  pengadaan: "CPNS",
  jenis: "UMUM",
  jabatan: "PRANATA KOMPUTER AHLI PERTAMA",
  jenjang: ["S-1/Sarjana"],
  lokasi: "Badan Pusat Statistik | Provinsi Jawa Timur",
  unit: "Provinsi Jawa Timur",
  jumlah: 3,
  usiaMin: 18,
  usiaMax: 35,
  gajiMin: null,
  gajiMax: null,
  p: [0],
  tanda: [],
  ak: "bukti",
  ...o,
})

const data: FormasiPayload = {
  meta: { sumber: "", diambil: "", totalFormasi: 3, totalKebutuhan: 0, totalInstansi: 2 },
  pendidikan: ["S-1 TEKNIK INFORMATIKA", "S-1 HUKUM"],
  rows: [
    formasi({ id: "bps-jatim" }),
    formasi({ id: "bps-bali", lokasi: "Badan Pusat Statistik | Provinsi Bali", unit: "Provinsi Bali", jumlah: 9 }),
    formasi({ id: "kemenkum-hukum", instansi: "Kementerian Hukum", jabatan: "ANALIS HUKUM", p: [1] }),
  ],
}

function siapkan() {
  const peristiwa: Peristiwa[] = []
  const alat = buatAlat(nilaiSemua(data, PROFIL_AWAL), (p) => peristiwa.push(p))
  return { alat, peristiwa }
}

const isi = (h: { content: string }) => JSON.parse(h.content)

describe("cari_formasi", () => {
  test("searches every formasi the applicant qualifies for, preferred province first, and reports the step", async () => {
    const { alat, peristiwa } = siapkan()
    const hasil = isi(await alat.jalankan("cari_formasi", {}))
    expect(hasil.total).toBe(2)
    expect(hasil.formasi.map((f: { id: string }) => f.id)).toEqual(["bps-jatim", "bps-bali"])
    expect(peristiwa).toEqual([{ t: "langkah", d: "Mencari formasi: 2 cocok" }])
  })

  test("includes formasi outside the applicant's major only when asked", async () => {
    const { alat } = siapkan()
    expect(isi(await alat.jalankan("cari_formasi", { termasuk_tidak_memenuhi: true })).total).toBe(3)
  })

  test("accepts a partial instansi or province name and narrows to it", async () => {
    const { alat } = siapkan()
    const hasil = isi(await alat.jalankan("cari_formasi", { instansi: "statistik", provinsi: "bali" }))
    expect(hasil.formasi.map((f: { id: string }) => f.id)).toEqual(["bps-bali"])
  })

  test("an unknown province is an error that lists the real options", async () => {
    const { alat } = siapkan()
    const h = await alat.jalankan("cari_formasi", { provinsi: "Atlantis" })
    expect(h.is_error).toBe(true)
    expect(h.content).toContain("Jawa Timur")
  })

  test("invalid input is reported back to the model instead of throwing", async () => {
    const { alat } = siapkan()
    expect((await alat.jalankan("cari_formasi", { batas: 500 })).is_error).toBe(true)
  })
})

test("tampilkan_formasi shows only known formasi as cards", async () => {
  const { alat, peristiwa } = siapkan()
  await alat.jalankan("tampilkan_formasi", { judul: "Pilihan terbaik", ids: ["bps-bali", "tidak-ada"] })
  expect(peristiwa).toEqual([{ t: "formasi", judul: "Pilihan terbaik", ids: ["bps-bali"] }])
  expect((await alat.jalankan("tampilkan_formasi", { judul: "x", ids: ["tidak-ada"] })).is_error).toBe(true)
})

test("saran_lanjutan sends the follow-up questions to the panel", async () => {
  const { alat, peristiwa } = siapkan()
  await alat.jalankan("saran_lanjutan", { pertanyaan: ["Yang di Bali?", "Dokumennya apa saja?"] })
  expect(peristiwa).toEqual([{ t: "saran", d: ["Yang di Bali?", "Dokumennya apa saja?"] }])
})
