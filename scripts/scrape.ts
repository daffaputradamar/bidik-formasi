// Mengambil seluruh formasi dari API publik portal SSCASN dan menyimpannya ke Postgres.
//   pnpm scrape
// Aman dijalankan berulang: baris di-upsert, formasi yang sudah hilang dari portal dihapus.
import "dotenv/config"
import { getTableColumns, notInArray, sql } from "drizzle-orm"
import { db, schema } from "../src/db"

const API = "https://api-rekrutmen.bkn.go.id/portal/api"
const SOURCE = `${API}/spf`
const HEADERS = {
  "User-Agent": "Mozilla/5.0",
  Origin: "https://sscasn.bkn.go.id",
  Referer: "https://sscasn.bkn.go.id/",
}

interface Mentah {
  id: string
  nama_event: string
  instansi: string
  jenis_pengadaan: string
  jenis_formasi: string
  jabatan_kode: string
  nama_jabatan: string
  group_pendidikan: string | null
  nama_pendidikan: string | null
  lokasi_formasi: string | null
  is_disabilitas: string | null
  jumlah: number
  usia_min: number | null
  usia_max: number | null
  jobdesc: string | null
  penghasilan_min: number | null
  penghasilan_max: number | null
  is_butuh_str: number | string | null
  persyaratan: { id: string; nama: string; mandatory: number }[] | null
}

const pecah = (s: string | null) =>
  (s ?? "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)

/** GET ke API portal; gagal keras bila balasannya bukan daftar data yang berisi. */
async function ambil<T>(url: string): Promise<T[]> {
  const res = await fetch(url, { headers: HEADERS })
  if (!res.ok) throw new Error(`SSCASN API ${url} membalas ${res.status}`)
  const json = (await res.json()) as { error: boolean; message?: string; data: T[] }
  if (json.error !== false || !Array.isArray(json.data) || json.data.length === 0) {
    throw new Error(`Respons tidak terduga dari ${url}: ${json.message ?? "tanpa data"}`)
  }
  return json.data
}

async function main() {
  // Sejak Desember 2026 portal memisahkan formasi per seleksi (event): /spf/<event_id>.
  // Semua seleksi diambil; bila satu saja gagal, tidak ada yang ditulis, supaya formasi seleksi
  // itu tidak ikut terhapus sebagai "sudah hilang dari portal".
  const events = await ambil<{ event_id: string; nama_event: string }>(`${API}/event`)
  const data: Mentah[] = []
  for (const e of events) {
    const rows = await ambil<Mentah>(`${SOURCE}/${e.event_id}`)
    console.log(`${e.nama_event}: ${rows.length} formasi`)
    data.push(...rows)
  }

  const syarat = new Map<string, typeof schema.persyaratan.$inferInsert>()
  const baris: (typeof schema.formasi.$inferInsert)[] = data.map((r) => {
    for (const p of r.persyaratan ?? []) {
      if (!syarat.has(p.id)) syarat.set(p.id, { id: p.id, nama: p.nama, wajib: p.mandatory === 1 })
    }
    const bagian = pecah(r.lokasi_formasi)
    return {
      id: r.id,
      event: r.nama_event,
      instansi: r.instansi,
      pengadaan: r.jenis_pengadaan,
      jenis: r.jenis_formasi,
      jabatanKode: r.jabatan_kode,
      jabatan: r.nama_jabatan,
      jenjang: pecah(r.group_pendidikan),
      pendidikan: [...new Set(pecah(r.nama_pendidikan))],
      lokasi: r.lokasi_formasi ?? "",
      // Bagian pertama biasanya nama instansi; sisanya satuan kerja sampai unit terkecil.
      unit: bagian.length > 1 ? bagian.slice(1).join(" › ") : bagian[0] ?? "",
      disabilitas: r.is_disabilitas === "1",
      jumlah: Number(r.jumlah) || 0,
      usiaMin: r.usia_min,
      usiaMax: r.usia_max,
      jobdesc: r.jobdesc,
      gajiMin: r.penghasilan_min,
      gajiMax: r.penghasilan_max,
      butuhStr: r.is_butuh_str === 1 || r.is_butuh_str === "1",
      syarat: (r.persyaratan ?? []).map((p) => p.id),
    }
  })

  // Timpa semua kolom selain id saat baris sudah ada.
  const timpa = <T extends Record<string, { name: string }>>(kolom: T) =>
    Object.fromEntries(
      Object.entries(kolom)
        .filter(([k]) => k !== "id")
        .map(([k, c]) => [k, sql.raw(`excluded."${c.name}"`)]),
    )

  await db.transaction(async (tx) => {
    const daftarSyarat = [...syarat.values()]
    for (let i = 0; i < daftarSyarat.length; i += 500) {
      await tx
        .insert(schema.persyaratan)
        .values(daftarSyarat.slice(i, i + 500))
        .onConflictDoUpdate({
          target: schema.persyaratan.id,
          set: timpa({ nama: schema.persyaratan.nama, wajib: schema.persyaratan.wajib }),
        })
    }

    const kolomFormasi = getTableColumns(schema.formasi)
    for (let i = 0; i < baris.length; i += 500) {
      await tx
        .insert(schema.formasi)
        .values(baris.slice(i, i + 500))
        .onConflictDoUpdate({ target: schema.formasi.id, set: timpa(kolomFormasi) })
    }

    const hapus = await tx
      .delete(schema.formasi)
      .where(notInArray(schema.formasi.id, baris.map((b) => b.id)))
      .returning({ id: schema.formasi.id })
    if (hapus.length) console.log(`${hapus.length} formasi lama dihapus (sudah tidak ada di portal).`)

    await tx.insert(schema.sinkronisasi).values({
      sumber: SOURCE,
      totalFormasi: baris.length,
      totalKebutuhan: baris.reduce((a, b) => a + b.jumlah, 0),
      totalInstansi: new Set(baris.map((b) => b.instansi)).size,
    })
  })

  console.log(`OK: ${baris.length} formasi dan ${syarat.size} jenis persyaratan tersimpan di database.`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Scrape gagal:", e)
    process.exit(1)
  })
