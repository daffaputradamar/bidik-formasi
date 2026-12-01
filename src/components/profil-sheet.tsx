"use client"

import { useState } from "react"
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"
import { Toggle, ToggleGroup } from "@ui-sdk/react/toggle"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Cek, Geser, Lipat, Pilih, PilihJurusan } from "./kolom"
import { WILAYAH } from "@/lib/wilayah"
import { PRIORITAS, prioritasAktif } from "@/lib/skor"
import type { Bobot, Profil } from "@/lib/types"
import { LABEL_PERINGKAT, PERINGKAT, type AkreditasiSaya, type Peringkat } from "@/lib/akreditasi"

const OPSI_PERINGKAT = PERINGKAT.map((p) => ({ value: p, label: LABEL_PERINGKAT[p] }))

const GESER: { k: keyof Bobot; judul: string }[] = [
  { k: "kebutuhan", judul: "Jumlah kursi" },
  { k: "saingan", judul: "Sedikitnya saingan" },
  { k: "penempatan", judul: "Daerah penempatan" },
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
  const aktif = prioritasAktif(profil.bobot)
  const [teksIpk, setTeksIpk] = useState(profil.ipk == null ? "" : String(profil.ipk).replace(".", ","))
  const ubahIpk = (v: string) => {
    const bersih = v.replace(/[^\d.,]/g, "").replace(".", ",").slice(0, 4)
    setTeksIpk(bersih)
    const n = Number(bersih.replace(",", "."))
    setProfil((p) => ({ ...p, ipk: bersih && n > 0 && n <= 4 ? n : null }))
  }
  const ubahAkreditasi = (ubah: Partial<AkreditasiSaya>) =>
    setProfil((p) => ({ ...p, akreditasi: { ...p.akreditasi, ...ubah } }))

  return (
    <Sheet side="left" open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SheetHeader className="p-6 pb-4">
            <SheetTitle className="text-2xl">Ceritakan tentang kamu</SheetTitle>
            <SheetDescription>
              Lima pertanyaan singkat supaya kami bisa menunjukkan formasi yang paling pas. Bisa diubah kapan saja.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-col gap-7 px-6 pb-6">
            <Langkah n={1} judul="Apa jurusanmu?" ket="Ketik sebagian nama jurusan di ijazahmu, lalu pilih dari daftar.">
              <PilihJurusan
                value={profil.jurusan}
                onChange={(v) => setProfil((p) => ({ ...p, jurusan: v }))}
                daftar={daftarJurusan}
              />
            </Langkah>

            <Langkah
              n={2}
              judul="Berapa usiamu?"
              ket="Supaya formasi dengan batas usia yang tidak cocok bisa disembunyikan."
            >
              <Input
                aria-label="Usia"
                data-testid="usia"
                inputMode="numeric"
                value={profil.usia == null ? "" : String(profil.usia)}
                onValueChange={(v) => {
                  const angka = Number(v.replace(/\D/g, "").slice(0, 2))
                  setProfil((p) => ({ ...p, usia: angka > 0 ? angka : null }))
                }}
                placeholder="boleh dikosongkan"
                className="w-44"
              />
            </Langkah>

            <Langkah
              n={3}
              judul="Akreditasi dan IPK-mu saat lulus"
              ket="Tiap instansi menetapkan minimalnya sendiri. Akreditasi yang dihitung adalah pada tanggal kelulusanmu (cek di PDDikti atau BAN-PT)."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Pilih
                  label="Perguruan tinggi"
                  testId="akreditasi-pt"
                  value={profil.akreditasi.pt ?? ""}
                  onChange={(v) => ubahAkreditasi({ pt: (v || null) as Peringkat | null })}
                  semua="Belum tahu"
                  opsi={OPSI_PERINGKAT}
                />
                <Pilih
                  label="Program studi"
                  testId="akreditasi-prodi"
                  value={profil.akreditasi.prodi ?? ""}
                  onChange={(v) => ubahAkreditasi({ prodi: (v || null) as Peringkat | null })}
                  semua="Belum tahu"
                  opsi={OPSI_PERINGKAT}
                />
              </div>
              <Input
                aria-label="IPK"
                data-testid="ipk"
                inputMode="decimal"
                value={teksIpk}
                onValueChange={ubahIpk}
                placeholder="IPK, mis. 3,25"
                className="w-44"
              />
              <Cek
                on={profil.akreditasi.cumlaude}
                set={(v) => ubahAkreditasi({ cumlaude: v })}
                label="Lulus dengan predikat cum laude (dengan pujian)"
                testId="cumlaude"
              />
            </Langkah>

            <Langkah
              n={4}
              judul="Ingin ditempatkan di mana?"
              ket="Boleh pilih lebih dari satu, atau kosongkan bila bebas."
            >
              <ToggleGroup
                multiple
                aria-label="Provinsi penempatan"
                data-testid="provinsi"
                value={profil.provinsi}
                onValueChange={(v) => setProfil((p) => ({ ...p, provinsi: v as string[] }))}
                className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto"
              >
                {Object.keys(WILAYAH).map((w) => (
                  <Toggle
                    key={w}
                    value={w}
                    className="h-auto rounded-full! border-control-edge bg-card px-3 py-1.5 text-sm hover:bg-muted data-pressed:border-primary data-pressed:bg-primary data-pressed:font-semibold data-pressed:text-primary-foreground"
                  >
                    {w}
                  </Toggle>
                ))}
              </ToggleGroup>
              <Input
                aria-label="Kota atau kata kunci lokasi"
                data-testid="kata-kunci-lokasi"
                value={profil.kataKunciLokasi}
                onValueChange={(v) => setProfil((p) => ({ ...p, kataKunciLokasi: v }))}
                placeholder="atau ketik nama kota, pisahkan koma: Surabaya, Malang"
              />
            </Langkah>

            <Langkah n={5} judul="Mana yang paling penting buatmu?">
              <RadioGroup
                aria-label="Yang paling penting"
                data-testid="prioritas"
                value={aktif?.id ?? null}
                onValueChange={(v) => {
                  const pilih = PRIORITAS.find((p) => p.id === v)
                  if (pilih) setProfil((l) => ({ ...l, bobot: pilih.bobot }))
                }}
                className="grid gap-2 sm:grid-cols-2"
              >
                {PRIORITAS.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-start justify-between gap-2 rounded-xl border bg-card p-3 transition-colors hover:bg-muted has-data-checked:border-primary has-data-checked:bg-secondary"
                  >
                    <span>
                      <span className="block text-sm font-bold">{p.judul}</span>
                      <span className="block text-xs text-muted-foreground">{p.ket}</span>
                    </span>
                    <Radio value={p.id}>
                      <RadioIndicator />
                    </Radio>
                  </label>
                ))}
              </RadioGroup>
              <Lipat judul={`Atur sendiri lebih rinci${aktif ? "" : " (sedang dipakai)"}`}>
                <div className="mt-3 flex flex-col gap-4">
                  {GESER.map(({ k, judul }) => (
                    <Geser
                      key={k}
                      label={judul}
                      nilai={profil.bobot[k]}
                      persen={Math.round((profil.bobot[k] / total) * 100)}
                      onChange={(v) => setProfil((p) => ({ ...p, bobot: { ...p.bobot, [k]: v } }))}
                      testId={`bobot-${k}`}
                    />
                  ))}
                </div>
              </Lipat>
            </Langkah>
          </div>
        </div>

        <div className="border-t bg-popover p-4">
          <Button size="lg" className="w-full" onClick={() => onOpenChange(false)}>
            Tampilkan formasi untukku
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
