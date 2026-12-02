"use client"

import {
  ArrowsLeftRightIcon,
  BankIcon,
  BookOpenTextIcon,
  BriefcaseIcon,
  CalculatorIcon,
  DevicesIcon,
  FlagIcon,
  GlobeHemisphereEastIcon,
  GridNineIcon,
  HandshakeIcon,
  ListNumbersIcon,
  MagnifyingGlassIcon,
  PeaceIcon,
  PuzzlePieceIcon,
  ScalesIcon,
  ShapesIcon,
  ShieldCheckIcon,
  ShieldStarIcon,
  TextAaIcon,
  TreeStructureIcon,
  UsersThreeIcon,
  type Icon,
} from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { SUBTES, aspekTerlemah, type HasilAspek } from "@/lib/latihan"
import { Lipat } from "./kolom"
import { GAYA_SUBTES } from "./progres-harian"

export const IKON_ASPEK: Record<string, Icon> = {
  Nasionalisme: FlagIcon,
  Integritas: ShieldCheckIcon,
  "Bela negara": ShieldStarIcon,
  "Empat konsensus kebangsaan": BankIcon,
  "Bahasa Indonesia": TextAaIcon,
  "Verbal: silogisme": TreeStructureIcon,
  "Verbal: penalaran induktif": MagnifyingGlassIcon,
  "Verbal: analitis": PuzzlePieceIcon,
  "Numerik: berhitung": CalculatorIcon,
  "Numerik: deret angka": ListNumbersIcon,
  "Numerik: perbandingan kuantitatif": ScalesIcon,
  "Numerik: soal cerita": BookOpenTextIcon,
  "Figural: serial": ShapesIcon,
  "Figural: analogi": ArrowsLeftRightIcon,
  "Figural: penalaran matriks": GridNineIcon,
  "Pelayanan publik": HandshakeIcon,
  "Jejaring kerja": UsersThreeIcon,
  "Sosial budaya": GlobeHemisphereEastIcon,
  "Adaptasi terhadap perkembangan TIK": DevicesIcon,
  Profesionalisme: BriefcaseIcon,
  "Anti radikalisme": PeaceIcon,
}

const persen = (h: HasilAspek) => Math.round((h.nilai / h.maks) * 100)

/** "3/8 benar" untuk TWK dan TIU; TKP tidak punya benar-salah, jadi rata-rata nilainya. */
function keterangan(h: HasilAspek) {
  if (h.subtes !== "TKP") return `${h.benar}/${h.soal} benar`
  return `rata-rata ${(h.nilai / h.soal).toLocaleString("id-ID", { maximumFractionDigits: 1 })} dari 5`
}

/** Daftar nilai per aspek. Dengan `onPilih`, tiap baris menjadi tombol. */
export function DaftarAspek({ hasil, onPilih }: { hasil: HasilAspek[]; onPilih?: (h: HasilAspek) => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {hasil.map((h) => {
        const gaya = GAYA_SUBTES[h.subtes]
        const Ikon = IKON_ASPEK[h.topik] ?? gaya.ikon
        const isi = (
          <>
            <Ikon weight="duotone" aria-hidden="true" className={cn("size-5 shrink-0", gaya.teks)} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate">
                  <span className={cn("mr-1.5 text-xs font-bold", gaya.teks)}>{h.subtes}</span>
                  {h.topik}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {keterangan(h)} · <b className="text-foreground">{persen(h)}%</b>
                </span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span className={cn("block h-full rounded-full", gaya.isi)} style={{ width: `${persen(h)}%` }} />
              </span>
            </span>
          </>
        )
        return (
          <li key={h.topik}>
            {onPilih ? (
              <button
                type="button"
                onClick={() => onPilih(h)}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm transition-colors hover:bg-muted"
              >
                {isi}
              </button>
            ) : (
              <div className="flex items-center gap-3 p-2 text-sm">{isi}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Aspek dengan nilai terendah dari semua tryout, supaya jelas apa yang perlu dipelajari ulang. */
export function AspekTerlemah({ hasil }: { hasil: HasilAspek[] }) {
  if (hasil.length === 0) return null
  const lemah = aspekTerlemah(hasil)
  return (
    <section aria-label="Aspek terlemah" className="flex flex-col gap-3 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <h2 className="font-heading text-xl font-bold">Aspek terlemah</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Dari percobaan pertama semua tryout. Pelajari ulang aspek ini, lalu kerjakan latihan subtesnya.
        </p>
      </div>
      {lemah.length > 0 ? (
        <DaftarAspek hasil={lemah} />
      ) : (
        <p className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
          Belum ada aspek yang lemah. Aspek muncul di sini setelah kamu mengerjakan minimal 3 soalnya dan belum
          semuanya bernilai penuh.
        </p>
      )}
      <Lipat judul={`Semua aspek (${hasil.length})`}>
        <div className="mt-2 grid gap-x-6 lg:grid-cols-3">
          {SUBTES.map((s) => {
            const isi = hasil.filter((h) => h.subtes === s)
            return isi.length > 0 && <DaftarAspek key={s} hasil={isi} />
          })}
        </div>
      </Lipat>
    </section>
  )
}
