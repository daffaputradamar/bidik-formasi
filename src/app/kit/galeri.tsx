"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useKonfirmasi } from "@/components/ui/konfirmasi"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { Cek, Geser, Lipat, Pilih, PilihJurusan, Segmen, TombolSimpan } from "@/components/kolom"
import { FormasiCard, PilPeluang } from "@/components/formasi-card"
import type { Baris } from "@/lib/nilai"
import { ProfilSheet } from "@/components/profil-sheet"
import { hitungSkor } from "@/lib/skor"
import { PROFIL_AWAL, type Profil } from "@/lib/types"

const JURUSAN = [
  "D-III TEKNIK INFORMATIKA",
  "D-IV AKUNTANSI",
  "D-IV TEKNIK INFORMATIKA",
  "S-1 AKUNTANSI",
  "S-1 HUKUM",
  "S-1 ILMU KOMPUTER",
  "S-1 SISTEM INFORMASI",
  "S-1 TEKNIK INFORMATIKA",
  "S-1 TEKNOLOGI INFORMASI",
]

const BOBOT = { kebutuhan: 35, saingan: 35, penempatan: 30 }
const contoh = (over: Partial<Baris>): Baris => {
  const b = {
    id: "contoh",
    instansi: "Kementerian Hukum",
    pengadaan: "CPNS",
    jenis: "UMUM",
    jabatan: "PRANATA KOMPUTER AHLI PERTAMA",
    jenjang: ["S-1/Sarjana"],
    lokasi: "Kementerian Hukum | Kantor Wilayah Jawa Timur | Divisi Administrasi",
    unit: "Kantor Wilayah Jawa Timur › Divisi Administrasi",
    jumlah: 12,
    usiaMin: 18,
    usiaMax: 35,
    gajiMin: 7_000_000,
    gajiMax: 9_500_000,
    p: [0, 1, 2],
    tanda: ["TOEFL min. 500", "Tidak buta warna"],
    ak: "bukti",
    cocokAkreditasi: null,
    cocokIpk: null,
    ketentuan: [],
    event: "Seleksi CASN Nasional 2026",
    nJurusan: 3,
    semuaJurusan: false,
    cocokJurusan: true,
    cocokUsia: true,
    prov: "Jawa Timur",
    cocokLokasi: true,
    pelamar: null,
    ...over,
  }
  return { ...b, skor: hitungSkor(b.jumlah, b.nJurusan, b.semuaJurusan, b.cocokLokasi, BOBOT) } as Baris
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-3xl border bg-card p-5">
      <h2 className="font-heading text-lg font-bold">{judul}</h2>
      {children}
    </section>
  )
}

