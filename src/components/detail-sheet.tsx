"use client"

import { useEffect, useState } from "react"
import { ArrowSquareOutIcon, HeartIcon, SparkleIcon } from "@phosphor-icons/react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn, rapi, rapiIpk, rentangGaji } from "@/lib/utils"
import { rapiPelamar, type SnapshotPelamar } from "@/lib/pelamar"
import { WARNA_NADA, labelSaingan, type Nada } from "@/lib/skor"
import type { FormasiDetail } from "@/lib/types"
import { PilPeluang } from "./formasi-card"
import type { Baris } from "@/lib/nilai"
import { ringkasAkreditasi, type AkreditasiSaya, type SyaratAkreditasi } from "@/lib/akreditasi"
import { teksMinimal } from "@/lib/aturan"
import { aturanUntuk } from "@/lib/aturan-data"

const nadaDari = (n: number): Nada => (n >= 60 ? "good" : n >= 35 ? "fair" : "hard")

function Alasan({ judul, nilai, ket }: { judul: string; nilai: number | null; ket: string }) {
  const nada = nilai == null ? "hard" : nadaDari(nilai)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{judul}</span>
        <span className={cn("text-right text-sm", WARNA_NADA[nada].teks)}>{ket}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", WARNA_NADA[nada].isi)} style={{ width: `${Math.max(4, nilai ?? 0)}%` }} />
      </div>
    </div>
  )
}

function Fakta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  )
}

const PENJELASAN_AK: Record<SyaratAkreditasi, string> = {
  unggul: "Kampus dan program studimu wajib terakreditasi A / Unggul pada tanggal kelulusan, dan kamu harus lulus cum laude.",
  bukti:
    "Wajib melampirkan sertifikat atau tangkapan layar akreditasi kampus dan/atau program studi pada tanggal kelulusan, dari BAN-PT, LAM atau PDDikti.",
  tidak: "Portal tidak meminta dokumen akreditasi untuk formasi ini.",
}

const tautan = "inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline"

function Status({ ok }: { ok: boolean | null }) {
  if (ok === true) return <b className="text-good"> · memenuhi</b>
  if (ok === false) return <b className="text-destructive"> · belum memenuhi</b>
  return null
}

