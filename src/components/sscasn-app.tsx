"use client"

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { UserButton } from "@clerk/nextjs"
import {
  HeartIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  PencilSimpleIcon,
  SparkleIcon,
  SunIcon,
  TrashIcon,
} from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import { cn, rapi, rentangGaji } from "@/lib/utils"
import { useProfil } from "@/hooks/use-profil"
import { WARNA_NADA, hitungSkor, labelSaingan, prioritasAktif } from "@/lib/skor"
import { WILAYAH, buatRegex, tebakProvinsi } from "@/lib/wilayah"
import { urai, type PayloadPadat } from "@/lib/payload"
import type { FormasiPayload } from "@/lib/types"
import { FormasiCard, PilPeluang, type Baris } from "./formasi-card"
import { ProfilSheet } from "./profil-sheet"
import { DetailSheet } from "./detail-sheet"
import { AiSheet, type LingkupAi } from "./ai-sheet"
import { RekomendasiAi } from "./rekomendasi-ai"
import { Merek } from "./merek"

type Urut = "skor" | "kebutuhan" | "jurusan" | "gaji"
const HALAMAN = 40
const MAKS_AI = 20
const TANPA_PROV = "(tidak terdeteksi / pusat)"
const PILIHANKU = "__pilihanku"

export function SscasnApp({ userId }: { userId: string }) {
  const [data, setData] = useState<FormasiPayload | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  // Shortlist + catatan disimpan di database supaya sama di semua perangkat.
  const [shortlist, setShortlist] = useState<Record<string, string>>({})
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null)
  const [profil, setProfil, profilSiap] = useProfil(setGalatSimpan)
  const tundaCatatan = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const kirimShortlist = (init: RequestInit & { url: string }) =>
    fetch(init.url, init)
      .then((r) => {
        if (!r.ok) throw new Error(`server membalas ${r.status}`)
        setGalatSimpan(null)
      })
      .catch((e) => setGalatSimpan(`Shortlist gagal disimpan (${e.message}). Perubahan terakhir hanya ada di layar ini.`))

  const simpanCatatan = (id: string, catatan: string) =>
    kirimShortlist({
      url: "/api/shortlist",
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, catatan }),
    })

  useEffect(() => {
    fetch("/api/shortlist")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`server membalas ${r.status}`))))
      .then(setShortlist)
      .catch((e) => setGalatSimpan(`Shortlist gagal dimuat (${e.message}).`))
  }, [])

  const [tab, setTab] = useState<"jelajah" | "ai" | "shortlist">("jelajah")
  const [q, setQ] = useState("")
  const qTunda = useDeferredValue(q)
  const [instansi, setInstansi] = useState("")
  const [pengadaan, setPengadaan] = useState("")
  const [jenis, setJenis] = useState("")
  const [prov, setProv] = useState("")
  const [hanyaJurusan, setHanyaJurusan] = useState(true)
  const [hanyaLokasi, setHanyaLokasi] = useState(false)
  const [hanyaUsia, setHanyaUsia] = useState(true)
  const [urut, setUrut] = useState<Urut>("skor")
  const [halaman, setHalaman] = useState<{ untuk: unknown; n: number }>({ untuk: null, n: HALAMAN })

  const [bukaProfil, setBukaProfil] = useState(false)
  const [dibuka, setDibuka] = useState<string | null>(null)
  const [ai, setAi] = useState<LingkupAi | null>(null)
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => {
    fetch("/api/formasi")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Server membalas ${r.status}`))))
      .then((w: PayloadPadat) => setData(urai(w)))
      .catch((e) => setGalat(e.message))
  }, [])

  // Semua baris + skor, dihitung ulang saat data atau profil berubah.
  const semua = useMemo<Baris[]>(() => {
    if (!data) return []
    const kamus = data.pendidikan
    const jur = profil.jurusan.trim().toUpperCase()
    const jenjang = jur.split(" ")[0]
    const idxSemua = new Set<number>()
    const idxCocok = new Set<number>()
    kamus.forEach((p, i) => {
      if (p.endsWith("SEMUA JURUSAN")) {
        idxSemua.add(i)
        if (jur && p.startsWith(jenjang + " ")) idxCocok.add(i)
      }
      if (p === jur) idxCocok.add(i)
    })

    const kk = [
      ...profil.provinsi.flatMap((p) => WILAYAH[p] ?? []),
      ...profil.kataKunciLokasi.split(","),
    ]
    const reLokasi = buatRegex(kk)
    const cacheLokasi = new Map<string, boolean>()
    const cocokLok = (l: string) => {
      let v = cacheLokasi.get(l)
      if (v === undefined) {
        v = reLokasi!.test(l.includes("|") ? l.slice(l.indexOf("|") + 1) : l)
        cacheLokasi.set(l, v)
      }
      return v
    }

    return data.rows.map((r) => {
      const semuaJurusan = r.p.some((i) => idxSemua.has(i))
      const cocokLokasi = reLokasi ? cocokLok(r.lokasi) : null
      return {
        ...r,
        nJurusan: r.p.length,
        semuaJurusan,
        cocokJurusan: !jur || r.p.some((i) => idxCocok.has(i)),
        cocokUsia:
          profil.usia == null
            ? null
            : (r.usiaMin == null || profil.usia >= r.usiaMin) && (r.usiaMax == null || profil.usia <= r.usiaMax),
        prov: tebakProvinsi(r.lokasi),
        cocokLokasi,
        skor: hitungSkor(r.jumlah, r.p.length, semuaJurusan, cocokLokasi, profil.bobot),
      }
    })
  }, [data, profil])

  const opsi = useMemo(() => {
    const u = (f: (b: Baris) => string) => [...new Set(semua.map(f))].sort()
    return {
      instansi: u((b) => b.instansi),
      pengadaan: u((b) => b.pengadaan),
      jenis: u((b) => b.jenis),
      prov: [...new Set(semua.map((b) => b.prov ?? TANPA_PROV))].sort(),
    }
  }, [semua])

  const daftarJurusan = useMemo(() => (data ? [...data.pendidikan].sort() : []), [data])

  const hasil = useMemo(() => {
    const kata = qTunda.toLowerCase().split(/\s+/).filter(Boolean)
    const out = semua.filter((b) => {
      if (hanyaJurusan && !b.cocokJurusan) return false
      if (hanyaLokasi && b.cocokLokasi !== true) return false
      if (hanyaUsia && b.cocokUsia === false) return false
      if (instansi && b.instansi !== instansi) return false
      if (pengadaan && b.pengadaan !== pengadaan) return false
      if (jenis && b.jenis !== jenis) return false
      if (prov && (b.prov ?? TANPA_PROV) !== prov) return false
      if (kata.length) {
        const teks = `${b.jabatan} ${b.instansi} ${b.lokasi}`.toLowerCase()
        if (!kata.every((k) => teks.includes(k))) return false
      }
      return true
    })
    const cmp: Record<Urut, (a: Baris, b: Baris) => number> = {
      skor: (a, b) => b.skor.total - a.skor.total || b.jumlah - a.jumlah,
      kebutuhan: (a, b) => b.jumlah - a.jumlah || b.skor.total - a.skor.total,
      jurusan: (a, b) =>
        (a.semuaJurusan ? 999 : a.nJurusan || 999) - (b.semuaJurusan ? 999 : b.nJurusan || 999) ||
        b.jumlah - a.jumlah,
      gaji: (a, b) => (b.gajiMax ?? 0) - (a.gajiMax ?? 0) || b.skor.total - a.skor.total,
    }
    return out.sort(cmp[urut])
  }, [semua, qTunda, instansi, pengadaan, jenis, prov, hanyaJurusan, hanyaLokasi, hanyaUsia, urut])

  // Jumlah yang ditampilkan kembali ke awal setiap kali hasil filter berubah.
  const tampil = halaman.untuk === hasil ? halaman.n : HALAMAN

  const ringkas = useMemo(() => {
    const perInstansi = new Map<string, { n: number; kursi: number }>()
    let kursi = 0
    for (const b of hasil) {
      kursi += b.jumlah
      const x = perInstansi.get(b.instansi) ?? { n: 0, kursi: 0 }
      x.n++
      x.kursi += b.jumlah
      perInstansi.set(b.instansi, x)
    }
    return { kursi, perInstansi: [...perInstansi].sort((a, b) => b[1].kursi - a[1].kursi) }
  }, [hasil])

  const tersimpan = useMemo(
    () => semua.filter((b) => b.id in shortlist).sort((a, b) => b.skor.total - a.skor.total),
    [semua, shortlist],
  )
  const barisDibuka = useMemo(() => semua.find((b) => b.id === dibuka) ?? null, [semua, dibuka])

  const toggleSimpan = (id: string) => {
    clearTimeout(tundaCatatan.current.get(id))
    if (id in shortlist) {
      setShortlist((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== id)))
      kirimShortlist({ url: `/api/shortlist?id=${encodeURIComponent(id)}`, method: "DELETE" })
    } else {
      setShortlist((s) => ({ ...s, [id]: "" }))
      simpanCatatan(id, "")
    }
  }

  const ubahCatatan = (id: string, catatan: string) => {
    setShortlist((s) => ({ ...s, [id]: catatan }))
    clearTimeout(tundaCatatan.current.get(id))
    tundaCatatan.current.set(id, setTimeout(() => simpanCatatan(id, catatan), 600))
  }

  const tanyaAi = (judul: string, baris: Baris[]) => {
    setDibuka(null)
    setAi({ judul, ids: baris.slice(0, MAKS_AI).map((b) => b.id) })
  }

  if (galat) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-8 text-center">
        <h1 className="text-xl font-bold">Data formasi belum bisa dibuka</h1>
        <p className="text-muted-foreground">Coba muat ulang halaman ini beberapa saat lagi.</p>
        <Button onClick={() => location.reload()}>Muat ulang</Button>
        <details className="mt-4 text-left text-xs text-muted-foreground">
          <summary className="cursor-pointer">Info teknis</summary>
          <p className="mt-2">{galat}</p>
          <p className="mt-1">
            Pastikan database menyala (<code>pnpm db:up</code>), tabel sudah dibuat (<code>pnpm db:migrate</code>), dan
            data sudah diambil (<code>pnpm scrape</code>).
          </p>
        </details>
      </main>
    )
  }

  const prefLokasi = [...profil.provinsi, ...profil.kataKunciLokasi.split(",").map((x) => x.trim()).filter(Boolean)]
  const nAi = Math.min(MAKS_AI, hasil.length)
  const filterLain = [pengadaan, jenis, !hanyaJurusan, !hanyaUsia && profil.usia != null].filter(Boolean).length

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 p-4 sm:p-8">
      <header className="flex items-center justify-between gap-3">
        <Merek />
        <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Ganti tampilan terang/gelap"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <SunIcon weight="duotone" className="size-5 dark:hidden" />
          <MoonIcon weight="duotone" className="hidden size-5 dark:block" />
        </Button>
        <UserButton />
        </div>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-secondary p-5 text-secondary-foreground sm:p-7">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl leading-[1.1] font-extrabold tracking-tight sm:text-4xl">
            Temukan formasi yang paling pas untukmu
          </h1>
          <p className="mt-2 text-base">
            Untuk lulusan <b>{profil.jurusan ? rapi(profil.jurusan) : "semua jurusan"}</b>
            {profil.usia != null && (
              <>
                , usia <b>{profil.usia} tahun</b>
              </>
            )}
            , penempatan <b>{prefLokasi.join(", ") || "di mana saja"}</b>. Mengutamakan{" "}
            <b>{(prioritasAktif(profil.bobot)?.judul ?? "pengaturan sendiri").toLowerCase()}</b>.
          </p>
        </div>
        <Button size="lg" className="h-12 text-base" onClick={() => setBukaProfil(true)}>
          <PencilSimpleIcon weight="bold" /> Ubah data diri
        </Button>
      </section>

      {galatSimpan && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {galatSimpan}
        </p>
      )}

      <nav className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-muted p-1 whitespace-nowrap">
        {(
          [
            ["jelajah", "Cari formasi", null],
            ["ai", "Rekomendasi AI", null],
            ["shortlist", "Pilihanku", tersimpan.length],
          ] as const
        ).map(([k, label, n]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cn(
              "flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors",
              tab === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {k === "shortlist" && <HeartIcon weight="fill" className="size-4 text-rose-500" />}
            {k === "ai" && <SparkleIcon weight="fill" className="size-4 text-primary" />}
            {label}
            {n != null && n > 0 && (
              <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{n}</span>
            )}
          </button>
        ))}
      </nav>

      {!data || !profilSiap ? (
        <p className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
          <Spinner /> Sedang menyiapkan daftar formasi…
        </p>
      ) : tab === "jelajah" ? (
        <>
          <section className="flex flex-col gap-3">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute top-3.5 left-4 size-5 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama jabatan, instansi, atau kota…"
                className="h-12 rounded-2xl pl-12 text-base md:text-base"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Pilih
                label="Lokasi"
                value={hanyaLokasi ? PILIHANKU : prov}
                onChange={(v) => {
                  setHanyaLokasi(v === PILIHANKU)
                  setProv(v === PILIHANKU ? "" : v)
                }}
              >
                <option value="">Semua lokasi</option>
                {prefLokasi.length > 0 && <option value={PILIHANKU}>Daerah pilihanku saja</option>}
                {opsi.prov.map((x) => (
                  <option key={x} value={x}>
                    {x === TANPA_PROV ? "Kantor pusat / belum jelas" : x}
                  </option>
                ))}
              </Pilih>
              <Pilih label="Instansi" value={instansi} onChange={setInstansi}>
                <option value="">Semua instansi</option>
                {opsi.instansi.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Pilih>
              <Pilih label="Urutkan" value={urut} onChange={(v) => setUrut(v as Urut)}>
                <option value="skor">Peluang terbaik dulu</option>
                <option value="kebutuhan">Kursi terbanyak dulu</option>
                <option value="jurusan">Saingan tersedikit dulu</option>
                <option value="gaji">Penghasilan tertinggi dulu</option>
              </Pilih>
            </div>

            <details className="rounded-2xl border bg-card px-4 py-3 text-sm">
              <summary className="cursor-pointer font-semibold">
                Filter lainnya{filterLain > 0 && <span className="text-primary"> ({filterLain} aktif)</span>}
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Pilih label="Jalur" value={pengadaan} onChange={setPengadaan}>
                  <option value="">CPNS & PPPK</option>
                  {opsi.pengadaan.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Pilih>
                <Pilih label="Jenis formasi" value={jenis} onChange={setJenis}>
                  <option value="">Semua jenis</option>
                  {opsi.jenis.map((x) => (
                    <option key={x} value={x}>
                      {rapi(x)}
                    </option>
                  ))}
                </Pilih>
                <Cek on={hanyaJurusan} set={setHanyaJurusan} label="Hanya yang menerima jurusanku" />
                <Cek
                  on={hanyaUsia}
                  set={setHanyaUsia}
                  label="Sembunyikan yang batas usianya tidak cocok"
                  mati={profil.usia == null}
                />
              </div>
            </details>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base">
              Ada <b>{hasil.length.toLocaleString("id-ID")} formasi</b> yang cocok, dengan total{" "}
              <b>{ringkas.kursi.toLocaleString("id-ID")} kursi</b>.
            </p>
            <Button disabled={hasil.length === 0} onClick={() => tanyaAi(`${nAi} formasi teratas dari pencarianmu`, hasil)}>
              <SparkleIcon weight="fill" /> Minta AI pilihkan dari {nAi} teratas
            </Button>
          </section>

          {ringkas.perInstansi.length > 1 && (
            <div className="-mt-2 flex flex-wrap gap-1.5">
              {ringkas.perInstansi.slice(0, 8).map(([nama, x]) => (
                <button
                  key={nama}
                  type="button"
                  onClick={() => setInstansi(nama)}
                  className="rounded-full border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary"
                  title={`${x.n} formasi`}
                >
                  {nama} <span className="text-muted-foreground">· {x.kursi.toLocaleString("id-ID")} kursi</span>
                </button>
              ))}
            </div>
          )}

          {hasil.length === 0 ? (
            <div className="rounded-3xl border border-dashed p-12 text-center">
              <p className="text-lg font-bold">Belum ada formasi yang cocok</p>
              <p className="mt-1 text-muted-foreground">
                Coba hapus kata pencarian, pilih “Semua lokasi”, atau periksa lagi jurusanmu.
              </p>
              <Button variant="outline" className="mt-4" onClick={() => setBukaProfil(true)}>
                Periksa data diri
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {hasil.slice(0, tampil).map((f) => (
                <FormasiCard
                  key={f.id}
                  f={f}
                  disimpan={f.id in shortlist}
                  onBuka={() => setDibuka(f.id)}
                  onSimpan={() => toggleSimpan(f.id)}
                />
              ))}
            </div>
          )}
          {tampil < hasil.length && (
            <Button
              variant="outline"
              size="lg"
              className="self-center"
              onClick={() => setHalaman({ untuk: hasil, n: tampil + HALAMAN })}
            >
              Lihat lebih banyak ({(hasil.length - tampil).toLocaleString("id-ID")} lagi)
            </Button>
          )}
        </>
      ) : tab === "ai" ? (
        <RekomendasiAi
          userId={userId}
          hasil={hasil}
          semua={semua}
          profil={profil}
          shortlist={shortlist}
          onBuka={setDibuka}
          onSimpan={toggleSimpan}
        />
      ) : tersimpan.length === 0 ? (
        <div className="rounded-3xl border border-dashed p-12 text-center">
          <HeartIcon className="mx-auto size-10 text-muted-foreground" />
          <p className="mt-3 text-lg font-bold">Belum ada pilihan tersimpan</p>
          <p className="mx-auto mt-1 max-w-md text-muted-foreground">
            Tekan tanda hati pada formasi yang menarik. Nanti di sini kamu bisa membandingkannya, menulis catatan, dan
            meminta AI membantu memilih.
          </p>
          <Button className="mt-4" onClick={() => setTab("jelajah")}>
            Cari formasi
          </Button>
        </div>
      ) : (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base">
              <b>{tersimpan.length} formasi</b> tersimpan, diurutkan dari peluang terbaik.
            </p>
            <Button onClick={() => tanyaAi(`${Math.min(MAKS_AI, tersimpan.length)} formasi di Pilihanku`, tersimpan)}>
              <SparkleIcon weight="fill" /> Minta AI bantu memilih
            </Button>
          </section>
          <div className="flex flex-col gap-3">
            {tersimpan.map((f, i) => {
              const s = labelSaingan(f.nJurusan, f.semuaJurusan)
              return (
                <article key={f.id} className="grid gap-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5 lg:grid-cols-[1fr_18rem]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-full bg-muted text-sm font-bold">
                        {i + 1}
                      </span>
                      <PilPeluang total={f.skor.total} />
                    </div>
                    <h3 className="mt-2 text-base font-bold">{rapi(f.jabatan)}</h3>
                    <p className="text-sm text-muted-foreground">
                      {f.instansi} · {rapi(f.unit || f.lokasi)}
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                      <Info label="Lokasi" nilai={f.prov ?? "Pusat / belum jelas"} kelas={f.cocokLokasi ? "text-good" : undefined} />
                      <Info label="Kursi" nilai={`${f.jumlah.toLocaleString("id-ID")} orang`} />
                      <Info label="Saingan" nilai={s.teks.replace("Saingan ", "")} kelas={WARNA_NADA[s.nada].teks} />
                      <Info label="Penghasilan" nilai={rentangGaji(f.gajiMin, f.gajiMax)} />
                    </dl>
                    <div className="mt-3 flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setDibuka(f.id)}>
                        Lihat selengkapnya
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => toggleSimpan(f.id)}>
                        <TrashIcon /> Hapus
                      </Button>
                    </div>
                  </div>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold">Catatanku</span>
                    <Textarea
                      value={shortlist[f.id] ?? ""}
                      onChange={(e) => ubahCatatan(f.id, e.target.value)}
                      placeholder="Misalnya: dekat rumah orang tua, perlu sertifikat…"
                      className="min-h-24 flex-1"
                    />
                  </label>
                </article>
              )
            })}
          </div>
        </>
      )}

      <footer className="mt-auto pt-6 text-xs leading-relaxed text-muted-foreground">
        {data && (
          <p>
            Data {data.meta.totalFormasi.toLocaleString("id-ID")} formasi dari {data.meta.totalInstansi} instansi, diambil
            dari portal SSCASN pada{" "}
            {new Date(data.meta.diambil).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}.
          </p>
        )}
        <p>
          Penilaian peluang hanyalah alat bantu, bukan jaminan lulus. Selalu cek ulang di{" "}
          <a className="underline" href="https://sscasn.bkn.go.id/daftar-formasi/" target="_blank" rel="noreferrer">
            sscasn.bkn.go.id
          </a>{" "}
          dan pengumuman resmi instansi.
        </p>
      </footer>

      <ProfilSheet
        open={bukaProfil || (profilSiap && !profil.sudahDiisi)}
        onOpenChange={(o) => {
          setBukaProfil(o)
          if (!o) setProfil((p) => ({ ...p, sudahDiisi: true }))
        }}
        profil={profil}
        setProfil={setProfil}
        daftarJurusan={daftarJurusan}
      />
      <DetailSheet
        f={barisDibuka}
        jurusanSaya={profil.jurusan.trim().toUpperCase()}
        onClose={() => setDibuka(null)}
        disimpan={dibuka != null && dibuka in shortlist}
        onSimpan={() => dibuka && toggleSimpan(dibuka)}
        onTanyaAi={() => barisDibuka && tanyaAi(`${rapi(barisDibuka.jabatan)} — ${barisDibuka.instansi}`, [barisDibuka])}
      />
      <AiSheet key={ai?.ids.join(",") ?? "tutup"} lingkup={ai} profil={profil} onClose={() => setAi(null)} />
    </div>
  )
}

function Pilih({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="pl-1 font-semibold text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 min-w-0 rounded-xl border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        {children}
      </select>
    </label>
  )
}

function Info({ label, nilai, kelas }: { label: string; nilai: string; kelas?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold", kelas)}>{nilai}</dd>
    </div>
  )
}

function Cek({ on, set, label, mati }: { on: boolean; set: (v: boolean) => void; label: string; mati?: boolean }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2", mati && "cursor-not-allowed opacity-50")}>
      <input
        type="checkbox"
        className="size-4 accent-primary"
        checked={on && !mati}
        disabled={mati}
        onChange={(e) => set(e.target.checked)}
      />
      {label}
    </label>
  )
}
