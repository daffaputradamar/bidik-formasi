import { cn } from "@/lib/utils"
import type { Tabel as DataTabel } from "@/lib/latihan"
import { PASANGAN, type Hubungan, type Visual } from "@/lib/visual"

type Dari<J extends Visual["jenis"]> = Extract<Visual, { jenis: J }>

export function Tabel({ kolom, baris, className }: DataTabel & { className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse text-left text-sm tabular-nums">
        <thead>
          <tr>
            {kolom.map((k, i) => (
              <th key={i} scope="col" className="border-b px-2 py-1.5 font-semibold">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {baris.map((r, i) => (
            <tr key={i} className="even:bg-muted/60">
              {r.map((x, j) => (
                <td key={j} className="px-2 py-1.5 align-top">
                  {x}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Nama di kursi atau posisi; kosong digambar sebagai "?" bergaris putus. */
function Chip({ isi, className }: { isi: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-full min-w-7 items-center justify-center truncate rounded-full border px-2 text-sm font-medium",
        isi ? "border-foreground/25 bg-card text-foreground shadow-xs" : "border-dashed border-muted-foreground/60 bg-card text-muted-foreground",
        className,
      )}
    >
      {isi || "?"}
    </span>
  )
}

const labelKursi = (kursi: string[]) => kursi.map((k, i) => `kursi ${i + 1} ${k || "kosong"}`).join(", ")

function Meja({ v, className }: { v: Dari<"meja">; className?: string }) {
  const n = v.kursi.length
  if (v.bentuk === "berjajar") {
    return (
      <div role="img" aria-label={`Kursi berjajar dari kiri, ${n} kursi: ${labelKursi(v.kursi)}`} className={cn("w-full max-w-md", className)}>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {v.kursi.map((k, i) => (
            <div key={i} className="flex min-w-0 flex-col items-center gap-1">
              <Chip isi={k} className="px-1.5" />
              <span className="text-[10px] text-muted-foreground tabular-nums">{i + 1}</span>
            </div>
          ))}
        </div>
        <div className="mt-1 h-2 rounded-full bg-muted ring-1 ring-border" />
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>kiri</span>
          <span>kanan</span>
        </div>
      </div>
    )
  }
  return (
    <div role="img" aria-label={`Meja bundar, ${n} kursi searah jarum jam dari atas: ${labelKursi(v.kursi)}`} className={cn("relative aspect-square w-full max-w-64", className)}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full">
        <circle cx="50" cy="50" r="27" className="fill-muted stroke-border" strokeWidth="1" />
        {v.kursi.map((_, i) => {
          const a = (i * 2 * Math.PI) / n
          return (
            <text key={i} x={50 + 20 * Math.sin(a)} y={50 - 20 * Math.cos(a) + 2} textAnchor="middle" className="fill-muted-foreground text-[5px] tabular-nums">
              {i + 1}
            </text>
          )
        })}
      </svg>
      {v.kursi.map((k, i) => {
        const a = (i * 2 * Math.PI) / n
        return (
          <span
            key={i}
            className="absolute flex max-w-[30%] -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${50 + 39 * Math.sin(a)}%`, top: `${50 - 39 * Math.cos(a)}%` }}
          >
            <Chip isi={k} />
          </span>
        )
      })}
    </div>
  )
}

const WARNA_PERINGKAT = ["bg-fair text-background", "bg-hard text-background", "bg-primary text-primary-foreground"]

function Peringkat({ v, className }: { v: Dari<"peringkat">; className?: string }) {
  return (
    <ol aria-label={v.judul || "Peringkat"} className={cn("flex w-full max-w-md flex-col gap-1.5", className)}>
      {v.urutan.map((p, i) => (
        <li key={i} className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1.5">
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums",
              WARNA_PERINGKAT[i] ?? "bg-muted text-muted-foreground",
            )}
          >
            {i + 1}
          </span>
          {p.nama ? (
            <span className="min-w-0 flex-1 truncate font-medium">{p.nama}</span>
          ) : (
            <span className="flex-1">
              <Chip isi="" />
              <span className="sr-only">belum diketahui</span>
            </span>
          )}
          {p.catatan && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{p.catatan}</span>}
        </li>
      ))}
    </ol>
  )
}

function Deret({ v, className }: { v: Dari<"deret">; className?: string }) {
  const n = v.suku.length
  const ada = v.selisih.some(Boolean)
  const label = `Deret: ${v.suku.map((s) => s || "?").join(", ")}${
    ada ? `. Selisih: ${v.selisih.flatMap((x, i) => (x ? [`${v.suku[i] || "?"} ke ${v.suku[i + 1] || "?"} ${x}`] : [])).join(", ")}` : ""
  }`
  return (
    <div role="img" aria-label={label} className={cn("grid w-full max-w-lg", className)} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      {v.suku.map((s, i) => (
        <div key={i} className="relative flex flex-col items-center px-0.5">
          {ada && (
            <div className="relative h-8 w-full">
              {i > 0 && v.selisih[i - 1] && (
                <>
                  <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className="absolute top-0 -left-1/2 h-8 w-full text-fair">
                    <path d="M 14 31 Q 50 2 86 31" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <span className="absolute top-0 left-0 -translate-x-1/2 rounded-full border border-fair/50 bg-fair-soft px-1.5 text-[11px] font-semibold text-foreground tabular-nums">
                    {v.selisih[i - 1]}
                  </span>
                </>
              )}
            </div>
          )}
          <span
            className={cn(
              "flex aspect-square w-full max-w-12 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums sm:text-lg",
              s ? "bg-card shadow-xs" : "border-2 border-dashed border-muted-foreground/60 bg-muted text-muted-foreground",
            )}
          >
            {s || "?"}
          </span>
        </div>
      ))}
    </div>
  )
}

/** Letak lingkaran Venn: jari-jari dari jumlah himpunan di dalam dan di luarnya, lalu jarak antarpusat dilonggarkan sampai setiap hubungan terpenuhi. */
function tataVenn(n: number, hubungan: Hubungan[]) {
  const dalam = (i: number, j: number) => PASANGAN.some(([a, b], k) => k < hubungan.length && a === i && b === j && hubungan[k] === "di dalam")
  const r = Array.from({ length: n }, (_, i) => {
    const isi = Array.from({ length: n }, (_, j) => dalam(j, i)).filter(Boolean).length
    const luar = Array.from({ length: n }, (_, j) => dalam(i, j)).filter(Boolean).length
    return 40 + 22 * isi - 10 * luar
  })
  // Mulai berjajar mendatar supaya himpunan yang terpisah berdampingan, bukan bertumpuk.
  const p = Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 90, (i % 2) * 12])
  const JEDA = 6
  for (let ulang = 0; ulang < 400; ulang++) {
    hubungan.forEach((h, k) => {
      const [i, j] = PASANGAN[k]
      const [lo, hi] =
        h === "di dalam"
          ? [0, r[j] - r[i] - JEDA]
          : h === "terpisah"
            ? [r[i] + r[j] + JEDA, Infinity]
            : [Math.abs(r[i] - r[j]) + JEDA, r[i] + r[j] - 0.6 * Math.min(r[i], r[j])]
      const dx = p[j][0] - p[i][0]
      const dy = p[j][1] - p[i][1]
      const d = Math.hypot(dx, dy) || 0.01
      const geser = d < lo ? lo - d : d > hi ? hi - d : 0
      if (!geser) return
      const [ux, uy] = d === 0.01 ? [1, 0] : [dx / d, dy / d]
      p[i][0] -= (ux * geser) / 2
      p[i][1] -= (uy * geser) / 2
      p[j][0] += (ux * geser) / 2
      p[j][1] += (uy * geser) / 2
    })
  }
  const memuat = (i: number) => Array.from({ length: n }, (_, j) => dalam(j, i)).some(Boolean)
  return p.map(([x, y], i) => ({ x, y, r: r[i], memuat: memuat(i) }))
}

/** Nama himpunan yang panjang dipecah di spasi yang paling dekat ke tengah. */
function duaBaris(t: string) {
  if (t.length <= 10 || !t.includes(" ")) return [t]
  const spasi = [...t.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0]
  return [t.slice(0, spasi), t.slice(spasi + 1)]
}

const WARNA_VENN = ["fill-primary/10 stroke-primary", "fill-good/10 stroke-good", "fill-fair/15 stroke-fair"]

function Venn({ v, className }: { v: Dari<"venn">; className?: string }) {
  const c = tataVenn(v.himpunan.length, v.hubungan)
  const PAD = 6
  const x0 = Math.min(...c.map((o) => o.x - o.r)) - PAD
  const y0 = Math.min(...c.map((o) => o.y - o.r)) - PAD
  const w = Math.max(...c.map((o) => o.x + o.r)) + PAD - x0
  const h = Math.max(...c.map((o) => o.y + o.r)) + PAD - y0
  const label = `Diagram Venn: ${v.hubungan
    .map((hub, k) => {
      const [i, j] = PASANGAN[k]
      return hub === "di dalam" ? `${v.himpunan[i]} di dalam ${v.himpunan[j]}` : `${v.himpunan[i]} ${hub} dengan ${v.himpunan[j]}`
    })
    .join(", ")}`
  return (
    <svg role="img" aria-label={label} viewBox={`${x0} ${y0} ${w} ${h}`} style={{ width: w * 1.4 }} className={cn("block h-auto max-w-full", className)}>
      {c.map((o, i) => (
        <circle key={i} cx={o.x} cy={o.y} r={o.r} strokeWidth="1.5" className={WARNA_VENN[i]} />
      ))}
      {c.map((o, i) => (
        <text key={i} x={o.x} y={o.memuat ? o.y - o.r + 12 : o.y + 3} textAnchor="middle" className="fill-foreground text-[9px] font-semibold">
          {duaBaris(v.himpunan[i]).map((t, k, semua) => (
            <tspan key={k} x={o.x} dy={k === 0 ? (o.memuat ? 0 : -4.5 * (semua.length - 1)) : 10}>
              {t}
            </tspan>
          ))}
        </text>
      ))}
    </svg>
  )
}

function GarisWaktu({ v, className }: { v: Dari<"garis waktu">; className?: string }) {
  return (
    <ol aria-label={v.judul || "Garis waktu"} className={cn("flex w-full flex-col gap-3 sm:flex-row sm:gap-0", className)}>
      {v.peristiwa.map((p, i) => (
        <li key={i} className="relative min-w-0 flex-1 pl-6 sm:px-1 sm:pt-6 sm:pl-1 sm:text-center">
          {i < v.peristiwa.length - 1 && (
            <span
              aria-hidden="true"
              className="absolute top-4 -bottom-3 left-[5px] w-0.5 bg-border sm:top-[5px] sm:bottom-auto sm:left-1/2 sm:h-0.5 sm:w-full"
            />
          )}
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-1 left-0 size-3 rounded-full sm:top-0 sm:left-1/2 sm:-translate-x-1/2",
              p.nama && p.waktu ? "bg-primary" : "border-2 border-muted-foreground bg-card",
            )}
          />
          <span className="block text-xs text-muted-foreground tabular-nums">{p.waktu || "?"}</span>
          {p.nama ? (
            <span className="block text-sm font-medium">{p.nama}</span>
          ) : (
            <>
              <Chip isi="" className="mt-0.5" />
              <span className="sr-only">peristiwa yang dicari</span>
            </>
          )}
        </li>
      ))}
    </ol>
  )
}

const angka = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 })

function Grafik({ v, className }: { v: Dari<"grafik">; className?: string }) {
  const maks = Math.max(...v.batang.map((b) => b.nilai)) || 1
  return (
    <figure className={cn("w-full max-w-lg", className)}>
      {v.satuan && <figcaption className="mb-1 text-right text-xs text-muted-foreground" aria-hidden="true">dalam {v.satuan}</figcaption>}
      <div aria-hidden="true" className="flex h-44 items-stretch gap-1.5 border-b border-border">
        {v.batang.map((b, i) => (
          <div key={i} className="relative min-w-0 flex-1">
            <div className="absolute inset-x-0 bottom-0 rounded-t-md bg-primary/80" style={{ height: `${(b.nilai / maks) * 82}%` }} />
            <span
              className="absolute inset-x-0 text-center text-xs font-semibold tabular-nums"
              style={{ bottom: `calc(${(b.nilai / maks) * 82}% + 2px)` }}
            >
              {angka(b.nilai)}
            </span>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex gap-1.5">
        {v.batang.map((b, i) => (
          <span key={i} className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground">
            {b.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{v.judul || "Grafik"}</caption>
        <thead>
          <tr>
            <th scope="col">Kelompok</th>
            <th scope="col">Nilai{v.satuan && ` (${v.satuan})`}</th>
          </tr>
        </thead>
        <tbody>
          {v.batang.map((b, i) => (
            <tr key={i}>
              <th scope="row">{b.label}</th>
              <td>{angka(b.nilai)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Satu gambar data soal atau petunjuk, menurut jenisnya. */
export function GambarVisual({ visual: v, className }: { visual: Visual; className?: string }) {
  switch (v.jenis) {
    case "tabel":
      return <Tabel kolom={v.kolom} baris={v.baris} className={className} />
    case "meja":
      return <Meja v={v} className={className} />
    case "peringkat":
      return <Peringkat v={v} className={className} />
    case "deret":
      return <Deret v={v} className={className} />
    case "venn":
      return <Venn v={v} className={className} />
    case "garis waktu":
      return <GarisWaktu v={v} className={className} />
    case "grafik":
      return <Grafik v={v} className={className} />
  }
}
