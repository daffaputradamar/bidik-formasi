"use client"

import { useMemo, useState } from "react"
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox"
import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
} from "@ui-sdk/react/combobox"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select"
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import { XIcon } from "@phosphor-icons/react"
import { cn, rapi } from "@/lib/utils"

export interface Opsi {
  value: string
  label: string
}

// Select reports null for "nothing selected"; the app's "no filter" value is "".
const KOSONG = "__semua__"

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
  semua?: string
  opsi: Opsi[]
  testId?: string
}) {
  const items = useMemo(() => (semua ? [{ value: KOSONG, label: semua }, ...opsi] : opsi), [semua, opsi])
  return (
    <Field className="min-w-0">
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={items}
        value={value === "" && semua ? KOSONG : value}
        onValueChange={(v) => onChange(typeof v !== "string" || v === KOSONG ? "" : v)}
      >
        <SelectTrigger data-testid={testId} className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
              <SelectItemIndicator />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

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
  return (
    <Field className="flex-row items-center gap-2.5">
      <Checkbox
        data-testid={testId}
        checked={on && !mati}
        disabled={mati}
        onCheckedChange={(v) => set(v === true)}
      >
        <CheckboxIndicator aria-hidden="true" />
      </Checkbox>
      <FieldLabel className={cn("font-normal", mati && "opacity-60")}>{label}</FieldLabel>
    </Field>
  )
}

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
    <Field>
      <Slider
        data-testid={testId}
        value={nilai}
        min={0}
        max={100}
        step={5}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      >
        <div className="flex justify-between">
          <FieldLabel className="font-normal">{label}</FieldLabel>
          <b className="text-sm">{persen}%</b>
        </div>
        <SliderControl>
          <SliderTrack>
            <SliderIndicator />
            <SliderThumb />
          </SliderTrack>
        </SliderControl>
      </Slider>
    </Field>
  )
}

const MAKS_TAMPIL = 60

export function PilihJurusan({
  value,
  onChange,
  daftar,
  label = "Jurusan",
}: {
  value: string
  onChange: (v: string) => void
  daftar: string[]
  label?: string
}) {
  const [query, setQuery] = useState(() => (value ? rapi(value) : ""))
  const semua = useMemo(() => daftar.map((v) => ({ value: v, label: rapi(v), cari: v.toLowerCase() })), [daftar])

  // The list holds ~1,700 majors, so the app narrows it and hands the combobox only the best matches.
  const cocok = useMemo(() => {
    const kata = query.trim().toLowerCase()
    const pilihSaatIni = value && kata === rapi(value).toLowerCase()
    const bagian = kata && !pilihSaatIni ? kata.split(/\s+/) : []
    const hasil = bagian.length ? semua.filter((j) => bagian.every((k) => j.cari.includes(k))) : semua
    return hasil.slice(0, MAKS_TAMPIL).map(({ value, label }) => ({ value, label }))
  }, [semua, query, value])

  return (
    <Combobox
      items={cocok}
      filter={false}
      query={query}
      onQueryChange={setQuery}
      value={value || null}
      onValueChange={(v) => onChange(typeof v === "string" ? v : "")}
      itemToLabel={(v) => rapi(String(v))}
      autoHighlight
    >
      <ComboboxLabel className="sr-only">{label}</ComboboxLabel>
      <div className="relative">
        <ComboboxInput data-testid="jurusan" placeholder="Ketik, misalnya: teknik informatika" className="w-full pr-9" />
        <ComboboxClear aria-label="Hapus jurusan" className="absolute inset-y-0 right-1 my-auto border-0 bg-transparent">
          <XIcon aria-hidden="true" />
        </ComboboxClear>
      </div>
      <ComboboxContent>
        <ComboboxEmpty>Jurusan tidak ditemukan. Coba kata lain.</ComboboxEmpty>
        <ComboboxList>
          {cocok.map((j) => (
            <ComboboxItem key={j.value} value={j.value} label={j.label}>
              {j.label}
              <ComboboxItemIndicator />
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
