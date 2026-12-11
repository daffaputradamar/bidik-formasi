import { z } from "zod"
import { SkemaFigur, rapiFigur, type Figur, type Panel } from "./figur"
import { PELAMAR, TOTAL_PELAMAR } from "./pelamar"
import type { Petunjuk } from "./petunjuk"
import type { Ringkasan } from "./ringkasan"
import { ID_SUMBER, rapiRujukan, type Rujukan } from "./rujukan"
import { JENIS_VISUAL, KOLOM_VISUAL, rapiVisual, type Visual } from "./visual"

/**
 * Tryout SKD (Seleksi Kompetensi Dasar) CPNS 2026.
 *
 * Setiap soal punya tepat lima pilihan, dan setiap pilihan membawa nilainya sendiri.
 * TWK dan TIU: satu pilihan bernilai 5, sisanya 0. TKP: nilai 1 sampai 5, masing-masing sekali.
 * Model hanya mengurutkan pilihan; nilainya diberi server (lihat rapikanSoal).
 */

export const SUBTES = ["TWK", "TIU", "TKP"] as const
export type Subtes = (typeof SUBTES)[number]

export const INFO_SUBTES: Record<Subtes, { nama: string; soal: number; ambang: number }> = {
  TWK: { nama: "Tes Wawasan Kebangsaan", soal: 30, ambang: 65 },
  TIU: { nama: "Tes Intelegensia Umum", soal: 35, ambang: 80 },
  TKP: { nama: "Tes Karakteristik Pribadi", soal: 45, ambang: 166 },
}

export const DURASI_SKD_MENIT = 100
export const TOTAL_SOAL_SKD = SUBTES.reduce((n, s) => n + INFO_SUBTES[s].soal, 0)

/** Sumber format, kisi-kisi dan ambang batas. */
export const SUMBER_SKD = {
  nama: "KepmenPANRB No. 674 Tahun 2026",
  url: "https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf",
}

/**
 * Sebaran soal per aspek. KepmenPANRB 674/2026 hanya menetapkan jumlah per subtes (30/35/45);
 * pembagian per aspek di bawah mengikuti kebiasaan penyusun tryout (TIU 10/15/10, TKP 8/8/8/7/7/7,
 * TWK rata 6 per aspek). Arahan tiap aspek mengikuti tujuan aspek itu di Lampiran huruf F angka 1.
 */
