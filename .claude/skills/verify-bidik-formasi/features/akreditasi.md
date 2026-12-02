# Akreditasi and IPK

The user records their campus and prodi akreditasi at graduation, their IPK, and whether they graduated cum laude. Each formasi is judged against two sources. The portal gives only the Lulusan Terbaik rule (A/Unggul campus and prodi plus cum laude). Each instansi's official announcement gives the minimum akreditasi and IPK per jenis formasi, and sometimes per jenjang or jabatan; those rules live in `src/data/aturan-instansi.json`, built by `pnpm aturan` from the announcement PDFs. A formasi whose minimum the user fails is flagged and hidden by default.

## Sub-features

- `ak-profile` sets `Perguruan tinggi` and `Program studi` (A / Unggul, B / Baik Sekali, C / Baik, or Belum tahu), `IPK`, and the cum laude checkbox, in step 3 of the profile panel.
- `ak-hero` adds `akreditasi kampus A, prodi B, IPK 2,80` to the sentence under the heading.
- `ak-card` shows the announcement's rule on every card (`Akreditasi asal terakreditasi · IPK min. 2,75`, `Akreditasi min. B / Baik Sekali · IPK min. 3,00`), or the portal rule (`A / Unggul + cum laude`, `Wajib bukti akreditasi`, `Tidak diminta`) when no announcement rule applies. Red when it fails, green when met, with the warnings `Akreditasi atau predikat lulusmu belum memenuhi` and `IPK-mu di bawah minimal`.
- `ak-filter` is the checkbox `Sembunyikan yang syarat akreditasi atau IPK-nya tidak terpenuhi` under "Filter lainnya", on by default, disabled until the profile has an akreditasi or IPK.
- `ak-detail` is the `Syarat akreditasi & IPK` section in the detail panel: each applicable announcement rule with its verbatim quote, the user's own values with `memenuhi` or `belum memenuhi`, other announcement rules under `Juga dari pengumuman instansi`, and links to the announcement, PDDikti and BAN-PT.
- `ak-ai` passes the user's akreditasi and IPK and each formasi's rules to both AI features.

## How to get to it (user POV)

- Step 3 `Akreditasi dan IPK-mu saat lulus` in the profile panel (first visit, or `Ubah data diri`).
- Any card, and `Lihat selengkapnya` for the detail section.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md).

- **Profile.** Run `pnpm verify drive akreditasi`. In the first-visit panel it picks `A / Unggul` in `combobox "Perguruan tinggi"`, `B / Baik Sekali` in `combobox "Program studi"`, and types `2,80` in `textbox "IPK"`. The sentence under the "Cari formasi" heading then reads `akreditasi kampus A, prodi B, IPK 2,80`, and the `profil` row has `akreditasi: { pt: "unggul", prodi: "baik-sekali", cumlaude: false }` and `ipk: 2.8` (`02-db-profil.json`).
- **Card.** The first card shows an announcement minimum with `IPK min.`.
- **IPK filter.** Unticking the akreditasi/IPK checkbox raises the count (with the 1 Dec 2026 data, 228 to 877, because most instansi ask for IPK 3,00); ticking it again restores it.
- **Lulusan Terbaik.** With `Hanya yang menerima jurusanku` unticked and `Jenis formasi` = `Lulusan Terbaik`, `Belum ada formasi yang cocok` appears. Unticking the checkbox brings back about 100, each showing `A / Unggul + cum laude` and the warning.
- **Detail.** The first one's panel has heading `Syarat akreditasi & IPK`, `belum memenuhi`, and a `Pengumuman resmi …` link.
- **Reload.** The sentence under the heading still shows the akreditasi.
- **Not yet scripted.** The cum laude checkbox, the `memenuhi` case, jabatan-specific rules (Mahkamah Agung, Kemenkeu) and `ak-ai`.

## Gotchas

- Most announcements only ask for an accredited campus and/or prodi (`asal terakreditasi`); only BGN and Kejaksaan set B as a minimum for regular formasi.
- Rules come from people and agents reading PDFs. `pnpm aturan <folder>` refuses to write the data file if a quote is missing from the PDF text, an instansi or event is not in the database, or a jabatan scope matches no portal jabatan.
- BIN's IPK minimum is 3,30 for a state or Unggul private campus and 3,50 for other private campuses; the data holds 3,30 and the detail panel states the 3,50 rule.
- The two akreditasi selects have no search field; click the option by its exact label.
