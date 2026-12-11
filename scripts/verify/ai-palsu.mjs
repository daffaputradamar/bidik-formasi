#!/usr/bin/env node
// A stand-in for the Claude Messages API, used by `pnpm verify launch --ai-palsu` so journeys can
// exercise tryout generation without paying for it. It answers each "Buat tepat N soal X" request
// with N simple valid questions after AI_PALSU_MS, and refuses the AI_PALSU_GAGAL-th request since the
// last GET /reset with a 400 (the SDK does not retry a 400), so a section fails once and the retry
// path can be checked.
import http from "node:http"

const PORT = Number(process.env.AI_PALSU_PORT || 3199)
const TUNDA = Number(process.env.AI_PALSU_MS || 3000)
const GAGAL_KE = Number(process.env.AI_PALSU_GAGAL || 3)
let ke = 0
let gagalKe = GAGAL_KE

function soal(subtes, topik, n) {
  return {
    subtes,
    topik,
    tanya: `Soal palsu ${subtes} ${topik} nomor ${n + 1}?`,
    gambar: "",
    visual: null,
    figur: null,
    pilihan: ["benar", "salah satu", "salah dua", "salah tiga", "salah empat"].map((teks) => ({ teks: `${teks} ${n + 1}`, alasan: `Alasan ${teks}.` })),
    bahas: "Pembahasan palsu.",
    rujukan: [],
  }
}

http
  .createServer((req, res) => {
    // A journey resets the counter first, so the planned failure lands in its own tryout.
    // `?gagal=0` turns the planned failure off until the next reset.
    if (req.url.startsWith("/reset")) {
      ke = 0
      gagalKe = Number(new URL(req.url, "http://x").searchParams.get("gagal") ?? GAGAL_KE)
      return res.end("ok")
    }
    let isi = ""
    req.on("data", (d) => (isi += d))
    req.on("end", () => {
      const body = JSON.parse(isi || "{}")
      const teks = body.messages?.[0]?.content ?? ""
      const m = /Buat tepat (\d+) soal (TWK|TIU|TKP)/.exec(typeof teks === "string" ? teks : JSON.stringify(teks))
      const topik = /dengan "([^"]+)" untuk semua soal/.exec(teks)?.[1] ?? "Uji"
      ke++
      const kirim = (status, json) => {
        res.writeHead(status, { "content-type": "application/json", "request-id": `palsu-${ke}` })
        res.end(JSON.stringify(json))
      }
      if (!m) return kirim(400, { type: "error", error: { type: "invalid_request_error", message: "ai-palsu hanya melayani penyusunan soal" } })
      if (ke === gagalKe) return kirim(400, { type: "error", error: { type: "invalid_request_error", message: "gagal palsu" } })
      const keluaran = { soal: Array.from({ length: Number(m[1]) }, (_, n) => soal(m[2], topik, n)) }
      setTimeout(
        () =>
          kirim(200, {
            id: `msg_palsu_${ke}`,
            type: "message",
            role: "assistant",
            model: body.model,
            content: [{ type: "text", text: JSON.stringify(keluaran) }],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
          }),
        TUNDA,
      )
    })
  })
  .listen(PORT, () => console.log(`[ai-palsu] listening on ${PORT}`))
