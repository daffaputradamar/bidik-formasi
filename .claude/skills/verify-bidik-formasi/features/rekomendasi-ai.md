# AI recommendations

The "Rekomendasi AI" section asks Claude to rank the best 10, 15 or 20 formasi from the current search, each with a reason and a caution, after a one-paragraph summary. The result stays on the device until the user asks again. Each request counts toward the user's 50 AI requests a day.

## Sub-features

- `ai-count` chooses 10, 15 or 20 picks.
- `ai-run` sends up to 150 of the best-rated formasi from the current search to Claude and lists the ranked result.
- `ai-save` saves a recommendation to Pilihanku with its heart.
- `ai-quota` refuses with a message once the daily quota is used.
- `ai-chat` (separate panel) answers free questions about one formasi, a search or Pilihanku.

## How to get to it (user POV)

- Press `link "Rekomendasi AI"` in `navigation "Navigasi utama"` (sidebar on desktop, bottom bar on phones), or open `?bagian=ai`.
- Press `Minta AI pilihkan dari 20 teratas` in "Cari formasi", or `Minta pendapat AI` in a detail panel, for the chat panel.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md).
- `ANTHROPIC_API_KEY` is set in `.env`. Each run costs money; get the owner's OK before running it.

- **Run.** Run `pnpm verify drive rekomendasi-ai --allow-ai`. Without `--allow-ai` the journey reports `skipped`.
- **Choose 10.** It opens "Rekomendasi AI" and picks `radio "10"` in `radiogroup "Jumlah pilihan"`.
- **Ask.** It presses `button /Pilihkan 10 terbaik/`. Within about four minutes `Kata AI` appears with 10 recommendations, each with a heart.
- **Not yet scripted.** `ai-save`, `ai-quota`, and the chat panel.

## Gotchas

- A request takes a minute or more; the journey allows four.
- The AI may legitimately return fewer picks than asked when the search has fewer formasi.
- Never run this journey in a loop: there is no mock, and the quota stops it after 50 requests a day.
