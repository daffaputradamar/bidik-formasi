import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm"
import { z } from "zod"
import { db, schema } from "@/db"
import type { Coretan, Papan } from "./coretan"
import { bacaPetunjuk, type Petunjuk } from "./petunjuk"
import type { SoalUntukAi } from "./ai/soal"
import type { Ringkasan } from "./ringkasan"
import {
  batasWaktu,
  cakupanDari,
  durasiCakupan,
  durasiSoal,
  nilaiLatihan,
  ratakan,
  rencanaBagian,
  rencanaBebas,
  type ButirNilai,
  type Cakupan,
  type PilihanBebas,
  type HasilSubtes,
  type Percobaan,
  type RingkasTryout,
  type Soal,
  type Subtes,
  type Tryout,
} from "./latihan"

const t = schema.latihan
const b = schema.latihanBagian
const p = schema.latihanPercobaan

/** Penyusunan satu bagian yang lebih lama dari ini dianggap macet dan boleh diambil alih. */
const KLAIM_BASI_MENIT = 5
/** Jawaban yang tiba sedikit setelah waktu habis (jaringan lambat) masih diterima. */
const TENGGANG_MS = 30_000

const Jawaban = z.record(z.string().regex(/^\d+:\d+$/), z.number().int().min(0).max(4))

const iso = (d: Date | null) => (d ? d.toISOString() : null)

/** Semua kolom percobaan kecuali coretan, yang besar dan dimuat sendiri lewat ambilCoretan. */
const kolomPercobaan = {
  latihanId: p.latihanId,
  ke: p.ke,
  mulai: p.mulai,
  selesai: p.selesai,
  jawaban: p.jawaban,
  petunjuk: p.petunjuk,
  skor: p.skor,
  ringkasan: p.ringkasan,
}

type BarisPercobaan = Omit<typeof p.$inferSelect, "coretan">
const kePercobaan = (r: BarisPercobaan): Percobaan => ({
  ke: r.ke,
  mulai: r.mulai.toISOString(),
  selesai: iso(r.selesai),
  jawaban: r.jawaban as Record<string, number>,
  petunjuk: r.petunjuk as string[],
  skor: r.skor as HasilSubtes[] | null,
  ringkasan: r.ringkasan as Ringkasan | null,
})

/** Membuat tryout baru beserta rencana bagiannya; soalnya disusun kemudian, per bagian. */
/** Tryout SKD atau satu subtes menurut kisi-kisi, atau latihan bebas dari aspek dan jumlah pilihan sendiri. */
export async function buatTryout(userId: string, isi: { cakupan: Exclude<Cakupan, "Bebas"> } | { bebas: PilihanBebas[] }): Promise<string> {
  const rencana = "bebas" in isi ? rencanaBebas(isi.bebas) : rencanaBagian(isi.cakupan)
  const durasiMenit = "bebas" in isi ? durasiSoal(rencana.reduce((n, r) => n + r.jumlah, 0)) : durasiCakupan(isi.cakupan)
  return db.transaction(async (tx) => {
    const [baru] = await tx.insert(t).values({ userId, durasiMenit, bebas: "bebas" in isi }).returning({ id: t.id })
    await tx.insert(b).values(rencana.map((r, urutan) => ({ latihanId: baru.id, urutan, ...r })))
    return baru.id
  })
}

