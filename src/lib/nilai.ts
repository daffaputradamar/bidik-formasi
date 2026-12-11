import { ketentuanUntuk, nilaiSyarat, type Ketentuan } from "./aturan"
import { aturanUntuk } from "./aturan-data"
import { petaPersaingan, type PersainganInstansi } from "./pelamar"
import { hitungSkor, type RincianSkor } from "./skor"
import { WILAYAH, buatRegex, tebakProvinsi } from "./wilayah"
import type { FormasiPayload, FormasiSlim, Profil } from "./types"

/** Satu formasi yang sudah dinilai terhadap profil pelamar. */
export interface Baris extends FormasiSlim {
  nJurusan: number
  semuaJurusan: boolean
  cocokJurusan: boolean
  cocokUsia: boolean | null
  cocokAkreditasi: boolean | null
  cocokIpk: boolean | null
  /** Ketentuan dari pengumuman instansi yang berlaku untuk formasi ini; [0] yang paling khusus. */
  ketentuan: Ketentuan[]
  prov: string | null
  cocokLokasi: boolean | null
  /** Pendaftar per kursi di instansinya (data BKN); null bila belum ada data untuk seleksi ini. */
  pelamar: PersainganInstansi | null
  skor: RincianSkor
}

export const TANPA_PROV = "(tidak terdeteksi / pusat)"

export function nilaiSemua(data: FormasiPayload, profil: Profil): Baris[] {
  const jur = profil.jurusan.trim().toUpperCase()
  const jenjang = jur.split(" ")[0]
  const idxSemua = new Set<number>()
  const idxCocok = new Set<number>()
  data.pendidikan.forEach((p, i) => {
    if (p.endsWith("SEMUA JURUSAN")) {
      idxSemua.add(i)
      if (jur && p.startsWith(jenjang + " ")) idxCocok.add(i)
    }
    if (p === jur) idxCocok.add(i)
  })

  const reLokasi = buatRegex([
    ...profil.provinsi.flatMap((p) => WILAYAH[p] ?? []),
    ...profil.kataKunciLokasi.split(","),
  ])
  const cacheLokasi = new Map<string, boolean>()
  const cocokLok = (l: string) => {
    let v = cacheLokasi.get(l)
    if (v === undefined) {
      v = reLokasi!.test(l.includes("|") ? l.slice(l.indexOf("|") + 1) : l)
      cacheLokasi.set(l, v)
    }
    return v
  }

  const persaingan = petaPersaingan(data.rows, data.pelamar)
  return data.rows.map((r) => {
    const ketentuan = ketentuanUntuk(aturanUntuk(r), r)
    const syarat = nilaiSyarat(r.ak, ketentuan[0], profil.akreditasi, profil.ipk)
    const semuaJurusan = r.p.some((i) => idxSemua.has(i))
    const cocokLokasi = reLokasi ? cocokLok(r.lokasi) : null
    const pelamar = persaingan.untuk(r)
    return {
      ...r,
      nJurusan: r.p.length,
      semuaJurusan,
      cocokJurusan: !jur || r.p.some((i) => idxCocok.has(i)),
      cocokUsia:
        profil.usia == null
          ? null
          : (r.usiaMin == null || profil.usia >= r.usiaMin) && (r.usiaMax == null || profil.usia <= r.usiaMax),
      ketentuan,
      cocokAkreditasi: syarat.akreditasi,
      cocokIpk: syarat.ipk,
      prov: tebakProvinsi(r.lokasi),
      cocokLokasi,
      pelamar,
      skor: hitungSkor(r.jumlah, r.p.length, semuaJurusan, cocokLokasi, profil.bobot, pelamar?.relatif ?? null),
    }
  })
}

export const URUTAN = ["skor", "kebutuhan", "jurusan", "gaji"] as const
export type Urut = (typeof URUTAN)[number]

/** Saringan yang sama untuk halaman pencarian dan alat cari milik AI. String kosong = semua. */
export interface Saringan {
  kata: string
  instansi: string
  pengadaan: string
  jenis: string
  prov: string
  hanyaJurusan: boolean
  hanyaLokasi: boolean
  hanyaUsia: boolean
  hanyaAkreditasi: boolean
  urut: Urut
}

const BANDING: Record<Urut, (a: Baris, b: Baris) => number> = {
  skor: (a, b) => b.skor.total - a.skor.total || b.jumlah - a.jumlah,
  kebutuhan: (a, b) => b.jumlah - a.jumlah || b.skor.total - a.skor.total,
  jurusan: (a, b) =>
    (a.semuaJurusan ? 999 : a.nJurusan || 999) - (b.semuaJurusan ? 999 : b.nJurusan || 999) || b.jumlah - a.jumlah,
  gaji: (a, b) => (b.gajiMax ?? 0) - (a.gajiMax ?? 0) || b.skor.total - a.skor.total,
}

export function saring(semua: Baris[], s: Saringan): Baris[] {
  const kata = s.kata.toLowerCase().split(/\s+/).filter(Boolean)
  return semua
    .filter((b) => {
      if (s.hanyaJurusan && !b.cocokJurusan) return false
      if (s.hanyaLokasi && b.cocokLokasi !== true) return false
      if (s.hanyaUsia && b.cocokUsia === false) return false
      if (s.hanyaAkreditasi && (b.cocokAkreditasi === false || b.cocokIpk === false)) return false
      if (s.instansi && b.instansi !== s.instansi) return false
      if (s.pengadaan && b.pengadaan !== s.pengadaan) return false
      if (s.jenis && b.jenis !== s.jenis) return false
      if (s.prov && (b.prov ?? TANPA_PROV) !== s.prov) return false
      if (kata.length) {
        const teks = `${b.jabatan} ${b.instansi} ${b.lokasi}`.toLowerCase()
        if (!kata.every((k) => teks.includes(k))) return false
      }
      return true
    })
    .sort(BANDING[s.urut])
}
