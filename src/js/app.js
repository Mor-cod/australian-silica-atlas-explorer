/* Australian Silica Atlas Explorer: application controller. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), fmt = Charts.fmt;
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const B = ASA.loadBundle(window.ASA_SITES, window.ASA_SIGRID), N = B.n, M = B.meta;
  const REG = M.regions, SEC = M.secondary, PR = [50, 60, 70, 75, 80, 90];
  const S = { layer: "R", scA: { Tmode: "F3", T: 25, f: 0, beta: 1.17, r: 0.75 }, scB: null, compare: false, sel: -1, F: { states: new Set(), regions: new Set(), sources: new Set(), ranges: {}, metal: "any", Tmeasured: false }, scaleOverride: {} };
  const col = (k) => B.cols[k].values, v = (k, i) => ASA.val(B, k, i);
  const NaNarr = () => new Float32Array(N).fill(NaN);
  function fromCol(k) { const c = B.cols[k], a = NaNarr(); for (let i = 0; i < N; i++) { const x = c.values[i]; if (!ASA.missing(c, x)) a[i] = x; } return a; }

  // ---------- scenario evaluation (cached per scenario signature)
  const cache = new Map();
  function scKey(sc) { return [sc.Tmode, sc.Tmode === "fixed" ? sc.T : "", sc.f, sc.beta, sc.r].join("|"); }
  function scenarioArrays(sc) {
    const k = scKey(sc); if (cache.has(k)) return cache.get(k);
    const R = NaNarr(), SI = NaNarr();
    for (let i = 0; i < N; i++) { const r = ASA.scenarioRecovery(B, i, sc); if (r != null) R[i] = r; const s = ASA.siAtRecovery(B, i, sc, sc.r); if (s != null) SI[i] = s; }
    const out = { R, SI }; cache.set(k, out); if (cache.size > 12) cache.delete(cache.keys().next().value); return out;
  }
  const BASE = { Tmode: "F3", T: 25, f: 0, beta: 1.17, r: 0.75 };
  const mcScenario = (sc) => (sc.Tmode === "F3" || sc.Tmode === "F1") && sc.f === 0;
  const rInt = (sc) => Math.round(sc.r * 100);
  const CF_MAX = 10;                                                    // largest computed concentration factor (P3 grid)
  const cfMem = (sc) => sc.beta / (1 - sc.r);                           // membrane CF needed for target recovery r at polarisation beta
  const maxTarget = (beta) => Math.ceil(100 * (1 - beta / CF_MAX) - 1e-9) - 1;
  const MC_BETA = "β 1.14–1.20 (Monte Carlo)", F3MC = "F3 design-minimum T · no silica removal · " + MC_BETA;

  // ---------- layer registry
  const L = [];
  const add = (o) => L.push(Object.assign({ agg: "median" }, o));
  const g1 = "Measured hydrochemistry", g2 = "Temperature (inputs)", g3 = "Model: silica-limited recovery", g4 = "Uncertainty", g5 = "Scenario explorer", g6 = "Chemical controls", g7 = "Coverage and data quality";
  add({ key: "SiO2", group: g1, kind: "Measured", unit: "mg/L", label: "Dissolved silica (SiO₂)", scale: { type: "seq", ramp: "blue", min: 5, max: 150, log: true }, build: () => fromCol("SiO2") });
  add({ key: "Ca", group: g1, kind: "Measured", unit: "mg/L", label: "Calcium", scale: { type: "seq", ramp: "purple", min: 5, max: 1000, log: true }, build: () => fromCol("Ca") });
  add({ key: "Mg", group: g1, kind: "Measured", unit: "mg/L", label: "Magnesium", scale: { type: "seq", ramp: "green", min: 2, max: 1000, log: true }, build: () => fromCol("Mg") });
  add({ key: "CaMg", group: g1, kind: "Measured", unit: "mol/mol", label: "Ca/Mg molar ratio (neutral = 1)", scale: { type: "div", min: 0.1, max: 10, center: 1, log: true }, build: () => fromCol("CaMg") });
  add({ key: "pH", group: g1, kind: "Measured", unit: "", label: "pH", scale: { type: "seq", ramp: "orange", min: 6, max: 9 }, build: () => fromCol("pH") });
  add({ key: "I_feed", group: g1, kind: "Derived", unit: "mol/kg", label: "Ionic strength (feed; speciation of measured composition)", scale: { type: "seq", ramp: "grey", min: 0.001, max: 1, log: true }, build: () => fromCol("I_feed") });
  add({ key: "Al", group: g1, kind: "Measured", unit: "mg/L", label: "Aluminium (sparse)", scale: { type: "seq", ramp: "grey", min: 0.001, max: 1, log: true }, build: () => fromCol("Al") });
  add({ key: "Fe", group: g1, kind: "Measured", unit: "mg/L", label: "Iron, dissolved/unspecified", scale: { type: "seq", ramp: "grey", min: 0.001, max: 10, log: true }, build: () => fromCol("Fe") });
  add({ key: "T_gw", group: g2, kind: "Model input", unit: "°C", label: "Groundwater temperature (measured, else Benz et al. 2024 modelled prior)", scale: { type: "seq", ramp: "red", min: 10, max: 40 }, build: () => fromCol("T_gw") });
  add({ key: "T_mem", group: g2, kind: "Model input", unit: "°C", label: "Membrane temperature, F3 design-minimum", scale: { type: "seq", ramp: "red", min: 10, max: 40 }, build: () => fromCol("T_mem") });
  add({ key: "R", group: g3, kind: "Model (MC median)", unit: "fraction", label: "Silica-limited recovery, F3 (Monte Carlo median)", basis: F3MC, scale: { type: "seq", ramp: "blue", min: 0, max: 1 }, build: () => fromCol("R") });
  add({ key: "R_F1", group: g3, kind: "Model (MC median)", unit: "fraction", label: "Silica-limited recovery, F1 direct feed (MC median)", basis: "F1 direct-feed T · no silica removal · " + MC_BETA, scale: { type: "seq", ramp: "blue", min: 0, max: 1 }, build: () => fromCol("R_F1") });
  add({ key: "P", group: g3, kind: "Model + uncertainty (MC)", unit: "probability", label: "P(SiO₂(am) supersaturated) at target recovery", mc: true, usesR: true, scale: { type: "seq", ramp: "orange", min: 0, max: 1 },
        avail: (sc) => !mcScenario(sc) ? "Monte Carlo probabilities exist only for F3 or F1 without silica removal; use ‘Central SI at target recovery’." : (!PR.includes(rInt(sc)) ? `Monte Carlo probabilities exist at ${PR.join(", ")} % recovery; set the target to one of these.` : null),
        build: (sc) => fromCol(`P${rInt(sc)}${sc.Tmode === "F1" ? "_F1" : ""}`), dyn: true });
  add({ key: "dRdT", group: g3, kind: "Model", unit: "per °C", label: "Temperature sensitivity of recovery (20–30 °C, bulk)", basis: "P3 bulk recovery sensitivity between 20 and 30 °C", scale: { type: "seq", ramp: "red", min: 0, max: 0.01 }, build: () => fromCol("dRdT") });
  add({ key: "unc", group: g4, kind: "Uncertainty", unit: "fraction", label: "Recovery uncertainty, p90 − p10 (F3)", basis: F3MC, scale: { type: "seq", ramp: "purple", min: 0, max: 0.3 }, build: () => fromCol("unc") });
  add({ key: "R_p10", group: g4, kind: "Uncertainty", unit: "fraction", label: "Recovery p10 (F3, pessimistic)", basis: F3MC, scale: { type: "seq", ramp: "blue", min: 0, max: 1 }, build: () => fromCol("R_p10") });
  add({ key: "R_p90", group: g4, kind: "Uncertainty", unit: "fraction", label: "Recovery p90 (F3, optimistic)", basis: F3MC, scale: { type: "seq", ramp: "blue", min: 0, max: 1 }, build: () => fromCol("R_p90") });
  add({ key: "Rscn", group: g5, kind: "Scenario (central)", unit: "fraction", label: "Silica-limited recovery under the scenario (central estimate)", scale: { type: "seq", ramp: "blue", min: 0, max: 1 }, build: (sc) => scenarioArrays(sc).R, dyn: true });
  add({ key: "dRscn", group: g5, kind: "Scenario (central)", unit: "fraction", label: "Recovery change vs baseline (scenario − F3 central, no removal, β 1.17; < 0 = loss)", scale: { type: "div", min: -0.4, max: 0.4, center: 0 },
        build: (sc) => { const a = scenarioArrays(sc).R, b = scenarioArrays(BASE).R, o = NaNarr(); for (let i = 0; i < N; i++) o[i] = a[i] - b[i]; return o; }, dyn: true });
  add({ key: "SIt", group: g5, kind: "Scenario (central)", unit: "SI", label: "Central SI of SiO₂(am) at target recovery (> 0 = supersaturated)", usesR: true, scale: { type: "div", min: -1, max: 1, center: 0 },
        avail: (sc) => cfMem(sc) >= CF_MAX - 1e-12 ? cfMessage(sc) : null, build: (sc) => scenarioArrays(sc).SI, dyn: true });
  add({ key: "dRmc", group: g5, kind: "Scenario (MC median)", unit: "fraction", label: "Recovery gain with silica removal (Monte Carlo, 25/50/75 %)", mc: true, scale: { type: "seq", ramp: "green", min: 0, max: 0.4 },
        avail: (sc) => (sc.Tmode === "F3" && [0.25, 0.5, 0.75].includes(sc.f)) ? null : "Monte Carlo removal gains exist for F3 at 25, 50 or 75 % removal; use the central estimate for other settings.",
        build: (sc) => fromCol(`dR_rem${Math.round(sc.f * 100)}`), dyn: true });
  add({ key: "dom", group: g6, kind: "Model (Shapley)", unit: "share", label: "Share of sites where SiO₂ is the dominant control", agg: "mean", scale: { type: "seq", ramp: "blue", min: 0, max: 1 }, build: () => fromCol("SiO2_dominant") });
  add({ key: "secondary", group: g6, kind: "Model (Shapley)", unit: "", label: "Strongest control after SiO₂", cat: true, agg: "mode", scale: { type: "cat" }, build: () => fromCol("secondary") });
  for (const [fk, fl] of [["SiO2", "SiO₂"], ["pH", "pH"], ["Ca", "Ca"], ["Mg", "Mg"], ["Na", "NaCl"], ["T", "Temperature"]])
    add({ key: "phi_" + fk, group: g6, kind: "Model (Shapley)", unit: "Δrecovery", label: `Contribution of ${fl} to recovery deviation (vs national reference)`, scale: { type: "div", min: -0.4, max: 0.4, center: 0 }, build: () => fromCol("phi_" + fk) });
  add({ key: "metal", group: g7, kind: "Measured Al/Fe + bound", unit: "share", label: "Metal-sensitive share of samples with Al/Fe data (W2)", scale: { type: "seq", ramp: "grey", min: 0, max: 1 },
        build: () => { const o = NaNarr(), n = col("metal_n"), s = col("metal_sens"); for (let i = 0; i < N; i++) if (n[i] > 0) o[i] = s[i] / n[i]; return o; } });
  add({ key: "cover", group: g7, kind: "Coverage", unit: "sites per cell", label: "Sampling coverage (measured sites per cell)", agg: "count", scale: { type: "seq", ramp: "grey", min: 1, max: 100, log: true }, build: () => new Float32Array(N).fill(1) });
  add({ key: "nsamp", group: g7, kind: "Coverage", unit: "samples", label: "Repeat samples per site", scale: { type: "seq", ramp: "grey", min: 1, max: 50, log: true }, build: () => fromCol("n_samples") });
  add({ key: "Tmeas", group: g7, kind: "Coverage", unit: "share", label: "Share of sites with measured groundwater temperature", agg: "mean", scale: { type: "seq", ramp: "red", min: 0, max: 1 }, build: () => fromCol("T_measured") });
  const LK = Object.fromEntries(L.map((l) => [l.key, l]));
  function cfMessage(sc) {
    return `Target recovery ${rInt(sc)} % at β ${sc.beta.toFixed(2)} needs a membrane concentration factor β/(1 − r) = ${cfMem(sc).toFixed(1)}, beyond the computed range (CF < ${CF_MAX}). ` +
      `SI values are not extrapolated, so this layer is not drawn. Lower the target recovery (at most ${maxTarget(sc.beta)} % at β ${sc.beta.toFixed(2)}) or β.`;
  }

  // ---------- maps
  const mapA = new AtlasMap($("mapA"), B, window.ASA_BOUNDARIES), mapB = new AtlasMap($("mapB"), B, window.ASA_BOUNDARIES);
  let syncing = false;
  mapA.onChange((v) => { if (S.compare && !syncing) { syncing = true; mapB.setView(v); syncing = false; } schedule(); viewInfo(); });
  mapB.onChange((v) => { if (S.compare && !syncing) { syncing = true; mapA.setView(v); syncing = false; } });
  function scaleFor(l) { return Object.assign({}, l.scale, S.scaleOverride[l.key] || {}); }
  function layerState(l, sc) { const why = l.avail ? l.avail(sc) : null; return why ? { why } : { vals: l.build(sc) }; }
  function draw(map, l, sc, titleEl, legendEl) {
    const st = layerState(l, sc), spec = scaleFor(l);
    titleEl.innerHTML = `${esc(l.label)} <span class="tag">${esc(l.kind)}</span><small>${esc(scenarioText(sc, l))}</small>`;
    if (st.why) { map.setLayer(null, null); legendEl.innerHTML = `<div class="warn">${esc(st.why)}</div>`; return null; }
    map.setLayer(st.vals, ASA.makeScale(spec), l.cat, l.agg); legend(legendEl, l, spec); return st.vals;
  }
  // Title line: static layers state their fixed basis (they do not follow the scenario controls); scenario layers state the scenario.
  // Monte Carlo layers (P, dRmc) sample beta 1.14-1.20 and never use the beta slider; the target recovery is shown only where it is used.
  function scenarioText(sc, l) {
    if (l.basis) return `Fixed basis: ${l.basis} · not affected by the scenario controls`;
    if (!l.dyn) return "";
    const T = sc.Tmode === "fixed" ? `T ${sc.T} °C` : (sc.Tmode === "F3" ? "T: F3 design-minimum" : "T: F1 direct feed");
    const parts = [T, `silica removal ${Math.round(sc.f * 100)} %`, l.mc ? MC_BETA + "; β slider not applied" : `β ${sc.beta.toFixed(2)}`];
    if (l.usesR) parts.push(`target recovery ${rInt(sc)} %`);
    return "Scenario: " + parts.join(" · ");
  }
  function legend(el, l, spec) {
    if (spec.type === "cat") { el.innerHTML = `<b>${esc(l.label)}</b>` + SEC.map((s, k) => `<div class="cat"><span class="sw" style="background:${ASA.CATEGORICAL[k]}"></span>${s}</div>`).join(""); return; }
    const sc = ASA.makeScale(spec), tf = spec.log ? (t) => spec.min * Math.pow(spec.max / spec.min, t) : (t) => spec.min + (spec.max - spec.min) * t;
    const stops = Array.from({ length: 21 }, (_, k) => `${sc(tf(k / 20))} ${k * 5}%`).join(",");
    el.innerHTML = `<b>${esc(l.label)}</b> ${l.unit ? `<span class="tag">${l.unit}</span>` : ""}<div class="bar" style="background:linear-gradient(90deg,${stops})"></div>
      <div class="ticks"><span>${fmt(spec.min)}</span><span>${fmt(tf(0.5))}</span><span>${fmt(spec.max)}</span></div>
      <div class="note">${l.agg === "count" ? "colour = sites per cell" : mapA.aggregated() ? (l.agg === "mean" ? "cells: mean of measured sites" : l.cat ? "cells: most frequent class" : "cells: median of measured sites") : "individual measured sites"}; grey land = no measured site</div>`;
  }
  function legendCanvas(ctx, x, y, w, l, spec) {
    ctx.font = "11px system-ui, sans-serif"; ctx.fillStyle = "#111"; ctx.fillText(`${l.label}${l.unit ? " (" + l.unit + ")" : ""} [${l.kind}]`, x, y + 10);
    if (spec.type === "cat") { SEC.forEach((s, k) => { ctx.fillStyle = ASA.CATEGORICAL[k]; ctx.fillRect(x + k * 80, y + 16, 12, 12); ctx.fillStyle = "#111"; ctx.fillText(s, x + 16 + k * 80, y + 26); }); return; }
    const sc = ASA.makeScale(spec), tf = spec.log ? (t) => spec.min * Math.pow(spec.max / spec.min, t) : (t) => spec.min + (spec.max - spec.min) * t;
    for (let k = 0; k < w; k++) { ctx.fillStyle = sc(tf(k / w)) || "#ccc"; ctx.fillRect(x + k, y + 16, 1, 10); }
    ctx.fillStyle = "#111"; ctx.fillText(fmt(spec.min), x, y + 38); ctx.fillText(fmt(tf(0.5)), x + w / 2 - 10, y + 38); ctx.fillText(fmt(spec.max), x + w - 24, y + 38);
  }
  let curVals = null;
  function redraw() {
    const l = LK[S.layer]; curVals = draw(mapA, l, S.scA, $("titleA"), $("legendA"));
    if (S.compare) { const lb = LK[$("layerB").value]; draw(mapB, lb, S.scB || S.scA, $("titleB"), $("legendB")); }
    $("layerInfo").innerHTML = `<span class="tag">${esc(l.kind)}</span> ${l.unit ? "unit: " + esc(l.unit) : ""}`;
    const spec = scaleFor(l); $("scaleMin").value = spec.min ?? ""; $("scaleMax").value = spec.max ?? ""; $("scaleMin").disabled = $("scaleMax").disabled = spec.type === "cat";
    const lb = S.compare ? LK[$("layerB").value] : null, mcShown = l.mc || (lb && lb.mc), staticShown = !l.dyn && (!lb || !lb.dyn);
    $("scnNote").hidden = !(mcShown || staticShown);
    $("scnNote").textContent = mcShown ? "The β slider does not apply to the Monte Carlo layer shown (probabilities and removal gains sample β 1.14–1.20)."
      : "The layer shown is not affected by the scenario controls (see the basis under the map title).";
    schedule();
  }

  // ---------- filters
  const RANGE_KEYS = [["SiO2", "SiO₂ (mg/L)"], ["Ca", "Ca (mg/L)"], ["Mg", "Mg (mg/L)"], ["CaMg", "Ca/Mg (molar)"], ["pH", "pH"], ["I_feed", "Ionic strength (mol/kg)"], ["T_gw", "Groundwater T (°C)"],
                      ["R", "Recovery F3 (MC median)"], ["P75", "P(supersat.) at 75 %"], ["unc", "Recovery uncertainty"]];
  function buildFilters() {
    const chk = (name, items, setKey) => `<details class="filt"><summary>${name}</summary><div class="checks">${items.map((t, k) => `<label><input type="checkbox" data-set="${setKey}" value="${k}"> ${esc(t)}</label>`).join("")}</div></details>`;
    const rng = RANGE_KEYS.map(([k, t]) => { const s = ASA.summary(Array.from(col(k)).filter((x) => x === x)); return `<label class="row">${t}<span><input class="num" type="number" step="any" data-rng="${k}" data-b="0" placeholder="${fmt(s.min)}"> – <input class="num" type="number" step="any" data-rng="${k}" data-b="1" placeholder="${fmt(s.max)}"></span></label>`; }).join("");
    $("filters").innerHTML = chk("States", M.states, "states") + chk("Regions", REG, "regions") + chk("Data sources", M.sources, "sources") +
      `<details class="filt" open><summary>Value ranges</summary>${rng}</details>
       <details class="filt"><summary>Metals and data availability</summary>
       <label class="row">Al/Fe <select id="fMetal"><option value="any">any</option><option value="has_data">has Al/Fe data</option><option value="sensitive">metal-sensitive (W2)</option><option value="not_sensitive">has data, not sensitive</option></select></label>
       <label><input type="checkbox" id="fTmeas"> groundwater temperature measured</label></details>`;
    $("filters").addEventListener("change", onFilter); $("filters").addEventListener("input", debounce(onFilter, 250));
  }
  function onFilter() {
    const F = S.F; F.states.clear(); F.regions.clear(); F.sources.clear(); F.ranges = {};
    document.querySelectorAll("[data-set]:checked").forEach((e) => F[e.dataset.set].add(+e.value));
    document.querySelectorAll("[data-rng]").forEach((e) => { if (e.value === "") return; const k = e.dataset.rng; F.ranges[k] = F.ranges[k] || [null, null]; F.ranges[k][+e.dataset.b] = +e.value; });
    F.metal = $("fMetal").value; F.Tmeasured = $("fTmeas").checked; applyMask();
  }
  let mask = new Uint8Array(N).fill(1);
  function applyMask() { let c = 0; for (let i = 0; i < N; i++) { mask[i] = ASA.passes(B, i, S.F) ? 1 : 0; c += mask[i]; }
    mapA.setMask(mask); mapB.setMask(mask); $("filterCount").textContent = `${c.toLocaleString()} of ${N.toLocaleString()} sites pass the filters`; schedule(); }
  $("clearFilters").onclick = () => { document.querySelectorAll("[data-set]").forEach((e) => (e.checked = false)); document.querySelectorAll("[data-rng]").forEach((e) => (e.value = ""));
    $("fMetal").value = "any"; $("fTmeas").checked = false; onFilter(); };

  // ---------- statistics (filters + current view)
  function inViewIdx() {
    const [x0, y1] = mapA.toWorld(0, 0), [x1, y0] = mapA.toWorld(mapA.W, mapA.H), out = [];
    for (let i = 0; i < N; i++) if (mask[i] && mapA.X[i] >= x0 && mapA.X[i] <= x1 && mapA.Y[i] >= y0 && mapA.Y[i] <= y1) out.push(i);
    return out;
  }
  function regionRows(ids, vals) {
    const rows = [];
    REG.forEach((r, k) => { const s = ids.filter((i) => col("regions")[i] & (1 << k)); rows.push(rowStats(r, s, vals)); });
    M.states.forEach((st, k) => { const s = ids.filter((i) => col("state")[i] === k); if (s.length) rows.push(rowStats("State: " + st, s, vals)); });
    return rows;
  }
  function rowStats(name, s, vals) {
    const cur = ASA.summary(s.map((i) => (vals && vals[i] === vals[i]) ? vals[i] : null)), R = ASA.summary(s.map((i) => v("R", i))), sr = scenarioArrays(S.scA).R;
    const below = s.filter((i) => v("R", i) != null && v("R", i) < 0.75).length, nR = s.filter((i) => v("R", i) != null).length;
    return { name, n: s.length, cur, R, shareLt75: nR ? below / nR : null, scnMed: ASA.summary(s.map((i) => sr[i] === sr[i] ? sr[i] : null)).median };
  }
  function renderStats() {
    const l = LK[S.layer], ids = inViewIdx(), s = ASA.summary(ids.map((i) => (curVals && curVals[i] === curVals[i]) ? curVals[i] : null));
    const R = ASA.summary(ids.map((i) => v("R", i))), sr = scenarioArrays(S.scA).R, Rs = ASA.summary(ids.map((i) => (sr[i] === sr[i] ? sr[i] : null)));
    const rows = regionRows(ids, curVals);
    $("stats").innerHTML = `<p class="note">Statistics for sites that pass the filters <b>and</b> lie in the current map view (${ids.length.toLocaleString()} sites).</p>
      <table><tr><th>${esc(l.label)}</th><th class="v">value</th></tr>${l.cat ? catRows(ids) : ["n", "median", "p10", "p90", "mean", "min", "max"].map((k) => `<tr><td>${k}</td><td class="v">${fmt(s[k])}</td></tr>`).join("")}</table>
      <h3>Silica-limited recovery</h3><table><tr><th></th><th class="v">median</th><th class="v">p10</th><th class="v">p90</th></tr>
      <tr><td>F3 Monte Carlo median <span class="tag">Model</span></td><td class="v">${fmt(R.median)}</td><td class="v">${fmt(R.p10)}</td><td class="v">${fmt(R.p90)}</td></tr>
      <tr><td>Scenario, central <span class="tag">Scenario</span></td><td class="v">${fmt(Rs.median)}</td><td class="v">${fmt(Rs.p10)}</td><td class="v">${fmt(Rs.p90)}</td></tr></table>
      <h3>Regions and states <small>(in view, filtered; "share R&lt;0.75" = share of sites with F3 MC median below 0.75)</small></h3><table><tr><th>group</th><th class="v">n</th><th class="v">layer median</th><th class="v">R median</th><th class="v">share R&lt;0.75</th><th class="v">scenario R</th></tr>
      ${rows.filter((r) => r.n).map((r) => `<tr><td>${esc(r.name)}</td><td class="v">${r.n}</td><td class="v">${fmt(r.cur.median)}</td><td class="v">${fmt(r.R.median)}</td><td class="v">${fmt(r.shareLt75)}</td><td class="v">${fmt(r.scnMed)}</td></tr>`).join("")}</table>`;
    S.lastRegions = rows;
  }
  function catRows(ids) { const c = new Array(SEC.length).fill(0); let n = 0; for (const i of ids) { const x = curVals[i]; if (x === x) { c[x]++; n++; } } return SEC.map((s, k) => `<tr><td>${s}</td><td class="v">${c[k]} (${n ? fmt(c[k] / n) : "–"})</td></tr>`).join(""); }

  // ---------- charts
  const SC_KEYS = [["SiO2", "SiO₂"], ["Ca", "Ca"], ["Mg", "Mg"], ["CaMg", "Ca/Mg"], ["pH", "pH"], ["I_feed", "I"], ["T_gw", "T_gw"], ["R", "R (F3)"], ["unc", "uncertainty"], ["dRdT", "dR/dT"]];
  function renderCharts() {
    if ($("tab-charts").hidden) return;
    const l = LK[S.layer], ids = inViewIdx(), spec = scaleFor(l);
    if (curVals) Charts.histogram($("chHist"), ids.map((i) => curVals[i]), { log: spec.log, min: spec.type === "cat" ? 0 : spec.min, max: spec.type === "cat" ? 3 : spec.max, xlabel: `${l.label} ${l.unit ? "(" + l.unit + ")" : ""}`, unit: l.unit, bins: spec.type === "cat" ? 4 : 30, color: spec.type === "cat" ? null : ASA.makeScale(spec) });
    const xk = $("scX").value, yk = $("scY").value, xs = new Array(N).fill(null), ys = new Array(N).fill(null);
    for (const i of ids) { xs[i] = v(xk, i); ys[i] = v(yk, i); }
    Charts.scatter($("chScatter"), xs, ys, { xlabel: xk + (B.cols[xk].unit ? ` (${B.cols[xk].unit})` : ""), ylabel: yk, xlog: ["SiO2", "Ca", "Mg", "CaMg", "I_feed"].includes(xk), label: (i) => M.site_ids[i], onPick: (i) => selectSite(i, true) });
    const rr = (S.lastRegions || []).filter((r) => r.n && !r.name.startsWith("State"));
    Charts.rangeRows($("chRegions"), rr.map((r) => ({ label: r.name, n: r.n, lo: r.cur.p25, med: r.cur.median, hi: r.cur.p75, extra: r.shareLt75 == null ? "" : fmt(r.shareLt75) })),
      { xr: spec.type === "cat" ? [0, 3] : (spec.log ? [spec.min, spec.max] : [spec.min, spec.max]), xlabel: `${l.label} (median, IQR)`, ref: l.key.startsWith("R") ? 0.75 : null, extraLabel: "share of sites R<0.75" });
    const sr = scenarioArrays(S.scA).R, br = scenarioArrays(BASE).R;
    Charts.cdf($("chCdf"), [{ label: "F3 MC median", values: ids.map((i) => v("R", i)), color: getComputedStyle(document.body).getPropertyValue("--series-1") },
                             { label: "scenario (central)", values: ids.map((i) => sr[i]), color: getComputedStyle(document.body).getPropertyValue("--series-2") },
                             { label: "baseline (central)", values: ids.map((i) => br[i]), color: "#8b8a85" }], { xlabel: "silica-limited recovery", xr: [0, 1] });
    const fac = [["SiO2", "SiO₂"], ["pH", "pH"], ["Ca", "Ca"], ["Mg", "Mg"], ["Na", "NaCl"], ["T", "T"]];
    Charts.bars($("chControls"), fac.map(([k, t]) => { const a = ids.map((i) => v("phi_" + k, i)).filter((x) => x != null); return { label: t, value: a.length ? a.reduce((s, x) => s + Math.abs(x), 0) / a.length : null }; }), { xlabel: "mean |contribution| (recovery fraction)" });
  }

  // ---------- site inspector
  const NA = '<span class="na">not available</span>';
  const row = (k, x, unit, tag) => `<tr><td>${k}${tag ? ` <span class="tag">${tag}</span>` : ""}</td><td class="v">${x == null ? NA : fmt(x) + (unit ? " " + unit : "")}</td></tr>`;
  function selectSite(i, zoom) {
    S.sel = i; mapA.select(i); mapB.select(i); if (zoom) { mapA.view.cx = mapA.X[i]; mapA.view.cy = mapA.Y[i]; mapA.view.s = Math.max(mapA.view.s, 3); mapA._changed(); }
    showTab("site"); const srcs = M.sources.filter((_, k) => col("sources")[i] & (1 << k)), regs = REG.filter((_, k) => col("regions")[i] & (1 << k));
    const sc = S.scA, scR = scenarioArrays(sc).R[i], scSI = scenarioArrays(sc).SI[i], st = col("state")[i], dom = col("domain")[i];
    const phi = [["SiO2", "SiO₂"], ["pH", "pH"], ["Ca", "Ca"], ["Mg", "Mg"], ["Na", "NaCl"], ["T", "T"]].map(([k, t]) => row(t, v("phi_" + k, i), "", ""));
    const TSRC_TAG = ["Measured", "Prior: Benz et al. 2024 + bias", "Prior fallback: SILO MAAT + bias", "Prior fallback: 25 °C + bias"];
    const ts = B.cols.T_gw_source ? col("T_gw_source")[i] : (col("T_measured")[i] === 1 ? 0 : 255);
    $("site").innerHTML = `<h3>${esc(M.site_ids[i])}</h3>
      <table>${row("Latitude", v("lat", i), "°")}${row("Longitude", v("lon", i), "°")}<tr><td>State</td><td class="v">${M.states[st] != null ? esc(M.states[st]) : NA}</td></tr>
      <tr><td>Region(s)</td><td class="v">${esc(regs.join(", ")) || '<span class="na">outside the predefined regions</span>'}</td></tr><tr><td>Data source(s)</td><td class="v">${esc(srcs.join(", ")) || NA}</td></tr>
      ${row("Repeat samples", v("n_samples", i))}<tr><td>SiO₂ range over samples</td><td class="v">${v("SiO2_min", i) == null ? NA : `${fmt(v("SiO2_min", i))}–${fmt(v("SiO2_max", i))} mg/L`}</td></tr></table>
      <h3>Measured composition <small>(site median)</small></h3><table>${row("SiO₂", v("SiO2", i), "mg/L", "Measured")}${row("Ca", v("Ca", i), "mg/L", "Measured")}${row("Mg", v("Mg", i), "mg/L", "Measured")}
      ${row("Ca/Mg", v("CaMg", i), "mol/mol", "Measured")}${row("pH", v("pH", i), "", "Measured")}${row("Al", v("Al", i), "mg/L", "Measured")}${row("Fe", v("Fe", i), "mg/L", "Measured")}${row("Ionic strength", v("I_feed", i), "mol/kg", "Derived")}</table>
      <h3>Temperature</h3><table>${row("Groundwater T", v("T_gw", i), "°C", TSRC_TAG[ts] || "Prior (modelled)")}${row("Membrane T, F3", v("T_mem", i), "°C", "Model input")}${row("Feed T, F1", v("T_feed", i), "°C", "Model input")}</table>
      <h3>Silica-limited recovery <small>(thermodynamic, SiO₂(am))</small></h3><table>${row("F3, MC median", v("R", i), "", "Model")}<tr><td>F3, p10 – p90 <span class="tag">Uncertainty</span></td><td class="v">${v("R_p10", i) == null ? NA : `${fmt(v("R_p10", i))} – ${fmt(v("R_p90", i))}`}</td></tr>${row("F1, MC median", v("R_F1", i), "", "Model")}
      ${row("F3 central (deterministic)", v("R_central", i), "", "Model")}${row("Scenario (central)", scR === scR ? scR : null, "", "Scenario")}${row("Central SI at target recovery", scSI === scSI ? scSI : null, "", "Scenario")}</table>${cfMem(sc) >= CF_MAX - 1e-12 ? `<p class="note">SI at target recovery: ${esc(cfMessage(sc))}</p>` : ""}
      <p class="note">Pitzer validation domain: ${M.domains[dom] != null ? esc(M.domains[dom]) : NA} (validated I ≤ 1 mol/kg; weak support 1–4; outside > 4)</p>
      <table><tr><th>P(supersaturated) at</th>${PR.map((r) => `<th class="v">${r}%</th>`).join("")}</tr>
      <tr><td>F3 <span class="tag">MC</span></td>${PR.map((r) => `<td class="v">${v("P" + r, i) == null ? "–" : fmt(v("P" + r, i))}</td>`).join("")}</tr>
      <tr><td>F1 <span class="tag">MC</span></td>${PR.map((r) => `<td class="v">${v("P" + r + "_F1", i) == null ? "–" : fmt(v("P" + r + "_F1", i))}</td>`).join("")}</tr></table>
      <h3>Pretreatment scenarios <small>(hypothetical silica removal)</small></h3><table>${row("Δrecovery, 25 % removal", v("dR_rem25", i), "", "MC")}${row("Δrecovery, 50 % removal", v("dR_rem50", i), "", "MC")}${row("Δrecovery, 75 % removal", v("dR_rem75", i), "", "MC")}</table>
      <h3>Controls <small>(Shapley, 25 °C, vs national reference)</small></h3><table>${phi.join("")}<tr><td>Dominant</td><td class="v">${col("SiO2_dominant")[i] === 255 ? NA : col("SiO2_dominant")[i] ? "SiO₂" : "other than SiO₂"}</td></tr>
      <tr><td>Strongest after SiO₂</td><td class="v">${SEC[col("secondary")[i]] != null ? esc(SEC[col("secondary")[i]]) : NA}</td></tr>${row("Temperature sensitivity", v("dRdT", i), "per °C", "Model")}</table>
      <h3>Metals (W2)</h3><table>${row("Samples with Al/Fe data", v("metal_n", i))}${row("Metal-sensitive samples", v("metal_n", i) ? v("metal_sens", i) : null)}</table>
      <h3>Saturation index along the concentration path <small>(central; scenario vs baseline)</small></h3><div class="chart"><canvas id="chSite"></canvas></div>
      <button id="siteExport" class="small">Export this site (CSV)</button>`;
    const curvePts = (sc2) => { const out = []; for (let r = 0; r <= 0.9 + 1e-9; r += 0.02) { const s = ASA.siAtRecovery(B, i, sc2, Math.min(r, 0.8999)); out.push([r, s]); } return out; };
    Charts.curve($("chSite"), null, { xlabel: "bulk water recovery", ylabel: "SI SiO₂(am) at membrane", empty: "no SI path available for this site",
      series: [{ pts: curvePts(sc), color: getComputedStyle(document.body).getPropertyValue("--series-2"), label: "scenario" }, { pts: curvePts(BASE), color: getComputedStyle(document.body).getPropertyValue("--series-1"), label: "baseline F3" }] });
    $("siteExport").onclick = () => exportSite(i);
  }
  // Charts.curve signature guard: first argument pts unused when series given
  const _curve = Charts.curve; Charts.curve = (c, pts, o) => _curve(c, pts || (o.series && o.series[0] ? o.series[0].pts : []), o);

  // ---------- hover / click
  const tt = $("tooltip");
  function hover(map, which) {
    return (px, py, hit, ll) => {
      if (px == null) { tt.hidden = true; return; }
      if (which === "A") $("coords").textContent = `lon ${ll[0].toFixed(3)}°, lat ${ll[1].toFixed(3)}°`;
      if (!hit) { tt.hidden = true; return; }
      const l = which === "A" ? LK[S.layer] : LK[$("layerB").value], vals = map.values; let html;
      if (hit.type === "cell") { const a = hit.ids.map((i) => vals[i]).filter((x) => x === x).sort((p, q) => p - q);
        const m = a.length >> 1, med = a.length % 2 ? a[m] : 0.5 * (a[m - 1] + a[m]);          // same cell statistic as the map colour (map.js)
        html = `<b>${hit.ids.length} measured site(s) in cell</b><br>${esc(l.label)}: ${l.cat ? esc(SEC[mode(a)] ?? "–") : fmt(l.agg === "count" ? hit.ids.length : l.agg === "mean" ? a.reduce((s, x) => s + x, 0) / a.length : med)} ${esc(l.unit)}<br><span class="na">${l.cat ? "most frequent class" : l.agg === "count" ? "sites in cell" : l.agg === "mean" ? "cell mean" : "cell median"}; click to zoom in</span>`; }
      else { const i = hit.i; html = `<b>${esc(M.site_ids[i])}</b><br>${esc(l.label)}: ${l.cat ? esc(SEC[vals[i]] ?? "–") : fmt(vals[i])} ${esc(l.unit)}<br>SiO₂ ${fmt(v("SiO2", i))} mg/L · R(F3) ${fmt(v("R", i))}`; }
      const r = map.c.getBoundingClientRect(), w = document.querySelector(".mapwrap").getBoundingClientRect();
      tt.innerHTML = html; tt.hidden = false; tt.style.left = (r.left - w.left + px + 14) + "px"; tt.style.top = (r.top - w.top + py + 10) + "px";
    };
  }
  const mode = (a) => { const c = {}; let b = null, n = 0; for (const x of a) { c[x] = (c[x] || 0) + 1; if (c[x] > n) { n = c[x]; b = x; } } return b; };
  mapA.onHover = hover(mapA, "A"); mapB.onHover = hover(mapB, "B");
  const click = (map) => (px, py, hit) => { if (!hit) return; if (hit.type === "cell") map.zoomAt(px, py, 3); else selectSite(hit.i, false); };
  mapA.onClick = click(mapA); mapB.onClick = click(mapB);

  // ---------- scenario controls
  function readScenario() {
    const sc = S.scA; sc.Tmode = $("sTmode").value; sc.T = +$("sT").value; sc.f = +$("sF").value / 100; sc.beta = +$("sB").value; sc.r = +$("sR").value / 100;
    $("sTrow").style.display = sc.Tmode === "fixed" ? "" : "none"; $("sTo").textContent = sc.T + " °C"; $("sFo").textContent = Math.round(sc.f * 100) + " %"; $("sBo").textContent = sc.beta.toFixed(2); $("sRo").textContent = rInt(sc) + " %";
    const e = ASA.validScenario(sc); if (cfMem(sc) >= CF_MAX - 1e-12) e.push(cfMessage(sc).replace(", so this layer is not drawn", " (layer ‘Central SI at target recovery’ and the inspector value)"));
    $("scnWarn").hidden = !e.length; $("scnWarn").textContent = e.join(" ");
    buildScB(); if (S.sel >= 0) selectSite(S.sel, false); redraw();
  }
  // right-map scenario = the left scenario (beta, target, ...) with its own removal and temperature; rebuilt on every change of either side
  function buildScB() { S.scB = $("bScn").checked ? Object.assign({}, S.scA, { f: +$("bF").value / 100, Tmode: $("bTmode").value, T: +$("bT").value }) : null; }
  ["sTmode", "sT", "sF", "sB", "sR"].forEach((k) => $(k).addEventListener("input", debounce(readScenario, 120)));
  function readScenarioB() {
    $("bScnCtl").hidden = !$("bScn").checked; buildScB(); $("bFo").textContent = $("bF").value + " %"; $("bTo").textContent = $("bT").value + " °C";
    redraw();
  }
  ["bScn", "bF", "bTmode", "bT", "layerB"].forEach((k) => $(k).addEventListener("input", debounce(readScenarioB, 120)));

  // ---------- UI wiring
  function fillLayerSelect(sel) { let html = "", grp = null; for (const l of L) { if (l.group !== grp) { if (grp) html += "</optgroup>"; html += `<optgroup label="${esc(l.group)}">`; grp = l.group; } html += `<option value="${esc(l.key)}">${esc(l.label)}</option>`; } sel.innerHTML = html + "</optgroup>"; }
  fillLayerSelect($("layer")); fillLayerSelect($("layerB")); $("layer").value = S.layer; $("layerB").value = "R_p10";
  $("layer").onchange = () => { S.layer = $("layer").value; $("scaleWarn").hidden = true; redraw(); };
  $("dispMode").onchange = () => { mapA.opts.mode = mapB.opts.mode = $("dispMode").value; redraw(); };
  // colour-scale limits: an empty field keeps the default; invalid limits are rejected with a message and the previous scale stays
  $("scaleMin").onchange = $("scaleMax").onchange = () => {
    const l = LK[S.layer], def = l.scale, num = (el, d) => { const t = el.value.trim(); return t === "" ? d : (Number.isFinite(Number(t)) ? Number(t) : NaN); };
    const mn = num($("scaleMin"), def.min), mx = num($("scaleMax"), def.max); let why = null;
    if (!Number.isFinite(mn) || !Number.isFinite(mx)) why = "Colour-scale limits must be numbers.";
    else if (mn >= mx) why = `The minimum (${fmt(mn)}) must be below the maximum (${fmt(mx)}).`;
    else if (def.log && mn <= 0) why = `This layer uses a logarithmic colour scale, so the minimum must be greater than 0 (entered: ${fmt(mn)}).`;
    else if (def.type === "div" && def.center != null && !(mn < def.center && def.center < mx)) why = `This diverging scale is centred on ${fmt(def.center)}; the limits must lie on either side of it.`;
    if (why) { redraw(); $("scaleWarn").textContent = why + " The previous scale is kept."; $("scaleWarn").hidden = false; return; }
    S.scaleOverride[S.layer] = { min: mn, max: mx }; $("scaleWarn").hidden = true; redraw();
  };
  $("scaleReset").onclick = () => { delete S.scaleOverride[S.layer]; $("scaleWarn").hidden = true; redraw(); };
  $("btnReset").onclick = () => { mapA.fitAustralia(); };
  $("btnCompare").onclick = () => { S.compare = !S.compare; $("btnCompare").setAttribute("aria-pressed", S.compare); $("boxB").hidden = !S.compare; $("maps").classList.toggle("compare", S.compare);
    setTimeout(() => { mapA.resize(); mapB.resize(); mapB.setView(mapA.view, true); redraw(); }, 30); };
  $("btnTheme").onclick = () => { const d = document.documentElement, cur = d.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); d.dataset.theme = cur === "dark" ? "light" : "dark"; redraw(); mapA.render(); mapB.render(); };
  $("btnFull").onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); };
  $("btnAbout").onclick = () => { $("aboutBody").innerHTML = window.ASA_ABOUT(); $("about").showModal(); };
  // ---------- how to cite (text from citation.json via js/citation.js; nothing is invented here)
  function copyText(text, status) {
    if (window.ASA_APP) window.ASA_APP.lastCopied = text; const done = (ok) => { status.textContent = ok ? "Copied to clipboard." : "Copy not permitted by this browser: the text is selected; press Ctrl+C (Cmd+C)."; };
    const fallback = () => { const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; } t.remove();
      if (!ok) { const box = status.closest(".cite-entry").querySelector(".cite-box"), r = document.createRange(); r.selectNodeContents(box); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } done(ok); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), fallback); else fallback();
  }
  function openCite() {
    const C = window.ASA_CITATION; if (!C) { $("citeBody").innerHTML = "<h2 id='citeTitle'>How to cite</h2><p class='warn'>Citation metadata missing from this build.</p>"; $("cite").showModal(); return; }
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), entries = [
      ["software", `Software (version ${C.software.version}; primary citation)`, C.text.software, "p"], ["article", "Related work (optional, not required)", C.text.article, "p"], ["bibtex", "BibTeX", C.bibtex, "pre"]];
    $("citeBody").innerHTML = `<h2 id="citeTitle">How to cite</h2>
<p>If you use this software or its scientific outputs (maps, exported data, figures) in a publication, please cite the version-specific Zenodo software record of the version you used. This citation is self-contained; no other citation is required. Citation is requested as good scholarly practice; it is not a condition of the licence.</p>` +
      entries.map(([k, t, txt, tag]) => `<div class="cite-entry"><h3>${t}</h3><div class="cite-box"><${tag} id="cite_${k}">${esc(txt)}</${tag}></div><div class="cite-actions"><button data-copy="${k}">Copy ${k === "bibtex" ? "BibTeX" : "citation"}</button><span class="cite-status" aria-live="polite"></span></div></div>`).join("") +
      `<p class="note">Software DOI (Zenodo): ${C.software.doi ? esc(C.software.doi) : esc(C.software.doi_placeholder || "pending")}. Machine-readable metadata: <code>CITATION.cff</code> in the release folder.</p>
<h3>Licence</h3><p>Original software code: <b>MIT License</b>. It is free for academic, personal, commercial, industry and government use, modification and redistribution; no permission is required. Keep the copyright and licence notice in redistributed copies. Third-party data keep their original licences, and model outputs computed by the project are CC BY 4.0 (see About &amp; methods, <code>NOTICE.md</code>, <code>THIRD_PARTY_AND_DATA_ATTRIBUTION.md</code>).</p>
<p class="note">Creators: ${esc(C.software.authors.map((a) => a["given-names"] + " " + a["family-names"]).join(" and "))}. ${esc(C.software.affiliation_statement)}</p>`;
    $("citeBody").querySelectorAll("[data-copy]").forEach((b) => b.onclick = () => copyText(b.dataset.copy === "bibtex" ? C.bibtex : C.text[b.dataset.copy], b.nextElementSibling));
    $("cite").showModal();
  }
  $("btnCite").onclick = openCite; $("citeLink").onclick = (e) => { e.preventDefault(); openCite(); };
  const citeLine = () => { const C = window.ASA_CITATION; return C ? `Please cite: ${C.text.software}` : "Please cite this software version (Zenodo software record)."; };
  document.querySelectorAll(".collapse").forEach((b) => b.onclick = () => { const p = $(b.dataset.target); p.classList.toggle("collapsed"); document.querySelector(".layout").classList.toggle(b.dataset.target + "-collapsed"); setTimeout(() => { mapA.resize(); mapB.resize(); }, 50); });
  document.querySelectorAll(".tabs button").forEach((b) => b.onclick = () => showTab(b.dataset.tab));
  function showTab(t) { document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t)); ["site", "stats", "charts"].forEach((k) => ($("tab-" + k).hidden = k !== t)); if (t === "charts") renderCharts(); if (t === "stats") renderStats(); }
  for (const id of ["scX", "scY"]) { $(id).innerHTML = SC_KEYS.map(([k, t]) => `<option value="${k}">${t}</option>`).join(""); $(id).onchange = renderCharts; }
  $("scX").value = "SiO2"; $("scY").value = "R";
  $("btnExport").onclick = (e) => { e.stopPropagation(); $("exportMenu").classList.toggle("open"); }; document.addEventListener("click", () => $("exportMenu").classList.remove("open"));
  document.querySelectorAll("[data-exp]").forEach((b) => b.onclick = () => ({ png: exportPNG, csv: exportCSV, site: () => S.sel >= 0 ? exportSite(S.sel) : alert("Select a site first."), regions: exportRegions, scenario: exportScenario })[b.dataset.exp]());

  // ---------- search
  const dl = $("searchlist"); dl.innerHTML = REG.concat(M.states).map((x) => `<option value="${esc(x)}">`).join("");
  $("search").addEventListener("change", () => {
    const q = $("search").value.trim(); if (!q) return;
    const ll = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (ll) { let la = +ll[1], lo = +ll[2]; if (la > 0 && lo < 0) [la, lo] = [lo, la]; const p = ASA.proj(lo, la); mapA.view.cx = p[0]; mapA.view.cy = p[1]; mapA.view.s = Math.max(mapA.view.s, 4); mapA._changed(); return; }
    if (REG.includes(q)) { const e = mapA.regionExtent(q); if (e) mapA.fitBox(...e); return; }
    const si = M.states.indexOf(q); if (si >= 0) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < N; i++) if (col("state")[i] === si) { x0 = Math.min(x0, mapA.X[i]); x1 = Math.max(x1, mapA.X[i]); y0 = Math.min(y0, mapA.Y[i]); y1 = Math.max(y1, mapA.Y[i]); } mapA.fitBox(x0, x1, y0, y1); return; }
    const ql = q.toLowerCase(), i = M.site_ids.findIndex((s) => s.toLowerCase().includes(ql)); if (i >= 0) selectSite(i, true); else alert("No region, state, site or coordinate matches “" + q + "”.");   // alert() shows plain text
  });

  // ---------- exports
  function download(name, text, type) { const a = document.createElement("a"); a.href = typeof text === "string" && text.startsWith("data:") ? text : URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  const stamp = () => new Date().toISOString().replace(/[:]/g, "").slice(0, 15);
  const header = () => [`# Australian Silica Atlas Explorer v${window.ASA_BUILD.version} (data build ${window.ASA_BUILD.built_utc}); exported ${new Date().toISOString()}`,
    "# Thermodynamic tier: SiO2(am) saturation-limited recovery; NOT kinetic scaling risk or operational membrane limits.",
    `# Scenario: ${JSON.stringify(S.scA)}; filters: ${JSON.stringify({ states: [...S.F.states].map((k) => M.states[k]), regions: [...S.F.regions].map((k) => REG[k]), sources: [...S.F.sources].map((k) => M.sources[k]), ranges: S.F.ranges, metal: S.F.metal, Tmeasured: S.F.Tmeasured })}`,
    "# Attribution: hydrochemistry © Commonwealth of Australia (Geoscience Australia) 2022; © Crown in right of the State of South Australia (DEW); NT DEPWS: Supplied by the Department of Environment and Natural Resources. Copyright Northern Territory Government (CC BY 4.0); © Commonwealth of Australia (Bioregional Assessment Programme) and © State of Queensland (DNRM); © State of Queensland (OGIA); © State of New South Wales (Office of Water; CC BY 3.0 AU); CSIRO Continental Scale Hydrogeochemical Data Collection v4, Reid et al. 2023, doi:10.25919/fxy3-pj89 (CC BY 4.0). Boundaries © Commonwealth of Australia (ABS) (CC BY 4.0). Groundwater-T prior Benz et al. 2024 (CC0); air temperature SILO, Queensland Government (CC BY 4.0; Jeffrey et al. 2001). Unless stated, CC BY 4.0.",
    "# Changes were made: custodian records were harmonised, quality-filtered (charge balance <= 10 %, measured alkalinity, duplicates removed) and reduced to site medians; model columns were computed by the project; boundaries simplified; SILO reduced to climatologies. See THIRD_PARTY_AND_DATA_ATTRIBUTION.md.",
    "# Licence: third-party data keep their source licences (above); model outputs computed by the project are CC BY 4.0; application code MIT.",
    "# " + citeLine()];
  function exportCSV() {
    const keys = Object.keys(B.cols).filter((k) => !["regions", "sources", "state", "domain", "secondary"].includes(k)), sa = scenarioArrays(S.scA), lines = header();
    lines.push("# units: " + keys.map((k) => `${k}=${B.cols[k].unit || "-"}`).join("; ") + "; R_scenario=fraction; SI_target=SI");
    lines.push(["site_id", "state", "regions", "sources", "domain", "secondary_control", ...keys, "R_scenario_central", "SI_at_target_central"].join(","));
    for (let i = 0; i < N; i++) { if (!mask[i]) continue;
      const q = (s) => `"${String(s).replace(/"/g, '""')}"`, regs = REG.filter((_, k) => col("regions")[i] & (1 << k)).join(";"), srcs = M.sources.filter((_, k) => col("sources")[i] & (1 << k)).join(";");
      lines.push([q(M.site_ids[i]), q(M.states[col("state")[i]] ?? ""), q(regs), q(srcs), q(M.domains[col("domain")[i]] ?? ""), q(SEC[col("secondary")[i]] ?? ""), ...keys.map((k) => { const x = v(k, i); return x == null ? "" : x; }),
        sa.R[i] === sa.R[i] ? sa.R[i] : "", sa.SI[i] === sa.SI[i] ? sa.SI[i] : ""].join(",")); }
    download(`silica_atlas_filtered_${stamp()}.csv`, lines.join("\n"), "text/csv");
  }
  function exportSite(i) {
    const lines = header(); lines.push("field,value,unit,kind"); lines.push(`site_id,"${M.site_ids[i]}",,`);
    for (const k of Object.keys(B.cols)) { const c = B.cols[k], x = v(k, i); lines.push(`${k},${x == null ? "NA" : x},${c.unit || ""},${c.kind || ""}`); }
    const sa = scenarioArrays(S.scA); lines.push(`R_scenario_central,${sa.R[i] === sa.R[i] ? sa.R[i] : "NA"},fraction,scenario`); lines.push(`SI_at_target_central,${sa.SI[i] === sa.SI[i] ? sa.SI[i] : "NA"},SI,scenario`);
    download(`silica_atlas_site_${M.site_ids[i].replace(/[^A-Za-z0-9]+/g, "_").slice(0, 60)}.csv`, lines.join("\n"), "text/csv");
  }
  function exportRegions() { renderStats(); const l = LK[S.layer], lines = header(); lines.push(`# layer: ${l.label} (${l.unit}); statistics over filtered sites in the current view`);
    lines.push("group,n,layer_median,layer_p25,layer_p75,R_F3_MC_median,share_R_lt_0.75,R_scenario_central_median");
    for (const r of S.lastRegions || []) lines.push([`"${r.name}"`, r.n, r.cur.median ?? "", r.cur.p25 ?? "", r.cur.p75 ?? "", r.R.median ?? "", r.shareLt75 ?? "", r.scnMed ?? ""].join(","));
    download(`silica_atlas_regions_${stamp()}.csv`, lines.join("\n"), "text/csv"); }
  function exportScenario() { download(`silica_atlas_scenario_${stamp()}.json`, JSON.stringify({ application: "Australian Silica Atlas Explorer", version: window.ASA_BUILD.version, data_build: window.ASA_BUILD.built_utc,
    layer: S.layer, scenario: S.scA, compare_scenario: S.scB, filters: { states: [...S.F.states].map((k) => M.states[k]), regions: [...S.F.regions].map((k) => REG[k]), sources: [...S.F.sources].map((k) => M.sources[k]), ranges: S.F.ranges, metal: S.F.metal, Tmeasured: S.F.Tmeasured },
    view: mapA.view, domain: ASA.DOMAIN, note: "Thermodynamic tier; not kinetic scaling risk or operational membrane limits.", citation: citeLine() }, null, 1), "application/json"); }
  function exportPNG() { const l = LK[S.layer], spec = scaleFor(l);
    download(`silica_atlas_map_${stamp()}.png`, mapA.exportPNG(l.label, (x, X, Y, W) => legendCanvas(x, X, Y, W, l, spec),
      [scenarioText(S.scA, l), `Australian Silica Atlas Explorer v${window.ASA_BUILD.version}. Thermodynamic SiO2(am) saturation tier; not kinetic scaling risk or operational limits. ${mapA.aggregated() ? "Cells: median of measured sites (no interpolation)." : "Individual measured sites."}`,
       "Boundaries © Commonwealth of Australia (ABS) (CC BY 4.0); hydrochemistry GA, SA DEW, NT DEPWS, QLD DNRM (BA Programme)/OGIA, NSW, CSIRO (CC BY; changes made).",
       "Groundwater-T prior Benz et al. 2024 (CC0); air temperature SILO, Queensland Government (CC BY 4.0).",
       `Please cite Australian Silica Atlas Explorer v${window.ASA_BUILD.version}, Zenodo software record (${window.ASA_CITATION && window.ASA_CITATION.software.doi ? "doi:" + window.ASA_CITATION.software.doi : "DOI pending"}; How to cite). Code MIT; data under source licences; model outputs CC BY 4.0.`].filter(Boolean)), "image/png"); }

  // ---------- misc
  function debounce(f, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }
  const schedule = debounce(() => { if (!$("tab-stats").hidden) renderStats(); if (!$("tab-charts").hidden) { renderStats(); renderCharts(); } }, 200);
  function viewInfo() { $("viewInfo").textContent = mapA.aggregated() ? "national/regional view: aggregated cells" : "site view: individual measured sites"; }
  window.ASA_APP = { B, S, L, LK, mapA, mapB, scenarioArrays, selectSite, applyMask, inViewIdx, redraw, readScenario, exportCSVText: null, mask: () => mask, openCite };
  if (/-rc\d*$/.test(window.ASA_BUILD.version)) { const t = document.createElement("span"); t.className = "tag rc"; t.title = "Release candidate: not yet published (About & methods)"; t.textContent = "v" + window.ASA_BUILD.version + " · release candidate"; document.querySelector(".brand").appendChild(t); }
  buildFilters(); readScenario(); applyMask(); viewInfo(); $("loading").remove();
  window.ASA_READY = true;
})();
