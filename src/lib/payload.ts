import type { SnapshotPelamar } from "./pelamar"
import { SYARAT_AKREDITASI } from "./akreditasi"
import type { FormasiPayload, FormasiSlim, Meta } from "./types"

/**
 * Bentuk kiriman daftar formasi lewat jaringan. Teks yang berulang (instansi,
 * jabatan, lokasi, …) dan daftar jurusan diganti indeks ke kamus, dan tiap baris
 * berupa array, supaya ±9.000 baris muat jauh di bawah batas respons 4,5 MB Vercel.
 */
export interface PayloadPadat {
  meta: Meta
  pelamar: SnapshotPelamar | null
  pendidikan: string[]
  teks: string[]
  /** Daftar jurusan unik (indeks ke `pendidikan`); banyak formasi berbagi daftar yang sama. */
  daftarP: number[][]
  /** [id, instansi, jabatan, lokasi, pengadaan, jenis, jenjang, daftarP, jumlah, usiaMin, usiaMax, gajiMin, gajiMax, tanda, akreditasi, event] */
  rows: [string, number, number, number, number, number, number, number, number, number | null, number | null, number | null, number | null, number, number, number][]
}

export type BarisSumber = Omit<FormasiSlim, "p" | "unit"> & { pendidikan: string[] }

class Kamus {
  private peta = new Map<string, number>()
  daftar: string[] = []
  indeks(s: string): number {
    let i = this.peta.get(s)
    if (i === undefined) {
      i = this.daftar.length
      this.peta.set(s, i)
      this.daftar.push(s)
    }
    return i
  }
}

const PEMISAH = "|"

export function padatkan(meta: Meta, pelamar: SnapshotPelamar | null, sumber: BarisSumber[]): PayloadPadat {
  const pendidikan = new Kamus()
  const teks = new Kamus()
  const kunciP = new Kamus()
  const daftarP: number[][] = []

  const rows = sumber.map((r): PayloadPadat["rows"][number] => {
    const p = r.pendidikan.map((x) => pendidikan.indeks(x))
    const iP = kunciP.indeks(p.join(","))
    if (iP === daftarP.length) daftarP.push(p)
    return [
      r.id,
      teks.indeks(r.instansi),
      teks.indeks(r.jabatan),
      teks.indeks(r.lokasi),
      teks.indeks(r.pengadaan),
      teks.indeks(r.jenis),
      teks.indeks(r.jenjang.join(PEMISAH)),
      iP,
      r.jumlah,
      r.usiaMin,
      r.usiaMax,
      r.gajiMin,
      r.gajiMax,
      teks.indeks(r.tanda.join(PEMISAH)),
      SYARAT_AKREDITASI.indexOf(r.ak),
      teks.indeks(r.event),
    ]
  })

  return { meta, pelamar, pendidikan: pendidikan.daftar, teks: teks.daftar, daftarP, rows }
}

/** "Instansi | Satker | Unit" → "Satker › Unit" (bagian pertama biasanya nama instansi). */
function unitDari(lokasi: string): string {
  const bagian = lokasi
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)
  return bagian.length > 1 ? bagian.slice(1).join(" › ") : bagian[0] ?? ""
}

export function urai(w: PayloadPadat): FormasiPayload {
  const unit = new Map<number, string>()
  const rows = w.rows.map((r): FormasiSlim => {
    let u = unit.get(r[3])
    if (u === undefined) {
      u = unitDari(w.teks[r[3]])
      unit.set(r[3], u)
    }
    return {
      id: r[0],
      instansi: w.teks[r[1]],
      jabatan: w.teks[r[2]],
      lokasi: w.teks[r[3]],
      unit: u,
      pengadaan: w.teks[r[4]],
      jenis: w.teks[r[5]],
      jenjang: w.teks[r[6]] ? w.teks[r[6]].split(PEMISAH) : [],
      p: w.daftarP[r[7]],
      jumlah: r[8],
      usiaMin: r[9],
      usiaMax: r[10],
      gajiMin: r[11],
      gajiMax: r[12],
      tanda: w.teks[r[13]] ? w.teks[r[13]].split(PEMISAH) : [],
      ak: SYARAT_AKREDITASI[r[14]],
      event: w.teks[r[15]],
    }
  })
  return { meta: w.meta, pelamar: w.pelamar, pendidikan: w.pendidikan, rows }
}
