import { z } from "zod"
import { AKREDITASI_AWAL, PERINGKAT } from "./akreditasi"

const persen = z.number().min(0).max(100)
export const SkemaProfil = z.object({
  jurusan: z.string().max(200),
  usia: z.number().int().min(10).max(100).nullable(),
  provinsi: z.array(z.string().max(60)).max(40),
  kataKunciLokasi: z.string().max(300),
  bobot: z.object({ kebutuhan: persen, saingan: persen, penempatan: persen }),
  akreditasi: z
    .object({
      pt: z.enum(PERINGKAT).nullable(),
      prodi: z.enum(PERINGKAT).nullable(),
      cumlaude: z.boolean(),
    })
    .default(AKREDITASI_AWAL),
  ipk: z.number().min(0).max(4).nullable().default(null),
  sudahDiisi: z.boolean(),
})
