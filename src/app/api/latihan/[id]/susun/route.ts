import { after } from "next/server"
import { z } from "zod"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"
import { tryoutMilik } from "@/lib/latihan-db"
import { nyalakanPekerja } from "@/lib/susun-latar"

export const maxDuration = 300

const Body = z.object({ ulangGagal: z.boolean().default(false) })

/**
 * Memastikan pekerja latar (lihat susun-latar) berjalan untuk tryout pengguna, misalnya setelah
 * pekerja terhenti, atau untuk mengulang bagian yang gagal. Aman diulang.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await ctx.params).id)
  if (!id.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })
  const origin = new URL(req.url).origin

  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const body = Body.safeParse(await req.json().catch(() => ({})))
  if (!body.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })
  if (!(await tryoutMilik(userId, id.data))) return Response.json({ error: "Tryout tidak ditemukan." }, { status: 404 })
  after(() => nyalakanPekerja(origin, id.data, body.data))
  return Response.json({ status: "berjalan" }, { status: 202 })
}
