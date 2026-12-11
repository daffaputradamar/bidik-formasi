// Memperbarui jumlah pelamar CPNS per instansi dari BKN ke tabel pelamar_snapshot.
//   pnpm pelamar            cari, periksa, lalu simpan bila ada cuplikan baru
//   pnpm pelamar --dry-run  cari dan periksa saja, tanpa menulis ke database
// Claude mencari tabel terbaru BKN di internet (berita yang mengutip BKN), lalu tabel itu diubah menjadi JSON.
// Cuplikan hanya disimpan bila lolos periksaSnapshot: semua instansi ada dengan nama persis, jumlah baris sama
// dengan total BKN, dan lebih baru dari yang tersimpan. Aman diulang: cuplikan yang sama tidak disimpan dua kali.
import "dotenv/config"
import Anthropic from "@anthropic-ai/sdk"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { db, schema } from "../src/db"
import { snapshotTerbaru } from "../src/lib/data"
import { EVENT_PELAMAR, jumlahkan, periksaSnapshot, type SnapshotPelamar } from "../src/lib/pelamar"

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"
const KERING = process.argv.includes("--dry-run")

const Temuan = z.object({
  ditemukan: z.boolean().describe("false bila tidak ada tabel BKN yang lebih baru dari cuplikan tersimpan"),
  waktu: z.string().describe("Batas data BKN sebagai ISO 8601 dengan zona +07:00, mis. 2026-12-08T09:30:00+07:00"),
  per: z.string().describe("Label batas data seperti tertulis, mis. '8 Desember 2026 pukul 09.30 WIB'"),
  sumberNama: z.string().describe("Nama media atau akun sumber tabel, mis. 'CNN Indonesia, mengutip BKN'"),
  sumberUrl: z.string().describe("URL halaman sumber tabel"),
  totalPelamar: z.number().int().describe("Total pelamar nasional yang diumumkan BKN"),
  totalSubmit: z.number().int().describe("Total submit nasional yang diumumkan BKN"),
  baris: z.array(z.object({ instansi: z.string(), pelamar: z.number().int(), submit: z.number().int() })),
})

const peringatan = (pesan: string) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${pesan}` : `PERINGATAN: ${pesan}`)

async function main() {
  const instansi = (
    await db
      .selectDistinct({ instansi: schema.formasi.instansi })
      .from(schema.formasi)
      .where(eq(schema.formasi.event, EVENT_PELAMAR))
  ).map((r) => r.instansi)
  const lama = await snapshotTerbaru(EVENT_PELAMAR)
  console.log(`Cuplikan tersimpan: ${lama ? `${lama.per}, ${lama.total.pelamar} pelamar` : "belum ada"}. Instansi di data: ${instansi.length}.`)

  const client = new Anthropic()
  const riset = await client.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 8 }],
    messages: [
      {
        role: "user",
        content: `Cari tabel resmi BKN "Jumlah Pelamar dan Submit Per Instansi" untuk ${EVENT_PELAMAR} (CPNS 2026) yang PALING BARU.
Cuplikan yang sudah kami simpan: ${lama ? `per ${lama.per}, total ${lama.total.pelamar} pelamar dan ${lama.total.submit} submit` : "belum ada"}.

Aturan:
- Hanya angka yang diumumkan BKN (unggahan BKN atau berita yang mengutip tabel BKN). Jangan menghitung, memperkirakan atau mengisi sendiri.
- Butuh SEMUA baris tabel (setiap instansi dengan angka pelamar dan submit), total nasional pelamar dan submit, serta tanggal dan jam batas datanya.
- Bila tidak ada tabel yang lebih baru dari cuplikan tersimpan, atau tabelnya tidak lengkap, katakan "TIDAK ADA TABEL BARU" dan berhenti.
- Tulis hasilnya sebagai teks: batas data, URL sumber, total, lalu tabel baris demi baris persis seperti sumbernya.`,
      },
    ],
  })
  const teks = riset.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n")
  if (/TIDAK ADA TABEL BARU/i.test(teks)) {
    console.log("Tidak ada tabel BKN yang lebih baru. Selesai tanpa perubahan.")
    return
  }

  const urai = await client.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    output_config: { effort: "low", format: zodOutputFormat(Temuan) },
    messages: [
      {
        role: "user",
        content: `Ubah hasil riset di bawah menjadi JSON. Salin angka apa adanya. Untuk "instansi", pakai nama PERSIS dari daftar berikut bila maksudnya instansi yang sama (mis. "Kemenhut" = "Kementerian Kehutanan"); bila tidak ada padanannya, tulis nama dari sumber apa adanya.

Daftar nama instansi:
${instansi.map((n) => `- ${n}`).join("\n")}

<hasil_riset>
${teks}
</hasil_riset>`,
      },
    ],
  })
  const t = urai.parsed_output
  if (!t) throw new Error(`Hasil riset tidak bisa diurai (stop_reason ${urai.stop_reason}).`)
  if (!t.ditemukan) {
    console.log("Tidak ada tabel BKN yang lebih baru. Selesai tanpa perubahan.")
    return
  }

  const baru: SnapshotPelamar = {
    event: EVENT_PELAMAR,
    waktu: t.waktu,
    per: t.per,
    sumber: { nama: t.sumberNama, url: t.sumberUrl },
    perInstansi: Object.fromEntries(t.baris.map((b) => [b.instansi, { pelamar: b.pelamar, submit: b.submit }])),
    total: { pelamar: t.totalPelamar, submit: t.totalSubmit },
  }
  const salah = periksaSnapshot(baru, instansi, lama)
  console.log(`Ditemukan: per ${baru.per}, ${baru.total.pelamar} pelamar, ${t.baris.length} baris, sumber ${baru.sumber.url}`)
  if (t.baris.length !== Object.keys(baru.perInstansi).length) salah.push("ada nama instansi ganda di tabel")
  if (salah.length) {
    peringatan(`Cuplikan per ${baru.per} tidak disimpan: ${salah.join("; ")}`)
    return
  }

  const jumlah = jumlahkan(baru.perInstansi)
  if (KERING) {
    console.log(`--dry-run: lolos pemeriksaan (${jumlah.pelamar} pelamar, ${jumlah.submit} submit), tidak disimpan.`)
    return
  }
  const simpan = await db
    .insert(schema.pelamarSnapshot)
    .values({
      event: baru.event,
      waktu: new Date(baru.waktu),
      per: baru.per,
      sumberNama: baru.sumber.nama,
      sumberUrl: baru.sumber.url,
      perInstansi: baru.perInstansi,
      totalPelamar: baru.total.pelamar,
      totalSubmit: baru.total.submit,
    })
    .onConflictDoNothing()
    .returning({ id: schema.pelamarSnapshot.id })
  console.log(simpan.length ? `Tersimpan cuplikan #${simpan[0].id} per ${baru.per}.` : "Cuplikan ini sudah tersimpan sebelumnya.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => process.exit())
