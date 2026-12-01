import Anthropic from "@anthropic-ai/sdk"
import { ringkasAkreditasi, syaratAkreditasi } from "@/lib/akreditasi"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { z } from "zod"
import { detailBanyak } from "@/lib/data"
import { ketentuanUntuk } from "@/lib/aturan"
import { aturanUntuk } from "@/lib/aturan-data"
import { jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { tebakProvinsi } from "@/lib/wilayah"
import type { Profil } from "@/lib/types"

export const maxDuration = 300

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"
const MAKS_KANDIDAT = 150

const Hasil = z.object({
  ringkasan: z.string().describe("2-3 kalimat: gambaran umum pilihan yang tersedia dan saran utama"),
  rekomendasi: z.array(
    z.object({
      kode: z.string().describe("kode kandidat persis seperti di data, mis. k12"),
      alasan: z.string().describe("1-2 kalimat kenapa formasi ini layak dipilih, bahasa sehari-hari"),
      perhatian: z.string().describe("1 kalimat hal yang perlu diwaspadai; string kosong bila tidak ada"),
    }),
  ),
})

const SYSTEM = `Kamu adalah penasihat karier ASN. Tugasmu memilihkan formasi CASN 2026 terbaik untuk seorang pelamar dari daftar kandidat yang diberikan (data resmi portal SSCASN BKN). Pelamar hanya boleh melamar SATU formasi, jadi daftar rekomendasimu adalah daftar pendek untuk ia pertimbangkan.

Cara menilai, sesuai bobot yang ditetapkan pelamar di profilnya:
1. Jumlah kursi (kebutuhan) — makin banyak makin besar peluang.
2. Persaingan — jumlah pelamar belum dirilis, jadi perkirakan dari banyaknya jurusan yang boleh melamar (jumlahJurusan; "semuaJurusan" berarti sangat ramai), popularitas instansi, dan daya tarik lokasinya.
3. Penempatan — kecocokan dengan daerah yang ia inginkan. Provinsi "tidak terdeteksi" biasanya berarti unit kantor pusat (umumnya Jakarta).
Pertimbangkan juga kesesuaian tugas dengan jurusannya, penghasilan, batas usia, dan jenis formasi (formasi khusus disabilitas / putra-putri Papua / lulusan terbaik hanya cocok bila pelamar memenuhi syaratnya — anggap ia pelamar UMUM kecuali profil menyatakan lain). Formasi dengan syarat akreditasi A/Unggul + cum laude hanya cocok bila akreditasiSaatLulus pelamar memenuhinya; bila akreditasinya "tidak diisi", sebutkan syarat itu di "perhatian". "minimalDariPengumuman" adalah akreditasi dan IPK minimal dari pengumuman resmi instansi; jangan rekomendasikan formasi yang minimalnya tidak dipenuhi akreditasi atau IPK pelamar, dan sebut minimal itu di "perhatian" bila data pelamar belum diisi.

Aturan:
- Urutkan dari yang paling direkomendasikan.
- Jaga keberagaman: banyak kandidat adalah jabatan yang sama di unit berbeda. Jangan isi daftar dengan jabatan + instansi yang sama berulang-ulang; ambil paling banyak 3 unit terbaik per jabatan-instansi, kecuali memang tidak ada pilihan lain.
- Hanya gunakan fakta dari data. Jangan mengarang jumlah pelamar atau passing grade.
- Tulis alasan dalam Bahasa Indonesia yang hangat dan mudah dipahami orang awam, sebut angka konkret (jumlah kursi, jumlah jurusan, lokasi).
- Gunakan "kode" persis seperti di data.`

const SYARAT_AK = {
  unggul: "kampus dan prodi wajib A/Unggul + lulus cum laude",
  bukti: "wajib bukti akreditasi saat lulus; nilai minimal tidak tertulis di portal",
  tidak: "tidak diminta",
}

interface Body {
  ids?: string[]
  jumlah?: number
  profil?: Profil
}

export async function POST(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return galat("Silakan masuk dulu.", 401)
  const body = (await req.json().catch(() => null)) as Body | null
  const ids = [...new Set(body?.ids ?? [])].slice(0, MAKS_KANDIDAT)
  const jumlah = Math.min(20, Math.max(5, Math.round(body?.jumlah ?? 10)))
  if (ids.length === 0) return galat("Tidak ada formasi untuk dinilai. Longgarkan filter pencarian dulu.", 400)
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return galat("Fitur AI belum aktif: isi ANTHROPIC_API_KEY di file .env lalu jalankan ulang server.", 503)
  }

  const rinci = await detailBanyak(ids)
  if (rinci.length === 0) return galat("Formasi yang dipilih tidak ditemukan di database.", 404)

  // Kode pendek menggantikan UUID: lebih hemat dan lebih kecil kemungkinan salah salin.
  const kodeKeId = new Map<string, string>()
  const kandidat = rinci.map((d, i) => {
    const kode = `k${i + 1}`
    kodeKeId.set(kode, d.id)
    return {
      kode,
      jabatan: d.jabatan,
      instansi: d.instansi,
      unit: d.unit || d.lokasi,
      provinsi: tebakProvinsi(d.lokasi) ?? "tidak terdeteksi",
      jalur: `${d.pengadaan} / ${d.jenis}`,
      kebutuhan: d.jumlah,
      jumlahJurusan: d.pendidikan.length,
      semuaJurusan: d.pendidikan.some((p) => p.endsWith("SEMUA JURUSAN")),
      usia: `${d.usiaMin ?? "?"}-${d.usiaMax ?? "?"}`,
      minimalDariPengumuman: ketentuanUntuk(aturanUntuk(d), d)
        .slice(0, 1)
        .map((k) => ({ akreditasiPt: k.akreditasiPt, akreditasiProdi: k.akreditasiProdi, ipkMin: k.ipkMin }))[0] ?? null,
      akreditasi: SYARAT_AK[syaratAkreditasi(d.persyaratan.map((s) => s.nama))],
      penghasilan: d.gajiMax ?? d.gajiMin,
      tugas: d.jobdesc,
    }
  })

  const p = body?.profil
  const profil = {
    jurusan: p?.jurusan || "tidak diisi",
    usia: p?.usia ?? "tidak diisi",
    ipk: p?.ipk ?? "tidak diisi",
    akreditasiSaatLulus: (p?.akreditasi && ringkasAkreditasi(p.akreditasi)) ?? "tidak diisi",
    penempatanDiinginkan: [...(p?.provinsi ?? []), p?.kataKunciLokasi].filter(Boolean),
    bobotPertimbangan: p?.bobot ?? null,
  }
  const diminta = Math.min(jumlah, kandidat.length)
  if (!(await pakaiJatahAi(userId))) return galat(jatahHabis(), 429)

  try {
    const client = new Anthropic()
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: "medium", format: zodOutputFormat(Hasil) },
      messages: [
        {
          role: "user",
          content: `<profil_pelamar>\n${JSON.stringify(profil, null, 1)}\n</profil_pelamar>\n\n<kandidat jumlah="${kandidat.length}">\n${JSON.stringify(kandidat)}\n</kandidat>\n\nPilihkan ${diminta} formasi terbaik untuk pelamar ini, urut dari yang paling direkomendasikan.`,
        },
      ],
    })

    if (res.stop_reason === "refusal") return galat("AI menolak menjawab permintaan ini.", 502)
    if (!res.parsed_output) {
      return galat(
        res.stop_reason === "max_tokens"
          ? "Jawaban AI terpotong. Coba minta jumlah rekomendasi yang lebih sedikit."
          : "Jawaban AI tidak bisa dibaca. Coba lagi.",
        502,
      )
    }

    // Buang kode yang tidak dikenal atau berulang; jangan percaya begitu saja pada keluaran model.
    const terpakai = new Set<string>()
    const rekomendasi = res.parsed_output.rekomendasi
      .map((r) => ({ id: kodeKeId.get(r.kode.trim()), alasan: r.alasan, perhatian: r.perhatian }))
      .filter((r): r is { id: string; alasan: string; perhatian: string } => {
        if (!r.id || terpakai.has(r.id)) return false
        terpakai.add(r.id)
        return true
      })
      .slice(0, jumlah)

    return Response.json({
      ringkasan: res.parsed_output.ringkasan,
      rekomendasi,
      dinilai: kandidat.length,
      dibuat: new Date().toISOString(),
    })
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return galat("Kunci API Claude tidak valid. Periksa ANTHROPIC_API_KEY di file .env.", 401)
    }
    if (err instanceof Anthropic.RateLimitError) return galat("AI sedang sibuk. Coba lagi sebentar lagi.", 429)
    if (err instanceof Anthropic.APIError) return galat(`AI membalas galat ${err.status ?? ""}: ${err.message}`, 502)
    return galat(err instanceof Error ? err.message : "Terjadi kesalahan tak dikenal.", 500)
  }
}

function galat(pesan: string, status: number) {
  return Response.json({ error: pesan }, { status })
}
