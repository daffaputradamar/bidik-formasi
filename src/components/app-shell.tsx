"use client"

import type { MouseEvent, ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { useTheme } from "next-themes"
import { UserButton } from "@clerk/nextjs"
import {
  ExamIcon,
  HeartIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  PencilSimpleIcon,
  SparkleIcon,
  SunIcon,
  type Icon,
} from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Merek } from "./merek"

export const BAGIAN = {
  jelajah: {
    label: "Cari formasi",
    pendek: "Cari",
    ikon: MagnifyingGlassIcon,
    deskripsi: "Saring formasi CASN 2026 dan lihat peluangmu di masing-masing.",
  },
  ai: {
    label: "Rekomendasi AI",
    pendek: "Rekomendasi",
    ikon: SparkleIcon,
    deskripsi: "AI memilihkan formasi terbaik dari pencarianmu, lengkap dengan alasannya.",
  },
  latihan: {
    label: "Latihan SKD",
    pendek: "Latihan",
    ikon: ExamIcon,
    deskripsi: "Kerjakan soal TWK, TIU, dan TKP, lalu lihat nilai dan pembahasannya.",
  },
  pilihanku: {
    label: "Pilihanku",
    pendek: "Pilihanku",
    ikon: HeartIcon,
    deskripsi: "Formasi yang kamu simpan untuk dibandingkan, lengkap dengan catatanmu.",
  },
} satisfies Record<string, { label: string; pendek: string; ikon: Icon; deskripsi: string }>

export type Bagian = keyof typeof BAGIAN

const adalahBagian = (x: string | null): x is Bagian => x != null && Object.hasOwn(BAGIAN, x)

/** The active section lives in `?bagian=`, so reload and the back button keep it. */
export function useBagian(): [Bagian, (b: Bagian) => void] {
  const params = useSearchParams()
  const b = params.get("bagian")
  const aktif = adalahBagian(b) ? b : "jelajah"
  const pindah = (baru: Bagian) => {
    if (baru === aktif) return
    const p = new URLSearchParams(params.toString())
    p.set("bagian", baru)
    window.history.pushState(null, "", `?${p}`)
    window.scrollTo({ top: 0 })
  }
  return [aktif, pindah]
}

/** The app's main action: a button in the page header on desktop, the raised center button on phones. */
export type AksiUtama = { label: string; onClick: () => void; disabled?: boolean }

type Props = {
  bagian: Bagian
  onPindah: (b: Bagian) => void
  jumlahPilihanku: number
  /** Compact profile summary for the sidebar card. */
  profil: ReactNode
  onUbahProfil: () => void
  /** Replaces the section's default one-line description. */
  deskripsi?: ReactNode
  aksiUtama?: AksiUtama
  children: ReactNode
}

export function AppShell({ bagian, onPindah, jumlahPilihanku, profil, onUbahProfil, deskripsi, aksiUtama, children }: Props) {
  const navProps = { bagian, onPindah, jumlahPilihanku }
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r bg-card p-4 lg:flex">
        <div className="px-2 pt-2">
          <Merek />
        </div>
        <Navigasi {...navProps} gaya="samping" />
        <section aria-label="Data diriku" className="mt-auto rounded-2xl bg-secondary p-4 text-secondary-foreground">
          <p className="text-xs font-semibold tracking-wide uppercase opacity-70">Data diriku</p>
          <div className="mt-2 text-sm">{profil}</div>
          <Button size="sm" className="mt-3 w-full" onClick={onUbahProfil}>
            <PencilSimpleIcon weight="bold" /> Ubah data diri
          </Button>
        </section>
        <div className="flex items-center justify-between gap-2 border-t px-1 pt-4">
          <UserButton />
          <TombolTema />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b bg-card/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <Merek />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Ubah data diri" onClick={onUbahProfil}>
              <PencilSimpleIcon weight="duotone" className="size-5" />
            </Button>
            <TombolTema />
            <UserButton />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-5 pb-36 sm:px-8 sm:pt-8 lg:pb-8">
          <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0 max-w-3xl">
              <h1 className="font-heading text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
                {BAGIAN[bagian].label}
              </h1>
              <div className="mt-1 text-muted-foreground">{deskripsi ?? <p>{BAGIAN[bagian].deskripsi}</p>}</div>
            </div>
            {aksiUtama && (
              <Button className="hidden lg:inline-flex" disabled={aksiUtama.disabled} onClick={aksiUtama.onClick}>
                <SparkleIcon weight="fill" /> {aksiUtama.label}
              </Button>
            )}
          </header>
          {children}
        </main>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pointer-events-auto mx-auto max-w-md rounded-[1.75rem] border bg-card/90 shadow-lg shadow-black/10 backdrop-blur-md">
          <Navigasi {...navProps} gaya="bawah" aksiUtama={aksiUtama} />
        </div>
      </div>
    </div>
  )
}

