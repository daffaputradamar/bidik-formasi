import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, test, vi } from "vitest"
import type { Baris } from "@/lib/nilai"
import type { Generasi } from "@/lib/rekomendasi"
import { PROFIL_AWAL } from "@/lib/types"
import { RekomendasiAi } from "./rekomendasi-ai"

const formasi = (id: string, jabatan: string): Baris =>
  ({
    id,
    jabatan,
    instansi: "Kementerian Contoh",
    unit: `Unit ${id}`,
    lokasi: "Surabaya",
    prov: "Jawa Timur",
    cocokLokasi: true,
    jumlah: 5,
    nJurusan: 3,
    semuaJurusan: false,
    gajiMin: null,
    gajiMax: null,
    skor: { total: 70, kebutuhan: 70, saingan: 70, penempatan: 1 },
  }) as Baris

const SEMUA = [formasi("a", "ANALIS DATA"), formasi("b", "PRANATA KOMPUTER"), formasi("c", "AUDITOR")]

const generasi = (id: string, dibuat: string, ringkasan: string, ids: string[]): Generasi => ({
  id,
  dibuat,
  ringkasan,
  rekomendasi: ids.map((f) => ({ id: f, alasan: `Alasan ${f}`, perhatian: "" })),
  dinilai: 3,
  saringan: "",
})

const BARU = generasi("g2", "2026-11-20T03:00:00Z", "Analis data paling cocok.", ["a"])
const LAMA = generasi("g1", "2026-11-01T03:00:00Z", "Pranata komputer dan auditor layak.", ["b", "c"])

function pasang(riwayat: Generasi[], dibuat?: Generasi) {
  const fetchPalsu = vi.fn(async (url: string, init?: RequestInit) => {
    const metode = init?.method ?? "GET"
    if (metode === "GET") return Response.json(riwayat)
    if (metode === "POST") return Response.json(dibuat)
    if (metode === "DELETE") return Response.json({ ok: true })
    throw new Error(`tak terduga: ${metode} ${url}`)
  })
  vi.stubGlobal("fetch", fetchPalsu)
  render(
    <RekomendasiAi
      userId="u1"
      hasil={SEMUA}
      semua={SEMUA}
      profil={PROFIL_AWAL}
      shortlist={{}}
      onBuka={vi.fn()}
      onSimpan={vi.fn()}
      saringan="Jalur CPNS, Jawa Timur"
    />,
  )
  return fetchPalsu
}

/** Isi panel "Kata AI": ringkasan rekomendasi yang sedang ditampilkan. */
const kataAi = async () => (await screen.findByText("Kata AI")).parentElement?.textContent ?? ""

const judulTerlihat = () =>
  within(screen.getByRole("list", { name: "Formasi pilihan AI" }))
    .getAllByRole("heading")
    .map((h) => h.textContent)

afterEach(() => vi.unstubAllGlobals())

test("shows the newest generation first and switches to an older one from the history", async () => {
  const user = userEvent.setup()
  pasang([BARU, LAMA])

  await waitFor(async () => expect(await kataAi()).toContain(BARU.ringkasan))
  expect(judulTerlihat()).toEqual(["Analis Data"])

  const riwayat = screen.getByRole("region", { name: /Riwayat rekomendasi \(2\)/ })
  await user.click(within(riwayat).getByRole("button", { name: /2 pilihan/ }))

  expect(await kataAi()).toContain(LAMA.ringkasan)
  expect(judulTerlihat()).toEqual(["Pranata Komputer", "Auditor"])
  expect(screen.getAllByRole("button", { name: /^Simpan / })).toHaveLength(2)
})

test("an empty history offers the first run, and its result is saved with the active filters", async () => {
  const user = userEvent.setup()
  const fetchPalsu = pasang([], BARU)

  const tombol = await screen.findByRole("button", { name: /Pilihkan 10 terbaik/ })
  await waitFor(() => expect(tombol.hasAttribute("disabled") || tombol.getAttribute("aria-disabled") === "true").toBe(false))
  expect(screen.queryByText("Kata AI")).toBeNull()

  await user.click(tombol)
  await waitFor(async () => expect(await kataAi()).toContain(BARU.ringkasan))
  const kirim = JSON.parse(String(fetchPalsu.mock.calls.find(([, init]) => init?.method === "POST")?.[1]?.body))
  expect(kirim).toMatchObject({ jumlah: 10, saringan: "Jalur CPNS, Jawa Timur" })
})

test("regenerating adds a new entry on top and keeps the older ones", async () => {
  const user = userEvent.setup()
  pasang([LAMA], BARU)

  await user.click(await screen.findByRole("button", { name: /Buat ulang rekomendasi/ }))
  await waitFor(async () => expect(await kataAi()).toContain(BARU.ringkasan))

  const riwayat = screen.getByRole("region", { name: /Riwayat rekomendasi \(2\)/ })
  const entri = within(riwayat).getAllByRole("listitem").map((li) => li.textContent)
  expect(entri[0]).toContain(BARU.ringkasan)
  expect(entri[1]).toContain(LAMA.ringkasan)
})

test("deleting asks first, and confirming removes the entry and shows the next newest", async () => {
  const user = userEvent.setup()
  const fetchPalsu = pasang([BARU, LAMA])
  await waitFor(async () => expect(await kataAi()).toContain(BARU.ringkasan))

  const hapusBaru = screen.getAllByRole("button", { name: /^Hapus rekomendasi/ })[0]
  await user.click(hapusBaru)
  await user.click(screen.getByRole("button", { name: "Batal" }))
  expect(fetchPalsu).not.toHaveBeenCalledWith(expect.stringContaining("?id="), expect.anything())
  expect(screen.getAllByRole("button", { name: /^Hapus rekomendasi/ })).toHaveLength(2)

  await user.click(screen.getAllByRole("button", { name: /^Hapus rekomendasi/ })[0])
  await user.click(screen.getByRole("button", { name: "Ya, hapus" }))

  await waitFor(() => expect(screen.getByRole("region", { name: /Riwayat rekomendasi \(1\)/ })).toBeTruthy())
  expect(fetchPalsu).toHaveBeenCalledWith("/api/ai/rekomendasi?id=g2", { method: "DELETE" })
  expect(await kataAi()).toContain(LAMA.ringkasan)
})
