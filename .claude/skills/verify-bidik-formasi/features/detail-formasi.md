# Formasi detail

Each formasi shows as a card with its opportunity label, title, instansi, placement, seats, competition, age range and education level, akreditasi rule, pay, and chips for special requirements such as TOEFL. Opening a card shows a side panel with why it was rated that way, placement, the akreditasi rule against the user's own, the job description, the majors that may apply and the documents to prepare.

## Sub-features

- `detail-card` shows the facts above on every card, with the age in red when the user's age is outside it.
- `detail-saingan` rates competition from the majors that may apply and, for CASN Nasional formasi, the instansi's submitted applicants per seat from the newest BKN snapshot in the `pelamar_snapshot` table (`src/lib/pelamar.ts`). Cards show a separate line like `695 orang sudah submit di instansi ini · 0,1 per kursi`. The panel has a `Pelamar di instansi ini` fact with the submitted count, all registrants and seats, and its note names the BKN source. Pilihanku shows `Submit di instansi`, and AI recommendations show `N sudah submit di instansi`.
- `detail-chips` shows special-requirement chips, such as `TOEFL min. 450`.
- `detail-open` opens the side panel from a card.
- `detail-content` shows the rating reasons, placement, pay, job description, majors and documents.
- `detail-actions` offers `Minta pendapat AI` and `Simpan` at the bottom of the panel.
- `detail-close` closes with the close button or Escape.

## How to get to it (user POV)

- Press anywhere on a card's main area, or its `Lihat selengkapnya` line, in "Cari formasi".
- Press `Lihat selengkapnya` on a card in "Pilihanku" or "Rekomendasi AI".

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md).

- **Open.** Run `pnpm verify drive detail-formasi`. The journey presses the first `button /Lihat selengkapnya/` in "Cari formasi"; a `dialog` named after that card's heading opens.
- **Content.** The panel shows `Kenapa dinilai begitu?` and, once details load, a heading `Dokumen yang perlu disiapkan (N)`.
- **Close.** It presses `button "Tutup"` in the panel; the dialog disappears.
- **Not yet scripted.** `detail-chips` (list `Syarat khusus` on a card), Escape to close, and the entry points from Pilihanku and Rekomendasi AI.

## Gotchas

- The panel's job description, majors and documents load after it opens; wait for the documents heading.
- The card's main area is one button whose accessible name is the whole card text; find it with `/Lihat selengkapnya/`.
- Chips come from pattern-matching the requirement text; a requirement worded unusually has no chip, but is still in the documents list.
