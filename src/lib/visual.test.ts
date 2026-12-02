import { expect, test } from "vitest"
import { rapiVisual } from "./visual"

type Keluaran = Parameters<typeof rapiVisual>[1]
const kosong: Keluaran = { judul: " Gambar ", kolom: [], baris: [], bentuk: "bundar", kursi: [], urutan: [], catatan: [], himpunan: [], hubungan: [], nilai: [], satuan: "" }
const v = (x: Partial<Keluaran>): Keluaran => ({ ...kosong, ...x })

test("a table keeps its named columns and fills short rows, and needs two columns and one row", () => {
  expect(rapiVisual("tabel", v({ kolom: ["Hari", " Rapat ", ""], baris: [["Senin", "A", "lebih"], ["Selasa"], ["", " "]] }))).toEqual({
    jenis: "tabel",
    judul: "Gambar",
    kolom: ["Hari", "Rapat"],
    baris: [["Senin", "A"], ["Selasa", ""]],
  })
  expect(rapiVisual("tabel", v({ kolom: ["Hari"], baris: [["Senin"]] }))).toBeNull()
})

test("a table draws its seats in order, empty seats kept as unknown", () => {
  expect(rapiVisual("meja", v({ bentuk: "berjajar", kursi: [" A ", "", "C", ""] }))).toEqual({
    jenis: "meja",
    judul: "Gambar",
    bentuk: "berjajar",
    kursi: ["A", "", "C", ""],
  })
  expect(rapiVisual("meja", v({ kursi: ["A", "B"] }))).toBeNull()
})

test("a ranking pairs each position with its note", () => {
  expect(rapiVisual("peringkat", v({ urutan: ["Dina", "", "Eko"], catatan: ["90"] }))).toEqual({
    jenis: "peringkat",
    judul: "Gambar",
    urutan: [{ nama: "Dina", catatan: "90" }, { nama: "", catatan: "" }, { nama: "Eko", catatan: "" }],
  })
  expect(rapiVisual("peringkat", v({ urutan: ["Dina"] }))).toBeNull()
})

test("a number series shows differences only when the hint gives some", () => {
  expect(rapiVisual("deret", v({ urutan: ["2", "5", "8", ""], catatan: ["", "", ""] }))).toEqual({ jenis: "deret", judul: "Gambar", suku: ["2", "5", "8", ""], selisih: [] })
  expect(rapiVisual("deret", v({ urutan: ["2", "5", "8", ""], catatan: ["+3", "+3", "", "+3"] }))).toMatchObject({ selisih: ["+3", "+3", ""] })
  expect(rapiVisual("deret", v({ urutan: ["2", "5"] }))).toBeNull()
})

test("a venn diagram needs a relation per pair and drops relations that cannot be drawn", () => {
  expect(rapiVisual("venn", v({ himpunan: ["Kucing", "Mamalia"], hubungan: ["di dalam", "terpisah"] }))).toEqual({
    jenis: "venn",
    judul: "Gambar",
    himpunan: ["Kucing", "Mamalia"],
    hubungan: ["di dalam"],
  })
  expect(rapiVisual("venn", v({ himpunan: ["A", "B", "C"], hubungan: ["di dalam", "terpisah", "beririsan"] }))).toBeTruthy()
  // A di dalam B dan B di dalam C, tapi A tidak di dalam C.
  expect(rapiVisual("venn", v({ himpunan: ["A", "B", "C"], hubungan: ["di dalam", "beririsan", "di dalam"] }))).toBeNull()
  // A di dalam B, B terpisah dari C, tapi A beririsan dengan C.
  expect(rapiVisual("venn", v({ himpunan: ["A", "B", "C"], hubungan: ["di dalam", "beririsan", "terpisah"] }))).toBeNull()
  expect(rapiVisual("venn", v({ himpunan: ["A", "B", "C"], hubungan: ["di dalam"] }))).toBeNull()
})

test("a timeline pairs each event with its date and allows one of them to be the unknown", () => {
  expect(rapiVisual("garis waktu", v({ urutan: ["Sidang BPUPKI I", "", "Proklamasi"], catatan: ["29 Mei 1945", "22 Juni 1945", "17 Agustus 1945"] }))).toEqual({
    jenis: "garis waktu",
    judul: "Gambar",
    peristiwa: [
      { nama: "Sidang BPUPKI I", waktu: "29 Mei 1945" },
      { nama: "", waktu: "22 Juni 1945" },
      { nama: "Proklamasi", waktu: "17 Agustus 1945" },
    ],
  })
  expect(rapiVisual("garis waktu", v({ urutan: ["A", ""], catatan: ["1945", ""] }))).toBeNull()
})

test("a bar chart needs a label and a non-negative value for every bar", () => {
  expect(rapiVisual("grafik", v({ urutan: ["Jan", "Feb"], nilai: [120, 80], satuan: " unit " }))).toEqual({
    jenis: "grafik",
    judul: "Gambar",
    satuan: "unit",
    batang: [{ label: "Jan", nilai: 120 }, { label: "Feb", nilai: 80 }],
  })
  expect(rapiVisual("grafik", v({ urutan: ["Jan", "Feb"], nilai: [120] }))).toBeNull()
  expect(rapiVisual("grafik", v({ urutan: ["Jan", "Feb"], nilai: [120, -5] }))).toBeNull()
})
