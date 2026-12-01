import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function rupiah(n: number | null | undefined): string {
  if (n == null) return "-"
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
  return `Rp${n.toLocaleString("id-ID")}`
}

export const rapiIpk = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2 })

export function rentangGaji(min: number | null, max: number | null): string {
  if (min == null && max == null) return "Tidak dicantumkan"
  if (min != null && max != null && min !== max) return `${rupiah(min)} – ${rupiah(max)}`
  return rupiah(min ?? max)
}

const KECIL = new Set(["dan", "di", "ke", "dari", "yang", "atau", "untuk", "pada", "serta", "dengan"])
const SINGKATAN = new Set([
  "RI", "TI", "TIK", "IT", "SDM", "SPBE", "KPPG", "PSTI", "DKI", "DI", "NTT", "NTB", "BPK", "BPKP", "BGN",
  "BSSN", "CPNS", "PPPK", "SLTA", "SMA", "SMK", "UPT", "TU", "DAS", "KSDA", "POLRI",
])

/** "PENATA KELOLA SISTEM DAN TEKNOLOGI INFORMASI" → "Penata Kelola Sistem dan Teknologi Informasi". */
export function rapi(s: string): string {
  return s
    .split(" ")
    .map((w, i) => {
      const inti = w.replace(/[^A-Za-z0-9-]/g, "")
      // Hanya kata yang ditulis kapital semua yang dirapikan; "(Wali Asrama)" dibiarkan apa adanya.
      if (!inti || w !== w.toUpperCase()) return w
      if (SINGKATAN.has(inti) || /\d/.test(inti) || /^[IVX]+$/.test(inti) || /^[SD]-[IV0-9]+$/.test(inti) || w.startsWith("(")) return w
      const k = w.toLowerCase()
      if (i > 0 && KECIL.has(inti.toLowerCase())) return k
      return k.replace(/[a-z]/, (c) => c.toUpperCase())
    })
    .join(" ")
}
