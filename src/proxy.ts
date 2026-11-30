import { clerkMiddleware } from "@clerk/nextjs/server"

// Hanya memasang sesi Clerk. Halaman dan tiap route handler memeriksa sendiri
// siapa yang masuk (lihat src/lib/auth.ts); pengunjung tanpa akun melihat halaman sambutan.
export default clerkMiddleware()

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
