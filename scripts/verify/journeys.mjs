// User journeys for the verification harness. Each one drives the real UI as the Clerk test
// user, asserts what a person would see, and records evidence through `ev`.
// Feature-by-feature recipes live in .claude/skills/verify-bidik-formasi/features/.

const TIMEOUT = 20_000

function expect(cond, msg) {
  if (!cond) throw new Error(msg)
}

// Every journey starts with no saved profile, so the first-visit panel always opens once the
// profile request settles. Close it with its defaults, then wait until the page takes input again.
async function signInAndDismiss({ page, signIn, ev }) {
  await page.goto(await signIn())
  await page.getByRole("button", { name: "Ubah data diri" }).waitFor({ timeout: 60_000 })
  ev.step("signed in as the test user")
  const sambutan = page.getByRole("dialog", { name: "Ceritakan tentang kamu" })
  await sambutan.waitFor({ timeout: 60_000 })
  await sambutan.getByRole("button", { name: "Tampilkan formasi untukku" }).click()
  await sambutan.waitFor({ state: "hidden", timeout: TIMEOUT })
  await page.waitForFunction(() => !document.querySelector("[inert]"), null, { timeout: TIMEOUT })
  ev.step("closed the first-visit profile panel with its defaults")
  await hasilCount(page)
}

// A tiny stored tryout (one question per subtest, option 1 scores 5) so tryout screens can be driven without Claude.
async function simpanTryoutUji(ev, userId, dibuat) {
  const soal = (subtes) =>
    JSON.stringify([
      {
        subtes,
        topik: "Uji",
        tanya: `Soal uji ${subtes}?`,
        gambar: "",
        pilihan: [5, 0, 0, 0, 0].map((nilai, i) => ({ teks: `Pilihan ${i + 1}`, nilai, alasan: `Alasan pilihan ${i + 1}.` })),
        bahas: "Pembahasan uji.",
        ...(subtes === "TWK" && { rujukan: [{ sumber: "uud-1945", bagian: "Pasal 24C ayat (1)" }, { sumber: "kbbi", bagian: "efektif" }] }),
      },
    ])
  const [{ id }] = await ev.db("insert into latihan (user_id, durasi_menit, dibuat) values ($1, 100, $2) returning id", [userId, dibuat])
  for (const [urutan, subtes] of ["TWK", "TIU", "TKP"].entries()) {
    await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah, soal) values ($1, $2, $3, 'Uji', 1, $4)", [id, urutan, subtes, soal(subtes)])
  }
  return id
}

// Opens "Sebaran 110 soal per aspek" in Latihan SKD and checks one card per subtest with every aspect.
async function bukaSebaran(page, ev, shot) {
  await page.getByRole("button", { name: "Sebaran 110 soal per aspek" }).click()
  for (const [nama, aspek] of [["Tes Wawasan Kebangsaan", 5], ["Tes Intelegensia Umum", 10], ["Tes Karakteristik Pribadi", 6]]) {
    const kartu = page.getByRole("region", { name: nama })
    await kartu.waitFor({ timeout: TIMEOUT })
    const n = await kartu.getByRole("listitem").count()
    expect(n === aspek, `${nama} lists ${n} aspects`)
  }
  await page.getByRole("region", { name: "Tes Intelegensia Umum" }).scrollIntoViewIfNeeded()
  ev.step("Sebaran shows a card per subtest with every aspect (5 / 10 / 6)")
  await ev.shot(shot)
  await page.getByRole("button", { name: "Sebaran 110 soal per aspek" }).click()
}

async function hasilCount(page) {
  const teks = page.getByText(/^Ada [\d.]+ formasi yang cocok/)
  await teks.waitFor({ timeout: 60_000 })
  return Number((await teks.innerText()).match(/Ada ([\d.]+)/)[1].replace(/\./g, ""))
}

async function countChanges(page, before) {
  const end = Date.now() + TIMEOUT
  for (;;) {
    const now = await hasilCount(page)
    if (now !== before) return now
    if (Date.now() > end) throw new Error(`result count stayed at ${before}`)
    await page.waitForTimeout(250)
  }
}

async function chip(page, group, option) {
  const tombol = page.getByRole("group", { name: group }).getByRole("button", { name: option, exact: true })
  await tombol.click()
  await page.waitForFunction((el) => el.getAttribute("aria-pressed") === "true", await tombol.elementHandle(), { timeout: TIMEOUT })
}

// Opens a section from the main navigation (sidebar on desktop, bottom bar on phones).
async function buka(page, name) {
  const link = page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name })
  await link.click()
  await page.waitForFunction((el) => el.getAttribute("aria-current") === "page", await link.elementHandle(), { timeout: TIMEOUT })
}

async function pick(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click()
  const cari = page.getByRole("combobox", { name: `Cari ${label.toLowerCase()}` })
  await cari.fill(option.toLowerCase())
  await page.getByRole("option", { name: option, exact: true }).click()
}

// Board strokes, as fractions of the board's box. `coret` drags the mouse; `pena` and `sentuh`
// send a pen with pressure and a finger through the DevTools protocol, which Playwright's mouse cannot.
async function coret(page, papan, titik) {
  const b = await papan.boundingBox()
  const xy = ([fx, fy]) => [b.x + fx * b.width, b.y + fy * b.height]
  await page.mouse.move(...xy(titik[0]))
  await page.mouse.down()
  for (const t of titik.slice(1)) await page.mouse.move(...xy(t), { steps: 8 })
  await page.mouse.up()
}

function langkah(titik, n = 8) {
  const out = [titik[0]]
  for (let i = 1; i < titik.length; i++) {
    for (let k = 1; k <= n; k++) out.push(titik[i - 1].map((v, j) => v + ((titik[i][j] - v) * k) / n))
  }
  return out
}

async function pena(cdp, papan, titik) {
  const b = await papan.boundingBox()
  const kirim = (type, [fx, fy, force]) =>
    cdp.send("Input.dispatchMouseEvent", {
      type, x: b.x + fx * b.width, y: b.y + fy * b.height, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen", force,
    })
  const jalur = langkah(titik)
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: b.x + jalur[0][0] * b.width, y: b.y + jalur[0][1] * b.height, pointerType: "pen" })
  await kirim("mousePressed", jalur[0])
  for (const t of jalur.slice(1)) await kirim("mouseMoved", t)
  await kirim("mouseReleased", jalur.at(-1))
}

async function sentuh(cdp, papan, titik) {
  const b = await papan.boundingBox()
  const p = ([fx, fy]) => ({ x: b.x + fx * b.width, y: b.y + fy * b.height })
  const jalur = langkah(titik)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p(jalur[0])] })
  for (const t of jalur.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p(t)] })
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}

/** Inked pixels on a board panel's drawing canvas, to prove strokes render and not only count. */
const bawahPanel = (panel) =>
  panel.locator("canvas").first().evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++
    return n
  })

/** Bounding box of the inked pixels on a board panel's drawing canvas, in CSS px from the canvas's top-left. */
const kotakTinta = (panel) =>
  panel.locator("canvas").first().evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data
    const s = c.width / c.clientWidth
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] === 0) continue
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
    }
    return { x0: x0 / s, y0: y0 / s, x1: x1 / s, y1: y1 / s, w: c.clientWidth, h: c.clientHeight }
  })

/** Two fingers on either side of the board's centre, spreading from `dari` to `ke` px apart. */
async function cubitCdp(cdp, papan, dari, ke) {
  const b = await papan.boundingBox()
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  const jari = (r) => [{ x: cx - r / 2, y: cy, id: 1 }, { x: cx + r / 2, y: cy, id: 2 }]
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: jari(dari) })
  for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: jari(dari + ((ke - dari) * i) / 10) })
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}

