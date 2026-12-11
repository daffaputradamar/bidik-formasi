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
  per: "8 Desember 2026 pukul 09.30 WIB",
  sumber: { nama: "BKN (@bkngoidofficial)", url: "https://www.instagram.com/bkngoidofficial/p/DgrDG3mkwDz/" },
  /** pelamar: sudah mendaftar dan memilih formasi; submit: sudah mengirim lamaran akhir. */
  perInstansi: {
    "Kementerian Kehutanan": { pelamar: 146865, submit: 64802 },
    "Kementerian Imigrasi dan Pemasyarakatan": { pelamar: 114674, submit: 48644 },
    "Kementerian Hukum": { pelamar: 92694, submit: 45923 },
    "Kementerian Hak Asasi Manusia": { pelamar: 73630, submit: 36008 },
    "Badan Pusat Statistik": { pelamar: 59562, submit: 24457 },
    "Kementerian Pertanian": { pelamar: 47054, submit: 20119 },
    "Mahkamah Agung RI": { pelamar: 41532, submit: 7781 },
    "Badan Pengawasan Keuangan dan Pembangunan": { pelamar: 41156, submit: 18834 },
    "Kementerian Pendidikan Dasar dan Menengah": { pelamar: 37433, submit: 9649 },
    "Kementerian Koperasi": { pelamar: 34138, submit: 16193 },
    "Badan Gizi Nasional": { pelamar: 33413, submit: 11234 },
    "Badan Pemeriksa Keuangan": { pelamar: 31255, submit: 11451 },
    "Kementerian Kelautan dan Perikanan": { pelamar: 25172, submit: 11084 },
    "Kementerian Kesehatan": { pelamar: 20608, submit: 7843 },
    "Kementerian Keuangan": { pelamar: 19279, submit: 8350 },
    "Badan Siber dan Sandi Negara": { pelamar: 18192, submit: 2352 },
    "Kementerian Agama": { pelamar: 15234, submit: 6748 },
    "Kepolisian Negara": { pelamar: 10646, submit: 2760 },
    "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": {
      pelamar: 8549,
      submit: 2745,
    },
    "Kementerian Pendidikan Tinggi, Sains, dan Teknologi": { pelamar: 4698, submit: 573 },
    "Kejaksaan Republik Indonesia": { pelamar: 4211, submit: 736 },
    "Badan Intelijen Negara": { pelamar: 3555, submit: 399 },
    "Kementerian Luar Negeri": { pelamar: 3033, submit: 766 },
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