function Akreditasi({ f, saya, ipk }: { f: Baris; saya: AkreditasiSaya; ipk: number | null }) {
  const ringkas = ringkasAkreditasi(saya)
  const aturan = aturanUntuk(f)
  const sumber = aturan?.status === "ditemukan" ? aturan.sumber : null
  const punyaku = [ringkas, ipk != null && `IPK ${rapiIpk(ipk)}`].filter(Boolean).join(", ")
  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border p-4 text-sm">
      <h4 className="text-base font-bold">Syarat akreditasi & IPK</h4>
      <p>{PENJELASAN_AK[f.ak]}</p>

      {sumber && f.ketentuan.length > 0 && (
        <ul className="flex flex-col gap-2">
          {f.ketentuan.map((k, i) => {
            const min = teksMinimal(k)
            return (
              <li key={i} className="rounded-xl bg-muted/60 p-3">
                {k.jabatan && <p className="text-xs font-semibold text-muted-foreground">Khusus {rapi(k.jabatan)}</p>}
                {min && (
                  <p>
                    Akreditasi <b>{min}</b>
                    {i === 0 && <Status ok={f.cocokAkreditasi} />}
                  </p>
                )}
                {k.ipkMin != null && (
                  <p>
                    IPK minimal <b>{rapiIpk(k.ipkMin)}</b>
                    {i === 0 && <Status ok={f.cocokIpk} />}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground italic">“{k.kutipan}”</p>
              </li>
            )
          })}
        </ul>
      )}
      {sumber && f.ketentuan.length === 0 && (
        <p className="text-muted-foreground">
          Pengumuman instansi tidak menulis akreditasi atau IPK minimal untuk formasi {rapi(f.jenis).toLowerCase()} jenjang
          ini. Baca pengumumannya untuk memastikan.
        </p>
      )}
      {!sumber && f.ak === "bukti" && (
        <p className="text-muted-foreground">
          Nilai akreditasi dan IPK minimal tidak tertulis di portal SSCASN, dan pengumuman instansi ini belum kami temukan.
          Pastikan di pengumuman resminya sebelum melamar.
        </p>
      )}

      {f.ak !== "tidak" && (
        <p>
          Punyamu:{" "}
          {punyaku ? <b>{punyaku}</b> : <span className="text-muted-foreground">belum diisi. Isi lewat “Ubah data diri”.</span>}
        </p>
      )}

      {sumber && aturan && aturan.lainnya.length > 0 && (
        <div>
          <p className="font-semibold">Juga dari pengumuman instansi</p>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
            {aturan.lainnya.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {sumber && (
          <a href={sumber.url} target="_blank" rel="noreferrer" className={tautan}>
            Pengumuman resmi {f.instansi} <ArrowSquareOutIcon weight="bold" className="size-3.5" />
          </a>
        )}
        {f.ak !== "tidak" && (
          <>
            <a href="https://pddikti.kemdiktisaintek.go.id/" target="_blank" rel="noreferrer" className={tautan}>
              Cek di PDDikti <ArrowSquareOutIcon weight="bold" className="size-3.5" />
            </a>
            <a href="https://www.banpt.or.id/direktori/" target="_blank" rel="noreferrer" className={tautan}>
              Direktori BAN-PT <ArrowSquareOutIcon weight="bold" className="size-3.5" />
            </a>
          </>
        )}
      </p>
    </section>
  )
}

const bersih = (html: string) => html.replace(/<[^>]+>/g, "").trim()

export function DetailSheet({
  f,
  jurusanSaya,
  pelamar,
  akreditasiSaya,
  ipkSaya,
  onClose,
  disimpan,
  onSimpan,
  onTanyaAi,
}: {
  f: Baris | null
  jurusanSaya: string
  /** Cuplikan BKN yang dipakai untuk angka pelamar, untuk sumber dan tanggalnya. */
  pelamar: SnapshotPelamar | null
  akreditasiSaya: AkreditasiSaya
  ipkSaya: number | null
  onClose: () => void
  disimpan: boolean
  onSimpan: () => void
  onTanyaAi: () => void
}) {
  const [muatan, setMuatan] = useState<{ id: string; d?: FormasiDetail; galat?: string } | null>(null)
  const id = f?.id
  // Hasil fetch formasi lain (yang sebelumnya dibuka) tidak pernah ditampilkan.
  const d = muatan?.id === id ? muatan?.d ?? null : null
  const galat = muatan?.id === id ? muatan?.galat ?? null : null

  useEffect(() => {
    if (!id) return
    const ac = new AbortController()
    fetch(`/api/formasi/${id}`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Server membalas ${r.status}`))))
      .then((d: FormasiDetail) => setMuatan({ id, d }))
      .catch((e) => {
        if (e.name !== "AbortError") setMuatan({ id, galat: e.message })
      })
    return () => ac.abort()
  }, [id])

  const s = f ? labelSaingan(f) : null

  return (
    <Sheet open={f != null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="sm:max-w-xl">
        {f && s && (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto">
            <SheetHeader className="p-6 pb-4">
              <PilPeluang total={f.skor.total} besar />
              <SheetTitle className="mt-2 pr-8 text-2xl leading-tight">{rapi(f.jabatan)}</SheetTitle>
              <SheetDescription>{f.instansi}</SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-6 px-6 pb-6">
              <section className="flex flex-col gap-4 rounded-2xl border p-4">
                <h4 className="text-sm font-bold text-muted-foreground">Kenapa dinilai begitu?</h4>
                <Alasan
                  judul="Jumlah kursi"
                  nilai={f.skor.kebutuhan}
                  ket={`${f.jumlah.toLocaleString("id-ID")} orang dibutuhkan`}
                />
                <Alasan
                  judul="Saingan"
                  nilai={f.skor.saingan}
                  ket={f.pelamar ? `${s.rinci}, ${rapiPelamar(f.pelamar).perKursi} pelamar per kursi di instansi` : s.rinci}
                />
                <Alasan
                  judul="Lokasi"
                  nilai={f.skor.penempatan}
                  ket={
                    f.skor.penempatan == null
                      ? "kamu belum memilih daerah"
                      : f.cocokLokasi
                        ? "sesuai daerah pilihanmu"
                        : "di luar daerah pilihanmu"
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {f.pelamar && pelamar ? (
                    <>
                      Saingan menggabungkan banyaknya jurusan yang boleh melamar dengan pelamar di instansi ini:{" "}
                      {f.pelamar.pelamar.toLocaleString("id-ID")} orang untuk {f.pelamar.kursi.toLocaleString("id-ID")} kursi
                      (rata-rata semua instansi {(f.pelamar.perKursi / f.pelamar.relatif).toLocaleString("id-ID", { maximumFractionDigits: 1 })}{" "}
                      per kursi), data{" "}
                      <a href={pelamar.sumber.url} target="_blank" rel="noreferrer" className="underline">
                        {pelamar.sumber.nama}
                      </a>{" "}
                      per {pelamar.per}. BKN tidak merilis pelamar per formasi, dan pendaftaran masih dibuka.
                    </>
                  ) : (
                    "Saingan diperkirakan dari banyaknya jurusan yang boleh melamar, karena BKN belum merilis jumlah pelamar untuk seleksi ini."
                  )}
                </p>
              </section>

              <section>
                <h4 className="mb-2 font-bold">Lokasi penempatan</h4>
                <p className="font-semibold">{f.prov ?? "Kantor pusat / belum jelas"}</p>
                <p className="text-sm text-muted-foreground">
                  {f.lokasi
                    .split("|")
                    .map((x) => rapi(x.trim()))
                    .join(" › ")}
                </p>
                {!f.prov && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Nama daerah tidak tertulis; biasanya ini unit di kantor pusat (umumnya Jakarta). Pastikan di
                    pengumuman instansi.
                  </p>
                )}
              </section>

              <dl className="grid grid-cols-2 gap-2 text-sm">
                {f.pelamar && (
                  <Fakta label="Pelamar di instansi ini">
                    {rapiPelamar(f.pelamar).orang} orang
                    <span className="block text-xs font-normal text-muted-foreground">
                      {rapiPelamar(f.pelamar).submit} sudah submit · {f.pelamar.kursi.toLocaleString("id-ID")} kursi
                    </span>
                  </Fakta>
                )}
                <Fakta label="Penghasilan per bulan">{rentangGaji(f.gajiMin, f.gajiMax)}</Fakta>
                <Fakta label="Batas usia">
                  <span className={cn(f.cocokUsia === false && "text-destructive")}>
                    {f.usiaMin ?? "?"}–{f.usiaMax ?? "?"} tahun
                  </span>
                </Fakta>
                <Fakta label="Jalur">
                  {f.pengadaan} · {rapi(f.jenis)}
                </Fakta>
                <Fakta label="Pendidikan">{f.jenjang.join(", ") || "-"}</Fakta>
              </dl>

              <Akreditasi f={f} saya={akreditasiSaya} ipk={ipkSaya} />

              {galat && <p className="text-sm text-destructive">Rincian gagal dimuat: {galat}</p>}
              {!d && !galat && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner /> Memuat tugas & persyaratan…
                </p>
              )}

              {d && (
                <>
                  {d.jobdesc && (
                    <section>
                      <h4 className="mb-2 font-bold">Apa pekerjaannya?</h4>
                      <p className="text-sm leading-relaxed whitespace-pre-line">{d.jobdesc}</p>
                    </section>
                  )}

                  <section>
                    <h4 className="mb-2 font-bold">Jurusan yang boleh melamar ({d.pendidikan.length})</h4>
                    {d.pendidikan.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Tidak dicantumkan di portal.</p>
                    ) : (
                      <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                        {d.pendidikan.map((p) => (
                          <span
                            key={p}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-xs",
                              p === jurusanSaya && "border-primary bg-primary font-semibold text-primary-foreground",
                            )}
                          >
                            {rapi(p)}
                            {p === jurusanSaya && " · jurusanmu"}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>

                  <section>
                    <h4 className="mb-2 font-bold">Dokumen yang perlu disiapkan ({d.persyaratan.length})</h4>
                    <ol className="flex list-decimal flex-col gap-2.5 pl-5 text-sm">
                      {d.persyaratan.map((p, i) => (
                        <li key={i} className="leading-relaxed whitespace-pre-line">
                          {bersih(p.nama)}
                          {!p.wajib && <span className="text-muted-foreground"> (tidak wajib)</span>}
                        </li>
                      ))}
                    </ol>
                  </section>
                </>
              )}
            </div>

            </div>

            <div className="flex gap-2 border-t bg-popover p-4">
              <Button size="lg" className="flex-1" onClick={onTanyaAi}>
                <SparkleIcon weight="fill" /> Minta pendapat AI
              </Button>
              <Button size="lg" variant="outline" onClick={onSimpan}>
                <HeartIcon weight={disimpan ? "fill" : "regular"} className={cn(disimpan && "text-rose-500")} />
                {disimpan ? "Tersimpan" : "Simpan"}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
