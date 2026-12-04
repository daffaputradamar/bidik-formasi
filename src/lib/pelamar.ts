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
  per: "4 Desember 2026 pukul 11.00 WIB",
  sumber: { nama: "BKN (@bkngoidofficial)", url: "https://www.instagram.com/bkngoidofficial/p/Dgg8EJmk97n/" },
  /** pelamar: sudah mendaftar dan memilih formasi; submit: sudah mengirim lamaran akhir. */
  perInstansi: {
    "Kementerian Kehutanan": { pelamar: 97788, submit: 36262 },
    "Kementerian Hukum": { pelamar: 67288, submit: 28817 },
    "Kementerian Imigrasi dan Pemasyarakatan": { pelamar: 62059, submit: 20454 },
    "Kementerian Hak Asasi Manusia": { pelamar: 51403, submit: 21761 },
    "Mahkamah Agung RI": { pelamar: 29982, submit: 4013 },
    "Badan Pengawasan Keuangan dan Pembangunan": { pelamar: 29724, submit: 11784 },
    "Badan Pusat Statistik": { pelamar: 28378, submit: 9191 },
    "Kementerian Koperasi": { pelamar: 27315, submit: 11208 },
    "Kementerian Pertanian": { pelamar: 26942, submit: 9456 },
    "Badan Pemeriksa Keuangan": { pelamar: 25861, submit: 7770 },
    "Badan Gizi Nasional": { pelamar: 21353, submit: 5639 },
    "Kementerian Pendidikan Dasar dan Menengah": { pelamar: 18442, submit: 3242 },
    "Kementerian Kelautan dan Perikanan": { pelamar: 16415, submit: 6169 },
    "Badan Siber dan Sandi Negara": { pelamar: 16337, submit: 1426 },
    "Kementerian Kesehatan": { pelamar: 12074, submit: 3577 },
    "Kementerian Keuangan": { pelamar: 11426, submit: 4093 },
    "Kementerian Agama": { pelamar: 8395, submit: 3049 },
    "Kepolisian Negara": { pelamar: 8329, submit: 1698 },
    "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": {
      pelamar: 4641,
      submit: 1024,
    },
    "Kejaksaan Republik Indonesia": { pelamar: 2811, submit: 345 },
    "Badan Intelijen Negara": { pelamar: 1963, submit: 154 },
    "Kementerian Luar Negeri": { pelamar: 1620, submit: 294 },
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
