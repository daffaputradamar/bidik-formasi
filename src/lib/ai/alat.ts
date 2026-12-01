import type Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { JENIS_FORMASI, teksMinimal } from "../aturan"
import { aturanUntuk } from "../aturan-data"
import { detailBanyak } from "../data"
import { TANPA_PROV, URUTAN, saring, type Baris } from "../nilai"
import { rapi } from "../utils"
import type { Peristiwa } from "./peristiwa"

const Cari = z.object({
  kata: z.string().optional().describe("Kata dalam nama jabatan, instansi atau unit, mis. 'pranata komputer' atau 'surabaya'"),
  instansi: z.string().optional().describe("Nama instansi atau sebagiannya, mis. 'kesehatan'"),
  provinsi: z.string().optional().describe("Nama provinsi penempatan, atau 'pusat' untuk kantor pusat / belum jelas"),
  jalur: z.string().optional().describe("'CPNS', 'PPPK Guru' atau 'PPPK Teknis'"),
  jenis: z.enum(JENIS_FORMASI).optional().describe("Jenis formasi; pelamar biasa adalah UMUM"),
  termasuk_tidak_memenuhi: z
    .boolean()
    .optional()
    .describe("true untuk ikut menampilkan formasi yang tidak menerima jurusannya atau yang usia/akreditasi/IPK-nya tidak memenuhi"),
  hanya_daerah_pilihan: z.boolean().optional().describe("true untuk hanya formasi di daerah pilihan pelamar"),
  urut: z.enum(URUTAN).optional().describe("skor = peluang terbaik (bawaan), kebutuhan = kursi terbanyak, jurusan = saingan jurusan paling sedikit, gaji = gaji tertinggi"),
  batas: z.number().int().min(1).max(30).optional().describe("Jumlah formasi yang dikembalikan, bawaan 15"),
  lewati: z.number().int().min(0).optional().describe("Lewati sekian hasil pertama, untuk halaman berikutnya"),
})

const Rincian = z.object({ ids: z.array(z.string()).min(1).max(8).describe("id formasi dari hasil cari_formasi") })

const Tampilkan = z.object({
  judul: z.string().describe("Judul singkat di atas kartu, mis. '3 pilihan terbaik di Jawa Timur'"),
  ids: z.array(z.string()).min(1).max(12).describe("id formasi, urut dari yang paling direkomendasikan"),
})

const Saran = z.object({
  pertanyaan: z.array(z.string()).min(2).max(4).describe("Pertanyaan lanjutan singkat dari sudut pandang pelamar"),
})

const skema = (s: z.ZodType) => {
  const json = z.toJSONSchema(s) as Record<string, unknown>
  delete json.$schema
  return json as Anthropic.Beta.BetaTool.InputSchema
}

export const DEFINISI_ALAT: Anthropic.Beta.BetaTool[] = [
  {
    name: "cari_formasi",
    description:
      "Mencari di SEMUA formasi CASN 2026 yang sudah dinilai terhadap profil pelamar. Bawaannya hanya formasi yang menerima jurusannya dan yang usia, akreditasi dan IPK-nya memenuhi, diurutkan dari peluang terbaik. Mengembalikan total, ringkasan per instansi dan provinsi, dan daftar formasi.",
    input_schema: skema(Cari),
  },
  {
    name: "rincian_formasi",
    description:
      "Rincian lengkap beberapa formasi: uraian tugas, semua jurusan yang diterima, dokumen persyaratan, ketentuan akreditasi/IPK dan aturan lain dari pengumuman instansi.",
    input_schema: skema(Rincian),
  },
  {
    name: "tampilkan_formasi",
    description:
      "Menampilkan formasi sebagai kartu interaktif di obrolan (pengguna bisa menyimpan dan membuka rinciannya). Pakai ini setiap kali kamu merekomendasikan atau membandingkan formasi, alih-alih menulis daftar panjang di teks.",
    input_schema: skema(Tampilkan),
  },
  {
    name: "saran_lanjutan",
    description: "Menampilkan 2-4 pertanyaan lanjutan sebagai tombol yang bisa diklik pengguna. Panggil sekali di akhir setiap jawaban.",
    input_schema: skema(Saran),
  },
]

const temukan = (daftar: string[], dicari: string) => {
  const q = dicari.trim().toLowerCase()
  return daftar.find((x) => x.toLowerCase() === q) ?? daftar.find((x) => x.toLowerCase().includes(q))
}

function ringkasBaris(b: Baris) {
  const k = b.ketentuan[0]
  return {
    id: b.id,
    jabatan: rapi(b.jabatan),
    instansi: b.instansi,
    unit: rapi(b.unit || b.lokasi),
    provinsi: b.prov ?? "kantor pusat / belum jelas",
    jalur: `${b.pengadaan} / ${rapi(b.jenis)}`,
    kursi: b.jumlah,
    jurusanBolehMelamar: b.semuaJurusan ? "semua jurusan" : b.nJurusan,
    usia: `${b.usiaMin ?? "?"}-${b.usiaMax ?? "?"}`,
    akreditasi: (k && teksMinimal(k)) ?? null,
    ipkMin: k?.ipkMin ?? null,
    gajiMaks: b.gajiMax,
    nilaiPeluang: b.skor.total,
    memenuhi: { jurusan: b.cocokJurusan, usia: b.cocokUsia, akreditasi: b.cocokAkreditasi, ipk: b.cocokIpk, daerah: b.cocokLokasi },
  }
}