export async function daftarTryout(userId: string): Promise<RingkasTryout[]> {
  const rows = await db
    .select({
      id: t.id,
      dibuat: t.dibuat,
      bebas: t.bebas,
      subtes: sql<string[]>`(select coalesce(array_agg(distinct ${b.subtes}), '{}') from ${b} where ${b.latihanId} = ${t.id})`,
      soalTotal: sql<number>`(select coalesce(sum(${b.jumlah}), 0)::int from ${b} where ${b.latihanId} = ${t.id})`,
      soalTersusun: sql<number>`(select coalesce(sum(jsonb_array_length(${b.soal})), 0)::int from ${b} where ${b.latihanId} = ${t.id} and ${b.soal} is not null)`,
    })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(desc(t.dibuat))
  if (rows.length === 0) return []
  const semua = await db
    .select({ latihanId: p.latihanId, ke: p.ke, mulai: p.mulai, selesai: p.selesai, skor: p.skor })
    .from(p)
    .where(inArray(p.latihanId, rows.map((r) => r.id)))
    .orderBy(asc(p.ke))
  return rows.map(({ subtes, bebas, ...r }) => ({
    ...r,
    cakupan: cakupanDari(subtes, bebas),
    dibuat: r.dibuat.toISOString(),
    percobaan: semua
      .filter((x) => x.latihanId === r.id)
      .map((x) => ({ ke: x.ke, mulai: x.mulai.toISOString(), selesai: iso(x.selesai), skor: x.skor as HasilSubtes[] | null })),
  }))
}

export async function ambilTryout(userId: string, id: string): Promise<Tryout | null> {
  const [row] = await db.select().from(t).where(and(eq(t.id, id), eq(t.userId, userId)))
  if (!row) return null
  const [bagian, percobaan] = await Promise.all([
    db.select().from(b).where(eq(b.latihanId, id)).orderBy(asc(b.urutan)),
    db.select(kolomPercobaan).from(p).where(eq(p.latihanId, id)).orderBy(asc(p.ke)),
  ])
  return {
    id: row.id,
    dibuat: row.dibuat.toISOString(),
    cakupan: cakupanDari(bagian.map((x) => x.subtes), row.bebas),
    durasiMenit: row.durasiMenit,
    percobaan: percobaan.map(kePercobaan),
    bagian: bagian.map((x) => ({
      urutan: x.urutan,
      subtes: x.subtes as Subtes,
      topik: x.topik,
      jumlah: x.jumlah,
      // Soal lama menyimpan petunjuk sebagai satu kalimat.
      soal: (x.soal as Soal[] | null)?.map((s) => ({ ...s, petunjuk: bacaPetunjuk(s.petunjuk) })) ?? null,
      galat: x.galat,
      menyusun: !x.soal && x.diklaim != null && Date.now() - x.diklaim.getTime() < KLAIM_BASI_MENIT * 60_000,
    })),
  }
}

const klaimSegar = sql`${b.diklaim} > now() - make_interval(mins => ${KLAIM_BASI_MENIT})`

/** Tryout ini milik pengguna itu. */
export async function tryoutMilik(userId: string, id: string): Promise<boolean> {
  const rows = await db.select({ id: t.id }).from(t).where(and(eq(t.id, id), eq(t.userId, userId)))
  return rows.length > 0
}

/**
 * Pekerja latar mengambil satu bagian yang belum tersusun, belum gagal, dan tidak sedang disusun
 * pekerja lain (atau klaimnya sudah basi). SKIP LOCKED membuat pekerja yang berlomba mengambil
 * bagian yang berbeda. Null bila tidak ada lagi yang perlu disusun.
 */
export async function klaimBagianBerikut(id: string): Promise<{ urutan: number; subtes: Subtes; topik: string; jumlah: number } | null> {
  const { rows } = await db.execute<{ urutan: number; subtes: Subtes; topik: string; jumlah: number }>(sql`
    update ${b} set diklaim = now()
    where latihan_id = ${id} and urutan = (
      select urutan from ${b}
      where latihan_id = ${id} and soal is null and galat is null
        and (diklaim is null or diklaim < now() - make_interval(mins => ${KLAIM_BASI_MENIT}))
      order by urutan
      limit 1
      for update skip locked
    )
    returning urutan, subtes, topik, jumlah`)
  return rows[0] ?? null
}

/**
 * Berapa pekerja baru yang perlu dijalankan supaya paling banyak `paralel` bagian disusun bersamaan.
 * `ulangGagal` mengembalikan bagian yang gagal ke antrean lebih dulu.
 */