export const JOURNEYS = {
  "profil-first-visit": {
    feature: "profil",
    async run({ page, signIn, userId, ev }) {
      await page.goto(await signIn())
      const panel = page.getByRole("dialog", { name: "Ceritakan tentang kamu" })
      await panel.waitFor({ timeout: 60_000 })
      ev.step("first visit opens the profile panel by itself")
      await ev.shot("01-first-visit-panel")

      await panel.getByRole("textbox", { name: "Usia" }).fill("29")
      await panel.getByRole("group", { name: "Provinsi penempatan" }).getByRole("button", { name: "Bali", exact: true }).click()
      await panel.getByRole("radiogroup", { name: "Yang paling penting" }).getByRole("radio", { name: /Dekat rumah/ }).click()
      ev.step("set age 29, added Bali, chose 'Dekat rumah'")
      await ev.shot("02-filled")

      await panel.getByRole("button", { name: "Tampilkan formasi untukku" }).click()
      await panel.waitFor({ state: "hidden", timeout: TIMEOUT })
      const hero = page.getByText(/^Untuk lulusan/)
      await hero.waitFor({ timeout: TIMEOUT })
      const heroTeks = await hero.innerText()
      expect(/usia 29 tahun/.test(heroTeks), `hero does not show the new age: ${heroTeks}`)
      expect(/Bali/.test(heroTeks), `hero does not show Bali: ${heroTeks}`)
      expect(/dekat rumah/.test(heroTeks), `hero does not show the priority: ${heroTeks}`)
      ev.step(`hero reads: ${heroTeks}`)
      await ev.shot("03-after-close")

      await page.waitForTimeout(1500)
      const [row] = await ev.db("select data from profil where user_id = $1", [userId])
      expect(row, "no profil row was saved for the test user")
      expect(row.data.usia === 29, `stored usia is ${row.data.usia}`)
      expect(row.data.provinsi.includes("Bali"), `stored provinsi is ${row.data.provinsi}`)
      expect(row.data.sudahDiisi === true, "stored sudahDiisi is not true")
      expect(row.data.bobot.penempatan === 60, `stored bobot is ${JSON.stringify(row.data.bobot)}`)
      ev.save("04-db-profil", row.data)
      ev.step("profil row stored with usia 29, Bali, bobot penempatan 60")

      await page.reload()
      await page.getByText(/^Untuk lulusan/).waitFor({ timeout: 60_000 })
      expect(/usia 29 tahun/.test(await page.getByText(/^Untuk lulusan/).innerText()), "age lost after reload")
      await page.waitForTimeout(1000)
      expect(!(await panel.isVisible()), "the first-visit panel opened again after reload")
      ev.step("after reload the panel stays closed and the profile is kept")
      await ev.shot("05-after-reload")
    },
  },

  "cari-formasi": {
    feature: "cari-formasi",
    async run({ page, signIn, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      const awal = await hasilCount(page)
      ev.step(`baseline: ${awal} formasi for the default profile`)

      await chip(page, "Jalur", "CPNS")
      const pppk = await countChanges(page, awal)
      expect(pppk < awal, `Jalur CPNS gave ${pppk} of ${awal}`)
      ev.step(`Jalur chip "CPNS" above the search: ${pppk} formasi`)
      await ev.shot("00-jalur-chip")
      await chip(page, "Jalur", "Semua jalur")
      await countChanges(page, pppk)

      await page.getByRole("searchbox", { name: "Cari formasi" }).fill("pranata komputer")
      const setelahCari = await countChanges(page, awal)
      expect(setelahCari > 0 && setelahCari < awal, `search gave ${setelahCari}`)
      const judul = await page.getByRole("heading", { level: 3 }).first().innerText()
      expect(/pranata komputer/i.test(judul), `first card is "${judul}"`)
      ev.step(`search "pranata komputer": ${setelahCari} formasi, first "${judul}"`)
      await ev.shot("01-search")

      await pick(page, "Lokasi", "Jawa Timur")
      const setelahLokasi = await countChanges(page, setelahCari)
      expect(setelahLokasi > 0 && setelahLokasi < setelahCari, `Lokasi Jawa Timur gave ${setelahLokasi}`)
      expect(
        (await page.getByRole("combobox", { name: "Lokasi", exact: true }).innerText()).includes("Jawa Timur"),
        "Lokasi trigger does not show Jawa Timur",
      )
      ev.step(`Lokasi = Jawa Timur via the searchable select: ${setelahLokasi} formasi`)
      await ev.shot("02-lokasi")

      await page.getByRole("button", { name: /Filter lainnya/ }).click()
      await page.getByRole("checkbox", { name: "Hanya yang menerima jurusanku" }).click()
      const semuaJurusan = await countChanges(page, setelahLokasi)
      expect(semuaJurusan > setelahLokasi, `unticking the jurusan filter gave ${semuaJurusan}`)
      ev.step(`unticked 'Hanya yang menerima jurusanku': ${semuaJurusan} formasi`)
      await ev.shot("03-all-majors")

      await page.getByRole("searchbox", { name: "Cari formasi" }).fill("zzzz tidak ada")
      await page.getByText("Belum ada formasi yang cocok").waitFor({ timeout: TIMEOUT })
      ev.step("a query with no match shows the empty state")
      await ev.shot("04-empty")
    },
  },

  "detail-formasi": {
    feature: "detail-formasi",
    async run({ page, signIn, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      const denganPelamar = page.getByText(/^[\d.]+ orang sudah submit di instansi ini/)
      await denganPelamar.first().waitFor({ timeout: TIMEOUT })
      ev.step(`${await denganPelamar.count()} cards show submitted BKN applicants for their instansi, e.g. "${(await denganPelamar.first().innerText()).trim()}"`)
      const kartu = page.getByRole("button", { name: /Lihat selengkapnya/ }).first()
      const judul = (await page.getByRole("heading", { level: 3 }).first().innerText()).trim()
      await kartu.click()
      const panel = page.getByRole("dialog", { name: judul })
      await panel.waitFor({ timeout: TIMEOUT })
      ev.step(`opened the detail panel for "${judul}"`)
      await panel.getByText("Kenapa dinilai begitu?").waitFor({ timeout: TIMEOUT })
      await panel.getByRole("heading", { name: /Dokumen yang perlu disiapkan \(\d+\)/ }).waitFor({ timeout: TIMEOUT })
      const dokumen = await panel.getByRole("heading", { name: /Dokumen yang perlu disiapkan/ }).innerText()
      ev.step(`panel shows the score reasons and "${dokumen}"`)
      const catatan = panel.getByText(/Saingan (menggabungkan|diperkirakan)/)
      await catatan.waitFor({ timeout: TIMEOUT })
      const isiCatatan = (await catatan.innerText()).trim()
      const [, submit, kursi] = isiCatatan.match(/sudah submit di instansi ini: ([\d.]+) orang untuk ([\d.]+) kursi/) ?? []
      const rasio = (await panel.getByText(/orang submit per kursi di instansi/).innerText()).match(/([\d.,]+) orang submit per kursi/)?.[1]
      const angka = (t) => Number(t.replaceAll(".", "").replace(",", "."))
      expect(submit && rasio && Math.abs(angka(submit) / angka(kursi) - angka(rasio)) <= 0.5, `ratio ${rasio} is not submitted ${submit} / seats ${kursi}: ${isiCatatan}`)
      ev.step(`competition note: "${isiCatatan}" and the ratio ${rasio} is submitted applicants per seat`)
      const fakta = panel.getByText("Pelamar di instansi ini", { exact: true })
      await fakta.waitFor({ timeout: TIMEOUT })
      ev.step(`panel fact: "${(await fakta.locator("..").innerText()).replace(/\s+/g, " ").trim()}"`)
      await ev.shot("01-detail")

      await panel.getByRole("button", { name: "Tutup" }).click()
      await panel.waitFor({ state: "hidden", timeout: TIMEOUT })
      ev.step("the close button closes it")
      await ev.shot("02-closed")
    },
  },

  pilihanku: {
    feature: "pilihanku",
    async run({ page, signIn, userId, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      const hati = page.getByRole("button", { name: /^Simpan / }).first()
      const nama = (await hati.getAttribute("aria-label")).replace(/^Simpan /, "")
      await hati.click()
      await page.waitForFunction((el) => el.getAttribute("aria-pressed") === "true", await hati.elementHandle(), { timeout: TIMEOUT })
      ev.step(`saved "${nama}" with its heart`)
      await ev.shot("01-saved")

      await buka(page, /Pilihanku/)
      expect(new URL(page.url()).searchParams.get("bagian") === "pilihanku", `URL after opening Pilihanku: ${page.url()}`)
      const catatan = page.getByRole("textbox", { name: `Catatanku untuk ${nama}` })
      await catatan.waitFor({ timeout: TIMEOUT })
      await catatan.fill("catatan dari verifikasi")
      await page.waitForTimeout(1500)
      const rows = await ev.db("select formasi_id, catatan from shortlist where user_id = $1", [userId])
      expect(rows.length === 1 && rows[0].catatan === "catatan dari verifikasi", `stored shortlist: ${JSON.stringify(rows)}`)
      ev.save("02-db-shortlist", rows)
      ev.step("note typed in Pilihanku is stored")

      await page.reload()
      const lagi = page.getByRole("textbox", { name: `Catatanku untuk ${nama}` })
      await lagi.waitFor({ timeout: 60_000 })
      expect((await lagi.inputValue()) === "catatan dari verifikasi", "note lost after reload")
      ev.step("reload stays on Pilihanku (?bagian=pilihanku) and the note survives")
      await ev.shot("03-after-reload")

      await page.getByRole("button", { name: "Hapus", exact: true }).click()
      await page.getByText("Belum ada pilihan tersimpan").waitFor({ timeout: TIMEOUT })
      await page.waitForTimeout(800)
      const sisa = await ev.db("select count(*)::int as n from shortlist where user_id = $1", [userId])
      expect(sisa[0].n === 0, `shortlist rows left: ${sisa[0].n}`)
      ev.step("Hapus empties Pilihanku and removes the row")
      await ev.shot("04-removed")

      await page.goBack()
      await page.getByRole("heading", { level: 1, name: "Cari formasi" }).waitFor({ timeout: TIMEOUT })
      ev.step("the back button returns to Cari formasi")
    },
  },

  akreditasi: {
    feature: "akreditasi",
    async run({ page, signIn, userId, ev }) {
      await page.goto(await signIn())
      const panel = page.getByRole("dialog", { name: "Ceritakan tentang kamu" })
      await panel.waitFor({ timeout: 60_000 })
      for (const [label, opsi] of [["Perguruan tinggi", "A / Unggul"], ["Program studi", "B / Baik Sekali"]]) {
        await panel.getByRole("combobox", { name: label, exact: true }).click()
        await page.getByRole("option", { name: opsi, exact: true }).click()
      }
      await panel.getByRole("textbox", { name: "IPK" }).fill("2,80")
      ev.step("profile: campus A / Unggul, prodi B / Baik Sekali, IPK 2,80, not cum laude")
      await ev.shot("01-profil-akreditasi")
      await panel.getByRole("button", { name: "Tampilkan formasi untukku" }).click()
      await panel.waitFor({ state: "hidden", timeout: TIMEOUT })
      await page.waitForFunction(() => !document.querySelector("[inert]"), null, { timeout: TIMEOUT })
      const hero = await page.getByText(/^Untuk lulusan/).innerText()
      expect(/akreditasi kampus A, prodi B, IPK 2,80/.test(hero), `hero does not show the akreditasi and IPK: ${hero}`)
      ev.step(`hero reads: ${hero}`)

      await page.waitForTimeout(1500)
      const [row] = await ev.db("select data from profil where user_id = $1", [userId])
      const ak = row?.data?.akreditasi
      expect(ak?.pt === "unggul" && ak?.prodi === "baik-sekali" && ak?.cumlaude === false, `stored akreditasi: ${JSON.stringify(ak)}`)
      expect(row.data.ipk === 2.8, `stored ipk: ${row.data.ipk}`)
      ev.save("02-db-profil", row.data)
      ev.step("profil row stores pt unggul, prodi baik-sekali, ipk 2.8, cumlaude false")

      const kartu = await page.getByRole("article").first().innerText()
      expect(/IPK min\. [\d,]+/.test(kartu), `first card shows no announcement minimum: ${kartu}`)
      ev.step(`first card shows the announcement minimum: ${kartu.match(/Akreditasi[^\n]*/)?.[0]}`)
      await ev.shot("03-card-pengumuman")

      const awal = await hasilCount(page)
      await page.getByRole("button", { name: /Filter lainnya/ }).click()
      const filterAk = page.getByRole("checkbox", { name: "Sembunyikan yang syarat akreditasi atau IPK-nya tidak terpenuhi" })
      await filterAk.click()
      const tanpaFilter = await countChanges(page, awal)
      expect(tanpaFilter > awal, `unticking the akreditasi/IPK filter gave ${tanpaFilter} from ${awal}`)
      ev.step(`IPK 2,80 hid ${tanpaFilter - awal} formasi whose announcement asks for more; unticked it shows ${tanpaFilter}`)
      await ev.shot("04-ipk-filter-off")
      await filterAk.click()
      await countChanges(page, tanpaFilter)

      await page.getByRole("checkbox", { name: "Hanya yang menerima jurusanku" }).click()
      const semua = await countChanges(page, awal)
      await chip(page, "Jenis formasi", "Lulusan Terbaik")
      await page.getByText("Belum ada formasi yang cocok").waitFor({ timeout: TIMEOUT })
      ev.step(`all majors (${semua}) then Jenis = Lulusan Terbaik: none left, since prodi B fails A/Unggul`)
      await ev.shot("05-lulusan-terbaik-hidden")

      await filterAk.click()
      const terbaik = await hasilCount(page)
      expect(terbaik > 0, "unticking the akreditasi filter shows nothing")
      const teks = await page.getByRole("article").first().innerText()
      expect(/A \/ Unggul \+ cum laude/.test(teks), `card does not show the A/Unggul rule: ${teks}`)
      expect(/Akreditasi atau predikat lulusmu belum memenuhi/.test(teks), "card has no akreditasi warning")
      ev.step(`unticked the akreditasi filter: ${terbaik} Lulusan Terbaik formasi, each flagged`)
      await ev.shot("06-lulusan-terbaik-flagged")

      const judul = (await page.getByRole("heading", { level: 3 }).first().innerText()).trim()
      await page.getByRole("button", { name: /Lihat selengkapnya/ }).first().click()
      const detail = page.getByRole("dialog", { name: judul })
      await detail.getByRole("heading", { name: "Syarat akreditasi & IPK" }).waitFor({ timeout: TIMEOUT })
      const isi = await detail.innerText()
      expect(/belum memenuhi/.test(isi), "detail panel does not judge the akreditasi")
      expect(/Pengumuman resmi/.test(isi), "detail panel has no link to the announcement")
      ev.step("detail panel lists the announcement's rule with its quote, says 'belum memenuhi' and links the announcement")
      await ev.shot("07-detail")

      await page.reload()
      await page.getByText(/^Untuk lulusan/).waitFor({ timeout: 60_000 })
      expect(/akreditasi kampus A, prodi B/.test(await page.getByText(/^Untuk lulusan/).innerText()), "akreditasi lost after reload")
      ev.step("akreditasi survives a reload")
    },
  },

  "tanya-ai": {
    feature: "tanya-ai",
    costsMoney: true,
    async run({ page, signIn, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      await page.getByRole("button", { name: "Tanya AI", exact: true }).click()
      const panel = page.getByRole("dialog", { name: /Tanya AI/ })
      await panel.waitFor({ timeout: TIMEOUT })
      await ev.shot("01-empty")
      await panel.getByRole("button", { name: /Carikan 5 formasi/ }).click()
      ev.step("asked the starter question 'Carikan 5 formasi dengan peluang terbaik…'")
      const log = panel.getByRole("log", { name: "Percakapan dengan AI" })
      await log.getByText(/^Mencari formasi/).first().waitFor({ timeout: 120_000 })
      ev.step(`AI searched: ${await log.getByText(/^Mencari formasi/).first().innerText()}`)
      const hati = log.getByRole("button", { name: /^Simpan / })
      await hati.first().waitFor({ timeout: 240_000 })
      await panel.getByRole("button", { name: "Kirim" }).waitFor({ timeout: 240_000 })
      const n = await hati.count()
      expect(n >= 1, "no formasi cards in the chat")
      const kartu = await log.getByRole("article").count()
      const lanjutan = (await log.getByRole("button").count()) - 2 * kartu
      ev.step(`${n} formasi cards and ${lanjutan} follow-up buttons in the chat`)
      await ev.shot("02-answer")
      await hati.first().click()
      await page.waitForFunction((el) => el.getAttribute("aria-pressed") === "true", await hati.first().elementHandle(), { timeout: TIMEOUT })
      ev.step("saved the first card from inside the chat")
      await log.getByRole("button", { name: /Lihat selengkapnya/ }).first().click()
      await panel.waitFor({ state: "hidden", timeout: TIMEOUT })
      await page.getByText("Kenapa dinilai begitu?").waitFor({ timeout: TIMEOUT })
      ev.step("'Lihat selengkapnya' on a chat card opens its detail panel")
      await page.getByRole("button", { name: "Minta pendapat AI" }).click()
      await panel.waitFor({ timeout: TIMEOUT })
      expect((await hati.count()) === n, "the conversation was lost when reopening the chat")
      ev.step("reopening the chat from the detail panel keeps the conversation")
      await ev.shot("03-reopened")
    },
  },

  "tanya-ai-sumber": {
    feature: "tanya-ai",
    costsMoney: true,
    async run({ page, signIn, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      await page.getByRole("button", { name: "Tanya AI", exact: true }).click()
      const panel = page.getByRole("dialog", { name: /Tanya AI/ })
      await panel.waitFor({ timeout: TIMEOUT })
      await panel
        .getByRole("textbox", { name: "Pertanyaan untuk AI" })
        .fill("Di mana alamat kantor Balai Besar Perbenihan dan Perlindungan Tanaman Perkebunan Surabaya?")
      await panel.getByRole("button", { name: "Kirim" }).click()
      ev.step("asked for the office address of BBPPTP Surabaya, which the formasi data does not contain")
      const log = panel.getByRole("log", { name: "Percakapan dengan AI" })
      await log.getByText(/^Mencari di internet/).first().waitFor({ timeout: 120_000 })
      ev.step(`AI searched the web: ${await log.getByText(/^Mencari di internet/).first().innerText()}`)
      await panel.getByRole("button", { name: "Kirim" }).waitFor({ timeout: 240_000 })
      // Only the answer's own text counts; follow-up buttons can mention Jombang too.
      const jawaban = (await log.getByRole("paragraph").allInnerTexts()).filter((t) => !t.startsWith("Mencari")).join("\n")
      expect(/Jombang/i.test(jawaban), `answer does not name Jombang: ${jawaban.slice(-800)}`)
      expect(!/setahuku|dugaanku/i.test(jawaban), "answer still uses 'setahuku' or 'dugaanku'")
      const sumber = log.getByRole("region", { name: "Sumber" }).getByRole("link")
      expect((await sumber.count()) >= 1, "no source links under the answer")
      ev.step(`answer names Jombang and cites ${await sumber.count()} source(s), first ${await sumber.first().getAttribute("href")}`)
      await ev.shot("01-sumber")
    },
  },

  "rekomendasi-ai": {
    feature: "rekomendasi-ai",
    costsMoney: true,
    async run({ page, signIn, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Rekomendasi AI/)
      await page.getByRole("radiogroup", { name: "Jumlah pilihan" }).getByRole("radio", { name: "10" }).click()
      await page.getByRole("button", { name: /Pilihkan 10 terbaik/ }).click()
      ev.step("asked Claude for 10 recommendations")
      await page.getByText("Kata AI").waitFor({ timeout: 240_000 })
      const n = await page.getByRole("button", { name: /^Simpan / }).count()
      expect(n === 10, `got ${n} recommendations`)
      ev.step(`${n} recommendations listed`)
      await ev.shot("01-rekomendasi")
    },
  },
  seluler: {
    feature: "navigasi",
    viewport: { width: 390, height: 844 },
    async run({ page, signIn, userId, ev }) {
      await simpanTryoutUji(ev, userId, "2026-12-01T03:00:00Z")
      await signInAndDismiss({ page, signIn, ev })
      const nav = page.getByRole("navigation", { name: "Navigasi utama" })
      expect((await nav.getByRole("link").count()) === 4, "the phone bar should hold the four sections")
      const tengah = nav.getByRole("button", { name: "Tanya AI" })
      await tengah.waitFor({ timeout: TIMEOUT })
      const kotak = await tengah.boundingBox()
      const bar = await nav.boundingBox()
      expect(kotak.y < bar.y, "the center action should rise above the floating bar")
      const sisi = await nav.evaluate((el) => {
        const r = el.parentElement.getBoundingClientRect()
        return { kiri: r.left, kanan: innerWidth - r.right, bawah: innerHeight - r.bottom }
      })
      expect(sisi.kiri >= 8 && sisi.kanan >= 8 && sisi.bawah >= 8, `the bar should float off the edges: ${JSON.stringify(sisi)}`)
      ev.step(`floating bar ${JSON.stringify(sisi)} from the edges, center "Tanya AI" raised above it`)
      await ev.shot("01-cari")

      await tengah.click()
      const ai = page.getByRole("dialog", { name: /Tanya AI/ })
      await ai.waitFor({ timeout: TIMEOUT })
      await page.keyboard.press("Escape")
      await ai.waitFor({ state: "hidden", timeout: TIMEOUT })
      ev.step("the center button opens Tanya AI")

      await buka(page, "Latihan SKD")
      await bukaSebaran(page, ev, "01b-sebaran")
      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Mulai" }).click()
      await page.getByRole("button", { name: "Mulai tryout" }).click()
      await page.getByRole("timer", { name: "Sisa waktu" }).waitFor({ timeout: TIMEOUT })
      expect(!(await page.getByRole("navigation", { name: "Nomor soal" }).isVisible()), "the number grid should not sit inline on a phone")
      const pindah = await page.getByRole("button", { name: "Soal 1 / 3" }).boundingBox()
      const atasBar = (await page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("button", { name: "Tanya AI" }).boundingBox()).y
      expect(pindah.y + pindah.height <= atasBar, `the question switcher (bottom ${pindah.y + pindah.height}) should sit above the floating bar (${atasBar})`)
      await page.mouse.wheel(0, 400)
      await page.waitForTimeout(300)
      const waktu = await page.getByRole("timer", { name: "Sisa waktu" }).boundingBox()
      const kepala = await page.locator("header").first().boundingBox()
      expect(waktu.y >= kepala.y + kepala.height, "the timer should stay below the phone header when scrolled")
      ev.step("the question switcher floats above the bar and the timer stays below the header while scrolling")
      await ev.shot("02b-gulir")
      await ev.shot("02-soal")
      await page.getByRole("button", { name: "Soal 1 / 3" }).click()
      const lembar = page.getByRole("dialog", { name: "Nomor soal" })
      await lembar.waitFor({ timeout: TIMEOUT })
      await page.waitForTimeout(400)
      await ev.shot("03-lembar-nomor")
      await lembar.getByRole("button", { name: "Soal 3" }).click()
      await lembar.waitFor({ state: "hidden", timeout: TIMEOUT })
      await page.getByRole("article", { name: "Soal 3" }).waitFor({ timeout: TIMEOUT })
      ev.step("on a phone the numbers open in a bottom sheet; picking Soal 3 closes it and shows that question")
    },
  },

  "latihan-konfirmasi": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      for (const dibuat of ["2026-12-01T03:00:00Z", "2026-12-01T04:00:00Z"]) await simpanTryoutUji(ev, userId, dibuat)
      ev.step("stored two 3-question tryouts for the test user")

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      const [snap] = await ev.db("select per, total_pelamar, total_submit from pelamar_snapshot order by waktu desc limit 1")
      const kotak = page.getByText(/sudah submit lamaran CPNS 2026/)
      await kotak.waitFor({ timeout: TIMEOUT })
      const isiKotak = await kotak.innerText()
      expect(isiKotak.includes(snap.per) && isiKotak.includes(snap.total_pelamar.toLocaleString("id-ID")) && isiKotak.includes(snap.total_submit.toLocaleString("id-ID")), `competition box does not show the latest snapshot: ${isiKotak}`)
      ev.step(`competition box reads the latest BKN snapshot from the database: ${snap.per}, ${snap.total_submit} submitted of ${snap.total_pelamar} applicants`)
      await bukaSebaran(page, ev, "00-sebaran")
      const riwayat = page.getByRole("region", { name: "Riwayat tryout" })
      const hapus = riwayat.getByRole("button", { name: /^Hapus tryout/ })
      await hapus.first().waitFor({ timeout: TIMEOUT })
      expect((await hapus.count()) === 2, "expected two tryouts in the history")

      await hapus.first().click()
      const tanyaHapus = page.getByRole("alertdialog", { name: /^Hapus tryout/ })
      await tanyaHapus.waitFor({ timeout: TIMEOUT })
      await ev.shot("01-hapus-dialog")
      await tanyaHapus.getByRole("button", { name: "Batal" }).click()
      await tanyaHapus.waitFor({ state: "hidden", timeout: TIMEOUT })
      expect((await hapus.count()) === 2, "Batal still deleted the tryout")
      ev.step("Hapus opens the in-app dialog; Batal keeps both tryouts")

      await hapus.first().click()
      const dihapus = page.waitForResponse((r) => r.request().method() === "DELETE" && r.url().includes("/api/latihan/"))
      await tanyaHapus.getByRole("button", { name: "Hapus" }).click()
      expect((await dihapus).ok(), "DELETE /api/latihan failed")
      await page.waitForFunction(() => document.querySelectorAll('[aria-label^="Hapus tryout"]').length === 1, null, { timeout: TIMEOUT })
      const [{ n }] = await ev.db("select count(*)::int as n from latihan where user_id = $1", [userId])
      expect(n === 1, `${n} tryouts left in the database`)
      ev.step("confirming Hapus deletes it from the list and the database")

      await riwayat.getByRole("button", { name: "Mulai" }).click()
      await page.getByRole("button", { name: "Mulai tryout" }).click()
      await page.getByRole("timer", { name: "Sisa waktu" }).waitFor({ timeout: TIMEOUT })
      await page.getByRole("button", { name: "Akhiri dan nilai" }).click()
      const tanyaAkhiri = page.getByRole("alertdialog", { name: "Akhiri tryout sekarang?" })
      await tanyaAkhiri.getByText(/Masih ada 3 soal kosong/).waitFor({ timeout: TIMEOUT })
      await ev.shot("02-akhiri-dialog")
      await page.keyboard.press("Escape")
      await tanyaAkhiri.waitFor({ state: "hidden", timeout: TIMEOUT })
      expect(await page.getByRole("timer", { name: "Sisa waktu" }).isVisible(), "Escape ended the tryout")
      ev.step("Akhiri dan nilai with blanks asks in-app; Escape keeps the tryout running")

      await page.getByRole("button", { name: "Akhiri dan nilai" }).click()
      await tanyaAkhiri.getByRole("button", { name: "Akhiri dan nilai" }).click()
      await page.getByRole("region", { name: "Hasil tryout" }).waitFor({ timeout: TIMEOUT })
      ev.step("confirming scores the tryout")
      await ev.shot("03-hasil")

      // Retry: same questions, a second attempt, and both results kept.
      await page.getByRole("button", { name: "Ulangi tryout" }).click()
      const tanyaUlang = page.getByRole("alertdialog", { name: "Mulai percobaan ke-2?" })
      await tanyaUlang.getByRole("button", { name: "Mulai ulang" }).click()
      await page.getByText(/Percobaan ke-2/).waitFor({ timeout: TIMEOUT })
      expect(await page.getByText("0 dari 3 dijawab").isVisible(), "the retry did not start empty")
      ev.step("Ulangi tryout asks in-app, then starts attempt 2 with the same questions and no answers")

      await page.getByRole("article", { name: "Soal 1" }).getByText("Pilihan 1").click()
      await page.getByText("1 dari 3 dijawab · tersimpan").waitFor({ timeout: TIMEOUT })
      await page.getByRole("button", { name: "Akhiri dan nilai" }).click()
      await tanyaAkhiri.getByRole("button", { name: "Akhiri dan nilai" }).click()
      const riwayatPercobaan = page.getByRole("region", { name: "Riwayat percobaan" })
      await riwayatPercobaan.waitFor({ timeout: TIMEOUT })
      const baris = riwayatPercobaan.getByRole("button", { name: /^Percobaan ke-/ })
      expect((await baris.count()) === 2, "expected two attempts in the history")
      expect(await riwayatPercobaan.getByText("+5").isVisible(), "attempt 2 should show +5 over attempt 1")
      expect((await baris.nth(1).getAttribute("aria-pressed")) === "true", "the newest attempt should be shown first")
      ev.step("after attempt 2 the history lists both attempts, attempt 2 is +5 and shown")
      await ev.shot("04-riwayat-percobaan")

      await baris.first().click()
      await page.getByText("Nilai total · percobaan ke-1").waitFor({ timeout: TIMEOUT })
      expect(await page.getByRole("article", { name: "Soal 1" }).getByText("Tidak dijawab").isVisible(), "attempt 1 should show its own blank answer")
      ev.step("picking attempt 1 shows its own score and answers")

      const percobaan = await ev.db(
        "select p.ke, p.skor is not null as dinilai from latihan_percobaan p join latihan l on l.id = p.latihan_id where l.user_id = $1 order by p.ke",
        [userId],
      )
      expect(percobaan.length === 2 && percobaan.every((x) => x.dinilai), `stored attempts: ${JSON.stringify(percobaan)}`)
      await page.reload()
      await page.getByRole("region", { name: "Riwayat tryout" }).getByText(/2 percobaan · terbaik 5/).waitFor({ timeout: TIMEOUT })
      ev.step("both attempts are stored and the history list shows 2 percobaan · terbaik 5 after a reload")
      await ev.shot("05-daftar")
    },
  },

  "latihan-harian": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      // Scored first attempts on the last three WIB days: TWK 70, 85, 95 and TIU 90 yesterday. TKP never.
      const hari = (mundur) => new Date(Date.now() - mundur * 86_400_000).toISOString()
      const skor = (subtes, nilai, soal) => ({ subtes, soal, dijawab: soal, nilai, maks: soal * 5, ambang: 0, lulus: true })
      for (const [mundur, subtes, nilai, soal] of [[3, "TWK", 70, 30], [2, "TWK", 85, 30], [1, "TWK", 95, 30], [1, "TIU", 90, 35]]) {
        const [{ id }] = await ev.db("insert into latihan (user_id, durasi_menit, dibuat) values ($1, 27, $2) returning id", [userId, hari(mundur)])
        await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah, soal) values ($1, 0, $2, 'Uji', 1, '[]')", [id, subtes])
        await ev.db("insert into latihan_percobaan (latihan_id, ke, mulai, selesai, skor) values ($1, 1, $2, $2, $3)", [id, hari(mundur), JSON.stringify([skor(subtes, nilai, soal)])])
      }
      const [{ id: baru }] = await ev.db("insert into latihan (user_id, durasi_menit) values ($1, 27) returning id", [userId])
      await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah) values ($1, 0, 'TWK', 'Uji', 1)", [baru])
      ev.step("stored scored one-subtes tryouts: TWK 70, 85, 95 on the last three days, TIU 90 yesterday, plus an unstarted TWK today")

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      const progres = page.getByRole("region", { name: "Progres harian" })
      await progres.waitFor({ timeout: TIMEOUT })
      await progres.getByText("3 hari berturut-turut").waitFor({ timeout: TIMEOUT })
      const twk = progres.getByRole("article", { name: "Progres TWK" })
      await twk.getByText(/naik 10 dari/).waitFor({ timeout: TIMEOUT })
      expect((await twk.locator("circle").count()) === 3, "TWK chart should have three points")
      expect(/95\s*\/ 150/.test(await twk.innerText()), "TWK shows 95 / 150")
      const tkp = progres.getByRole("article", { name: "Progres TKP" })
      await tkp.getByText("Belum ada nilai TKP.", { exact: false }).waitFor({ timeout: TIMEOUT })
      await tkp.getByText("Saran hari ini").waitFor({ timeout: TIMEOUT })
      expect((await progres.getByText("Saran hari ini").count()) === 1, "only one subtes is suggested")
      ev.step("Progres harian shows a 3-day streak, TWK 95 / 150 up 10, TIU from yesterday, and TKP suggested for today")
      await progres.scrollIntoViewIfNeeded()
      await ev.shot("01-progres")

      const box = await twk.locator("svg[role=img]").boundingBox()
      await page.mouse.move(box.x + 4, box.y + box.height / 2)
      expect(/70\s*\/ 150/.test(await twk.innerText()), "hovering the first day shows 70")
      ev.step("hovering the chart's first day shows that day's score, 70")
      await ev.shot("02-hover")
      await page.mouse.move(0, 0)

      const riwayat = page.getByRole("region", { name: "Riwayat tryout" })
      const grupTwk = riwayat.getByRole("region", { name: "Latihan TWK" })
      const namaTwk = () => grupTwk.getByText(/^Latihan TWK ke-\d$/).allInnerTexts()
      expect((await namaTwk()).join() === "Latihan TWK ke-4,Latihan TWK ke-3,Latihan TWK ke-2", `TWK group lists ${await namaTwk()}`)
      expect((await riwayat.getByRole("region", { name: "Latihan TIU" }).getByText(/^Latihan TIU ke-1$/).count()) === 1, "TIU group has its own ke-1")
      expect((await riwayat.getByRole("region", { name: "Tryout SKD lengkap" }).count()) === 0, "no empty SKD group")
      ev.step("history groups tryouts by type, newest first, and shows the 3 newest of 4 TWK: ke-4, ke-3, ke-2")
      const saring = riwayat.getByRole("group", { name: "Saring riwayat" })
      const chip = (n) => saring.getByRole("button", { name: n })
      const chips = (await saring.getByRole("button").allInnerTexts()).map((x) => x.replace(/\s+/g, " "))
      expect(chips.join() === "Semua 5,TWK 4,TIU 1,Belum selesai 1", `filter chips: ${chips.join()}`)
      await riwayat.scrollIntoViewIfNeeded()
      await ev.shot("03-riwayat")
      await grupTwk.getByRole("button", { name: "Tampilkan semua 4 latihan TWK" }).click()
      expect((await namaTwk()).length === 4, "Tampilkan semua shows all 4 TWK")
      ev.step("Tampilkan semua 4 latihan TWK reveals ke-1")
      await chip(/^TIU/).click()
      expect((await chip(/^TIU/).getAttribute("aria-pressed")) === "true", "TIU chip pressed")
      expect((await grupTwk.count()) === 0 && (await riwayat.getByRole("region", { name: "Latihan TIU" }).count()) === 1, "TIU filter shows only TIU")
      await chip(/^Belum selesai/).click()
      const belum = await riwayat.getByText(/^Latihan T.. ke-\d$/).allInnerTexts()
      expect(belum.join() === "Latihan TWK ke-4", `Belum selesai lists ${belum.join()}`)
      ev.step("chips filter to TIU only, then to the one unfinished tryout, which keeps its number ke-4")
      await ev.shot("04-belum-selesai")
      await chip(/^Semua/).click()

      let kiriman = null
      await page.route("**/api/latihan", (route) => {
        if (route.request().method() !== "POST") return route.fallback()
        kiriman = route.request().postDataJSON()
        return route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "jatah uji" }) })
      })
      await tkp.getByRole("button", { name: "Latihan TKP" }).click()
      await page.getByRole("alert").getByText("Tryout gagal dibuat: jatah uji").waitFor({ timeout: TIMEOUT })
      expect(kiriman?.cakupan === "TKP", `POST body was ${JSON.stringify(kiriman)}`)
      ev.step("Latihan TKP asks the server for a TKP-only tryout (request stubbed so no AI runs)")
    },
  },

  "latihan-aspek": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      // A TIU tryout: Verbal: silogisme (3 questions) then Numerik: deret angka (4). The first option is always right.
      const soal = (topik, n) =>
        JSON.stringify(Array.from({ length: n }, (_, i) => ({
          subtes: "TIU", topik, tanya: `${topik} soal ${i + 1}?`, gambar: "", bahas: "Pembahasan uji.",
          pilihan: [5, 0, 0, 0, 0].map((nilai, k) => ({ teks: `Pilihan ${k + 1}`, nilai })),
        })))
      const [{ id }] = await ev.db("insert into latihan (user_id, durasi_menit) values ($1, 32) returning id", [userId])
      await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah, soal) values ($1, 0, 'TIU', 'Verbal: silogisme', 3, $2), ($1, 1, 'TIU', 'Numerik: deret angka', 4, $3)", [id, soal("Verbal: silogisme", 3), soal("Numerik: deret angka", 4)])
      const skor = (nilai) => JSON.stringify([{ subtes: "TIU", soal: 7, dijawab: 7, nilai, maks: 35, ambang: 16, lulus: nilai >= 16 }])
      // Attempt 1: silogisme 3/3, deret 1/4 (one blank). Attempt 2 (a retry, so not counted): deret misses only its 2nd question.
      await ev.db("insert into latihan_percobaan (latihan_id, ke, mulai, selesai, jawaban, skor) values ($1, 1, now(), now(), $2, $3), ($1, 2, now(), now(), $4, $5)", [
        id, JSON.stringify({ "0:0": 0, "0:1": 0, "0:2": 0, "1:0": 0, "1:1": 1, "1:2": 2 }), skor(20),
        JSON.stringify({ "0:0": 0, "0:1": 0, "0:2": 0, "1:0": 0, "1:1": 3, "1:2": 0, "1:3": 0 }), skor(30),
      ])
      ev.step("stored a TIU tryout: attempt 1 has silogisme 3/3 and deret angka 1/4; retry attempt 2 misses only deret question 2")

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      const lemah = page.getByRole("region", { name: "Aspek terlemah" })
      await lemah.waitFor({ timeout: TIMEOUT })
      const baris = (await lemah.getByRole("listitem").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim())
      expect(baris.length === 1 && /deret angka.*1\/4 benar · 25%/.test(baris[0]), `weakest list: ${baris.join(" | ")}`)
      ev.step("Aspek terlemah lists deret angka at 1/4 benar · 25% from attempt 1 only, and leaves out silogisme at 3/3")
      await lemah.scrollIntoViewIfNeeded()
      await ev.shot("01-aspek-terlemah")

      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Lihat pembahasan" }).click()
      const hasil = page.getByRole("region", { name: "Hasil tryout" })
      await hasil.getByRole("button", { name: "Nilai per aspek" }).click()
      const deret = hasil.getByRole("button", { name: /deret angka/ })
      await deret.waitFor({ timeout: TIMEOUT })
      expect(/3\/4 benar · 75%/.test(await deret.innerText()), `review row: ${await deret.innerText()}`)
      await ev.shot("02-per-aspek")
      await deret.click()
      const soal5 = page.getByRole("article", { name: "Soal 5" })
      await soal5.waitFor({ timeout: TIMEOUT })
      await page.waitForTimeout(800)
      expect(await soal5.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight }), "Soal 5 is scrolled into view")
      await ev.shot("03-loncat")
      ev.step("the review's Nilai per aspek shows the viewed attempt (deret 3/4) and jumps to its missed question, Soal 5")
    },
  },

  "latihan-petunjuk": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      // Soal 1: penalaran induktif whose interactive hint was composed earlier, so asking for it
      // costs no AI call. Soal 2: figural drawn as pictures, with no hint. The first option is right.
      const induktif = {
        subtes: "TIU", topik: "Verbal: penalaran induktif", bahas: "Data hanya menunjukkan kecenderungan.",
        gambar: "| Kelurahan | Bersepeda | Kasus flu |\n|---|---|---|\n| A | rutin | jarang |\n| B | rutin | jarang |\n| C | rutin | jarang |",
        tanya: "Survei di tiga kelurahan: di Kelurahan A, warga yang rutin bersepeda jarang sakit flu. Di Kelurahan B dan C hasilnya sama. Simpulan yang paling tepat adalah?",
        pilihan: [
          "Warga yang rutin bersepeda cenderung jarang sakit flu",
          "Bersepeda pasti mencegah flu",
          "Semua warga yang jarang flu adalah pesepeda",
          "Warga yang tidak bersepeda selalu sakit flu",
          "Flu hanya menyerang warga yang tidak bersepeda",
        ].map((teks, k) => ({ teks, nilai: k === 0 ? 5 : 0 })),
        petunjuk: {
          blok: [
            { jenis: "fokus", judul: "Lihat datanya", kutipan: "warga yang rutin bersepeda jarang sakit flu", isi: "Ini satu-satunya hal yang diamati." },
            { jenis: "tabel", judul: "Susun faktanya", kolom: ["Fakta", "Yang diamati"], baris: [["Kelurahan A", "bersepeda, jarang flu"], ["Kelurahan B", "sama"], ["Kelurahan C", "sama"]] },
            { jenis: "cek", judul: "Cari kesamaan", tanya: "Apa yang muncul di ketiga fakta?", pilihan: ["Bersepeda menyebabkan kebal flu", "Bersepeda dan jarang flu muncul bersama"], benar: 1, umpan: "Tepat. Datanya menunjukkan keduanya muncul bersama, bukan sebab-akibat." },
            { jenis: "langkah", judul: "Batas simpulan", isi: "Pilih simpulan yang tidak lebih kuat dari datanya." },
          ],
        },
      }
      const el = (bentuk, putar, isi = "penuh") => ({ bentuk, isi, posisi: 5, putar, ukuran: "sedang" })
      const figural = {
        subtes: "TIU", topik: "Figural: serial", tanya: "Gambar berikutnya adalah?", gambar: "", bahas: "Segitiga berputar 90 derajat searah jarum jam.",
        figur: { soal: [el("segitiga", 0), el("segitiga", 90), el("segitiga", 180)].map((x) => [x]).concat([null]), kolom: 4 },
        pilihan: [[270, "kiri"], [0, "atas"], [90, "kanan"], [180, "bawah"], [45, "kanan atas"]].map(([putar, arah], k) => ({
          teks: `segitiga hitam menunjuk ke ${arah}`, nilai: k === 0 ? 5 : 0, panel: [el("segitiga", putar, k === 4 ? "arsir" : "penuh")],
        })),
      }
      const [{ id }] = await ev.db("insert into latihan (user_id, durasi_menit) values ($1, 32) returning id", [userId])
      await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah, soal) values ($1, 0, 'TIU', 'campur', 2, $2)", [id, JSON.stringify([induktif, figural])])
      ev.step("stored a TIU tryout: a penalaran induktif question with a composed hint, and a figural question without one")

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Mulai" }).click()
      await page.getByRole("button", { name: "Mulai tryout" }).click()
      const soal1 = page.getByRole("article", { name: "Soal 1" })
      await soal1.getByRole("columnheader", { name: "Kasus flu" }).waitFor({ timeout: TIMEOUT })
      expect((await soal1.locator("pre").count()) === 0, "the question's pipe table renders as a table, not monospace text")
      ev.step("the question's Markdown pipe table renders as a real table")
      await soal1.getByRole("button", { name: /Minta petunjuk\s*poin maks\. 2,5/ }).click()
      await page.getByRole("alertdialog", { name: "Pakai petunjuk untuk soal ini?" }).getByText(/dapat 2,5 poin, bukan 5/).waitFor({ timeout: TIMEOUT })
      await page.getByRole("button", { name: "Pakai petunjuk" }).click()
      const panel = soal1.getByRole("region", { name: "Petunjuk" })
      await panel.getByText("Ini satu-satunya hal yang diamati.").waitFor({ timeout: TIMEOUT })
      expect((await soal1.locator("mark").innerText()) === "warga yang rutin bersepeda jarang sakit flu", "the fokus quote is highlighted in the question")
      expect((await panel.getByRole("listitem").count()) === 1, "only the first step shows at first")
      ev.step("Minta petunjuk (poin maks. 2,5) asks in-app, then shows step 1 and highlights its quote in the question")
      await ev.shot("01-langkah-1")

      await panel.getByRole("button", { name: /Bantu lagi/ }).click()
      await panel.getByRole("cell", { name: "Kelurahan B" }).waitFor({ timeout: TIMEOUT })
      await panel.getByRole("button", { name: /Bantu lagi/ }).click()
      await panel.getByRole("button", { name: "Bersepeda menyebabkan kebal flu" }).click()
      await panel.getByText("Belum tepat, coba pilih yang lain.").waitFor({ timeout: TIMEOUT })
      await panel.getByRole("button", { name: "Bersepeda dan jarang flu muncul bersama" }).click()
      await panel.getByText(/bukan sebab-akibat/).waitFor({ timeout: TIMEOUT })
      ev.step("Bantu lagi reveals the facts table, then a check question that answers wrong and right")
      await soal1.getByRole("radio", { name: /cenderung jarang sakit flu/ }).check({ force: true })
      await ev.shot("02-cek")

      await page.getByRole("button", { name: "Berikutnya" }).first().click()
      const soal2 = page.getByRole("article", { name: "Soal 2" })
      await soal2.getByRole("img", { name: /Gambar soal: 4 kotak, kotak ke-4 yang dicari/ }).waitFor({ timeout: TIMEOUT })
      expect((await soal2.locator(`svg[viewBox="0 0 90 90"]`).count()) === 9, "Soal 2 draws 4 question boxes + 5 options")
      await soal2.getByRole("radio", { name: /menunjuk ke kiri/ }).check({ force: true })
      await page.getByText("2 dari 2 dijawab · tersimpan").waitFor({ timeout: TIMEOUT })
      await page.getByRole("button", { name: "Akhiri dan nilai" }).click()
      const hasil = page.getByRole("region", { name: "Hasil tryout" })
      await hasil.waitFor({ timeout: TIMEOUT })
      const total = (await hasil.innerText()).replace(/\s+/g, " ")
      expect(/Nilai total 7,5 \/ 10/.test(total), `result reads: ${total.slice(0, 80)}`)
      const [{ petunjuk }] = await ev.db("select petunjuk from latihan_percobaan where latihan_id = $1", [id])
      expect(JSON.stringify(petunjuk) === '["0:0"]', `stored hints: ${JSON.stringify(petunjuk)}`)
      const [{ n }] = await ev.db("select count(*)::int as n from ai_pemakaian where user_id = $1", [userId])
      expect(n === 0, `a composed hint must not use the AI quota, found ${n} rows`)
      const ulas = page.getByRole("article", { name: "Soal 1" })
      await ulas.getByText("Nilaimu 2,5 dari 5 · dengan petunjuk").waitFor({ timeout: TIMEOUT })
      expect((await ulas.getByRole("region", { name: "Petunjuk" }).getByRole("listitem").count()) === 4, "the review shows every hint step")
      ev.step("both answered right; the hinted one scores 2,5 (total 7,5 / 10), no AI quota used, and the review shows all 4 steps")
      await ev.shot("03-hasil")
    },
  },

  "latihan-visual": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      // Soal yang digambar: meja bundar, peringkat, deret, silogisme (venn hanya di petunjuk), grafik
      // dan garis waktu. Petunjuk sudah tersimpan, jadi tidak ada panggilan AI. Pilihan pertama benar.
      const pilihan = (teks) => teks.map((t, k) => ({ teks: t, nilai: k === 0 ? 5 : 0 }))
      const tiu = (topik, x) => ({ subtes: "TIU", topik, gambar: "", bahas: "Pembahasan uji.", ...x })
      const meja = tiu("Verbal: analitis", {
        tanya: "Ani, Budi, Cici, Dodi, Eka dan Fajar duduk mengelilingi meja bundar. Ani di kursi paling atas dan Budi tepat di seberangnya. Cici tepat di sebelah kanan Ani searah jarum jam. Dodi duduk di antara Budi dan Eka. Siapa yang duduk tepat di sebelah kiri Ani?",
        visual: { jenis: "meja", judul: "Meja bundar", bentuk: "bundar", kursi: ["Ani", "", "", "Budi", "", ""] },
        pilihan: pilihan(["Eka", "Fajar", "Cici", "Dodi", "Budi"]),
        petunjuk: {
          blok: [
            { jenis: "langkah", judul: "Mulai dari Cici", isi: "Cici pasti di kursi 2. Lalu Dodi harus bertetangga dengan Budi dan Eka, padahal kursi 2 sudah terisi." },
            { jenis: "meja", judul: "Kursi yang sudah pasti", bentuk: "bundar", kursi: ["Ani", "Cici", "", "Budi", "Dodi", ""] },
            { jenis: "cek", judul: "Kursi Eka", tanya: "Dodi di kursi 5. Di kursi mana Eka bisa duduk?", pilihan: ["Kursi 3", "Kursi 6"], benar: 1, umpan: "Tepat, kursi 3 tidak bertetangga dengan Dodi." },
          ],
        },
      })
      const peringkat = tiu("Verbal: analitis", {
        tanya: "Lima pelari, Rina, Sari, Tono, Umar dan Vina, finis dengan waktu berbeda. Rina tercepat, Vina paling lambat, Tono lebih cepat dari Sari, dan Umar tepat setelah Tono. Siapa yang finis di urutan ketiga?",
        visual: { jenis: "peringkat", judul: "Urutan finis", urutan: [{ nama: "Rina", catatan: "12,1 s" }, { nama: "", catatan: "" }, { nama: "", catatan: "" }, { nama: "", catatan: "" }, { nama: "Vina", catatan: "13,8 s" }] },
        pilihan: pilihan(["Umar", "Tono", "Sari", "Rina", "Vina"]),
      })
      const deret = tiu("Numerik: deret angka", {
        tanya: "Suku berikutnya dari deret di bawah adalah?",
        visual: { jenis: "deret", judul: "Deret", suku: ["3", "5", "9", "17", ""], selisih: [] },
        pilihan: pilihan(["33", "25", "31", "34", "35"]),
        petunjuk: { blok: [{ jenis: "deret", judul: "Lihat selisihnya", suku: ["3", "5", "9", "17", ""], selisih: ["+2", "+4", "+8", ""] }] },
      })
      const silogisme = tiu("Verbal: silogisme", {
        tanya: "Semua pegawai teladan adalah pegawai disiplin. Tidak ada pegawai disiplin yang sering terlambat. Simpulan yang tepat adalah?",
        pilihan: pilihan(["Tidak ada pegawai teladan yang sering terlambat", "Sebagian pegawai teladan sering terlambat", "Semua pegawai disiplin adalah pegawai teladan", "Pegawai yang tidak terlambat pasti teladan", "Tidak dapat disimpulkan"]),
        petunjuk: {
          blok: [
            { jenis: "langkah", judul: "Baca kuantornya", isi: "'Semua' berarti himpunan pegawai teladan ada di dalam pegawai disiplin; 'tidak ada' berarti terpisah." },
            { jenis: "venn", judul: "Gambar premisnya", himpunan: ["Teladan", "Disiplin", "Sering terlambat"], hubungan: ["di dalam", "terpisah", "terpisah"] },
          ],
        },
      })
      const grafik = tiu("Numerik: soal cerita", {
        tanya: "Grafik berikut menunjukkan penjualan sepeda sebuah toko. Berapa selisih penjualan tertinggi dan terendah?",
        visual: { jenis: "grafik", judul: "Penjualan sepeda", satuan: "unit", batang: [{ label: "Jan", nilai: 120 }, { label: "Feb", nilai: 80 }, { label: "Mar", nilai: 150 }, { label: "Apr", nilai: 100 }] },
        pilihan: pilihan(["70", "50", "40", "30", "20"]),
      })
      const garisWaktu = {
        subtes: "TWK", topik: "Empat konsensus kebangsaan", gambar: "", bahas: "Pembahasan uji.",
        tanya: "Peristiwa yang terjadi pada 22 Juni 1945 adalah?",
        visual: {
          jenis: "garis waktu", judul: "Perumusan dasar negara",
          peristiwa: [
            { nama: "Sidang I BPUPKI", waktu: "29 Mei 1945" },
            { nama: "", waktu: "22 Juni 1945" },
            { nama: "Sidang II BPUPKI", waktu: "10 Juli 1945" },
            { nama: "Proklamasi", waktu: "17 Agustus 1945" },
            { nama: "PPKI mengesahkan UUD", waktu: "18 Agustus 1945" },
          ],
        },
        pilihan: pilihan(["Panitia Sembilan merumuskan Piagam Jakarta", "Pidato Soekarno tentang Pancasila", "Pembentukan PPKI", "Sidang I PPKI", "Pembubaran BPUPKI"]),
      }
      const [{ id }] = await ev.db("insert into latihan (user_id, durasi_menit) values ($1, 32) returning id", [userId])
      await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah, soal) values ($1, 0, 'TIU', 'campur', 5, $2)", [id, JSON.stringify([meja, peringkat, deret, silogisme, grafik])])
      await ev.db("insert into latihan_bagian (latihan_id, urutan, subtes, topik, jumlah, soal) values ($1, 1, 'TWK', 'campur', 1, $2)", [id, JSON.stringify([garisWaktu])])
      ev.step("stored a tryout with six drawn questions: round table, ranking, series, syllogism (venn in its hint), bar chart and timeline")

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Mulai" }).click()
      await page.getByRole("button", { name: "Mulai tryout" }).click()
      const berikut = () => page.getByRole("button", { name: "Soal berikutnya" }).first().click()

      const soal1 = page.getByRole("article", { name: "Soal 1" })
      await soal1
        .getByRole("img", { name: "Meja bundar, 6 kursi searah jarum jam dari atas: kursi 1 Ani, kursi 2 kosong, kursi 3 kosong, kursi 4 Budi, kursi 5 kosong, kursi 6 kosong" })
        .waitFor({ timeout: TIMEOUT })
      ev.step("Soal 1 draws a round table with Ani and Budi seated and four empty seats")
      await ev.shot("01-meja-soal")
      await soal1.getByRole("button", { name: /Minta petunjuk/ }).click()
      await page.getByRole("button", { name: "Pakai petunjuk" }).click()
      const panel = soal1.getByRole("region", { name: "Petunjuk" })
      await panel.getByText(/Cici pasti di kursi 2/).waitFor({ timeout: TIMEOUT })
      await panel.getByRole("button", { name: /Bantu lagi/ }).click()
      const mejaPetunjuk = panel.getByRole("img", { name: "Meja bundar, 6 kursi searah jarum jam dari atas: kursi 1 Ani, kursi 2 Cici, kursi 3 kosong, kursi 4 Budi, kursi 5 Dodi, kursi 6 kosong" })
      await mejaPetunjuk.waitFor({ timeout: TIMEOUT })
      ev.step("the hint's second step draws the same table with Cici and Dodi added, seat 6 (the answer) still empty")
      await mejaPetunjuk.scrollIntoViewIfNeeded()
      await ev.shot("02-meja-petunjuk")

      await berikut()
      const soal2 = page.getByRole("article", { name: "Soal 2" })
      const daftar = soal2.getByRole("list", { name: "Urutan finis" })
      await daftar.waitFor({ timeout: TIMEOUT })
      const baris = (await daftar.getByRole("listitem").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim())
      expect(baris.length === 5, `the leaderboard lists ${baris.length} positions`)
      expect(baris[0] === "1 Rina 12,1 s" && baris[4] === "5 Vina 13,8 s", `leaderboard rows: ${JSON.stringify(baris)}`)
      expect(baris.slice(1, 4).every((b) => /^\d\s*\?\s*belum diketahui$/.test(b)), `unknown rows: ${JSON.stringify(baris.slice(1, 4))}`)
      ev.step("Soal 2 lists 5 leaderboard positions: Rina 1st, Vina 5th, three unknown")
      await ev.shot("03-peringkat")

      await berikut()
      const soal3 = page.getByRole("article", { name: "Soal 3" })
      await soal3.getByRole("img", { name: "Deret: 3, 5, 9, 17, ?" }).waitFor({ timeout: TIMEOUT })
      await soal3.getByRole("button", { name: /Minta petunjuk/ }).click()
      await page.getByRole("button", { name: "Pakai petunjuk" }).click()
      await soal3.getByRole("region", { name: "Petunjuk" }).getByRole("img", { name: "Deret: 3, 5, 9, 17, ?. Selisih: 3 ke 5 +2, 5 ke 9 +4, 9 ke 17 +8" }).waitFor({ timeout: TIMEOUT })
      ev.step("Soal 3 draws the series as tiles; its hint draws the same tiles with the first three differences")
      await ev.shot("04-deret")

      await berikut()
      const soal4 = page.getByRole("article", { name: "Soal 4" })
      expect((await soal4.getByRole("img", { name: /Diagram Venn/ }).count()) === 0, "a syllogism question draws no Venn diagram of its own")
      await soal4.getByRole("button", { name: /Minta petunjuk/ }).click()
      await page.getByRole("button", { name: "Pakai petunjuk" }).click()
      const panel4 = soal4.getByRole("region", { name: "Petunjuk" })
      await panel4.getByRole("button", { name: /Bantu lagi/ }).click()
      const venn = panel4.getByRole("img", { name: "Diagram Venn: Teladan di dalam Disiplin, Teladan terpisah dengan Sering terlambat, Disiplin terpisah dengan Sering terlambat" })
      await venn.waitFor({ timeout: TIMEOUT })
      ev.step("Soal 4 (silogisme) has no picture; its hint draws the premises as a Venn diagram")
      await venn.scrollIntoViewIfNeeded()
      await ev.shot("05-venn")
      await page.evaluate(() => document.documentElement.classList.add("dark"))
      // The theme toggle switches with transitions off; adding the class directly needs them to finish.
      await page.waitForTimeout(500)
      await ev.shot("05-venn-gelap")
      await page.evaluate(() => document.documentElement.classList.remove("dark"))

      await berikut()
      const soal5 = page.getByRole("article", { name: "Soal 5" })
      const data = soal5.getByRole("table", { name: "Penjualan sepeda" })
      await data.waitFor({ state: "attached", timeout: TIMEOUT })
      const isi = (await data.getByRole("row").allTextContents()).map((t) => t.trim())
      expect(JSON.stringify(isi) === JSON.stringify(["KelompokNilai (unit)", "Jan120", "Feb80", "Mar150", "Apr100"]), `chart table: ${JSON.stringify(isi)}`)
      await soal5.getByText("150", { exact: true }).first().waitFor({ timeout: TIMEOUT })
      ev.step("Soal 5 draws 4 bars with their values printed, readable as a table to screen readers")
      await ev.shot("06-grafik")

      await berikut()
      const soal6 = page.getByRole("article", { name: "Soal 6" })
      const waktu = soal6.getByRole("list", { name: "Perumusan dasar negara" }).getByRole("listitem")
      await waktu.first().waitFor({ timeout: TIMEOUT })
      expect((await waktu.count()) === 5, "the timeline holds 5 events")
      expect(/peristiwa yang dicari/.test(await waktu.nth(1).innerText()), "the asked event shows as the unknown")
      const [a, b] = [await waktu.nth(0).boundingBox(), await waktu.nth(1).boundingBox()]
      expect(Math.abs(a.y - b.y) < 2 && b.x > a.x, "on a wide screen the timeline runs left to right")
      ev.step("Soal 6 (TWK) draws a horizontal timeline of 5 events with 22 Juni 1945 as the unknown")
      await ev.shot("07-garis-waktu")

      await page.setViewportSize({ width: 375, height: 812 })
      const [c, d] = [await waktu.nth(0).boundingBox(), await waktu.nth(1).boundingBox()]
      expect(d.y > c.y + c.height - 2 && Math.abs(c.x - d.x) < 2, "at 375px the timeline stacks top to bottom")
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal scroll at 375px")
      await soal6.scrollIntoViewIfNeeded()
      await ev.shot("08-garis-waktu-375")
      await page.getByRole("button", { name: "Soal sebelumnya" }).first().click()
      await page.getByRole("button", { name: "Soal sebelumnya" }).first().click()
      await page.getByRole("button", { name: "Soal sebelumnya" }).first().click()
      await page.getByRole("button", { name: "Soal sebelumnya" }).first().click()
      await page.getByRole("button", { name: "Soal sebelumnya" }).first().click()
      await soal1.getByRole("img", { name: /^Meja bundar/ }).first().waitFor({ timeout: TIMEOUT })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal scroll at 375px on the round table")
      await soal1.scrollIntoViewIfNeeded()
      await ev.shot("09-meja-375")
      ev.step("at 375px the timeline is vertical, and the round table and its hint fit without horizontal scroll")
    },
  },

  "latihan-coretan": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      const id = await simpanTryoutUji(ev, userId, "2026-12-01T03:00:00Z")
      ev.step("stored a 3-question tryout for the test user")
      const coretanDb = async () => (await ev.db("select coretan from latihan_percobaan where latihan_id = $1", [id]))[0].coretan
      const tersimpan = (panel) => panel.getByRole("status").filter({ hasText: /^Tersimpan$/ }).waitFor({ timeout: TIMEOUT })
      const kiriman = []
      page.on("request", (r) => r.method() === "PUT" && r.url().includes("/coretan") && kiriman.push(r.url()))
      const nav = page.getByRole("navigation", { name: "Nomor soal" })
      const kePapan = async (n) => {
        await nav.getByRole("button", { name: new RegExp(`^Soal ${n}(,|$)`) }).click()
        const panel = page.getByRole("region", { name: `Papan coret soal ${n}` })
        await panel.getByRole("img", { name: new RegExp(`^Coretan soal ${n}:`) }).waitFor({ timeout: TIMEOUT })
        return panel
      }
      const kotak = async (loc) => {
        const b = await loc.boundingBox()
        return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
      }
      const perbesaran = async (panel) => Number.parseInt(await panel.getByLabel("Perbesaran").textContent(), 10)

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Mulai" }).click()
      await page.getByRole("button", { name: "Mulai tryout" }).click()
      await page.getByRole("button", { name: "Papan coret", pressed: false }).waitFor({ timeout: TIMEOUT })
      expect(!(await page.getByRole("region", { name: /^Papan coret soal/ }).isVisible()), "the board should be closed on a fresh device")
      expect(await nav.isVisible(), "the number grid should sit beside the question")
      ev.step("on a fresh device the board is closed; the question and the number grid have their full width")
      await ev.shot("00-tertutup")

      // Open it: a floating window. Drag it by its title bar to the top-left, then shrink it from the corner.
      await page.getByRole("button", { name: "Papan coret" }).click()
      const panel1 = page.getByRole("region", { name: "Papan coret soal 1" })
      const papan1 = panel1.getByRole("img", { name: /^Coretan soal 1:/ })
      await papan1.waitFor({ timeout: TIMEOUT })
      const semula = await kotak(panel1)
      const judul = await panel1.locator("header").boundingBox()
      await page.mouse.move(judul.x + 60, judul.y + judul.height / 2)
      await page.mouse.down()
      await page.mouse.move(judul.x + 60 - 2000, judul.y + judul.height / 2 - 2000, { steps: 10 })
      await page.mouse.up()
      const digeser = await kotak(panel1)
      expect(digeser.x === 8 && digeser.y === 8 && digeser.w === semula.w, `the window should stop at the top-left inset, got ${JSON.stringify(digeser)} from ${JSON.stringify(semula)}`)
      const sudut = await panel1.getByRole("separator", { name: "Ubah ukuran papan" }).boundingBox()
      await page.mouse.move(sudut.x + sudut.width / 2, sudut.y + sudut.height / 2)
      await page.mouse.down()
      await page.mouse.move(sudut.x + sudut.width / 2 - 100, sudut.y + sudut.height / 2 - 140, { steps: 8 })
      await page.mouse.up()
      const jendela = await kotak(panel1)
      expect(jendela.x === 8 && jendela.y === 8 && jendela.w === digeser.w - 100 && jendela.h === digeser.h - 140, `resize gave ${JSON.stringify(jendela)}`)
      ev.save("01-jendela", { semula, digeser, jendela, disimpan: await page.evaluate(() => localStorage.getItem("bidik:papan-jendela")) })
      ev.step(`the board opens as a floating window at ${JSON.stringify(semula)}; dragging the title bar moves it to the top-left (clamped at the 8 px inset), the corner handle resizes it to ${jendela.w}x${jendela.h}`)
      await ev.shot("01-jendela-mengambang")

      for (const n of [2, 3, 1]) await kePapan(n)
      await page.waitForTimeout(1500)
      let disimpan = await coretanDb()
      expect(Object.keys(disimpan).length === 0 && kiriman.length === 0, `opening, moving and visiting must store nothing: ${JSON.stringify(disimpan)}, ${kiriman.length} PUTs`)
      ev.save("02-tanpa-coretan", disimpan)
      ev.step("visiting Soal 2, 3 and back to 1 with the window open, after moving and resizing it, sends no request; coretan is {}")

      // "12" in ink, then a red underline.
      await coret(page, papan1, [[0.12, 0.15], [0.12, 0.45]])
      await coret(page, papan1, [[0.2, 0.18], [0.3, 0.15], [0.32, 0.28], [0.2, 0.45], [0.34, 0.45]])
      await panel1.getByRole("button", { name: "Pena merah" }).click()
      await coret(page, papan1, [[0.06, 0.55], [0.45, 0.55]])
      await page.getByRole("img", { name: "Coretan soal 1: 3 goresan" }).waitFor({ timeout: TIMEOUT })
      await tersimpan(panel1)
      disimpan = await coretanDb()
      expect(disimpan["0:0"]?.map((g) => g.warna).join() === "tinta,tinta,merah", `stored ${JSON.stringify(disimpan["0:0"]?.map((g) => g.warna))}`)
      ev.save("03-coretan-soal-1", disimpan)
      ev.step("drew 3 strokes (2 ink, 1 red); the toolbar says Tersimpan and latihan_percobaan.coretan holds them under 0:0")
      await ev.shot("02-coret")

      await panel1.getByRole("button", { name: "Penghapus" }).click()
      await coret(page, papan1, [[0.25, 0.5], [0.25, 0.6]])
      await page.getByRole("img", { name: "Coretan soal 1: 2 goresan" }).waitFor({ timeout: TIMEOUT })
      await panel1.getByRole("button", { name: "Urungkan" }).click()
      await page.getByRole("img", { name: "Coretan soal 1: 3 goresan" }).waitFor({ timeout: TIMEOUT })
      await coret(page, papan1, [[0.25, 0.5], [0.25, 0.6]])
      await page.getByRole("img", { name: "Coretan soal 1: 2 goresan" }).waitFor({ timeout: TIMEOUT })
      await panel1.getByRole("button", { name: "Bersihkan papan" }).click()
      const tanyaBersih = page.getByRole("alertdialog", { name: "Bersihkan papan ini?" })
      await tanyaBersih.getByRole("button", { name: "Batal" }).click()
      await tanyaBersih.waitFor({ state: "hidden", timeout: TIMEOUT })
      await tersimpan(panel1)
      disimpan = await coretanDb()
      expect(disimpan["0:0"]?.length === 2, `stored ${disimpan["0:0"]?.length} strokes after erasing`)
      ev.step("the eraser removes the red stroke, Urungkan brings it back, erasing again sticks; Bersihkan asks in-app and Batal keeps the board")

      // Soal 3: a finger draws until a pen has been used; after that one finger pans the board.
      const panel3 = await kePapan(3)
      const papan3 = panel3.getByRole("img", { name: /^Coretan soal 3:/ })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 })
      await sentuh(cdp, papan3, [[0.1, 0.1], [0.4, 0.1]])
      await page.getByRole("img", { name: "Coretan soal 3: 1 goresan" }).waitFor({ timeout: TIMEOUT })
      await pena(cdp, papan3, [[0.1, 0.3, 0.2], [0.25, 0.35, 0.6], [0.4, 0.3, 1]])
      await page.getByRole("img", { name: "Coretan soal 3: 2 goresan" }).waitFor({ timeout: TIMEOUT })
      await tersimpan(panel3)
      disimpan = await coretanDb()
      const tekanan = disimpan["2:0"][1].titik.filter((_, i) => i % 3 === 2)
      expect(new Set(tekanan).size > 1 && tekanan.some((t) => t !== 50), `pen pressure not stored: ${tekanan}`)
      ev.step(`a finger stroke draws before any pen; a pen stroke stores its pressure (${[...new Set(tekanan)].join(", ")})`)

      const putAwal = kiriman.length
      const tersimpanAwal = JSON.stringify(disimpan["2:0"])
      const tintaAwal = await kotakTinta(panel3)
      await sentuh(cdp, papan3, [[0.3, 0.3], [0.5, 0.45]])
      await page.waitForTimeout(300)
      expect(await page.getByRole("img", { name: "Coretan soal 3: 2 goresan" }).isVisible(), "a finger drew after the pen was used")
      const tintaGeser = await kotakTinta(panel3)
      const dx = tintaGeser.x0 - tintaAwal.x0
      const dy = tintaGeser.y0 - tintaAwal.y0
      expect(Math.abs(dx - 0.2 * tintaAwal.w) < 3 && Math.abs(dy - 0.15 * tintaAwal.h) < 3, `the ink should follow the finger by (${0.2 * tintaAwal.w}, ${0.15 * tintaAwal.h}), moved (${dx}, ${dy})`)
      ev.step(`after the pen, a one-finger drag pans: the ink moved (${dx.toFixed(1)}, ${dy.toFixed(1)}) px on screen, the stroke count stays 2`)
      await ev.shot("03-geser-jari")

      await cubitCdp(cdp, papan3, 100, 200)
      const zoomCubit = await perbesaran(panel3)
      const tintaCubit = await kotakTinta(panel3)
      const rasio = (tintaCubit.x1 - tintaCubit.x0) / (tintaAwal.x1 - tintaAwal.x0)
      expect(zoomCubit >= 180 && zoomCubit <= 220 && rasio > 1.7 && rasio < 2.3, `pinching to twice the spread should zoom to ~200%, got ${zoomCubit}% and ink ${rasio.toFixed(2)}x wider`)
      const tengah = await papan3.boundingBox()
      await page.mouse.move(tengah.x + tengah.width / 2, tengah.y + tengah.height / 2)
      await page.keyboard.down("Control")
      for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100)
      await page.keyboard.up("Control")
      await page.waitForTimeout(100)
      const zoomRoda = await perbesaran(panel3)
      expect(zoomRoda === 25, `ctrl+wheel should zoom out to the 25% floor, got ${zoomRoda}%`)
      await page.waitForTimeout(1200)
      expect(kiriman.length === putAwal && JSON.stringify((await coretanDb())["2:0"]) === tersimpanAwal, `panning and zooming must not save: ${kiriman.length - putAwal} PUTs`)
      ev.step(`a two-finger pinch zooms to ${zoomCubit}% (ink ${rasio.toFixed(2)}x wider), ctrl+wheel zooms out to ${zoomRoda}%; no request was sent and the stored strokes are unchanged`)
      await ev.shot("04-diperkecil")

      // At 25% the corners of the board are far outside the old 0..1000 square.
      await pena(cdp, papan3, [[0.03, 0.03, 0.5], [0.1, 0.08, 0.5]])
      await pena(cdp, papan3, [[0.9, 0.9, 0.5], [0.97, 0.95, 0.5]])
      await page.getByRole("img", { name: "Coretan soal 3: 4 goresan" }).waitFor({ timeout: TIMEOUT })
      await tersimpan(panel3)
      disimpan = await coretanDb()
      const xy = disimpan["2:0"].slice(2).flatMap((g) => g.titik.filter((_, i) => i % 3 !== 2))
      expect(Math.min(...xy) < 0 && Math.max(...xy) > 1000, `strokes outside the old board should store negative and large coordinates, got ${Math.min(...xy)}..${Math.max(...xy)}`)
      ev.save("04-di-luar-papan-lama", disimpan["2:0"].slice(2))
      ev.step(`two pen strokes in the far corners store world coordinates from ${Math.min(...xy)} to ${Math.max(...xy)}`)

      const putSebelumPusat = kiriman.length
      await panel3.getByRole("button", { name: "Pusatkan" }).click()
      await page.waitForTimeout(200)
      const tintaPusat = await kotakTinta(panel3)
      const zoomPusat = await perbesaran(panel3)
      const pusatX = (tintaPusat.x0 + tintaPusat.x1) / 2 - tintaPusat.w / 2
      const pusatY = (tintaPusat.y0 + tintaPusat.y1) / 2 - tintaPusat.h / 2
      expect(
        tintaPusat.x0 >= 0 && tintaPusat.y0 >= 0 && tintaPusat.x1 <= tintaPusat.w && tintaPusat.y1 <= tintaPusat.h && Math.abs(pusatX) < 8 && Math.abs(pusatY) < 8,
        `Pusatkan should fit and centre all ink: ${JSON.stringify(tintaPusat)}`,
      )
      ev.step(`Pusatkan fits all 4 strokes in view at ${zoomPusat}%, centred within (${pusatX.toFixed(1)}, ${pusatY.toFixed(1)}) px`)
      await ev.shot("05-pusatkan")

      await panel3.getByRole("button", { name: "Perbesar" }).click()
      const layar = page.viewportSize()
      const penuh = await kotak(panel3)
      expect(penuh.x === 8 && penuh.y === 8 && penuh.w === layar.width - 16 && penuh.h === layar.height - 16, `full screen gave ${JSON.stringify(penuh)}`)
      await page.waitForTimeout(200)
      expect((await kotakTinta(panel3)).w > tintaPusat.w, "the canvas should grow with the window")
      await ev.shot("06-layar-penuh")
      await panel3.getByRole("button", { name: "Kecilkan" }).click()
      const kembali = await kotak(panel3)
      expect(JSON.stringify(kembali) === JSON.stringify(jendela), `Kecilkan should restore ${JSON.stringify(jendela)}, got ${JSON.stringify(kembali)}`)
      await page.waitForTimeout(1200)
      expect(kiriman.length === putSebelumPusat, `Pusatkan, Perbesar and Kecilkan must not save: ${kiriman.length - putSebelumPusat} PUTs`)
      ev.step(`Perbesar fills the screen inside the inset (${penuh.w}x${penuh.h}), Kecilkan restores the floating window; neither sends a request`)

      // A stroke drawn right before a reload is still saved (pagehide sends it with keepalive).
      await pena(cdp, papan3, [[0.4, 0.6, 0.5], [0.6, 0.7, 0.5]])
      await page.getByRole("img", { name: "Coretan soal 3: 5 goresan" }).waitFor({ timeout: TIMEOUT })
      await page.reload()
      await page.getByRole("button", { name: "Lanjutkan" }).click()
      const ulang1 = page.getByRole("region", { name: "Papan coret soal 1" })
      await ulang1.getByRole("img", { name: "Coretan soal 1: 2 goresan" }).waitFor({ timeout: 60_000 })
      const tinta = await bawahPanel(ulang1)
      expect(tinta > 200, `the reloaded board has only ${tinta} inked pixels`)
      const setelahMuat = await kotak(ulang1)
      expect(JSON.stringify(setelahMuat) === JSON.stringify(jendela), `the window layout should persist: ${JSON.stringify(setelahMuat)} vs ${JSON.stringify(jendela)}`)
      disimpan = await coretanDb()
      expect(disimpan["2:0"]?.length === 5, `the stroke before the reload was lost: ${disimpan["2:0"]?.length}`)
      ev.step(`after a reload the board is still open at the same place and size (${JSON.stringify(setelahMuat)}), Soal 1 redraws its 2 strokes (${tinta} inked pixels), and Soal 3 kept the stroke drawn just before the reload`)
      await ev.shot("07-setelah-muat-ulang")

      for (const [lebar, tinggi, label] of [[1024, 768, "08-tablet-mendatar"], [768, 1024, "10-tablet-tegak"]]) {
        await page.setViewportSize({ width: lebar, height: tinggi })
        await page.waitForTimeout(300)
        const k = await kotak(ulang1)
        expect(k.x >= 8 && k.y >= 8 && k.x + k.w <= lebar - 8 && k.y + k.h <= tinggi - 8, `the window left the screen at ${lebar}x${tinggi}: ${JSON.stringify(k)}`)
        await ev.shot(label)
        await ulang1.getByRole("button", { name: "Perbesar" }).click()
        await page.waitForTimeout(200)
        const sisi = ulang1.getByRole("complementary", { name: "Soal 1" })
        await sisi.getByText("Soal uji TWK?").waitFor({ timeout: TIMEOUT })
        const ks = await kotak(sisi)
        const kp = await kotak(ulang1.getByRole("img", { name: /^Coretan soal 1/ }))
        const mendatar = lebar > tinggi
        expect(mendatar ? ks.x + ks.w <= kp.x + 1 : ks.y + ks.h <= kp.y + 1, `maximized at ${lebar}x${tinggi}: the question should sit ${mendatar ? "left of" : "above"} the board, got ${JSON.stringify({ ks, kp })}`)
        await ev.shot(label.replace(/^\d+/, (n) => String(Number(n) + 1).padStart(2, "0")) + "-penuh")
        const garis = ulang1.getByRole("separator", { name: "Geser pembatas soal dan papan" })
        const kg = await kotak(garis)
        const [gx, gy] = [kg.x + kg.w / 2, kg.y + kg.h / 2]
        await page.mouse.move(gx, gy)
        await page.mouse.down()
        await page.mouse.move(mendatar ? gx + 150 : gx, mendatar ? gy : gy + 120, { steps: 6 })
        await page.mouse.up()
        await page.waitForTimeout(250)
        const ks2 = await kotak(sisi)
        const kp2 = await kotak(ulang1.getByRole("img", { name: /^Coretan soal 1/ }))
        const tumbuh = mendatar ? ks2.w - ks.w : ks2.h - ks.h
        const susut = mendatar ? kp.w - kp2.w : kp.h - kp2.h
        expect(tumbuh > 100 && susut > 100, `dragging the divider should grow the question and shrink the board: +${tumbuh} / -${susut}`)
        await ulang1.getByRole("button", { name: "Kecilkan" }).click()
        await ulang1.getByRole("button", { name: "Perbesar" }).click()
        await page.waitForTimeout(200)
        const ks3 = await kotak(sisi)
        expect(Math.abs((mendatar ? ks3.w - ks2.w : ks3.h - ks2.h)) <= 2, `the divider position should be remembered: ${JSON.stringify({ ks2, ks3 })}`)
        ev.step(`at ${lebar}x${tinggi} the divider drags the question ${mendatar ? "wider" : "taller"} by ${Math.round(tumbuh)} px, the board shrinks to match, and the split is remembered`)
        await ev.shot(label.replace(/^\d+/, (n) => String(Number(n) + 1).padStart(2, "0")) + "-penuh-digeser")
        if (mendatar) {
          await sisi.getByText("Pilihan 2").click()
          expect(await sisi.getByRole("radio").nth(1).isChecked(), "answering from the maximized board should select that option")
          await ulang1.getByRole("button", { name: "Sembunyikan soal" }).click()
          expect(!(await sisi.isVisible()), "Sembunyikan soal should give the whole window to the board")
          await ulang1.getByRole("button", { name: "Tampilkan soal" }).click()
          ev.step("maximized in landscape, the question and its options sit left of the board, an option can be answered there, and Sembunyikan soal gives the board the whole window")
        } else {
          ev.step("maximized in portrait, the question and its options sit above the board")
        }
        await ulang1.getByRole("button", { name: "Kecilkan" }).click()
      }
      ev.step("screenshots at 1024x768 and 768x1024 with the window floating over the question, and full screen at both")
      await page.setViewportSize({ width: 1280, height: 900 })

      await ulang1.getByRole("button", { name: "Tutup" }).click()
      await nav.getByRole("button", { name: "Soal 3, ada coretan" }).waitFor({ timeout: TIMEOUT })
      expect(await nav.getByRole("button", { name: "Soal 1, ada coretan" }).isVisible(), "Soal 1 should be marked")
      expect(await nav.getByRole("button", { name: "Soal 2", exact: true }).isVisible(), "Soal 2 has no notes")
      expect(await page.getByRole("button", { name: "Papan coret", pressed: false }).isVisible(), "Tutup should switch the toggle off")
      ev.step("Tutup closes the window; the number grid marks Soal 1 and 3")
      await ev.shot("12-penanda")
      await page.reload()
      await page.getByRole("button", { name: "Lanjutkan" }).click()
      await page.getByRole("button", { name: "Papan coret", pressed: false }).waitFor({ timeout: 60_000 })
      expect(!(await page.getByRole("region", { name: "Papan coret soal 1" }).isVisible()), "the closed board reopened after a reload")
      await page.getByRole("button", { name: "Papan coret" }).click()
      ev.step("the closed preference survives a reload; opening it again shows the board")

      // Clearing a drawn board removes its key: an empty board stores nothing.
      const bersih3 = await kePapan(3)
      await bersih3.getByRole("button", { name: "Bersihkan papan" }).click()
      await tanyaBersih.getByRole("button", { name: "Bersihkan" }).click()
      await page.getByRole("img", { name: "Coretan soal 3: 0 goresan" }).waitFor({ timeout: TIMEOUT })
      await tersimpan(bersih3)
      disimpan = await coretanDb()
      expect(Object.keys(disimpan).join() === "0:0", `clearing Soal 3 should remove its key, keys are ${Object.keys(disimpan)}`)
      ev.step("Bersihkan on Soal 3 removes its key: coretan only holds 0:0")
      await kePapan(1)

      await page.getByRole("button", { name: "Akhiri dan nilai" }).click()
      await page.getByRole("alertdialog", { name: "Akhiri tryout sekarang?" }).getByRole("button", { name: "Akhiri dan nilai" }).click()
      await page.getByRole("region", { name: "Hasil tryout" }).waitFor({ timeout: TIMEOUT })
      const ulas = page.getByRole("region", { name: "Papan coret soal 1" })
      await ulas.getByRole("img", { name: "Coretan soal 1: 2 goresan" }).waitFor({ timeout: TIMEOUT })
      expect((await bawahPanel(ulas)) > 200, "the review board is blank")
      const ringkasan = page.getByRole("region", { name: "Ringkasan AI" })
      await ringkasan.getByRole("button", { name: "Coba lagi" }).waitFor({ timeout: TIMEOUT })
      ev.step("after scoring, the review shows Soal 1's board in the same floating window with its 2 strokes; the automatic summary request is answered by the harness and shows its error with Coba lagi")
      await ev.shot("13-pembahasan")
      await page.setViewportSize({ width: 1024, height: 768 })
      await page.waitForTimeout(300)
      await ev.shot("14-pembahasan-tablet-mendatar")
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.evaluate(() => document.documentElement.classList.add("dark"))
      await page.waitForTimeout(500) // let colour transitions settle
      await ev.shot("15-pembahasan-gelap")
      await page.evaluate(() => document.documentElement.classList.remove("dark"))

      await ulas.getByRole("button", { name: "Bersihkan papan" }).click()
      await tanyaBersih.getByRole("button", { name: "Bersihkan" }).click()
      await page.getByRole("img", { name: "Coretan soal 1: 0 goresan" }).waitFor({ timeout: TIMEOUT })
      await tersimpan(ulas)
      disimpan = await coretanDb()
      expect(JSON.stringify(disimpan) === "{}", `with nothing drawn coretan should be {}, got ${JSON.stringify(disimpan)}`)
      ev.save("05-kosong", disimpan)
      ev.step("clearing Soal 1 in the review leaves coretan as {}")

      const [{ n }] = await ev.db("select count(*)::int as n from ai_pemakaian where user_id = $1", [userId])
      expect(n === 0, `the board must not use the AI quota, found ${n} rows`)
      ev.step("no ai_pemakaian row")
    },
  },

  "latihan-tanya-soal": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      const id = await simpanTryoutUji(ev, userId, "2026-12-01T03:00:00Z")
      const skor = JSON.stringify(["TWK", "TIU", "TKP"].map((subtes) => ({ subtes, soal: 1, dijawab: 1, nilai: 0, maks: 5, ambang: 3, lulus: false })))
      await ev.db(
        `insert into latihan_percobaan (latihan_id, ke, mulai, selesai, jawaban, skor, ringkasan) values ($1, 1, now(), now(), '{"0:0":1,"1:0":2,"2:0":4}', $2, $3)`,
        [id, skor, JSON.stringify({ kuat: [], perbaiki: [], langkah: [] })],
      )
      const belum = await simpanTryoutUji(ev, userId, "2026-12-02T03:00:00Z")
      await ev.db("insert into latihan_percobaan (latihan_id, ke, mulai) values ($1, 1, now())", [belum])
      ev.step("stored one finished tryout (wrong answers on every question) and one tryout still in progress")

      const kiriman = []
      await page.route("**/api/ai", async (route) => {
        kiriman.push(route.request().postDataJSON())
        if (kiriman.at(-1).pertanyaan === "Beri aku 3 soal latihan serupa.") {
          const blok = (n, kunci) => ["```soal", `**${n}.** Penulisan jam yang benar menurut EYD V adalah ....`, "A. pukul 09,30", "B. pukul 09.30", "C. pukul 09-30", "D. pukul 09;30", "E. pukul 09 30", `Kunci: ${kunci}`, "Pembahasan: Jam dan menit dipisah **titik**.", "```"].join("\n")
          const teks = `Ini latihannya.\n\n${blok(1, "B")}\n\n${blok(2, "B")}\n`
          await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: JSON.stringify({ t: "teks", d: teks }) + "\n" })
          return
        }
        const baris = [{ t: "teks", d: `Jawaban uji untuk ${kiriman.at(-1).konteks.soal?.kunci ?? "formasi"} [1].` }, { t: "saran", d: ["Lanjut uji?"] }, { t: "sumber", d: [{ url: "https://jdih.bkn.go.id/common/dokumen/UUD%20NEGARA%20RI%201945.pdf", judul: "UUD NRI Tahun 1945 (satu naskah, Setjen MPR), Pasal 24C ayat (1)" }] }]
        await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: baris.map((x) => JSON.stringify(x)).join("\n") + "\n" })
      })

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Lihat pembahasan" }).first().click()
      await page.getByRole("group", { name: "Pilihan jawaban soal 1" }).waitFor({ timeout: TIMEOUT })
      const rujukan = page.getByRole("region", { name: "Rujukan" }).first().getByRole("link")
      await rujukan.first().waitFor({ timeout: TIMEOUT })
      const tautan = await rujukan.evaluateAll((a) => a.map((x) => [x.textContent.trim(), x.href]))
      expect(
        tautan.length === 2 &&
          tautan[0][0] === "UUD NRI Tahun 1945 (satu naskah, Setjen MPR), Pasal 24C ayat (1)" &&
          tautan[0][1] === "https://jdih.bkn.go.id/common/dokumen/UUD%20NEGARA%20RI%201945.pdf" &&
          tautan[1][1] === "https://kbbi.kemendikdasmen.go.id/entri/efektif",
        `soal 1 should list its two official sources under the pembahasan: ${JSON.stringify(tautan)}`,
      )
      ev.step(`under Soal 1's pembahasan a Rujukan list links the official sources: ${tautan.map(([t]) => t).join(" | ")}`)
      await page.getByRole("region", { name: "Rujukan" }).first().scrollIntoViewIfNeeded()
      await ev.shot("00-rujukan-pembahasan")
      const tombol = page.getByRole("button", { name: "Tanya AI soal ini" }).first()
      await tombol.waitFor({ timeout: TIMEOUT })
      ev.step("in the review, the shell's AI button reads Tanya AI soal ini")

      await tombol.click()
      const lembar = page.getByRole("dialog", { name: "Tanya AI" })
      await lembar.getByText("Soal 1 · Uji").waitFor({ timeout: TIMEOUT })
      await lembar.getByText("AI sudah membaca soal ini").waitFor({ timeout: TIMEOUT })
      await lembar.getByRole("button", { name: "Kenapa jawabanku salah, dan bagaimana cara berpikir yang benar?" }).click()
      await lembar.getByText("Jawaban uji untuk 0:0 [1].").waitFor({ timeout: TIMEOUT })
      const sumberJawaban = await lembar.getByRole("region", { name: "Sumber" }).innerText()
      expect(/\[1\]\s*UUD NRI Tahun 1945/.test(sumberJawaban), `the answer should end with a numbered Sumber list: ${sumberJawaban}`)
      const pertama = kiriman.at(-1).konteks.soal
      expect(pertama?.tryoutId === id && pertama.ke === 1 && pertama.kunci === "0:0", `the request should point at soal 1 of attempt 1: ${JSON.stringify(pertama)}`)
      ev.step("the sheet says the AI has read Soal 1, offers question suggestions, and the request carries {tryoutId, ke: 1, kunci: 0:0}, not the question text")
      await ev.shot("01-tanya-soal-1")
      await page.keyboard.press("Escape")
      await lembar.waitFor({ state: "hidden", timeout: TIMEOUT })

      await page.getByRole("button", { name: "Berikutnya" }).first().click()
      await page.getByRole("group", { name: "Pilihan jawaban soal 2" }).waitFor({ timeout: TIMEOUT })
      await tombol.click()
      await lembar.getByText("Soal 2 · Uji").waitFor({ timeout: TIMEOUT })
      expect(!(await lembar.getByText("Jawaban uji untuk 0:0 [1].").isVisible()), "a new question should start a new conversation")
      await lembar.getByRole("textbox", { name: "Pertanyaan untuk AI" }).fill("Kenapa B salah?")
      await lembar.getByRole("button", { name: "Kirim" }).click()
      await lembar.getByText("Jawaban uji untuk 1:0 [1].").waitFor({ timeout: TIMEOUT })
      expect(kiriman.at(-1).konteks.soal?.kunci === "1:0", `soal 2 should send kunci 1:0: ${JSON.stringify(kiriman.at(-1).konteks.soal)}`)
      ev.step("moving to Soal 2 starts a fresh conversation about Soal 2 (kunci 1:0)")

      await lembar.getByRole("textbox", { name: "Pertanyaan untuk AI" }).fill("Beri aku 3 soal latihan serupa.")
      await lembar.getByRole("button", { name: "Kirim" }).click()
      const kartu = lembar.getByRole("region", { name: "Contoh soal" })
      await kartu.first().waitFor({ timeout: TIMEOUT })
      expect((await kartu.count()) === 2, `two practice blocks should draw two cards, saw ${await kartu.count()}`)
      const pertamaKartu = kartu.first()
      expect(!(await pertamaKartu.getByText("Jam dan menit dipisah").isVisible()), "the explanation must stay hidden before she answers")
      expect((await pertamaKartu.getByRole("radio").count()) === 5, "the card should offer five options")
      await pertamaKartu.getByText("pukul 09,30").click()
      await pertamaKartu.getByText("Belum tepat. Jawabannya B.").waitFor({ timeout: TIMEOUT })
      await pertamaKartu.getByText("Jam dan menit dipisah").waitFor({ timeout: TIMEOUT })
      await lembar.getByRole("textbox", { name: "Pertanyaan untuk AI" }).fill("mengetik untuk memicu render ulang")
      expect(await pertamaKartu.getByText("Belum tepat. Jawabannya B.").isVisible(), "typing in the input must not reset her answer")
      await kartu.nth(1).getByText("pukul 09.30").click()
      await kartu.nth(1).getByText("Benar.").waitFor({ timeout: TIMEOUT })
      ev.step("asking for practice questions draws each one as a card: the explanation stays hidden until she taps; a wrong tap says 'Belum tepat. Jawabannya B.', a right tap says 'Benar.', and typing elsewhere keeps her answers")
      await pertamaKartu.scrollIntoViewIfNeeded()
      await ev.shot("01b-contoh-soal")
      await pertamaKartu.getByRole("button", { name: "Coba lagi" }).click()
      expect(!(await pertamaKartu.getByText("Jam dan menit dipisah").isVisible()), "Coba lagi should hide the explanation again")
      ev.step("Coba lagi clears the answer and hides the explanation again")
      await lembar.getByRole("textbox", { name: "Pertanyaan untuk AI" }).fill("")

      const profil = kiriman.at(-1).profil
      const tanyaLangsung = (soal) =>
        page.request.post(new URL("/api/ai", page.url()).href, { data: { pertanyaan: "Apa kuncinya?", profil, riwayat: [], konteks: { judul: "x", fokus: [], saringan: "", soal } } })
      const res = await tanyaLangsung({ tryoutId: belum, ke: 1, kunci: "0:0" })
      expect(res.status() === 404, `asking about a question in an unfinished attempt should be refused, got ${res.status()}`)
      const asing = await tanyaLangsung({ tryoutId: "00000000-0000-4000-8000-000000000000", ke: 1, kunci: "0:0" })
      expect(asing.status() === 404, `asking about a tryout that is not hers should be refused, got ${asing.status()}`)
      const [{ n }] = await ev.db("select count(*)::int as n from ai_pemakaian where user_id = $1", [userId])
      expect(n === 0, `refused requests must not use AI quota, saw ${n}`)
      ev.step("the server refuses a question from an unfinished attempt or someone else's tryout (404) before using any AI quota")

      await page.setViewportSize({ width: 768, height: 1024 })
      await page.waitForTimeout(300)
      await page.evaluate(() => {
        const v = window.visualViewport
        Object.defineProperty(v, "height", { configurable: true, get: () => 620 })
        Object.defineProperty(v, "offsetTop", { configurable: true, get: () => 0 })
        v.dispatchEvent(new Event("resize"))
      })
      await page.waitForTimeout(200)
      const kotakLembar = await lembar.boundingBox()
      const kotakInput = await lembar.getByRole("textbox", { name: "Pertanyaan untuk AI" }).boundingBox()
      expect(Math.abs(kotakLembar.height - 620) < 2 && kotakInput.y + kotakInput.height <= 620, `with a 404 px keyboard the input should sit above it: sheet ${JSON.stringify(kotakLembar)}, input ${JSON.stringify(kotakInput)}`)
      ev.step(`with the on-screen keyboard simulated (visible height 620 of 1024), the sheet shrinks to 620 px and the input ends at ${Math.round(kotakInput.y + kotakInput.height)} px, above the keyboard`)
      await ev.shot("02-di-atas-papan-ketik")
    },
  },
  "latihan-ringkasan": {
    feature: "latihan-skd",
    async run({ page, signIn, userId, ev }) {
      const id = await simpanTryoutUji(ev, userId, "2026-12-01T03:00:00Z")
      const skor = (benar) =>
        JSON.stringify(
          [["TWK", 3], ["TIU", 3], ["TKP", 6]].map(([subtes, ambang]) => {
            const nilai = benar.includes(subtes) ? 5 : 0
            return { subtes, soal: 1, dijawab: 1, nilai, maks: 5, ambang, lulus: nilai >= ambang }
          }),
        )
      const ringkasan = {
        kuat: [{ judul: "TWK sudah mantap", isi: "Soal TWK kamu jawab benar dan lolos ambang." }],
        perbaiki: [
          { judul: "TIU numerik masih goyah", isi: "Soal TIU salah karena memilih hasil sebelum langkah terakhir." },
          { judul: "TKP belum lolos ambang", isi: "Pilihanmu menunda tindakan; jawaban terbaik langsung bertindak." },
        ],
        langkah: ["Kerjakan 10 soal deret hari ini.", "Baca ulang pembahasan TKP pelayanan publik."],
      }
      await ev.db(
        `insert into latihan_percobaan (latihan_id, ke, mulai, selesai, jawaban, skor, ringkasan) values
          ($1, 1, '2026-12-01T03:00:00Z', '2026-12-01T03:30:00Z', '{"0:0":1,"1:0":1,"2:0":4}', $2, null),
          ($1, 2, '2026-12-02T03:00:00Z', '2026-12-02T03:30:00Z', '{"0:0":0,"1:0":1,"2:0":4}', $3, $4)`,
        [id, skor([]), skor(["TWK"]), JSON.stringify(ringkasan)],
      )
      ev.step("stored a tryout with two scored attempts; attempt 2 has a stored summary, attempt 1 has none")
      const permintaan = []
      page.on("request", (r) => r.url().includes("/ringkasan") && permintaan.push(r.method()))

      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByRole("region", { name: "Riwayat tryout" }).getByRole("button", { name: "Lihat pembahasan" }).click()
      const kartu = page.getByRole("region", { name: "Ringkasan AI" })
      await kartu.getByText("Ringkasan percobaan ke-2").waitFor({ timeout: TIMEOUT })
      expect((await kartu.getByRole("region", { name: "Sudah bagus" }).getByRole("listitem").count()) === 1, "Sudah bagus should list 1 point")
      expect((await kartu.getByRole("region", { name: "Perlu ditingkatkan" }).getByRole("listitem").count()) === 2, "Perlu ditingkatkan should list 2 points")
      await kartu.getByText("Kerjakan 10 soal deret hari ini.").waitFor({ timeout: TIMEOUT })
      expect(permintaan.length === 0, `a stored summary must not be requested, saw ${permintaan.length}`)
      ev.step("the latest attempt shows its stored summary (1 Sudah bagus, 2 Perlu ditingkatkan, 2 langkah) with no request")
      const opsi = page.getByRole("group", { name: "Pilihan jawaban soal 1" })
      await opsi.getByText("Alasan pilihan 1.").waitFor({ timeout: TIMEOUT })
      const tanda = await opsi.locator("b").allTextContents()
      expect(tanda.length === 5 && tanda.filter((x) => x.trim() === "Benar.").length === 1 && tanda.filter((x) => x.trim() === "Salah.").length === 4, `every option should carry its own verdict, saw ${JSON.stringify(tanda)}`)
      await opsi.scrollIntoViewIfNeeded()
      await ev.shot("00-alasan-pilihan")
      ev.step("each option in the review shows its own reason: one Benar, four Salah")
      await kartu.scrollIntoViewIfNeeded()
      await ev.shot("01-ringkasan")
      for (const [lebar, tinggi, label] of [[1024, 768, "02-tablet-mendatar"], [768, 1024, "03-tablet-tegak"]]) {
        await page.setViewportSize({ width: lebar, height: tinggi })
        await kartu.scrollIntoViewIfNeeded()
        await ev.shot(label)
      }
      await page.setViewportSize({ width: 1280, height: 900 })

      await page.getByRole("region", { name: "Riwayat percobaan" }).getByRole("button", { name: /^Percobaan ke-1/ }).click()
      await kartu.getByText("Ringkasan percobaan ke-1").waitFor({ timeout: TIMEOUT })
      const buat = kartu.getByRole("button", { name: "Buat ringkasan" })
      await buat.waitFor({ timeout: TIMEOUT })
      await page.waitForTimeout(500)
      expect(permintaan.length === 0, `an older attempt must not ask by itself, saw ${permintaan.length}`)
      ev.step("attempt 1 has no summary: it shows Buat ringkasan and sends nothing by itself")
      await kartu.scrollIntoViewIfNeeded()
      await ev.shot("04-percobaan-lama")

      await buat.click()
      await kartu.getByRole("alert").getByText(/Ringkasan gagal disusun/).waitFor({ timeout: TIMEOUT })
      await kartu.getByRole("button", { name: "Coba lagi" }).waitFor({ timeout: TIMEOUT })
      expect(permintaan.join() === "POST", `expected one POST, saw ${permintaan.join()}`)
      const [{ n }] = await ev.db("select count(*)::int as n from ai_pemakaian where user_id = $1", [userId])
      expect(n === 0, `found ${n} ai_pemakaian rows`)
      ev.step("Buat ringkasan sends one POST; the harness answers it so Claude is never called, and the card shows the error with Coba lagi; no ai_pemakaian row")
      await ev.shot("05-galat")

      await page.getByRole("region", { name: "Riwayat percobaan" }).getByRole("button", { name: /^Percobaan ke-2/ }).click()
      await kartu.getByText("Kerjakan 10 soal deret hari ini.").waitFor({ timeout: TIMEOUT })
      ev.step("switching back to attempt 2 shows its summary again")
    },
  },

  "latihan-latar": {
    feature: "latihan-skd",
    needsAiPalsu: true,
    async run({ page, signIn, userId, ev }) {
      await fetch("http://localhost:3199/reset")
      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByRole("button", { name: "Buat tryout baru" }).click()
      await page.getByRole("region", { name: "Penyusunan soal" }).waitFor({ timeout: TIMEOUT })
      await page.getByText("kamu boleh menutup aplikasi atau pindah").waitFor({ timeout: TIMEOUT })
      await ev.shot("01-menyusun")
      const context = page.context()
      const alamat = new URL("/?bagian=latihan", page.url()).href
      await page.close()
      ev.step("created a tryout and closed the app right away")

      const status = () =>
        ev.db(
          `select count(*) filter (where soal is not null)::int as tersusun, count(*) filter (where galat is not null)::int as gagal, count(*)::int as total
           from latihan_bagian b join latihan l on l.id = b.latihan_id where l.user_id = $1`,
          [userId],
        )
      let s
      for (let i = 0; i < 90; i++) {
        ;[s] = await status()
        if (s.total > 0 && s.tersusun + s.gagal === s.total) break
        await new Promise((r) => setTimeout(r, 2000))
      }
      expect(s.total === 21 && s.tersusun === 20 && s.gagal === 1, `with no page open the server should finish every section (one fails on purpose): ${JSON.stringify(s)}`)
      ev.step(`with no page open, the server composed ${s.tersusun} of ${s.total} sections; the fake AI failed ${s.gagal} on purpose`)

      const kembali = await context.newPage()
      await kembali.goto(alamat)
      const riwayat = kembali.getByRole("region", { name: "Riwayat tryout" })
      await riwayat.getByText(/^Soal tersusun \d+ dari 110/).waitFor({ timeout: TIMEOUT })
      await riwayat.getByRole("button", { name: "Lihat penyusunan" }).click()
      await kembali.getByText("AI membalas galat 400").waitFor({ timeout: TIMEOUT })
      await ev.shot("02-satu-gagal", kembali)
      await kembali.getByRole("button", { name: "Coba lagi bagian yang gagal" }).click()
      await kembali.getByRole("button", { name: "Mulai tryout" }).waitFor({ timeout: 120_000 })
      const [akhir] = await status()
      expect(akhir.tersusun === 21 && akhir.gagal === 0, `retry should compose the failed section: ${JSON.stringify(akhir)}`)
      ev.step("reopening shows the failed section; Coba lagi composes it on the server and the tryout becomes ready to start")
      await ev.shot("03-siap", kembali)
    },
  },

  "latihan-bebas": {
    feature: "latihan-skd",
    needsAiPalsu: true,
    async run({ page, signIn, userId, ev }) {
      await fetch("http://localhost:3199/reset?gagal=0")
      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      const panel = page.getByRole("region", { name: "Latihan bebas" })
      await panel.waitFor({ timeout: TIMEOUT })
      const ringkas = panel.locator("[aria-live]")
      expect((await ringkas.innerText()) === "Belum ada aspek yang dipilih.", "nothing is ticked at first")
      expect(await panel.getByRole("button", { name: "Buat latihan bebas" }).isDisabled(), "the button waits for a choice")

      await panel.getByRole("checkbox", { name: "Semua TIU" }).check()
      expect((await ringkas.innerText()) === "10 aspek · 100 soal · 91 menit", `ticking Semua TIU picks its 10 aspects at 10 each: ${await ringkas.innerText()}`)
      ev.step(`"Semua TIU" ticks all 10 TIU aspects at 10 questions each: ${await ringkas.innerText()}`)
      await panel.getByRole("checkbox", { name: "Semua TWK" }).check()
      expect((await ringkas.innerText()).startsWith("150 soal: paling banyak 110"), `150 questions should be refused: ${await ringkas.innerText()}`)
      expect(await panel.getByRole("button", { name: "Buat latihan bebas" }).isDisabled(), "more than 110 questions cannot be created")
      ev.step("adding all TWK (150 questions) is refused with the 110 limit")
      await panel.getByRole("checkbox", { name: "Semua TWK" }).uncheck()
      await panel.getByRole("checkbox", { name: "Semua TIU" }).uncheck()

      await panel.getByRole("checkbox", { name: "Numerik: deret angka" }).check()
      await panel.getByRole("spinbutton", { name: "Jumlah soal Numerik: deret angka" }).fill("25")
      await panel.getByRole("checkbox", { name: "Bela negara" }).check()
      const semuaTiu = panel.getByRole("checkbox", { name: "Semua TIU" })
      expect(await semuaTiu.evaluate((el) => el.indeterminate), "one TIU aspect ticked shows Semua TIU as partly ticked")
      expect((await ringkas.innerText()) === "2 aspek · 35 soal · 32 menit", `summary after picking two aspects: ${await ringkas.innerText()}`)
      await ev.shot("01-pilih-aspek")
      ev.step("picked Numerik: deret angka at 25 and Bela negara at the default 10: 2 aspek · 35 soal · 32 menit")

      await panel.getByRole("button", { name: "Buat latihan bebas" }).click()
      // Four sections take the fake about 3 s, so the progress screen may already be gone.
      await page.getByRole("button", { name: "Mulai tryout" }).waitFor({ timeout: 120_000 })
      const baris = await ev.db(
        `select l.bebas, l.durasi_menit, b.subtes, b.topik, b.jumlah, jsonb_array_length(b.soal) as soal
         from latihan l join latihan_bagian b on b.latihan_id = l.id where l.user_id = $1 order by b.urutan`,
        [userId],
      )
      await ev.save("02-bagian", baris)
      const ringkasBaris = baris.map((x) => `${x.topik}:${x.jumlah}/${x.soal}`).join(", ")
      expect(
        baris.every((x) => x.bebas && x.durasi_menit === 32) &&
          ringkasBaris === "Bela negara:10/10, Numerik: deret angka:10/10, Numerik: deret angka:10/10, Numerik: deret angka:5/5",
        `stored plan: ${JSON.stringify(baris)}`,
      )
      ev.step(`stored as a free practice of 32 minutes in 4 sections, the 25 split into 10+10+5: ${ringkasBaris}`)

      await page.getByRole("button", { name: "Riwayat tryout" }).click()
      const grup = page.getByRole("region", { name: "Latihan bebas" }).filter({ hasText: "Latihan bebas ke-1" })
      await grup.waitFor({ timeout: TIMEOUT })
      await grup.scrollIntoViewIfNeeded()
      await ev.shot("03-riwayat")
      ev.step("the history lists it in its own group as Latihan bebas ke-1")
    },
  },

  "latihan-skd": {
    feature: "latihan-skd",
    costsMoney: true,
    async run({ page, signIn, userId, ev }) {
      await signInAndDismiss({ page, signIn, ev })
      await buka(page, /Latihan SKD/)
      await page.getByText(/orang per kursi/).waitFor({ timeout: TIMEOUT })
      await page.getByText("Belum ada tryout.").waitFor({ timeout: TIMEOUT })
      await ev.shot("01-latihan-awal")

      await page.getByRole("button", { name: "Buat tryout baru" }).click()
      await page.getByRole("region", { name: "Penyusunan soal" }).waitFor({ timeout: TIMEOUT })
      ev.step("created a tryout; Claude composes it section by section")
      await page.getByText(/^\d+ dari 110 soal tersusun/).waitFor({ timeout: TIMEOUT })
      await ev.shot("02-menyusun")
      await page.getByRole("button", { name: "Mulai tryout" }).waitFor({ timeout: 900_000 })
      const [bagian] = await ev.db(
        "select count(*)::int as n, sum(jsonb_array_length(soal))::int as soal from latihan_bagian b join latihan l on l.id = b.latihan_id where l.user_id = $1 and b.soal is not null",
        [userId],
      )
      expect(bagian.n === 21 && bagian.soal === 110, `stored ${bagian.n} sections with ${bagian.soal} questions`)
      ev.step("all 21 sections stored, 110 questions")

      await page.getByRole("button", { name: "Mulai tryout" }).click()
      const nomor = page.getByRole("navigation", { name: "Nomor soal" }).getByRole("button")
      await page.getByRole("timer", { name: "Sisa waktu" }).waitFor({ timeout: TIMEOUT })
      expect((await nomor.count()) === 110, `navigator has ${await nomor.count()} numbers`)
      for (const n of [1, 31, 56, 66]) {
        await page.getByRole("button", { name: `Soal ${n}`, exact: true }).click()
        const kartu = page.getByRole("article", { name: `Soal ${n}` })
        expect((await kartu.getByRole("radio").count()) === 5, `question ${n} does not have 5 options`)
        await kartu.locator("label").first().click()
      }
      await page.getByText(/4 dari 110 dijawab · menyimpan/).waitFor({ timeout: TIMEOUT })
      await page.getByRole("button", { name: "Soal 56", exact: true }).click()
      await page.getByText(/4 dari 110 dijawab · tersimpan/).waitFor({ timeout: TIMEOUT })
      const [disimpan] = await ev.db("select p.jawaban from latihan_percobaan p join latihan l on l.id = p.latihan_id where l.user_id = $1", [userId])
      expect(Object.keys(disimpan.jawaban).length === 4, `stored ${Object.keys(disimpan.jawaban).length} answers`)
      ev.step("answered questions 1 (TWK), 31 (TIU verbal), 56 (TIU figural) and 66 (TKP); 4 answers stored")
      await ev.shot("03-figural")

      // A pick made just before a reload must still be saved.
      await page.getByRole("button", { name: "Soal 2", exact: true }).click()
      await page.getByRole("article", { name: "Soal 2" }).locator("label").first().click()
      await page.reload()
      await page.getByRole("button", { name: "Lanjutkan" }).click()
      await page.getByText(/5 dari 110 dijawab/).waitFor({ timeout: 60_000 })
      ev.step("after a reload the tryout reopens from the history with all 5 answers, including the one picked just before the reload")

      await page.getByRole("button", { name: "Akhiri dan nilai" }).click()
      await page.getByRole("alertdialog", { name: "Akhiri tryout sekarang?" }).getByRole("button", { name: "Akhiri dan nilai" }).click()
      const hasil = page.getByRole("region", { name: "Hasil tryout" })
      await hasil.waitFor({ timeout: TIMEOUT })
      expect((await hasil.getByText(/^Ambang \d+ · \d+\/\d+ dijawab$/).count()) === 3, "not all three subtests scored")
      const [row] = await ev.db("select p.skor, p.selesai from latihan_percobaan p join latihan l on l.id = p.latihan_id where l.user_id = $1", [userId])
      expect(row.selesai && row.skor.length === 3, "score not stored")
      ev.step(`scored and stored: ${row.skor.map((h) => `${h.subtes} ${h.nilai}`).join(", ")}`)
      await page.getByText(/^Nilaimu \d dari 5$/).waitFor({ timeout: TIMEOUT })
      await ev.shot("04-hasil")

      await page.getByRole("button", { name: "Riwayat tryout" }).click()
      await page.getByRole("button", { name: "Lihat pembahasan" }).waitFor({ timeout: TIMEOUT })
      ev.step("the finished tryout is listed in the history with its score")
      await ev.shot("05-riwayat")
    },
  },
}
