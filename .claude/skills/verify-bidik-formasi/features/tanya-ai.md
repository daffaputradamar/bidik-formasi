# Tanya AI chat

"Tanya AI" is a chat with Claude that can search every formasi, not a fixed list. Claude calls server tools: `cari_formasi` (the same filter and scoring as the search page), `rincian_formasi` (job description, documents, announcement rules), `tampilkan_formasi` (shows formasi as interactive cards in the chat) and `saran_lanjutan` (follow-up question buttons). The route streams NDJSON events (`teks`, `langkah`, `formasi`, `saran`, `galat`). The conversation survives closing the panel until `Mulai baru`. Each question counts once toward the 20 AI requests a day, however many tool calls it takes.

## Sub-features

- `chat-open` opens from `Tanya AI` next to the result count (context: current filters), from `Minta pendapat AI` in a detail panel (context: that formasi), and from `Minta AI bantu memilih` in Pilihanku (context: saved formasi).
- `chat-steps` shows each search as a line such as `Mencari formasi (Jawa Timur): 120 cocok`.
- `chat-cards` shows recommended formasi as cards with a heart and `Lihat selengkapnya`.
- `chat-suggest` shows starter questions on an empty chat and follow-up buttons after each answer.
- `chat-persist` keeps the conversation when the panel closes; `Mulai baru` clears it.

## How to get to it (user POV)

- Press `button "Tanya AI"` above the cards in "Cari formasi".
- Press `Minta pendapat AI` in a detail panel, or `Minta AI bantu memilih` in Pilihanku.

## Driving it with verify.mjs

Preconditions:

- Baseline from [README](./README.md).
- `ANTHROPIC_API_KEY` is set in `.env`. Each run costs money; get the owner's OK before running it.

- **Run.** Run `pnpm verify drive tanya-ai --allow-ai`. Without `--allow-ai` the journey reports `skipped`.
- **Ask.** It opens `dialog "Tanya AI"` and presses the starter `Carikan 5 formasi dengan peluang terbaik…`. A `Mencari formasi` step appears in `log "Percakapan dengan AI"`, then formasi cards with hearts.
- **Save and open.** It saves the first card from the chat, then presses its `Lihat selengkapnya`; the chat closes and the detail panel opens.
- **Persist.** `Minta pendapat AI` in that panel reopens the chat with the same cards.
- **Not yet scripted.** `Mulai baru`, typed questions, the Pilihanku entry point and the error states.

## Gotchas

- An answer can take a minute or more because Claude may search several times; the journey allows four minutes.
- Tool results are not kept between turns; later turns see earlier cards only as `[Kartu ditampilkan: … — ids]` text.
- Never loop this journey: there is no mock, and the quota stops it after 20 requests a day.
