import Anthropic from "@anthropic-ai/sdk"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { ARAHAN_TOPIK, INFO_SUBTES, SkemaKeluaran, rapikanSoal, type Soal, type Subtes } from "./latihan"
import { SkemaPetunjuk, arahanPetunjuk, rapiPetunjuk, type Petunjuk } from "./petunjuk"
import { SkemaRingkasan, rapiRingkasan, type BahanRingkasan, type Ringkasan } from "./ringkasan"

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"

const SYSTEM = `Kamu adalah penyusun soal tryout SKD (Seleksi Kompetensi Dasar) CPNS 2026 dengan sistem CAT BKN, mengikuti kisi-kisi KepmenPANRB No. 674 Tahun 2026. Soal setara tingkat kesulitan SKD sungguhan dan sebagian besar menuntut penalaran (HOTS), bukan sekadar hafalan.

Aturan pilihan jawaban:
- Selalu tepat 5 pilihan yang berbeda, tanpa huruf A-E di depannya.
- TWK dan TIU: tulis jawaban benar di urutan PERTAMA. Hanya boleh ada satu jawaban benar.
- TKP: semua pilihan masuk akal; urutkan dari sikap paling sesuai dengan nilai ASN BerAKHLAK ke paling tidak sesuai. Nilainya 5, 4, 3, 2, 1 menurut urutan itu.
- Urutan pilihan diacak sebelum ditampilkan, jadi pembahasan dan alasan menyebut isi pilihan, tidak pernah hurufnya.
- Pembahasan lengkap seperti bimbel terbaik: kolom "bahas" menjelaskan konsep dan cara mengerjakan (soal hitung sampai hasilnya), dan setiap pilihan membawa "alasan" sendiri: kenapa jawaban benar tepat, dan untuk tiap pengecoh, jebakan apa yang membuatnya menarik dan kenapa salah. Alasan spesifik pada isi soal, bukan kalimat umum seperti "tidak sesuai".

Aturan ketepatan:
- TWK: pakai hanya fakta yang kamu yakini benar dan baku (bunyi sila, pasal UUD 1945 hasil amendemen, sejarah perumusan dasar negara, kaidah EYD). Jangan buat soal tentang peristiwa terkini atau angka yang bisa berubah.
- Setiap soal TWK yang bersandar pada aturan tertulis (pasal UUD 1945, undang-undang, nilai BerAKHLAK, kaidah EYD, kata baku KBBI) membawa "rujukan": sumber resmi dari daftar yang tersedia dan bagian persisnya (pasal dan ayat, alinea, bab). Bagian yang kamu rujuk harus benar-benar memuat kunci jawabannya; bila ragu letak pasalnya, rujuk sumbernya tanpa menebak nomor, atau ganti soalnya. Soal sejarah tanpa sumber di daftar dan soal TIU/TKP penalaran boleh tanpa rujukan.
- TIU numerik dan figural: kerjakan sendiri langkah demi langkah sebelum menulis pilihan, dan pastikan hanya satu pilihan yang benar. Pengecoh adalah hasil salah hitung atau salah pola yang wajar.
- Soal figural digambar aplikasi dari kolom "figur": deretan kotak, tiap kotak berisi bentuk dengan isi, posisi di kisi 3x3, putaran dan ukuran. Tepat satu kotak soal bernilai null sebagai "?". Lima kotak pilihan sejajar dengan pilihan teks; kotak yang benar di urutan pertama, dan kelima kotak harus berbeda. Pilihan teks untuk soal figural adalah deskripsi singkat kotaknya (misalnya "segitiga hitam menunjuk ke kanan di tengah"), dipakai sebagai teks alternatif. Pertanyaan tidak perlu menggambarkan ulang kotaknya.
- Pola figural harus bisa ditemukan dari gambar saja, seperti CAT BKN: putaran, perpindahan posisi, pertambahan jumlah, pergantian isi, atau gabungan dua aturan. Pengecoh salah tepat satu aturan. Periksa setiap kotak soal mengikuti aturan yang sama sebelum menulis pilihan.
- Data yang lebih jelas dilihat sebagai gambar ditaruh di kolom "visual", dan aplikasi menggambarnya: "tabel" untuk data bertabel, "meja" untuk orang yang duduk melingkar (bundar) atau berjajar dan antrean (berjajar), "peringkat" untuk urutan atau peringkat, "deret" untuk deret angka, "garis waktu" untuk urutan peristiwa sejarah, "grafik" untuk satu angka per kelompok. "venn" tidak dipakai di soal karena menggambar simpulan silogisme. Visual tidak boleh membocorkan jawaban: isi hanya posisi yang sudah dipastikan teks soal sendiri; posisi, suku atau peristiwa yang ditanyakan string kosong, dan deret soal tanpa selisih. Isi "visual" dengan null bila tidak perlu.
- Kolom "gambar" jarang dipakai: hanya teks berhuruf tetap yang tidak cocok dengan visual mana pun; kosongkan bila tidak perlu. Isi "figur" dengan null untuk soal yang bukan figural.
- Setiap soal dalam satu permintaan harus berbeda pola dan konteksnya.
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
    max_tokens: 20000,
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

const SYSTEM_PETUNJUK = `Kamu tutor SKD CPNS yang menyusun petunjuk untuk satu soal yang sedang dikerjakan peserta. Petunjuk tampil sebagai blok-blok yang dibuka satu per satu, dari bantuan paling ringan ke paling kuat:
- fokus: menyorot potongan teks soal (disalin persis) yang paling menentukan, dengan alasan singkat.
- langkah: satu langkah berpikir atau konsep yang perlu dipakai.
- tabel: fakta, premis, aturan atau suku deret yang disusun ulang supaya polanya terlihat. Isi tabel hanya yang tertulis di soal.
- cek: pertanyaan antara yang dijawab peserta di dalam petunjuk, dengan 2-4 pilihan pendek dan umpan balik. Pertanyaannya tentang cara berpikir, bukan pertanyaan soalnya, dan pilihannya bukan pilihan jawaban soal.
- meja: kursi di meja bundar (searah jarum jam dari kursi paling atas) atau berjajar (dari kiri), berisi nama orang atau string kosong untuk kursi yang belum pasti.
- peringkat: urutan dari peringkat 1 ke bawah, nama atau string kosong untuk posisi yang belum pasti, dengan catatan bila ada.
- deret: suku-suku deret dengan selisih atau operasi di antara suku bertetangga; suku yang dicari tetap string kosong.
- venn: 2-3 himpunan dari premis silogisme dan hubungan tiap pasangan (di dalam, beririsan, terpisah), hanya yang dinyatakan premis.
- garis waktu: peristiwa urut dari yang paling awal, masing-masing dengan tanggal atau tahunnya.
- grafik: batang per kelompok dengan nilainya, dari data soal.

