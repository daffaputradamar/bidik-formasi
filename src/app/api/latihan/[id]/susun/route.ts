import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"
import { susunSoal } from "@/lib/latihan-ai"
import { gagalBagian, klaimBagian, simpanSoalBagian } from "@/lib/latihan-db"

export const maxDuration = 300

const Body = z.object({ urutan: z.number().int().min(0).max(100) })

/**
 * Menyusun soal satu bagian tryout. Aman diulang: bagian yang sudah tersusun tidak disusun lagi,
 * dan bagian yang sedang disusun permintaan lain dijawab 202 supaya klien menunggu.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = z.uuid().safeParse((await ctx.params).id)
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!id.success || !body.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })
  const { urutan } = body.data

  const klaim = await klaimBagian(userId, id.data, urutan)
  if (klaim === null) return Response.json({ error: "Tryout tidak ditemukan." }, { status: 404 })
  if (klaim === "tersusun") return Response.json({ status: "tersusun" })
  if (klaim === "sedang") return Response.json({ status: "sedang" }, { status: 202 })

  try {
    await simpanSoalBagian(id.data, urutan, await susunSoal(klaim))
    return Response.json({ status: "tersusun" })
  } catch (err) {
    const pesan =
      err instanceof Anthropic.RateLimitError
        ? "AI sedang sibuk."
        : err instanceof Anthropic.APIError
          ? `AI membalas galat ${err.status ?? ""}`
          : err instanceof Error
            ? err.message
            : "Terjadi kesalahan tak dikenal."
    await gagalBagian(id.data, urutan, pesan)
    return Response.json({ error: pesan }, { status: 502 })
  }
}
