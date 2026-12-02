import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { belumMasuk, jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { susunPetunjuk } from "@/lib/latihan-ai"
import { mintaPetunjuk } from "@/lib/latihan-db"

export const maxDuration = 60

const Body = z.object({ ke: z.number().int().min(1), kunci: z.string().regex(/^\d+:\d+$/) })

class JatahHabis extends Error {}

/**
 * Petunjuk satu soal saat tryout berjalan. Petunjuk yang sudah pernah disusun untuk soal itu
 * dipakai lagi tanpa memanggil AI dan tanpa memakai jatah.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = z.uuid().safeParse((await ctx.params).id)
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!id.success || !body.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })

  try {
    const hasil = await mintaPetunjuk(userId, id.data, body.data.ke, body.data.kunci, async (s) => {
      if (!(await pakaiJatahAi(userId))) throw new JatahHabis(jatahHabis())
      return susunPetunjuk(s)
    })
    if (hasil === "tidak-ada") return Response.json({ error: "Tryout tidak ditemukan." }, { status: 404 })
    if (hasil === "ditolak") return Response.json({ error: "Petunjuk hanya bisa diminta saat tryout berjalan." }, { status: 409 })
    return Response.json(hasil)
  } catch (err) {
    if (err instanceof JatahHabis) return Response.json({ error: err.message }, { status: 429 })
    const pesan =
      err instanceof Anthropic.RateLimitError
        ? "AI sedang sibuk. Coba lagi sebentar."
        : err instanceof Error
          ? err.message
          : "Petunjuk gagal disusun."
    return Response.json({ error: pesan }, { status: 502 })
  }
}
