import { expect, test } from "vitest"
import { pemisahSaran } from "./saran"

const alirkan = (potongan: string[]) => {
  const p = pemisahSaran()
  const tampil = potongan.map((d) => p.tulis(d)).join("")
  const { sisa, saran } = p.akhir()
  return { tampil: tampil + sisa, saran }
}

test("the suggestion block never reaches the user, even when the marker is split across chunks", () => {
  const hasil = alirkan(["Kantornya di Jombang.\n\n<sa", "ran>\n- Ada formasi di ", "Jombang?\n- Bandingkan dengan Surabaya\n</saran>"])
  expect(hasil.tampil).toBe("Kantornya di Jombang.\n\n")
  expect(hasil.saran).toEqual(["Ada formasi di Jombang?", "Bandingkan dengan Surabaya"])
})

test("a '<' that is not the marker is shown as soon as it is clearly not one", () => {
  const p = pemisahSaran()
  expect(p.tulis("IPK <")).toBe("IPK ")
  expect(p.tulis(" 3,00 berarti gugur")).toBe("< 3,00 berarti gugur")
  expect(p.akhir()).toEqual({ sisa: "", saran: [] })
})

test("an answer without a suggestion block passes through whole", () => {
  expect(alirkan(["Tidak ditemukan di data formasi maupun di internet."])).toEqual({
    tampil: "Tidak ditemukan di data formasi maupun di internet.",
    saran: [],
  })
})

test("at most four suggestions are kept, numbered or bulleted", () => {
  expect(alirkan(["<saran>\n1. a\n2) b\n* c\n- d\n- e\n</saran>"]).saran).toEqual(["a", "b", "c", "d"])
})
