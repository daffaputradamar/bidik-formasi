import { describe, expect, it } from "vitest"
import { PELAMAR, TOTAL_PELAMAR, petaPersaingan, rapiPelamar } from "./pelamar"
import { hitungSkor, labelSaingan } from "./skor"

const NAS = PELAMAR.event
const BOBOT = { kebutuhan: 35, saingan: 35, penempatan: 30 }

describe("pendaftar per instansi", () => {
  it("menjumlah ke angka nasional BKN", () => {
    expect(TOTAL_PELAMAR).toEqual({ pelamar: 886_583, submit: 359_451 })
  })

  it("membagi pendaftar dengan seluruh kursi instansi di seleksi nasional saja", () => {
    const peta = petaPersaingan([
      { event: NAS, instansi: "Badan Siber dan Sandi Negara", jumlah: 150 },
      { event: NAS, instansi: "Badan Siber dan Sandi Negara", jumlah: 50 },
      { event: NAS, instansi: "Kementerian Kehutanan", jumlah: 70_000 },
      { event: "Seleksi CASN Sekolah Rakyat 2026", instansi: "Kementerian Kehutanan", jumlah: 999 },
      { event: NAS, instansi: "Instansi Tanpa Data", jumlah: 10 },
    ])
    const { pelamar: pBssn } = PELAMAR.perInstansi["Badan Siber dan Sandi Negara"]
    const { pelamar: pHutan } = PELAMAR.perInstansi["Kementerian Kehutanan"]
    const bssn = peta.untuk({ event: NAS, instansi: "Badan Siber dan Sandi Negara" })!
    expect(bssn.kursi).toBe(200)
    expect(bssn.perKursi).toBeCloseTo(pBssn / 200)
    expect(peta.rataRata).toBeCloseTo((pBssn + pHutan) / 70_200)
    expect(bssn.relatif).toBeGreaterThan(30)
    expect(peta.untuk({ event: NAS, instansi: "Kementerian Kehutanan" })!.relatif).toBeLessThan(1)
    expect(peta.untuk({ event: NAS, instansi: "Instansi Tanpa Data" })).toBeNull()
    expect(peta.untuk({ event: "Seleksi CASN Sekolah Rakyat 2026", instansi: "Kementerian Kehutanan" })).toBeNull()
  })

  it("instansi yang lebih ramai menurunkan nilai saingan, tanpa data tetap dari jurusan", () => {
    const tanpa = hitungSkor(10, 3, false, null, BOBOT)
    const sepi = hitungSkor(10, 3, false, null, BOBOT, 0.2)
    const ramai = hitungSkor(10, 3, false, null, BOBOT, 30)
    expect(sepi.saingan).toBeGreaterThan(ramai.saingan)
    expect(ramai.saingan).toBeLessThan(tanpa.saingan)
    expect(sepi.total).toBeGreaterThan(ramai.total)
  })

  it("instansi yang ramai membuat formasi berjurusan sedikit tetap dinilai saingan banyak", () => {
    const pelamar = { pelamar: 14_923, submit: 1_686, kursi: 200, perKursi: 74.6, relatif: 33 }
    const skor = hitungSkor(5, 2, false, null, BOBOT, pelamar.relatif)
    const l = labelSaingan({ nJurusan: 2, semuaJurusan: false, pelamar, skor })
    expect(l).toEqual({ teks: "Saingan banyak", rinci: "hanya 2 jurusan boleh melamar", nada: "hard" })
    expect(labelSaingan({ nJurusan: 2, semuaJurusan: false, pelamar: null, skor }).nada).toBe("good")
  })

  it("angka pelamar ditulis dengan format Indonesia", () => {
    expect(rapiPelamar({ pelamar: 14_923, submit: 1_686, kursi: 200, perKursi: 74.6, relatif: 33 })).toEqual({
      orang: "14.923",
      perKursi: "75",
      submit: "1.686",
    })
    expect(rapiPelamar({ pelamar: 4_991, submit: 695, kursi: 7_285, perKursi: 0.685, relatif: 0.3 }).perKursi).toBe("0,7")
  })
})
