import { z } from "zod"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"
import { KunciSoal, SkemaPapan } from "@/lib/coretan"
import { ambilCoretan, simpanCoretan } from "@/lib/latihan-db"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ id: string }> }
const Id = z.uuid()
const Ke = z.coerce.number().int().min(1)
const Body = z.object({ ke: z.number().int().min(1), kunci: KunciSoal, goresan: SkemaPapan })

const tidakAda = () => Response.json({ error: "Percobaan tidak ditemukan." }, { status: 404 })

/** Coretan semua soal satu percobaan: `?ke=N`. */
export async function GET(req: Request, ctx: Ctx) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = Id.safeParse((await ctx.params).id)
  const ke = Ke.safeParse(new URL(req.url).searchParams.get("ke"))
  if (!id.success || !ke.success) return tidakAda()
  const coretan = await ambilCoretan(userId, id.data, ke.data)
  return coretan ? Response.json(coretan) : tidakAda()
}

/** Mengganti coretan satu soal; `goresan: []` menghapusnya. Aman diulang. */
export async function PUT(req: Request, ctx: Ctx) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = Id.safeParse((await ctx.params).id)
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!id.success) return tidakAda()
  if (!body.success) return Response.json({ error: "Coretan tidak valid." }, { status: 400 })
  const ok = await simpanCoretan(userId, id.data, body.data.ke, body.data.kunci, body.data.goresan)
  return ok ? Response.json({ ok: true }) : tidakAda()
}
