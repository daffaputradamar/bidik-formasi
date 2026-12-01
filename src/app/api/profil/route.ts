import { eq } from "drizzle-orm"
import { z } from "zod"
import { db, schema } from "@/db"
import { AKREDITASI_AWAL, PERINGKAT } from "@/lib/akreditasi"
import { belumMasuk, penggunaSekarang } from "@/lib/auth"

export const dynamic = "force-dynamic"
const t = schema.profil

const persen = z.number().min(0).max(100)
const Profil = z.object({
  jurusan: z.string().max(200),
  usia: z.number().int().min(10).max(100).nullable(),
  provinsi: z.array(z.string().max(60)).max(40),
  kataKunciLokasi: z.string().max(300),
  bobot: z.object({ kebutuhan: persen, saingan: persen, penempatan: persen }),
  akreditasi: z
    .object({
      pt: z.enum(PERINGKAT).nullable(),
      prodi: z.enum(PERINGKAT).nullable(),
      cumlaude: z.boolean(),
    })
    .default(AKREDITASI_AWAL),
  ipk: z.number().min(0).max(4).nullable().default(null),
  sudahDiisi: z.boolean(),
})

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
  const hasil = Profil.safeParse(await req.json().catch(() => null))
  if (!hasil.success) return Response.json({ error: "Data diri tidak valid" }, { status: 400 })
  await db
    .insert(t)
    .values({ userId, data: hasil.data })
    .onConflictDoUpdate({ target: t.userId, set: { data: hasil.data, diubah: new Date() } })
  return Response.json({ ok: true })
}