function Navigasi({
  bagian,
  onPindah,
  jumlahPilihanku,
  gaya,
  aksiUtama,
}: {
  bagian: Bagian
  onPindah: (b: Bagian) => void
  jumlahPilihanku: number
  gaya: "samping" | "bawah"
  aksiUtama?: AksiUtama
}) {
  const ikut = (b: Bagian) => (e: MouseEvent<HTMLAnchorElement>) => {
    // Ctrl/cmd/shift atau klik tengah tetap membuka bagian ini di tab baru.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onPindah(b)
  }
  const samping = gaya === "samping"
  const semua = Object.keys(BAGIAN) as Bagian[]
  const tengah = !samping && aksiUtama ? 2 : -1
  return (
    <nav aria-label="Navigasi utama">
      <ul className={samping ? "flex flex-col gap-1" : cn("grid items-end", tengah < 0 ? "grid-cols-4" : "grid-cols-5")}>
        {semua.flatMap((b, i) => {
          const { label, pendek, ikon: Ikon } = BAGIAN[b]
          const aktif = b === bagian
          const jumlah = b === "pilihanku" && jumlahPilihanku > 0 ? jumlahPilihanku : null
          const tautan = (
            <li key={b}>
              <a
                href={`?bagian=${b}`}
                onClick={ikut(b)}
                aria-current={aktif ? "page" : undefined}
                aria-label={samping ? undefined : label}
                className={cn(
                  "relative no-underline outline-ring/50 focus-visible:outline-2",
                  samping
                    ? "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                      : "flex flex-col items-center gap-0.5 px-1 pt-2.5 pb-2 text-[11px] leading-tight font-medium",
                  samping && (aktif ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"),
                  !samping && (aktif ? "text-primary" : "text-muted-foreground"),
                )}
              >
                <Ikon weight={aktif ? "fill" : "regular"} className={cn("size-5", aktif && "text-primary")} />
                {samping ? label : pendek}
                {jumlah != null && (
                  <>
                    {" "}
                    <span
                      className={cn(
                        "rounded-full bg-primary text-primary-foreground",
                        samping
                          ? "ml-auto px-2 text-xs"
                          : "absolute top-1 left-1/2 ml-1.5 min-w-4 px-1 text-center text-[10px] leading-4",
                      )}
                    >
                      {jumlah}
                    </span>
                  </>
                )}
              </a>
            </li>
          )
          if (i !== tengah || !aksiUtama) return [tautan]
          return [
            <li key="aksi-utama" className="flex justify-center">
              <button
                type="button"
                onClick={aksiUtama.onClick}
                disabled={aksiUtama.disabled}
                aria-label={aksiUtama.label}
                className="-mt-7 mb-2 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background transition-transform outline-ring/50 focus-visible:outline-2 active:scale-95 disabled:opacity-60"
              >
                <SparkleIcon weight="fill" className="size-6" />
              </button>
            </li>,
            tautan,
          ]
        })}
      </ul>
    </nav>
  )
}

function TombolTema() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Ganti tampilan terang/gelap"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <SunIcon weight="duotone" className="size-5 dark:hidden" />
      <MoonIcon weight="duotone" className="hidden size-5 dark:block" />
    </Button>
  )
}
