# Bidik Formasi — CASN 2026

Menjelajah seluruh formasi dari [sscasn.bkn.go.id/daftar-formasi](https://sscasn.bkn.go.id/daftar-formasi/),
menilai peluangnya (jumlah kursi · saingan · penempatan), menyimpan pilihan, dan meminta
Claude menyusun 10–20 rekomendasi terbaik.

Next.js 16 · Clerk · Drizzle + Postgres (Neon) · Claude API · di-deploy ke Vercel, data diperbarui oleh GitHub Actions.

## Menjalankan di komputer sendiri

```bash
cp .env.example .env     # isi nilainya, lihat tabel di bawah
pnpm install
pnpm db:up               # Postgres lokal lewat Docker (lewati bila DATABASE_URL sudah menunjuk ke Neon)
pnpm db:migrate          # buat tabel
pnpm scrape              # ambil ±9.000 formasi ke database (aman diulang)
pnpm dev                 # http://localhost:3005
```

Kolom isian (pencarian jurusan, dropdown, kotak centang, penggeser) memakai [ui-sdk](https://ui-sdk.dev) lewat
`src/components/kolom.tsx`. `pnpm test` menjalankan uji Vitest-nya, dan `http://localhost:3005/kit` menampilkan
semuanya dengan data contoh tanpa perlu login (hanya di mode dev).

| Variabel | Untuk apa |
|---|---|
| `DATABASE_URL` | Postgres. Lokal: dari `compose.yaml`. Produksi: connection string **pooled** Neon |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Login (dashboard.clerk.com → API keys) |
| `ANTHROPIC_API_KEY` | Fitur AI |
| `AI_DAILY_QUOTA` | Batas permintaan AI per pengguna per hari (default 50) |
| `ANTHROPIC_MODEL` | Opsional, default `claude-opus-5-5` |

## Aturan dari pengumuman instansi

Akreditasi dan IPK minimal tidak ada di portal SSCASN; tiap instansi menuliskannya di PDF pengumumannya.
Aturan itu disimpan di `src/data/aturan-instansi.json` (satu entri per instansi + seleksi, dengan kutipan asli
dan tautan sumber). Untuk memperbaruinya, siapkan satu folder per instansi berisi `peng.pdf`, `peng.txt` dan
`aturan.json` (bentuk `AturanInstansi` di `src/lib/aturan.ts`), lalu:

```bash
pnpm aturan:transkrip <folder>/peng.pdf   # hanya untuk PDF hasil pindaian: salin teksnya lewat Claude (berbayar)
pnpm aturan <folder-induk>                # periksa lalu tulis src/data/aturan-instansi.json
```

`pnpm aturan` menolak menulis bila ada kutipan yang tidak ditemukan di teks PDF, instansi atau seleksi yang tidak
ada di database, atau aturan khusus jabatan yang tidak cocok dengan jabatan mana pun.

## Produksi

1. **Neon** — buat project, salin connection string pooled ke `DATABASE_URL`, lalu `pnpm db:migrate && pnpm scrape` sekali dari lokal.
2. **GitHub** — tambahkan secret `DATABASE_URL` di repo. Workflow `.github/workflows/scrape.yml` menjalankan migrasi
   dan scraper dua kali sehari, dan bisa dijalankan manual dari tab Actions.
3. **Vercel** — import repo, isi semua variabel di tabel atas (kecuali `POSTGRES_*`), deploy. Region `sin1`.
4. **Clerk** — di dashboard, tambahkan domain Vercel. Untuk membatasi siapa yang boleh mendaftar, aktifkan
   *Restrictions → Allowlist*.

## Isi

| Bagian | Lokasi |
|---|---|
| Scraper (API publik portal → Postgres, upsert) | `scripts/scrape.ts` |
| Skema Drizzle: `formasi`, `persyaratan`, `sinkronisasi`, `shortlist`, `profil`, `ai_pemakaian` | `src/db/schema.ts` |
| Sesi Clerk, pemeriksaan login, kuota AI | `src/proxy.ts`, `src/lib/auth.ts` |
| Rumus peluang | `src/lib/skor.ts` |
| Aturan akreditasi dan IPK per instansi, pencocokan ke formasi | `src/lib/aturan.ts`, `src/data/aturan-instansi.json` |
| Deteksi provinsi dari nama unit kerja | `src/lib/wilayah.ts` |
| Kiriman daftar formasi yang dipadatkan | `src/lib/payload.ts` |
| Claude: tanya-jawab (streaming) dan rekomendasi terstruktur | `src/app/api/ai/` |
| Latihan SKD: kisi-kisi dan ambang batas 2026, angka pelamar BKN, penilaian, ulangan dan riwayat percobaan | `src/lib/latihan.ts`, `src/app/api/latihan/`, `src/components/latihan-skd.tsx` |
| Layar utama, halaman sambutan | `src/components/sscasn-app.tsx`, `src/components/sambutan.tsx` |

Shortlist, catatan, dan data diri tersimpan per akun di database. Daftar formasi bersifat publik dan disimpan CDN 10 menit.

## Catatan data

- "Saingan" adalah perkiraan. BKN tidak merilis pelamar per formasi, jadi nilainya menggabungkan banyaknya jurusan yang boleh melamar dengan pelamar yang sudah submit per kursi di instansinya. Angka pendaftar per instansi berasal dari tabel BKN "Jumlah Pelamar dan Submit Per Instansi" dan disimpan di tabel `pelamar_snapshot`; aplikasi memakai cuplikan terbaru. Workflow `.github/workflows/pelamar.yml` menjalankan `pnpm pelamar` tiga kali sehari: Claude mencari tabel BKN terbaru di internet, dan cuplikan hanya disimpan bila semua instansi ada dengan nama persis dan jumlah barisnya sama dengan total BKN. `pnpm pelamar --dry-run` mencoba tanpa menyimpan. Seleksi selain CASN Nasional belum punya angka, jadi tetap dinilai dari jurusan saja.
- Lokasi di SSCASN berupa teks nama unit kerja. Provinsi ditebak dari nama daerah di teks itu; unit
  pusat tanpa nama daerah tampil sebagai "Kantor pusat / belum jelas".
