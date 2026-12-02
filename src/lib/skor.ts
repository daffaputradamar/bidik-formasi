import { teksPelamar, type PersainganInstansi } from "./pelamar"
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
 *  - saingan   : makin sedikit jurusan yang boleh melamar makin baik, digabung (rata-rata
 *                geometrik) dengan pendaftar per kursi di instansinya bila BKN sudah merilisnya.
 *                BKN tidak merilis pelamar per formasi, jadi keduanya tetap perkiraan.
 *  - penempatan: 1 bila lokasi cocok dengan preferensi, 0 bila tidak
 * Bila preferensi lokasi kosong, bobot penempatan diabaikan.
 */
export function hitungSkor(
  jumlah: number,
  jumlahJurusan: number,
  semuaJurusan: boolean,
  cocokLokasi: boolean | null,
  bobot: Bobot,
  /** Pendaftar per kursi instansi dibanding rata-rata (1 = rata-rata); null bila tidak ada data. */
  relatifPelamar: number | null = null,
): RincianSkor {
  const kebutuhan = Math.min(1, Math.log2(1 + jumlah) / Math.log2(101))
  const n = semuaJurusan ? 60 : Math.max(1, jumlahJurusan)
  const sainganJurusan = 1 / (1 + (n - 1) / 6)
  const saingan = relatifPelamar == null ? sainganJurusan : Math.sqrt(sainganJurusan / (1 + relatifPelamar))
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

interface Saingan {
  nJurusan: number
  semuaJurusan: boolean
  pelamar: PersainganInstansi | null
  skor: { saingan: number }
}

/** Saingan sebuah formasi: dari jurusan yang boleh melamar, plus pendaftar per kursi instansinya bila ada. */
export function labelSaingan(f: Saingan): { teks: string; rinci: string; nada: Nada } {
  const n = f.nJurusan
  const jurusan = f.semuaJurusan
    ? { teks: "Saingan sangat banyak", rinci: "semua jurusan boleh melamar", nada: "hard" as Nada }
    : n === 0
      ? { teks: "Saingan belum diketahui", rinci: "jurusan tidak dicantumkan", nada: "hard" as Nada }
      : n <= 3
        ? { teks: "Saingan sedikit", rinci: `hanya ${n} jurusan boleh melamar`, nada: "good" as Nada }
        : n <= 10
          ? { teks: "Saingan sedang", rinci: `${n} jurusan boleh melamar`, nada: "fair" as Nada }
          : { teks: "Saingan banyak", rinci: `${n} jurusan boleh melamar`, nada: "hard" as Nada }
  if (!f.pelamar) return jurusan
  const v = f.skor.saingan
  const nada: Nada = v >= 60 ? "good" : v >= 35 ? "fair" : "hard"
  const teks = { good: "Saingan sedikit", fair: "Saingan sedang", hard: "Saingan banyak" }[nada]
  return { teks, rinci: `${jurusan.rinci}, ${teksPelamar(f.pelamar)}`, nada }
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
