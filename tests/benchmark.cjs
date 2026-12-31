/* Rendering benchmark with the complete 72,453-site dataset (headless Chromium).
   Usage: node tests/benchmark.cjs <release folder> <chromium exe> <out dir> <node_modules dir (playwright-core, maplibre-gl, leaflet)>
   Compares the application's Canvas 2D renderer with MapLibre GL JS (GeoJSON circle layer) and Leaflet (canvas renderer,
   circleMarkers). Note: headless Chromium renders WebGL in software (SwiftShader), which penalises MapLibre relative to a
   GPU desktop; results are reported with that caveat. */
"use strict";
const fs = require("fs"), path = require("path");
const [rel, exe, out, nm] = process.argv.slice(2); const { chromium } = require(path.join(nm, "playwright-core"));
fs.mkdirSync(out, { recursive: true });
const data = path.resolve(rel, "data", "sites.js"), core = path.resolve(rel, "js", "core.js");
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body,#m{margin:0;width:100%;height:100%}</style>${body.head || ""}</head><body><div id="m"></div>
<script src="file://${data}"></script><script src="file://${core}"></script><script>${body.js}</script></body></html>`;
const pts = `const B = ASA.loadBundle(window.ASA_SITES, null), N = B.n, F = []; for (let i = 0; i < N; i++) { const r = ASA.val(B, "R", i); F.push({ type: "Feature", properties: { R: r == null ? -1 : r }, geometry: { type: "Point", coordinates: [ASA.val(B, "lon", i), ASA.val(B, "lat", i)] } }); }`;
const pages = {
  maplibre: page({ head: `<link rel="stylesheet" href="file://${path.join(nm, "maplibre-gl/dist/maplibre-gl.css")}"><script src="file://${path.join(nm, "maplibre-gl/dist/maplibre-gl.js")}"></script>`,
    js: `${pts}; const t0 = performance.now(); const map = new maplibregl.Map({ container: "m", style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#fcfcfb" } }] }, center: [134, -26], zoom: 3.4, fadeDuration: 0 });
      map.on("load", () => { map.addSource("s", { type: "geojson", data: { type: "FeatureCollection", features: F } });
        map.addLayer({ id: "c", type: "circle", source: "s", paint: { "circle-radius": 2.5, "circle-color": ["interpolate", ["linear"], ["get", "R"], 0, "#cde2fb", 1, "#0d366b"] } });
        map.once("idle", async () => { const first = performance.now() - t0, fr = []; for (let k = 0; k < 30; k++) { const a = performance.now(); map.panBy([25, 10], { duration: 0 }); await new Promise((r) => map.once("idle", r)); fr.push(performance.now() - a); }
          window.RESULT = { first_render_ms: first, pan_frame_ms_median: fr.sort((x, y) => x - y)[15] }; }); });` }),
  leaflet: page({ head: `<link rel="stylesheet" href="file://${path.join(nm, "leaflet/dist/leaflet.css")}"><script src="file://${path.join(nm, "leaflet/dist/leaflet.js")}"></script>`,
    js: `${pts}; const t0 = performance.now(); const map = L.map("m", { preferCanvas: true, zoomAnimation: false, fadeAnimation: false }).setView([-26, 134], 4); const ren = L.canvas();
      const g = L.layerGroup(F.map((f) => L.circleMarker([f.geometry.coordinates[1], f.geometry.coordinates[0]], { renderer: ren, radius: 2.5, stroke: false, fillOpacity: 1, fillColor: f.properties.R < 0 ? "#999" : ASA.lerpColor(ASA.RAMPS.blue, f.properties.R) }))).addTo(map);
      requestAnimationFrame(() => requestAnimationFrame(async () => { const first = performance.now() - t0, fr = []; for (let k = 0; k < 30; k++) { const a = performance.now(); map.panBy([25, 10], { animate: false }); ren._redraw && ren._redraw(); await new Promise((r) => requestAnimationFrame(r)); fr.push(performance.now() - a); }
        window.RESULT = { first_render_ms: first, pan_frame_ms_median: fr.sort((x, y) => x - y)[15] }; }));` }),
};
(async () => {
  const browser = await chromium.launch({ executablePath: exe, args: ["--allow-file-access-from-files", "--enable-unsafe-swiftshader"] }), R = { browser: await browser.version(), n_sites: 72453 };
  // application (Canvas 2D)
  { const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 } }), p = await ctx.newPage(), t0 = Date.now();
    await p.goto("file://" + path.resolve(rel, "index.html")); await p.waitForFunction(() => window.ASA_READY === true, null, { timeout: 120000 }); const load = Date.now() - t0;
    R.canvas_app = await p.evaluate(() => { const m = ASA_APP.mapA, time = (f, n) => { const a = performance.now(); for (let k = 0; k < n; k++) f(k); return (performance.now() - a) / n; };
      ASA_APP.S.layer = "R"; ASA_APP.redraw(); m.opts.mode = "aggregate"; const agg = time(() => m.render(), 20);
      m.opts.mode = "sites"; const sites = time(() => m.render(), 10);
      m.opts.mode = "auto"; const pan = time((k) => { m.view.cx += 30; m.render(); }, 30);
      const sc = time((k) => { ASA_APP.scenarioArrays({ Tmode: "fixed", T: 20 + k, f: 0.3, beta: 1.1, r: 0.75 }); }, 5);
      const fl = time(() => { ASA_APP.S.F.ranges = { SiO2: [20, 60] }; ASA_APP.applyMask(); ASA_APP.S.F.ranges = {}; ASA_APP.applyMask(); }, 5) / 2;
      return { render_aggregated_ms: agg, render_all_72453_sites_ms: sites, pan_frame_ms: pan, scenario_recompute_ms: sc, filter_apply_ms: fl }; });
    R.canvas_app.load_to_ready_ms = load; await ctx.close(); }
  for (const k of Object.keys(pages)) {
    const f = path.join(out, `bench_${k}.html`); fs.writeFileSync(f, pages[k]);
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 } }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
    const t0 = Date.now(); await p.goto("file://" + f);
    try { await p.waitForFunction(() => window.RESULT, null, { timeout: 240000 }); R[k] = Object.assign(await p.evaluate(() => window.RESULT), { load_to_first_render_wall_ms: Date.now() - t0 }); }
    catch (e) { R[k] = { error: (errs.join("; ") || e.message).slice(0, 300) }; }
    await ctx.close();
  }
  R.note = "Headless Chromium; WebGL via SwiftShader (software) penalises MapLibre relative to GPU desktops. MapLibre renders only Web Mercator (no Albers equal-area); Leaflet holds one object per site.";
  fs.writeFileSync(path.join(out, "benchmark_report.json"), JSON.stringify(R, null, 1)); console.log(JSON.stringify(R, null, 1)); await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
