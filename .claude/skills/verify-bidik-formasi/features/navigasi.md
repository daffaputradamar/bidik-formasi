# Navigation and phone layout

The app shell (`src/components/app-shell.tsx`) holds the four sections in `?bagian=`. On desktop they sit in a sidebar, and the main action (`Tanya AI`, or `Minta AI bantu memilih` on a non-empty Pilihanku) is a button in the page header. Below the `lg` breakpoint the sections move to a floating pill bar 12px off the screen edges. The main action becomes a raised round button in the middle of that bar. In a tryout on a phone, the question numbers open in a bottom sheet instead of sitting under the question.

## Sub-features

- `nav-sidebar` lists the sections with full labels and the Pilihanku count on desktop.
- `nav-bawah` is the floating bar on phones: short labels (`Cari`, `Rekomendasi`, `Latihan`, `Pilihanku`), each link still named by its full label, and the raised center button named after the main action.
- `nav-tryout-lembar` replaces the inline `navigation "Nomor soal"` on phones with a `Soal N / M` button between the previous and next arrows. It opens `dialog "Nomor soal"` from the bottom, and picking a number closes it. The arrows row floats above the bar, and the timer bar sticks below the phone header.

## How to get to it (user POV)

- Open the app at a width under 1024px, or on a phone.

## Driving it with verify.mjs

- **Run.** Run `pnpm verify drive seluler`. It is free and runs at 390×844 with touch.
- **Bar.** It expects four links in `navigation "Navigasi utama"`, `button "Tanya AI"` above the bar's top edge, and the bar at least 8px from the left, right and bottom edges. It opens Tanya AI from the center button and closes it with Escape.
- **Tryout.** It stores a 3-question tryout, starts it, and expects no visible inline number grid. It then checks that `Soal 1 / 3` sits above the center button and that the timer stays below the header after a scroll. It opens the sheet, picks `Soal 3`, and expects the sheet to close and `article "Soal 3"` to show.
- **Desktop.** Every other journey runs at 1280×900 and goes through the sidebar and the header button.

## Gotchas

- In dev, Next.js's round "N" badge sits over the bar's first item. It is not in production builds.
- A journey can set `viewport` in `journeys.mjs` to run at another size; `verify.mjs` turns touch on for those.