export async function pekerjaDibutuhkan(id: string, paralel: number, ulangGagal: boolean): Promise<number> {
  if (ulangGagal) await db.update(b).set({ galat: null }).where(and(eq(b.latihanId, id), isNull(b.soal), isNotNull(b.galat)))
  const [n] = await db
    .select({
      antre: sql<number>`count(*) filter (where ${b.galat} is null and not coalesce(${klaimSegar}, false))::int`,
      jalan: sql<number>`count(*) filter (where coalesce(${klaimSegar}, false))::int`,
    })
    .from(b)
    .where(and(eq(b.latihanId, id), isNull(b.soal)))
  return Math.max(0, Math.min(n.antre, paralel - n.jalan))
}

export async function simpanSoalBagian(id: string, urutan: number, soal: Soal[]) {
  await db.update(b).set({ soal, diklaim: null, galat: null }).where(and(eq(b.latihanId, id), eq(b.urutan, urutan)))
}

export async function gagalBagian(id: string, urutan: number, galat: string) {
  await db.update(b).set({ diklaim: null, galat: galat.slice(0, 500) }).where(and(eq(b.latihanId, id), eq(b.urutan, urutan)))
}

export type Ubahan =
  | { jenis: "mulai" }
  | { jenis: "jawab"; ke: number; jawaban: unknown }
  | { jenis: "selesai"; ke: number }

/**
 * Perubahan oleh pengguna, semuanya aman diulang.
 *  - "mulai" membuka percobaan baru setelah semua soal tersusun, untuk pertama kali maupun
 *    untuk mengulang. Bila masih ada percobaan yang terbuka, percobaan itu yang dipakai.
 *  - "jawab" dan "selesai" menyebut nomor percobaannya, jadi kiriman yang terlambat dari
 *    percobaan lama tidak bisa mengubah percobaan yang lebih baru.
 */
export async function ubahTryout(userId: string, id: string, u: Ubahan): Promise<Tryout | "tidak-ada" | "ditolak"> {
  const tryout = await ambilTryout(userId, id)
  if (!tryout) return "tidak-ada"
  const terakhir = tryout.percobaan.at(-1)

  if (u.jenis === "mulai") {
    if (tryout.bagian.some((x) => !x.soal)) return "ditolak"
    if (terakhir && !terakhir.selesai) {
      if (Date.now() <= batasWaktu(terakhir, tryout.durasiMenit) + TENGGANG_MS) return tryout
      await tutup(tryout, terakhir)
    }
    // Kunci utama (latihan_id, ke): bila dua permintaan berlomba, hanya satu yang menambah baris.
    await db
      .insert(p)
      .values({ latihanId: id, ke: (terakhir?.ke ?? 0) + 1 })
      .onConflictDoNothing()
  } else {
    const percobaan = tryout.percobaan.find((x) => x.ke === u.ke)
    if (!percobaan) return "ditolak"
    if (u.jenis === "jawab") {
      const jawaban = Jawaban.safeParse(u.jawaban)
      if (!jawaban.success || percobaan.selesai) return "ditolak"
      if (Date.now() > batasWaktu(percobaan, tryout.durasiMenit) + TENGGANG_MS) return "ditolak"
      await db.update(p).set({ jawaban: jawaban.data }).where(and(eq(p.latihanId, id), eq(p.ke, u.ke), isNull(p.selesai)))
    } else if (!percobaan.selesai) {
      await tutup(tryout, percobaan)
    }
  }
  return (await ambilTryout(userId, id)) ?? "tidak-ada"
}

/**
 * Petunjuk satu soal untuk percobaan yang sedang berjalan. Petunjuk yang pernah disusun dipakai
 * lagi; bila belum ada, `susun` dipanggil dan hasilnya disimpan di soalnya. Pemakaiannya dicatat
 * di percobaan itu, sekali saja walau diminta berulang.
 */
