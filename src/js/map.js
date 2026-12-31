/* Australian Silica Atlas Explorer: canvas map renderer (no dependencies, works from file://).
   Albers equal-area coordinates; zoom-dependent aggregation (screen-space cell median of measured sites; no interpolation)
   and individual-site rendering; hover/click picking; scale bar; region outlines; PNG export; view synchronisation. */
(function (root) {
  "use strict";
  const ASA = root.ASA;
  const BOX = {"WA Goldfields": [119, 125.5, -33, -26], "WA Pilbara": [114.5, 122, -24, -19.5], "WA Wheatbelt": [116, 119.5, -33.5, -29.5],
               "QLD Surat": [148, 152, -28.6, -25], "QLD Bowen": [146.5, 150.5, -25, -21], "NT Central Australia": [129, 138, -26, -19],
               "SA Far North / GAB": [129, 141, -30, -26]};

  class AtlasMap {
    constructor(canvas, B, boundaries, opts) {
      this.c = canvas; this.ctx = canvas.getContext("2d"); this.B = B; this.opts = Object.assign({ cell: 7, siteR: 3.2, mode: "auto" }, opts || {});
      const n = B.n; this.X = new Float32Array(n); this.Y = new Float32Array(n);
      for (let i = 0; i < n; i++) { const p = ASA.proj(ASA.val(B, "lon", i), ASA.val(B, "lat", i)); this.X[i] = p[0]; this.Y[i] = p[1]; }
      this.rings = boundaries.polygons.map((p) => ({ name: p.name, xy: p.ring.map((q) => ASA.proj(q[0], q[1])) }));
      this.regionPolys = this._regionPolys();
      this.values = null; this.color = null; this.cat = false; this.mask = new Uint8Array(n).fill(1); this.sel = -1;
      this.view = { cx: 0, cy: 0, s: 1 }; this.listeners = []; this.cells = null; this._index();
      this._bind(); this.resize();
    }
    _regionPolys() {
      const out = {}, edge = (a, b, c, d) => { const pts = []; for (let t = 0; t <= 20; t++) pts.push([a + (b - a) * t / 20, c]); for (let t = 0; t <= 20; t++) pts.push([b, c + (d - c) * t / 20]);
        for (let t = 0; t <= 20; t++) pts.push([b - (b - a) * t / 20, d]); for (let t = 0; t <= 20; t++) pts.push([a, d - (d - c) * t / 20]); return pts.map((q) => ASA.proj(q[0], q[1])); };
      for (const k in BOX) out[k] = edge(...BOX[k]);
      const ri = this.B.meta.regions.indexOf("Kiwirrkurra area");        // no project box: extent of its member sites (+0.3°)
      if (ri >= 0) { let a = 999, b = -999, c = 999, d = -999; for (let i = 0; i < this.B.n; i++) if (this.B.cols.regions.values[i] & (1 << ri)) {
        const lo = ASA.val(this.B, "lon", i), la = ASA.val(this.B, "lat", i); a = Math.min(a, lo); b = Math.max(b, lo); c = Math.min(c, la); d = Math.max(d, la); }
        if (a < 999) out["Kiwirrkurra area"] = edge(a - 0.3, b + 0.3, c - 0.3, d + 0.3); }
      return out;
    }
    regionExtent(name) { const p = this.regionPolys[name]; if (!p) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, x1, y0, y1]; }
    _index() {                                    // uniform grid index (50 km) over projected coordinates
      const G = 50; this.G = G; this.idx = new Map();
      for (let i = 0; i < this.B.n; i++) { const k = Math.floor(this.X[i] / G) + "," + Math.floor(this.Y[i] / G); let a = this.idx.get(k); if (!a) this.idx.set(k, a = []); a.push(i); }
    }
    resize() {
      const r = this.c.getBoundingClientRect(), dpr = root.devicePixelRatio || 1;
      this.W = Math.max(50, r.width); this.H = Math.max(50, r.height); this.c.width = Math.round(this.W * dpr); this.c.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!this._fitted) { this.fitAustralia(); this._fitted = true; } else this.render();
    }
    fitAustralia() { this.fitBox(...this._bbox(112.5, 154, -44, -10)); }
    _bbox(lo0, lo1, la0, la1) { const xs = [], ys = []; for (const lo of [lo0, lo1, 132]) for (const la of [la0, la1]) { const p = ASA.proj(lo, la); xs.push(p[0]); ys.push(p[1]); } return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; }
    fitBox(x0, x1, y0, y1) { this.view.cx = (x0 + x1) / 2; this.view.cy = (y0 + y1) / 2; this.view.s = 0.92 * Math.min(this.W / (x1 - x0), this.H / (y1 - y0)); this._changed(); }
    toScreen(x, y) { return [this.W / 2 + (x - this.view.cx) * this.view.s, this.H / 2 - (y - this.view.cy) * this.view.s]; }
    toWorld(px, py) { return [this.view.cx + (px - this.W / 2) / this.view.s, this.view.cy - (py - this.H / 2) / this.view.s]; }
    setView(v, silent) { this.view = Object.assign({}, v); if (silent) this.render(); else this._changed(); }
    onChange(f) { this.listeners.push(f); }
    _changed() { this.render(); for (const f of this.listeners) f(this.view, this); }
    setLayer(values, color, cat, agg) { this.values = values; this.color = color; this.cat = !!cat; this.agg = agg || "median"; this.render(); }
    setMask(mask) { this.mask = mask; this.render(); }
    select(i) { this.sel = i; this.render(); }
    aggregated() { return this.opts.mode === "aggregate" || (this.opts.mode === "auto" && this.view.s < 0.9); }
    render() {
      const ctx = this.ctx, W = this.W, H = this.H, st = getComputedStyle(this.c);
      const land = st.getPropertyValue("--map-land").trim() || "#e6e6e6", line = st.getPropertyValue("--map-line").trim() || "#777", bg = st.getPropertyValue("--map-bg").trim() || "#fff";
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const bp = new Path2D();
      for (const r of this.rings) r.xy.forEach(([x, y], k) => { const [px, py] = this.toScreen(x, y); k ? bp.lineTo(px, py) : bp.moveTo(px, py); });
      ctx.fillStyle = land; ctx.fill(bp); this._drawData(); ctx.lineWidth = 0.6; ctx.strokeStyle = line; ctx.stroke(bp);
      ctx.setLineDash([4, 3]); ctx.lineWidth = 0.8; ctx.strokeStyle = st.getPropertyValue("--map-region").trim() || "#333";
      for (const k in this.regionPolys) { ctx.beginPath(); this.regionPolys[k].forEach(([x, y], j) => { const [px, py] = this.toScreen(x, y); j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke(); }
      ctx.setLineDash([]); this._scaleBar();
    }
    _drawData() {
      const ctx = this.ctx, n = this.B.n, s = this.view.s, W = this.W, H = this.H, vals = this.values; this.cells = null; this.drawn = 0;
      if (!vals || !this.color) return;
      if (this.aggregated()) {
        const cs = this.opts.cell, cells = new Map();
        for (let i = 0; i < n; i++) {
          if (!this.mask[i]) continue; const v = vals[i]; if (!(v === v)) continue;
          const px = W / 2 + (this.X[i] - this.view.cx) * s, py = H / 2 - (this.Y[i] - this.view.cy) * s;
          if (px < -cs || py < -cs || px > W + cs || py > H + cs) continue;
          const k = Math.floor(px / cs) * 100000 + Math.floor(py / cs); let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(i);
        }
        for (const [k, ids] of cells) {
          let v;
          if (this.cat) { const cnt = {}; let best = null, bn = 0; for (const i of ids) { const c = vals[i]; cnt[c] = (cnt[c] || 0) + 1; if (cnt[c] > bn) { bn = cnt[c]; best = c; } } v = best; }
          else if (this.agg === "count") v = ids.length;
          else if (this.agg === "mean") { let s = 0; for (const i of ids) s += vals[i]; v = s / ids.length; }
          else { const a = ids.map((i) => vals[i]).sort((x, y) => x - y); const m = a.length >> 1; v = a.length % 2 ? a[m] : 0.5 * (a[m - 1] + a[m]); }
          const col = this.color(v); if (!col) continue; ctx.fillStyle = col; ctx.fillRect(Math.floor(k / 100000) * cs, (k % 100000) * cs, cs, cs);
          this.drawn += ids.length;
        }
        this.cells = cells;
      } else {
        const r = this.opts.siteR, edge = getComputedStyle(this.c).getPropertyValue("--map-site-edge").trim() || "rgba(255,255,255,0.8)";
        for (let i = 0; i < n; i++) {
          if (!this.mask[i]) continue; const v = vals[i]; if (!(v === v)) continue;
          const px = W / 2 + (this.X[i] - this.view.cx) * s, py = H / 2 - (this.Y[i] - this.view.cy) * s;
          if (px < -r || py < -r || px > W + r || py > H + r) continue;
          const col = this.color(v); if (!col) continue;
          ctx.beginPath(); ctx.arc(px, py, r, 0, 6.2832); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = edge; ctx.stroke(); this.drawn++;
        }
      }
      if (this.sel >= 0) { const [px, py] = this.toScreen(this.X[this.sel], this.Y[this.sel]); ctx.beginPath(); ctx.arc(px, py, 7, 0, 6.2832);
        ctx.lineWidth = 2; ctx.strokeStyle = getComputedStyle(this.c).getPropertyValue("--accent").trim() || "#000"; ctx.stroke(); }
    }
    _scaleBar() {
      const ctx = this.ctx, target = 110 / this.view.s, p = Math.pow(10, Math.floor(Math.log10(target))), nice = [1, 2, 5, 10].map((m) => m * p).filter((v) => v <= target).pop() || p;
      const L = nice * this.view.s, x = 14, y = this.H - 18, fg = getComputedStyle(this.c).getPropertyValue("--text-primary").trim() || "#111";
      ctx.fillStyle = fg; ctx.strokeStyle = fg; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y); ctx.lineTo(x + L, y); ctx.lineTo(x + L, y - 4); ctx.stroke();
      ctx.font = "11px system-ui, sans-serif"; ctx.fillText(nice >= 1 ? `${nice} km` : `${nice * 1000} m`, x + L + 6, y + 1);
      ctx.fillText("Albers equal-area (central meridian 132°E)", x, y - 10);
    }
    pick(px, py) {
      if (this.aggregated() && this.cells) {
        const cs = this.opts.cell, k = Math.floor(px / cs) * 100000 + Math.floor(py / cs), ids = this.cells.get(k);
        return ids ? { type: "cell", ids } : null;
      }
      const [wx, wy] = this.toWorld(px, py), rad = 9 / this.view.s, G = this.G; let best = -1, bd = rad * rad;
      for (let gx = Math.floor((wx - rad) / G); gx <= Math.floor((wx + rad) / G); gx++) for (let gy = Math.floor((wy - rad) / G); gy <= Math.floor((wy + rad) / G); gy++) {
        const a = this.idx.get(gx + "," + gy); if (!a) continue;
        for (const i of a) { if (!this.mask[i] || !this.values || !(this.values[i] === this.values[i])) continue; const d = (this.X[i] - wx) ** 2 + (this.Y[i] - wy) ** 2; if (d < bd) { bd = d; best = i; } }
      }
      return best >= 0 ? { type: "site", i: best } : null;
    }
    zoomAt(px, py, f) { const [wx, wy] = this.toWorld(px, py); this.view.s = Math.min(60, Math.max(0.05, this.view.s * f)); const [nx, ny] = this.toWorld(px, py); this.view.cx += wx - nx; this.view.cy += wy - ny; this._changed(); }
    _bind() {
      let drag = null; const c = this.c;
      c.addEventListener("wheel", (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
      c.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, cx: this.view.cx, cy: this.view.cy, moved: false }; c.setPointerCapture(e.pointerId); });
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
          if (drag.moved) { this.view.cx = drag.cx - dx / this.view.s; this.view.cy = drag.cy + dy / this.view.s; this._changed(); } }
        if (this.onHover) this.onHover(px, py, this.pick(px, py), ASA.unproj(...this.toWorld(px, py)));
      });
      c.addEventListener("pointerup", (e) => { const r = c.getBoundingClientRect(); if (drag && !drag.moved && this.onClick) this.onClick(e.clientX - r.left, e.clientY - r.top, this.pick(e.clientX - r.left, e.clientY - r.top)); drag = null; });
      c.addEventListener("pointerleave", () => { if (this.onHover) this.onHover(null); });
      c.addEventListener("dblclick", (e) => { const r = c.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, 2); });
      new ResizeObserver(() => this.resize()).observe(c);
    }
    exportPNG(title, legendDraw, footer) {
      const dpr = 2, W = this.W, H = this.H, out = document.createElement("canvas"); out.width = W * dpr; out.height = (H + 150) * dpr;
      const x = out.getContext("2d"); x.scale(dpr, dpr); x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H + 150);
      x.drawImage(this.c, 0, 0, W, H); x.fillStyle = "#111"; x.font = "bold 13px system-ui, sans-serif"; x.fillText(title, 12, H + 20);
      if (legendDraw) legendDraw(x, 12, H + 30, Math.min(360, W - 24)); x.font = "10px system-ui, sans-serif"; x.fillStyle = "#444";
      footer.forEach((t, k) => x.fillText(t, 12, H + 92 + 13 * k)); return out.toDataURL("image/png");
    }
  }
  root.AtlasMap = AtlasMap;
})(typeof window !== "undefined" ? window : this);
