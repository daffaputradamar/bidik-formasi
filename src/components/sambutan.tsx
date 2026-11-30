import Link from "next/link"
import {
  ArrowRightIcon,
  HeartIcon,
  MagicWandIcon,
  MapPinAreaIcon,
  ScalesIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/dist/ssr"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Merek } from "./merek"

const FITUR = [
  {
    Ikon: UsersThreeIcon,
    judul: "Berapa kursinya?",
    isi: "Lihat jumlah orang yang dibutuhkan tiap formasi, dari seluruh instansi, dalam satu tempat.",
  },
  {
    Ikon: ScalesIcon,
    judul: "Seberapa ramai saingannya?",
    isi: "Perkiraan persaingan dari banyaknya jurusan yang boleh melamar formasi itu.",
  },
  {
    Ikon: MapPinAreaIcon,
    judul: "Ditempatkan di mana?",
    isi: "Saring menurut provinsi atau kota pilihanmu, supaya tidak perlu jauh dari rumah.",
  },
  {
    Ikon: MagicWandIcon,
    judul: "Bingung memilih?",
    isi: "Minta AI menyusun 10–20 formasi terbaik untukmu, lengkap dengan alasan dan hal yang perlu diwaspadai.",
  },
]

/** Halaman depan untuk pengunjung yang belum masuk. */
export function Sambutan() {
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col gap-10 p-5 sm:p-8">
      <header className="flex items-center justify-between gap-3">
        <Merek />
        <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
          Masuk
        </Link>
      </header>

      <section className="rounded-[2rem] bg-secondary p-7 text-secondary-foreground sm:p-12">
        <p className="flex w-fit items-center gap-2 rounded-full bg-card px-3 py-1 text-sm font-semibold text-foreground">
          <HeartIcon weight="fill" className="size-4 text-rose-500" /> Teman memilih formasi CPNS & PPPK
        </p>
        <h1 className="mt-5 max-w-3xl font-heading text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
          Ribuan formasi, satu yang paling pas untukmu.
        </h1>
        <p className="mt-4 max-w-2xl text-lg">
          Kamu hanya boleh melamar satu formasi. Bidik Formasi membantu menimbang jumlah kursi, saingan, dan lokasi
          penempatan, lalu menyarankan pilihan terbaik sesuai jurusanmu.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/sign-up" className={cn(buttonVariants({ size: "lg" }), "h-13 px-6 text-base")}>
            Mulai gratis <ArrowRightIcon weight="bold" />
          </Link>
          <Link href="/sign-in" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-13 px-6 text-base")}>
            Saya sudah punya akun
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {FITUR.map(({ Ikon, judul, isi }) => (
          <article key={judul} className="flex gap-4 rounded-3xl border bg-card p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Ikon weight="duotone" className="size-7" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold">{judul}</h2>
              <p className="mt-1 text-muted-foreground">{isi}</p>
            </div>
          </article>
        ))}
      </section>

      <footer className="mt-auto text-xs leading-relaxed text-muted-foreground">
        Data formasi diambil dari portal resmi{" "}
        <a className="underline" href="https://sscasn.bkn.go.id/daftar-formasi/" target="_blank" rel="noreferrer">
          sscasn.bkn.go.id
        </a>
        . Aplikasi ini bukan layanan resmi BKN dan tidak menjamin kelulusan.
      </footer>
    </div>
  )
}
