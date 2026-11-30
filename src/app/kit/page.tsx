import { notFound } from "next/navigation"
import { Galeri } from "./galeri"

export const metadata = { title: "Galeri komponen — Bidik Formasi" }

/** Galeri komponen untuk pengembangan: hanya ada di `pnpm dev`, tidak ikut ke produksi. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound()
  return <Galeri />
}
