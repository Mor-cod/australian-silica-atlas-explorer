/* Australian Silica Atlas Explorer: minimal canvas charts (histogram, scatter, regional comparison, CDF, bars, curve).
   Thin marks, recessive axes, text in text colours, hover read-outs; no external libraries. */
(function (root) {
  "use strict";
  const css = (el, k, d) => getComputedStyle(el).getPropertyValue(k).trim() || d;
  function setup(c) {
    const r = c.getBoundingClientRect(), dpr = root.devicePixelRatio || 1; c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, r.width, r.height);
    return { x, W: r.width, H: r.height, fg: css(c, "--text-primary", "#111"), mu: css(c, "--text-secondary", "#555"), grid: css(c, "--grid", "#ddd"),
             acc: css(c, "--series-1", "#2a78d6"), acc2: css(c, "--series-2", "#eb6834") };
  }
  const fmt = (v) => v == null ? "–" : (Math.abs(v) >= 1000 || (Math.abs(v) < 0.01 && v !== 0)) ? v.toExponential(2) : (+v.toPrecision(3)).toString();
  function axes(g, m, xr, yr, xl, yl, xlog) {
    const { x, W, H } = g; x.strokeStyle = g.grid; x.lineWidth = 1; x.fillStyle = g.mu; x.font = "10px system-ui, sans-serif";
    const X = (v) => m.l + ((xlog ? Math.log10(v) : v) - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r), Y = (v) => H - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - m.t - m.b);
    for (let k = 0; k <= 4; k++) { const yv = yr[0] + (yr[1] - yr[0]) * k / 4, yy = Y(yv); x.beginPath(); x.moveTo(m.l, yy); x.lineTo(W - m.r, yy); x.stroke(); x.fillText(fmt(yv), 2, yy + 3); }
    for (let k = 0; k <= 4; k++) { const xv = xr[0] + (xr[1] - xr[0]) * k / 4, xx = m.l + k / 4 * (W - m.l - m.r); x.fillText(fmt(xlog ? 10 ** xv : xv), xx - 10, H - m.b + 12); }
    x.fillStyle = g.fg; x.fillText(xl || "", m.l, H - 3); if (yl) { x.save(); x.translate(10, m.t - 4); x.fillText(yl, 0, 0); x.restore(); }
    return { X, Y };
  }
  function histogram(c, vals, o) {
    const g = setup(c), a = vals.filter((v) => v != null && v === v && (!o.log || v > 0)); if (!a.length) return empty(g, c);
    const tf = o.log ? Math.log10 : (v) => v, lo = o.min != null ? tf(o.min) : Math.min(...a.map(tf)), hi = o.max != null ? tf(o.max) : Math.max(...a.map(tf)), nb = o.bins || 30;
    const cnt = new Array(nb).fill(0); for (const v of a) { const k = Math.min(nb - 1, Math.max(0, Math.floor((tf(v) - lo) / ((hi - lo) || 1) * nb))); cnt[k]++; }
    const m = { l: 38, r: 8, t: 12, b: 26 }, A = axes(g, m, [lo, hi], [0, Math.max(...cnt)], o.xlabel, "sites", o.log), bw = (g.W - m.l - m.r) / nb;
    cnt.forEach((n, k) => { g.x.fillStyle = o.color ? o.color(o.log ? 10 ** (lo + (k + 0.5) / nb * (hi - lo)) : lo + (k + 0.5) / nb * (hi - lo)) || g.acc : g.acc;
      g.x.fillRect(m.l + k * bw + 1, A.Y(n), Math.max(1, bw - 2), A.Y(0) - A.Y(n)); });
    c.onmousemove = (e) => { const r = c.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - m.l) / bw); if (k < 0 || k >= nb) return tip(c, null);
      const b0 = lo + k / nb * (hi - lo), b1 = b0 + (hi - lo) / nb; tip(c, `${fmt(o.log ? 10 ** b0 : b0)}–${fmt(o.log ? 10 ** b1 : b1)} ${o.unit || ""}: ${cnt[k]} sites`, e); };
    c.onmouseleave = () => tip(c, null);
  }
  function scatter(c, xs, ys, o) {
    const g = setup(c), idx = []; for (let i = 0; i < xs.length; i++) if (xs[i] != null && ys[i] != null && xs[i] === xs[i] && ys[i] === ys[i] && (!o.xlog || xs[i] > 0)) idx.push(i);
    if (!idx.length) return empty(g, c);
    const take = idx.length > 15000 ? idx.filter((_, k) => k % Math.ceil(idx.length / 15000) === 0) : idx, tf = o.xlog ? Math.log10 : (v) => v;
    const xv = take.map((i) => tf(xs[i])), yv = take.map((i) => ys[i]), xr = [Math.min(...xv), Math.max(...xv)], yr = o.yr || [Math.min(...yv), Math.max(...yv)];
    const m = { l: 38, r: 8, t: 12, b: 26 }, A = axes(g, m, xr, yr, o.xlabel, o.ylabel, !!o.xlog); g.x.fillStyle = g.acc; g.x.globalAlpha = 0.35;
    const pts = take.map((i, k) => [m.l + (xv[k] - xr[0]) / ((xr[1] - xr[0]) || 1) * (g.W - m.l - m.r), A.Y(yv[k]), i]);
    for (const p of pts) g.x.fillRect(p[0] - 1, p[1] - 1, 2.2, 2.2); g.x.globalAlpha = 1;
    c.onmousemove = (e) => { const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let b = null, bd = 64;
      for (const p of pts) { const d = (p[0] - px) ** 2 + (p[1] - py) ** 2; if (d < bd) { bd = d; b = p; } }
      tip(c, b ? `${o.label ? o.label(b[2]) : "site"}: x ${fmt(xs[b[2]])}, y ${fmt(ys[b[2]])}` : null, e); };
    c.onclick = (e) => { if (!o.onPick) return; const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let b = null, bd = 64;
      for (const p of pts) { const d = (p[0] - px) ** 2 + (p[1] - py) ** 2; if (d < bd) { bd = d; b = p; } } if (b) o.onPick(b[2]); };
    c.onmouseleave = () => tip(c, null);
    g.x.fillStyle = g.mu; g.x.fillText(`n = ${idx.length}${take.length < idx.length ? ` (plotted ${take.length})` : ""}`, g.W - 120, m.t + 8);
  }
  function rangeRows(c, rows, o) {        // rows: [{label, lo, med, hi, n, extra}]
    const g = setup(c); if (!rows.length) return empty(g, c);
    const m = { l: 150, r: 46, t: 14, b: 26 }, xr = o.xr || [0, 1], X = (v) => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (g.W - m.l - m.r), dy = (g.H - m.t - m.b) / rows.length;
    g.x.font = "10px system-ui, sans-serif";
    for (let k = 0; k <= 4; k++) { const v = xr[0] + (xr[1] - xr[0]) * k / 4; g.x.strokeStyle = g.grid; g.x.beginPath(); g.x.moveTo(X(v), m.t); g.x.lineTo(X(v), g.H - m.b); g.x.stroke(); g.x.fillStyle = g.mu; g.x.fillText(fmt(v), X(v) - 8, g.H - m.b + 12); }
    if (o.ref != null) { g.x.setLineDash([4, 3]); g.x.strokeStyle = g.mu; g.x.beginPath(); g.x.moveTo(X(o.ref), m.t); g.x.lineTo(X(o.ref), g.H - m.b); g.x.stroke(); g.x.setLineDash([]); }
    rows.forEach((r, k) => { const y = m.t + (k + 0.5) * dy; g.x.fillStyle = g.fg; g.x.fillText(`${r.label} (n=${r.n})`, 4, y + 3);
      if (r.med == null) return; g.x.strokeStyle = g.mu; g.x.lineWidth = 2.2; g.x.beginPath(); g.x.moveTo(X(r.lo), y); g.x.lineTo(X(r.hi), y); g.x.stroke(); g.x.lineWidth = 1;
      g.x.beginPath(); g.x.arc(X(r.med), y, 4, 0, 6.283); g.x.fillStyle = g.acc; g.x.fill(); if (r.extra != null) { g.x.fillStyle = g.mu; g.x.fillText(r.extra, g.W - m.r + 6, y + 3); } });
    g.x.fillStyle = g.fg; g.x.fillText(o.xlabel || "", m.l, g.H - 3); if (o.extraLabel) { g.x.fillStyle = g.mu; g.x.fillText(o.extraLabel, g.W - m.r + 2, m.t - 3); }
  }
  function cdf(c, series, o) {
    const g = setup(c), m = { l: 38, r: 8, t: 14, b: 26 }, A = axes(g, m, o.xr || [0, 1], [0, 1], o.xlabel, "", false);
    series.forEach((s, k) => { const a = s.values.filter((v) => v != null && v === v).sort((p, q) => p - q); if (!a.length) return; g.x.strokeStyle = s.color; g.x.lineWidth = 2; g.x.beginPath();
      a.forEach((v, j) => { const px = m.l + (v - (o.xr || [0, 1])[0]) / ((o.xr || [0, 1])[1] - (o.xr || [0, 1])[0]) * (g.W - m.l - m.r), py = A.Y((j + 1) / a.length); j ? g.x.lineTo(px, py) : g.x.moveTo(px, py); }); g.x.stroke();
      g.x.fillStyle = s.color; g.x.fillRect(m.l + 6, m.t + 4 + k * 12, 10, 3); g.x.fillStyle = g.fg; g.x.fillText(`${s.label} (median ${fmt(a[a.length >> 1])})`, m.l + 20, m.t + 8 + k * 12); });
  }
  function bars(c, items, o) {            // items: [{label, value, color}]
    const g = setup(c); if (!items.length) return empty(g, c);
    const m = { l: 70, r: 40, t: 10, b: 22 }, mx = o.max || Math.max(...items.map((i) => i.value || 0)) || 1, dy = (g.H - m.t - m.b) / items.length;
    g.x.font = "10px system-ui, sans-serif";
    items.forEach((it, k) => { const y = m.t + k * dy, w = (it.value || 0) / mx * (g.W - m.l - m.r); g.x.fillStyle = g.fg; g.x.fillText(it.label, 4, y + dy / 2 + 3);
      g.x.fillStyle = it.color || g.acc; g.x.fillRect(m.l, y + 2, Math.max(0, w), dy - 6); g.x.fillStyle = g.mu; g.x.fillText(fmt(it.value), m.l + w + 4, y + dy / 2 + 3); });
    g.x.fillStyle = g.fg; g.x.fillText(o.xlabel || "", m.l, g.H - 4);
  }
  function curve(c, pts, o) {             // pts: [[recovery, SI]]
    const g = setup(c), ok = pts.filter((p) => p[1] != null); if (!ok.length) return empty(g, c, o.empty);
    const yv = ok.map((p) => p[1]), yr = [Math.min(-0.6, ...yv), Math.max(0.3, ...yv)], m = { l: 38, r: 8, t: 12, b: 26 }, A = axes(g, m, [0, 0.9], yr, o.xlabel, o.ylabel, false);
    g.x.setLineDash([4, 3]); g.x.strokeStyle = g.mu; g.x.beginPath(); g.x.moveTo(A.X(0), A.Y(0)); g.x.lineTo(A.X(0.9), A.Y(0)); g.x.stroke(); g.x.setLineDash([]);
    (o.series || [{ pts: ok, color: g.acc, label: "" }]).forEach((s, k) => { const q = s.pts.filter((p) => p[1] != null); g.x.strokeStyle = s.color; g.x.lineWidth = 2; g.x.beginPath();
      q.forEach((p, j) => { j ? g.x.lineTo(A.X(p[0]), A.Y(p[1])) : g.x.moveTo(A.X(p[0]), A.Y(p[1])); }); g.x.stroke();
      if (s.label) { g.x.fillStyle = s.color; g.x.fillRect(m.l + 6 + k * 120, m.t, 10, 3); g.x.fillStyle = g.fg; g.x.fillText(s.label, m.l + 20 + k * 120, m.t + 4); } });
    g.x.fillStyle = g.mu; g.x.fillText("SI = 0 (saturation)", A.X(0.62), A.Y(0) - 4);
  }
  function empty(g, c, msg) { g.x.fillStyle = g.mu; g.x.font = "11px system-ui, sans-serif"; g.x.fillText(msg || "No data for the current selection", 10, 20); c.onmousemove = null; }
  function tip(c, text, e) {
    let t = c.parentElement.querySelector(".chart-tip"); if (!t) { t = document.createElement("div"); t.className = "chart-tip"; c.parentElement.appendChild(t); }
    if (!text) { t.style.display = "none"; return; } const r = c.parentElement.getBoundingClientRect(); t.textContent = text; t.style.display = "block";
    t.style.left = Math.min(r.width - 180, e.clientX - r.left + 10) + "px"; t.style.top = (e.clientY - r.top + 10) + "px";
  }
  root.Charts = { histogram, scatter, rangeRows, cdf, bars, curve, fmt };
})(typeof window !== "undefined" ? window : this);
