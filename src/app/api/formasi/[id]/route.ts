import { detail } from "@/lib/data"

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const d = await detail(id)
  if (!d) return Response.json({ error: "Formasi tidak ditemukan" }, { status: 404 })
  return Response.json(d)
}
