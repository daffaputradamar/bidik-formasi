import { belumMasuk, penggunaSekarang } from "@/lib/auth"
import { rekapAspek } from "@/lib/latihan"
import { butirSemuaTryout } from "@/lib/latihan-db"

export const dynamic = "force-dynamic"

/** Nilai per aspek dari percobaan pertama semua tryout pengguna. */
export async function GET() {
  const userId = await penggunaSekarang()
  if (!userId) return belumMasuk()
  return Response.json(rekapAspek(await butirSemuaTryout(userId)))
}
