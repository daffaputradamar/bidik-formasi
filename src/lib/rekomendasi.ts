import type { rekomendasi } from "@/db/schema"

export interface Pilihan {
  /** id formasi */
  id: string
  alasan: string
  perhatian: string
}

/** Satu kali AI menyusun rekomendasi, seperti dikirim API ke klien. */
export interface Generasi {
  id: string
  dibuat: string
  ringkasan: string
  rekomendasi: Pilihan[]
  dinilai: number
  saringan: string
}

export function keGenerasi(r: typeof rekomendasi.$inferSelect): Generasi {
  return {
    id: r.id,
    dibuat: r.dibuat.toISOString(),
    ringkasan: r.ringkasan,
    // Hanya route rekomendasi yang menulis kolom ini, selalu dengan bentuk Pilihan[].
    rekomendasi: r.hasil as Pilihan[],
    dinilai: r.dinilai,
    saringan: r.saringan,
  }
}
