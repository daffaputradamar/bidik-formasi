import data from "@/data/aturan-instansi.json"
import type { AturanInstansi } from "./aturan"

export const ATURAN = new Map((data as unknown as AturanInstansi[]).map((a) => [`${a.instansi}|${a.event}`, a]))

export const aturanUntuk = (f: { instansi: string; event: string }) => ATURAN.get(`${f.instansi}|${f.event}`)
