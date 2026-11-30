"use client"

import { useCallback, useEffect, useState } from "react"

/** useState yang disimpan di localStorage; `siap` true setelah nilai tersimpan dimuat. */
export function useLocal<T>(kunci: string, awal: T) {
  const [nilai, setNilai] = useState<T>(awal)
  const [siap, setSiap] = useState(false)

  useEffect(() => {
    try {
      const s = localStorage.getItem(kunci)
      if (s != null) {
        const v = JSON.parse(s)
        // Gabung dengan nilai awal supaya field baru tetap punya default.
        // Membaca localStorage hanya bisa setelah mount (tidak ada di server).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setNilai(
          v && typeof v === "object" && !Array.isArray(v) && awal && typeof awal === "object"
            ? { ...awal, ...v }
            : v,
        )
      }
    } catch {
      // localStorage tidak tersedia / isi rusak: pakai nilai awal.
    }
    setSiap(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci])

  const simpan = useCallback(
    (v: T | ((lama: T) => T)) => {
      setNilai((lama) => {
        const baru = typeof v === "function" ? (v as (l: T) => T)(lama) : v
        try {
          localStorage.setItem(kunci, JSON.stringify(baru))
        } catch {
          // abaikan
        }
        return baru
      })
    },
    [kunci],
  )

  return [nilai, simpan, siap] as const
}
