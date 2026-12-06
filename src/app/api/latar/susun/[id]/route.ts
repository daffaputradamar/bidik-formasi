import { after } from "next/server"
import { z } from "zod"
import { dariPekerja, kerjakanSatuBagian } from "@/lib/susun-latar"

export const maxDuration = 300

/**
 * Pekerja latar penyusun soal. Tanpa sesi Clerk (proxy melewatinya): yang boleh memanggil hanya
 * server ini sendiri, dibuktikan dengan tanda HMAC per tryout. Menjawab segera, lalu menyusun satu
 * bagian dan memanggil pekerja berikutnya.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await ctx.params).id)
  if (!id.success || !dariPekerja(req, id.data)) return Response.json({ error: "Tidak diizinkan." }, { status: 403 })
  const origin = new URL(req.url).origin
  after(() => kerjakanSatuBagian(origin, id.data))
  return Response.json({ status: "bekerja" }, { status: 202 })
}
