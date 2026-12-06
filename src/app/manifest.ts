import type { MetadataRoute } from "next"

// Icons come from scripts/pwa-ikon.tsx. Colours match --background and --card in globals.css (light theme).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bidik Formasi",
    short_name: "Bidik Formasi",
    description: "Cari formasi CASN 2026 yang paling pas, bandingkan saingan, dan latihan SKD.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fbfaf6",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
