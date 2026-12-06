#!/usr/bin/env node
// Verification harness for Bidik Formasi: a second app instance on its own port, build folder
// and local database, driven in a real browser as a signed-in test user.
//   node scripts/verify/verify.mjs <launch|doctor|seed|drive|cleanup> [...]
import "dotenv/config"
import { spawn, execFileSync, execSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"
import { JOURNEYS } from "./journeys.mjs"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const PORT = Number(process.env.VERIFY_PORT || 3105)
const BASE = `http://localhost:${PORT}`
const DIST = ".next-verify"
const STATE = path.join(ROOT, DIST, "verify-state.json")
const LOG = path.join(ROOT, DIST, "verify-server.log")
const ARTIFACTS = path.join(ROOT, "verify-artifacts")
const TEST_USER_EXTERNAL_ID = "verify-bidik-formasi"

const e = process.env
const LOCAL_DB = `postgresql://${e.POSTGRES_USER}:${e.POSTGRES_PASSWORD}@localhost:${e.POSTGRES_PORT}/${e.POSTGRES_DB}`

const log = (...a) => console.log("[verify]", ...a)
const fail = (msg) => {
  console.error("[verify] FAIL:", msg)
  process.exit(1)
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE, "utf8"))
  } catch {
    return null
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function get(url, init) {
  try {
    const r = await fetch(url, { redirect: "manual", ...init })
    return { status: r.status, text: await r.text() }
  } catch {
    return { status: 0, text: "" }
  }
}

async function withDb(url, fn) {
  // Same rewrite as src/db/url.ts: explicit verify-full, the mode pg 8 already uses.
  const c = new pg.Client({ connectionString: url.replace(/\bsslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full") })
  await c.connect()
  try {
    return await fn(c)
  } finally {
    await c.end()
  }
}

async function localCounts() {
  return withDb(LOCAL_DB, async (c) => {
    const { rows } = await c.query(
      "select (select count(*)::int from formasi) as formasi, (select max(diambil) from sinkronisasi) as diambil",
    )
    return rows[0]
  })
}

// ---------- Clerk test user (development instance only)

async function clerk(pathname, init = {}) {
  const key = e.CLERK_SECRET_KEY
  if (!key?.startsWith("sk_test_")) fail("CLERK_SECRET_KEY is missing or not a development key; refusing to touch Clerk.")
  // The Clerk API resets the connection now and then; a network error (not an HTTP error) is retried.
  // Retrying is safe: the calls here only read users or mint a fresh short-lived sign-in token.
  let r
  for (let i = 1; ; i++) {
    try {
      r = await fetch(`https://api.clerk.com/v1${pathname}`, {
        ...init,
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      })
      break
    } catch (err) {
      if (i === 3) throw err
      log(`Clerk ${pathname} network error (${err.cause?.code ?? err.message}), retry ${i}`)
      await new Promise((ok) => setTimeout(ok, 1000 * i))
    }
  }
  const body = await r.json()
  if (!r.ok) fail(`Clerk ${pathname} -> ${r.status} ${JSON.stringify(body).slice(0, 300)}`)
  return body
}

export async function testUser() {
  const list = await clerk(`/users?external_id=${TEST_USER_EXTERNAL_ID}`)
  if (!list.length) {
    fail(
      `Clerk test user "${TEST_USER_EXTERNAL_ID}" is missing. Creating an account needs the project owner's OK: ` +
        `ask them, then create it with external_id "${TEST_USER_EXTERNAL_ID}" (see SKILL.md, Gotchas).`,
    )
  }
  return list[0]
}

export async function signInUrl() {
  const user = await testUser()
  const t = await clerk("/sign_in_tokens", {
    method: "POST",
    body: JSON.stringify({ user_id: user.id, expires_in_seconds: 300 }),
  })
  return { userId: user.id, url: `${BASE}/sign-in?__clerk_ticket=${encodeURIComponent(t.token)}` }
}

async function resetTestUserData(userId) {
  return withDb(LOCAL_DB, async (c) => {
    const out = {}
    for (const t of ["shortlist", "profil", "ai_pemakaian", "rekomendasi", "latihan"]) {
      out[t] = (await c.query(`delete from ${t} where user_id = $1`, [userId])).rowCount
    }
    return out
  })
}

// ---------- commands

async function seed(from = "neon") {
  if (from === "scrape") {
    log("seeding local database from the live SSCASN portal")
    execSync("pnpm scrape", { cwd: ROOT, stdio: "inherit", env: { ...e, DATABASE_URL: LOCAL_DB } })
    return
  }
  if (!e.DATABASE_URL || e.DATABASE_URL === LOCAL_DB) fail("DATABASE_URL must point at Neon to seed from it")
  log("copying formasi, persyaratan and sinkronisasi from Neon (read-only) into the local database")
  const data = await withDb(e.DATABASE_URL, async (c) => ({
    formasi: (await c.query("select * from formasi")).rows,
    persyaratan: (await c.query("select * from persyaratan")).rows,
    sinkronisasi: (await c.query("select * from sinkronisasi order by id desc limit 1")).rows,
  }))
  await withDb(LOCAL_DB, async (c) => {
    await c.query("begin")
    for (const t of ["formasi", "persyaratan", "sinkronisasi"]) {
      await c.query(`delete from ${t}`)
      const rows = data[t]
      if (!rows.length) continue
      const cols = Object.keys(rows[0])
      for (let i = 0; i < rows.length; i += 500) {
        const part = rows.slice(i, i + 500)
        const params = []
        const values = part.map((row) => `(${cols.map((col) => (params.push(row[col]), `$${params.length}`)).join(",")})`)
        await c.query(`insert into ${t} (${cols.map((x) => `"${x}"`).join(",")}) values ${values.join(",")}`, params)
      }
    }
    await c.query("commit")
  })
  log(`seeded ${data.formasi.length} formasi, ${data.persyaratan.length} persyaratan`)
}

async function launch(aiPalsu) {
  const st = readState()
  if (st && alive(st.pid)) {
    log(`already running: pid ${st.pid} on ${BASE}`)
    return
  }
  log("starting local Postgres")
  execSync("docker compose up -d --wait postgres", { cwd: ROOT, stdio: "inherit" })
  log("applying migrations to the local database")
  execSync("pnpm db:migrate", { cwd: ROOT, stdio: "ignore", env: { ...e, DATABASE_URL: LOCAL_DB } })
  if ((await localCounts()).formasi === 0) await seed("neon")

  fs.mkdirSync(path.join(ROOT, DIST), { recursive: true })
  const out = fs.openSync(LOG, "w")
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next")
  // --ai-palsu: Claude is replaced by scripts/verify/ai-palsu.mjs, so tryout generation is free.
  // Paid journeys cannot run against this instance.
  let aiPid = null
  const aiEnv = {}
  if (aiPalsu) {
    const ai = spawn(process.execPath, [path.join(ROOT, "scripts", "verify", "ai-palsu.mjs")], { cwd: ROOT, detached: true, stdio: ["ignore", out, out] })
    ai.unref()
    aiPid = ai.pid
    Object.assign(aiEnv, { ANTHROPIC_BASE_URL: "http://localhost:3199", ANTHROPIC_API_KEY: "palsu", ANTHROPIC_AUTH_TOKEN: "" })
    log(`fake Claude (ai-palsu) pid ${aiPid} on http://localhost:3199`)
  }
  const child = spawn(process.execPath, [nextBin, "dev", "-p", String(PORT)], {
    cwd: ROOT,
    detached: true,
    stdio: ["ignore", out, out],
    env: { ...e, DATABASE_URL: LOCAL_DB, NEXT_DIST_DIR: DIST, PORT: String(PORT), ...aiEnv },
  })
  child.unref()
  fs.writeFileSync(STATE, JSON.stringify({ pid: child.pid, aiPid, aiPalsu: Boolean(aiPalsu), port: PORT, startedAt: new Date().toISOString() }))
  log(`spawned next dev pid ${child.pid}, waiting for ${BASE}`)

  for (let i = 0; i < 90; i++) {
    const r = await get(`${BASE}/api/formasi`)
    if (r.status === 200 && JSON.parse(r.text).rows?.length > 0) {
      await get(`${BASE}/sign-in`)
      log(`ready: ${BASE} serves ${JSON.parse(r.text).rows.length} formasi`)
      return
    }
    if (!alive(child.pid)) fail(`server exited; see ${LOG}`)
    await new Promise((res) => setTimeout(res, 2000))
  }
  fail(`not ready after 3 minutes; see ${LOG}`)
}

async function doctor() {
  const checks = []
  const ok = (name, pass, detail) => checks.push({ name, pass, detail })
  const st = readState()
  ok("instance started by this harness", !!st && alive(st.pid), st ? `pid ${st.pid}` : "no state file; run launch")
  const formasi = await get(`${BASE}/api/formasi`)
  let meta = null
  try {
    meta = JSON.parse(formasi.text).meta
  } catch {}
  ok("formasi API answers", formasi.status === 200 && !!meta, `${BASE}/api/formasi -> ${formasi.status}`)
  let local = null
  try {
    local = await localCounts()
  } catch (err) {
    ok("local database reachable", false, String(err.message))
  }
  if (local) {
    ok("local database has data", local.formasi > 0, `${local.formasi} formasi`)
    ok(
      "instance reads the local database, not Neon",
      !!meta && new Date(meta.diambil).getTime() === new Date(local.diambil).getTime(),
      `api sync ${meta?.diambil} vs local ${local.diambil?.toISOString?.() ?? local.diambil}`,
    )
  }
  const anon = await get(`${BASE}/api/shortlist`)
  ok("auth is enforced", anon.status === 401, `anonymous /api/shortlist -> ${anon.status}`)
  ok("Clerk key is a development key", !!e.CLERK_SECRET_KEY?.startsWith("sk_test_"), "")
  let rev = "unknown"
  try {
    rev = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).toString().trim()
  } catch {}
  for (const c of checks) console.log(`${c.pass ? "PASS" : "FAIL"}  ${c.name}${c.detail ? `  (${c.detail})` : ""}`)
  console.log(`git ${rev}  url ${BASE}  log ${path.relative(ROOT, LOG)}`)
  if (checks.some((c) => !c.pass)) process.exit(1)
}

async function drive(names, flags) {
  const { chromium } = await import("playwright-core")
  const wanted = names.length ? names : Object.keys(JOURNEYS).filter((n) => !JOURNEYS[n].costsMoney)
  for (const n of wanted) if (!JOURNEYS[n]) fail(`unknown journey "${n}". Known: ${Object.keys(JOURNEYS).join(", ")}`)

  const runId = new Date().toISOString().replace(/[:.]/g, "-")
  const runDir = path.join(ARTIFACTS, runId)
  fs.mkdirSync(runDir, { recursive: true })
  const { userId } = await signInUrl()

  const browser = await chromium.launch({ channel: e.VERIFY_BROWSER || "chrome", headless: !flags.headed })
  const results = []
  try {
    for (const name of wanted) {
      const j = JOURNEYS[name]
      const aiPalsu = Boolean(readState()?.aiPalsu)
      if (j.needsAiPalsu && !aiPalsu) {
        results.push({ name, status: "skipped", reason: "needs the fake Claude; run `pnpm verify cleanup` then `pnpm verify launch --ai-palsu`" })
        continue
      }
      if (j.costsMoney && aiPalsu) {
        results.push({ name, status: "skipped", reason: "this instance runs the fake Claude; relaunch without --ai-palsu for paid journeys" })
        continue
      }
      if (j.costsMoney && !flags.allowAi) {
        results.push({ name, status: "skipped", reason: "calls the paid Claude API; pass --allow-ai to run it" })
        continue
      }
      const dir = path.join(runDir, name)
      fs.mkdirSync(dir, { recursive: true })
      log(`${name}: reset test user data ${JSON.stringify(await resetTestUserData(userId))}`)
      const context = await browser.newContext({ viewport: j.viewport ?? { width: 1280, height: 900 }, locale: "id-ID", hasTouch: Boolean(j.viewport) })
      // A finished attempt asks Claude for its summary by itself. Free journeys answer that request
      // in the browser so they never reach Claude; the page shows its error state instead.
      if (!j.costsMoney) {
        await context.route("**/api/latihan/*/ringkasan", (r) =>
          r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Ringkasan AI tidak dipanggil saat verifikasi gratis." }) }),
        )
      }
      const page = await context.newPage()
      const steps = []
      const errors = []
      page.on("pageerror", (err) => errors.push(String(err)))
      // The app must never use window.alert / confirm / prompt; ask with the in-app dialog instead.
      const nativeDialogs = []
      page.on("dialog", (d) => {
        nativeDialogs.push(`${d.type()}: ${d.message()}`)
        d.dismiss().catch(() => {})
      })
      const ev = {
        step: (s) => {
          steps.push(s)
          log(`${name}: ${s}`)
        },
        // `dari`: another page of this context, for journeys that close the first one.
        shot: async (label, dari = page) => {
          await dari.screenshot({ path: path.join(dir, `${label}.png`), fullPage: false })
          fs.writeFileSync(path.join(dir, `${label}.aria.txt`), await dari.locator("body").ariaSnapshot())
        },
        save: (label, data) => fs.writeFileSync(path.join(dir, `${label}.json`), JSON.stringify(data, null, 2)),
        db: (sql, params) => withDb(LOCAL_DB, async (c) => (await c.query(sql, params)).rows),
      }
      const started = Date.now()
      try {
        await j.run({ page, base: BASE, signIn: async () => (await signInUrl()).url, userId, ev })
        if (nativeDialogs.length) throw new Error(`the page opened a native browser dialog: ${nativeDialogs.join(" | ")}`)
        results.push({ name, status: "passed", ms: Date.now() - started, steps, pageErrors: errors })
      } catch (err) {
        await ev.shot("failure").catch(() => {})
        results.push({ name, status: "failed", ms: Date.now() - started, steps, error: String(err?.message ?? err), pageErrors: errors })
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
  fs.writeFileSync(path.join(runDir, "results.json"), JSON.stringify({ runId, base: BASE, results }, null, 2))
  for (const r of results) console.log(`${r.status.toUpperCase().padEnd(7)} ${r.name}${r.error ? `  ${r.error.split("\n")[0]}` : ""}${r.reason ? `  (${r.reason})` : ""}`)
  console.log(`evidence: ${path.relative(ROOT, runDir)}`)
  if (results.some((r) => r.status === "failed")) process.exit(1)
}

async function cleanup() {
  const st = readState()
  if (st && alive(st.pid)) {
    log(`stopping pid ${st.pid} (started by this harness)`)
    if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(st.pid), "/T", "/F"], { stdio: "ignore" })
    else process.kill(-st.pid, "SIGTERM")
  } else log("no running instance started by this harness")
  if (st?.aiPid && alive(st.aiPid)) {
    log(`stopping fake Claude pid ${st.aiPid}`)
    if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(st.aiPid), "/T", "/F"], { stdio: "ignore" })
    else process.kill(-st.aiPid, "SIGTERM")
  }
  fs.rmSync(STATE, { force: true })
  try {
    const user = await testUser()
    log(`removed test user rows: ${JSON.stringify(await resetTestUserData(user.id))}`)
  } catch {}
  log(`evidence kept in ${path.relative(ROOT, ARTIFACTS)}`)
}

const [cmd, ...rest] = process.argv.slice(2)
const flags = { headed: rest.includes("--headed"), allowAi: rest.includes("--allow-ai") }
const args = rest.filter((a) => !a.startsWith("--"))
const commands = {
  launch: () => launch(rest.includes("--ai-palsu")),
  doctor,
  seed: () => seed(rest.includes("--from-scrape") ? "scrape" : "neon"),
  drive: () => drive(args, flags),
  cleanup,
}
if (!commands[cmd]) {
  console.log("usage: node scripts/verify/verify.mjs <launch|doctor|seed [--from-scrape]|drive [journey...] [--headed] [--allow-ai]|cleanup>")
  process.exit(cmd ? 1 : 0)
}
await commands[cmd]()
