# Tanya AI chat

"Tanya AI" is a chat with Claude that can search every formasi, not a fixed list. Claude calls server tools: `cari_formasi` (the same filter and scoring as the search page), `rincian_formasi` (job description, documents, announcement rules), `tampilkan_formasi` (shows formasi as interactive cards in the chat), plus Anthropic's `web_search` server tool (`web_search_20250305`, which returns citations). Follow-up questions come from a `<saran>` block at the end of the answer, which the server strips from the text. The system prompt forbids answers from the model's own memory: facts come from the formasi data or a cited web search, otherwise it says the answer was not found. The route streams NDJSON events (`teks`, `langkah`, `formasi`, `saran`, `sumber`, `galat`). The conversation survives closing the panel until `Mulai baru`. Each question counts once toward the 50 AI requests a day, however many tool calls it takes.

## Sub-features

- `chat-open` opens from `Tanya AI` in the Cari formasi page heading (context: current filters), from `Minta pendapat AI` in a detail panel (context: that formasi), and from `Minta AI bantu memilih` in the Pilihanku page heading (context: saved formasi).
- `chat-steps` shows each search as a line such as `Mencari formasi (Jawa Timur): 120 cocok`.
- `chat-cards` shows recommended formasi as cards with a heart and `Lihat selengkapnya`.
- `chat-sources` shows `Mencari di internet: …` steps and a `region "Sumber dari internet"` with the cited links under an answer that used the web.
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
- **Grounding.** `pnpm verify drive tanya-ai-sumber --allow-ai` asks for the office address of Balai Besar Perbenihan dan Perlindungan Tanaman Perkebunan Surabaya, which the data lacks. It expects a web search step, `Jombang` in the answer (the official site gives Jalan Raya Mojoagung No.52, Kabupaten Jombang), no `setahuku`, and at least one source link.
- **Not yet scripted.** `Mulai baru`, typed questions, the Pilihanku entry point and the error states.

## Gotchas

- An answer can take a minute or more because Claude may search several times; the journey allows four minutes.
- On Opus 5.5, text written before or between tool calls comes back as hidden thinking, so the prompt makes the model call every tool first and write the answer last. An answer that shows only follow-up buttons means it broke that rule.
- Tool results are not kept between turns; later turns see earlier cards only as `[Kartu ditampilkan: … — ids]` text.
- Never loop this journey: there is no mock, and the quota stops it after 50 requests a day.
