import type { SnapshotPelamar } from "./pelamar"
import { AKREDITASI_AWAL, type AkreditasiSaya, type SyaratAkreditasi } from "./akreditasi"

/** Satu baris formasi seperti tersimpan di data/formasi.json. */
export interface FormasiRaw {
  id: string
  event: string
  instansi: string
  pengadaan: string
  jenis: string
  jabatanKode: string
  jabatan: string
  jenjang: string[]
  pendidikan: string[]
  lokasi: string
  unit: string
  disabilitas: boolean
  jumlah: number
  usiaMin: number | null
  usiaMax: number | null
  jobdesc: string | null
  gajiMin: number | null
  gajiMax: number | null
  butuhStr: boolean
  syarat: string[]
}

/** Versi ringkas untuk daftar di browser: pendidikan berupa indeks ke kamus. */
export type FormasiSlim = Pick<
  FormasiRaw,
  "id" | "event" | "instansi" | "pengadaan" | "jenis" | "jabatan" | "jenjang" | "lokasi" | "unit" | "jumlah" | "usiaMin" | "usiaMax" | "gajiMin" | "gajiMax"
> & {
  p: number[]
  /** Syarat khusus untuk ditampilkan di kartu, mis. "TOEFL min. 500". */
  tanda: string[]
  /** Syarat akreditasi kampus dan prodi yang terbaca dari dokumen persyaratan. */
  ak: SyaratAkreditasi
}

export interface FormasiPayload {
  meta: Meta
  /** Cuplikan jumlah pelamar BKN terbaru, atau null bila belum ada. */
  pelamar: SnapshotPelamar | null
  pendidikan: string[]
  rows: FormasiSlim[]
}

export interface FormasiDetail extends FormasiRaw {
  persyaratan: { nama: string; wajib: boolean }[]
}

export interface Meta {
  sumber: string
  diambil: string
  totalFormasi: number
  totalKebutuhan: number
  totalInstansi: number
}

export interface Bobot {
  kebutuhan: number
  saingan: number
  penempatan: number
}

export interface Profil {
  jurusan: string
  usia: number | null
  provinsi: string[]
  kataKunciLokasi: string
  bobot: Bobot
  akreditasi: AkreditasiSaya
  /** IPK skala 4,00; null = belum diisi. */
  ipk: number | null
  /** false sampai pengguna menutup layar perkenalan pertama kali. */
  sudahDiisi: boolean
}

export const PROFIL_AWAL: Profil = {
  jurusan: "S-1 TEKNIK INFORMATIKA",
  usia: null,
  provinsi: ["Jawa Timur"],
  kataKunciLokasi: "",
  bobot: { kebutuhan: 35, saingan: 35, penempatan: 30 },
  akreditasi: AKREDITASI_AWAL,
  ipk: null,
  sudahDiisi: false,
}
