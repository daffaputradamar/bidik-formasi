import { and, eq } from "drizzle-orm"
import { db, schema } from "@/db"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"

export const dynamic = "force-dynamic"
const t = schema.pilihan

/** { [formasiId]: catatan } milik pengguna yang sedang masuk. */
export async function GET() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const rows = await db.select().from(t).where(eq(t.userId, userId))
  return Response.json(Object.fromEntries(rows.map((r) => [r.formasiId, r.catatan])))
}

/** Simpan / perbarui catatan satu formasi. */
export async function PUT(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const b = (await req.json().catch(() => null)) as { id?: unknown; catatan?: unknown } | null
  if (!b || typeof b.id !== "string" || !b.id || b.id.length > 100) {
    return Response.json({ error: "id wajib diisi" }, { status: 400 })
  }
  const catatan = typeof b.catatan === "string" ? b.catatan.slice(0, 4000) : ""
  await db
    .insert(t)
    .values({ userId, formasiId: b.id, catatan })
    .onConflictDoUpdate({ target: [t.userId, t.formasiId], set: { catatan } })
  return Response.json({ ok: true })
}

export async function DELETE(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const id = new URL(req.url).searchParams.get("id")
  if (!id) return Response.json({ error: "id wajib diisi" }, { status: 400 })
  await db.delete(t).where(and(eq(t.userId, userId), eq(t.formasiId, id)))
  return Response.json({ ok: true })
}