export const CETAK_BIRU: { subtes: Subtes; topik: string; jumlah: number; arahan: string }[] = [
  { subtes: "TWK", topik: "Nasionalisme", jumlah: 6, arahan: "Studi kasus tentang cinta tanah air, kesadaran berbangsa dan bernegara, menghargai keberagaman, menjaga persatuan dan kesatuan, dan mempertahankan identitas nasional (bahasa, budaya, produk dalam negeri) di tengah pengaruh luar, termasuk politik luar negeri bebas aktif. Jawaban terbaik mewujudkan nilai itu dalam tindakan, bukan sekadar sikap." },
  { subtes: "TWK", topik: "Integritas", jumlah: 6, arahan: "Studi kasus ASN atau warga yang diuji keselarasan antara pikiran, perkataan, sikap dan tindakannya: kejujuran, tanggung jawab, konsistensi, keteguhan moral di bawah tekanan atasan atau rekan, gratifikasi, konflik kepentingan, dan mendahulukan kepentingan bangsa dan negara." },
  { subtes: "TWK", topik: "Bela negara", jumlah: 6, arahan: "Lima nilai dasar bela negara (UU 23/2019): cinta tanah air, sadar berbangsa dan bernegara, setia kepada Pancasila sebagai ideologi negara, rela berkorban, dan kemampuan awal bela negara. Studi kasus wujud bela negara sesuai peran dan profesi (nonmiliter), menjaga kedaulatan, keutuhan wilayah dan keselamatan bangsa, serta membedakan ancaman, tantangan, hambatan, dan gangguan (ATHG) dari sebuah kasus." },
  { subtes: "TWK", topik: "Empat konsensus kebangsaan", jumlah: 6, arahan: "Utamakan memahami, menganalisis dan menerapkan nilai, bukan hafalan. Dua soal Pancasila sebagai dasar dan ideologi negara (perilaku yang mencerminkan satu sila, terutama sila yang sering tertukar seperti 2 dan 5 atau 3 dan 4; boleh satu soal sejarah sidang BPUPKI dan PPKI, yang urutan peristiwanya digambar dengan visual 'garis waktu'), dua soal UUD 1945 sebagai hukum dasar tertulis (menerapkan pasal pada kasus: hak dan kewajiban warga negara, wewenang lembaga negara seperti MPR, DPR, DPD, MA, MK, KY, BPK, termasuk kasus saling mengawasi antarlembaga (checks and balances) yang pengecohnya menukar wewenang dua lembaga), satu soal NKRI sebagai bentuk negara, satu soal Bhinneka Tunggal Ika sebagai semboyan persatuan dalam keberagaman." },
  { subtes: "TWK", topik: "Bahasa Indonesia", jumlah: 6, arahan: "Dua soal kebahasaan (ejaan dan tanda baca menurut EYD, kata baku, kalimat efektif). Empat soal berbahasa: satu teks pendek 4-6 kalimat dari bidang kehidupan bermasyarakat, berbangsa atau bernegara (layanan publik, kesehatan, lingkungan, ekonomi), lalu tanya memahami (gagasan utama, informasi tersurat), menggunakan (melengkapi atau memperbaiki kalimat dalam teks), mengevaluasi (argumen yang paling lemah, data yang tidak mendukung) atau merefleksi (maksud penulis, simpulan yang tepat). Pengecoh kebahasaan adalah bentuk yang memang sering salah ditulis orang (di- dan di yang tertukar, kata tidak baku yang lazim, imbuhan yang keliru tapi ada), bukan kata buatan yang jelas tidak ada." },
  { subtes: "TIU", topik: "Verbal: silogisme", jumlah: 3, arahan: "Dua atau tiga premis, pilih satu simpulan yang PASTI benar dari premis, tanpa menambah asumsi di luar informasi; pengecoh adalah simpulan yang mungkin benar tapi tidak pasti, atau yang membalik arah implikasi. Sertakan premis berkuantor (semua, sebagian, tidak ada) dan bersyarat (jika ... maka). Soal tidak memakai visual: diagram 'venn' hanya untuk petunjuk." },
  { subtes: "TIU", topik: "Verbal: penalaran induktif", jumlah: 3, arahan: "Dari beberapa fakta, pengamatan atau data yang terpisah, kenali pola, tren atau prinsip umumnya, lalu tanya salah satu dari tiga bentuk: generalisasi yang paling kuat, penjelasan yang paling mungkin untuk sebuah temuan, atau perkiraan yang paling berpeluang benar. Pengecoh terlalu luas, terlalu pasti, atau tidak didukung data." },
  { subtes: "TIU", topik: "Verbal: analitis", jumlah: 4, arahan: "Informasi kompleks dengan seperangkat syarat dan batasan: urutan duduk, jadwal, posisi, peringkat, atau pemilihan anggota tim. Satu soal = satu set aturan + satu pertanyaan, berganti antara menyusun (siapa di posisi X) dan mengevaluasi kombinasi (susunan mana yang memenuhi semua syarat, pernyataan mana yang pasti salah). Soal duduk melingkar memakai visual 'meja' berbentuk bundar, duduk berjajar atau antrean memakai 'meja' berjajar, urutan atau peringkat (tinggi, nilai, waktu tiba) memakai 'peringkat'; jadwal memakai 'tabel'." },
  { subtes: "TIU", topik: "Numerik: berhitung", jumlah: 3, arahan: "Operasi pecahan, desimal, persen, akar dan pangkat yang bisa dihitung tanpa kalkulator dengan trik." },
  { subtes: "TIU", topik: "Numerik: deret angka", jumlah: 4, arahan: "Deret dengan pola bertingkat, selang-seling, atau kombinasi operasi; tentukan suku berikutnya atau yang hilang. Deretnya ditaruh di visual 'deret' (suku yang dicari string kosong, catatan kosong), bukan di teks soal." },
  { subtes: "TIU", topik: "Numerik: perbandingan kuantitatif", jumlah: 4, arahan: "Tarik simpulan dari dua atau tiga data kuantitatif. Umumnya bandingkan P dan Q dengan pilihan: P > Q, P < Q, P = Q, hubungan P dan Q tidak dapat ditentukan, 2P = Q (atau variasi wajar lainnya); satu soal boleh memakai tiga kuantitas P, Q, R dengan pilihan urutan (misalnya P < Q < R), dan satu soal boleh berbentuk kecukupan data (pertanyaan + pernyataan (1) dan (2), dengan lima pilihan baku: (1) saja cukup, (2) saja cukup, keduanya bersama cukup, masing-masing cukup, keduanya tidak cukup). Bila kuantitasnya diambil dari data beberapa kelompok, tampilkan datanya di visual 'grafik'." },
  { subtes: "TIU", topik: "Numerik: soal cerita", jumlah: 4, arahan: "Soal cerita kecepatan, pekerjaan, untung-rugi, campuran, usia atau perbandingan. Data beberapa kolom (harga, jadwal) ditaruh di visual 'tabel'; satu angka per kelompok atau bulan (penjualan, jumlah siswa) di visual 'grafik'." },
  { subtes: "TIU", topik: "Figural: serial", jumlah: 4, arahan: "Barisan 4 sampai 5 kotak yang berubah dengan pola (putaran panah atau segitiga, bentuk berpindah posisi searah jarum jam, jumlah bentuk bertambah, isi bergantian penuh-kosong-arsir, atau dua pola sekaligus); tentukan kotak berikutnya. Kotak '?' di akhir." },
  { subtes: "TIU", topik: "Figural: analogi", jumlah: 3, arahan: "Empat kotak A, B, C, ? dengan aturan A ke B yang sama dengan C ke ?: perubahan isi, jumlah, putaran, posisi, atau ukuran. Kolom 4." },
  { subtes: "TIU", topik: "Figural: penalaran matriks", jumlah: 3, arahan: "Matriks 3x3 kotak (kolom 3) dengan satu kotak '?', biasanya di kanan bawah; pola berlaku per baris dan per kolom, misalnya bentuk per baris dan isi per kolom." },
  { subtes: "TKP", topik: "Pelayanan publik", jumlah: 8, arahan: "Situasi melayani masyarakat: keluhan, antrean, prosedur, warga yang kesulitan (lansia, penyandang disabilitas, warga yang belum terbiasa dengan layanan digital yang baru diterapkan), permintaan di luar aturan. Urutan sikap menilai keramahan, respons yang cekatan, pelayanan tanpa pamrih (menolak imbalan), dan upaya memperbaiki kualitas layanan secara berkelanjutan." },
  { subtes: "TKP", topik: "Jejaring kerja", jumlah: 8, arahan: "Membangun dan memelihara kolaborasi internal (rekan, unit lain) dan eksternal (instansi lain, mitra, masyarakat) yang mendorong peran aktif berbagai pihak untuk tujuan organisasi: berbagi informasi, kerja lintas unit, menghadapi rekan atau mitra yang sulit." },
  { subtes: "TKP", topik: "Sosial budaya", jumlah: 8, arahan: "Membangun hubungan sosial yang positif dengan orang berbeda suku, agama, budaya, dan latar belakang sosial; adaptasi di daerah penempatan; menjaga komunitas yang harmonis dan terintegrasi." },
  { subtes: "TKP", topik: "Adaptasi terhadap perkembangan TIK", jumlah: 7, arahan: "Menerima dan memanfaatkan teknologi secara bijak untuk mempermudah tugas: aplikasi atau sistem baru, digitalisasi layanan, keamanan dan kerahasiaan data, literasi digital, serta etika (hak cipta, privasi, tidak menyebarkan informasi yang belum pasti)." },
  { subtes: "TKP", topik: "Profesionalisme", jumlah: 7, arahan: "Menampilkan keahlian di bidangnya, akuntabilitas atas hasil kerja, integritas, dan komitmen: tanggung jawab, kualitas kerja, tenggat, pengembangan diri, menerima teguran dan kritik, berkontribusi bagi organisasi." },
  { subtes: "TKP", topik: "Anti radikalisme", jumlah: 7, arahan: "Berpikir dan bertindak bijak terhadap ajakan atau konten radikal, intoleransi, hoaks, dan perpecahan di kantor maupun media sosial: menolak kekerasan dan pemaksaan kehendak atas keyakinan pribadi (agama, politik, aliran), dan menerima perbedaan pandangan yang tidak bertentangan dengan Pancasila." },
]

