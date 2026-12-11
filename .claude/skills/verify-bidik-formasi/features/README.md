# Bidik Formasi verification map

This directory is the maintained source for verifying what a user of Bidik Formasi can do. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- The verification instance is running at `http://localhost:3105`, started by `pnpm verify launch`.
- `pnpm verify doctor` prints only `PASS` lines.
- The local database holds a copy of the production formasi data (`pnpm verify seed` refreshes it).
- The Clerk test user `verify-bidik-formasi` exists; the harness signs in as it.
- The harness deletes the test user's saved list, profile and AI usage before each journey, so each starts as a first visit.
- Never drive `http://localhost:3005` or the deployed site.

## Driving conventions

- Find elements by role and accessible name, the way the journeys do, never by CSS class or position.
- After sign-in, wait for `dialog "Ceritakan tentang kamu"`, close it with `button "Tampilkan formasi untukku"`, and wait until no element is `inert`.
- Read the result count from the sentence `Ada N formasi yang cocok`; wait for it to change after each filter instead of sleeping.
- Wait about 1.5 s after typing into a note or the profile before reading the database.

## Proof and skip reporting

- Each step that changes the screen gets a screenshot and an accessibility snapshot.
- Each saved change gets a database read (`ev.db`) and a reload that shows it again.
- Record which entry point a proof used. A feature reachable from two places is not proven by one.
- A journey that cannot run reports `skipped` with its reason, never `passed`.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the behavior, then exactly these four H2 sections in order: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.mjs`, `Gotchas`.

## Features

- [Navigation and phone layout](./navigasi.md): sidebar, floating phone bar with the raised main action, tryout numbers in a bottom sheet; journey `seluler` (free, 390×844).
- [Profile panel](./profil.md): first-visit panel, major, age, provinces, priority, detailed weights; journey `profil-first-visit`.
- [Search and filters](./cari-formasi.md): search box, searchable Lokasi/Instansi/Jalur/Jenis selects, sort, more filters, empty state; journey `cari-formasi`.
- [Formasi detail](./detail-formasi.md): card contents and the detail panel; journey `detail-formasi`.
- [Pilihanku](./pilihanku.md): save with the heart, notes, remove; journey `pilihanku`.
- [Akreditasi and IPK](./akreditasi.md): akreditasi and IPK in the profile, per-instansi announcement rules on cards, filter, detail section; journey `akreditasi`.
- [Tanya AI chat](./tanya-ai.md): chat that searches every formasi with tools and shows cards and follow-ups; journey `tanya-ai`, paid, opt-in.
- [AI recommendations](./rekomendasi-ai.md): ranked 10/15/20 picks from Claude; journey `rekomendasi-ai`, paid, opt-in.
- [Latihan SKD](./latihan-skd.md): full 110-question SKD tryouts stored per user with history, scored against the 2026 passing grades, with applicant numbers; journeys `latihan-bebas` (free with `launch --ai-palsu`: picks aspects and counts in the free practice panel and checks the stored plan), `latihan-latar` (free with `launch --ai-palsu`: creates a tryout, closes the app, and checks the server composes every section on its own, then retries the one that failed), `latihan-konfirmasi` (free: seeds a 3-question tryout and drives the delete and end-tryout dialogs and a retry with its attempt history) and `latihan-skd`, paid (21 Claude requests), opt-in.
