const BUKA = "<saran>"
const TUTUP = "</saran>"

/**
 * Memisahkan blok `<saran>…</saran>` di akhir jawaban dari teks yang dialirkan ke pengguna.
 * `tulis` mengembalikan bagian yang aman ditampilkan; ekor yang mungkin awal penanda ditahan dulu.
 */
export function pemisahSaran() {
  let ditahan = ""
  let blok: string | null = null

  return {
    tulis(d: string): string {
      if (blok !== null) {
        blok += d
        return ""
      }
      ditahan += d
      const i = ditahan.indexOf(BUKA)
      if (i >= 0) {
        const keluar = ditahan.slice(0, i)
        blok = ditahan.slice(i + BUKA.length)
        ditahan = ""
        return keluar
      }
      let simpan = 0
      for (let n = Math.min(BUKA.length - 1, ditahan.length); n > 0; n--) {
        if (BUKA.startsWith(ditahan.slice(-n))) {
          simpan = n
          break
        }
      }
      const keluar = ditahan.slice(0, ditahan.length - simpan)
      ditahan = ditahan.slice(ditahan.length - simpan)
      return keluar
    },
    /** Sisa teks yang masih ditahan, dan pertanyaan lanjutan dari blok saran. */
    akhir(): { sisa: string; saran: string[] } {
      const saran = (blok ?? "")
        .split(TUTUP)[0]
        .split("\n")
        .map((x) => x.replace(/^\s*[-*\d.)]+\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 4)
      const sisa = ditahan
      ditahan = ""
      return { sisa, saran }
    },
  }
}
