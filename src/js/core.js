/* Australian Silica Atlas Explorer: numerical core (no DOM; runs in browser and Node for tests).
   All scientific numbers come from the precomputed, validated atlas bundle. This file only decodes, projects, filters,
   summarises and re-evaluates the P3 recovery function on the bundled central SI grids. */
(function (root) {
  "use strict";
  // ---------- decoding
  function b64ToBytes(s) {
    if (typeof atob === "function") { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
    return new Uint8Array(Buffer.from(s, "base64"));
  }
  function decodeColumn(c) {
    const b = b64ToBytes(c.data).buffer;
    if (c.type === "f32") return new Float32Array(b);
    if (c.type === "u8") return new Uint8Array(b);
    return new Int32Array(b);
  }
  function missing(c, v) {                       // true if v is a missing value for column spec c
    if (c.type === "f32") return !(v === v);
    if (c.type === "u8") return v === 255;
    return v === -1;
  }
  function loadBundle(sitesJson, sigridJson) {
    const meta = sitesJson.meta, cols = {};
    for (const k in sitesJson.columns) { const c = sitesJson.columns[k]; cols[k] = Object.assign({}, c, { values: decodeColumn(c) }); delete cols[k].data; }
    const g = sigridJson ? new Int16Array(b64ToBytes(sigridJson.data).buffer) : null;
    return { meta, cols, n: meta.n_sites, sigrid: g, sigridShape: sigridJson ? sigridJson.shape : null };
  }
  function val(B, key, i) { const c = B.cols[key]; const v = c.values[i]; return missing(c, v) ? null : v; }

  // ---------- projection: spherical Albers equal-area conic (Australian Albers parameters)
  const R_E = 6371.0, D = Math.PI / 180, P1 = -18 * D, P2 = -36 * D, L0 = 132 * D, PH0 = 0;
  const NN = (Math.sin(P1) + Math.sin(P2)) / 2, CC = Math.cos(P1) ** 2 + 2 * NN * Math.sin(P1), RHO0 = Math.sqrt(CC - 2 * NN * Math.sin(PH0)) / NN;
  function proj(lon, lat) {
    const rho = Math.sqrt(CC - 2 * NN * Math.sin(lat * D)) / NN, th = NN * (lon * D - L0);
    return [R_E * rho * Math.sin(th), R_E * (RHO0 - rho * Math.cos(th))];
  }
  function unproj(x, y) {
    const X = x / R_E, Y = RHO0 - y / R_E, rho = Math.sign(NN) * Math.sqrt(X * X + Y * Y), th = Math.atan2(Math.sign(NN) * X, Math.sign(NN) * Y);
    const s = (CC - (rho * NN) ** 2) / (2 * NN);
    return [(L0 + th / NN) / D, Math.asin(Math.max(-1, Math.min(1, s))) / D];
  }

  // ---------- P3 recovery function (identical algorithm to analysis/geo/p3_aggregate.py: recover)
  const CF = [1, 1.5, 2, 3, 4, 5, 6.67, 10.0], LCF = CF.map(Math.log);
  function recover(si, beta) {                   // si: 8 SI values along CF (null/NaN -> -9 as in P3); beta: concentration polarisation
    const lb = Math.log(beta); let j = -1;
    for (let k = 0; k < 8; k++) { const s = (si[k] == null || si[k] !== si[k]) ? -9 : si[k]; if (s >= 0) { j = k; break; } }
    if (j < 0) return 1.0;
    const x = (k) => LCF[k] - lb, s = (k) => (si[k] == null || si[k] !== si[k]) ? -9 : si[k];
    let lc;
    if (j === 0) { lc = x(0); }                  // saturated at the first grid point (P3: lc = min(lc, x0) with jl = jh = 0 -> x0)
    else { const s0 = s(j - 1), s1 = s(j), x0 = x(j - 1), x1 = x(j); lc = (s1 !== s0) ? x0 + (0 - s0) * (x1 - x0) / (s1 - s0) : x0; }
    const R = lc > 0 ? 1 - Math.exp(-lc) : 0.0;
    return Math.min(1, Math.max(0, R));
  }
  // central SI path of site i at temperature T (°C, clipped to the grid), shifted by log10(1 - f)
  function siPath(B, i, T, f) {
    const [ns, nt, nc] = B.sigridShape, TG = B.meta.sigrid.T, sc = B.meta.sigrid.scale, miss = B.meta.sigrid.missing;
    const Tc = Math.min(TG[nt - 1], Math.max(TG[0], T));
    let k = 0; while (k < nt - 2 && Tc > TG[k + 1]) k++;
    const w = (Tc - TG[k]) / (TG[k + 1] - TG[k]), sh = Math.log10(1 - f), out = new Array(nc), base = i * nt * nc;
    let any = false;
    for (let c = 0; c < nc; c++) {
      const a = B.sigrid[base + k * nc + c], b = B.sigrid[base + (k + 1) * nc + c];
      if (a === miss || b === miss) { out[c] = null; continue; }
      out[c] = (a * (1 - w) + b * w) * sc + sh; any = true;
    }
    return any ? out : null;
  }
  // scenario: {Tmode: "F3"|"F1"|"fixed", T: number, f: 0..0.75, beta: 1.0..1.2}
  const DOMAIN = { T: [10, 45], f: [0, 0.75], beta: [1.0, 1.2], r: [0, 0.9] };
  function scenarioT(B, i, sc) { return sc.Tmode === "F3" ? val(B, "T_mem", i) : sc.Tmode === "F1" ? val(B, "T_feed", i) : sc.T; }
  function scenarioRecovery(B, i, sc) {
    const T = scenarioT(B, i, sc); if (T == null) return null;
    const p = siPath(B, i, T, sc.f); return p ? recover(p, sc.beta) : null;
  }
  // SI at the membrane surface for bulk recovery r (P3 interpolation in ln CF; r <= 0.9)
  function siAtRecovery(B, i, sc, r) {
    const T = scenarioT(B, i, sc); if (T == null) return null;
    const p = siPath(B, i, T, sc.f); if (!p) return null;
    const lx = Math.log(1 / (1 - r)) + Math.log(sc.beta);
    if (lx <= LCF[0]) return p[0];
    if (lx >= LCF[7]) return null;               // beyond the computed CF grid: not extrapolated
    let k = 0; while (LCF[k + 1] < lx) k++;
    if (p[k] == null || p[k + 1] == null) return null;
    const w = (lx - LCF[k]) / (LCF[k + 1] - LCF[k]); return p[k] * (1 - w) + p[k + 1] * w;
  }
  function validScenario(sc) {
    const e = [];
    if (sc.Tmode === "fixed" && (sc.T < DOMAIN.T[0] || sc.T > DOMAIN.T[1])) e.push("temperature outside the P3 grid (10–45 °C)");
    if (sc.f < DOMAIN.f[0] || sc.f > DOMAIN.f[1]) e.push("silica removal outside the verified range (0–75 %)");
    if (sc.beta < DOMAIN.beta[0] || sc.beta > DOMAIN.beta[1]) e.push("concentration polarisation outside the P3 range (1.00–1.20)");
    return e;
  }

  // ---------- statistics
  function quantile(sorted, q) { if (!sorted.length) return null; const p = (sorted.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo); }
  function summary(arr) {
    const a = arr.filter((v) => v != null && v === v).sort((x, y) => x - y);
    return { n: a.length, min: a[0] ?? null, p10: quantile(a, 0.1), p25: quantile(a, 0.25), median: quantile(a, 0.5), p75: quantile(a, 0.75), p90: quantile(a, 0.9), max: a.length ? a[a.length - 1] : null,
             mean: a.length ? a.reduce((s, v) => s + v, 0) / a.length : null };
  }

  // ---------- filters: {states:Set, regions:Set (bit idx), sources:Set (bit idx), ranges:{key:[lo,hi]}, metal:"any"|"sensitive"|"not_sensitive"|"has_data", Tmeasured:bool}
  function passes(B, i, F) {
    if (F.states && F.states.size && !F.states.has(B.cols.state.values[i])) return false;
    if (F.regions && F.regions.size) { const m = B.cols.regions.values[i]; let ok = false; for (const r of F.regions) if (m & (1 << r)) { ok = true; break; } if (!ok) return false; }
    if (F.sources && F.sources.size) { const m = B.cols.sources.values[i]; let ok = false; for (const s of F.sources) if (m & (1 << s)) { ok = true; break; } if (!ok) return false; }
    if (F.ranges) for (const k in F.ranges) { const [lo, hi] = F.ranges[k]; const v = val(B, k, i); if (v == null) return false; if (lo != null && v < lo) return false; if (hi != null && v > hi) return false; }
    if (F.metal && F.metal !== "any") {
      const n = B.cols.metal_n.values[i], s = B.cols.metal_sens.values[i];
      if (F.metal === "has_data" && !(n > 0)) return false;
      if (F.metal === "sensitive" && !(s > 0)) return false;
      if (F.metal === "not_sensitive" && !(n > 0 && s === 0)) return false;
    }
    if (F.Tmeasured && B.cols.T_measured.values[i] !== 1) return false;
    return true;
  }

  // ---------- colour scales (single-hue sequential; diverging with neutral midpoint; categorical validated)
  const RAMPS = {
    blue: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    purple: ["#e3dcf5", "#c5b8ea", "#a693dd", "#8670cf", "#6a52bb", "#4f3a9a", "#352570"],
    green: ["#d6efd9", "#addfb4", "#7fcb8b", "#4fb064", "#2b8f46", "#17702f", "#0a501d"],
    orange: ["#fde3cc", "#fbc499", "#f7a166", "#ef7d3a", "#d65f1c", "#ad460e", "#7d3106"],
    red: ["#fcd9d6", "#f6b0aa", "#ee857d", "#e15a52", "#c43c36", "#9c2823", "#6e1814"],
    grey: ["#e4e4e2", "#c8c7c3", "#aaa9a4", "#8b8a85", "#6d6c67", "#504f4b", "#33322f"],
  };
  const DIVERGING = ["#7d3106", "#d65f1c", "#f7a166", "#bdbbb4", "#a693dd", "#6a52bb", "#352570"];   // orange <- neutral grey -> purple
  const CATEGORICAL = ["#2a78d6", "#eda100", "#4a3aa7", "#e34948"];                                    // T, NaCl, pH, Ca+Mg (validated)
  function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function lerpColor(stops, t) {
    if (!(t === t)) return null;                 // NaN (e.g. an invalid scale) -> no colour instead of an exception
    t = Math.min(1, Math.max(0, t)); const p = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(p)), w = p - k;
    const a = hex2rgb(stops[k]), b = hex2rgb(stops[k + 1]);
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * w) + "," + Math.round(a[1] + (b[1] - a[1]) * w) + "," + Math.round(a[2] + (b[2] - a[2]) * w) + ")";
  }
  function makeScale(spec) {        // spec: {type:"seq"|"div"|"cat", ramp, min, max, log, center, categories}
    if (spec.type === "cat") return (v) => (v == null ? null : CATEGORICAL[v] || "#999");
    const stops = spec.type === "div" ? DIVERGING : RAMPS[spec.ramp || "blue"];
    const tf = spec.log ? Math.log10 : (x) => x, lo = tf(spec.min), hi = tf(spec.max), c = spec.center != null ? tf(spec.center) : null;
    if (!(Number.isFinite(lo) && Number.isFinite(hi) && hi > lo) || (spec.type === "div" && c != null && !(c > lo && c < hi))) return () => null;   // invalid limits: draw nothing, never throw
    return (v) => {
      if (v == null || v !== v || (spec.log && v <= 0)) return null;
      const x = tf(v);
      if (spec.type === "div" && c != null) return lerpColor(stops, x < c ? 0.5 * (x - lo) / (c - lo) : 0.5 + 0.5 * (x - c) / (hi - c));
      return lerpColor(stops, (x - lo) / (hi - lo));
    };
  }

  const API = { b64ToBytes, decodeColumn, missing, loadBundle, val, proj, unproj, recover, siPath, scenarioT, scenarioRecovery, siAtRecovery,
                validScenario, DOMAIN, CF, quantile, summary, passes, RAMPS, DIVERGING, CATEGORICAL, makeScale, lerpColor };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.ASA = API;
})(typeof window !== "undefined" ? window : this);
