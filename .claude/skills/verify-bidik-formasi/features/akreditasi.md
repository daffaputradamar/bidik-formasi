# Campus akreditasi

The user records their campus and prodi akreditasi at graduation, and whether they graduated cum laude. Every card states the formasi's akreditasi rule as the portal gives it: `A / Unggul + cum laude` (Lulusan Terbaik formasi), `Wajib bukti akreditasi` (most CPNS; the minimum grade is only in each instansi's announcement), or `Tidak diminta` (PPPK Guru). Only the A/Unggul rule can be judged; a formasi that fails it is flagged and hidden by default.

## Sub-features

- `ak-profile` sets `Perguruan tinggi` and `Program studi` (A / Unggul, B / Baik Sekali, C / Baik, or Belum tahu) and the cum laude checkbox, in step 3 of the profile panel.
- `ak-hero` adds `akreditasi kampus A, prodi B` to the sentence under the heading.
- `ak-card` shows the rule on every card, red when it fails, green when it is met, with the warning `Akreditasi atau predikat lulusmu belum memenuhi`.
- `ak-filter` is the checkbox `Sembunyikan yang syarat akreditasinya tidak terpenuhi` under "Filter lainnya", on by default, disabled until the profile has an akreditasi.
- `ak-detail` is the `Akreditasi kampus` section in the detail panel: the rule, the user's own grades with `memenuhi` or `belum memenuhi`, and links to PDDikti and BAN-PT.
- `ak-ai` passes the user's akreditasi and each formasi's rule to both AI features.

## How to get to it (user POV)

- Step 3 `Apa akreditasi kampusmu saat lulus?` in the profile panel (first visit, or `Ubah data diri`).
- Any card, and `Lihat selengkapnya` for the detail section.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md).

- **Profile.** Run `pnpm verify drive akreditasi`. In the first-visit panel it picks `A / Unggul` in `combobox "Perguruan tinggi"` and `B / Baik Sekali` in `combobox "Program studi"`, leaving cum laude unticked. The hero then reads `akreditasi kampus A, prodi B`, and the `profil` row has `akreditasi: { pt: "unggul", prodi: "baik-sekali", cumlaude: false }` (`02-db-profil.json`).
- **Card.** The first card reads `Akreditasi Wajib bukti akreditasi`.
- **Filter.** With `Hanya yang menerima jurusanku` unticked and `Jenis formasi` = `Lulusan Terbaik`, `Belum ada formasi yang cocok` appears. Unticking the akreditasi checkbox brings back about 100 formasi, each showing `A / Unggul + cum laude` and the warning.
- **Detail.** The first one's panel has heading `Akreditasi kampus` and `kampus A, prodi B · belum memenuhi`.
- **Reload.** The hero still shows the akreditasi.
- **Not yet scripted.** The cum laude checkbox, the `memenuhi` case and `ak-ai`.

## Gotchas

- The portal never states a minimum grade for ordinary formasi, so `bukti` formasi are never flagged, whatever the user's grade.
- The rule comes from pattern-matching requirement text; `A/Unggul` within 80 characters after `akreditasi` marks the strict rule.
- The two akreditasi selects have no search field; click the option by its exact label.
