import { z } from "zod"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"
import { ambilTryout, hapusTryout, ubahTryout } from "@/lib/latihan-db"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ id: string }> }
const Id = z.uuid()

const Ke = z.number().int().min(1)
const Ubahan = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("mulai") }),
  z.object({ jenis: z.literal("jawab"), ke: Ke, jawaban: z.unknown() }),
  z.object({ jenis: z.literal("petunjuk"), ke: Ke, kunci: z.string().regex(/^\d+:\d+$/) }),
  z.object({ jenis: z.literal("selesai"), ke: Ke }),
])

const tidakAda = () => Response.json({ error: "Tryout tidak ditemukan." }, { status: 404 })

export async function GET(_req: Request, ctx: Ctx) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = Id.safeParse((await ctx.params).id)
  if (!id.success) return tidakAda()
  const tryout = await ambilTryout(userId, id.data)
  return tryout ? Response.json(tryout) : tidakAda()
}

/** Memulai atau mengulang tryout, menjawab, atau menyelesaikan satu percobaan. */
export async function PATCH(req: Request, ctx: Ctx) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = Id.safeParse((await ctx.params).id)
  const ubahan = Ubahan.safeParse(await req.json().catch(() => null))
  if (!id.success) return tidakAda()
  if (!ubahan.success) return Response.json({ error: "Permintaan tidak valid." }, { status: 400 })
  const hasil = await ubahTryout(userId, id.data, ubahan.data)
  if (hasil === "tidak-ada") return tidakAda()
  if (hasil === "ditolak") return Response.json({ error: "Perubahan ini tidak bisa dilakukan pada tahap tryout sekarang." }, { status: 409 })
  return Response.json(hasil)
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = Id.safeParse((await ctx.params).id)
  if (!id.success) return tidakAda()
  await hapusTryout(userId, id.data)
  return Response.json({ ok: true })
}
