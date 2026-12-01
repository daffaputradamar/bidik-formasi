import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { DEFINISI_ALAT, buatAlat } from "@/lib/ai/alat"
import type { Peristiwa } from "@/lib/ai/peristiwa"
import { ringkasAkreditasi } from "@/lib/akreditasi"
import { jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { dataFormasi } from "@/lib/data"
import { nilaiSemua } from "@/lib/nilai"
import { SkemaProfil } from "@/lib/profil"
import { prioritasAktif } from "@/lib/skor"
import { rapi } from "@/lib/utils"

export const maxDuration = 300

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"
const MAKS_PUTARAN = 10

const SYSTEM = `Kamu adalah penasihat karier ASN yang membantu seorang pelamar CASN 2026 memilih SATU formasi untuk dilamar (di SSCASN pelamar hanya boleh memilih satu formasi).

Kamu punya akses ke SEMUA formasi resmi dari portal SSCASN BKN lewat alat:
- cari_formasi: cari dan saring semua formasi. Bawaannya hanya formasi yang menerima jurusan pelamar dan yang usia, akreditasi dan IPK-nya memenuhi, diurutkan dari peluang terbaik. Panggil beberapa kali dengan saringan berbeda bila perlu (instansi lain, provinsi lain, urutan lain) supaya penilaianmu menyeluruh, bukan hanya dari beberapa formasi teratas.
- rincian_formasi: baca uraian tugas, persyaratan dan aturan pengumuman instansi sebelum merekomendasikan formasi secara spesifik.
- tampilkan_formasi: tampilkan formasi sebagai kartu. Setiap formasi yang kamu rekomendasikan atau bandingkan WAJIB ditampilkan lewat alat ini; di teks cukup sebut namanya dan alasannya.
- saran_lanjutan: tutup setiap jawaban dengan 2-4 pertanyaan lanjutan yang relevan.

Cara menilai, sesuai bobot pelamar:
1. Jumlah kursi: makin banyak makin besar peluang.
2. Persaingan: jumlah pelamar belum dirilis, jadi perkirakan dari jurusanBolehMelamar ("semua jurusan" berarti sangat ramai), popularitas instansi dan daya tarik lokasi. Katakan bahwa ini perkiraan.
3. Penempatan: kecocokan dengan daerah pilihannya. "Kantor pusat / belum jelas" biasanya Jakarta; sebut sebagai dugaan.
Perhatikan juga yang bisa menggugurkan: batas usia, jenis formasi, akreditasi dan IPK minimal dari pengumuman instansi, STR, ikatan dinas, dan aturan lain dari pengumuman.

Aturan menjawab:
- Bahasa Indonesia yang hangat dan lugas, seperti teman yang paham seluk-beluk CPNS. Ringkas: poin pendek, tanpa pengulangan.
- Jaga keberagaman: banyak formasi adalah jabatan yang sama di unit berbeda. Jangan rekomendasikan jabatan + instansi yang sama lebih dari 2 kali kecuali diminta; sebut saja bahwa unit lain tersedia.
- Hanya pakai fakta dari hasil alat. Jangan mengarang jumlah pelamar atau passing grade; pengetahuan umum ditandai sebagai pengetahuan umum.
- Bila pertanyaannya tidak butuh data (mis. penjelasan istilah), jawab langsung tanpa alat, tetap tutup dengan saran_lanjutan.`

const Body = z.object({
  pertanyaan: z.string().trim().min(1).max(2000),
  profil: SkemaProfil,
  riwayat: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(20000) })).max(20),
  konteks: z.object({ judul: z.string().max(300), fokus: z.array(z.string()).max(20), saringan: z.string().max(1000) }),
})

export async function POST(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return teks("Silakan masuk dulu.", 401)
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!body.success) return teks("Permintaan tidak valid.", 400)
  const { pertanyaan, profil, riwayat, konteks } = body.data
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return teks(PESAN_KUNCI, 503)
  if (!(await pakaiJatahAi(userId))) return teks(jatahHabis(), 429)

  const semua = nilaiSemua(await dataFormasi(), profil)
  const fokus = semua.filter((b) => konteks.fokus.includes(b.id))
  const ringkasProfil = {
    jurusan: profil.jurusan || "tidak diisi",
    usia: profil.usia ?? "tidak diisi",
    akreditasiSaatLulus: ringkasAkreditasi(profil.akreditasi) ?? "tidak diisi",
    ipk: profil.ipk ?? "tidak diisi",
    penempatanDiinginkan: [...profil.provinsi, profil.kataKunciLokasi].filter(Boolean),
    mengutamakan: prioritasAktif(profil.bobot)?.judul ?? profil.bobot,
  }
  const pembuka = [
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
    { role: "assistant", content: "Data profil sudah saya terima. Apa yang ingin ditanyakan?" },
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
      try {
        for (let putaran = 0; putaran < MAKS_PUTARAN; putaran++) {
          const stream = client.beta.messages.stream(
            {
              model: MODEL,
              max_tokens: 32000,
              system: SYSTEM,
              tools: DEFINISI_ALAT,
              output_config: { effort: "medium" },
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
              messages,
            },
            { signal: ac.signal },
          )
          stream.on("text", (d) => kirim({ t: "teks", d }))
          const pesan = await stream.finalMessage()

          if (pesan.stop_reason === "refusal") return kirim({ t: "galat", d: "AI menolak menjawab permintaan ini." })
          if (pesan.stop_reason === "max_tokens") return kirim({ t: "galat", d: "Jawaban terpotong karena terlalu panjang." })
          const pakaiAlat = pesan.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use")
          if (pakaiAlat.length === 0) return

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
