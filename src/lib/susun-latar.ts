import { createHmac, timingSafeEqual } from "node:crypto"
import Anthropic from "@anthropic-ai/sdk"
import { susunSoal } from "./latihan-ai"
import { gagalBagian, klaimBagianBerikut, pekerjaDibutuhkan, simpanSoalBagian } from "./latihan-db"

/**
 * Soal tryout disusun di server, lepas dari halaman yang membukanya: setiap pekerja adalah satu
 * permintaan ke /api/latar/susun yang mengambil satu bagian, menyusunnya, lalu memanggil rute itu lagi
 * untuk bagian berikutnya. Jadi pengguna boleh menutup aplikasi, dan satu permintaan tidak pernah
 * melewati batas waktu fungsi karena hanya mengerjakan satu bagian.
 */
export const PARALEL = 5
export const HEADER_LATAR = "x-susun-latar"

const tanda = (id: string) => createHmac("sha256", process.env.CLERK_SECRET_KEY ?? "").update(`susun-latar:${id}`).digest()

/** Permintaan ini datang dari pekerja latar untuk tryout ini, bukan dari luar. */
export function dariPekerja(req: Request, id: string): boolean {
  const kiriman = Buffer.from(req.headers.get(HEADER_LATAR) ?? "", "hex")
  const benar = tanda(id)
  return kiriman.length === benar.length && timingSafeEqual(kiriman, benar)
}

/** Menyalakan pekerja sampai paling banyak PARALEL bagian disusun bersamaan. */
export async function nyalakanPekerja(origin: string, id: string, { ulangGagal = false } = {}) {
  const n = await pekerjaDibutuhkan(id, PARALEL, ulangGagal)
  await Promise.all(Array.from({ length: n }, () => panggilPekerja(origin, id)))
}

/** Rute susun menjawab pekerja segera (202) dan bekerja sesudahnya, jadi ini tidak menunggu penyusunan. */
async function panggilPekerja(origin: string, id: string) {
  await fetch(`${origin}/api/latar/susun/${id}`, { method: "POST", headers: { [HEADER_LATAR]: tanda(id).toString("hex") } }).catch((err) =>
    console.error(`[susun-latar] gagal memanggil pekerja untuk ${id}`, err),
  )
}

/** Satu putaran pekerja: susun satu bagian bila masih ada, lalu teruskan ke bagian berikutnya. */
export async function kerjakanSatuBagian(origin: string, id: string) {
  const bagian = await klaimBagianBerikut(id)
  if (!bagian) return
  try {
    await simpanSoalBagian(id, bagian.urutan, await susunSoal(bagian))
  } catch (err) {
    await gagalBagian(id, bagian.urutan, pesanGagal(err))
  }
  await panggilPekerja(origin, id)
}

function pesanGagal(err: unknown): string {
  if (err instanceof Anthropic.RateLimitError) return "AI sedang sibuk."
  if (err instanceof Anthropic.APIError) return `AI membalas galat ${err.status ?? ""}`
  return err instanceof Error ? err.message : "Terjadi kesalahan tak dikenal."
}