export async function mintaPetunjuk(
  userId: string,
  id: string,
  ke: number,
  kunci: string,
  susun: (s: Soal) => Promise<Petunjuk>,
): Promise<{ petunjuk: Petunjuk; dipakai: string[] } | "tidak-ada" | "ditolak"> {
  const tryout = await ambilTryout(userId, id)
  if (!tryout) return "tidak-ada"
  const percobaan = tryout.percobaan.find((x) => x.ke === ke)
  const [urutan, idx] = kunci.split(":").map(Number)
  const s = tryout.bagian.find((x) => x.urutan === urutan)?.soal?.[idx]
  if (!percobaan || percobaan.selesai || !s) return "ditolak"
  if (Date.now() > batasWaktu(percobaan, tryout.durasiMenit) + TENGGANG_MS) return "ditolak"

  let petunjuk = s.petunjuk
  if (!petunjuk) {
    petunjuk = await susun(s)
    await db
      .update(b)
      .set({ soal: sql`jsonb_set(${b.soal}, array[${String(idx)}, 'petunjuk'], ${JSON.stringify(petunjuk)}::jsonb)` })
      .where(and(eq(b.latihanId, id), eq(b.urutan, urutan)))
  }
  const [baris] = await db
    .update(p)
    .set({ petunjuk: sql`case when ${p.petunjuk} ? ${kunci} then ${p.petunjuk} else ${p.petunjuk} || jsonb_build_array(${kunci}::text) end` })
    .where(and(eq(p.latihanId, id), eq(p.ke, ke), isNull(p.selesai)))
    .returning({ petunjuk: p.petunjuk })
  if (!baris) return "ditolak"
  return { petunjuk, dipakai: baris.petunjuk as string[] }
}

const milikPengguna = (userId: string, id: string) =>
  sql`exists (select 1 from ${t} where ${t.id} = ${id} and ${t.userId} = ${userId})`

/** Coretan semua soal satu percobaan, atau null bila percobaan itu bukan milik pengguna. */
export async function ambilCoretan(userId: string, id: string, ke: number): Promise<Coretan | null> {
  const [baris] = await db
    .select({ coretan: p.coretan })
    .from(p)
    .where(and(eq(p.latihanId, id), eq(p.ke, ke), milikPengguna(userId, id)))
  return baris ? (baris.coretan as Coretan) : null
}

/**
 * Mengganti coretan satu soal; papan kosong menghapus kuncinya. Boleh saat percobaan berjalan
 * maupun sesudahnya, karena coretan tidak dinilai. Satu pernyataan memeriksa pemilik dan bahwa
 * soalnya ada, jadi hasilnya sama berapa kali pun dikirim. False bila percobaan atau soal tidak ada.
 */
export async function simpanCoretan(userId: string, id: string, ke: number, kunci: string, papan: Papan): Promise<boolean> {
  const [urutan, idx] = kunci.split(":").map(Number)
  const baru =
    papan.length === 0
      ? sql`${p.coretan} - ${kunci}::text`
      : sql`jsonb_set(${p.coretan}, array[${kunci}::text], ${JSON.stringify(papan)}::jsonb)`
  const diubah = await db
    .update(p)
    .set({ coretan: baru })
    .where(
      and(
        eq(p.latihanId, id),
        eq(p.ke, ke),
        milikPengguna(userId, id),
        sql`exists (select 1 from ${b} where ${b.latihanId} = ${id} and ${b.urutan} = ${urutan} and jsonb_array_length(${b.soal}) > ${idx})`,
      ),
    )
    .returning({ ke: p.ke })
  return diubah.length > 0
}

/**
 * Ringkasan AI satu percobaan yang sudah selesai. Yang sudah tersimpan dipakai lagi; bila belum,
 * `susun` dipanggil (di sana jatah AI dipakai) dan hasilnya hanya ditulis bila kolomnya masih
 * kosong. Bila dua permintaan berlomba, keduanya mengembalikan ringkasan yang tersimpan.
 */