Aturan:
- Jangan pernah menyebut, mengutip, atau menyiratkan pilihan jawaban yang benar, dan jangan menyingkirkan pilihan tertentu. Jangan tulis hasil akhir hitungan. Blok terakhir boleh membawa peserta hampir sampai, tapi pilihan tetap harus ia tentukan sendiri.
- Bila soal punya visual, petunjuk memakai jenis visual yang sama dengan bentuk dan jumlah posisi yang sama, lalu mengisi posisi yang sudah dipastikan aturan-aturan pertama (deret: selisih beberapa suku pertama). Jangan pernah mengisi posisi, suku, peristiwa atau selisih yang menjawab pertanyaan soal, dan venn hanya menggambar premis, bukan simpulannya.
- Setiap blok menyebut nama, angka atau aturan dari soal ini, bukan nasihat umum yang cocok untuk soal apa saja.
- 2-4 blok. Kalimat pendek, bahasa Indonesia baku yang ramah, sapa peserta dengan "kamu".`

/** Menyusun petunjuk interaktif untuk satu soal. Melempar Error berpesan jelas bila gagal. */
export async function susunPetunjuk(s: Soal): Promise<Petunjuk> {
  const arahan = arahanPetunjuk(s.subtes, s.topik)
  const urut = [...s.pilihan].sort((a, b) => b.nilai - a.nilai)
  const kunci =
    s.subtes === "TKP"
      ? `Urutan sikap dari paling sesuai: ${urut.map((p) => `"${p.teks}"`).join(", ")}.`
      : `Jawaban benar: "${urut[0].teks}".`
  const client = new Anthropic()
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    system: SYSTEM_PETUNJUK,
    output_config: { effort: "low", format: zodOutputFormat(SkemaPetunjuk) },
    messages: [
      {
        role: "user",
        content: [
          `Soal ${s.subtes}, aspek "${s.topik}":`,
          s.tanya,
          s.gambar && `Teks gambar soal:\n${s.gambar}`,
          s.visual && `Visual soal (petunjuk memakai jenis dan bentuk yang sama): ${JSON.stringify(s.visual)}`,
          s.figur && `Gambar soal (data kotak, null = kotak yang dicari): ${JSON.stringify(s.figur)}`,
          `Pilihan: ${s.pilihan.map((p) => `"${p.teks}"`).join(", ")}`,
          `Untuk kamu saja, jangan dibocorkan. ${kunci} Pembahasan: ${s.bahas}`,
          arahan && `Arahan petunjuk untuk aspek ini: ${arahan}`,
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    ],
  })
  if (res.stop_reason === "refusal") throw new Error("AI menolak menyusun petunjuk ini.")
  const petunjuk = res.parsed_output && rapiPetunjuk(res.parsed_output, s.tanya)
  if (!petunjuk) throw new Error("Petunjuk dari AI tidak bisa dibaca.")
  return petunjuk
}

const SYSTEM_RINGKASAN = `Kamu pendamping belajar SKD CPNS yang membaca hasil satu percobaan tryout dan menulis ringkasan untuk pesertanya.

