# Pilihanku

Pilihanku is the user's saved list. A heart on any card saves a formasi; the Pilihanku section lists them by opportunity, each with a note the user can write, and removing one deletes it. The list and notes are stored on the account.

## Sub-features

- `pilihanku-save` saves and unsaves with the heart on a card, in the detail panel or on an AI recommendation.
- `pilihanku-count` shows the number of saved formasi on its link in the main navigation.
- `pilihanku-note` keeps a free-text note per formasi.
- `pilihanku-remove` deletes a formasi with `Hapus`.
- `pilihanku-empty` shows an empty state with a route back to the search.
- `pilihanku-ai` asks Claude to compare the saved formasi (paid).

## How to get to it (user POV)

- Press `link /Pilihanku/` in `navigation "Navigasi utama"` (sidebar on desktop, bottom bar on phones), or open `?bagian=pilihanku`.
- Press the heart (`button "Simpan <jabatan> di <unit>"`) on a card to add to it.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md); the test user's saved list is empty.

- **Save.** Run `pnpm verify drive pilihanku`. The journey presses the first `button /^Simpan /`; its `aria-pressed` becomes `true` and the nav link reads `Pilihanku 1`.
- **Note.** It opens Pilihanku (the URL gains `?bagian=pilihanku`) and fills `textbox "Catatanku untuk <jabatan> di <unit>"` with `catatan dari verifikasi`. After 1.5 s the test user has one `shortlist` row with that note; saved as `02-db-shortlist.json`.
- **Reload.** A reload stays on Pilihanku through the URL, and the same note box still holds the note.
- **Remove.** It presses `button "Hapus"`; `Belum ada pilihan tersimpan` appears and the test user has no `shortlist` rows.
- **Back.** The browser back button returns to heading `Cari formasi`.
- **Not yet scripted.** Saving from the detail panel or an AI recommendation, and `pilihanku-ai`.

## Gotchas

- Each heart and note box is named after its formasi, so two cards never share a name; build the name from the heart's `aria-label`.
- Notes save about 0.7 s after the last keystroke.
- The nav link's name includes the count (`Pilihanku 1`); match it with a pattern.