/** Semua komponen isian dan kartu, dengan data contoh, untuk dicoba dan diuji tanpa login. */
export function Galeri() {
  const [jurusan, setJurusan] = useState("S-1 TEKNIK INFORMATIKA")
  const [lokasi, setLokasi] = useState("")
  const [urut, setUrut] = useState("skor")
  const [cek, setCek] = useState(true)
  const [geser, setGeser] = useState(35)
  const [simpan, setSimpan] = useState(false)
  const [bagian, setBagian] = useState<"jelajah" | "ai" | "shortlist">("jelajah")
  const [cari, setCari] = useState("")
  const [panel, setPanel] = useState(false)
  const [bukaProfil, setBukaProfil] = useState(false)
  const [profil, setProfil] = useState<Profil>(PROFIL_AWAL)
  const [tanya, dialogKonfirmasi] = useKonfirmasi()
  const [jawaban, setJawaban] = useState("(belum ditanya)")

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-5 sm:p-8">
      <h1 className="font-heading text-3xl font-extrabold">Galeri komponen</h1>
      <p className="text-muted-foreground">
        Komponen dari ui-sdk (<code>@ui-sdk/react</code>) lewat pembungkus di{" "}
        <code>src/components/kolom.tsx</code>. Nilai saat ini ditampilkan di bawah tiap komponen.
      </p>

      <Bagian judul="PilihJurusan (Combobox)">
        <PilihJurusan value={jurusan} onChange={setJurusan} daftar={JURUSAN} />
        <output data-testid="nilai-jurusan" className="text-sm text-muted-foreground">
          nilai: {jurusan || "(kosong)"}
        </output>
      </Bagian>

      <Bagian judul="Pilih (Select)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Pilih
            label="Lokasi"
            cari
            testId="filter-lokasi"
            value={lokasi}
            onChange={setLokasi}
            semua="Semua lokasi"
            opsi={["Jawa Timur", "Jawa Tengah", "DKI Jakarta"].map((x) => ({ value: x, label: x }))}
          />
          <Pilih
            label="Urutkan"
            testId="urutkan"
            value={urut}
            onChange={setUrut}
            opsi={[
              { value: "skor", label: "Peluang terbaik dulu" },
              { value: "kebutuhan", label: "Kursi terbanyak dulu" },
            ]}
          />
        </div>
        <output data-testid="nilai-pilih" className="text-sm text-muted-foreground">
          lokasi: {lokasi || "(semua)"} · urut: {urut}
        </output>
      </Bagian>

      <Bagian judul="Cek (Checkbox) & Geser (Slider)">
        <Cek on={cek} set={setCek} label="Hanya yang menerima jurusanku" testId="hanya-jurusan" />
        <Cek on={false} set={() => {}} label="Nonaktif (usia belum diisi)" mati />
        <Geser label="Jumlah kursi" nilai={geser} persen={geser} onChange={setGeser} testId="bobot-kebutuhan" />
        <output data-testid="nilai-cek" className="text-sm text-muted-foreground">
          centang: {String(cek)} · geser: {geser}
        </output>
      </Bagian>

      <Bagian judul="Segmen, TombolSimpan, Lipat">
        <Segmen
          label="Bagian"
          testId="bagian"
          value={bagian}
          onChange={setBagian}
          opsi={[
            { value: "jelajah", isi: "Cari formasi" },
            { value: "ai", isi: "Rekomendasi AI" },
            { value: "shortlist", isi: "Pilihanku" },
          ]}
        />
        <div className="flex items-center gap-2">
          <TombolSimpan disimpan={simpan} onUbah={() => setSimpan((s) => !s)} nama="contoh formasi" />
          <span className="text-sm text-muted-foreground">tekan hati untuk menyimpan</span>
        </div>
        <Lipat judul="Filter lainnya">
          <p className="py-2 text-sm">Isi yang tersembunyi sampai dibuka.</p>
        </Lipat>
        <output data-testid="nilai-segmen" className="text-sm text-muted-foreground">
          bagian: {bagian} · disimpan: {String(simpan)}
        </output>
      </Bagian>

      <Bagian judul="Input, Textarea, panel samping">
        <Input aria-label="Cari formasi" type="search" value={cari} onValueChange={setCari} placeholder="Cari nama jabatan…" />
        <Textarea aria-label="Catatan" placeholder="Catatan…" />
        <Button variant="outline" className="w-fit" onClick={() => setPanel(true)}>
          Buka panel samping
        </Button>
        <Sheet open={panel} onOpenChange={setPanel}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Judul panel</SheetTitle>
              <SheetDescription>Keterangan singkat panel.</SheetDescription>
            </SheetHeader>
            <p className="px-4">Isi panel. Escape atau tombol tutup menutupnya.</p>
          </SheetContent>
        </Sheet>
        <Button variant="outline" className="w-fit" onClick={() => setBukaProfil(true)}>
          Buka panel data diri
        </Button>
        <ProfilSheet
          open={bukaProfil}
          onOpenChange={setBukaProfil}
          profil={profil}
          setProfil={setProfil}
          daftarJurusan={JURUSAN}
        />
        <output data-testid="nilai-cari" className="text-sm text-muted-foreground">
          cari: {cari || "(kosong)"}
        </output>
      </Bagian>

      <Bagian judul="Tombol & label peluang">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Utama</Button>
          <Button variant="outline">Garis</Button>
          <Button variant="ghost">Polos</Button>
          <Button disabled>Nonaktif</Button>
          <PilPeluang total={72} />
          <PilPeluang total={48} />
          <PilPeluang total={20} />
        </div>
      </Bagian>

      <Bagian judul="Konfirmasi (AlertDialog)">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={async () =>
              setJawaban(
                (await tanya({ judul: "Akhiri tryout sekarang?", keterangan: "Masih ada 3 soal kosong.", setuju: "Akhiri dan nilai" }))
                  ? "setuju"
                  : "batal",
              )
            }
          >
            Tanya biasa
          </Button>
          <Button
            variant="outline"
            onClick={async () =>
              setJawaban(
                (await tanya({ judul: "Hapus tryout ini?", keterangan: "Tidak bisa dikembalikan.", setuju: "Hapus", bahaya: true }))
                  ? "setuju"
                  : "batal",
              )
            }
          >
            Tanya berbahaya
          </Button>
        </div>
        {dialogKonfirmasi}
        <output className="text-sm text-muted-foreground">jawaban: {jawaban}</output>
      </Bagian>

      <Bagian judul="FormasiCard">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormasiCard f={contoh({})} disimpan={simpan} onBuka={() => {}} onSimpan={() => setSimpan((s) => !s)} />
          <FormasiCard
            f={contoh({ id: "b", tanda: [], pengadaan: "PPPK Teknis", jumlah: 1, nJurusan: 40, cocokLokasi: false, prov: null, cocokUsia: false })}
            disimpan={false}
            onBuka={() => {}}
            onSimpan={() => {}}
          />
        </div>
      </Bagian>
    </main>
  )
}
