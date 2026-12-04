# Latihan SKD

"Latihan SKD" runs full SKD tryouts like the CPNS 2026 test: 110 questions (TWK 30, TIU 35, TKP 45) in 100 minutes, following the 2026 kisi-kisi in KepmenPANRB 674/2026 and a per-aspect blueprint (`CETAK_BIRU` in `src/lib/latihan.ts`). Claude composes each tryout in 21 sections, one request per section, five at a time. Every tryout, its questions and each attempt with its answers and score are stored in the database (`latihan`, `latihan_bagian`, `latihan_percobaan`), so the history keeps every past tryout and every attempt. A panel shows CPNS 2026 applicant numbers from BKN. One tryout uses one of the user's 50 daily AI requests.

## Sub-features

- `petunjuk` is the per-question hint written with each question. Opening it (confirmed in-app, recorded in `latihan_percobaan.petunjuk`) halves that question's score. Older questions have no hint and no button.
- `figural` questions carry `figur` (boxes of shapes with fill, 3x3 position, rotation, size) and picture options, drawn as SVG by `src/components/figur.tsx`. Older figural questions still show their Unicode text pattern.

- `aspek` is the per-aspect score: `Aspek terlemah` on the Latihan page (first attempts of all tryouts, served by `GET /api/latihan/aspek`, at least 3 questions and below full score) and `Nilai per aspek` in each review, where a row jumps to that aspect's first question below full score.

- `latihan-harian` is the daily practice section: one tryout per subtes (TWK 30 soal/27 menit, TIU 35/32, TKP 45/41), a chart per subtes of the first attempt's score per WIB day, a streak, and a suggestion for the subtes practiced longest ago.

- `latihan-riwayat` lists every tryout with its latest attempt's stage or score (plus `N percobaan · terbaik X` after a retry), and deletes one after the in-app `alertdialog` "Hapus tryout …?".
- `latihan-buat` creates a tryout and composes its sections in parallel. Each section request is idempotent: a composed section is never redone, a section being composed by another request answers 202, and a claim older than five minutes is taken over. Leaving the page and coming back resumes the missing sections. Failed sections show their error and a retry button.
- `latihan-mulai` opens attempt 1 and starts the 100-minute clock on the server; it runs on even if the page is closed.
- `latihan-ulang` retries a finished tryout from `Ulangi tryout` after an in-app confirm: a new attempt with the same questions, no answers and a fresh clock. Earlier attempts keep their answers and scores. Answers and `selesai` carry the attempt number, so a late save from an old attempt cannot touch a newer one.
- `latihan-kerjakan` shows one question at a time with a numbered navigator per subtest. Answers save about 0.7 s after each pick, and the server rejects answers after time is up.
- `latihan-nilai` scores on "Akhiri dan nilai" or when time runs out, stores the score on that attempt, and shows per-subtest results against the official passing grades with a pembahasan per question; the navigator colours right, wrong and blank. With more than one attempt, `region "Riwayat percobaan"` lists each attempt with its score, the change from the one before and a `Terbaik` badge; pressing one shows that attempt's answers.
- `latihan-sebaran` folds open "Sebaran 110 soal per aspek": a bar split 30/35/45, then one card per subtest (`region "Tes Wawasan Kebangsaan"` and so on) with an icon per aspect and a bar sized by its question count. TIU aspects are grouped under Verbal, Numerik and Figural. Each subtest has its own color (`--twk`, `--tiu`, `--tkp`), used only as a category marker. Both free journeys open it and expect 5, 10 and 6 aspects.
- `latihan-persaingan` shows the registration snapshot and BKN's applicant estimate with sources.

## How to get to it (user POV)

- Press `link "Latihan SKD"` in `navigation "Navigasi utama"` (sidebar on desktop, bottom bar on phones), or open `?bagian=latihan`.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md).
- `ANTHROPIC_API_KEY` is set in `.env`. One run makes 21 Claude requests; get the owner's OK before running it.

- **Run.** Run `pnpm verify drive latihan-skd --allow-ai`. Without `--allow-ai` the journey reports `skipped`.
- **Create.** It opens "Latihan SKD", expects an empty history, presses `button "Buat tryout baru"`, and waits up to 15 minutes in `region "Penyusunan soal"` for `button "Mulai tryout"`. It then reads `latihan_bagian` and expects 21 sections holding 110 questions.
- **Answer.** It presses `Mulai tryout`, expects `timer "Sisa waktu"` and 110 buttons in `navigation "Nomor soal"`, answers questions 1, 31, 56 (figural) and 66 through `article "Soal N"`, and waits for `4 dari 110 dijawab · tersimpan`.
- **Reload.** It reloads, presses `Lanjutkan` in the history and expects the 4 answers back.
- **Score.** It presses `Akhiri dan nilai` (accepting the confirm), expects `region "Hasil tryout"` with three subtests, reads `latihan.skor`, then returns to the history and expects `Lihat pembahasan`.
- **Not yet scripted.** Retrying a failed section and the time-out path.

