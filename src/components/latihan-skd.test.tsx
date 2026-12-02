import { expect, test } from "vitest"
import { CETAK_BIRU } from "@/lib/latihan"
import { IKON_ASPEK } from "./latihan-skd"

test("every aspect in the blueprint has its own icon in the Sebaran panel", () => {
  expect(CETAK_BIRU.map((c) => c.topik).filter((t) => !IKON_ASPEK[t])).toEqual([])
  expect(new Set(Object.values(IKON_ASPEK)).size).toBe(CETAK_BIRU.length)
})
