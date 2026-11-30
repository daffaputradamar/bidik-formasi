import { payloadJson } from "@/lib/data"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return new Response(await payloadJson(), {
      // Data formasi bersifat publik dan hanya berubah saat scraper jalan: biarkan CDN menyimpannya.
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400",
      },
    })
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Gagal membaca database" }, { status: 500 })
  }
}
