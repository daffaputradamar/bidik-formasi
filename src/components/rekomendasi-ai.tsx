"use client"

import { useEffect, useMemo, useState } from "react"
import {
  MagicWandIcon,
  ArrowsClockwiseIcon,
  ClockCounterClockwiseIcon,
  MapPinIcon,
  SparkleIcon,
  TrashIcon,
  WarningIcon,
} from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn, rapi, rentangGaji } from "@/lib/utils"
import { rapiPelamar } from "@/lib/pelamar"
import { WARNA_NADA, labelSaingan } from "@/lib/skor"
import type { Profil } from "@/lib/types"
import { PilPeluang } from "./formasi-card"
import type { Baris } from "@/lib/nilai"
import { Segmen, TombolSimpan } from "./kolom"
import type { Generasi } from "@/lib/rekomendasi"

const MAKS_KANDIDAT = 150
const MAKS_PER_JABATAN = 6
const PILIHAN_JUMLAH = [10, 15, 20]

const tanggal = (iso: string, gaya: "long" | "medium") =>
  new Date(iso).toLocaleString("id-ID", { dateStyle: gaya, timeStyle: "short" })

async function bacaJson(res: Response) {
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error ?? `Server membalas ${res.status}`)
  return json
}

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
  saringan = "",
}: {
  userId: string
  hasil: Baris[]
  semua: Baris[]
  profil: Profil
  shortlist: Record<string, string>
  onBuka: (id: string) => void
  onSimpan: (id: string) => void
  /** Saringan pencarian yang aktif, dalam kalimat; disimpan bersama rekomendasinya. */
  saringan?: string
}) {
  /** Yang terbaru dulu. null selama riwayat dimuat. */
  const [riwayat, setRiwayat] = useState<Generasi[] | null>(null)
  const [dipilihId, setDipilihId] = useState<string | null>(null)
  const [mauHapus, setMauHapus] = useState<string | null>(null)
  const [jumlah, setJumlah] = useState(10)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  const kandidat = useMemo(() => susunKandidat(hasil), [hasil])
  const byId = useMemo(() => new Map(semua.map((b) => [b.id, b])), [semua])
  const data = riwayat?.find((g) => g.id === dipilihId) ?? riwayat?.[0] ?? null

  useEffect(() => {
    let batal = false
    fetch("/api/ai/rekomendasi")
      .then(bacaJson)
      .then((r: Generasi[]) => {
        if (!batal) setRiwayat(r)
      })
      .catch((e: Error) => {
        if (batal) return
        setRiwayat([])
        setGalat(`Riwayat rekomendasi gagal dimuat: ${e.message}`)
      })
    return () => {
      batal = true
    }
  }, [userId])

  async function buat() {
    setSibuk(true)
    setGalat(null)
    try {
      const res = await fetch("/api/ai/rekomendasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: kandidat.map((b) => b.id), jumlah, profil, saringan }),
      })
      const baru: Generasi = await bacaJson(res)
      setRiwayat((r) => [baru, ...(r ?? [])])
      setDipilihId(baru.id)
    } catch (e) {
      setGalat(`Rekomendasi gagal dibuat: ${(e as Error).message}`)
    } finally {
      setSibuk(false)
    }
  }

  async function hapus(id: string) {
    setMauHapus(null)
    setGalat(null)
    try {
      await bacaJson(await fetch(`/api/ai/rekomendasi?id=${encodeURIComponent(id)}`, { method: "DELETE" }))
      setRiwayat((r) => r?.filter((g) => g.id !== id) ?? null)
    } catch (e) {
      setGalat(`Rekomendasi gagal dihapus: ${(e as Error).message}`)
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
            jumlah kursi, saingan, dan lokasi), lalu menyusun daftar pilihan beserta alasannya. Filter di bagian “Cari
            formasi” ikut dipakai.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Mau berapa pilihan?</span>
          <Segmen
            label="Jumlah pilihan"
            testId="jumlah-pilihan"
            value={String(jumlah)}
            onChange={(v) => setJumlah(Number(v))}
            opsi={PILIHAN_JUMLAH.map((n) => ({ value: String(n), isi: n }))}
          />
          <Button size="lg" className="sm:ml-auto" disabled={sibuk || !riwayat || kandidat.length === 0} onClick={buat}>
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
            {galat}
          </p>
        )}
      </section>

      {riwayat && riwayat.length > 0 && data && (
        <section aria-labelledby="judul-riwayat" className="rounded-2xl border bg-card p-4 sm:p-5">
          <h3 id="judul-riwayat" className="flex items-center gap-2 text-sm font-bold">
            <ClockCounterClockwiseIcon weight="bold" className="size-4" /> Riwayat rekomendasi ({riwayat.length})
          </h3>
          <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto">
            {riwayat.map((g) => {
              const aktif = g.id === data.id
              const waktu = tanggal(g.dibuat, "medium")
              return (
                <li key={g.id} className={cn("flex items-start gap-1 rounded-xl", aktif && "bg-muted")}>
                  {mauHapus === g.id ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2 p-2 text-sm">
                      <span className="mr-auto">Hapus rekomendasi {waktu}?</span>
                      <Button
                        size="sm"
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/85"
                        onClick={() => hapus(g.id)}
                      >
                        Ya, hapus
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setMauHapus(null)}>
                        Batal
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Button
                        variant="plain"
                        aria-current={aktif ? "true" : undefined}
                        onClick={() => setDipilihId(g.id)}
                        className="min-w-0 flex-1 flex-col items-stretch rounded-xl p-2 text-sm hover:bg-muted"
                      >
                        <span className="block font-semibold">
                          {waktu} · {g.rekomendasi.length} pilihan
                        </span>
                        {g.saringan && <span className="block truncate text-xs text-muted-foreground">{g.saringan}</span>}
                        <span className="block truncate text-muted-foreground">{g.ringkasan.split("\n")[0]}</span>
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Hapus rekomendasi ${waktu}`}
                        onClick={() => setMauHapus(g.id)}
                      >
                        <TrashIcon />
                      </Button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {data && (
        <>
          <section className="rounded-2xl bg-secondary p-4 text-secondary-foreground sm:p-5">
            <p className="flex items-center gap-2 text-sm font-bold">
              <SparkleIcon weight="fill" /> Kata AI
            </p>
            <p className="mt-1 leading-relaxed">{data.ringkasan}</p>
            <p className="mt-2 text-xs opacity-75">
              Dibuat {tanggal(data.dibuat, "long")} dari {data.dinilai} formasi
              {data.saringan && <> ({data.saringan})</>}. Buat ulang bila data dirimu atau filter berubah.
            </p>
          </section>

          <ol aria-label="Formasi pilihan AI" className="flex flex-col gap-3">
            {data.rekomendasi.map((r, i) => {
              const f = byId.get(r.id)
              if (!f) return null
              const s = labelSaingan(f)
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
                      <TombolSimpan
                        disimpan={disimpan}
                        onUbah={() => onSimpan(r.id)}
                        nama={`${rapi(f.jabatan)} di ${rapi(f.unit || f.lokasi)}`}
                        className="-mt-2 -mr-2"
                      />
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
                      {f.pelamar && (
                        <span>
                          <b>{rapiPelamar(f.pelamar).submit}</b> sudah submit di instansi
                        </span>
                      )}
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