export const ARAHAN_TOPIK: Record<string, string> = Object.fromEntries(CETAK_BIRU.map((c) => [c.topik, c.arahan]))

/**
 * Yang diujikan satu tryout: SKD lengkap, satu subtes saja untuk latihan harian, atau latihan bebas
 * dengan aspek dan jumlah soal pilihan sendiri.
 */
export type Cakupan = "SKD" | Subtes | "Bebas"
export const CAKUPAN: readonly Cakupan[] = ["SKD", ...SUBTES, "Bebas"]

/** Satu bagian tryout per aspek, urut TWK, TIU, TKP seperti CAT BKN. */
export const rencanaBagian = (cakupan: Exclude<Cakupan, "Bebas"> = "SKD") =>
  CETAK_BIRU.filter((c) => cakupan === "SKD" || c.subtes === cakupan).map(({ subtes, topik, jumlah }) => ({ subtes, topik, jumlah }))

/** Waktu satu subtes sebanding dengan jumlah soalnya: TWK 27, TIU 32, TKP 41 menit, jumlahnya 100. */
export const durasiCakupan = (c: Exclude<Cakupan, "Bebas">) =>
  c === "SKD" ? DURASI_SKD_MENIT : Math.round((DURASI_SKD_MENIT * INFO_SUBTES[c].soal) / TOTAL_SOAL_SKD)

