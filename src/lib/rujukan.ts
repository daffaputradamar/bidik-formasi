import type { Tautan } from "./ai/peristiwa"

/**
 * Sumber resmi yang boleh dirujuk pembahasan. Model hanya memilih id dan menyebut bagiannya;
 * alamatnya dari sini, sudah diperiksa terbuka, jadi tautan di pembahasan tidak mungkin karangan.
 */
export const SUMBER = {
  "uud-1945": { judul: "UUD NRI Tahun 1945 (satu naskah, Setjen MPR)", url: "https://jdih.bkn.go.id/common/dokumen/UUD%20NEGARA%20RI%201945.pdf" },
  "uu-12-2006": { judul: "UU No. 12 Tahun 2006 tentang Kewarganegaraan RI", url: "https://peraturan.bpk.go.id/Details/40176/uu-no-12-tahun-2006" },
  "uu-24-2009": { judul: "UU No. 24 Tahun 2009 tentang Bendera, Bahasa, dan Lambang Negara, serta Lagu Kebangsaan", url: "https://peraturan.bpk.go.id/Details/38661/uu-no-24-tahun-2009" },
  "uu-25-2009": { judul: "UU No. 25 Tahun 2009 tentang Pelayanan Publik", url: "https://peraturan.bpk.go.id/Details/38748/uu-no-25-tahun-2009" },
  "uu-23-2019": { judul: "UU No. 23 Tahun 2019 tentang Pengelolaan Sumber Daya Nasional untuk Pertahanan Negara", url: "https://peraturan.bpk.go.id/Details/123685/uu-no-23-tahun-2019" },
  "uu-20-2023": { judul: "UU No. 20 Tahun 2023 tentang Aparatur Sipil Negara", url: "https://peraturan.bpk.go.id/Details/269470/uu-no-20-tahun-2023" },
  "se-menpanrb-20-2021": { judul: "SE MenPANRB No. 20 Tahun 2021 tentang Core Values ASN BerAKHLAK", url: "https://jdih.kemenkoinfra.go.id/id/se-menpanrb-no-20-tahun-2021" },
  "eyd-v": { judul: "Ejaan Bahasa Indonesia yang Disempurnakan (EYD) Edisi V", url: "https://ejaan.kemendikdasmen.go.id/" },
  kbbi: { judul: "KBBI VI Daring", url: "https://kbbi.kemendikdasmen.go.id/" },
} as const

export type IdSumber = keyof typeof SUMBER
export const ID_SUMBER = Object.keys(SUMBER) as [IdSumber, ...IdSumber[]]

export interface Rujukan {
  sumber: IdSumber
  /** Bagian yang dirujuk, misalnya "Pasal 24C ayat (1)"; untuk KBBI, kata yang dicari. */
  bagian: string
}

/** Judul dan alamat satu rujukan. KBBI langsung membuka entri katanya. */
export function tautanRujukan({ sumber, bagian }: Rujukan): Tautan {
  const s = SUMBER[sumber]
  if (sumber === "kbbi") return { judul: `${s.judul}, entri "${bagian}"`, url: `${s.url}entri/${encodeURIComponent(bagian.toLowerCase())}` }
  return { judul: bagian ? `${s.judul}, ${bagian}` : s.judul, url: s.url }
}

/** Rujukan dari model: id yang dikenal saja, bagian dirapikan, tanpa kembar, paling banyak tiga. */
export function rapiRujukan(daftar: { sumber: string; bagian: string }[]): Rujukan[] {
  const hasil = new Map<string, Rujukan>()
  for (const r of daftar) {
    if (!(r.sumber in SUMBER)) continue
    const bagian = r.bagian.trim().replace(/\s+/g, " ")
    if (r.sumber === "kbbi" && !bagian) continue
    const kunci = `${r.sumber}|${bagian.toLowerCase()}`
    if (!hasil.has(kunci)) hasil.set(kunci, { sumber: r.sumber as IdSumber, bagian })
  }
  return [...hasil.values()].slice(0, 3)
}
