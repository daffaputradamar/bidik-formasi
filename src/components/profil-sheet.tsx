"use client"

import { CheckIcon } from "@phosphor-icons/react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { WILAYAH } from "@/lib/wilayah"
import { PRIORITAS, prioritasAktif } from "@/lib/skor"
import type { Bobot, Profil } from "@/lib/types"

const GESER: { k: keyof Bobot; judul: string }[] = [
  { k: "kebutuhan", judul: "Jumlah kursi" },
  { k: "saingan", judul: "Sedikitnya saingan" },
  { k: "penempatan", judul: "Lokasi penempatan" },
]

function Langkah({ n, judul, ket, children }: { n: number; judul: string; ket?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {n}
        </span>
        <div>
          <h3 className="text-base font-bold">{judul}</h3>
          {ket && <p className="text-sm text-muted-foreground">{ket}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2 pl-10">{children}</div>
    </section>
  )
}

export function ProfilSheet({
  open,
  onOpenChange,
  profil,
  setProfil,
  daftarJurusan,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  profil: Profil
  setProfil: (p: Profil | ((l: Profil) => Profil)) => void
  daftarJurusan: string[]
}) {
  const total = profil.bobot.kebutuhan + profil.bobot.saingan + profil.bobot.penempatan || 1
  const jurusanDikenal = !profil.jurusan || daftarJurusan.includes(profil.jurusan.trim().toUpperCase())
  const aktif = prioritasAktif(profil.bobot)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-full gap-0 overflow-y-auto data-[side=left]:sm:max-w-lg">
        <SheetHeader className="p-6 pb-4">
          <SheetTitle className="font-heading text-2xl font-bold">Ceritakan tentang kamu</SheetTitle>
          <SheetDescription className="text-sm">
            Empat pertanyaan singkat supaya kami bisa menunjukkan formasi yang paling pas. Bisa diubah kapan saja.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-7 px-6 pb-6">
          <Langkah n={1} judul="Apa jurusanmu?" ket="Tulis sesuai ijazah, lalu pilih dari saran yang muncul.">
            <Input
              list="daftar-jurusan"
              value={profil.jurusan}
              onChange={(e) => setProfil((p) => ({ ...p, jurusan: e.target.value.toUpperCase() }))}
              placeholder="contoh: S-1 TEKNIK INFORMATIKA"
            />
            <datalist id="daftar-jurusan">
              {daftarJurusan.map((j) => (
                <option key={j} value={j} />
              ))}
            </datalist>
            {!jurusanDikenal && (
              <p className="text-sm text-destructive">
                Belum ada formasi dengan penulisan ini. Coba pilih salah satu saran yang muncul saat mengetik.
              </p>
            )}
          </Langkah>

          <Langkah n={2} judul="Berapa usiamu?" ket="Supaya formasi dengan batas usia yang tidak cocok bisa disembunyikan.">
            <Input
              type="number"
              inputMode="numeric"
              min={17}
              max={60}
              value={profil.usia ?? ""}
              onChange={(e) => setProfil((p) => ({ ...p, usia: e.target.value ? Number(e.target.value) : null }))}
              placeholder="boleh dikosongkan"
              className="w-40"
            />
          </Langkah>

          <Langkah n={3} judul="Ingin ditempatkan di mana?" ket="Boleh pilih lebih dari satu, atau kosongkan bila bebas.">
            <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
              {Object.keys(WILAYAH).map((w) => {
                const dipilih = profil.provinsi.includes(w)
                return (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={dipilih}
                    onClick={() =>
                      setProfil((p) => ({
                        ...p,
                        provinsi: dipilih ? p.provinsi.filter((x) => x !== w) : [...p.provinsi, w],
                      }))
                    }
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm transition-colors",
                      dipilih ? "border-primary bg-primary font-semibold text-primary-foreground" : "bg-card hover:bg-muted",
                    )}
                  >
                    {w}
                  </button>
                )
              })}
            </div>
            <Input
              value={profil.kataKunciLokasi}
              onChange={(e) => setProfil((p) => ({ ...p, kataKunciLokasi: e.target.value }))}
              placeholder="atau ketik nama kota, pisahkan koma: Surabaya, Malang"
            />
          </Langkah>

          <Langkah n={4} judul="Mana yang paling penting buatmu?">
            <div className="grid gap-2 sm:grid-cols-2">
              {PRIORITAS.map((p) => {
                const dipilih = aktif?.id === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={dipilih}
                    onClick={() => setProfil((l) => ({ ...l, bobot: p.bobot }))}
                    className={cn(
                      "relative rounded-xl border p-3 text-left transition-colors",
                      dipilih ? "border-primary bg-secondary" : "bg-card hover:bg-muted",
                    )}
                  >
                    {dipilih && <CheckIcon weight="bold" className="absolute top-3 right-3 size-4 text-primary" />}
                    <span className="block text-sm font-bold">{p.judul}</span>
                    <span className="block text-xs text-muted-foreground">{p.ket}</span>
                  </button>
                )
              })}
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                Atur sendiri lebih rinci{!aktif && " (sedang dipakai)"}
              </summary>
              <div className="mt-3 flex flex-col gap-3">
                {GESER.map(({ k, judul }) => (
                  <label key={k} className="flex flex-col gap-1">
                    <span className="flex justify-between">
                      <span>{judul}</span>
                      <b>{Math.round((profil.bobot[k] / total) * 100)}%</b>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={profil.bobot[k]}
                      onChange={(e) => setProfil((p) => ({ ...p, bobot: { ...p.bobot, [k]: Number(e.target.value) } }))}
                      className="accent-primary"
                    />
                  </label>
                ))}
              </div>
            </details>
          </Langkah>
        </div>

        <div className="sticky bottom-0 mt-auto border-t bg-popover p-4">
          <Button size="lg" className="h-12 w-full text-base" onClick={() => onOpenChange(false)}>
            Tampilkan formasi untukku
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
