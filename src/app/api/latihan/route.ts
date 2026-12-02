import { belumMasuk, jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { z } from "zod"
import { CAKUPAN } from "@/lib/latihan"
import { buatTryout, daftarTryout } from "@/lib/latihan-db"

const Body = z.object({ cakupan: z.enum(CAKUPAN).default("SKD") })

export const dynamic = "force-dynamic"

/** Riwayat tryout pengguna, terbaru dulu. */
export async function GET() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  return Response.json(await daftarTryout(userId))
}

/** Membuat tryout baru, SKD lengkap atau satu subtes. Satu tryout memakai satu jatah AI. */
export async function POST(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return Response.json({ error: "Fitur AI belum aktif: isi ANTHROPIC_API_KEY di file .env lalu jalankan ulang server." }, { status: 503 })
  }
  const body = Body.safeParse(await req.json().catch(() => ({})))
  if (!body.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })
  if (!(await pakaiJatahAi(userId))) return Response.json({ error: jatahHabis() }, { status: 429 })
  return Response.json({ id: await buatTryout(userId, body.data.cakupan) }, { status: 201 })
}
