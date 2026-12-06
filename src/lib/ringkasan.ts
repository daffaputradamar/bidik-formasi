import { z } from "zod"
import { nilaiTotal, ratakan, type Cakupan, type HasilSubtes, type Percobaan, type Subtes, type Tryout } from "./latihan"

/** Ringkasan AI satu percobaan yang sudah selesai: yang sudah bagus, yang perlu ditingkatkan, langkah berikutnya. */
export interface Poin {
  judul: string
  isi: string
}

export interface Ringkasan {
  kuat: Poin[]
  perbaiki: Poin[]
  langkah: string[]
}

export interface TopikBahan {
  subtes: Subtes
  topik: string
  soal: number
  kosong: number
  petunjuk: number
  /** TWK dan TIU: jawaban benar. */
  benar?: number
  /** TKP: rata-rata poin per soal (kosong 0), 1 sampai 5. */
  rataPoin?: number
}

export interface SalahBahan {
  subtes: Subtes
  topik: string
  tanya: string
  dipilih: string
  terbaik: string
  /** TKP: poin pilihan yang dipilih. */
  poin?: number
  petunjuk: boolean
}

export interface BahanRingkasan {
  cakupan: Cakupan
  ke: number
  total: number
  /** Nilai total percobaan sebelumnya, bila ada. */
  sebelumnya: number | null
  subtes: Pick<HasilSubtes, "subtes" | "nilai" | "maks" | "ambang" | "lulus" | "dijawab" | "soal">[]
  topik: TopikBahan[]
  kosong: number
  salah: SalahBahan[]
}

const MAKS_SALAH = 12
const MAKS_TANYA = 160

const pendek = (s: string, n = MAKS_TANYA) => {
  const t = s.replace(/\s+/g, " ").trim()
  return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`
}

/**
 * Bahan ringkas untuk model: nilai per subtes, hasil per aspek, dan beberapa soal yang salah dari
 * aspek yang berbeda-beda, supaya ringkasan menyebut pola yang nyata tanpa mengirim 110 soal utuh.
 * TKP dianggap kurang tepat bila pilihan yang dipilih bernilai 3 atau kurang.
 */
export function bahanRingkasan(tryout: Pick<Tryout, "cakupan" | "bagian" | "percobaan">, percobaan: Percobaan): BahanRingkasan {
  const { soal, jawaban, petunjuk } = ratakan(tryout.bagian, percobaan.jawaban, percobaan.petunjuk)
  const topik = new Map<string, TopikBahan & { poin: number }>()
  const salahPerTopik = new Map<string, SalahBahan[]>()

  soal.forEach((s, i) => {
    const t = topik.get(s.topik) ?? { subtes: s.subtes, topik: s.topik, soal: 0, kosong: 0, petunjuk: 0, poin: 0, ...(s.subtes === "TKP" ? {} : { benar: 0 }) }
    topik.set(s.topik, t)
    t.soal++
    if (petunjuk[i]) t.petunjuk++
    const j = jawaban[i]
    if (j == null) {
      t.kosong++
      return
    }
    const dipilih = s.pilihan[j]
    const terbaik = s.pilihan.reduce((a, b) => (b.nilai > a.nilai ? b : a))
    t.poin += dipilih.nilai
    const tepat = s.subtes === "TKP" ? dipilih.nilai > 3 : dipilih.nilai === terbaik.nilai
    if (tepat && t.benar != null) t.benar++
    if (!tepat) {
      const daftar = salahPerTopik.get(s.topik) ?? []
      salahPerTopik.set(s.topik, daftar)
      daftar.push({
        subtes: s.subtes,
        topik: s.topik,
        tanya: pendek(s.tanya),
        dipilih: pendek(dipilih.teks, 120),
        terbaik: pendek(terbaik.teks, 120),
        ...(s.subtes === "TKP" && { poin: dipilih.nilai }),
        petunjuk: petunjuk[i],
      })
    }
  })

  // Bergiliran antaraspek, supaya dua belas contoh tidak habis di satu aspek.
  const salah: SalahBahan[] = []
  const antre = [...salahPerTopik.values()]
  for (let putaran = 0; salah.length < MAKS_SALAH && antre.some((d) => d.length > putaran); putaran++) {
    for (const d of antre) if (d[putaran] && salah.length < MAKS_SALAH) salah.push(d[putaran])
  }

  const skor = percobaan.skor ?? []
  const sebelum = tryout.percobaan.filter((x) => x.ke < percobaan.ke && x.skor).at(-1)
  return {
    cakupan: tryout.cakupan,
    ke: percobaan.ke,
    total: nilaiTotal(skor),
    sebelumnya: sebelum?.skor ? nilaiTotal(sebelum.skor) : null,
    subtes: skor.map(({ subtes, nilai, maks, ambang, lulus, dijawab, soal }) => ({ subtes, nilai, maks, ambang, lulus, dijawab, soal })),
    topik: [...topik.values()].map(({ poin, ...t }) =>
      t.subtes === "TKP" ? { ...t, rataPoin: Math.round((poin / t.soal) * 10) / 10 } : t,
    ),
    kosong: jawaban.filter((j) => j == null).length,
    salah,
  }
}

const SkemaPoin = z.object({
  judul: z.string().describe("3-6 kata, menyebut aspek atau kebiasaan yang dimaksud"),
  isi: z.string().describe("1-2 kalimat yang menyebut angka, aspek, atau pola dari bahan"),
})

export const SkemaRingkasan = z.object({
  kuat: z.array(SkemaPoin).describe("1-3 hal yang sudah bagus"),
  perbaiki: z.array(SkemaPoin).describe("1-4 hal yang perlu ditingkatkan, paling berpengaruh ke nilai dulu"),
  langkah: z.array(z.string()).describe("2-4 langkah latihan berikutnya yang konkret, masing-masing satu kalimat"),
})

/** Membuang poin kosong dan memotong jumlahnya; null bila tidak ada isi yang bisa ditampilkan. */
export function rapiRingkasan(keluaran: z.infer<typeof SkemaRingkasan>): Ringkasan | null {
  const poin = (d: Poin[], n: number) =>
    d.map((p) => ({ judul: p.judul.trim(), isi: p.isi.trim() })).filter((p) => p.judul && p.isi).slice(0, n)
  const r = {
    kuat: poin(keluaran.kuat, 3),
    perbaiki: poin(keluaran.perbaiki, 4),
    langkah: keluaran.langkah.map((l) => l.trim()).filter(Boolean).slice(0, 4),
  }
  return r.kuat.length + r.perbaiki.length === 0 ? null : r
}
