"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { PROFIL_AWAL, type Profil } from "@/lib/types"

/**
 * Data diri pengguna, disimpan di server supaya sama di semua perangkat.
 * Perubahan langsung terlihat di layar dan dikirim ke server setelah jeda singkat.
 */
export function useProfil(onGalat: (pesan: string | null) => void) {
  const [profil, setNilai] = useState<Profil>(PROFIL_AWAL)
  const [siap, setSiap] = useState(false)
  const tunda = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    fetch("/api/profil")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`server membalas ${r.status}`))))
      .then((p: Partial<Profil> | null) => {
        // Gabung dengan nilai awal supaya field baru tetap punya default.
        if (p) setNilai({ ...PROFIL_AWAL, ...p, bobot: { ...PROFIL_AWAL.bobot, ...p.bobot }, akreditasi: { ...PROFIL_AWAL.akreditasi, ...p.akreditasi } })
      })
      .catch((e) => onGalat(`Data dirimu gagal dimuat (${e.message}). Sementara dipakai pengaturan awal.`))
      .finally(() => setSiap(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setProfil = useCallback(
    (v: Profil | ((lama: Profil) => Profil)) => {
      setNilai((lama) => {
        const baru = typeof v === "function" ? v(lama) : v
        if (tunda.current) clearTimeout(tunda.current)
        tunda.current = setTimeout(() => {
          fetch("/api/profil", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(baru),
          })
            .then((r) => {
              if (!r.ok) throw new Error(`server membalas ${r.status}`)
              onGalat(null)
            })
            .catch((e) => onGalat(`Data dirimu gagal disimpan (${e.message}).`))
        }, 700)
        return baru
      })
    },
    [onGalat],
  )

  return [profil, setProfil, siap] as const
}
