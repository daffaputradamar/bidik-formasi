import type Anthropic from "@anthropic-ai/sdk"
import type { Tautan } from "./peristiwa"

/** Halaman web yang dikutip jawaban, satu entri per alamat, urut kemunculan. */
export function sumberDikutip(isi: Anthropic.Beta.BetaContentBlock[]): Tautan[] {
  const perUrl = new Map<string, Tautan>()
  for (const b of isi) {
    if (b.type !== "text") continue
    for (const c of b.citations ?? []) {
      if (c.type === "web_search_result_location" && !perUrl.has(c.url)) perUrl.set(c.url, { url: c.url, judul: c.title ?? c.url })
    }
  }
  return [...perUrl.values()]
}
