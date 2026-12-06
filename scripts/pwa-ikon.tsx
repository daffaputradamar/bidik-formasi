// Draws the home-screen icons in public/ from the mark in src/app/icon.svg. Run: pnpm tsx scripts/pwa-ikon.tsx
import { writeFile } from "node:fs/promises"
import path from "node:path"
import { ImageResponse } from "next/og"

const HIJAU = "#0b7a70"

const ikon = [
  { file: "icon-192.png", size: 192, mark: 1, radius: 0.25 },
  { file: "icon-512.png", size: 512, mark: 1, radius: 0.25 },
  // Maskable: full-bleed background, mark kept well inside the 80% safe circle.
  { file: "icon-maskable-512.png", size: 512, mark: 0.8, radius: 0 },
]

function gambar(size: number, mark: number, radius: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: HIJAU,
          borderRadius: size * radius,
        }}
      >
        <svg width={size * mark} height={size * mark} viewBox="0 0 64 64">
          <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round">
            <circle cx="32" cy="32" r="15" />
            <path d="M32 9v9M32 46v9M9 32h9M46 32h9" />
          </g>
          <circle cx="32" cy="32" r="5" fill="#fff" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  )
}

async function main() {
  for (const { file, size, mark, radius } of ikon) {
    const png = await gambar(size, mark, radius).arrayBuffer()
    await writeFile(path.join(__dirname, "../public", file), Buffer.from(png))
    console.log(`public/${file}`)
  }
}

main()