export const cakupanDari = (subtes: readonly string[], bebas = false): Cakupan =>
  bebas ? "Bebas" : new Set(subtes).size === 1 && SUBTES.includes(subtes[0] as Subtes) ? (subtes[0] as Subtes) : "SKD"

/** "Tryout SKD", "Latihan TWK" atau "Latihan bebas"; `tengah` untuk di tengah kalimat ("hapus latihan TWK"). */
export const namaCakupan = (c: Cakupan, tengah = false) =>
  `${tengah ? (c === "SKD" ? "tryout" : "latihan") : c === "SKD" ? "Tryout" : "Latihan"} ${c === "Bebas" ? "bebas" : c}`

/** Latihan bebas: jumlah soal bawaan dan batas per aspek, dan batas seluruhnya (sebanyak SKD). */
export const SOAL_BEBAS_BAWAAN = 10
export const MAKS_SOAL_BEBAS_ASPEK = 30
export const MAKS_SOAL_BEBAS = 110
/** Satu permintaan AI menyusun paling banyak sekian soal, supaya jawabannya tidak terpotong. */
const SOAL_PER_BAGIAN = 10

export interface PilihanBebas {
  topik: string
  jumlah: number
}

/**
 * Bagian latihan bebas, urut seperti kisi-kisi. Aspek dengan lebih dari SOAL_PER_BAGIAN soal
 * dipecah menjadi beberapa bagian yang disusun terpisah.
 */
export function rencanaBebas(pilihan: readonly PilihanBebas[]) {
  const jumlah = new Map(pilihan.map((p) => [p.topik, p.jumlah]))
  return CETAK_BIRU.filter((c) => jumlah.has(c.topik)).flatMap(({ subtes, topik }) => {
    const n = jumlah.get(topik)!
    return Array.from({ length: Math.ceil(n / SOAL_PER_BAGIAN) }, (_, i) => ({
      subtes,
      topik,
      jumlah: Math.min(SOAL_PER_BAGIAN, n - i * SOAL_PER_BAGIAN),
    }))
  })
}

/** Waktu sebanding jumlah soal dengan laju SKD (100 menit untuk 110 soal), paling sedikit 5 menit. */
export const durasiSoal = (n: number) => Math.max(5, Math.round((DURASI_SKD_MENIT * n) / TOTAL_SOAL_SKD))

/**
 * Angka pendaftaran CPNS 2026 dari BKN. Pendaftaran dibuka 27 Nov sampai 21 Des 2026,
 * jadi angka ini cuplikan yang akan basi: perbarui dari unggahan @bkngoidofficial.
 */
export const PERSAINGAN = {
  kebutuhan: 154_052,
  terdaftar: TOTAL_PELAMAR.pelamar,
  submit: TOTAL_PELAMAR.submit,
  per: PELAMAR.per,
  tutup: "21 Desember 2026",
  /** Perkiraan Kepala BKN di DPR, 23 Nov 2026. */
  perkiraan: 3_080_000,
  sumber: [
    PELAMAR.sumber,
    { nama: "perkiraan BKN", url: "https://radarsemarang.jawapos.com/nasional/2611240025/bkn-prediksi-pelamar-cpns-2026-tembus-308-juta-orang-ujian-digelar-di-143-titik-hingga-luar-negeri" },
  ],
}

export interface Pilihan {
  /** Untuk pilihan bergambar, teks ini deskripsinya (dibacakan pembaca layar). */
  teks: string
  nilai: number
  panel?: Panel
  /** Kenapa pilihan ini benar, salah, atau bernilai segini. Soal lama tidak punya. */
  alasan?: string
}

export interface Soal {
  subtes: Subtes
  topik: string
  tanya: string
  /** Teks berhuruf tetap, misalnya deret angka; soal lama juga menyimpan tabel di sini. String kosong bila tidak ada. */
  gambar: string
  /** Tabel, kursi di meja, atau peringkat yang digambar aplikasi. */
  visual?: Visual
  /** Gambar soal figural, digambar sebagai SVG. */
  figur?: Figur
  /** Selalu lima, urutannya sudah diacak server. */
  pilihan: Pilihan[]
  bahas: string
  /** Sumber resmi fakta yang diuji soal, ditampilkan di bawah pembahasan. Soal lama tidak punya. */
  rujukan?: Rujukan[]
  /** Petunjuk yang pernah diminta untuk soal ini, disusun saat pertama kali diminta. */
  petunjuk?: Petunjuk
}

/** Soal yang dijawab dengan petunjuk mendapat separuh nilainya. */
export const FAKTOR_PETUNJUK = 0.5

