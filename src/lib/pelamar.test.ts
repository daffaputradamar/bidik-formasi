import { describe, expect, it } from "vitest"
import { EVENT_PELAMAR, periksaSnapshot, petaPersaingan, rapiPelamar, type SnapshotPelamar } from "./pelamar"
import { hitungSkor, labelSaingan } from "./skor"

const NAS = EVENT_PELAMAR
const BOBOT = { kebutuhan: 35, saingan: 35, penempatan: 30 }

const SNAPSHOT: SnapshotPelamar = {
  event: NAS,
  waktu: "2026-12-08T02:30:00.000Z",
  per: "8 Desember 2026 pukul 09.30 WIB",
  sumber: { nama: "BKN (@bkngoidofficial)", url: "https://www.instagram.com/bkngoidofficial/p/DgrDG3mkwDz/" },
  perInstansi: {
    "Kementerian Kehutanan": { pelamar: 146_865, submit: 64_802 },
    "Badan Siber dan Sandi Negara": { pelamar: 18_192, submit: 2_352 },
  },
  total: { pelamar: 165_057, submit: 67_154 },
}
const INSTANSI = Object.keys(SNAPSHOT.perInstansi)
const baru = (ubah: Partial<SnapshotPelamar>): SnapshotPelamar => ({ ...SNAPSHOT, waktu: "2026-12-11T02:30:00.000Z", ...ubah })

describe("cuplikan BKN yang boleh disimpan", () => {
  it("menerima tabel lengkap yang jumlahnya sama dengan total BKN dan lebih baru", () => {
    expect(periksaSnapshot(baru({}), INSTANSI, SNAPSHOT)).toEqual([])
  })

  it("menolak satu angka salah baca karena jumlahnya tidak lagi sama dengan total", () => {
    const salah = periksaSnapshot(
      baru({ perInstansi: { ...SNAPSHOT.perInstansi, "Kementerian Kehutanan": { pelamar: 146_856, submit: 64_802 } } }),
      INSTANSI,
      null,
    )
    expect(salah).toEqual(["jumlah pelamar per instansi 165048 ≠ total BKN 165057"])
  })

  it("menolak nama instansi yang tidak persis sama dan instansi yang hilang", () => {
    const { "Kementerian Kehutanan": hutan, ...lain } = SNAPSHOT.perInstansi
    const salah = periksaSnapshot(baru({ perInstansi: { ...lain, "Kemenhut": hutan } }), INSTANSI, null)
    expect(salah).toContain("instansi tidak ada di data formasi: Kemenhut")
    expect(salah).toContain("instansi di data formasi tidak ada di tabel: Kementerian Kehutanan")
  })

  it("menolak cuplikan yang tidak lebih baru atau totalnya turun", () => {
    expect(periksaSnapshot(SNAPSHOT, INSTANSI, SNAPSHOT)).toEqual(["tidak lebih baru dari cuplikan tersimpan (8 Desember 2026 pukul 09.30 WIB)"])
    const turun = baru({
      perInstansi: { "Kementerian Kehutanan": { pelamar: 100_000, submit: 1 }, "Badan Siber dan Sandi Negara": { pelamar: 1, submit: 1 } },
      total: { pelamar: 100_001, submit: 2 },
    })
    expect(periksaSnapshot(turun, INSTANSI, SNAPSHOT)).toEqual(["total pelamar turun dari 165057"])
  })

  it("menolak submit yang melebihi pelamar", () => {
    const aneh = baru({
      perInstansi: { ...SNAPSHOT.perInstansi, "Badan Siber dan Sandi Negara": { pelamar: 18_192, submit: 20_000 } },
      total: { pelamar: 165_057, submit: 84_802 },
    })
    expect(periksaSnapshot(aneh, INSTANSI, null)).toEqual(["Badan Siber dan Sandi Negara: submit melebihi pelamar"])
  })
})

describe("pendaftar per instansi", () => {

  it("membagi pelamar yang sudah submit dengan seluruh kursi instansi di seleksi nasional saja", () => {
    const peta = petaPersaingan([
      { event: NAS, instansi: "Badan Siber dan Sandi Negara", jumlah: 150 },
      { event: NAS, instansi: "Badan Siber dan Sandi Negara", jumlah: 50 },
      { event: NAS, instansi: "Kementerian Kehutanan", jumlah: 70_000 },
      { event: "Seleksi CASN Sekolah Rakyat 2026", instansi: "Kementerian Kehutanan", jumlah: 999 },
      { event: NAS, instansi: "Instansi Tanpa Data", jumlah: 10 },
    ], SNAPSHOT)
    const { submit: sBssn } = SNAPSHOT.perInstansi["Badan Siber dan Sandi Negara"]
    const { submit: sHutan } = SNAPSHOT.perInstansi["Kementerian Kehutanan"]
    const bssn = peta.untuk({ event: NAS, instansi: "Badan Siber dan Sandi Negara" })!
    expect(bssn.kursi).toBe(200)
    expect(bssn.perKursi).toBeCloseTo(sBssn / 200)
    expect(peta.rataRata).toBeCloseTo((sBssn + sHutan) / 70_200)
    expect(bssn.relatif).toBeGreaterThan(10)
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
