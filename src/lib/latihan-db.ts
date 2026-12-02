import { and, asc, desc, eq, isNull, lt, or, sql } from "drizzle-orm"
import { z } from "zod"
import { db, schema } from "@/db"
import {
  DURASI_SKD_MENIT,
  batasWaktu,
  nilaiLatihan,
  ratakan,
  rencanaBagian,
  type HasilSubtes,
  type RingkasTryout,
  type Soal,
  type Subtes,
  type Tryout,
} from "./latihan"

const t = schema.latihan
const b = schema.latihanBagian

/** Penyusunan satu bagian yang lebih lama dari ini dianggap macet dan boleh diambil alih. */
const KLAIM_BASI_MENIT = 5
/** Jawaban yang tiba sedikit setelah waktu habis (jaringan lambat) masih diterima. */
const TENGGANG_MS = 30_000

const Jawaban = z.record(z.string().regex(/^\d+:\d+$/), z.number().int().min(0).max(4))

const iso = (d: Date | null) => (d ? d.toISOString() : null)

/** Membuat tryout baru beserta rencana bagiannya; soalnya disusun kemudian, per bagian. */
export async function buatTryout(userId: string): Promise<string> {
  return db.transaction(async (tx) => {
    const [baru] = await tx.insert(t).values({ userId, durasiMenit: DURASI_SKD_MENIT }).returning({ id: t.id })
    await tx.insert(b).values(rencanaBagian().map((r, urutan) => ({ latihanId: baru.id, urutan, ...r })))
    return baru.id
  })
}

export async function daftarTryout(userId: string): Promise<RingkasTryout[]> {
  const rows = await db
    .select({
      id: t.id,
      dibuat: t.dibuat,
      mulai: t.mulai,
      selesai: t.selesai,
      skor: t.skor,
      soalTotal: sql<number>`(select coalesce(sum(${b.jumlah}), 0)::int from ${b} where ${b.latihanId} = ${t.id})`,
      soalTersusun: sql<number>`(select coalesce(sum(jsonb_array_length(${b.soal})), 0)::int from ${b} where ${b.latihanId} = ${t.id} and ${b.soal} is not null)`,
    })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(desc(t.dibuat))
  return rows.map((r) => ({
    ...r,
    dibuat: r.dibuat.toISOString(),
    mulai: iso(r.mulai),
    selesai: iso(r.selesai),
    skor: r.skor as HasilSubtes[] | null,
  }))
}

export async function ambilTryout(userId: string, id: string): Promise<Tryout | null> {
  const [row] = await db.select().from(t).where(and(eq(t.id, id), eq(t.userId, userId)))
  if (!row) return null
  const bagian = await db.select().from(b).where(eq(b.latihanId, id)).orderBy(asc(b.urutan))
  return {
    id: row.id,
    dibuat: row.dibuat.toISOString(),
    durasiMenit: row.durasiMenit,
    mulai: iso(row.mulai),
    selesai: iso(row.selesai),
    jawaban: row.jawaban as Record<string, number>,
    skor: row.skor as HasilSubtes[] | null,
    bagian: bagian.map((x) => ({
      urutan: x.urutan,
      subtes: x.subtes as Subtes,
      topik: x.topik,
      jumlah: x.jumlah,
      soal: x.soal as Soal[] | null,
      galat: x.galat,
    })),
  }
}

/**
 * Mengklaim satu bagian untuk disusun. Mengembalikan rencananya bila klaim berhasil, "tersusun"
 * bila soalnya sudah ada, "sedang" bila permintaan lain sedang menyusunnya, atau null bila
 * tryout atau bagian tidak ditemukan. Klaim dan pemeriksaannya satu pernyataan, jadi dua
 * permintaan bersamaan tidak bisa sama-sama menyusun.
 */
export async function klaimBagian(
  userId: string,
  id: string,
  urutan: number,
): Promise<{ subtes: Subtes; topik: string; jumlah: number } | "tersusun" | "sedang" | null> {
  const milik = await db.select({ id: t.id }).from(t).where(and(eq(t.id, id), eq(t.userId, userId)))
  if (milik.length === 0) return null
  const [diklaim] = await db
    .update(b)
    .set({ diklaim: sql`now()`, galat: null })
    .where(
      and(
        eq(b.latihanId, id),
        eq(b.urutan, urutan),
        isNull(b.soal),
        or(isNull(b.diklaim), lt(b.diklaim, sql`now() - make_interval(mins => ${KLAIM_BASI_MENIT})`)),
      ),
    )
    .returning({ subtes: b.subtes, topik: b.topik, jumlah: b.jumlah })
  if (diklaim) return { ...diklaim, subtes: diklaim.subtes as Subtes }
  const [ada] = await db.select({ soal: b.soal }).from(b).where(and(eq(b.latihanId, id), eq(b.urutan, urutan)))
  if (!ada) return null
  return ada.soal ? "tersusun" : "sedang"
}

export async function simpanSoalBagian(id: string, urutan: number, soal: Soal[]) {
  await db.update(b).set({ soal, diklaim: null, galat: null }).where(and(eq(b.latihanId, id), eq(b.urutan, urutan)))
}

export async function gagalBagian(id: string, urutan: number, galat: string) {
  await db.update(b).set({ diklaim: null, galat: galat.slice(0, 500) }).where(and(eq(b.latihanId, id), eq(b.urutan, urutan)))
}

export type Ubahan = { jenis: "jawab"; jawaban: unknown } | { jenis: "mulai" } | { jenis: "selesai" }

/**
 * Perubahan oleh pengguna. Jawaban hanya diterima selama tryout berjalan; "mulai" hanya
 * sekali dan hanya setelah semua soal tersusun; "selesai" menghitung dan menyimpan skor.
 * Semuanya aman diulang.
 */
export async function ubahTryout(userId: string, id: string, u: Ubahan): Promise<Tryout | "tidak-ada" | "ditolak"> {
  const tryout = await ambilTryout(userId, id)
  if (!tryout) return "tidak-ada"
  const milik = and(eq(t.id, id), eq(t.userId, userId))

  if (u.jenis === "mulai") {
    if (tryout.bagian.some((x) => !x.soal)) return "ditolak"
    await db.update(t).set({ mulai: sql`coalesce(${t.mulai}, now())` }).where(milik)
  } else if (u.jenis === "jawab") {
    const jawaban = Jawaban.safeParse(u.jawaban)
    if (!jawaban.success || !tryout.mulai || tryout.selesai) return "ditolak"
    if (Date.now() > batasWaktu(tryout) + TENGGANG_MS) return "ditolak"
    await db.update(t).set({ jawaban: jawaban.data }).where(and(milik, isNull(t.selesai)))
  } else {
    if (!tryout.mulai) return "ditolak"
    if (!tryout.selesai) {
      const { soal, jawaban } = ratakan(tryout)
      await db.update(t).set({ selesai: sql`now()`, skor: nilaiLatihan(soal, jawaban) }).where(and(milik, isNull(t.selesai)))
    }
  }
  return (await ambilTryout(userId, id)) ?? "tidak-ada"
}

export async function hapusTryout(userId: string, id: string) {
  await db.delete(t).where(and(eq(t.id, id), eq(t.userId, userId)))
}