/** Nilai satu soal: nilai pilihan yang dijawab (0 bila kosong), separuh bila memakai petunjuk. */
export const nilaiSoal = (s: Soal, jawaban: number | null, pakaiPetunjuk = false) =>
  jawaban == null ? 0 : (s.pilihan[jawaban]?.nilai ?? 0) * (pakaiPetunjuk ? FAKTOR_PETUNJUK : 1)

export interface Tabel {
  kolom: string[]
  baris: string[][]
}

/** Garis pemisah gaya Markdown, misalnya "|---|:---:|". */
const PEMISAH = /^\|?(\s*:?-+:?\s*\|)*\s*:?-+:?\s*\|?$/

/**
 * Kolom `gambar` berisi tabel berkolom "|" (dengan atau tanpa gaya Markdown) dibaca sebagai tabel,
 * baris pertama judul kolomnya. Null bila teksnya bukan tabel yang rata, supaya ditampilkan apa adanya.
 */
export function bacaTabel(gambar: string): Tabel | null {
  const baris = gambar
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !PEMISAH.test(l))
    .map((l) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((x) => x.trim()))
  if (baris.length < 2 || baris[0].length < 2 || baris.some((r) => r.length !== baris[0].length)) return null
  return { kolom: baris[0], baris: baris.slice(1) }
}

/** "92,5": nilai bisa berpecahan setengah karena petunjuk. */
export const rapiNilai = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 })

/**
 * Bentuk keluaran model. Model tidak menulis nilai: ia mengurutkan pilihan, dan server yang
 * memberi nilai menurut urutan itu, jadi pola nilai yang tidak sah tidak mungkin terjadi.
 */
export const SkemaKeluaran = z.object({
  soal: z.array(
    z.object({
      subtes: z.enum(SUBTES),
      topik: z.string(),
      tanya: z.string().describe("teks soal lengkap"),
      gambar: z
        .string()
        .describe(
          "jarang dipakai: teks berhuruf tetap yang tidak cocok dengan jenis visual mana pun. String kosong bila tidak perlu. Tabel, kursi, peringkat, deret, garis waktu dan grafik memakai 'visual'; soal figural memakai 'figur'",
        ),
      visual: z
        .object({ jenis: z.enum(JENIS_VISUAL), judul: z.string().describe("judul pendek gambar, 2-5 kata"), ...KOLOM_VISUAL })
        .nullable()
        .describe(
          "gambar data soal: 'tabel' untuk data bertabel, 'meja' untuk duduk melingkar atau berjajar, 'peringkat' untuk urutan atau peringkat, 'deret' untuk deret angka, 'garis waktu' untuk urutan peristiwa sejarah, 'grafik' untuk satu angka per kelompok. 'venn' tidak dipakai di soal. Null bila tidak perlu. Tidak boleh membocorkan jawaban: isi hanya posisi yang sudah dipastikan teks soal sendiri; posisi, suku atau peristiwa yang ditanyakan string kosong",
        ),
      figur: SkemaFigur.nullable().describe("wajib untuk soal figural, null untuk soal lain"),
      pilihan: z
        .array(
          z.object({
            teks: z.string().describe("isi pilihan, tanpa huruf A-E di depannya"),
            alasan: z
              .string()
              .describe(
                "1-2 kalimat khusus pilihan ini. Jawaban benar: kenapa tepat, dengan bukti dari soal atau hasil hitungnya. Pengecoh: kesalahan berpikir yang membuat orang memilihnya (melampaui data, membalik implikasi, salah di langkah hitung tertentu, pasal tetangga) dan kenapa itu keliru. TKP: kenapa sikap ini bernilai segitu dibanding sikap yang lebih ideal. Jangan sebut huruf pilihan",
              ),
          }),
        )
        .describe(
          "tepat 5 pilihan jawaban yang berbeda. TWK/TIU: jawaban benar di urutan PERTAMA. TKP: urut dari sikap paling ideal ASN ke paling tidak ideal. Urutan ini akan diacak sebelum ditampilkan",
        ),
      bahas: z
        .string()
        .describe(
          "pembahasan 2-4 kalimat: konsep, aturan, atau nilai yang diuji soal ini dan cara mengerjakannya. Soal hitung menulis langkah hitungnya sampai hasil. Alasan tiap pilihan sudah ada di kolom 'alasan', jangan diulang di sini. Jangan sebut huruf pilihan",
        ),
      rujukan: z
        .array(
          z.object({
            sumber: z.enum(ID_SUMBER),
            bagian: z
              .string()
              .describe("bagian persis yang mendasari kunci, misalnya 'Pasal 24C ayat (1)', 'Pembukaan alinea keempat', 'Pasal 4 huruf b', 'Bab Pemakaian Huruf Kapital'. Untuk kbbi: satu kata yang dicari"),
          }),
        )
        .describe(
          "0-3 sumber resmi yang menjadi dasar kunci jawaban. Wajib untuk soal TWK yang menguji pasal, undang-undang, nilai BerAKHLAK, ejaan atau kata baku; kosong untuk soal TIU dan TKP yang murni penalaran. Rujuk hanya bagian yang kamu yakini isinya",
        ),
    }),
  ),
})
export type Keluaran = z.infer<typeof SkemaKeluaran>