export async function mintaRingkasan(
  userId: string,
  id: string,
  ke: number,
  susun: (tryout: Tryout, percobaan: Percobaan) => Promise<Ringkasan>,
): Promise<Ringkasan | "tidak-ada" | "ditolak"> {
  const tryout = await ambilTryout(userId, id)
  if (!tryout) return "tidak-ada"
  const percobaan = tryout.percobaan.find((x) => x.ke === ke)
  if (!percobaan?.selesai || !percobaan.skor) return "ditolak"
  if (percobaan.ringkasan) return percobaan.ringkasan

  const ringkasan = await susun(tryout, percobaan)
  const [ditulis] = await db
    .update(p)
    .set({ ringkasan })
    .where(and(eq(p.latihanId, id), eq(p.ke, ke), isNull(p.ringkasan)))
    .returning({ ringkasan: p.ringkasan })
  if (ditulis) return ditulis.ringkasan as Ringkasan
  const [ada] = await db
    .select({ ringkasan: p.ringkasan })
    .from(p)
    .where(and(eq(p.latihanId, id), eq(p.ke, ke), isNotNull(p.ringkasan)))
  return (ada?.ringkasan as Ringkasan | undefined) ?? ringkasan
}

/** Menilai percobaan dari jawaban yang tersimpan dan menutupnya. */
async function tutup(tryout: Tryout, percobaan: Percobaan) {
  const { soal, jawaban, petunjuk } = ratakan(tryout.bagian, percobaan.jawaban, percobaan.petunjuk)
  await db
    .update(p)
    .set({ selesai: sql`now()`, skor: nilaiLatihan(soal, jawaban, petunjuk) })
    .where(and(eq(p.latihanId, tryout.id), eq(p.ke, percobaan.ke), isNull(p.selesai)))
}

/** Satu soal dari percobaan milik pengguna yang sudah selesai, untuk dibahas AI. Null bila tidak ada atau belum selesai. */
export async function soalUntukAi(userId: string, id: string, ke: number, kunci: string): Promise<SoalUntukAi | null> {
  const tryout = await ambilTryout(userId, id)
  const percobaan = tryout?.percobaan.find((x) => x.ke === ke)
  if (!tryout || !percobaan?.selesai) return null
  const [urutan, idx] = kunci.split(":").map(Number)
  const soal = tryout.bagian.find((x) => x.urutan === urutan)?.soal?.[idx]
  if (!soal) return null
  return { soal, jawaban: percobaan.jawaban[kunci] ?? null, pakaiPetunjuk: percobaan.petunjuk.includes(kunci) }
}

export async function hapusTryout(userId: string, id: string) {
  await db.delete(t).where(and(eq(t.id, id), eq(t.userId, userId)))
}

/**
 * Nilai tiap soal dari percobaan pertama semua tryout yang sudah dinilai, sama seperti grafik
 * progres. Nilai pilihan dibaca di Postgres, jadi teks soal dan pembahasan tidak ikut dikirim.
 */
export async function butirSemuaTryout(userId: string): Promise<ButirNilai[]> {
  const { rows } = await db.execute<{ subtes: Subtes; topik: string; nilai: number }>(sql`
    select ${b.subtes} as subtes, ${b.topik} as topik,
      coalesce((s.elem -> 'pilihan' -> ((${p.jawaban} ->> (${b.urutan} || ':' || (s.idx - 1)))::int) ->> 'nilai')::float, 0)
        * case when ${p.petunjuk} ? (${b.urutan} || ':' || (s.idx - 1)) then 0.5 else 1 end as nilai
    from ${t}
    join ${p} on ${p.latihanId} = ${t.id} and ${p.ke} = 1 and ${p.selesai} is not null
    join ${b} on ${b.latihanId} = ${t.id} and ${b.soal} is not null
    cross join lateral jsonb_array_elements(${b.soal}) with ordinality as s(elem, idx)
    where ${t.userId} = ${userId}`)
  return rows.map((r) => ({ subtes: r.subtes, topik: r.topik, nilai: Number(r.nilai) }))
}
