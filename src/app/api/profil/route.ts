import { eq } from "drizzle-orm"
import { db, schema } from "@/db"
import { SkemaProfil } from "@/lib/profil"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"

export const dynamic = "force-dynamic"
const t = schema.profil

/** Profil tersimpan, atau null bila pengguna belum pernah mengisinya. */
export async function GET() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const [r] = await db.select().from(t).where(eq(t.userId, userId)).limit(1)
  return Response.json(r?.data ?? null)
}

export async function PUT(req: Request) {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  const hasil = SkemaProfil.safeParse(await req.json().catch(() => null))
  if (!hasil.success) return Response.json({ error: "Data diri tidak valid" }, { status: 400 })
  await db
    .insert(t)
    .values({ userId, data: hasil.data })
    .onConflictDoUpdate({ target: t.userId, set: { data: hasil.data, diubah: new Date() } })
  return Response.json({ ok: true })
}
