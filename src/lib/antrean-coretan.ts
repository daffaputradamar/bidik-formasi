import type { Papan } from "./coretan"

export type StatusSimpan = "tersimpan" | "menyimpan" | "gagal"

type Kirim = (kunci: string, papan: Papan, keepalive: boolean) => Promise<void>

interface Antre {
  /** Papan terbaru yang belum terkirim. */
  tunggu: Papan | null
  terbang: boolean
  gagal: number
  timer?: ReturnType<typeof setTimeout>
}

/**
 * Antrean simpan coretan, satu jalur per soal. Perubahan dikirim `jeda` ms setelah goresan
 * terakhir, paling banyak satu permintaan berjalan per soal, dan bila papan berubah selama
 * permintaan berjalan, papan terbaru dikirim begitu permintaan itu kembali. Kiriman yang gagal
 * diulang dengan jeda yang makin panjang; coretan di layar tidak pernah dibuang.
 */
export class AntreanCoretan {
  private antre = new Map<string, Antre>()

  constructor(
    private kirim: Kirim,
    private onStatus: (kunci: string, s: StatusSimpan) => void,
    private jeda = 800,
  ) {}

  ubah(kunci: string, papan: Papan) {
    const a = this.jalur(kunci)
    a.tunggu = papan
    this.onStatus(kunci, "menyimpan")
    clearTimeout(a.timer)
    a.timer = setTimeout(() => this.kirimSekarang(kunci), this.jeda)
  }

  /** Mengirim sekarang yang masih menunggu jeda, misalnya saat pindah soal. */
  segera(kunci?: string) {
    for (const k of kunci ? [kunci] : [...this.antre.keys()]) this.kirimSekarang(k)
  }

  /** Halaman ditutup: kirim semua yang belum terkirim dengan keepalive, tanpa menunggu balasan. */
  lepas() {
    for (const [k, a] of this.antre) {
      clearTimeout(a.timer)
      if (!a.tunggu) continue
      void this.kirim(k, a.tunggu, true).catch(() => {})
      a.tunggu = null
    }
  }

  get sibuk() {
    return [...this.antre.values()].some((a) => a.terbang || a.tunggu)
  }

  private jalur(kunci: string) {
    let a = this.antre.get(kunci)
    if (!a) this.antre.set(kunci, (a = { tunggu: null, terbang: false, gagal: 0 }))
    return a
  }

  private kirimSekarang(kunci: string) {
    const a = this.jalur(kunci)
    clearTimeout(a.timer)
    a.timer = undefined
    if (a.terbang || !a.tunggu) return
    const papan = a.tunggu
    a.tunggu = null
    a.terbang = true
    this.kirim(kunci, papan, false).then(
      () => {
        a.terbang = false
        a.gagal = 0
        if (a.tunggu) this.kirimSekarang(kunci)
        else this.onStatus(kunci, "tersimpan")
      },
      () => {
        a.terbang = false
        a.tunggu ??= papan
        a.gagal++
        this.onStatus(kunci, "gagal")
        a.timer = setTimeout(() => this.kirimSekarang(kunci), Math.min(30_000, 2000 * 2 ** (a.gagal - 1)))
      },
    )
  }
}
