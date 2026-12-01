import { z } from "zod"
import { memenuhiAkreditasi, type AkreditasiSaya, type Peringkat, type SyaratAkreditasi } from "./akreditasi"

/** Akreditasi minimal; "terakreditasi" = asal terakreditasi, peringkat apa pun. */
export const MINIMAL_AKREDITASI = ["unggul", "baik-sekali", "baik", "terakreditasi"] as const

/** Nilai `jenis_formasi` persis seperti di portal. */
export const JENIS_FORMASI = ["UMUM", "PENYANDANG DISABILITAS", "PUTRA/PUTRI PAPUA", "LULUSAN TERBAIK"] as const

export const Ketentuan = z.object({
  jenis: z.array(z.enum(JENIS_FORMASI)).min(1),
  /** Jenjang yang dikenai, mis. ["D-III"]; kosong = semua jenjang. Pakai penulisan portal bila bisa. */
  jenjang: z.array(z.string()).default([]),
  /** Jabatan yang dikenai bila ketentuan hanya untuk jabatan tertentu; null = semua jabatan. */
  jabatan: z.string().nullable().default(null),
  akreditasiPt: z.enum(MINIMAL_AKREDITASI).nullable(),
  akreditasiProdi: z.enum(MINIMAL_AKREDITASI).nullable(),
  /** Skala 4,00; null bila tidak disebut. */
  ipkMin: z.number().min(0).max(4).nullable(),
  /** Kalimat atau baris tabel asli dari pengumuman yang mendukung ketentuan ini. */
  kutipan: z.string().min(10),
})

export const AturanInstansi = z.object({
  /** Persis seperti kolom `instansi` di portal. */
  instansi: z.string(),
  /** Persis seperti kolom `event` di portal. */
  event: z.string(),
  status: z.enum(["ditemukan", "tidak-ditemukan"]),
  sumber: z
    .object({
      url: z.url(),
      judul: z.string(),
      nomor: z.string().nullable(),
      tanggal: z.string().nullable(),
    })
    .nullable(),
  ketentuan: z.array(Ketentuan),
  /** Hal penting lain yang tidak ada di portal (ikatan dinas, tinggi badan, …), maksimal 6, kalimat pendek. */
  lainnya: z.array(z.string()).max(6).default([]),
  catatan: z.string().nullable().default(null),
})

export type Ketentuan = z.infer<typeof Ketentuan>
export type AturanInstansi = z.infer<typeof AturanInstansi>
export type MinimalAkreditasi = (typeof MINIMAL_AKREDITASI)[number]

export const LABEL_MINIMAL: Record<MinimalAkreditasi, string> = {
  unggul: "A / Unggul",
  "baik-sekali": "B / Baik Sekali",
  baik: "C / Baik",
  terakreditasi: "terakreditasi",
}

const JENJANG: [string, RegExp][] = [
  ["SLTA", /SLTA|SMA|SMK/i],
  ["D3", /D-?III\b|Diploma III|\bD3\b/i],
  ["D4", /D-?IV\b|Diploma IV|\bD4\b|Sarjana Terapan/i],
  ["S1", /S-?1\b|Sarjana(?! Muda| Terapan)/i],
  ["S2", /S-?2\b|Magister/i],
  ["S3", /S-?3\b|Doktor\b/i],
  ["PROFESI", /Profesi|Spesialis|Ners|Apoteker/i],
]

/** "Diploma III/Sarjana Muda" dan "D-III" sama-sama jadi "D3", supaya tulisan portal dan pengumuman bisa dicocokkan. */
export function kodeJenjang(s: string): string[] {
  return JENJANG.filter(([, re]) => re.test(s)).map(([k]) => k)
}

/** Ketentuan pengumuman yang berlaku untuk satu formasi, dari yang paling khusus. */
export function ketentuanUntuk(
  aturan: AturanInstansi | undefined,
  f: { jenis: string; jenjang: string[]; jabatan: string },
): Ketentuan[] {
  if (!aturan) return []
  const jenjangF = new Set(f.jenjang.flatMap(kodeJenjang))
  const jabatanF = f.jabatan.toLowerCase()
  return aturan.ketentuan
    .filter(
      (k) =>
        (k.jenis as string[]).includes(f.jenis) &&
        (k.jenjang.length === 0 || k.jenjang.flatMap(kodeJenjang).some((j) => jenjangF.has(j))) &&
        (k.jabatan == null || jabatanF.includes(k.jabatan.toLowerCase())),
    )
    .sort((a, b) => Number(b.jabatan != null) - Number(a.jabatan != null) || b.jenjang.length - a.jenjang.length)
}

const URUTAN: Record<Peringkat, number> = { baik: 1, "baik-sekali": 2, unggul: 3 }

function cukup(min: MinimalAkreditasi | null, saya: Peringkat | null): boolean | null {
  if (!min || !saya) return null
  return min === "terakreditasi" || URUTAN[saya] >= URUTAN[min]
}

function gagalDuluLaluLolos(a: boolean | null, b: boolean | null): boolean | null {
  if (a === false || b === false) return false
  return a || b ? true : null
}

function memenuhiSetiapMinimal(k: Ketentuan | undefined, saya: AkreditasiSaya): boolean | null {
  const dinilai = (
    [
      [k?.akreditasiPt, saya.pt],
      [k?.akreditasiProdi, saya.prodi],
    ] as const
  ).flatMap(([min, punya]) => (min ? [cukup(min, punya)] : []))
  if (dinilai.includes(false)) return false
  return dinilai.length > 0 && dinilai.every((x) => x === true) ? true : null
}

/**
 * Menilai akreditasi dan IPK pelamar terhadap satu formasi: dari syarat portal (A/Unggul + cum
 * laude untuk lulusan terbaik) dan dari ketentuan pengumuman instansi bila sudah terkumpul.
 */
export function nilaiSyarat(
  ak: SyaratAkreditasi,
  k: Ketentuan | undefined,
  saya: AkreditasiSaya,
  ipk: number | null,
): { akreditasi: boolean | null; ipk: boolean | null } {
  return {
    akreditasi: gagalDuluLaluLolos(memenuhiAkreditasi(ak, saya), memenuhiSetiapMinimal(k, saya)),
    ipk: k?.ipkMin != null && ipk != null ? ipk >= k.ipkMin : null,
  }
}

const frasa = (m: MinimalAkreditasi) => (m === "terakreditasi" ? "asal terakreditasi" : `min. ${LABEL_MINIMAL[m]}`)

/** Sambungan kata "Akreditasi …": "min. B / Baik Sekali", "asal terakreditasi", atau per kampus dan prodi. */
export function teksMinimal(k: Ketentuan): string | null {
  const { akreditasiPt: pt, akreditasiProdi: prodi } = k
  if (!pt && !prodi) return null
  if (pt === prodi) return frasa(pt!)
  return [pt && `kampus ${frasa(pt)}`, prodi && `prodi ${frasa(prodi)}`].filter(Boolean).join(", ")
}
