# Profile panel

The profile panel asks five questions (major, age, campus akreditasi, preferred provinces, what matters most) that drive which formasi match and how they are rated. It opens by itself on a first visit, saves to the user's account, and its summary appears in the sentence under the "Cari formasi" heading and in the sidebar card.

## Sub-features

- `profil-first-visit` opens the panel automatically when the account has no saved profile.
- `profil-major` picks a major from a searchable list of about 1,700 SSCASN majors.
- `profil-age` accepts digits only; empty means "not given".
- `profil-akreditasi` sets campus and prodi akreditasi and cum laude; see [akreditasi](./akreditasi.md).
- `profil-provinces` toggles provinces on and off.
- `profil-priority` chooses one of four priorities, which sets the rating weights.
- `profil-weights` sets the three weights by hand under "Atur sendiri lebih rinci".
- `profil-persist` keeps every answer after a reload and in another browser.

## How to get to it (user POV)

- Sign in to an account with no saved profile: the panel opens by itself.
- Press `Ubah data diri` in the sidebar's "Data diriku" card (desktop) or the pencil button in the top bar (phones).
- Press `Periksa data diri` in the empty state when a search finds nothing.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md); the harness has reset the test user's profile.

- **First visit.** Run `pnpm verify drive profil-first-visit`. After sign-in, `dialog "Ceritakan tentang kamu"` appears without any click.
- **Age.** The journey fills `textbox "Usia"` with `29`.
- **Province.** It presses `button "Bali"` inside `group "Provinsi penempatan"`; `Jawa Timur` stays pressed from the defaults.
- **Priority.** It chooses `radio /Dekat rumah/` inside `radiogroup "Yang paling penting"`.
- **Close.** It presses `button "Tampilkan formasi untukku"`. The sentence under the heading reads `… usia 29 tahun, penempatan Jawa Timur, Bali. Mengutamakan dekat rumah.`
- **Stored.** After 1.5 s the `profil` row for the test user has `usia: 29`, `provinsi` containing `Bali`, `sudahDiisi: true` and `bobot.penempatan: 60`; saved as `04-db-profil.json`.
- **Reload.** After a reload the sentence still says `usia 29 tahun` and the panel does not open again.
- **Not yet scripted.** `profil-major` (combobox `Jurusan`), `profil-weights` (sliders `Jumlah kursi`, `Sedikitnya saingan`, `Daerah penempatan`) and the `Ubah data diri` and `Periksa data diri` entry points. Report them as not verified until a journey covers them.

## Gotchas

- The panel opens a moment after sign-in, once the profile request settles, and makes the page inert until it closes.
- Saves are debounced by about 0.7 s; closing the panel does not flush them sooner.
- Until the saved profile loads, the heading sentence reads `Memuat data dirimu…`, not the defaults.
- A typed age keeps only its first two digits; letters are dropped.
