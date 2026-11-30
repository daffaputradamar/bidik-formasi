import { useState } from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test, vi } from "vitest"
import { Cek, Geser, Lipat, Pilih, PilihJurusan, Segmen, TombolSimpan } from "./kolom"

const JURUSAN = ["D-IV AKUNTANSI", "S-1 HUKUM", "S-1 SISTEM INFORMASI", "S-1 TEKNIK INFORMATIKA"]
const LOKASI = ["Jawa Timur", "Jawa Tengah"].map((x) => ({ value: x, label: x }))

const agent = createAgent()

function Formulir({ catat }: { catat: (kunci: string, nilai: unknown) => void }) {
  const [jurusan, setJurusan] = useState("S-1 TEKNIK INFORMATIKA")
  const [lokasi, setLokasi] = useState("")
  const [hanya, setHanya] = useState(true)
  const [bobot, setBobot] = useState(35)
  const ubah =
    <T,>(kunci: string, set: (v: T) => void) =>
    (v: T) => {
      catat(kunci, v)
      set(v)
    }
  return (
    <>
      <PilihJurusan value={jurusan} onChange={ubah("jurusan", setJurusan)} daftar={JURUSAN} />
      <Pilih label="Lokasi" value={lokasi} onChange={ubah("lokasi", setLokasi)} semua="Semua lokasi" opsi={LOKASI} />
      <Cek on={hanya} set={ubah("hanya", setHanya)} label="Hanya yang menerima jurusanku" />
      <Cek on={false} set={ubah("usia", () => {})} label="Sembunyikan yang batas usianya tidak cocok" mati />
      <Geser label="Jumlah kursi" nilai={bobot} persen={bobot} onChange={ubah("bobot", setBobot)} />
    </>
  )
}

test("jurusan: typing narrows the list and Enter picks the uppercase SSCASN value", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Formulir catat={catat} />)

  const input = screen.getByRole<HTMLInputElement>("combobox", { name: "Jurusan" })
  expect(input.value).toBe("S-1 Teknik Informatika")

  await user.clear(input)
  await user.type(input, "sistem")
  const pilihan = await screen.findAllByRole("option")
  expect(pilihan.map((o) => o.textContent)).toEqual(["S-1 Sistem Informasi"])

  await user.keyboard("{Enter}")
  expect(catat).toHaveBeenLastCalledWith("jurusan", "S-1 SISTEM INFORMASI")
  expect(input.value).toBe("S-1 Sistem Informasi")
})

test("jurusan: words match in any order, and no match shows the empty message", async () => {
  const user = userEvent.setup()
  render(<Formulir catat={vi.fn()} />)
  const input = screen.getByRole("combobox", { name: "Jurusan" })

  await user.clear(input)
  await user.type(input, "informatika teknik")
  expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["S-1 Teknik Informatika"])

  await user.clear(input)
  await user.type(input, "kedokteran")
  expect(await screen.findByText("Jurusan tidak ditemukan. Coba kata lain.")).toBeTruthy()
  expect(screen.queryAllByRole("option")).toHaveLength(0)
})

test("jurusan: the clear button empties the value", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Formulir catat={catat} />)

  await user.click(screen.getByRole("button", { name: "Hapus jurusan" }))
  expect(catat).toHaveBeenLastCalledWith("jurusan", "")
  expect(screen.getByRole<HTMLInputElement>("combobox", { name: "Jurusan" }).value).toBe("")
})

test("lokasi: the trigger shows the 'all' label, and choosing maps back to the app's values", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Formulir catat={catat} />)

  const trigger = screen.getByRole("combobox", { name: "Lokasi" })
  expect(trigger.textContent).toContain("Semua lokasi")

  await user.click(trigger)
  await user.click(await screen.findByRole("option", { name: "Jawa Tengah" }))
  expect(catat).toHaveBeenLastCalledWith("lokasi", "Jawa Tengah")
  expect(trigger.textContent).toContain("Jawa Tengah")

  await user.click(trigger)
  await user.click(await screen.findByRole("option", { name: "Semua lokasi" }))
  expect(catat).toHaveBeenLastCalledWith("lokasi", "")
})

test("checkboxes: Space toggles the enabled one and the disabled one stays off", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Formulir catat={catat} />)

  const hanya = screen.getByRole("checkbox", { name: "Hanya yang menerima jurusanku" })
  expect(hanya.getAttribute("aria-checked")).toBe("true")
  hanya.focus()
  await user.keyboard(" ")
  expect(catat).toHaveBeenLastCalledWith("hanya", false)
  expect(hanya.getAttribute("aria-checked")).toBe("false")

  const usia = screen.getByRole("checkbox", { name: "Sembunyikan yang batas usianya tidak cocok" })
  expect(usia.getAttribute("aria-checked")).toBe("false")
  catat.mockClear()
  await user.click(usia)
  expect(catat).not.toHaveBeenCalled()
})

test("slider: arrow keys move the weight in steps of 5", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Formulir catat={catat} />)

  const geser = screen.getByRole<HTMLInputElement>("slider", { name: "Jumlah kursi" })
  expect(geser.value).toBe("35")
  geser.focus()
  await user.keyboard("{ArrowRight}")
  expect(catat).toHaveBeenLastCalledWith("bobot", 40)
  await user.keyboard("{ArrowLeft}{ArrowLeft}")
  expect(catat).toHaveBeenLastCalledWith("bobot", 30)
})

