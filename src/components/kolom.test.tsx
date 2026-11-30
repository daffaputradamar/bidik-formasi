import { useState } from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test, vi } from "vitest"
import { Cek, Geser, Pilih, PilihJurusan } from "./kolom"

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
