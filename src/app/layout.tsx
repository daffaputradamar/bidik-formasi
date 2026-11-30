import type { Metadata } from "next"
import { Bricolage_Grotesque, Onest } from "next/font/google"
import { ClerkProvider } from "@clerk/nextjs"
import { idID } from "@clerk/localizations"
import { shadcn } from "@clerk/ui/themes"
import "./globals.css"
import { cn } from "@/lib/utils"
import { ThemeProvider } from "@/components/theme-provider"

// Judul: Bricolage Grotesque (berkarakter, sedikit "condensed"); isi: Onest (jelas di ukuran kecil).
const judul = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-judul" })
const isi = Onest({ subsets: ["latin"], variable: "--font-isi" })

export const metadata: Metadata = {
  title: "Bidik Formasi — CASN 2026",
  description:
    "Cari formasi CASN 2026 yang paling pas: lihat jumlah kursi, perkiraan saingan, dan lokasi penempatan, lalu minta pendapat AI.",
}

// Tema shadcn membuat komponen Clerk mengikuti warna & radius aplikasi (lihat globals.css).
// The app still runs on Clerk development keys; this only hides the "Development mode" notice.
const tampilanClerk = { theme: shadcn, options: { unsafe_disableDevelopmentModeWarnings: true } }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning className={cn(judul.variable, isi.variable)}>
      <body className="min-h-screen antialiased">
        {/* Halaman masuk/daftar milik sendiri, supaya tautan Clerk tetap di dalam aplikasi. */}
        <ClerkProvider
          localization={idID}
          appearance={tampilanClerk}
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/"
          signUpFallbackRedirectUrl="/"
          afterSignOutUrl="/"
        >
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
            {children}
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
