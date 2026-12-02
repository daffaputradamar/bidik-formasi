/**
 * Jumlah pelamar CPNS 2026 per instansi, dari unggahan BKN di Instagram @bkngoidofficial
 * ("Jumlah Pelamar dan Submit Per Instansi"). Portal SSCASN tidak menyediakan jumlah pelamar per
 * formasi, jadi persaingan diukur per instansi.
 *
 * Pendaftaran masih dibuka sampai 21 Desember 2026, jadi angka ini cuplikan: perbarui dari
 * unggahan BKN berikutnya. Nama instansi harus persis seperti di data formasi SSCASN.
 */
export const PELAMAR = {
  event: "Seleksi CASN Nasional 2026",
  per: "1 Desember 2026 pukul 09.49 WIB",
  sumber: { nama: "BKN (@bkngoidofficial)", url: "https://www.instagram.com/bkngoidofficial/" },
  /** pelamar: sudah mendaftar dan memilih formasi; submit: sudah mengirim lamaran akhir. */
  perInstansi: {
    "Kementerian Kehutanan": { pelamar: 54657, submit: 13281 },
    "Kementerian Hukum": { pelamar: 46526, submit: 14292 },
    "Kementerian Hak Asasi Manusia": { pelamar: 32669, submit: 9430 },
    "Badan Pemeriksa Keuangan": { pelamar: 21658, submit: 4308 },
    "Kementerian Koperasi": { pelamar: 21476, submit: 6152 },
    "Badan Pengawasan Keuangan dan Pembangunan": { pelamar: 20251, submit: 5623 },
    "Mahkamah Agung RI": { pelamar: 19783, submit: 914 },
    "Badan Siber dan Sandi Negara": { pelamar: 14923, submit: 1686 },
    "Kementerian Imigrasi dan Pemasyarakatan": { pelamar: 11804, submit: 1231 },
    "Badan Gizi Nasional": { pelamar: 10779, submit: 1515 },
    "Kementerian Kelautan dan Perikanan": { pelamar: 9284, submit: 2426 },
    "Kementerian Pertanian": { pelamar: 9045, submit: 1704 },
    "Kepolisian Negara": { pelamar: 6027, submit: 495 },
    "Badan Pusat Statistik": { pelamar: 4991, submit: 695 },
    "Kementerian Keuangan": { pelamar: 4538, submit: 944 },
    "Kementerian Kesehatan": { pelamar: 2295, submit: 194 },
    "Kementerian Agama": { pelamar: 2101, submit: 291 },
    "Kejaksaan Republik Indonesia": { pelamar: 1761, submit: 61 },
    "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": {
      pelamar: 1579,
      submit: 139,
    },
    "Kementerian Pendidikan Dasar dan Menengah": { pelamar: 475, submit: 4 },
    "Badan Intelijen Negara": { pelamar: 329, submit: 4 },
    "Kementerian Luar Negeri": { pelamar: 110, submit: 0 },
  } as Record<string, { pelamar: number; submit: number }>,
}

export const TOTAL_PELAMAR = Object.values(PELAMAR.perInstansi).reduce(
  (t, x) => ({ pelamar: t.pelamar + x.pelamar, submit: t.submit + x.submit }),
  { pelamar: 0, submit: 0 },
)

/** Persaingan di tingkat instansi untuk satu formasi. */
export interface PersainganInstansi {
  pelamar: number
  submit: number
  /** Jumlah kursi seluruh formasi instansi ini di seleksi yang sama. */
  kursi: number
  /** Pelamar per kursi di instansi ini. */
  perKursi: number
  /** perKursi dibanding rata-rata semua instansi: 1 = rata-rata, 2 = dua kali lebih ramai. */
  relatif: number
}

/**
 * Menghitung persaingan per instansi dari jumlah pelamar BKN dan kursi di data formasi.
 * Kursi dijumlah dari data, jadi angkanya ikut berubah bila formasi bertambah.
 */
export function petaPersaingan(rows: { instansi: string; event: string; jumlah: number }[]) {
  const kursi = new Map<string, number>()
  for (const r of rows) {
    if (r.event === PELAMAR.event && PELAMAR.perInstansi[r.instansi]) {
      kursi.set(r.instansi, (kursi.get(r.instansi) ?? 0) + r.jumlah)
    }
  }
  const totalKursi = [...kursi.values()].reduce((a, b) => a + b, 0)
  const totalPelamar = [...kursi.keys()].reduce((a, i) => a + PELAMAR.perInstansi[i].pelamar, 0)
  const rataRata = totalKursi ? totalPelamar / totalKursi : 0
  const peta = new Map<string, PersainganInstansi>()
  for (const [instansi, k] of kursi) {
    if (k === 0) continue
    const { pelamar, submit } = PELAMAR.perInstansi[instansi]
    const perKursi = pelamar / k
    peta.set(instansi, { pelamar, submit, kursi: k, perKursi, relatif: rataRata ? perKursi / rataRata : 1 })
  }
  return {
    untuk: (f: { instansi: string; event: string }) => (f.event === PELAMAR.event ? (peta.get(f.instansi) ?? null) : null),
    rataRata,
  }
}

/** Angka siap tampil: "4.991" orang, "0,7" per kursi, "695" sudah submit. */
export function rapiPelamar(p: PersainganInstansi) {
  return {
    orang: p.pelamar.toLocaleString("id-ID"),
    perKursi: p.perKursi.toLocaleString("id-ID", { maximumFractionDigits: p.perKursi < 10 ? 1 : 0 }),
    submit: p.submit.toLocaleString("id-ID"),
  }
}

/** Bentuk ringkas untuk AI. */
export function ringkasPelamar(p: PersainganInstansi | null) {
  return (
    p && {
      pendaftar: p.pelamar,
      kursiInstansi: p.kursi,
      perKursi: Math.round(p.perKursi * 10) / 10,
      dibandingRataRata: Math.round(p.relatif * 100) / 100,
    }
  )
}