`pnpm verify drive latihan-konfirmasi` is free. It stores two 3-question tryouts for the test user, then checks that `Hapus` asks in an `alertdialog` (Batal keeps it, Hapus deletes it from the list and the database), and that `Akhiri dan nilai` with blank questions asks in-app, Escape keeps the tryout running and confirming scores it. It then presses `Ulangi tryout`, answers one question in attempt 2, ends it, and expects `Riwayat percobaan` with two attempts and `+5`, attempt 1's own blank answers when picked, two scored rows in `latihan_percobaan`, and `2 percobaan · terbaik 5` in the history after a reload.

`pnpm verify drive latihan-harian` is free. It stores scored one-subtes tryouts (TWK 70, 85, 95 on the last three days, TIU 90 yesterday) and expects `region "Progres harian"` with `3 hari berturut-turut`, `article "Progres TWK"` at `95 / 150` with `naik 10 dari`, three chart points, and `Saran hari ini` only on TKP. Hovering the first point shows `70 / 150`. It stubs `POST /api/latihan` with a 429, presses `Latihan TKP`, and expects the body `{ cakupan: "TKP" }` and the error alert, so no AI runs.

`pnpm verify drive latihan-aspek` is free. It stores a TIU tryout (silogisme 3 questions, deret angka 4) with attempt 1 at silogisme 3/3 and deret 1/4, and a retry that misses only deret question 2. It expects `region "Aspek terlemah"` to list only deret angka at `1/4 benar · 25%` (retries and full scores left out). In the review it opens `Nilai per aspek`, expects deret at `3/4 benar · 75%` for the viewed attempt, clicks it, and expects `article "Soal 5"` scrolled into view.

`pnpm verify drive latihan-petunjuk` is free. It stores a TIU tryout with a penalaran induktif question (its `gambar` a Markdown pipe table, expected as a real `table` with no `pre`) whose interactive `petunjuk` (fokus, tabel, cek, langkah blocks) was already composed, and a figural question with `figur` boxes and picture options. Hints are composed on demand by `POST /api/latihan/[id]/petunjuk` and cached in the soal, so a stored hint costs no AI call. The journey asks `Minta petunjuk` (`poin maks. 2,5`) through `alertdialog "Pakai petunjuk untuk soal ini?"`, expects `region "Petunjuk"` to show one step and a `mark` on the quote in the question, reveals the rest with `Bantu lagi`, answers the check question wrong then right, and expects Soal 2 to draw 9 `svg[viewBox="0 0 90 90"]`. After answering both right it expects `Nilai total 7,5 / 10`, `Nilaimu 2,5 dari 5 · dengan petunjuk`, all 4 steps in the review, `latihan_percobaan.petunjuk` = `["0:0"]` and no `ai_pemakaian` row.

`pnpm verify drive latihan-visual` is free. It stores a tryout whose questions carry a `visual` (`src/lib/visual.ts`, drawn by `GambarVisual` in `src/components/visual.tsx`) and whose hints are already composed: Soal 1 a `meja` bundar of 6 seats (Ani and Budi named), Soal 2 a `peringkat` of 5, Soal 3 a `deret`, Soal 4 a silogisme with no picture whose hint holds a `venn`, Soal 5 a `grafik`, and Soal 6 (TWK) a `garis waktu`. It expects `img "Meja bundar, 6 kursi searah jarum jam dari atas: kursi 1 Ani, kursi 2 kosong, ..."`, then after `Minta petunjuk` and one `Bantu lagi` the hint's own `img` with Cici and Dodi added and seat 6 still `kosong`. It expects `list "Urutan finis"` with 5 rows (Rina `12,1 s` first, three `? belum diketahui`), `img "Deret: 3, 5, 9, 17, ?"` and a hint `img` naming the differences `+2, +4, +8`, a hint `img "Diagram Venn: Teladan di dalam Disiplin, ..."`, the chart's screen-reader `table "Penjualan sepeda"` with 4 rows, and `list "Perumusan dasar negara"` with 5 events laid out left to right. At a 375px viewport it expects the timeline stacked top to bottom and no horizontal scroll. Screenshots cover each kind, the Venn hint in dark mode (`.dark` toggled on `html`), and the round table at 375px.

## Gotchas

- Every journey fails if the page opens a native `alert`, `confirm` or `prompt`; confirmations use `useKonfirmasi()` (`src/components/ui/konfirmasi.tsx`), which renders `role="alertdialog"`.

- The applicant numbers come from `PELAMAR` in `src/lib/pelamar.ts`, a snapshot from 4 Dec 2026, 11.00 WIB. Registration runs until 21 Dec 2026, so update them from BKN's posts.
- In dev, React's double effect run makes the first section requests answer 202 once; they retry after 10 s.
- Never run this journey in a loop: there is no mock, and each run costs 21 Claude requests.
