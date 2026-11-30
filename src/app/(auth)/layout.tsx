import Link from "next/link"
import { Merek } from "@/components/merek"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-secondary/50 p-5">
      <Link href="/" aria-label="Kembali ke halaman depan">
        <Merek />
      </Link>
      {children}
    </div>
  )
}