function hitungTeratas(baris: Baris[], kunci: (b: Baris) => string) {
  const peta = new Map<string, { formasi: number; kursi: number }>()
  for (const b of baris) {
    const x = peta.get(kunci(b)) ?? { formasi: 0, kursi: 0 }
    x.formasi++
    x.kursi += b.jumlah
    peta.set(kunci(b), x)
  }
  return [...peta].sort((a, b) => b[1].kursi - a[1].kursi).slice(0, 10).map(([nama, x]) => ({ nama, ...x }))
}

type Hasil = { content: string; is_error?: boolean }
const galat = (pesan: string): Hasil => ({ content: pesan, is_error: true })

/** Alat untuk satu giliran obrolan; `kirim` meneruskan langkah, kartu dan saran ke panel. */
export function buatAlat(semua: Baris[], kirim: (p: Peristiwa) => void) {
  const perId = new Map(semua.map((b) => [b.id, b]))
  const unik = (f: (b: Baris) => string) => [...new Set(semua.map(f))]

  function cari(a: z.infer<typeof Cari>): Hasil {
    const instansi = a.instansi ? temukan(unik((b) => b.instansi), a.instansi) : ""
    if (instansi === undefined) return galat(`Instansi "${a.instansi}" tidak ada. Pilihan: ${unik((b) => b.instansi).join("; ")}`)
    const pengadaan = a.jalur ? temukan(unik((b) => b.pengadaan), a.jalur) : ""
    if (pengadaan === undefined) return galat(`Jalur "${a.jalur}" tidak ada. Pilihan: ${unik((b) => b.pengadaan).join("; ")}`)
    const daftarProv = unik((b) => b.prov ?? TANPA_PROV)
    const prov = a.provinsi ? (/pusat/i.test(a.provinsi) ? TANPA_PROV : temukan(daftarProv, a.provinsi)) : ""
    if (prov === undefined) return galat(`Provinsi "${a.provinsi}" tidak ada. Pilihan: ${daftarProv.join("; ")}`)

    const ketat = !a.termasuk_tidak_memenuhi
    const hasil = saring(semua, {
      kata: a.kata ?? "",
      instansi,
      pengadaan,
      jenis: a.jenis ?? "",
      prov,
      hanyaJurusan: ketat,
      hanyaLokasi: a.hanya_daerah_pilihan ?? false,
      hanyaUsia: ketat,
      hanyaAkreditasi: ketat,
      urut: a.urut ?? "skor",
    })
    const lewati = a.lewati ?? 0
    const potong = hasil.slice(lewati, lewati + (a.batas ?? 15))
    const tentang = [a.kata && `"${a.kata}"`, instansi, pengadaan, a.jenis && rapi(a.jenis), prov === TANPA_PROV ? "kantor pusat" : prov]
      .filter(Boolean)
      .join(", ")
    kirim({ t: "langkah", d: `Mencari formasi${tentang ? ` (${tentang})` : ""}: ${hasil.length.toLocaleString("id-ID")} cocok` })
    return {
      content: JSON.stringify({
        total: hasil.length,
        totalKursi: hasil.reduce((n, b) => n + b.jumlah, 0),
        perInstansi: hitungTeratas(hasil, (b) => b.instansi),
        perProvinsi: hitungTeratas(hasil, (b) => b.prov ?? "kantor pusat / belum jelas"),
        formasi: potong.map(ringkasBaris),
        sisa: Math.max(0, hasil.length - lewati - potong.length),
      }),
    }
  }

  async function rincian(a: z.infer<typeof Rincian>): Promise<Hasil> {
    const d = await detailBanyak(a.ids)
    if (d.length === 0) return galat("Tidak ada id yang dikenal. Pakai id dari hasil cari_formasi.")
    kirim({ t: "langkah", d: `Membaca rincian ${d.length} formasi` })
    return {
      content: JSON.stringify(
        d.map((x) => {
          const b = perId.get(x.id)
          const aturan = aturanUntuk(x)
          return {
            id: x.id,
            jabatan: rapi(x.jabatan),
            instansi: x.instansi,
            penempatan: x.lokasi,
            ringkas: b && ringkasBaris(b),
            uraianTugas: x.jobdesc,
            jurusanDiterima: x.pendidikan,
            persyaratan: x.persyaratan.map((p) => p.nama.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()),
            ketentuanPengumuman: b?.ketentuan.map(({ jabatan, akreditasiPt, akreditasiProdi, ipkMin }) => ({
              jabatan,
              akreditasiPt,
              akreditasiProdi,
              ipkMin,
            })),
            aturanLainDariPengumuman: aturan?.lainnya ?? [],
          }
        }),
      ),
    }
  }

  function tampilkan(a: z.infer<typeof Tampilkan>): Hasil {
    const ids = a.ids.filter((id) => perId.has(id))
    if (ids.length === 0) return galat("Tidak ada id yang dikenal. Pakai id dari hasil cari_formasi.")
    kirim({ t: "formasi", judul: a.judul, ids })
    return { content: `${ids.length} kartu ditampilkan ke pengguna.` }
  }

  async function jalankan(nama: string, input: unknown): Promise<Hasil> {
    const pakai = <T>(s: z.ZodType<T>, f: (a: T) => Hasil | Promise<Hasil>) => {
      const p = s.safeParse(input)
      return p.success ? f(p.data) : galat(`Masukan tidak valid: ${p.error.message}`)
    }
    switch (nama) {
      case "cari_formasi":
        return pakai(Cari, cari)
      case "rincian_formasi":
        return pakai(Rincian, rincian)
      case "tampilkan_formasi":
        return pakai(Tampilkan, tampilkan)
      case "saran_lanjutan":
        return pakai(Saran, (a) => {
          kirim({ t: "saran", d: a.pertanyaan })
          return { content: "Saran ditampilkan." }
        })
      default:
        return galat(`Alat "${nama}" tidak dikenal.`)
    }
  }

  return { jalankan }
}