Bahan berupa JSON: nilai per subtes dengan ambang batasnya, hasil per aspek (TWK dan TIU: benar dari jumlah soal; TKP: rata-rata poin 1-5 per soal), berapa petunjuk dipakai per aspek (soal berpetunjuk hanya bernilai separuh), jumlah soal kosong, dan beberapa contoh soal yang salah atau kurang tepat dengan pilihan peserta dan pilihan terbaiknya.

Aturan:
- "kuat": hal yang benar-benar sudah bagus menurut angka, misalnya aspek dengan benar tinggi atau subtes yang lolos ambang. Jangan memuji yang angkanya rendah.
- "perbaiki": urut dari yang paling berpengaruh ke nilai. Sebut aspeknya, angkanya, dan pola kesalahan yang terlihat dari contoh soal (misalnya memilih simpulan yang terlalu pasti, salah satu langkah hitung, memilih sikap yang menunda tindakan). Bila ada subtes di bawah ambang, itu yang pertama.
- "langkah": latihan berikutnya yang konkret dan bisa dikerjakan hari ini atau besok, terkait aspek di "perbaiki".
- Setiap poin menyebut aspek, angka, atau pola dari bahan ini. Jangan tulis nasihat umum yang cocok untuk siapa saja.
- Jangan mengarang data yang tidak ada di bahan. Jangan menyalin soal utuh.
- Bila nilai naik atau turun dari percobaan sebelumnya, boleh disebut sekali.
- Bahasa Indonesia baku yang hangat dan lugas, sapa peserta dengan "kamu", kalimat pendek.`

/** Menyusun ringkasan satu percobaan dari bahan ringkasnya. Melempar Error berpesan jelas bila gagal. */
export async function susunRingkasan(bahan: BahanRingkasan): Promise<Ringkasan> {
  const client = new Anthropic()
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 2500,
    system: SYSTEM_RINGKASAN,
    output_config: { effort: "low", format: zodOutputFormat(SkemaRingkasan) },
    messages: [{ role: "user", content: `Hasil percobaan:
${JSON.stringify(bahan)}` }],
  })
  if (res.stop_reason === "refusal") throw new Error("AI menolak menyusun ringkasan ini.")
  const ringkasan = res.parsed_output && rapiRingkasan(res.parsed_output)
  if (!ringkasan) throw new Error("Ringkasan dari AI tidak bisa dibaca.")
  return ringkasan
}
