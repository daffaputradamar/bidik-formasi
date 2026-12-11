import { boolean, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

/** Satu baris per formasi dari portal SSCASN (id = id formasi di BKN). */
export const formasi = pgTable(
  "formasi",
  {
    id: text("id").primaryKey(),
    event: text("event").notNull(),
    instansi: text("instansi").notNull(),
    pengadaan: text("pengadaan").notNull(),
    jenis: text("jenis").notNull(),
    jabatanKode: text("jabatan_kode").notNull(),
    jabatan: text("jabatan").notNull(),
    jenjang: text("jenjang").array().notNull(),
    pendidikan: text("pendidikan").array().notNull(),
    lokasi: text("lokasi").notNull(),
    unit: text("unit").notNull(),
    disabilitas: boolean("disabilitas").notNull().default(false),
    jumlah: integer("jumlah").notNull(),
    usiaMin: integer("usia_min"),
    usiaMax: integer("usia_max"),
    jobdesc: text("jobdesc"),
    gajiMin: integer("gaji_min"),
    gajiMax: integer("gaji_max"),
    butuhStr: boolean("butuh_str").notNull().default(false),
    /** id persyaratan dokumen, merujuk ke tabel persyaratan. */
    syarat: text("syarat").array().notNull(),
  },
  (t) => [index("formasi_instansi_idx").on(t.instansi)],
)

/** Kamus persyaratan dokumen (dipakai bersama banyak formasi). */
export const persyaratan = pgTable("persyaratan", {
  id: text("id").primaryKey(),
  nama: text("nama").notNull(),
  wajib: boolean("wajib").notNull().default(true),
})

/** Riwayat tiap kali scraper dijalankan. */
export const sinkronisasi = pgTable("sinkronisasi", {
  id: serial("id").primaryKey(),
  sumber: text("sumber").notNull(),
  diambil: timestamp("diambil", { withTimezone: true }).notNull().defaultNow(),
  totalFormasi: integer("total_formasi").notNull(),
  totalKebutuhan: integer("total_kebutuhan").notNull(),
  totalInstansi: integer("total_instansi").notNull(),
})

/**
 * Formasi yang ditandai tiap pengguna + catatannya. Sengaja tanpa foreign key:
 * formasi yang hilang dari portal tidak boleh ikut menghapus catatan yang sudah ditulis.
 */
export const pilihan = pgTable(
  "shortlist",
  {
    /** id pengguna dari Clerk */
    userId: text("user_id").notNull(),
    formasiId: text("formasi_id").notNull(),
    catatan: text("catatan").notNull().default(""),
    dibuat: timestamp("dibuat", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.formasiId] })],
)

/** Data diri & bobot penilaian tiap pengguna (bentuknya = tipe Profil di lib/types). */
export const profil = pgTable("profil", {
  userId: text("user_id").primaryKey(),
  data: jsonb("data").notNull(),
  diubah: timestamp("diubah", { withTimezone: true }).notNull().defaultNow(),
})

/** Hitungan permintaan AI per pengguna per hari, untuk membatasi biaya. */
export const aiPemakaian = pgTable(
  "ai_pemakaian",
  {
    userId: text("user_id").notNull(),
    tanggal: date("tanggal").notNull(),
    jumlah: integer("jumlah").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.tanggal] })],
)

/** Setiap kali AI menyusun rekomendasi, hasilnya disimpan supaya yang lama tetap bisa dibuka. */
export const rekomendasi = pgTable(
  "rekomendasi",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    dibuat: timestamp("dibuat", { withTimezone: true }).notNull().defaultNow(),
    ringkasan: text("ringkasan").notNull(),
    /** { id, alasan, perhatian }[]: id formasi, tanpa foreign key (formasi bisa hilang dari portal). */
    hasil: jsonb("hasil").notNull(),
    dinilai: integer("dinilai").notNull(),
    /** Saringan pencarian saat rekomendasi dibuat, untuk diingat pengguna. */
    saringan: text("saringan").notNull().default(""),
  },
  (t) => [index("rekomendasi_user_idx").on(t.userId, t.dibuat)],
)

