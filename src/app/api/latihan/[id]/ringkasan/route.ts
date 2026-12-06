import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { belumMasuk, jatahHabis, pakaiJatahAi, penggunaSekarang } from "@/lib/auth"
import { susunRingkasan } from "@/lib/latihan-ai"
import { mintaRingkasan } from "@/lib/latihan-db"
import { bahanRingkasan } from "@/lib/ringkasan"

export const maxDuration = 60

const Body = z.object({ ke: z.number().int().min(1) })

class JatahHabis extends Error {}

/**
 * Ringkasan AI satu percobaan yang sudah selesai. Ringkasan yang tersimpan dikembalikan tanpa
 * memanggil AI dan tanpa memakai jatah.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = z.uuid().safeParse((await ctx.params).id)
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!id.success || !body.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })

  try {
    const hasil = await mintaRingkasan(userId, id.data, body.data.ke, async (tryout, percobaan) => {
      if (!(await pakaiJatahAi(userId))) throw new JatahHabis(jatahHabis())
      return susunRingkasan(bahanRingkasan(tryout, percobaan))
    })
    if (hasil === "tidak-ada") return Response.json({ error: "Tryout tidak ditemukan." }, { status: 404 })
    if (hasil === "ditolak") return Response.json({ error: "Ringkasan hanya untuk percobaan yang sudah dinilai." }, { status: 409 })
    return Response.json({ ringkasan: hasil })
  } catch (err) {
    if (err instanceof JatahHabis) return Response.json({ error: err.message }, { status: 429 })
    const pesan =
      err instanceof Anthropic.RateLimitError
        ? "AI sedang sibuk. Coba lagi sebentar."
        : err instanceof Error
          ? err.message
          : "Ringkasan gagal disusun."
    return Response.json({ error: pesan }, { status: 502 })
  }
}