/** Nilai menurut urutan pilihan dari model. */
const NILAI_URUT: Record<Subtes, number[]> = {
  TWK: [5, 0, 0, 0, 0],
  TIU: [5, 0, 0, 0, 0],
  TKP: [5, 4, 3, 2, 1],
}

/**
 * Menyaring keluaran model menjadi soal yang pasti bisa dinilai: soal tanpa teks, tanpa tepat
 * lima pilihan, atau dengan pilihan kembar dibuang. Nilai diberi dari urutan, lalu pilihan
 * diacak supaya kunci tidak menumpuk di satu huruf.
 */
export function rapikanSoal(keluaran: Keluaran, acak: () => number = Math.random): { soal: Soal[]; dibuang: number } {
  const soal = keluaran.soal.flatMap((s) => {
    const teks = s.pilihan.map((p) => p.teks.trim())
    if (teks.length !== 5 || !s.tanya.trim() || teks.some((t) => !t)) return []
    if (new Set(teks.map((t) => t.toLowerCase())).size !== 5) return []
    const figur = s.figur && rapiFigur(s.figur)
    if (s.figur && !figur) return []
    const visual = s.visual && rapiVisual(s.visual.jenis, s.visual)
    const rujukan = rapiRujukan(s.rujukan)
    const pilihan: Pilihan[] = teks.map((t, i) => ({
      teks: t,
      nilai: NILAI_URUT[s.subtes][i],
      ...(figur && { panel: figur.pilihan[i] }),
      ...(s.pilihan[i].alasan.trim() && { alasan: s.pilihan[i].alasan.trim() }),
    }))
    for (let i = pilihan.length - 1; i > 0; i--) {
      const j = Math.floor(acak() * (i + 1))
      ;[pilihan[i], pilihan[j]] = [pilihan[j], pilihan[i]]
    }
    return [
      {
        subtes: s.subtes,
        topik: s.topik.trim(),
        tanya: s.tanya.trim(),
        gambar: s.gambar.replace(/\s+$/, "").replace(/^\n+/, ""),
        ...(visual && { visual }),
        ...(figur && { figur: figur.figur }),
        pilihan,
        bahas: s.bahas.trim(),
        ...(rujukan.length && { rujukan }),
      },
    ]
  })
  return { soal, dibuang: keluaran.soal.length - soal.length }
}

export interface HasilSubtes {
  subtes: Subtes
  soal: number
  dijawab: number
  nilai: number
  maks: number
  /** Ambang batas sungguhan, disetarakan dengan jumlah soal yang dinilai. */
  ambang: number
  lulus: boolean
}

/**
 * jawaban[i] = indeks pilihan untuk soal ke-i, atau null bila dilewati; petunjuk[i] = true bila
 * petunjuk soal itu dibuka.
 */
export function nilaiLatihan(soal: Soal[], jawaban: (number | null)[], petunjuk: boolean[] = []): HasilSubtes[] {
  return SUBTES.flatMap((subtes) => {
    const idx = soal.flatMap((s, i) => (s.subtes === subtes ? [i] : []))
    if (idx.length === 0) return []
    const nilai = idx.reduce((n, i) => n + nilaiSoal(soal[i], jawaban[i], petunjuk[i]), 0)
    const ambang = Math.ceil((INFO_SUBTES[subtes].ambang * idx.length) / INFO_SUBTES[subtes].soal)
    return [
      {
        subtes,
        soal: idx.length,
        dijawab: idx.filter((i) => jawaban[i] != null).length,
        nilai,
        maks: idx.length * 5,
        ambang,
        lulus: nilai >= ambang,
      },
    ]
  })
}

export const nilaiTotal = (skor: HasilSubtes[]) => skor.reduce((n, h) => n + h.nilai, 0)

// ---------- tryout milik pengguna (bentuk kiriman API)

export interface BagianTryout {
  urutan: number
  subtes: Subtes
  topik: string
  jumlah: number
  soal: Soal[] | null
  galat: string | null
  /** Sedang disusun pekerja latar di server. */
  menyusun: boolean
}

