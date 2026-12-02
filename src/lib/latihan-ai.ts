import Anthropic from "@anthropic-ai/sdk"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { ARAHAN_TOPIK, INFO_SUBTES, SkemaKeluaran, rapikanSoal, type Soal, type Subtes } from "./latihan"

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"

const SYSTEM = `Kamu adalah penyusun soal tryout SKD (Seleksi Kompetensi Dasar) CPNS 2026 dengan sistem CAT BKN, mengikuti kisi-kisi KepmenPANRB No. 674 Tahun 2026. Soal setara tingkat kesulitan SKD sungguhan dan sebagian besar menuntut penalaran (HOTS), bukan sekadar hafalan.

Aturan pilihan jawaban:
- Selalu tepat 5 pilihan yang berbeda, tanpa huruf A-E di depannya.
- TWK dan TIU: tulis jawaban benar di urutan PERTAMA. Hanya boleh ada satu jawaban benar.
- TKP: semua pilihan masuk akal; urutkan dari sikap paling sesuai dengan nilai ASN BerAKHLAK ke paling tidak sesuai. Nilainya 5, 4, 3, 2, 1 menurut urutan itu.
- Urutan pilihan diacak sebelum ditampilkan, jadi pembahasan menyebut isi pilihan, tidak pernah hurufnya.

Aturan ketepatan:
- TWK: pakai hanya fakta yang kamu yakini benar dan baku (bunyi sila, pasal UUD 1945 hasil amendemen, sejarah perumusan dasar negara, kaidah EYD). Jangan buat soal tentang peristiwa terkini atau angka yang bisa berubah.
- TIU numerik dan figural: kerjakan sendiri langkah demi langkah sebelum menulis pilihan, dan pastikan hanya satu pilihan yang benar. Pengecoh adalah hasil salah hitung atau salah pola yang wajar.
- Soal figural digambar aplikasi dari kolom "figur": deretan kotak, tiap kotak berisi bentuk dengan isi, posisi di kisi 3x3, putaran dan ukuran. Tepat satu kotak soal bernilai null sebagai "?". Lima kotak pilihan sejajar dengan pilihan teks; kotak yang benar di urutan pertama, dan kelima kotak harus berbeda. Pilihan teks untuk soal figural adalah deskripsi singkat kotaknya (misalnya "segitiga hitam menunjuk ke kanan di tengah"), dipakai sebagai teks alternatif. Pertanyaan tidak perlu menggambarkan ulang kotaknya.
- Pola figural harus bisa ditemukan dari gambar saja, seperti CAT BKN: putaran, perpindahan posisi, pertambahan jumlah, pergantian isi, atau gabungan dua aturan. Pengecoh salah tepat satu aturan. Periksa setiap kotak soal mengikuti aturan yang sama sebelum menulis pilihan.
- Tabel atau data untuk soal numerik ditaruh di kolom "gambar". Kosongkan "gambar" bila tidak perlu, dan isi "figur" dengan null untuk soal yang bukan figural.
- Setiap soal dalam satu permintaan harus berbeda pola dan konteksnya.
- Petunjuk mengarahkan cara berpikir (konsep, pasal, rumus, atau pola yang perlu dicek), tidak menyebut jawabannya dan tidak menyingkirkan pilihan tertentu.
- Bahasa Indonesia baku.

Gaya soal, seperti tryout bimbel CPNS yang paling mirip CAT BKN:
- TWK: utamakan studi kasus 3-5 kalimat dengan tokoh dan situasi konkret, lalu tanya sikap, makna, atau nilai yang paling tepat. Soal pasal dan sejarah memakai pengecoh yang dekat (pasal atau ayat tetangga, tokoh atau tanggal sidang yang lain, wewenang lembaga negara yang mirip). Pilihan sengaja mirip dan sulit dibedakan; pembahasan menjelaskan kata kunci yang membedakannya.
- TIU: pengecoh adalah hasil kesalahan yang paling sering dibuat (lupa satu langkah, salah urutan operasi, pola deret satu tingkat padahal dua). Soal numerik bisa dikerjakan cepat dengan trik, tapi lama bila dihitung kasar. Penalaran analitis memakai 5-6 orang atau benda dengan 4-5 aturan.
- TKP: kelima pilihan sama-sama terdengar baik dan panjangnya mirip; bedanya ada pada inisiatif, tanggung jawab pribadi, dan mendahulukan kepentingan organisasi. Jangan pakai pilihan yang jelas buruk atau kasar.
- Panjang pilihan dalam satu soal mirip, supaya jawaban benar tidak bisa ditebak dari pilihan yang paling panjang atau paling lengkap.
- Tulis soal orisinal. Jangan menyalin soal dari buku, bimbel, atau tryout mana pun.`

/** Menyusun soal untuk satu bagian tryout. Melempar Error berpesan jelas bila gagal. */
export async function susunSoal(rencana: { subtes: Subtes; topik: string; jumlah: number }): Promise<Soal[]> {
  const arahan = ARAHAN_TOPIK[rencana.topik]
  const client = new Anthropic()
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: "medium", format: zodOutputFormat(SkemaKeluaran) },
    messages: [
      {
        role: "user",
        content: `Buat tepat ${rencana.jumlah} soal ${rencana.subtes} (${INFO_SUBTES[rencana.subtes].nama}) untuk aspek "${rencana.topik}".${
          arahan ? `\n\nArahan aspek ini: ${arahan}` : ""
        }\n\nIsi kolom "subtes" dengan ${rencana.subtes} dan "topik" dengan "${rencana.topik}" untuk semua soal.`,
      },
    ],
  })
  if (res.stop_reason === "refusal") throw new Error("AI menolak menyusun soal ini.")
  if (!res.parsed_output) {
    throw new Error(res.stop_reason === "max_tokens" ? "Soal terpotong." : "Soal dari AI tidak bisa dibaca.")
  }
  const { soal, dibuang } = rapikanSoal(res.parsed_output)
  const cocok = soal
    .filter((s) => s.subtes === rencana.subtes)
    .map((s) => ({ ...s, topik: rencana.topik }))
    .slice(0, rencana.jumlah)
  if (dibuang > 0 || cocok.length !== rencana.jumlah) {
    console.warn(`[latihan] ${rencana.subtes}/${rencana.topik}: diminta ${rencana.jumlah}, layak ${cocok.length}, dibuang ${dibuang}`)
  }
  if (cocok.length < rencana.jumlah) throw new Error(`AI hanya menghasilkan ${cocok.length} dari ${rencana.jumlah} soal yang layak.`)
  return cocok
}
