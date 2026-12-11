---
name: verify-bidik-formasi
description: Drive the Bidik Formasi web app (Next.js, Clerk sign-in, CASN 2026 formasi finder) in a real Chrome as a signed-in test user and capture proof. Use whenever a change to search, filters, formasi cards, the detail panel, Pilihanku, the profile panel or the AI recommendations or Latihan SKD must be shown working in the running app, not only in unit tests.
---

# Verify Bidik Formasi

The harness is `scripts/verify/verify.mjs`. It runs a second app instance beside the developer's own `pnpm dev`, with its own port, build folder and database, signs in as a dedicated Clerk test user, and drives scripted journeys in headless Chrome. Every command below runs from the repo root.

| | Developer's instance | Verification instance |
|---|---|---|
| URL | `http://localhost:3005` (`pnpm dev`) | `http://localhost:3105` |
| Build folder | `.next` | `.next-verify` |
| Database | `DATABASE_URL` in `.env` (Neon, production data) | Local Docker Postgres from `compose.yaml`, built from the `POSTGRES_*` values in `.env` |

Never drive port 3005: it writes to the production database as whoever is signed in there.

## Launch

```bash
pnpm verify launch
```

It starts the local Postgres container (`docker compose up -d --wait postgres`), applies migrations to it, copies the formasi data from Neon if the local tables are empty, then starts `next dev` on port 3105 with `NEXT_DIST_DIR=.next-verify` and the local `DATABASE_URL`. It prints `ready: http://localhost:3105 serves N formasi` once the formasi API returns data. That line means usable, not only listening. The first compile takes about a minute.

Docker Desktop must be running. The pid and port go to `.next-verify/verify-state.json`; the server log is `.next-verify/verify-server.log`.

`pnpm verify launch --ai-palsu` also starts `scripts/verify/ai-palsu.mjs` on port 3199 and points the server's `ANTHROPIC_BASE_URL` at it. That fake Claude answers tryout generation with simple valid questions after 3 seconds, and refuses its third request after a reset with a 400 so one section fails. Journeys marked `needsAiPalsu` (`latihan-latar`, `latihan-bebas`) run only on such an instance; paid journeys are skipped on it. Run `pnpm verify cleanup` before switching between the two modes. Those journeys reset the fake's request counter before they start (`GET http://localhost:3199/reset`; `?gagal=0` turns the planned failure off).

To refresh the local data so it matches production, run `pnpm verify seed` (read-only on Neon). `pnpm verify seed --from-scrape` pulls from the live SSCASN API instead; that API returns 502 now and then.

## Doctor

```bash
pnpm verify doctor
```

Read-only. Every line must say `PASS`:

- the instance was started by this harness and its process is alive;
- `/api/formasi` answers with data;
- the local database is reachable and has formasi;
- the instance reads the local database, not Neon: the sync time the API reports equals the newest `sinkronisasi` row locally;
- anonymous `/api/shortlist` returns 401, so auth is enforced;
- the Clerk key is a development key.

It also prints the git revision and the URL. Run it first whenever a journey fails for a reason that is not obvious.

## Drive

```bash
pnpm verify drive                         # every journey except the paid one
pnpm verify drive pilihanku cari-formasi  # chosen journeys
pnpm verify drive rekomendasi-ai --allow-ai
pnpm verify drive detail-formasi --headed # watch it in a visible window
```

Journeys live in `scripts/verify/journeys.mjs`, one per feature in [`features/`](features/README.md). Before each journey the harness deletes the test user's `shortlist`, `profil` and `ai_pemakaian` rows in the local database, so each starts from a first visit. Sign-in uses a one-time Clerk sign-in token for the test user, opened as `/sign-in?__clerk_ticket=…`; the real Clerk sign-in page consumes it and redirects to `/`.

Handles are accessible names, the same ones a screen reader or an agent uses: `button "Ubah data diri"`, `searchbox "Cari formasi"`, `combobox "Lokasi"`, `dialog "Ceritakan tentang kamu"`. Each feature file lists the ones it needs. To add a journey, add an entry to `JOURNEYS` with `run({ page, signIn, userId, ev })`, and a feature file.

Browser: the system Chrome through `playwright-core` (`channel: "chrome"`). Set `VERIFY_BROWSER=msedge` to use Edge. No Playwright browser download is needed.

## Evidence

Each drive writes `verify-artifacts/<run-id>/` (gitignored):

- `results.json`: per journey, `passed`, `failed` or `skipped`, its steps, the error, and any page errors;
- `<journey>/NN-label.png` and `NN-label.aria.txt`: a screenshot and an accessibility snapshot for each step that changes what the user sees;
- `<journey>/NN-label.json`: database rows read after a change, as the second view of a mutation;
- `<journey>/failure.png` and `failure.aria.txt` when a journey fails.

Proof standards:

- Drive the user's path. Journeys type, click and press keys through the UI; they never call the app's API or write to the database to cause a change.
- Show the action and the result: a screenshot before and after, not only the final screen.
- For anything saved, also read the stored row (`ev.db`) and reload the page to show it persists.
- Claude is the only external system a journey calls, and only with `--allow-ai`. There are two exceptions: free journeys answer the automatic attempt-summary request (`/api/latihan/*/ringkasan`) in the browser, because finishing any attempt asks for one; and an instance launched with `--ai-palsu` replaces Claude with a local fake, because tryout generation runs on the server where the browser cannot stub it.
- A journey that cannot run reports `skipped` with the reason. Never report a skipped journey as verified.

## Cleanup

```bash
pnpm verify cleanup
```

It stops only the process this harness started (the pid in `verify-state.json`, with its child processes) and deletes the test user's rows in the local database. It keeps `verify-artifacts/`, the local database's formasi data and the Postgres container, which the developer's own tooling may also use. Run it after every session, failed ones included. Never kill node or Chrome by name.

## Gotchas

- **The test user.** Clerk user `user_3Mpcp0rgQMI9PQMO05OCfNANVew`, external ID `verify-bidik-formasi`, username `verify_bidik`, in the Clerk development instance. The project's Clerk app has email turned off and only Google enabled; a sign-in token needs an identifier, which is why it has a username. If the user is gone, `verify.mjs` stops and says so. Creating a Clerk account needs the project owner's OK: ask first, then `POST https://api.clerk.com/v1/users` with `{ "external_id": "verify-bidik-formasi", "username": "verify_bidik", "first_name": "Verifikasi", "last_name": "Otomatis", "skip_password_requirement": true }`.
- **Production uses the same Clerk instance.** The deployed site runs on these development keys, so the test user can sign in there too. Never drive the deployed site with it.
- **Two dev servers.** Next 16 refuses a second `next dev` in the same folder. The verification instance works only because of `NEXT_DIST_DIR` in `next.config.ts`; keep that line.
- **First visit.** With no saved profile, the profile panel opens by itself once the profile request settles, a moment after sign-in, and makes the rest of the page inert until it closes. Journeys wait for it and close it; a journey that clicks before then hangs on an inert element.
- **Debounced saves.** Notes and profile changes save about 0.7 s after the last keystroke. Wait about 1.5 s before reading the database.
- **AI quota.** Each `rekomendasi-ai`, `tanya-ai`, `tanya-ai-sumber` or `latihan-skd` run uses one of the test user's 50 daily AI requests and costs real money; cleanup resets the count.