/** Satu kali pengerjaan tryout. Soalnya milik tryout, jadi mengulang memakai soal yang sama. */
export interface Percobaan {
  /** 1 untuk percobaan pertama, lalu naik satu per ulangan. */
  ke: number
  mulai: string
  selesai: string | null
  /** { "<urutan bagian>:<indeks soal>": indeks pilihan } */
  jawaban: Record<string, number>
  /** Kunci soal ("<urutan bagian>:<indeks soal>") yang petunjuknya sudah dibuka. */
  petunjuk: string[]
  skor: HasilSubtes[] | null
  /** Ringkasan AI, disusun sekali setelah percobaan selesai bila diminta. */
  ringkasan: Ringkasan | null
}

export interface Tryout {
  id: string
  dibuat: string
  cakupan: Cakupan
  durasiMenit: number
  bagian: BagianTryout[]
  /** Urut dari percobaan pertama; yang terakhir adalah yang sedang atau terakhir dikerjakan. */
  percobaan: Percobaan[]
}

export type RingkasPercobaan = Omit<Percobaan, "jawaban" | "petunjuk" | "ringkasan">

export interface RingkasTryout {
  id: string
  dibuat: string
  cakupan: Cakupan
  soalTersusun: number
  soalTotal: number
  percobaan: RingkasPercobaan[]
}

/**
 * Riwayat per cakupan, urut SKD, TWK, TIU, TKP, terbaru dulu. Nomornya urutan dibuat di dalam
 * kelompoknya, jadi "Latihan TWK ke-3" adalah latihan TWK ketiga.
 */
export function kelompokRiwayat<T extends Pick<RingkasTryout, "cakupan" | "dibuat">>(daftar: T[]) {
  return CAKUPAN.map((cakupan) => ({
    cakupan,
    isi: daftar
      .filter((t) => t.cakupan === cakupan)
      .sort((a, b) => a.dibuat.localeCompare(b.dibuat))
      .map((t, i) => ({ t, nomor: i + 1 }))
      .reverse(),
  })).filter((k) => k.isi.length > 0)
}

export const percobaanTerakhir = <P>(t: { percobaan: P[] }): P | undefined => t.percobaan.at(-1)

/** Tahap tryout, diturunkan dari soal dan percobaan terakhirnya, bukan disimpan terpisah. */
export type Tahap = "menyusun" | "siap" | "berjalan" | "waktu-habis" | "selesai"

export function tahapTryout(
  t: { durasiMenit: number; lengkap: boolean; percobaan: Pick<Percobaan, "mulai" | "selesai">[] },
  sekarang: number,
): Tahap {
  const p = percobaanTerakhir(t)
  if (!p) return t.lengkap ? "siap" : "menyusun"
  if (p.selesai) return "selesai"
  return sekarang >= batasWaktu(p, t.durasiMenit) ? "waktu-habis" : "berjalan"
}

export const batasWaktu = (p: Pick<Percobaan, "mulai">, durasiMenit: number) => Date.parse(p.mulai) + durasiMenit * 60_000

/** Soal semua bagian berurutan, dengan kunci, jawaban (null bila kosong) dan pemakaian petunjuk sejajar. */
export function ratakan(
  bagian: Pick<BagianTryout, "urutan" | "soal">[],
  jawabanPeta: Record<string, number> = {},
  petunjukDibuka: string[] = [],
): { soal: Soal[]; kunci: string[]; jawaban: (number | null)[]; petunjuk: boolean[] } {
  const soal: Soal[] = []
  const kunci: string[] = []
  for (const b of bagian) {
    for (const [i, s] of (b.soal ?? []).entries()) {
      soal.push(s)
      kunci.push(`${b.urutan}:${i}`)
    }
  }
  return { soal, kunci, jawaban: kunci.map((k) => jawabanPeta[k] ?? null), petunjuk: kunci.map((k) => petunjukDibuka.includes(k)) }
}

// ---------- progres harian

const ZONA = "Asia/Jakarta"
/** "2026-12-02" menurut WIB, supaya latihan jam 23.30 tidak terhitung hari berikutnya. */
export const hariWib = (waktu: string | number) => new Date(waktu).toLocaleDateString("en-CA", { timeZone: ZONA })

export interface TitikHarian {
  hari: string
  /** Rata-rata nilai subtes ini pada hari itu. */
  nilai: number
  /** Berapa tryout yang dirata-rata. */
  tryout: number
}

export interface Progres {
  perSubtes: Record<Subtes, TitikHarian[]>
  /** Hari berturut-turut berlatih, sampai hari ini (atau kemarin bila hari ini belum). */
  beruntun: number
  sudahHariIni: Subtes[]
  /** Subtes yang paling lama tidak dilatih, jadi TWK, TIU, TKP bergiliran tiap hari. */
  saran: Subtes
}

