import { useState } from "react"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test, vi } from "vitest"
import { PROFIL_AWAL, type Profil } from "@/lib/types"
import { ProfilSheet } from "./profil-sheet"

const JURUSAN = ["S-1 HUKUM", "S-1 SISTEM INFORMASI", "S-1 TEKNIK INFORMATIKA"]

const agent = createAgent()

function Layar({ onTutup, lihat }: { onTutup: () => void; lihat: (p: Profil) => void }) {
  const [profil, setProfil] = useState<Profil>(PROFIL_AWAL)
  lihat(profil)
  return (
    <ProfilSheet
      open
      onOpenChange={(o) => !o && onTutup()}
      profil={profil}
      setProfil={setProfil}
      daftarJurusan={JURUSAN}
    />
  )
}

function pasang() {
  const onTutup = vi.fn()
  let terakhir: Profil = PROFIL_AWAL
  render(<Layar onTutup={onTutup} lihat={(p) => (terakhir = p)} />)
  return { onTutup, profil: () => terakhir }
}

test("the panel is a named dialog and both of its buttons close it", async () => {
  const user = userEvent.setup()
  const { onTutup } = pasang()

  const panel = await screen.findByRole("dialog", { name: "Ceritakan tentang kamu" })
  await user.click(within(panel).getByRole("button", { name: "Tampilkan formasi untukku" }))
  expect(onTutup).toHaveBeenCalledTimes(1)

  await user.click(within(panel).getByRole("button", { name: "Tutup" }))
  expect(onTutup).toHaveBeenCalledTimes(2)
})

test("age keeps digits only and empties back to null", async () => {
  const user = userEvent.setup()
  const { profil } = pasang()

  const usia = await screen.findByRole<HTMLInputElement>("textbox", { name: "Usia" })
  await user.type(usia, "2a7")
  expect(profil().usia).toBe(27)
  expect(usia.value).toBe("27")

  await user.clear(usia)
  expect(profil().usia).toBeNull()
})

test("provinces toggle on and off, starting from the saved one", async () => {
  const user = userEvent.setup()
  const { profil } = pasang()

  const grup = await screen.findByRole("group", { name: "Provinsi penempatan" })
  const jatim = within(grup).getByRole("button", { name: "Jawa Timur" })
  const bali = within(grup).getByRole("button", { name: "Bali" })
  expect(jatim.getAttribute("aria-pressed")).toBe("true")
  expect(bali.getAttribute("aria-pressed")).toBe("false")

  await user.click(bali)
  expect(profil().provinsi).toEqual(["Jawa Timur", "Bali"])

  jatim.focus()
  await user.keyboard(" ")
  expect(profil().provinsi).toEqual(["Bali"])
})

test("choosing a priority sets its weights, and the keyboard moves between them", async () => {
  const user = userEvent.setup()
  const { profil } = pasang()

  const grup = await screen.findByRole("radiogroup", { name: "Yang paling penting" })
  const seimbang = within(grup).getByRole("radio", { name: /Seimbang/ })
  expect(seimbang.getAttribute("aria-checked")).toBe("true")

  await user.click(within(grup).getByRole("radio", { name: /Dekat rumah/ }))
  expect(profil().bobot).toEqual({ kebutuhan: 20, saingan: 20, penempatan: 60 })

  within(grup).getByRole("radio", { name: /Dekat rumah/ }).focus()
  await user.keyboard("{ArrowLeft}")
  expect(profil().bobot).toEqual({ kebutuhan: 20, saingan: 60, penempatan: 20 })
})

test("the detailed weights are hidden until opened, then a slider changes one weight", async () => {
  const user = userEvent.setup()
  const { profil } = pasang()

  const buka = await screen.findByRole("button", { name: /Atur sendiri lebih rinci/ })
  expect(buka.getAttribute("aria-expanded")).toBe("false")
  await user.click(buka)
  expect(buka.getAttribute("aria-expanded")).toBe("true")

  const geser = await screen.findByRole("slider", { name: "Daerah penempatan" })
  geser.focus()
  await user.keyboard("{ArrowRight}")
  expect(profil().bobot.penempatan).toBe(PROFIL_AWAL.bobot.penempatan + 5)
  expect(buka.textContent).toContain("sedang dipakai")
})

test("an agent can fill in the whole profile", async () => {
  const { profil } = pasang()
  await screen.findByRole("dialog", { name: "Ceritakan tentang kamu" })

  // "more" and "closed" are notes the bridge appends about the snapshot, not controls.
  const komponen = agent
    .snapshot()
    .filter((e) => !e.offPage && e.component !== "more" && e.component !== "closed")
  for (const e of komponen) {
    expect(e.label, `${e.component} ${e.ref} has no name`).toBeTruthy()
  }
  const label = komponen.map((e) => e.label)
  for (const nama of ["Jurusan", "Usia", "Provinsi penempatan", "Kota atau kata kunci lokasi", "Yang paling penting"]) {
    expect(label, `${nama} is missing from the snapshot`).toContain(nama)
  }

  const hasil = await agent.act({
    steps: [
      { ref: "Jurusan", action: "setValue", args: ["S-1 HUKUM"] },
      { ref: "Usia", action: "setValue", args: ["30"] },
      { ref: "Provinsi penempatan", action: "setValue", args: [["Bali", "DKI Jakarta"]] },
      { ref: "Kota atau kata kunci lokasi", action: "setValue", args: ["Denpasar"] },
      { ref: "Yang paling penting", action: "setValue", args: ["kursi"] },
    ],
  })
  expect(hasil.ok, hasil.error?.message).toBe(true)
  expect(profil()).toMatchObject({
    jurusan: "S-1 HUKUM",
    usia: 30,
    // A toggle group reports its value in document order, not the order asked for.
    provinsi: ["DKI Jakarta", "Bali"],
    kataKunciLokasi: "Denpasar",
    bobot: { kebutuhan: 60, saingan: 20, penempatan: 20 },
  })
})
