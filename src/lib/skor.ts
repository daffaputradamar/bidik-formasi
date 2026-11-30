import type { Bobot } from "./types"

export interface RincianSkor {
  total: number
  kebutuhan: number
  saingan: number
  penempatan: number | null
}

export type Nada = "good" | "fair" | "hard"

/**
 * Skor peluang 0–100 dari tiga pertimbangan:
 *  - kebutuhan : makin banyak kursi makin baik (skala log, jenuh di ~100 kursi)
 *  - saingan   : makin sedikit jurusan yang boleh melamar makin baik
 *                (proksi — BKN belum merilis jumlah pelamar per formasi)
 *  - penempatan: 1 bila lokasi cocok dengan preferensi, 0 bila tidak
 * Bila preferensi lokasi kosong, bobot penempatan diabaikan.
 */
export function hitungSkor(
  jumlah: number,
  jumlahJurusan: number,
  semuaJurusan: boolean,
  cocokLokasi: boolean | null,
  bobot: Bobot,
): RincianSkor {
  const kebutuhan = Math.min(1, Math.log2(1 + jumlah) / Math.log2(101))
  const n = semuaJurusan ? 60 : Math.max(1, jumlahJurusan)
  const saingan = 1 / (1 + (n - 1) / 6)
  const penempatan = cocokLokasi == null ? null : cocokLokasi ? 1 : 0

  const wP = penempatan == null ? 0 : bobot.penempatan
  const wTotal = bobot.kebutuhan + bobot.saingan + wP || 1
  const total =
    (kebutuhan * bobot.kebutuhan + saingan * bobot.saingan + (penempatan ?? 0) * wP) / wTotal

  return {
    total: Math.round(total * 100),
    kebutuhan: Math.round(kebutuhan * 100),
    saingan: Math.round(saingan * 100),
    penempatan: penempatan == null ? null : penempatan * 100,
  }
}

/** Skor diterjemahkan ke bahasa sehari-hari. */
export function labelPeluang(total: number): { teks: string; nada: Nada } {
  if (total >= 60) return { teks: "Peluang bagus", nada: "good" }
  if (total >= 40) return { teks: "Peluang lumayan", nada: "fair" }
  return { teks: "Peluang berat", nada: "hard" }
}

export function labelSaingan(n: number, semua: boolean): { teks: string; rinci: string; nada: Nada } {
  if (semua) return { teks: "Saingan sangat banyak", rinci: "semua jurusan boleh melamar", nada: "hard" }
  if (n === 0) return { teks: "Saingan belum diketahui", rinci: "jurusan tidak dicantumkan", nada: "hard" }
  if (n <= 3) return { teks: "Saingan sedikit", rinci: `hanya ${n} jurusan boleh melamar`, nada: "good" }
  if (n <= 10) return { teks: "Saingan sedang", rinci: `${n} jurusan boleh melamar`, nada: "fair" }
  return { teks: "Saingan banyak", rinci: `${n} jurusan boleh melamar`, nada: "hard" }
}

export const WARNA_NADA: Record<Nada, { pil: string; teks: string; isi: string }> = {
  good: { pil: "bg-good-soft text-good", teks: "text-good", isi: "bg-good" },
  fair: { pil: "bg-fair-soft text-fair", teks: "text-fair", isi: "bg-fair" },
  hard: { pil: "bg-hard-soft text-hard", teks: "text-hard", isi: "bg-hard" },
}

/** Pilihan "apa yang paling penting" → bobot. */
export const PRIORITAS: { id: string; judul: string; ket: string; bobot: Bobot }[] = [
  { id: "seimbang", judul: "Seimbang", ket: "Semua dipertimbangkan sama rata", bobot: { kebutuhan: 35, saingan: 35, penempatan: 30 } },
  { id: "kursi", judul: "Banyak kursi", ket: "Utamakan formasi yang butuh banyak orang", bobot: { kebutuhan: 60, saingan: 20, penempatan: 20 } },
  { id: "saingan", judul: "Saingan sedikit", ket: "Utamakan yang jurusannya terbatas", bobot: { kebutuhan: 20, saingan: 60, penempatan: 20 } },
  { id: "lokasi", judul: "Dekat rumah", ket: "Utamakan lokasi penempatan pilihan", bobot: { kebutuhan: 20, saingan: 20, penempatan: 60 } },
]

export function prioritasAktif(b: Bobot) {
  return PRIORITAS.find(
    (p) => p.bobot.kebutuhan === b.kebutuhan && p.bobot.saingan === b.saingan && p.bobot.penempatan === b.penempatan,
  )
}