/**
 * Nilai per subtes per hari dari tryout yang sudah dinilai. Hanya percobaan pertama yang dihitung:
 * mengulang soal yang sama membuat nilai naik tanpa kemampuan ikut naik. Tryout SKD lengkap
 * mengisi ketiga subtes, latihan satu subtes hanya subtesnya.
 */
export function progresHarian(daftar: (Pick<RingkasTryout, "percobaan"> & { cakupan?: Cakupan })[], sekarang: number = Date.now()): Progres {
  const kumpul = new Map<Subtes, Map<string, number[]>>(SUBTES.map((s) => [s, new Map()]))
  for (const t of daftar) {
    // Nilai latihan bebas tidak sebanding dengan subtes utuh, jadi tidak ikut grafik harian.
    if (t.cakupan === "Bebas") continue
    const p = t.percobaan.find((x) => x.ke === 1)
    if (!p?.selesai || !p.skor) continue
    const hari = hariWib(p.selesai)
    for (const h of p.skor) {
      const peta = kumpul.get(h.subtes)!
      peta.set(hari, [...(peta.get(hari) ?? []), h.nilai])
    }
  }
  const perSubtes = Object.fromEntries(
    SUBTES.map((s) => [
      s,
      [...kumpul.get(s)!]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([hari, n]) => ({ hari, nilai: Math.round(n.reduce((a, b) => a + b, 0) / n.length), tryout: n.length })),
    ]),
  ) as Record<Subtes, TitikHarian[]>

  const hariIni = hariWib(sekarang)
  const semuaHari = new Set(SUBTES.flatMap((s) => perSubtes[s].map((t) => t.hari)))
  let beruntun = 0
  const hari = new Date(`${hariIni}T12:00:00Z`)
  if (!semuaHari.has(hariIni)) hari.setUTCDate(hari.getUTCDate() - 1)
  while (semuaHari.has(hari.toISOString().slice(0, 10))) {
    beruntun++
    hari.setUTCDate(hari.getUTCDate() - 1)
  }

  const terakhir = (s: Subtes) => perSubtes[s].at(-1)?.hari ?? ""
  return {
    perSubtes,
    beruntun,
    sudahHariIni: SUBTES.filter((s) => terakhir(s) === hariIni),
    saran: [...SUBTES].sort((a, b) => terakhir(a).localeCompare(terakhir(b)))[0],
  }
}

// ---------- nilai per aspek

export interface HasilAspek {
  subtes: Subtes
  topik: string
  soal: number
  nilai: number
  maks: number
  /** Jawaban bernilai 5: benar untuk TWK dan TIU, sikap terbaik untuk TKP. */
  benar: number
}

/** Nilai satu soal yang sudah dijawab atau dilewati (nilai 0). */
export type ButirNilai = { subtes: Subtes; topik: string; nilai: number }

/** Menjumlah nilai per aspek, urut seperti kisi-kisi; aspek di luar kisi-kisi menyusul di belakang. */
export function rekapAspek(butir: ButirNilai[]): HasilAspek[] {
  const peta = new Map<string, HasilAspek>()
  for (const b of butir) {
    const h = peta.get(b.topik) ?? { subtes: b.subtes, topik: b.topik, soal: 0, nilai: 0, maks: 0, benar: 0 }
    h.soal++
    h.nilai += b.nilai
    h.maks += 5
    if (b.nilai === 5) h.benar++
    peta.set(b.topik, h)
  }
  const urutan = (topik: string) => {
    const i = CETAK_BIRU.findIndex((c) => c.topik === topik)
    return i < 0 ? CETAK_BIRU.length : i
  }
  return [...peta.values()].sort((a, b) => urutan(a.topik) - urutan(b.topik))
}

/** Butir nilai satu percobaan, dari soal, jawaban dan pemakaian petunjuknya yang sejajar. */
export const butirPercobaan = (soal: Soal[], jawaban: (number | null)[], petunjuk: boolean[] = []): ButirNilai[] =>
  soal.map((s, i) => ({ subtes: s.subtes, topik: s.topik, nilai: nilaiSoal(s, jawaban[i], petunjuk[i]) }))

/**
 * Aspek dengan persentase nilai terendah. Aspek yang baru dikerjakan kurang dari `minSoal` soal
 * dilewati, karena satu soal salah belum berarti lemah, dan aspek bernilai penuh bukan kelemahan.
 */
export function aspekTerlemah(hasil: HasilAspek[], n = 5, minSoal = 3): HasilAspek[] {
  return hasil
    .filter((h) => h.soal >= minSoal && h.nilai < h.maks)
    .sort((a, b) => a.nilai / a.maks - b.nilai / b.maks || b.soal - a.soal)
    .slice(0, n)
}
