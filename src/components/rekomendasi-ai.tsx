"use client"

import { useMemo, useState } from "react"
import { MagicWandIcon, ArrowsClockwiseIcon, HeartIcon, MapPinIcon, SparkleIcon, WarningIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn, rapi, rentangGaji } from "@/lib/utils"
import { useLocal } from "@/hooks/use-local"
import { WARNA_NADA, labelSaingan } from "@/lib/skor"
import type { Profil } from "@/lib/types"
import { PilPeluang, type Baris } from "./formasi-card"

interface Tersimpan {
  ringkasan: string
  rekomendasi: { id: string; alasan: string; perhatian: string }[]
  dinilai: number
  dibuat: string
}

const MAKS_KANDIDAT = 150
const MAKS_PER_JABATAN = 6
const PILIHAN_JUMLAH = [10, 15, 20]

/**
 * Kandidat untuk AI: peluang terbaik dulu, tapi dibatasi per jabatan+instansi
 * supaya satu jabatan yang punya ratusan unit tidak memenuhi seluruh daftar.
 */
function susunKandidat(hasil: Baris[]): Baris[] {
  const hitung = new Map<string, number>()
  const out: Baris[] = []
  for (const b of [...hasil].sort((a, z) => z.skor.total - a.skor.total || z.jumlah - a.jumlah)) {
    const k = `${b.jabatan}|${b.instansi}`
    const n = hitung.get(k) ?? 0
    if (n >= MAKS_PER_JABATAN) continue
    hitung.set(k, n + 1)
    out.push(b)
    if (out.length >= MAKS_KANDIDAT) break
  }
  return out
}

export function RekomendasiAi({
  userId,
  hasil,
  semua,
  profil,
  shortlist,
  onBuka,
  onSimpan,
}: {
  userId: string
  hasil: Baris[]
  semua: Baris[]
  profil: Profil
  shortlist: Record<string, string>
  onBuka: (id: string) => void
  onSimpan: (id: string) => void
}) {
  const [data, setData] = useLocal<Tersimpan | null>(`sscasn.rekomendasi.${userId}`, null)
  const [jumlah, setJumlah] = useState(10)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  const kandidat = useMemo(() => susunKandidat(hasil), [hasil])
  const byId = useMemo(() => new Map(semua.map((b) => [b.id, b])), [semua])

  async function buat() {
    setSibuk(true)
    setGalat(null)
    try {
      const res = await fetch("/api/ai/rekomendasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: kandidat.map((b) => b.id), jumlah, profil }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.rekomendasi) throw new Error(json?.error ?? `Server membalas ${res.status}`)
      setData(json as Tersimpan)
    } catch (e) {
      setGalat((e as Error).message)
    } finally {
      setSibuk(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-3xl border bg-card p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
            <MagicWandIcon weight="duotone" className="size-6 text-primary" /> Biar AI yang memilihkan
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            AI membaca <b className="text-foreground">{kandidat.length} formasi</b> terbaik dari pencarianmu saat ini (tugas,
            jumlah kursi, saingan, dan lokasi), lalu menyusun daftar pilihan beserta alasannya. Filter di tab “Cari
            formasi” ikut dipakai.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Mau berapa pilihan?</span>
          <div className="flex gap-1 rounded-full bg-muted p-1">
            {PILIHAN_JUMLAH.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={jumlah === n}
                onClick={() => setJumlah(n)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                  jumlah === n ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {n}
              </button>
            ))}
          </div>
          <Button size="lg" className="h-11 sm:ml-auto" disabled={sibuk || kandidat.length === 0} onClick={buat}>
            {sibuk ? <Spinner /> : data ? <ArrowsClockwiseIcon weight="bold" /> : <SparkleIcon weight="fill" />}
            {sibuk ? "AI sedang menimbang…" : data ? "Buat ulang rekomendasi" : `Pilihkan ${jumlah} terbaik`}
          </Button>
        </div>
        {sibuk && (
          <p className="text-sm text-muted-foreground">Biasanya butuh sekitar satu menit. Halaman ini boleh ditinggal terbuka.</p>
        )}
        {kandidat.length === 0 && (
          <p className="text-sm text-destructive">Belum ada formasi yang cocok dengan pencarianmu. Longgarkan filter dulu.</p>
        )}
        {galat && (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            Rekomendasi gagal dibuat: {galat}
          </p>
        )}
      </section>

      {data && (
        <>
          <section className="rounded-2xl bg-secondary p-4 text-secondary-foreground sm:p-5">
            <p className="flex items-center gap-2 text-sm font-bold">
              <SparkleIcon weight="fill" /> Kata AI
            </p>
            <p className="mt-1 leading-relaxed">{data.ringkasan}</p>
            <p className="mt-2 text-xs opacity-75">
              Dibuat {new Date(data.dibuat).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })} dari{" "}
              {data.dinilai} formasi. Buat ulang bila data dirimu atau filter berubah.
            </p>
          </section>

          <ol className="flex flex-col gap-3">
            {data.rekomendasi.map((r, i) => {
              const f = byId.get(r.id)
              if (!f) return null
              const s = labelSaingan(f.nJurusan, f.semuaJurusan)
              const disimpan = r.id in shortlist
              return (
                <li key={r.id} className="flex gap-3 rounded-2xl border bg-card p-4 shadow-xs sm:gap-4 sm:p-5">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-full text-base font-extrabold",
                      i < 3 ? "bg-primary text-primary-foreground" : "bg-muted",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-heading text-lg leading-snug font-bold">{rapi(f.jabatan)}</h3>
                        <p className="text-sm text-muted-foreground">{f.instansi}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSimpan(r.id)}
                        aria-pressed={disimpan}
                        aria-label={disimpan ? "Hapus dari Pilihanku" : "Simpan ke Pilihanku"}
                        className={cn(
                          "-mt-1 -mr-1 shrink-0 rounded-full p-2 transition-colors",
                          disimpan ? "text-rose-500" : "text-muted-foreground hover:bg-muted hover:text-rose-500",
                        )}
                      >
                        <HeartIcon weight={disimpan ? "fill" : "regular"} className="size-5" />
                      </button>
                    </div>

                    <p className="mt-1.5 flex items-start gap-1.5 text-sm">
                      <MapPinIcon weight="duotone" className={cn("mt-0.5 size-4 shrink-0", f.cocokLokasi ? "text-good" : "text-muted-foreground")} />
                      <span>
                        <b className={cn(f.cocokLokasi && "text-good")}>{f.prov ?? "Kantor pusat / belum jelas"}</b>
                        <span className="text-muted-foreground"> · {rapi(f.unit || f.lokasi)}</span>
                      </span>
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                      <PilPeluang total={f.skor.total} />
                      <span>
                        <b>{f.jumlah.toLocaleString("id-ID")}</b> kursi
                      </span>
                      <span className={WARNA_NADA[s.nada].teks}>{s.teks}</span>
                      {(f.gajiMin != null || f.gajiMax != null) && (
                        <span className="text-muted-foreground">{rentangGaji(f.gajiMin, f.gajiMax)}</span>
                      )}
                    </div>

                    <p className="mt-3 leading-relaxed">{r.alasan}</p>
                    {r.perhatian.trim() && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-fair-soft px-2.5 py-2 text-sm text-fair">
                        <WarningIcon weight="fill" className="mt-0.5 size-4 shrink-0" />
                        <span>{r.perhatian}</span>
                      </p>
                    )}

                    <Button variant="outline" size="sm" className="mt-3" onClick={() => onBuka(r.id)}>
                      Lihat selengkapnya
                    </Button>
                  </div>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </div>
  )
}