/** Satu tryout SKD milik pengguna. Soalnya ada di latihan_bagian, satu baris per kelompok soal. */
export const latihan = pgTable(
  "latihan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    dibuat: timestamp("dibuat", { withTimezone: true }).notNull().defaultNow(),
    durasiMenit: integer("durasi_menit").notNull(),
    /** Latihan bebas: aspek dan jumlah soal dipilih sendiri, tidak mengikuti kisi-kisi resmi. */
    bebas: boolean("bebas").notNull().default(false),
  },
  (t) => [index("latihan_user_idx").on(t.userId, t.dibuat)],
)

/**
 * Satu kali pengerjaan tryout. Mengulang tryout menambah baris dengan `ke` berikutnya dan soal
 * yang sama; kunci utama (latihan_id, ke) membuat dua permintaan "mulai" bersamaan hanya
 * menghasilkan satu percobaan.
 */
export const latihanPercobaan = pgTable(
  "latihan_percobaan",
  {
    latihanId: uuid("latihan_id")
      .notNull()
      .references(() => latihan.id, { onDelete: "cascade" }),
    ke: integer("ke").notNull(),
    /** Batas waktu dihitung dari sini. */
    mulai: timestamp("mulai", { withTimezone: true }).notNull().defaultNow(),
    selesai: timestamp("selesai", { withTimezone: true }),
    /** { "<urutan bagian>:<indeks soal>": indeks pilihan } */
    jawaban: jsonb("jawaban").notNull().default({}),
    /** Kunci soal yang petunjuknya dibuka; soal itu hanya bernilai separuh. */
    petunjuk: jsonb("petunjuk").notNull().default([]),
    /** HasilSubtes[] yang dihitung saat selesai, supaya riwayat tidak perlu memuat semua soal. */
    skor: jsonb("skor"),
    /** Coretan per soal: { "<urutan bagian>:<indeks soal>": Goresan[] } (lihat lib/coretan). Tidak dinilai. */
    coretan: jsonb("coretan").notNull().default({}),
    /** Ringkasan AI setelah percobaan selesai (lihat lib/ringkasan), disusun sekali lalu disimpan. */
    ringkasan: jsonb("ringkasan"),
  },
  (t) => [primaryKey({ columns: [t.latihanId, t.ke] })],
)

/**
 * Kelompok soal satu tryout. Tiap kelompok disusun AI lewat permintaan sendiri dan menulis barisnya
 * sendiri, jadi penyusunan paralel tidak saling menimpa. `diklaim` menandai penyusunan yang sedang
 * berjalan; klaim yang lebih tua dari beberapa menit dianggap basi dan boleh diambil ulang.
 */
export const latihanBagian = pgTable(
  "latihan_bagian",
  {
    latihanId: uuid("latihan_id")
      .notNull()
      .references(() => latihan.id, { onDelete: "cascade" }),
    urutan: integer("urutan").notNull(),
    subtes: text("subtes").notNull(),
    topik: text("topik").notNull(),
    jumlah: integer("jumlah").notNull(),
    /** Soal[] (lihat lib/latihan) setelah tersusun. */
    soal: jsonb("soal"),
    diklaim: timestamp("diklaim", { withTimezone: true }),
    galat: text("galat"),
  },
  (t) => [primaryKey({ columns: [t.latihanId, t.urutan] })],
)

/**
 * Jumlah pelamar CPNS per instansi dari BKN, satu baris per pembaruan BKN. Aplikasi memakai baris
 * terbaru per seleksi; baris lama disimpan sebagai riwayat. Diisi `pnpm pelamar` (terjadwal di GitHub Actions).
 */
export const pelamarSnapshot = pgTable(
  "pelamar_snapshot",
  {
    id: serial("id").primaryKey(),
    event: text("event").notNull(),
    /** Batas data menurut BKN, mis. 8 Desember 2026 09.30 WIB. */
    waktu: timestamp("waktu", { withTimezone: true }).notNull(),
    /** Label tampilan, mis. "8 Desember 2026 pukul 09.30 WIB". */
    per: text("per").notNull(),
    sumberNama: text("sumber_nama").notNull(),
    sumberUrl: text("sumber_url").notNull(),
    /** { [instansi]: { pelamar, submit } }, nama instansi persis seperti di data formasi. */
    perInstansi: jsonb("per_instansi").notNull(),
    totalPelamar: integer("total_pelamar").notNull(),
    totalSubmit: integer("total_submit").notNull(),
    dibuat: timestamp("dibuat", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("pelamar_snapshot_event_waktu").on(t.event, t.waktu)],
)
