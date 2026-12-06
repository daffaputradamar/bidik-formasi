import { expect, test } from "vitest"
import { rapiRujukan, tautanRujukan } from "./rujukan"

test("a citation links to the verified official document and names the part", () => {
  expect(tautanRujukan({ sumber: "uud-1945", bagian: "Pasal 24C ayat (1)" })).toEqual({
    judul: "UUD NRI Tahun 1945 (satu naskah, Setjen MPR), Pasal 24C ayat (1)",
    url: "https://jdih.bkn.go.id/common/dokumen/UUD%20NEGARA%20RI%201945.pdf",
  })
})

test("a KBBI citation opens the entry for its word", () => {
  expect(tautanRujukan({ sumber: "kbbi", bagian: "Efektif" }).url).toBe("https://kbbi.kemendikdasmen.go.id/entri/efektif")
})

test("unknown sources, duplicates, and a KBBI citation without a word are dropped, keeping at most three", () => {
  expect(
    rapiRujukan([
      { sumber: "wikipedia", bagian: "x" },
      { sumber: "uud-1945", bagian: "Pasal 1 ayat (3)" },
      { sumber: "uud-1945", bagian: "pasal 1  ayat (3)" },
      { sumber: "kbbi", bagian: " " },
      { sumber: "eyd-v", bagian: "" },
      { sumber: "uu-20-2023", bagian: "Pasal 4" },
      { sumber: "uu-25-2009", bagian: "Pasal 1" },
    ]),
  ).toEqual([
    { sumber: "uud-1945", bagian: "Pasal 1 ayat (3)" },
    { sumber: "eyd-v", bagian: "" },
    { sumber: "uu-20-2023", bagian: "Pasal 4" },
  ])
})
