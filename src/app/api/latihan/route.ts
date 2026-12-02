import { belumMasuk, jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { buatTryout, daftarTryout } from "@/lib/latihan-db"

export const dynamic = "force-dynamic"

/** Riwayat tryout pengguna, terbaru dulu. */
export async function GET() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  return Response.json(await daftarTryout(userId))
}

/** Membuat tryout baru. Satu tryout memakai satu jatah AI, berapa pun bagian yang disusun. */
export async function POST() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return Response.json({ error: "Fitur AI belum aktif: isi ANTHROPIC_API_KEY di file .env lalu jalankan ulang server." }, { status: 503 })
  }
  if (!(await pakaiJatahAi(userId))) return Response.json({ error: jatahHabis() }, { status: 429 })
  return Response.json({ id: await buatTryout(userId) }, { status: 201 })
}
