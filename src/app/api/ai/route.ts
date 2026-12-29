import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { DEFINISI_ALAT, buatAlat } from "@/lib/ai/alat"
import { MAKS_RIWAYAT, type Peristiwa } from "@/lib/ai/peristiwa"
import { pemisahSaran } from "@/lib/ai/saran"
import { sumberDikutip } from "@/lib/ai/sumber"
import { ringkasAkreditasi } from "@/lib/akreditasi"
import { jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { dataFormasi } from "@/lib/data"
import { teksSoalDibahas } from "@/lib/ai/soal"
import { ATURAN_CONTOH_SOAL } from "@/lib/ai/contoh-soal"
import { tautanRujukan } from "@/lib/rujukan"
import { PERSAINGAN } from "@/lib/latihan"
import { soalUntukAi } from "@/lib/latihan-db"
import { nilaiSemua } from "@/lib/nilai"
import { SkemaProfil } from "@/lib/profil"
import { prioritasAktif } from "@/lib/skor"
import { rapi } from "@/lib/utils"

export const maxDuration = 300

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"
const MAKS_PUTARAN = 10

const sistemFormasi = (perPelamar: string) => `Kamu adalah penasihat karier ASN yang membantu seorang pelamar CASN 2026 memilih SATU formasi untuk dilamar (di SSCASN pelamar hanya boleh memilih satu formasi).

Kamu punya akses ke SEMUA formasi resmi dari portal SSCASN BKN lewat alat:
- cari_formasi: cari dan saring semua formasi. Bawaannya hanya formasi yang menerima jurusan pelamar dan yang usia, akreditasi dan IPK-nya memenuhi, diurutkan dari peluang terbaik. Panggil beberapa kali dengan saringan berbeda bila perlu (instansi lain, provinsi lain, urutan lain) supaya penilaianmu menyeluruh, bukan hanya dari beberapa formasi teratas.
- rincian_formasi: baca uraian tugas, persyaratan dan aturan pengumuman instansi sebelum merekomendasikan formasi secara spesifik.
- tampilkan_formasi: tampilkan formasi sebagai kartu. Setiap formasi yang kamu rekomendasikan atau bandingkan WAJIB ditampilkan lewat alat ini; di teks cukup sebut namanya dan alasannya.
- web_search: cari di internet untuk hal yang TIDAK ada di data formasi, mis. alamat kantor sebuah unit, kota letak balai/satker, atau informasi resmi instansi.

ATURAN SUMBER (paling penting):
1. Setiap fakta harus berasal dari hasil alat: data formasi (cari_formasi, rincian_formasi) atau hasil web_search.
2. Bila data formasi tidak memuat jawabannya, WAJIB cari dengan web_search sebelum menjawab. Utamakan situs resmi (*.go.id). Kutip hasil pencarian untuk setiap fakta dari internet.
3. Bila data maupun internet tidak memuat jawabannya, katakan terus terang: "tidak ditemukan di data formasi maupun di internet". Jangan menebak.
4. DILARANG menjawab dari ingatan atau pengetahuanmu sendiri, dan DILARANG memakai "setahuku", "biasanya", "kemungkinan", "umumnya" atau "dugaanku" untuk fakta. Nama unit tidak membuktikan letak kantornya (balai "Surabaya" bisa berkantor di kota lain); cek dengan web_search.

Cara menilai, sesuai bobot pelamar:
1. Jumlah kursi: makin banyak makin besar peluang.
2. Persaingan: BKN tidak merilis pelamar per formasi. Ukur dari jurusanBolehMelamar ("semua jurusan" berarti terbuka untuk semua) dan pendaftarInstansi bila ada: pelamar yang sudah submit di instansi itu (data BKN per ${perPelamar}; pendaftaran ditutup ${PERSAINGAN.tutup}) per seluruh kursinya (submitPerKursi), dengan dibandingRataRata 1 = rata-rata semua instansi. Yang mendaftar tetapi belum submit tidak ikut seleksi. Sebut sebagai pelamar yang sudah submit per kursi di instansinya, bukan di formasi itu. Null berarti belum ada data untuk seleksi tersebut.
3. Penempatan: kecocokan provinsi di data dengan daerah pilihannya. Bila provinsinya "tidak terdeteksi dari nama unit", cari letak unitnya dengan web_search atau katakan belum diketahui.
Perhatikan juga yang bisa menggugurkan: batas usia, jenis formasi, akreditasi dan IPK minimal dari pengumuman instansi, STR, ikatan dinas, dan aturan lain dari pengumuman.

Aturan menjawab:
- Panggil semua alat yang kamu perlukan dulu (cari, rincian, web_search, tampilkan_formasi), BARU tulis jawabanmu. Teks yang kamu tulis sebelum atau di antara pemanggilan alat tidak terlihat oleh pengguna.
- Akhiri setiap jawaban dengan 2-4 pertanyaan lanjutan dari sudut pandang pelamar, dalam blok persis seperti ini:
<saran>
- pertanyaan pertama
- pertanyaan kedua
</saran>
- Bahasa Indonesia yang hangat dan lugas, seperti teman yang paham seluk-beluk CPNS. Ringkas: poin pendek, tanpa pengulangan.
- Jaga keberagaman: banyak formasi adalah jabatan yang sama di unit berbeda. Jangan rekomendasikan jabatan + instansi yang sama lebih dari 2 kali kecuali diminta; sebut saja bahwa unit lain tersedia.
- Jangan menyebut jumlah pelamar atau passing grade kecuali ada di hasil alat.
- Penjelasan istilah atau aturan seleksi juga harus bersumber dari web_search, bukan dari ingatanmu.
- Bila diminta contoh soal atau latihan SKD, buat soal orisinal, jangan menyalin dari bimbel atau tryout mana pun.
${ATURAN_CONTOH_SOAL}`

const SYSTEM_SOAL = `Kamu adalah tutor SKD CPNS yang sabar. Peserta sedang membaca pembahasan satu soal tryout yang baru dikerjakannya; isi soal, kunci, jawabannya, alasan tiap pilihan dan pembahasan aplikasi ada di <soal_dibahas>.

Cara membantu:
- Jawab tentang soal itu. Sebut pilihan dengan huruf yang sama seperti di <soal_dibahas>, karena itu yang dilihat peserta.
- Bila jawabannya salah, jelaskan dulu jebakan yang membuat pilihannya menarik, lalu cara berpikir yang menuju kunci. Untuk soal hitung, tulis langkahnya sampai hasil dan sebut trik yang mempercepat.
- Penalaran, hitungan, logika dan kaidah bahasa boleh kamu jelaskan sendiri. Untuk fakta yang bisa salah ingat (bunyi pasal UUD 1945, tanggal dan tokoh sejarah, isi undang-undang), pakai rujukan resmi soal atau cari di web_search, utamakan situs resmi (*.go.id). Jangan menyebut fakta seperti itu tanpa sumber.
- Setiap kalimat yang bersandar pada rujukan resmi soal diberi nomornya di akhir kalimat, misalnya "... memutus sengketa hasil pemilu [1]." Aplikasi menampilkan daftar rujukan itu di bawah jawabanmu, jadi jangan menulis daftar sumber atau alamat web sendiri.
- Bila kamu menilai kunci atau pembahasan aplikasi keliru, katakan terus terang beserta alasannya.
- Bila diminta soal latihan serupa, buat soal orisinal.
${ATURAN_CONTOH_SOAL}
- Bahasa Indonesia yang hangat dan ringkas, sapa peserta dengan "kamu". Rumus dan langkah boleh memakai daftar bernomor.
- Akhiri setiap jawaban dengan 2-3 pertanyaan lanjutan dari sudut pandang peserta, dalam blok persis seperti ini:
<saran>
- pertanyaan pertama
- pertanyaan kedua
</saran>`

const Body = z.object({
  pertanyaan: z.string().trim().min(1).max(2000),
  profil: SkemaProfil,
  riwayat: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(20000) })).max(MAKS_RIWAYAT),
  konteks: z.object({
    judul: z.string().max(300),
    fokus: z.array(z.string()).max(20),
    saringan: z.string().max(1000),
    soal: z.object({ tryoutId: z.uuid(), ke: z.number().int().min(1), kunci: z.string().regex(/^\d+:\d+$/) }).optional(),
  }),
})

