/**
 * Akreditasi kampus dan program studi. Portal SSCASN tidak menulis nilai minimal per
 * formasi; yang bisa dibaca dari dokumen persyaratan hanya tiga keadaan berikut.
 */
export const SYARAT_AKREDITASI = ["unggul", "bukti", "tidak"] as const
/**
 * - unggul: kampus dan prodi wajib A/Unggul dan lulus cum laude (jalur lulusan terbaik).
 * - bukti: wajib melampirkan bukti akreditasi saat lulus; nilai minimalnya ada di pengumuman instansi.
 * - tidak: tidak ada dokumen akreditasi yang diminta (umumnya PPPK Guru).
 */
export type SyaratAkreditasi = (typeof SYARAT_AKREDITASI)[number]

export const PERINGKAT = ["unggul", "baik-sekali", "baik"] as const
export type Peringkat = (typeof PERINGKAT)[number]

export const LABEL_PERINGKAT: Record<Peringkat, string> = {
  unggul: "A / Unggul",
  "baik-sekali": "B / Baik Sekali",
  baik: "C / Baik",
}

/** Akreditasi pelamar pada tanggal kelulusannya; null = belum diisi. */
export interface AkreditasiSaya {
  pt: Peringkat | null
  prodi: Peringkat | null
  cumlaude: boolean
}

export const AKREDITASI_AWAL: AkreditasiSaya = { pt: null, prodi: null, cumlaude: false }

export function syaratAkreditasi(namaSyarat: string[]): SyaratAkreditasi {
  let hasil: SyaratAkreditasi = "tidak"
  for (const nama of namaSyarat) {
    const t = nama.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
    if (!/akreditasi/i.test(t)) continue
    if (/akreditasi[^.;]{0,80}\bA\s*\/\s*Unggul/i.test(t)) return "unggul"
    hasil = "bukti"
  }
  return hasil
}

/**
 * true/false hanya bila bisa dipastikan dari data; null bila portal tidak menyebut
 * nilai minimal atau pelamar belum mengisi akreditasinya.
 */
export function memenuhiAkreditasi(syarat: SyaratAkreditasi, saya: AkreditasiSaya): boolean | null {
  if (syarat !== "unggul") return null
  const { pt, prodi, cumlaude } = saya
  if ((pt && pt !== "unggul") || (prodi && prodi !== "unggul")) return false
  if (pt && prodi) return cumlaude
  return null
}

export function ringkasAkreditasi(saya: AkreditasiSaya): string | null {
  const { pt, prodi } = saya
  if (!pt && !prodi) return null
  const label = (p: Peringkat | null) => (p ? LABEL_PERINGKAT[p].split(" / ")[0] : "?")
  return `kampus ${label(pt)}, prodi ${label(prodi)}${saya.cumlaude ? ", cum laude" : ""}`
}
