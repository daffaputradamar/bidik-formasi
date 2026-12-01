import { expect, test } from "vitest"
import { AKREDITASI_AWAL, memenuhiAkreditasi, ringkasAkreditasi, syaratAkreditasi } from "./akreditasi"

const TRANSKRIP =
  "Transkrip nilai asli yang memuat IPK. Bagi pelamar lulusan perguruan tinggi dalam negeri, wajib melampirkan sertifikat atau tangkapan layar (screen capture) akreditasi perguruan tinggi dan/atau program studi pada saat tanggal kelulusan dari BAN-PT/PDDikti//LAM."
const LULUSAN_TERBAIK =
  " Bukti predikat lulusan terbaik (cum laude) ; dan  Bukti akreditasi  perguruan tinggi  dan  program studi masing-masing  A/Unggul  pada saat tanggal kelulusan"

test("requirement documents map to what the portal actually says about akreditasi", () => {
  expect(syaratAkreditasi(["Pasfoto", TRANSKRIP])).toBe("bukti")
  expect(syaratAkreditasi([TRANSKRIP, LULUSAN_TERBAIK])).toBe("unggul")
  expect(syaratAkreditasi(["Pasfoto", "Ijazah asli", "Transkrip nilai asli yang memberikan informasi IPK"])).toBe("tidak")
  expect(syaratAkreditasi(["Surat <b>Akreditasi</b> Perguruan Tinggi dan atau Program Studi"])).toBe("bukti")
})

test("the A/Unggul + cum laude rule is judged only when the profile gives enough to judge it", () => {
  const saya = (pt: "unggul" | "baik-sekali" | null, prodi: "unggul" | "baik-sekali" | null, cumlaude: boolean) => ({ pt, prodi, cumlaude })
  expect(memenuhiAkreditasi("unggul", saya("unggul", "unggul", true))).toBe(true)
  expect(memenuhiAkreditasi("unggul", saya("unggul", "unggul", false))).toBe(false)
  expect(memenuhiAkreditasi("unggul", saya("baik-sekali", null, true))).toBe(false)
  expect(memenuhiAkreditasi("unggul", saya("unggul", null, true))).toBe(null)
  expect(memenuhiAkreditasi("unggul", AKREDITASI_AWAL)).toBe(null)
  // The portal publishes no minimum for ordinary formasi, so nothing is ruled out.
  expect(memenuhiAkreditasi("bukti", saya("baik-sekali", "baik-sekali", false))).toBe(null)
  expect(memenuhiAkreditasi("tidak", saya("baik-sekali", "baik-sekali", false))).toBe(null)
})

test("the profile summary names both grades, or nothing when neither is set", () => {
  expect(ringkasAkreditasi(AKREDITASI_AWAL)).toBe(null)
  expect(ringkasAkreditasi({ pt: "baik-sekali", prodi: "unggul", cumlaude: true })).toBe("kampus B, prodi A, cum laude")
  expect(ringkasAkreditasi({ pt: "unggul", prodi: null, cumlaude: false })).toBe("kampus A, prodi ?")
})
