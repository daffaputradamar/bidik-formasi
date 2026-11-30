import type { Metadata } from "next"
import { Bricolage_Grotesque, Onest } from "next/font/google"
import { ClerkProvider } from "@clerk/nextjs"
import { idID } from "@clerk/localizations"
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

const tampilanClerk = {
  variables: {
    colorPrimary: "#0f7b72",
    borderRadius: "0.9rem",
    fontFamily: "var(--font-isi), system-ui, sans-serif",
  },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Halaman masuk/daftar milik sendiri, supaya tautan Clerk tetap di dalam aplikasi.
    <ClerkProvider
      localization={idID}
      appearance={tampilanClerk}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      <html lang="id" suppressHydrationWarning className={cn(judul.variable, isi.variable)}>
        <body className="min-h-screen antialiased">
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
            {children}
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}
