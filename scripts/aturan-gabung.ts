// <folder> berisi satu subfolder per instansi dengan aturan.json (bentuk AturanInstansi)
// dan peng.txt (teks PDF pengumuman).
import "dotenv/config"
import fs from "node:fs"
import path from "node:path"
import { db, schema } from "../src/db"
import { AturanInstansi } from "../src/lib/aturan"

const rapat = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase()

async function main() {
  const akar = process.argv[2]
  if (!akar) throw new Error("Pakai: pnpm tsx scripts/aturan-gabung.ts <folder>")

  const baris = await db
    .selectDistinct({ i: schema.formasi.instansi, e: schema.formasi.event, j: schema.formasi.jabatan })
    .from(schema.formasi)
  const ada = new Set(baris.map((r) => `${r.i}|${r.e}`))
  const jabatanDi = (instansi: string) => baris.filter((r) => r.i === instansi).map((r) => r.j.toLowerCase())
  const hasil: AturanInstansi[] = []
  const salah: string[] = []

  for (const nama of fs.readdirSync(akar).sort()) {
    const berkas = path.join(akar, nama, "aturan.json")
    if (!fs.existsSync(berkas)) continue
    const cek = AturanInstansi.safeParse(JSON.parse(fs.readFileSync(berkas, "utf8")))
    if (!cek.success) {
      salah.push(`${nama}: bentuk tidak valid: ${cek.error.message}`)
      continue
    }
    const a = cek.data
    if (!ada.has(`${a.instansi}|${a.event}`)) salah.push(`${nama}: "${a.instansi}" / "${a.event}" tidak ada di database`)
    const teksPath = path.join(akar, nama, "peng.txt")
    const teks = fs.existsSync(teksPath) ? rapat(fs.readFileSync(teksPath, "utf8")) : ""
    for (const k of a.ketentuan) {
      if (k.jabatan && !jabatanDi(a.instansi).some((j) => j.includes(k.jabatan!.toLowerCase())))
        salah.push(`${nama}: jabatan "${k.jabatan}" tidak cocok dengan jabatan mana pun di portal`)
      if (!teks.includes(rapat(k.kutipan))) salah.push(`${nama}: kutipan tidak ditemukan di peng.txt: "${k.kutipan}"`)
    }
    hasil.push(a)
    console.log(`${a.status === "ditemukan" ? "✓" : "–"} ${a.instansi} (${a.event}): ${a.ketentuan.length} ketentuan`)
  }

  const kurang = [...ada].filter((k) => !hasil.some((a) => `${a.instansi}|${a.event}` === k))
  for (const k of kurang) console.log(`! belum ada data: ${k.replace("|", " / ")}`)
  if (salah.length) {
    console.error(salah.join("\n"))
    process.exitCode = 1
    return
  }
  hasil.sort((a, b) => a.instansi.localeCompare(b.instansi) || a.event.localeCompare(b.event))
  fs.writeFileSync("src/data/aturan-instansi.json", JSON.stringify(hasil, null, 2) + "\n")
  console.log(`Tersimpan ${hasil.length} instansi ke src/data/aturan-instansi.json`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => process.exit())
