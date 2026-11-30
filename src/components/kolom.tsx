"use client"

// Kolom isian aplikasi, dibangun di atas komponen shadcn (Base UI) di components/ui.
// Tiap kolom punya label yang terhubung dan atribut data-testid, supaya perilaku
// papan ketik/pembaca layar konsisten dan mudah diuji.

import { useId } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { cn, rapi } from "@/lib/utils"

export interface Opsi {
  value: string
  label: string
}

// Base UI Select memakai null untuk "belum memilih"; nilai kosong aplikasi ("") dipetakan ke sini.
const KOSONG = "__semua__"

/** Dropdown pilihan tunggal. `value` "" berarti opsi pertama ("Semua …"). */
export function Pilih({
  label,
  value,
  onChange,
  semua,
  opsi,
  testId,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  /** Teks opsi "tanpa filter"; hilangkan bila selalu harus ada yang dipilih. */
  semua?: string
  opsi: Opsi[]
  testId?: string
}) {
  const id = useId()
  const items = semua ? [{ value: KOSONG, label: semua }, ...opsi] : opsi
  return (
    <div className="flex min-w-0 flex-col gap-1 text-sm">
      <label htmlFor={id} className="pl-1 font-semibold text-muted-foreground">
        {label}
      </label>
      <Select
        items={items}
        value={value === "" && semua ? KOSONG : value}
        onValueChange={(v) => onChange(v === KOSONG || v == null ? "" : String(v))}
      >
        <SelectTrigger id={id} data-testid={testId} className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="max-h-80">
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Kotak centang berlabel. */
export function Cek({
  on,
  set,
  label,
  mati,
  testId,
}: {
  on: boolean
  set: (v: boolean) => void
  label: string
  mati?: boolean
  testId?: string
}) {
  const id = useId()
  return (
    <div className={cn("flex items-center gap-2.5", mati && "opacity-50")}>
      <Checkbox
        id={id}
        data-testid={testId}
        checked={on && !mati}
        disabled={mati}
        onCheckedChange={(v) => set(v === true)}
      />
      <label htmlFor={id} className={cn("cursor-pointer text-sm", mati && "cursor-not-allowed")}>
        {label}
      </label>
    </div>
  )
}

/** Penggeser 0–100 dengan label dan persentase. */
export function Geser({
  label,
  nilai,
  persen,
  onChange,
  testId,
}: {
  label: string
  nilai: number
  persen: number
  onChange: (v: number) => void
  testId?: string
}) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex justify-between">
        <span>{label}</span>
        <b>{persen}%</b>
      </div>
      <Slider
        aria-label={label}
        data-testid={testId}
        value={[nilai]}
        min={0}
        max={100}
        step={5}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      />
    </div>
  )
}

/**
 * Pencarian jurusan: ketik sebagian nama, pilih dari daftar. Hanya nilai yang ada
 * di data SSCASN yang bisa dipilih, jadi penulisannya selalu cocok.
 */
export function PilihJurusan({
  value,
  onChange,
  daftar,
}: {
  value: string
  onChange: (v: string) => void
  daftar: string[]
}) {
  return (
    <Combobox
      items={daftar}
      value={value || null}
      onValueChange={(v) => onChange(typeof v === "string" ? v : "")}
      itemToStringLabel={(v: string) => rapi(v)}
      // Daftarnya ±1.700 jurusan; cukup tampilkan yang paling cocok dengan ketikan.
      limit={60}
      autoHighlight
    >
      <ComboboxInput
        data-testid="jurusan"
        aria-label="Jurusan"
        placeholder="Ketik, misalnya: teknik informatika"
        showClear={!!value}
        className="w-full"
      />
      <ComboboxContent>
        <ComboboxEmpty>Jurusan tidak ditemukan. Coba kata lain.</ComboboxEmpty>
        <ComboboxList>
          {(j: string) => (
            <ComboboxItem key={j} value={j}>
              {rapi(j)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
