"use client"

import { useMemo, useRef, useState } from "react"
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
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { Toggle, ToggleGroup, ToggleIcon } from "@ui-sdk/react/toggle"
import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectInput,
  SelectItem,
  SelectItemIndicator,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select"
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import { CaretDownIcon, HeartIcon, XIcon } from "@phosphor-icons/react"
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
  cari,
  testId,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  semua?: string
  opsi: Opsi[]
  /** Adds a search field above the options, for lists that come from data. */
  cari?: boolean
  testId?: string
}) {
  const items = useMemo(() => (semua ? [{ value: KOSONG, label: semua }, ...opsi] : opsi), [semua, opsi])
  const kotakCari = useRef<HTMLInputElement>(null)
  return (
    <Field className="min-w-0">
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={items}
        value={value === "" && semua ? KOSONG : value}
        onValueChange={(v) => onChange(typeof v !== "string" || v === KOSONG ? "" : v)}
        onOpenChangeComplete={(buka) => {
          // A mouse click can leave focus on the selected option; with a mouse or keyboard, typing should search.
          if (buka && cari && window.matchMedia("(pointer: fine)").matches) kotakCari.current?.focus()
        }}
      >
        <SelectTrigger data-testid={testId} className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {cari && (
            <>
              <SelectInput
                ref={kotakCari}
                aria-label={`Cari ${label.toLowerCase()}`}
                placeholder="Ketik untuk mencari…"
                className="w-full rounded-none border-0 border-b border-border bg-transparent px-3 py-2.5 text-sm outline-none"
              />
              <SelectEmpty>Tidak ditemukan.</SelectEmpty>
            </>
          )}
          <SelectList className="max-h-72 overflow-y-auto">
            {(state) =>
              (state.items as Opsi[]).map((o) => (
                <SelectItem key={o.value} value={o.value} label={o.label}>
                  {o.label}
                  <SelectItemIndicator />
                </SelectItem>
              ))
            }
          </SelectList>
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

export function TombolSimpan({
  disimpan,
  onUbah,
  nama,
  className,
}: {
  disimpan: boolean
  onUbah: () => void
  /** What is being saved, so each heart on the page has its own name. */
  nama: string
  className?: string
}) {
  return (
    <Toggle
      aria-label={`Simpan ${nama}`}
      pressed={disimpan}
      onPressedChange={() => onUbah()}
      className={cn(
        "size-10 shrink-0 rounded-full border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-rose-500 data-pressed:bg-transparent data-pressed:text-rose-500",
        className,
      )}
    >
      <ToggleIcon>
        <HeartIcon weight={disimpan ? "fill" : "regular"} className="size-5" />
      </ToggleIcon>
    </Toggle>
  )
}

/** Pilihan tunggal berupa deretan chip; menekan chip yang aktif kembali ke "semua". */
export function PilihChip({
  label,
  value,
  onChange,
  semua,
  opsi,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  semua: string
  opsi: Opsi[]
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <ToggleGroup
        aria-label={label}
        value={[value || KOSONG]}
        onValueChange={(v) => {
          const pilih = (v as string[])[0]
          onChange(!pilih || pilih === KOSONG ? "" : pilih)
        }}
        className="flex flex-wrap gap-1.5"
      >
        {[{ value: KOSONG, label: semua }, ...opsi].map((o) => (
          <Toggle
            key={o.value}
            value={o.value}
            className="h-auto rounded-full! border-control-edge bg-card px-3.5 py-1.5 text-sm hover:bg-muted data-pressed:border-primary data-pressed:bg-primary data-pressed:font-semibold data-pressed:text-primary-foreground"
          >
            {o.label}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  )
}

export function Segmen<T extends string>({
  label,
  value,
  onChange,
  opsi,
  testId,
  className,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  opsi: { value: T; isi: React.ReactNode }[]
  testId?: string
  className?: string
}) {
  return (
    <SegmentedControl
      aria-label={label}
      data-testid={testId}
      value={value}
      onValueChange={(v) => {
        if (typeof v === "string") onChange(v as T)
      }}
      className={cn("w-fit max-w-full rounded-full bg-muted p-1", className)}
    >
      <SegmentedControlIndicator className="rounded-full border-0 bg-card shadow-sm" />
      {opsi.map((o) => (
        <SegmentedControlItem
          key={o.value}
          value={o.value}
          className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap text-muted-foreground data-checked:text-foreground"
        >
          {o.isi}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

export function Lipat({
  judul,
  children,
  className,
}: {
  judul: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Collapsible className={className}>
      <CollapsibleTrigger className="group gap-1.5 border-0 bg-transparent p-0 text-sm font-semibold">
        <CaretDownIcon aria-hidden="true" className="size-4 transition-transform group-data-open:rotate-180" />
        {judul}
      </CollapsibleTrigger>
      <CollapsiblePanel className="text-foreground">{children}</CollapsiblePanel>
    </Collapsible>
  )
}
