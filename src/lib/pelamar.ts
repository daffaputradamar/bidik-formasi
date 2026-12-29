import { z } from "zod"

/**
 * Jumlah pelamar CPNS per instansi dari BKN ("Jumlah Pelamar dan Submit Per Instansi"). Portal SSCASN
 * tidak menyediakan jumlah pelamar per formasi, jadi persaingan diukur per instansi. Cuplikan disimpan di
 * tabel pelamar_snapshot dan diperbarui terjadwal oleh `pnpm pelamar`; aplikasi memakai yang terbaru.
 */
export const EVENT_PELAMAR = "Seleksi CASN Nasional 2026"

export const SkemaSnapshot = z.object({
  event: z.string(),
  /** Batas data menurut BKN, ISO 8601 dengan zona waktu. */
  waktu: z.string(),
  per: z.string().min(1),
  sumber: z.object({ nama: z.string().min(1), url: z.url() }),
  /** pelamar: sudah mendaftar dan memilih formasi; submit: sudah mengirim lamaran akhir. */
  perInstansi: z.record(z.string(), z.object({ pelamar: z.number().int().min(0), submit: z.number().int().min(0) })),
  total: z.object({ pelamar: z.number().int().min(0), submit: z.number().int().min(0) }),
})
export type SnapshotPelamar = z.infer<typeof SkemaSnapshot>

export const jumlahkan = (perInstansi: SnapshotPelamar["perInstansi"]) =>
  Object.values(perInstansi).reduce((t, x) => ({ pelamar: t.pelamar + x.pelamar, submit: t.submit + x.submit }), {
    pelamar: 0,
    submit: 0,
  })

/**
 * Alasan sebuah cuplikan baru tidak boleh disimpan, atau [] bila layak. Angka BKN diketik ulang oleh
 * pihak lain (berita, AI), jadi satu angka salah baca harus ketahuan: jumlah baris wajib sama persis dengan
 * total BKN, dan setiap instansi di data formasi wajib ada dengan nama yang persis sama.
 */
export function periksaSnapshot(baru: SnapshotPelamar, instansiData: string[], lama: SnapshotPelamar | null): string[] {
  const salah: string[] = []
  const nama = Object.keys(baru.perInstansi)
  const asing = nama.filter((n) => !instansiData.includes(n))
  const hilang = instansiData.filter((n) => !nama.includes(n))
  if (asing.length) salah.push(`instansi tidak ada di data formasi: ${asing.join("; ")}`)
  if (hilang.length) salah.push(`instansi di data formasi tidak ada di tabel: ${hilang.join("; ")}`)
  const jumlah = jumlahkan(baru.perInstansi)
  if (jumlah.pelamar !== baru.total.pelamar) salah.push(`jumlah pelamar per instansi ${jumlah.pelamar} ≠ total BKN ${baru.total.pelamar}`)
  if (jumlah.submit !== baru.total.submit) salah.push(`jumlah submit per instansi ${jumlah.submit} ≠ total BKN ${baru.total.submit}`)
  for (const [n, x] of Object.entries(baru.perInstansi)) if (x.submit > x.pelamar) salah.push(`${n}: submit melebihi pelamar`)
  if (Number.isNaN(Date.parse(baru.waktu))) salah.push(`waktu tidak terbaca: ${baru.waktu}`)
  if (lama) {
    if (Date.parse(baru.waktu) <= Date.parse(lama.waktu)) salah.push(`tidak lebih baru dari cuplikan tersimpan (${lama.per})`)
    if (baru.total.pelamar < lama.total.pelamar) salah.push(`total pelamar turun dari ${lama.total.pelamar}`)
  }
  return salah
}

/** Persaingan di tingkat instansi untuk satu formasi. */
export interface PersainganInstansi {
  pelamar: number
  submit: number
  /** Jumlah kursi seluruh formasi instansi ini di seleksi yang sama. */
  kursi: number
  /** Pelamar yang sudah submit per kursi di instansi ini; yang belum submit tidak ikut seleksi. */
  perKursi: number
  /** perKursi dibanding rata-rata semua instansi: 1 = rata-rata, 2 = dua kali lebih ramai. */
  relatif: number
}

/**
 * Menghitung persaingan per instansi dari jumlah pelamar BKN dan kursi di data formasi.
 * Kursi dijumlah dari data, jadi angkanya ikut berubah bila formasi bertambah.
 */
export function petaPersaingan(
  rows: { instansi: string; event: string; jumlah: number }[],
  snapshot: SnapshotPelamar | null,
) {
  const perInstansi = snapshot?.perInstansi ?? {}
  const kursi = new Map<string, number>()
  for (const r of rows) {
    if (r.event === snapshot?.event && perInstansi[r.instansi]) {
      kursi.set(r.instansi, (kursi.get(r.instansi) ?? 0) + r.jumlah)
    }
  }
  const totalKursi = [...kursi.values()].reduce((a, b) => a + b, 0)
  const totalSubmit = [...kursi.keys()].reduce((a, i) => a + perInstansi[i].submit, 0)
  const rataRata = totalKursi ? totalSubmit / totalKursi : 0
  const peta = new Map<string, PersainganInstansi>()
  for (const [instansi, k] of kursi) {
    if (k === 0) continue
    const { pelamar, submit } = perInstansi[instansi]
    const perKursi = submit / k
    peta.set(instansi, { pelamar, submit, kursi: k, perKursi, relatif: rataRata ? perKursi / rataRata : 1 })
  }
  return {
    untuk: (f: { instansi: string; event: string }) => (f.event === snapshot?.event ? (peta.get(f.instansi) ?? null) : null),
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
      sudahSubmit: p.submit,
      kursiInstansi: p.kursi,
      submitPerKursi: Math.round(p.perKursi * 10) / 10,
      dibandingRataRata: Math.round(p.relatif * 100) / 100,
    }
  )
}
