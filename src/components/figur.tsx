"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"
import type { Elemen, Figur, Panel } from "@/lib/figur"

/** Satu kotak 90x90; kisi 3x3 dengan pusat sel di 15, 45, 75. */
const SISI = 90
const PUSAT = [15, 45, 75]
const JARI: Record<Elemen["ukuran"], number> = { kecil: 10, sedang: 13, besar: 34 }

const titik = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")

function poligon(n: number, r: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return [r * Math.cos(a), r * Math.sin(a)]
  })
}

/** Bentuk di titik (0, 0) menghadap ke atas; putaran dan letaknya diatur pembungkusnya. */
function Bentuk({ e, isi }: { e: Elemen; isi: { fill: string; stroke: string } }) {
  const r = JARI[e.ukuran]
  const garis = { stroke: "currentColor", strokeWidth: e.ukuran === "besar" ? 3 : 2.5, strokeLinecap: "round" as const }
  switch (e.bentuk) {
    case "lingkaran":
      return <circle r={r} {...isi} />
    case "setengah lingkaran":
      return <path d={`M ${-r} ${r * 0.4} A ${r} ${r} 0 0 1 ${r} ${r * 0.4} Z`} {...isi} />
    case "persegi":
      return <rect x={-r * 0.8} y={-r * 0.8} width={r * 1.6} height={r * 1.6} {...isi} />
    case "segitiga":
      return <polygon points={titik([[0, -r], [r * 0.87, r * 0.6], [-r * 0.87, r * 0.6]])} {...isi} />
    case "belah ketupat":
      return <polygon points={titik([[0, -r], [r * 0.7, 0], [0, r], [-r * 0.7, 0]])} {...isi} />
    case "segilima":
      return <polygon points={titik(poligon(5, r))} {...isi} />
    case "segienam":
      return <polygon points={titik(poligon(6, r))} {...isi} />
    case "bintang":
      return (
        <polygon
          points={titik(Array.from({ length: 10 }, (_, i) => {
            const a = -Math.PI / 2 + (i * Math.PI) / 5
            const j = i % 2 ? r * 0.45 : r
            return [j * Math.cos(a), j * Math.sin(a)]
          }))}
          {...isi}
        />
      )
    case "panah":
      return (
        <polygon
          points={titik([[0, -r], [r * 0.65, -r * 0.05], [r * 0.24, -r * 0.05], [r * 0.24, r], [-r * 0.24, r], [-r * 0.24, -r * 0.05], [-r * 0.65, -r * 0.05]])}
          {...isi}
        />
      )
    case "silang":
      return (
        <g {...garis}>
          <line x1={-r * 0.75} y1={-r * 0.75} x2={r * 0.75} y2={r * 0.75} />
          <line x1={r * 0.75} y1={-r * 0.75} x2={-r * 0.75} y2={r * 0.75} />
        </g>
      )
    case "garis":
      return <line x1={0} y1={-r} x2={0} y2={r} {...garis} />
  }
}

/** Satu kotak gambar. Tanpa `panel` (null) kotaknya kotak "?" yang dicari. */
export function KotakFigur({ panel, ukuran = 72, className }: { panel: Panel | null; ukuran?: number; className?: string }) {
  const id = useId()
  const ISI = {
    penuh: { fill: "currentColor", stroke: "currentColor", strokeWidth: 1.5 },
    kosong: { fill: "var(--card)", stroke: "currentColor", strokeWidth: 2 },
    arsir: { fill: `url(#${id})`, stroke: "currentColor", strokeWidth: 2 },
  }
  return (
    <svg
      viewBox={`0 0 ${SISI} ${SISI}`}
      width={ukuran}
      height={ukuran}
      aria-hidden="true"
      className={cn("shrink-0 text-foreground", className)}
    >
      <defs>
        {/* Rapat supaya bentuk kecil pun memuat beberapa garis arsir dan tidak terlihat kosong. */}
        <pattern id={id} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="3.2" height="3.2" fill="var(--card)" />
          <line x1="0" y1="0" x2="0" y2="3.2" stroke="currentColor" strokeWidth="1.4" />
        </pattern>
      </defs>
      <rect
        x="1"
        y="1"
        width={SISI - 2}
        height={SISI - 2}
        rx="6"
        fill="var(--card)"
        stroke="var(--border)"
        strokeWidth="2"
        strokeDasharray={panel ? undefined : "6 4"}
      />
      {panel ? (
        panel.map((e, i) => (
          <g
            key={i}
            transform={`translate(${PUSAT[(e.posisi - 1) % 3]} ${PUSAT[Math.floor((e.posisi - 1) / 3)]}) rotate(${e.putar})`}
          >
            <Bentuk e={e} isi={ISI[e.isi]} />
          </g>
        ))
      ) : (
        <text x="45" y="58" textAnchor="middle" className="fill-muted-foreground font-heading text-[36px] font-bold">
          ?
        </text>
      )}
    </svg>
  )
}

/** Kotak-kotak soal figural, `kolom` per baris. */
export function FigurSoal({ figur, deskripsi }: { figur: Figur; deskripsi: string }) {
  return (
    <div
      role="img"
      aria-label={deskripsi}
      className="mt-3 grid w-fit gap-2 rounded-xl bg-muted p-3"
      style={{ gridTemplateColumns: `repeat(${figur.kolom}, minmax(0, 1fr))` }}
    >
      {figur.soal.map((panel, i) => (
        <KotakFigur key={i} panel={panel} ukuran={figur.kolom > 4 ? 56 : 72} className="size-auto max-w-full" />
      ))}
    </div>
  )
}