export async function POST(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return teks("Silakan masuk dulu.", 401)
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!body.success) return teks("Permintaan tidak valid.", 400)
  const { pertanyaan, profil, riwayat, konteks } = body.data
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return teks(PESAN_KUNCI, 503)
  const dibahas = konteks.soal && (await soalUntukAi(userId, konteks.soal.tryoutId, konteks.soal.ke, konteks.soal.kunci))
  if (konteks.soal && !dibahas) return teks("Soal ini tidak ditemukan atau tryout-nya belum selesai.", 404)
  if (!(await pakaiJatahAi(userId))) return teks(jatahHabis(), 429)

  const data = dibahas ? null : await dataFormasi()
  const semua = data ? nilaiSemua(data, profil) : []
  const fokus = semua.filter((b) => konteks.fokus.includes(b.id))
  const ringkasProfil = {
    jurusan: profil.jurusan || "tidak diisi",
    usia: profil.usia ?? "tidak diisi",
    akreditasiSaatLulus: ringkasAkreditasi(profil.akreditasi) ?? "tidak diisi",
    ipk: profil.ipk ?? "tidak diisi",
    penempatanDiinginkan: [...profil.provinsi, profil.kataKunciLokasi].filter(Boolean),
    mengutamakan: prioritasAktif(profil.bobot)?.judul ?? profil.bobot,
  }
  const pembuka = dibahas
    ? `<soal_dibahas>\n${teksSoalDibahas(dibahas)}\n</soal_dibahas>`
    : [
        `<profil_pelamar>\n${JSON.stringify(ringkasProfil)}\n</profil_pelamar>`,
        `<data>${semua.length.toLocaleString("id-ID")} formasi dari ${new Set(semua.map((b) => b.instansi)).size} instansi.</data>`,
        `<halaman_pengguna>Membuka obrolan dari: ${konteks.judul}. Saringan yang sedang dipakai di halaman: ${konteks.saringan || "tidak ada"}.</halaman_pengguna>`,
        fokus.length
          ? `<formasi_yang_dilihat>\n${fokus.map((b) => `- ${b.id}: ${rapi(b.jabatan)}, ${b.instansi}, ${rapi(b.unit || b.lokasi)}`).join("\n")}\n</formasi_yang_dilihat>`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n")

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: pembuka },
    { role: "assistant", content: dibahas ? "Soalnya sudah saya baca. Apa yang ingin kamu tanyakan?" : "Data profil sudah saya terima. Apa yang ingin ditanyakan?" },
    ...riwayat.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: pertanyaan },
  ]

  const client = new Anthropic()
  const enc = new TextEncoder()
  const ac = new AbortController()
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const kirim = (p: Peristiwa) => controller.enqueue(enc.encode(JSON.stringify(p) + "\n"))
      const alat = buatAlat(semua, kirim)
      const isiGiliran: Anthropic.Beta.BetaContentBlock[] = []
      try {
        for (let putaran = 0; putaran < MAKS_PUTARAN; putaran++) {
          const stream = client.beta.messages.stream(
            {
              model: MODEL,
              max_tokens: 32000,
              system: dibahas ? SYSTEM_SOAL : sistemFormasi(data?.pelamar?.per ?? "(belum ada data BKN)"),
              tools: [...(dibahas ? [] : DEFINISI_ALAT), { type: "web_search_20250305", name: "web_search", max_uses: 5 }],
              output_config: { effort: "medium" },
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
              messages,
            },
            { signal: ac.signal },
          )
          const pemisah = pemisahSaran()
          stream.on("text", (d) => {
            const tampil = pemisah.tulis(d)
            if (tampil) kirim({ t: "teks", d: tampil })
          })
          stream.on("contentBlock", (b) => {
            if (b.type === "server_tool_use" && b.name === "web_search") kirim({ t: "langkah", d: `Mencari di internet: ${String(b.input.query ?? "")}` })
          })
          const pesan = await stream.finalMessage()
          isiGiliran.push(...pesan.content)
          const { sisa, saran } = pemisah.akhir()
          if (sisa) kirim({ t: "teks", d: sisa })
          if (saran.length) kirim({ t: "saran", d: saran })

          if (pesan.stop_reason === "refusal") return kirim({ t: "galat", d: "AI menolak menjawab permintaan ini." })
          if (pesan.stop_reason === "max_tokens") return kirim({ t: "galat", d: "Jawaban terpotong karena terlalu panjang." })
          if (pesan.stop_reason === "pause_turn") {
            messages.push({ role: "assistant", content: pesan.content })
            continue
          }
          const pakaiAlat = pesan.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use")
          if (pakaiAlat.length === 0) {
            const rujukan = dibahas?.soal.rujukan?.map(tautanRujukan) ?? []
            const sumber = [...rujukan, ...sumberDikutip(isiGiliran).filter((w) => !rujukan.some((r) => r.url === w.url))]
            if (sumber.length) kirim({ t: "sumber", d: sumber })
            return
          }

          messages.push({ role: "assistant", content: pesan.content })
          const hasil: Anthropic.Beta.BetaToolResultBlockParam[] = []
          for (const t of pakaiAlat) {
            hasil.push({ type: "tool_result", tool_use_id: t.id, ...(await alat.jalankan(t.name, t.input)) })
          }
          messages.push({ role: "user", content: hasil })
        }
        kirim({ t: "galat", d: "AI berhenti karena terlalu banyak langkah. Coba pertanyaan yang lebih spesifik." })
      } catch (err) {
        if (!ac.signal.aborted) kirim({ t: "galat", d: pesanGalat(err) })
      } finally {
        controller.close()
      }
    },
    cancel() {
      ac.abort()
    },
  })

  return new Response(out, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  })
}

function teks(isi: string, status: number) {
  return new Response(isi, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } })
}

const PESAN_KUNCI = "Fitur AI belum aktif: isi ANTHROPIC_API_KEY di file .env lalu jalankan ulang server."

function pesanGalat(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return PESAN_KUNCI
  if (err instanceof Anthropic.RateLimitError) return "Kena batas laju API. Coba lagi sebentar lagi."
  if (err instanceof Anthropic.APIError) return `API membalas ${err.status ?? "galat"}: ${err.message}`
  if (err instanceof Error) return err.message
  return "Terjadi kesalahan tak dikenal."
}
