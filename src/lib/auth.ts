import { auth } from "@clerk/nextjs/server"
import { sql } from "drizzle-orm"
import { db, schema } from "@/db"

/** id pengguna yang sedang masuk, atau null. Tiap route handler memeriksa sendiri. */
export async function penggunaSekarang(): Promise<string | null> {
  const { userId } = await auth()
  return userId
}

export const belumMasuk = () => Response.json({ error: "Silakan masuk dulu." }, { status: 401 })

const KUOTA = Math.max(1, Number(process.env.AI_DAILY_QUOTA) || 20)

/**
 * Mencatat satu permintaan AI. Mengembalikan false bila jatah harian pengguna habis.
 * Kenaikan dan pemeriksaan dilakukan dalam satu pernyataan supaya dua permintaan
 * bersamaan tidak bisa sama-sama lolos di hitungan terakhir.
 */
export async function pakaiJatahAi(userId: string): Promise<boolean> {
  const t = schema.aiPemakaian
  const [baris] = await db
    .insert(t)
    .values({ userId, tanggal: sql`(now() at time zone 'Asia/Jakarta')::date`, jumlah: 1 })
    .onConflictDoUpdate({
      target: [t.userId, t.tanggal],
      set: { jumlah: sql`${t.jumlah} + 1` },
      setWhere: sql`${t.jumlah} < ${KUOTA}`,
    })
    .returning({ jumlah: t.jumlah })
  return baris !== undefined
}

export const jatahHabis = () =>
  `Jatah AI hari ini (${KUOTA} permintaan) sudah habis. Coba lagi besok ya.`
