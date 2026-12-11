import { after } from "next/server"
import { belumMasuk, jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { z } from "zod"
import { CETAK_BIRU, MAKS_SOAL_BEBAS, MAKS_SOAL_BEBAS_ASPEK, SUBTES } from "@/lib/latihan"
import { buatTryout, daftarTryout } from "@/lib/latihan-db"
import { nyalakanPekerja } from "@/lib/susun-latar"

const TOPIK = CETAK_BIRU.map((c) => c.topik) as [string, ...string[]]

const Body = z.union([
  z.object({
    bebas: z
      .array(z.object({ topik: z.enum(TOPIK), jumlah: z.number().int().min(1).max(MAKS_SOAL_BEBAS_ASPEK) }))
      .min(1)
      .refine((d) => new Set(d.map((x) => x.topik)).size === d.length, "Aspek tidak boleh dobel.")
      .refine((d) => d.reduce((n, x) => n + x.jumlah, 0) <= MAKS_SOAL_BEBAS, `Paling banyak ${MAKS_SOAL_BEBAS} soal.`),
  }),
  z.object({ cakupan: z.enum(["SKD", ...SUBTES]).default("SKD") }),
])

export const dynamic = "force-dynamic"

/** Riwayat tryout pengguna, terbaru dulu. */
export async function GET() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  return Response.json(await daftarTryout(userId))
}

/** Membuat tryout baru (SKD lengkap, satu subtes, atau latihan bebas dari aspek pilihan) dan langsung menyusun soalnya di latar. Satu tryout memakai satu jatah AI. */
export async function POST(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return Response.json({ error: "Fitur AI belum aktif: isi ANTHROPIC_API_KEY di file .env lalu jalankan ulang server." }, { status: 503 })
  }
  const body = Body.safeParse(await req.json().catch(() => ({})))
  if (!body.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })
  if (!(await pakaiJatahAi(userId))) return Response.json({ error: jatahHabis() }, { status: 429 })
  const id = await buatTryout(userId, body.data)
  const origin = new URL(req.url).origin
  after(() => nyalakanPekerja(origin, id))
  return Response.json({ id }, { status: 201 })
}
