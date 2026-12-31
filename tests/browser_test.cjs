/* Browser tests of the built application (Chromium via playwright-core; no server, file:// only).
   Usage: node tests/browser_test.cjs <release folder> <single html> <chromium executable> <out dir> [playwright-core path]
   Checks: offline load from file:// (both distributions), no console errors, all layers render, scenario domain guards,
   filter counts vs Python expectations, compare mode, site inspector, statistics/charts, exports (content checked), dark mode,
   timings; writes browser_test_report.json and screenshots into <out dir>. */
"use strict";
const fs = require("fs"), path = require("path");
const [rel, single, exe, out, pw] = process.argv.slice(2); const { chromium } = require(pw || "playwright-core");
const exp = JSON.parse(fs.readFileSync(path.join(rel, "tests", "fixtures", "expected.json")));
fs.mkdirSync(out, { recursive: true });
const res = []; const check = (t, ok, d) => { res.push({ test: t, ok: !!ok, detail: d === undefined ? "" : String(d).slice(0, 300) }); console.log(ok ? "PASS" : "FAIL", t, d === undefined ? "" : String(d).slice(0, 120)); };
(async () => {
  const browser = await chromium.launch({ executablePath: exe, args: ["--allow-file-access-from-files"] });
  async function open(file, theme) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 }, acceptDownloads: true, colorScheme: theme || "light", offline: true });
    try { await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); } catch (e) { /* file:// origin: the app falls back to execCommand */ }
    const page = await ctx.newPage(), errors = [], requests = [];
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("request", (r) => { if (!r.url().startsWith("file:") && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) requests.push(r.url()); });
    const t0 = Date.now(); await page.goto("file://" + path.resolve(file)); await page.waitForFunction(() => window.ASA_READY === true, null, { timeout: 120000 });
    return { ctx, page, errors, requests, loadMs: Date.now() - t0 };
  }
  // ---------- portable folder
  const A = await open(path.join(rel, "index.html"));
  check("portable folder loads from file:// offline", true, `${A.loadMs} ms`); check("no network requests", A.requests.length === 0, A.requests.join(" "));
  const p = A.page;
  await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, "00_default_opening_view.png") });   // default view straight after load (README hero image)
  check("site count displayed", (await p.textContent("#filterCount")).includes("72,453 of 72,453"), await p.textContent("#filterCount"));
  const layers = await p.$$eval("#layer option", (o) => o.map((x) => x.value)); let bad = [];
  for (const k of layers) { await p.selectOption("#layer", k); await p.waitForTimeout(60);
    const st = await p.evaluate(() => ({ drawn: ASA_APP.mapA.drawn, warn: document.querySelector("#legendA .warn") ? document.querySelector("#legendA .warn").textContent : null }));
    if (!(st.drawn > 0) && !st.warn) bad.push(k); }
  check(`all ${layers.length} layers render or state why they are unavailable`, bad.length === 0, bad.join(","));
  // scenario + domains
  await p.selectOption("#layer", "Rscn"); const t1 = Date.now();
  await p.evaluate(() => { const s = document.getElementById("sF"); s.value = 50; s.dispatchEvent(new Event("input")); }); await p.waitForTimeout(400);
  check("scenario recomputation (72,453 sites) responsive", Date.now() - t1 < 3000, `${Date.now() - t1} ms incl. debounce`);
  const rs = await p.evaluate(() => { const a = ASA_APP.scenarioArrays(ASA_APP.S.scA).R, b = ASA_APP.scenarioArrays({ Tmode: "F3", T: 25, f: 0, beta: 1.17, r: 0.75 }).R; let up = 0, n = 0; for (let i = 0; i < a.length; i++) if (a[i] === a[i] && b[i] === b[i]) { n++; if (a[i] >= b[i] - 1e-9) up++; } return [up, n]; });
  check("50 % silica removal never lowers central recovery", rs[0] === rs[1], rs.join("/"));
  await p.selectOption("#layer", "P"); await p.waitForTimeout(100);
  check("MC probability layer refuses unsupported scenario (removal > 0)", (await p.textContent("#legendA")).includes("Monte Carlo probabilities exist only"));
  await p.evaluate(() => { const s = document.getElementById("sF"); s.value = 0; s.dispatchEvent(new Event("input")); }); await p.waitForTimeout(300);
  check("MC probability layer available at F3, 75 %", !(await p.$("#legendA .warn")));
  await p.screenshot({ path: path.join(out, "01_national_P75_light.png") });
  // filters vs Python expectations
  const fc = await p.evaluate(() => { ASA_APP.S.F.ranges = { SiO2: [20, 60], pH: [7.5, null] }; ASA_APP.applyMask(); return ASA_APP.mask().reduce((s, x) => s + x, 0); });
  check("range filter count equals Python", fc === exp.filter_SiO2_20_60_pH_ge_7p5, `${fc} vs ${exp.filter_SiO2_20_60_pH_ge_7p5}`);
  await p.click("#clearFilters"); await p.waitForTimeout(300);
  check("clear-all restores all sites", (await p.textContent("#filterCount")).includes("72,453 of 72,453"));
  await p.evaluate(() => document.querySelectorAll("#filters details").forEach((d) => (d.open = true)));   // expand sections as a user would
  await p.check('[data-set="states"][value="' + (await p.evaluate(() => ASA_APP.B.meta.states.indexOf("WA"))) + '"]'); await p.waitForTimeout(400);
  check("state checkbox filter (WA) equals Python", (await p.textContent("#filterCount")).startsWith(exp.by_state.WA.toLocaleString("en-US")), await p.textContent("#filterCount"));
  await p.click("#clearFilters"); await p.waitForTimeout(300);
  // region search + site inspector
  await p.fill("#search", "WA Goldfields"); await p.press("#search", "Enter"); await p.dispatchEvent("#search", "change"); await p.waitForTimeout(300);
  await p.selectOption("#layer", "R"); await p.selectOption("#dispMode", "sites"); await p.waitForTimeout(300);
  const i0 = await p.evaluate(() => { const ids = ASA_APP.inViewIdx(); const i = ids[Math.floor(ids.length / 2)]; ASA_APP.selectSite(i, true); return i; }); await p.waitForTimeout(400);
  const siteTxt = await p.textContent("#site");
  check("site inspector shows identifier, composition and recovery", siteTxt.includes("Measured composition") && siteTxt.includes("Silica-limited recovery") && siteTxt.length > 400, siteTxt.slice(0, 80));
  check("missing values are labelled explicitly", siteTxt.includes("not available") || siteTxt.includes("–"));
  await p.screenshot({ path: path.join(out, "02_region_sites_inspector.png") });
  // statistics + charts
  await p.click('.tabs button[data-tab="stats"]'); await p.waitForTimeout(500); check("statistics panel renders with regional table", (await p.textContent("#stats")).includes("Regions and states"));
  await p.click('.tabs button[data-tab="charts"]'); await p.waitForTimeout(900); await p.screenshot({ path: path.join(out, "03_charts.png") });
  check("charts render without errors", A.errors.length === 0, A.errors.join(" | "));
  // compare mode: original vs 50 % removal
  await p.selectOption("#dispMode", "auto"); await p.click("#btnReset"); await p.selectOption("#layer", "Rscn"); await p.click("#btnCompare"); await p.waitForTimeout(300);
  await p.selectOption("#layerB", "Rscn"); await p.check("#bScn"); await p.evaluate(() => { const s = document.getElementById("bF"); s.value = 50; s.dispatchEvent(new Event("input")); }); await p.waitForTimeout(700);
  const sync = await p.evaluate(() => { const a = ASA_APP.mapA.view, b = ASA_APP.mapB.view; ASA_APP.mapA.zoomAt(300, 300, 2); return Math.abs(ASA_APP.mapA.view.s - ASA_APP.mapB.view.s) < 1e-9 && Math.abs(ASA_APP.mapA.view.cx - ASA_APP.mapB.view.cx) < 1e-6; });
  check("compare mode: synchronised zoom/pan", sync); await p.click("#btnReset"); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(out, "04_compare_original_vs_50pct_removal.png") });
  await p.click("#btnCompare"); await p.waitForTimeout(200);
  // exports
  const dl = async (sel) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), p.evaluate((s) => document.querySelector(`[data-exp="${s}"]`).click(), sel)]); const f = path.join(out, "export_" + sel + "_" + d.suggestedFilename()); await d.saveAs(f); return f; };
  const fcsv = await dl("csv"), csvTxt = fs.readFileSync(fcsv, "utf8"), nl = csvTxt.split("\n").filter((l) => l && !l.startsWith("#")).length - 1;
  check("CSV export: all filtered sites, header metadata, units, attribution", nl === 72453 && csvTxt.includes("# units:") && csvTxt.includes("Attribution") && csvTxt.includes("NOT kinetic"), `${nl} rows`);
  check("CSV export carries licence and citation lines", csvTxt.includes("# Licence:") && csvTxt.includes("# Please cite:"));
  fs.unlinkSync(fcsv);
  const fpng = await dl("png"); check("PNG export produced", fs.statSync(fpng).size > 20000, fs.statSync(fpng).size + " bytes"); fs.renameSync(fpng, path.join(out, "05_export_example.png"));
  const fsite = await dl("site"); check("selected-site export", fs.readFileSync(fsite, "utf8").includes("field,value,unit,kind")); fs.unlinkSync(fsite);
  const freg = await dl("regions"); check("regional summary export", fs.readFileSync(freg, "utf8").includes("group,n,layer_median")); fs.unlinkSync(freg);
  const fsc = await dl("scenario"), scj = JSON.parse(fs.readFileSync(fsc, "utf8")); check("scenario export (with citation)", scj.scenario != null && /Please cite/.test(scj.citation || "")); fs.unlinkSync(fsc);
  // how to cite
  await p.click("#btnCite"); await p.waitForTimeout(250);
  const cite = await p.textContent("#citeBody"), noDoi = await p.evaluate(() => !ASA_CITATION.software.doi);
  check("How to cite: software (primary), related work, BibTeX, licence, affiliation", cite.includes("primary citation") && cite.includes("Related work") && cite.includes("Australian Silica Atlas Explorer (version") && cite.includes("@software") && cite.includes("MIT License") && cite.includes("University of Tasmania") && cite.includes("does not imply ownership or endorsement"), cite.slice(0, 80));
  check("no DOI shown before it is reserved (placeholder instead)", !noDoi || (cite.includes("Zenodo DOI pending") && !/doi\.org\/10\./.test(await p.evaluate(() => ASA_CITATION.text.software + ASA_CITATION.text.article))));
  await p.click('[data-copy="article"]'); await p.waitForTimeout(400);
  const cp = await p.evaluate(() => ({ last: ASA_APP.lastCopied, want: ASA_CITATION.text.article, st: document.querySelector('[data-copy="article"]').nextElementSibling.textContent }));
  check("copy button copies the related-work text", cp.last === cp.want && cp.st.length > 0, cp.st);
  await p.click('[data-copy="software"]'); await p.waitForTimeout(300);
  check("copy software citation", (await p.evaluate(() => ASA_APP.lastCopied === ASA_CITATION.text.software)));
  await p.click('[data-copy="bibtex"]'); await p.waitForTimeout(300);
  check("copy BibTeX", (await p.evaluate(() => ASA_APP.lastCopied)).includes("@software{"));
  await p.screenshot({ path: path.join(out, "08_how_to_cite.png") }); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  check("no console errors (portable folder)", A.errors.length === 0, A.errors.join(" | "));
  // ---------- single HTML, dark mode
  const S = await open(single, "dark");
  check("single-file HTML loads offline (dark mode)", S.errors.length === 0 && S.requests.length === 0, `${S.loadMs} ms; ${S.errors.join("|")}`);
  await S.page.selectOption("#layer", "secondary"); await S.page.waitForTimeout(300); await S.page.screenshot({ path: path.join(out, "06_dark_secondary_control.png") });
  await S.page.click("#btnAbout"); await S.page.waitForTimeout(300); const about = await S.page.textContent("#aboutBody");
  check("About & methodology includes scope, validation numbers and licences", about.includes("not") && about.includes("kinetic") && about.includes("CC BY") && !/n\/a/.test(about.split("Scenario explorer")[1] || ""), about.slice(0, 60));
  check("About: How to cite, MIT code licence distinct from data licences, independent project with UTAS as affiliation only (no ownership, endorsement or grant claim), creators and acknowledgements", about.includes("How to cite") && about.includes("MIT License") && about.includes("does not relicense the third-party data") && about.includes("Independent software project") && about.includes("School of Natural Sciences, Chemistry") && about.includes("does not imply ownership or endorsement") && about.includes("no University of Tasmania grant") && about.includes("Morteza Jamshidi") && about.includes("Brian F. Yates") && about.includes("Nectar Research Cloud"));
  await S.page.screenshot({ path: path.join(out, "07_about_methods.png") });
  const fails = res.filter((r) => !r.ok);
  fs.writeFileSync(path.join(out, "browser_test_report.json"), JSON.stringify({ browser: await browser.version(), passed: res.length - fails.length, failed: fails.map((f) => f.test), load_ms: { folder: A.loadMs, single: S.loadMs }, tests: res }, null, 1));
  await browser.close(); console.log(`${res.length - fails.length}/${res.length} passed`); process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
