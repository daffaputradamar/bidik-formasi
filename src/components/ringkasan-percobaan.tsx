"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowsClockwiseIcon, CheckCircleIcon, SparkleIcon, TargetIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { Poin, Ringkasan } from "@/lib/ringkasan"
import { mintaJson } from "./latihan-skd"

/**
 * Permintaan yang sedang berjalan per percobaan, supaya efek yang berjalan dua kali (StrictMode)
 * atau kartu yang dipasang ulang tidak memakai jatah AI dua kali.
 */
const berjalan = new Map<string, Promise<Ringkasan>>()

function minta(id: string, ke: number) {
  const k = `${id}:${ke}`
  let p = berjalan.get(k)
  if (!p) {
    p = mintaJson<{ ringkasan: Ringkasan }>(`/api/latihan/${id}/ringkasan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ke }),
    })
      .then((r) => r.ringkasan)
      .finally(() => berjalan.delete(k))
    berjalan.set(k, p)
  }
  return p
}

/**
 * Ringkasan AI satu percobaan yang sudah dinilai. Untuk percobaan terbaru ringkasan diminta
 * otomatis; untuk percobaan lama hanya lewat tombol, karena setiap ringkasan baru memakai jatah AI.
 */
export function RingkasanPercobaan({
  tryoutId,
  ke,
  ringkasan,
  otomatis,
  onTersimpan,
}: {
  tryoutId: string
  ke: number
  ringkasan: Ringkasan | null
  otomatis: boolean
  onTersimpan: (r: Ringkasan) => void
}) {
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const sudahOtomatis = useRef(false)

  async function buat() {
    setMemuat(true)
    setGalat(null)
    try {
      onTersimpan(await minta(tryoutId, ke))
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Ringkasan gagal disusun.")
    } finally {
      setMemuat(false)
    }
  }

  useEffect(() => {
    if (!otomatis || ringkasan || sudahOtomatis.current) return
    sudahOtomatis.current = true
    void buat()
    // Hanya sekali saat kartu dipasang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section aria-label="Ringkasan AI" className="flex flex-col gap-3 rounded-2xl border bg-card p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-heading text-lg font-bold">
        <SparkleIcon weight="duotone" className="size-5 text-primary" /> Ringkasan percobaan ke-{ke}
      </h3>
      {ringkasan ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <Kelompok judul="Sudah bagus" poin={ringkasan.kuat} nada="bagus" />
            <Kelompok judul="Perlu ditingkatkan" poin={ringkasan.perbaiki} nada="tingkatkan" />
          </div>
          {ringkasan.langkah.length > 0 && (
            <div>
              <h4 className="text-sm font-bold">Langkah berikutnya</h4>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                {ringkasan.langkah.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            </div>
          )}
        </>
      ) : memuat ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Spinner /> AI sedang membaca hasilmu…
        </p>
      ) : (
        <div className="flex flex-col items-start gap-2">
          {galat ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              Ringkasan gagal disusun: {galat}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              AI membaca jawabanmu di percobaan ini dan merangkum yang sudah bagus dan yang perlu ditingkatkan. Memakai satu jatah
              AI hari ini.
            </p>
          )}
          <Button variant={galat ? "outline" : "default"} onClick={buat}>
            {galat ? <ArrowsClockwiseIcon weight="bold" /> : <SparkleIcon weight="fill" />} {galat ? "Coba lagi" : "Buat ringkasan"}
          </Button>
        </div>
      )}
    </section>
  )
}

function Kelompok({ judul, poin, nada }: { judul: string; poin: Poin[]; nada: "bagus" | "tingkatkan" }) {
  if (poin.length === 0) return null
  const Ikon = nada === "bagus" ? CheckCircleIcon : TargetIcon
  return (
    <section aria-label={judul} className={nada === "bagus" ? "rounded-xl bg-good-soft p-4" : "rounded-xl bg-fair-soft p-4"}>
      <h4 className={nada === "bagus" ? "flex items-center gap-1.5 font-bold text-good" : "flex items-center gap-1.5 font-bold text-fair"}>
        <Ikon weight="fill" className="size-5" /> {judul}
      </h4>
      <ul className="mt-2 space-y-2 text-sm">
        {poin.map((p, i) => (
          <li key={i}>
            <p className="font-semibold">{p.judul}</p>
            <p className="leading-relaxed text-foreground/85">{p.isi}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
