/**
 * Syarat khusus yang layak tampil di kartu formasi, dibaca dari teks dokumen
 * persyaratan di portal. Hanya hal yang bisa menggugurkan atau butuh persiapan
 * lama; dokumen umum (ijazah, transkrip, surat lamaran) sengaja diabaikan.
 */
export function tandaDari(namaSyarat: string): string[] {
  const t = namaSyarat.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
  const hasil: string[] = []

  if (/toefl|ielts|toeic/i.test(t)) {
    // "skor minimal 500", "paling rendah 450": ambil angka TOEFL bila disebut.
    const skor = /toefl[^.;]{0,60}?(?:minimal|paling rendah|sekurang-kurangnya)\s*(\d{3})/i.exec(t)
    hasil.push(skor ? `TOEFL min. ${skor[1]}` : "Perlu TOEFL/IELTS")
  }
  const bahasa = /sertifikat bahasa (?!inggris)([a-z]+)/i.exec(t)
  if (bahasa) hasil.push(`Sertifikat bahasa ${bahasa[1][0].toUpperCase()}${bahasa[1].slice(1).toLowerCase()}`)

  if (/akreditasi[^.;]{0,80}\bA\s*\/\s*Unggul/i.test(t) || /cum laude/i.test(t)) hasil.push("Cum laude, akreditasi A/Unggul")
  if (/tinggi badan/i.test(t)) hasil.push("Ada syarat tinggi/berat badan")
  if (/belum (pernah )?menikah|tidak pernah menikah/i.test(t)) hasil.push("Belum menikah")
  if (/buta warna/i.test(t)) hasil.push("Tidak buta warna")
  if (/tidak mengajukan (mutasi|pindah)/i.test(t)) hasil.push("Tidak boleh minta pindah")
  if (/pengalaman mengajar/i.test(t)) hasil.push("Pengalaman mengajar")
  if (/\bSKCK\b|catatan kepolisian/i.test(t)) hasil.push("Perlu SKCK")

  return hasil
}

/** Urutan tampil: syarat bahasa dulu karena paling sering ditanyakan. */
export function urutkanTanda(tanda: Iterable<string>): string[] {
  const berat = (x: string) => (/TOEFL|bahasa/i.test(x) ? 0 : /Cum laude/.test(x) ? 1 : 2)
  return [...new Set(tanda)].sort((a, b) => berat(a) - berat(b) || a.localeCompare(b))
}
