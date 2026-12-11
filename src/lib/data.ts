import { desc, eq, inArray } from "drizzle-orm"
import { db, schema } from "@/db"
import { padatkan, urai } from "./payload"
import { EVENT_PELAMAR, SkemaSnapshot, type SnapshotPelamar } from "./pelamar"
import { syaratAkreditasi } from "./akreditasi"
import { tandaDari, urutkanTanda } from "./tanda"
import type { FormasiDetail, FormasiPayload, FormasiRaw, Meta } from "./types"

// Payload daftar (~9 ribu baris) disusun sekali per sinkronisasi lalu disimpan di memori.
let cache: { kunci: string; json: string } | null = null

export async function payloadJson(): Promise<string> {
  const [sinkron] = await db
    .select()
    .from(schema.sinkronisasi)
    .orderBy(desc(schema.sinkronisasi.id))
    .limit(1)
  if (!sinkron) throw new Error("Database masih kosong. Jalankan `pnpm scrape` dulu.")
  const pelamar = await snapshotTerbaru(EVENT_PELAMAR)
  // Id alone is not enough: a database restored or copied from elsewhere can reuse an id.
  // The applicant snapshot is part of the key, since it can change between formasi syncs.
  const kunci = `${sinkron.id}:${sinkron.diambil.toISOString()}:${pelamar?.waktu ?? "-"}`
  if (cache?.kunci === kunci) return cache.json

  const f = schema.formasi
  const rows = await db
    .select({
      id: f.id,
      event: f.event,
      instansi: f.instansi,
      pengadaan: f.pengadaan,
      jenis: f.jenis,
      jabatan: f.jabatan,
      jenjang: f.jenjang,
      pendidikan: f.pendidikan,
      lokasi: f.lokasi,
      jumlah: f.jumlah,
      usiaMin: f.usiaMin,
      usiaMax: f.usiaMax,
      gajiMin: f.gajiMin,
      gajiMax: f.gajiMax,
      syarat: f.syarat,
    })
    .from(f)

  const syarat = await db.select().from(schema.persyaratan)
  const tandaSyarat = new Map(syarat.map((s) => [s.id, tandaDari(s.nama)]))
  const namaSyarat = new Map(syarat.map((s) => [s.id, s.nama]))
  const sumber = rows.map(({ syarat, ...r }) => ({
    ...r,
    tanda: urutkanTanda(syarat.flatMap((id) => tandaSyarat.get(id) ?? [])),
    ak: syaratAkreditasi(syarat.map((id) => namaSyarat.get(id) ?? "")),
  }))

  const meta: Meta = {
    sumber: sinkron.sumber,
    diambil: sinkron.diambil.toISOString(),
    totalFormasi: sinkron.totalFormasi,
    totalKebutuhan: sinkron.totalKebutuhan,
    totalInstansi: sinkron.totalInstansi,
  }
  cache = { kunci, json: JSON.stringify(padatkan(meta, pelamar, sumber)) }
  return cache.json
}

async function lengkapi(rows: FormasiRaw[]): Promise<FormasiDetail[]> {
  const ids = [...new Set(rows.flatMap((r) => r.syarat))]
  const daftar = ids.length
    ? await db.select().from(schema.persyaratan).where(inArray(schema.persyaratan.id, ids))
    : []
  const peta = new Map(daftar.map((s) => [s.id, { nama: s.nama, wajib: s.wajib }]))
  return rows.map((r) => ({
    ...r,
    persyaratan: r.syarat.map((s) => peta.get(s)).filter((x) => x !== undefined),
  }))
}

export async function detail(id: string): Promise<FormasiDetail | null> {
  const [r] = await db.select().from(schema.formasi).where(eq(schema.formasi.id, id)).limit(1)
  return r ? (await lengkapi([r]))[0] : null
}

/** Detail banyak formasi sekaligus, urutannya mengikuti `ids`. */
export async function detailBanyak(ids: string[]): Promise<FormasiDetail[]> {
  if (ids.length === 0) return []
  const rows = await db.select().from(schema.formasi).where(inArray(schema.formasi.id, ids))
  const lengkap = new Map((await lengkapi(rows)).map((d) => [d.id, d]))
  return ids.map((id) => lengkap.get(id)).filter((d) => d !== undefined)
}

let cacheUrai: { json: string; data: FormasiPayload } | null = null

/** Daftar formasi yang sudah diurai, untuk dinilai di server (alat cari milik AI). */
export async function dataFormasi(): Promise<FormasiPayload> {
  const json = await payloadJson()
  if (cacheUrai?.json !== json) cacheUrai = { json, data: urai(JSON.parse(json)) }
  return cacheUrai.data
}

/** Cuplikan jumlah pelamar terbaru untuk satu seleksi, atau null bila belum ada. */
export async function snapshotTerbaru(event: string): Promise<SnapshotPelamar | null> {
  const t = schema.pelamarSnapshot
  const [r] = await db.select().from(t).where(eq(t.event, event)).orderBy(desc(t.waktu)).limit(1)
  if (!r) return null
  return SkemaSnapshot.parse({
    event: r.event,
    waktu: r.waktu.toISOString(),
    per: r.per,
    sumber: { nama: r.sumberNama, url: r.sumberUrl },
    perInstansi: r.perInstansi,
    total: { pelamar: r.totalPelamar, submit: r.totalSubmit },
  })
}
