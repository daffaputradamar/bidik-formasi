import { boolean, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core"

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
