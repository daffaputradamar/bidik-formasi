import "dotenv/config"
import fs from "node:fs"
import path from "node:path"
import Anthropic from "@anthropic-ai/sdk"

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"

const PERINTAH = `Salin seluruh teks dokumen PDF ini apa adanya, halaman demi halaman, dalam bahasa aslinya.
- Jangan meringkas, menerjemahkan, atau membetulkan ejaan.
- Tulis tabel sebagai baris teks: satu baris tabel per baris, sel dipisah " | ".
- Awali tiap halaman dengan baris "=== Halaman N ===".
- Tanda tangan, cap, dan logo cukup ditulis [tanda tangan], [cap], [logo].
Keluarkan hanya teks salinannya.`

async function main() {
  const pdf = process.argv[2]
  if (!pdf || !fs.existsSync(pdf)) throw new Error("Pakai: pnpm aturan:transkrip <folder>/peng.pdf")
  const data = fs.readFileSync(pdf).toString("base64")

  const client = new Anthropic()
  const pesan = await client.beta.messages
    .stream({
      model: MODEL,
      max_tokens: 64000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [
        {
          role: "user",
          content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data } },
            { type: "text", text: PERINTAH },
          ],
        },
      ],
    })
    .finalMessage()

  if (pesan.stop_reason === "refusal") throw new Error(`Claude menolak: ${pesan.stop_details?.explanation ?? "-"}`)
  if (pesan.stop_reason === "max_tokens") throw new Error("Teks terpotong (max_tokens); pecah PDF-nya per bagian.")
  const teks = pesan.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n")

  const tujuan = path.join(path.dirname(pdf), "peng.txt")
  fs.writeFileSync(tujuan, `[Disalin oleh ${pesan.model} dari ${path.basename(pdf)}]\n${teks}\n`)
  console.log(`${tujuan}: ${teks.length} karakter, ${pesan.usage.input_tokens} token masuk, ${pesan.usage.output_tokens} token keluar`)
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
