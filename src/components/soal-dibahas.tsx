"use client"

import { createContext, useContext, useEffect } from "react"
import type { RujukanSoal } from "@/lib/ai/peristiwa"

/** Soal yang sedang dibuka di pembahasan, supaya tombol Tanya AI di kerangka aplikasi bisa membahasnya. */
export type SoalDibahas = RujukanSoal & { nomor: number; topik: string }

const Lapor = createContext<(s: SoalDibahas | null) => void>(() => {})

export const PenyediaSoalDibahas = Lapor.Provider

/** Melaporkan soal yang sedang dibuka selama komponen pemanggil tampil. */
export function useLaporSoalDibahas(s: SoalDibahas) {
  const lapor = useContext(Lapor)
  const { tryoutId, ke, kunci, nomor, topik } = s
  useEffect(() => {
    lapor({ tryoutId, ke, kunci, nomor, topik })
    return () => lapor(null)
  }, [lapor, tryoutId, ke, kunci, nomor, topik])
}
