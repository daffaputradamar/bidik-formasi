"use client"

import { useEffect, useState, type ReactNode } from "react"
import { ArrowsInIcon, ArrowsOutIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"

const KUNCI = "bidik:mode-fokus"

/**
 * Tryout yang sedang dikerjakan menutupi seluruh layar: tanpa sidebar, header aplikasi, maupun navigasi
 * bawah. Aktif sejak awal; pilihan mematikannya diingat di perangkat ini.
 */
export function ModeFokus({ children }: { children: ReactNode }) {
  const [fokus, setFokus] = useState(() => typeof window === "undefined" || localStorage.getItem(KUNCI) !== "0")

  const ganti = (b: boolean) => {
    setFokus(b)
    localStorage.setItem(KUNCI, b ? "1" : "0")
  }

  useEffect(() => {
    if (!fokus) return
    const semula = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = semula
    }
  }, [fokus])

  const tombol = (
    <Button variant="ghost" size="sm" className="self-end text-muted-foreground" onClick={() => ganti(!fokus)}>
      {fokus ? <ArrowsInIcon weight="bold" /> : <ArrowsOutIcon weight="bold" />}
      {fokus ? "Keluar mode fokus" : "Mode fokus"}
    </Button>
  )

  if (!fokus) {
    return (
      <div className="flex flex-col gap-2">
        {tombol}
        {children}
      </div>
    )
  }
  return (
    <div
      data-fokus=""
      role="region"
      aria-label="Mode fokus tryout"
      className="group/fokus fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 pt-2 pb-8 sm:px-8">
        {tombol}
        {children}
      </div>
    </div>
  )
}
