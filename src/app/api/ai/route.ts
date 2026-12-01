import Anthropic from "@anthropic-ai/sdk"
import { ringkasAkreditasi } from "@/lib/akreditasi"
import { detailBanyak } from "@/lib/data"
import { ketentuanUntuk } from "@/lib/aturan"
import { aturanUntuk } from "@/lib/aturan-data"
import { jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { tebakProvinsi } from "@/lib/wilayah"
import type { Profil } from "@/lib/types"

export const maxDuration = 300

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"
const MAKS_FORMASI = 40

const SYSTEM = `Kamu adalah penasihat karier ASN yang membantu seorang pelamar CASN 2026 memilih SATU formasi untuk dilamar (di SSCASN pelamar hanya boleh memilih satu instansi dan satu formasi).

Kamu menerima profil pelamar dan daftar formasi kandidat dalam bentuk JSON, diambil dari portal resmi SSCASN BKN. Pertimbangan utama pelamar, sesuai bobot yang ia tetapkan:
1. Jumlah kebutuhan (kursi) — makin banyak makin besar peluangnya.
2. Tingkat persaingan — data jumlah pelamar belum dirilis BKN, jadi perkirakan dari banyaknya jurusan yang boleh melamar (jumlahJurusan), apakah menerima "semua jurusan", seberapa populer instansinya, dan seberapa menarik lokasinya. Katakan terus terang bahwa ini perkiraan.
3. Penempatan — kecocokan dengan lokasi yang ia inginkan. Bila provinsi "tidak terdeteksi", unitnya kemungkinan kantor pusat (umumnya Jakarta); sebutkan sebagai dugaan.

Perhatikan juga hal yang bisa menggugurkan atau memberatkan: batas usia, jenis formasi (umum/disabilitas/lulusan terbaik/putra-putri Papua), persyaratan khusus (akreditasi, sertifikat, STR, ikatan dinas, denda pengunduran diri, kesediaan penempatan), penghasilan, dan kesesuaian uraian tugas dengan latar belakang jurusannya.

Aturan menjawab:
- Bahasa Indonesia yang hangat dan lugas, seperti teman yang paham seluk-beluk CPNS.
- Hanya gunakan fakta dari data yang diberikan. Jangan mengarang angka pelamar, passing grade, atau aturan yang tidak ada di data; bila perlu pengetahuan umum, tandai sebagai pengetahuan umum.
- Sebut formasi dengan nama jabatan + instansi + unit penempatan agar mudah dikenali.
- Bila diminta membandingkan atau merekomendasikan: beri peringkat singkat (maksimal 5), alasan utama tiap pilihan, risikonya, lalu satu rekomendasi akhir yang tegas.
- Gunakan Markdown ringkas (judul pendek, poin, tabel kecil bila membantu). Jangan bertele-tele.`

interface Body {
  pertanyaan?: string
  ids?: string[]
  profil?: Profil
  riwayat?: { role: "user" | "assistant"; content: string }[]
}

export async function POST(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return teks("Silakan masuk dulu.", 401)
  const body = (await req.json().catch(() => null)) as Body | null
  const pertanyaan = body?.pertanyaan?.trim()
  const ids = [...new Set(body?.ids ?? [])]
  if (!pertanyaan) return teks("Pertanyaan kosong.", 400)
  if (ids.length === 0) return teks("Pilih minimal satu formasi untuk dianalisis.", 400)
  if (ids.length > MAKS_FORMASI) {
    return teks(`Terlalu banyak formasi (${ids.length}). Maksimal ${MAKS_FORMASI} sekali analisis.`, 400)
  }

  const kandidat = (await detailBanyak(ids)).map((d) => ({
      jabatan: d.jabatan,
      instansi: d.instansi,
      penempatan: d.lokasi,
      provinsiTerdeteksi: tebakProvinsi(d.lokasi) ?? "tidak terdeteksi",
      seleksi: d.event,
      pengadaan: d.pengadaan,
      jenisFormasi: d.jenis,
      kebutuhan: d.jumlah,
      jumlahJurusan: d.pendidikan.length,
      jurusanDiterima: d.pendidikan,
      jenjang: d.jenjang,
      usia: { min: d.usiaMin, max: d.usiaMax },
      penghasilan: { min: d.gajiMin, max: d.gajiMax },
      uraianTugas: d.jobdesc,
      ketentuanPengumumanInstansi: ketentuanUntuk(aturanUntuk(d), d).map(({ jabatan, akreditasiPt, akreditasiProdi, ipkMin }) => ({ jabatan, akreditasiPt, akreditasiProdi, ipkMin })),
      persyaratan: d.persyaratan.map((p) => p.nama.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()),
    }))

  const p = body?.profil
  const profil = p
    ? {
        jurusan: p.jurusan || "tidak diisi",
        usia: p.usia ?? "tidak diisi",
        ipk: p.ipk ?? "tidak diisi",
        akreditasiSaatLulus: (p.akreditasi && ringkasAkreditasi(p.akreditasi)) ?? "tidak diisi",
        penempatanDiinginkan: [...(p.provinsi ?? []), p.kataKunciLokasi].filter(Boolean),
        bobotPertimbangan: p.bobot,
      }
    : null

  const konteks = `<profil_pelamar>\n${JSON.stringify(profil, null, 1)}\n</profil_pelamar>\n\n<formasi_kandidat jumlah="${kandidat.length}">\n${JSON.stringify(kandidat, null, 1)}\n</formasi_kandidat>`

  // Riwayat percakapan dikirim ulang oleh klien; konteks data selalu jadi pesan pertama.
  const riwayat = (body?.riwayat ?? []).slice(-10)
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: konteks },
    { role: "assistant", content: "Data profil dan formasi sudah saya terima. Apa yang ingin ditanyakan?" },
    ...riwayat.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: pertanyaan },
  ]

  if (kandidat.length === 0) return teks("Formasi yang dipilih tidak ditemukan di database.", 404)
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return teks(PESAN_KUNCI, 503)
  if (!(await pakaiJatahAi(userId))) return teks(jatahHabis(), 429)
  const client = new Anthropic()

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: "medium" },
    // Bila model utama menolak karena filter keamanan, API mengulang di model cadangan.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  })

  const enc = new TextEncoder()
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      stream.on("text", (delta) => controller.enqueue(enc.encode(delta)))
      try {
        const final = await stream.finalMessage()
        if (final.stop_reason === "refusal") {
          controller.enqueue(enc.encode("\n\n_AI menolak menjawab permintaan ini._"))
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(enc.encode("\n\n_Jawaban terpotong karena terlalu panjang — coba kurangi jumlah formasi._"))
        }
      } catch (err) {
        controller.enqueue(enc.encode(`\n\n**Gagal:** ${pesanGalat(err)}`))
      } finally {
        controller.close()
      }
    },
    cancel() {
      stream.abort()
    },
  })

  return new Response(out, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  })
}

const PESAN_KUNCI =
  "Fitur AI belum aktif: isi ANTHROPIC_API_KEY di file .env lalu jalankan ulang server."

function pesanGalat(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return PESAN_KUNCI
  if (err instanceof Anthropic.RateLimitError) return "Kena batas laju API. Coba lagi sebentar lagi."
  if (err instanceof Anthropic.APIError) return `API membalas ${err.status ?? "galat"}: ${err.message}`
  if (err instanceof Error) return err.message
  return "Terjadi kesalahan tak dikenal."
}

function teks(pesan: string, status: number) {
  return new Response(pesan, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } })
}
