/* JavaScript numerical tests (Node >= 16): the application's own core.js against the Python reference values.
   Usage: node tests/test_core.cjs <dist folder>   (uses <dist>/data/*.js and <dist>/js/core.js; reference/expected JSON from
   ../build/data or <dist>/tests/fixtures). Writes test_core_report.json next to this file's cwd. Exit 1 on failure. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const dist = process.argv[2] || "dist", fx = process.argv[3] || path.join(dist, "tests", "fixtures");
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ["sites.js", "sigrid.js", "boundaries.js", "build_info.js"]) vm.runInContext(fs.readFileSync(path.join(dist, "data", f), "utf8"), ctx);
const ASA = require(path.resolve(dist, "js", "core.js"));
const B = ASA.loadBundle(ctx.window.ASA_SITES, ctx.window.ASA_SIGRID), ref = JSON.parse(fs.readFileSync(path.join(fx, "reference.json"))), exp = JSON.parse(fs.readFileSync(path.join(fx, "expected.json")));
const res = []; const check = (t, ok, d) => res.push({ test: t, ok: !!ok, detail: d === undefined ? "" : String(d) });
check("site count", B.n === 72453 && B.n === exp.n, B.n);
let maxd = 0, nref = 0;
for (const c of ref.cases) { const p = ASA.siPath(B, c.i, c.T, c.f); const R = p ? ASA.recover(p, c.beta) : null; if (R == null) { maxd = Infinity; continue; } maxd = Math.max(maxd, Math.abs(R - c.R)); nref++; }
check(`recovery function reproduces Python p3_aggregate.recover on ${nref} scenario cases (|Δ| < 1e-5)`, maxd < 1e-5, maxd);
let mx = 0; for (let i = 0; i < B.n; i++) { const ll = [ASA.val(B, "lon", i), ASA.val(B, "lat", i)], p = ASA.proj(...ll), q = ASA.unproj(...p); mx = Math.max(mx, Math.abs(q[0] - ll[0]), Math.abs(q[1] - ll[1])); }
check("Albers projection round-trip (< 1e-6°) for all sites", mx < 1e-6, mx);
const cnt = (F) => { let c = 0; for (let i = 0; i < B.n; i++) if (ASA.passes(B, i, F)) c++; return c; };
const base = () => ({ states: new Set(), regions: new Set(), sources: new Set(), ranges: {}, metal: "any", Tmeasured: false });
check("no filter passes all sites", cnt(base()) === B.n);
B.meta.states.forEach((st, k) => { const F = base(); F.states.add(k); check(`state filter ${st}`, cnt(F) === exp.by_state[st], `${cnt(F)} vs ${exp.by_state[st]}`); });
B.meta.regions.forEach((rg, k) => { const F = base(); F.regions.add(k); check(`region filter ${rg}`, cnt(F) === exp.by_region[rg], `${cnt(F)} vs ${exp.by_region[rg]}`); });
{ const F = base(); F.ranges = { SiO2: [20, 60], pH: [7.5, null] }; check("range filter SiO2 20–60 & pH ≥ 7.5", cnt(F) === exp.filter_SiO2_20_60_pH_ge_7p5, `${cnt(F)} vs ${exp.filter_SiO2_20_60_pH_ge_7p5}`); }
{ const F = base(); F.metal = "sensitive"; check("metal-sensitive filter", cnt(F) === exp.filter_metal_sensitive, cnt(F)); F.metal = "has_data"; check("metal has-data filter", cnt(F) === exp.filter_metal_has_data, cnt(F)); }
{ const F = base(); F.Tmeasured = true; check("measured-T filter", cnt(F) === exp.filter_Tmeasured, cnt(F)); }
if (exp.filter_QLD_and_R_lt_0p75 != null) { const F = base(); F.states.add(B.meta.states.indexOf("QLD")); F.ranges = { R: [null, 0.75] }; check("combined state + recovery filter", cnt(F) === exp.filter_QLD_and_R_lt_0p75, cnt(F)); }
const Rall = []; for (let i = 0; i < B.n; i++) Rall.push(ASA.val(B, "R", i));
check("national median recovery equals Python", Math.abs(ASA.summary(Rall).median - exp.median_R_national) < 1e-6, `${ASA.summary(Rall).median} vs ${exp.median_R_national}`);
B.meta.regions.forEach((rg, k) => { const a = []; for (let i = 0; i < B.n; i++) if (B.cols.regions.values[i] & (1 << k)) a.push(ASA.val(B, "R", i));
  const m = ASA.summary(a).median, e = exp.median_R_by_region[rg]; check(`regional median recovery ${rg}`, (m == null && e == null) || Math.abs(m - e) < 1e-6, `${m} vs ${e}`); });
let miss = 0; for (let i = 0; i < B.n; i++) { if (ASA.val(B, "Al", i) === null) miss++; } check("missing values decode as null (Al sparse)", miss > 0 && miss < B.n, miss);
check("scenario domain refuses T 50 °C", ASA.validScenario({ Tmode: "fixed", T: 50, f: 0, beta: 1.17 }).length === 1);
check("scenario domain refuses 80 % removal", ASA.validScenario({ Tmode: "F3", T: 25, f: 0.8, beta: 1.17 }).length === 1);
check("no extrapolation beyond CF 10 (r = 0.95)", (() => { for (let i = 0; i < 200; i++) if (ASA.siAtRecovery(B, i, { Tmode: "F3", f: 0, beta: 1.17 }, 0.95) !== null) return false; return true; })());
const sc = ASA.makeScale({ type: "seq", ramp: "blue", min: 0, max: 1 }); check("colour scale endpoints = ramp endpoints", sc(0) === "rgb(205,226,251)" && sc(1) === "rgb(13,54,107)", sc(0) + " " + sc(1));
const t0 = Date.now(); for (let i = 0; i < B.n; i++) ASA.scenarioRecovery(B, i, { Tmode: "fixed", T: 31.3, f: 0.4, beta: 1.1 }); const dt = Date.now() - t0;
check("full-dataset scenario evaluation < 2 s (Node)", dt < 2000, dt + " ms");
const fails = res.filter((r) => !r.ok); fs.writeFileSync("test_core_report.json", JSON.stringify({ passed: res.length - fails.length, failed: fails.map((f) => f.test), tests: res }, null, 1));
console.log(`${res.length - fails.length}/${res.length} passed`); fails.forEach((f) => console.log("FAIL", f.test, f.detail)); process.exit(fails.length ? 1 : 0);