test("searchable select: typing narrows the options and an unknown word shows the empty message", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  const instansi = ["Badan Gizi Nasional", "Kementerian Hukum", "Kementerian Sosial"].map((x) => ({ value: x, label: x }))
  render(<Pilih label="Instansi" cari value="" onChange={(v) => catat("instansi", v)} semua="Semua instansi" opsi={instansi} />)

  await user.click(screen.getByRole("combobox", { name: "Instansi" }))
  const kotak = await screen.findByRole("combobox", { name: "Cari instansi" })
  expect((await screen.findAllByRole("option")).length).toBe(4)

  await user.type(kotak, "hukum")
  await waitFor(() =>
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Kementerian Hukum"]),
  )
  await user.keyboard("{ArrowDown}{Enter}")
  expect(catat).toHaveBeenLastCalledWith("instansi", "Kementerian Hukum")

  await user.click(screen.getByRole("combobox", { name: "Instansi" }))
  await user.type(await screen.findByRole("combobox", { name: "Cari instansi" }), "zzz")
  expect(await screen.findByText("Tidak ditemukan.")).toBeTruthy()
  expect(screen.queryAllByRole("option")).toHaveLength(0)
})

function Lainnya({ catat }: { catat: (kunci: string, nilai: unknown) => void }) {
  const [bagian, setBagian] = useState<"jelajah" | "ai">("jelajah")
  const [simpan, setSimpan] = useState(false)
  return (
    <>
      <Segmen
        label="Bagian"
        value={bagian}
        onChange={(v) => {
          catat("bagian", v)
          setBagian(v)
        }}
        opsi={[
          { value: "jelajah", isi: "Cari formasi" },
          { value: "ai", isi: "Rekomendasi AI" },
        ]}
      />
      <TombolSimpan
        disimpan={simpan}
        nama="Pranata Komputer di Surabaya"
        onUbah={() => {
          catat("simpan", !simpan)
          setSimpan((s) => !s)
        }}
      />
      <Lipat judul="Filter lainnya">
        <p>Isi tersembunyi</p>
      </Lipat>
    </>
  )
}

test("segmented control: click and arrow keys switch sections", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Lainnya catat={catat} />)

  const grup = screen.getByRole("radiogroup", { name: "Bagian" })
  const cari = within(grup).getByRole("radio", { name: "Cari formasi" })
  expect(cari.getAttribute("aria-checked")).toBe("true")

  await user.click(within(grup).getByRole("radio", { name: "Rekomendasi AI" }))
  expect(catat).toHaveBeenLastCalledWith("bagian", "ai")

  within(grup).getByRole("radio", { name: "Rekomendasi AI" }).focus()
  await user.keyboard("{ArrowLeft}")
  expect(catat).toHaveBeenLastCalledWith("bagian", "jelajah")
})

test("save heart: keeps one name and reports pressed state", async () => {
  const user = userEvent.setup()
  const catat = vi.fn()
  render(<Lainnya catat={catat} />)

  const hati = screen.getByRole("button", { name: "Simpan Pranata Komputer di Surabaya" })
  expect(hati.getAttribute("aria-pressed")).toBe("false")
  hati.focus()
  await user.keyboard(" ")
  expect(catat).toHaveBeenLastCalledWith("simpan", true)
  expect(hati.getAttribute("aria-pressed")).toBe("true")
  expect(hati.getAttribute("aria-label")).toBe("Simpan Pranata Komputer di Surabaya")
})

test("collapsible: content shows only after its trigger is pressed", async () => {
  const user = userEvent.setup()
  render(<Lainnya catat={vi.fn()} />)

  const buka = screen.getByRole("button", { name: "Filter lainnya" })
  expect(buka.getAttribute("aria-expanded")).toBe("false")
  await user.click(buka)
  expect(buka.getAttribute("aria-expanded")).toBe("true")
  expect(screen.getByText("Isi tersembunyi").isConnected).toBe(true)
})

test("an agent can find and change every field", async () => {
  const catat = vi.fn()
  render(<Formulir catat={catat} />)

  const komponen = agent.snapshot().filter((e) => !e.offPage && e.component !== "more")
  for (const e of komponen) {
    expect(e.label, `${e.component} ${e.ref} has no name`).toBeTruthy()
  }
  const label = komponen.map((e) => e.label)
  for (const nama of ["Jurusan", "Lokasi", "Hanya yang menerima jurusanku", "Jumlah kursi"]) {
    expect(label, `${nama} is missing from the snapshot`).toContain(nama)
  }

  const hasil = await agent.act({
    steps: [
      { ref: "Jurusan", action: "setValue", args: ["S-1 HUKUM"] },
      { ref: "Lokasi", action: "setValue", args: ["Jawa Timur"] },
      { ref: "Hanya yang menerima jurusanku", action: "setChecked", args: [false] },
      { ref: "Jumlah kursi", action: "setValue", args: [60] },
    ],
  })
  expect(hasil.ok, hasil.error?.message).toBe(true)

  expect(catat).toHaveBeenCalledWith("jurusan", "S-1 HUKUM")
  expect(catat).toHaveBeenCalledWith("lokasi", "Jawa Timur")
  expect(catat).toHaveBeenCalledWith("hanya", false)
  expect(catat).toHaveBeenCalledWith("bobot", 60)
  expect(screen.getByRole("combobox", { name: "Lokasi" }).textContent).toContain("Jawa Timur")
})
