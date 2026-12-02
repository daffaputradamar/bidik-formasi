# Search and filters

The "Cari formasi" section lists every formasi that fits the user's profile, rated by opportunity. A search box, searchable dropdowns and extra filters narrow the list; the sentence `Ada N formasi yang cocok` always states the current count.

## Sub-features

- `cari-text` filters by words in the job title, instansi or unit, in any order.
- `cari-lokasi` filters by province, "Daerah pilihanku saja" or "Kantor pusat / belum jelas", with a search field inside the dropdown.
- `cari-instansi` filters by instansi, also from the instansi chips under the count.
- `cari-sort` orders by opportunity, seats, fewest majors or pay.
- `cari-jalur` and `cari-jenis` are chip rows (`group "Jalur"`, `group "Jenis formasi"`) above the search box; pressing the active chip returns to `Semua jalur` / `Semua jenis`.
- `cari-more` covers the checkboxes under "Filter lainnya".
- `cari-empty` shows an empty state with a route back to the profile.
- `cari-more-results` loads 40 more cards at a time.

## How to get to it (user POV)

- Sign in; "Cari formasi" is the default section (`?bagian=jelajah` or no query).
- Press `link "Cari formasi"` in `navigation "Navigasi utama"` (sidebar on desktop, bottom bar on phones) from another section; the active link has `aria-current="page"`.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md); the default profile is S-1 Teknik Informatika, Jawa Timur.

- **Baseline count.** Run `pnpm verify drive cari-formasi`. After the first-visit panel closes, the count sentence appears; with the 30 Nov 2026 data it read 877.
- **Jalur chip.** It presses `button "CPNS"` in `group "Jalur"`; the count drops (877 to 872 with the 1 Dec 2026 data), then `Semua jalur` restores it.
- **Text search.** The journey fills `searchbox "Cari formasi"` with `pranata komputer`. The count drops and the first card's heading contains `Pranata Komputer`.
- **Searchable select.** It opens `combobox "Lokasi"`, types `jawa timur` into `combobox "Cari lokasi"` and picks `option "Jawa Timur"`. The count drops again and the trigger shows `Jawa Timur`.
- **More filters.** It opens `button "Filter lainnya"` and unticks `checkbox "Hanya yang menerima jurusanku"`. The count rises.
- **Empty.** It searches `zzzz tidak ada`; `Belum ada formasi yang cocok` appears.
- **Not yet scripted.** `cari-instansi`, `cari-sort`, the age checkbox and `cari-more-results`.

## Gotchas

- Counts depend on the seeded data; assert that they change in the right direction, not exact numbers.
- The jurusan checkbox is on by default, so most journeys see only formasi that accept S-1 Teknik Informatika.
- Province names are guessed from unit names; "Kantor pusat / belum jelas" is a real option, not missing data.
- The dropdown search field filters as you type; pick the option by its exact name, since "Jawa Timur" also matches as part of longer names elsewhere.
