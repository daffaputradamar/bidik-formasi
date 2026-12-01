import type Anthropic from "@anthropic-ai/sdk"
import { expect, test } from "vitest"
import { sumberDikutip } from "./sumber"

const teks = (text: string, urls: [string, string | null][]) =>
  ({
    type: "text",
    text,
    citations: urls.map(([url, title]) => ({ type: "web_search_result_location", url, title, cited_text: "", encrypted_index: "" })),
  }) as unknown as Anthropic.Beta.BetaContentBlock

test("the sources are the pages the answer cites, once each, in order", () => {
  const isi = [
    teks("Kantornya di ", []),
    teks("Jl. Raya Mojoagung No.52, Kabupaten Jombang", [["https://balaisurabaya.ditjenbun.pertanian.go.id/profil/", "Profil BBPPTP Surabaya"]]),
    teks(", telepon (0321) 496430.", [
      ["https://balaisurabaya.ditjenbun.pertanian.go.id/profil/", "Profil BBPPTP Surabaya"],
      ["https://sippn.menpan.go.id/instansi/169544", null],
    ]),
  ]
  expect(sumberDikutip(isi)).toEqual([
    { url: "https://balaisurabaya.ditjenbun.pertanian.go.id/profil/", judul: "Profil BBPPTP Surabaya" },
    { url: "https://sippn.menpan.go.id/instansi/169544", judul: "https://sippn.menpan.go.id/instansi/169544" },
  ])
})

test("an answer without citations has no sources", () => {
  expect(sumberDikutip([teks("Tidak ditemukan di data formasi maupun di internet.", [])])).toEqual([])
})
