#!/usr/bin/env python3
"""Australian Silica Atlas Explorer: data preparation. Requires ATLAS_PROJECT_ROOT = the project directory holding the validated
atlas inputs (analysis/geo/..., datasets/australia/...); these inputs are not shipped with the software.
Reads the validated atlas inputs only (no new chemistry):
  analysis/geo/atlas/atlas_sites.csv (ATL1b values; file as rewritten by ATL2f, 2026-12-05, values unchanged),
  P3_aggregate_primary_atlas/p3_sites.csv (ATL1b), Q3/q3_sites.csv, T_prior_silo/* (groundwater-T prior: Benz et al. 2024 + bias;
  SILO air temperature for the F3 design minimum and the MAAT fallback),
  P3_pitzer_tgrid/chunks (per-sample SI paths on the T x CF grid), P2 p2_samples.csv (sample -> site, source),
  additional/W2 (Al/Fe), datasets/australia/raw/abs_boundaries (ABS STE 2021, CC BY 4.0).
Writes build/data/: sites.json (columnar meta + base64 typed arrays), sigrid.json (per-site central SI grid, int16 base64),
boundaries.json (simplified state outlines), reference.json (Python reference values for the JS numerical tests), prep_report.json
(incl. md5 of every upstream input file, temperature-prior source counts and the central-vs-MC tail statistics), atlas_check.json (copy).
Central SI grid (for the interactive scenario explorer): per site, element-wise median over its samples of
  SI(T, CF) + delta_central(T),  delta_central = 0.5*(logK_z - logK_p)(T) + 0.02*min(I_sat,1)  (P3 central solubility shift),
on T = 10..45 °C (P3 clip domain) x CF grid. Recovery = p3_aggregate.recover(si(T) + log10(1-f), beta)."""
import base64, csv, glob, hashlib, json, math, os, re, shutil, sys
from collections import defaultdict, Counter
import numpy as np
ROOT = os.environ.get("ATLAS_PROJECT_ROOT")
if not ROOT:
    sys.exit("prepare_data.py: set ATLAS_PROJECT_ROOT to the project directory holding analysis/geo and datasets/australia "
             "(the validated atlas inputs; not shipped with the software).")
G = os.path.join(ROOT, "analysis", "geo")
sys.path.insert(0, G)
import p3_aggregate as PA

OUT = os.environ.get("APP_DATA", os.path.join(os.path.dirname(os.path.abspath(__file__)), "data"))
TGA = [10, 15, 20, 25, 30, 35, 40, 45]                       # app temperature grid (P3 clip domain)
CFG = [float(x) for x in PA.CF]
REGIONS = ["WA Pilbara", "WA Goldfields", "WA Wheatbelt", "Kiwirrkurra area", "NT Central Australia", "SA Far North / GAB", "QLD Bowen", "QLD Surat"]


def num(x):
    try:
        v = float(x); return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def md5(p):
    h = hashlib.md5()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def b64(arr):
    return base64.b64encode(np.ascontiguousarray(arr).tobytes()).decode()


def simplify_ring(ring, tol):
    """Closed ring: split at the vertex farthest from the first one, simplify both halves (avoids the zero-length baseline)."""
    r = ring[:-1] if np.allclose(ring[0], ring[-1]) else ring
    if len(r) < 4:
        return ring
    k = int(np.argmax(np.hypot(*(r - r[0]).T)))
    a, b = simplify(r[:k + 1], tol), simplify(np.vstack([r[k:], r[:1]]), tol)
    return np.vstack([a, b[1:]])


def simplify(pts, tol):
    """Douglas-Peucker on (n,2) lon/lat (open polyline)."""
    if len(pts) < 3:
        return pts
    keep = np.zeros(len(pts), bool); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        a, b = st.pop(); A, B = pts[a], pts[b]; seg = B - A; L = np.hypot(*seg) or 1e-12
        d = np.abs(np.cross(seg, pts[a + 1:b] - A)) / L if b > a + 1 else np.array([])
        if len(d) and d.max() > tol:
            k = a + 1 + int(d.argmax()); keep[k] = True; st += [(a, k), (k, b)]
    return pts[keep]


INPUTS = [f"{G}/atlas/atlas_sites.csv", f"{G}/atlas/atlas_summary.json", f"{G}/atlas/atlas_check.json", f"{G}/P3_aggregate_primary_atlas/p3_sites.csv",
          f"{G}/Q3/q3_sites.csv", f"{G}/T_prior_silo/t_sites_prior.csv", f"{G}/T_prior_silo/t_prior_model.json",
          f"{G}/P2_national_speciation/p2_samples.csv", f"{G}/p3_aggregate.py",
          f"{ROOT}/datasets/australia/raw/abs_boundaries/STE_2021_generalised_0.005deg.geojson"]
INPUTS_MD5 = {}


def main():
    os.makedirs(OUT, exist_ok=True)
    for p in INPUTS + sorted(glob.glob(f"{G}/P3_pitzer_tgrid/chunks/p3_chunk*.csv")) + sorted(glob.glob(f"{ROOT}/analysis/additional/W2/w2_chunk*.csv")):
        INPUTS_MD5[os.path.relpath(p, ROOT)] = md5(p)
    INPUTS_MD5["software/<this script>"] = md5(os.path.abspath(__file__))
    shutil.copy(f"{G}/atlas/atlas_check.json", f"{OUT}/atlas_check.json")    # removal-shift validation record, read by build.py
    A = list(csv.DictReader(open(f"{G}/atlas/atlas_sites.csv")))
    P3 = {r["site"]: r for r in csv.DictReader(open(f"{G}/P3_aggregate_primary_atlas/p3_sites.csv"))}
    Q = {r["site"]: r for r in csv.DictReader(open(f"{G}/Q3/q3_sites.csv"))}
    TP = {r["site"]: r for r in csv.DictReader(open(f"{G}/T_prior_silo/t_sites_prior.csv"))}
    tm = json.load(open(f"{G}/T_prior_silo/t_prior_model.json")); biasA = tm["scenario_A"]["bias_median"]
    smeta = {r["sample_id"]: r for r in csv.DictReader(open(f"{G}/P2_national_speciation/p2_samples.csv")) if r["set"] == "primary"}
    by_site = defaultdict(list)
    for sid, r in smeta.items():
        by_site[r["site"]].append(sid)
    al = defaultdict(list); fe = defaultdict(list)
    for fn in glob.glob(f"{ROOT}/analysis/additional/W2/w2_chunk*.csv"):
        for r in csv.DictReader(open(fn)):
            if r["arm"] == "ox" and r["sample_id"] in smeta:
                s = smeta[r["sample_id"]]["site"]
                if num(r["Al"]) is not None: al[s].append(num(r["Al"]))
                if num(r["Fe"]) is not None: fe[s].append(num(r["Fe"]))
    S, I25, _, _ = PA.load_p3()
    sites = [r["site"] for r in A]
    # ---- central SI grid per site
    tidx = [int(np.where(PA.TG == t)[0][0]) for t in TGA]
    grid = np.full((len(sites), len(TGA), len(CFG)), -32768, np.int16)
    Tg_c, Tm_c, Tf_c, Rc = [], [], [], []
    tsrc = Counter(); tsrc_i = []                                         # groundwater-T source per site (provenance record + column)
    TSRC = ["measured", "benz2024_30m_plus_bias", "silo_maat_fallback_plus_bias", "constant_25C_plus_bias"]
    for i, site in enumerate(sites):
        sids = [s for s in by_site.get(site, []) if s in S and not np.isnan(S[s]).all()]
        p = TP.get(site, {}); Tmeas = num(p.get("T_meas")); benz, maat, tmin = num(p.get("benz30")), num(p.get("maat")), num(p.get("tmin_ann"))
        Tg = Tmeas if Tmeas is not None else ((benz if benz is not None else (maat + 4.48 if maat is not None else 25.0)) + biasA)
        ks = 0 if Tmeas is not None else 1 if benz is not None else 2 if maat is not None else 3
        tsrc[TSRC[ks]] += 1; tsrc_i.append(ks)
        Tm = float(np.clip(min(Tg, tmin) if tmin is not None else Tg, 10, 45)); Tf = float(np.clip(Tg, 10, 45))
        Tg_c.append(Tg); Tm_c.append(Tm); Tf_c.append(Tf)
        if not sids:
            Rc.append(None); continue
        arrs = []
        for s in sids:
            M = S[s][tidx]                                                   # (8 T, 8 CF)
            dK = np.array([PA.logk(np.array([t]), "z")[0] - PA.logk(np.array([t]), "p")[0] for t in TGA])
            arrs.append(M + (0.5 * dK + 0.02 * min(I25.get(s, 0.0), 1.0))[:, None])
        med = np.nanmedian(np.stack(arrs), axis=0)
        grid[i] = np.where(np.isnan(med), -32768, np.round(med * 1000)).astype(np.int16)
        k = int(np.clip(np.searchsorted(TGA, Tm) - 1, 0, len(TGA) - 2)); w = (Tm - TGA[k]) / (TGA[k + 1] - TGA[k])
        si = med[k] * (1 - w) + med[k + 1] * w
        Rc.append(float(PA.recover(np.where(np.isnan(si), -9.0, si)[None, :], np.array([1.17]))[0]))
    # ---- columns
    src_names = sorted({smeta[s]["source"] for s in smeta}); src_idx = {s: k for k, s in enumerate(src_names)}
    states = sorted({P3[s]["state"] for s in sites if s in P3}); st_idx = {s: k for k, s in enumerate(states)}
    sec_names = ["T", "NaCl", "pH", "Ca+Mg"]; dom_names = ["validated", "weak_support", "outside"]
    cols = {}
    def put(name, vals, typ="f32", unit="", kind="", label="", desc=""):
        if typ == "f32":
            arr = np.array([np.nan if v is None else v for v in vals], np.float32)
        elif typ == "u8":
            arr = np.array([255 if v is None else v for v in vals], np.uint8)
        else:
            arr = np.array([-1 if v is None else v for v in vals], np.int32)
        cols[name] = dict(type=typ, unit=unit, kind=kind, label=label, desc=desc, data=b64(arr))
    g = lambda k, f=num: [f(r[k]) for r in A]
    put("lat", g("lat"), unit="°", kind="coordinate", label="Latitude"); put("lon", g("lon"), unit="°", kind="coordinate", label="Longitude")
    put("n_samples", [int(r["n_samples"]) for r in A], "i32", "", "coverage", "Samples at site")
    put("T_measured", [1 if r["T_measured"] == "True" else 0 for r in A], "u8", "", "coverage", "Groundwater T measured")
    put("state", [st_idx.get(P3.get(s, {}).get("state")) for s in sites], "u8", "", "meta", "State")
    put("regions", [sum(1 << REGIONS.index(x) for x in (r["regions"] or "").split(";") if x in REGIONS) for r in A], "u8", "", "meta", "Region membership (bitmask)")
    put("sources", [sum(1 << src_idx[smeta[s]["source"]] for s in by_site.get(site, [])) for site in sites], "i32", "", "meta", "Data sources (bitmask)")
    put("domain", [dom_names.index(r["domain"]) if r["domain"] in dom_names else None for r in A], "u8", "", "meta", "Pitzer validation domain")
    for k, u, lab in (("SiO2", "mg/L", "Dissolved silica (SiO2)"), ("Ca", "mg/L", "Calcium"), ("Mg", "mg/L", "Magnesium"),
                      ("CaMg", "mol/mol", "Ca/Mg molar ratio"), ("pH", "", "pH")):
        put(k, g(k), unit=u, kind="measured", label=lab, desc="site median of measured samples")
    put("I_feed", g("I_feed"), unit="mol/kg", kind="derived", label="Ionic strength (feed)", desc="PHREEQC speciation of measured composition")
    put("T_gw", Tg_c, unit="°C", kind="model", label="Groundwater temperature (central)", desc="measured if available; otherwise prior = Benz et al. 2024 modelled 30 m subsurface temperature + calibrated bias (P3 scenario A), with SILO mean-annual air temperature + 4.48 °C as fallback where Benz is unavailable")
    put("T_gw_source", tsrc_i, "u8", "", "coverage", "Groundwater temperature source",
        desc="0 measured; 1 prior: Benz et al. 2024 modelled 30 m T + bias; 2 prior fallback: SILO MAAT + 4.48 °C + bias; 3 prior fallback: 25 °C + bias")
    put("T_mem", Tm_c, unit="°C", kind="model", label="Membrane temperature, F3 (central)", desc="design minimum: min(T_gw, SILO annual-mean daily-minimum air temperature), clipped 10-45 °C")
    put("T_feed", Tf_c, unit="°C", kind="model", label="Feed temperature, F1 (central)", desc="T_gw, clipped 10-45 °C")
    for k, u, kind, lab in (("R", "fraction", "model", "Silica-limited recovery, F3 (MC median)"), ("R_p10", "fraction", "uncertainty", "Recovery p10 (F3)"),
                            ("R_p90", "fraction", "uncertainty", "Recovery p90 (F3)"), ("unc", "fraction", "uncertainty", "Recovery uncertainty p90-p10 (F3)"),
                            ("R_F1", "fraction", "model", "Silica-limited recovery, F1 (MC median)"), ("dRdT", "per °C", "model", "Temperature sensitivity (20-30 °C, bulk)")):
        put(k, g(k), unit=u, kind=kind, label=lab)
    for rr in (50, 60, 70, 75, 80, 90):
        put(f"P{rr}", g(f"P{rr}"), unit="probability", kind="model+uncertainty", label=f"P(SiO2(am) supersaturated) at {rr}% recovery, F3")
        put(f"P{rr}_F1", g(f"P{rr}_F1"), unit="probability", kind="model+uncertainty", label=f"P(SiO2(am) supersaturated) at {rr}% recovery, F1")
    for f in (25, 50, 75):
        put(f"dR_rem{f}", g(f"dR_rem{f}"), unit="fraction", kind="scenario", label=f"Recovery gain, {f}% silica removal (paired Monte Carlo median)")
    for fct in ("SiO2", "pH", "Ca", "Mg", "Na", "T"):
        put(f"phi_{fct}", [num(Q.get(s, {}).get(f"phi_{fct}")) for s in sites], unit="fraction", kind="model",
            label=f"Shapley contribution of {fct if fct != 'Na' else 'NaCl'} (25 °C)")
    put("SiO2_dominant", [None if r["SiO2_dominant"] == "" else (1 if r["SiO2_dominant"] == "True" else 0) for r in A], "u8", "", "model", "SiO2 is dominant control")
    put("secondary", [sec_names.index(r["secondary"]) if r["secondary"] in sec_names else None for r in A], "u8", "", "model", "Strongest control after SiO2")
    put("metal_n", [int(r["metal_n"]) for r in A], "i32", "", "coverage", "Samples with Al/Fe data")
    put("metal_sens", [int(r["metal_sens"]) for r in A], "i32", "", "model", "Metal-sensitive samples (W2)")
    put("Al", [float(np.median(al[s])) if al.get(s) else None for s in sites], unit="mg/L", kind="measured", label="Aluminium (site median, uncensored)")
    put("Fe", [float(np.median(fe[s])) if fe.get(s) else None for s in sites], unit="mg/L", kind="measured", label="Iron, dissolved/unspecified (site median)")
    sio = {s: [num(smeta[x]["SiO2_mgL"]) for x in by_site.get(s, []) if num(smeta[x]["SiO2_mgL"]) is not None] for s in sites}
    put("SiO2_min", [min(sio[s]) if sio[s] else None for s in sites], unit="mg/L", kind="measured", label="SiO2 minimum over samples")
    put("SiO2_max", [max(sio[s]) if sio[s] else None for s in sites], unit="mg/L", kind="measured", label="SiO2 maximum over samples")
    put("R_central", Rc, unit="fraction", kind="model", label="Central-path recovery F3 (deterministic; scenario-explorer baseline)")
    meta = dict(n_sites=len(sites), site_ids=sites, sources=src_names, states=states, regions=REGIONS, secondary=sec_names, domains=dom_names, T_gw_sources=TSRC,
                sigrid=dict(T=TGA, CF=CFG, scale=0.001, missing=-32768, beta_default=1.17, beta_range=[1.0, 1.20],
                            desc="per-site element-wise median over samples of SI_SiO2(am)(T, CF) incl. P3 central solubility shift"))
    json.dump(dict(meta=meta, columns=cols), open(f"{OUT}/sites.json", "w"))
    json.dump(dict(shape=list(grid.shape), data=b64(grid)), open(f"{OUT}/sigrid.json", "w"))
    # ---- boundaries (simplified, lon/lat)
    boundaries()
    # ---- reference values for JS numerical tests (deterministic central recovery under scenarios)
    rng = np.random.default_rng(20261202); ref = []
    for i in rng.choice(len(sites), 400, replace=False):
        G8 = grid[i].astype(float); G8[G8 == -32768] = np.nan; G8 /= 1000
        if np.isnan(G8).all():
            continue
        for (T, f, beta) in ((25, 0.0, 1.17), (Tm_c[i], 0.0, 1.17), (Tm_c[i], 0.5, 1.17), (15, 0.25, 1.0), (40, 0.75, 1.2), (32.5, 0.33, 1.1)):
            k = int(np.clip(np.searchsorted(TGA, T) - 1, 0, len(TGA) - 2)); w = (T - TGA[k]) / (TGA[k + 1] - TGA[k])
            si = G8[k] * (1 - w) + G8[k + 1] * w + math.log10(1 - f)
            R = float(PA.recover(np.where(np.isnan(si), -9.0, si)[None, :], np.array([beta]))[0])
            ref.append(dict(i=int(i), T=float(T), f=f, beta=beta, R=R))
    json.dump(dict(cases=ref, note="R = p3_aggregate.recover(central SI grid interpolated in T + log10(1-f), beta)"), open(f"{OUT}/reference.json", "w"))
    rc = np.array([x for x in Rc if x is not None]); rm = np.array([num(A[i]["R"]) for i in range(len(sites)) if Rc[i] is not None and num(A[i]["R"]) is not None])
    rcc = np.array([Rc[i] for i in range(len(sites)) if Rc[i] is not None and num(A[i]["R"]) is not None])
    # tail of the central-vs-MC difference (disclosed in the About panel) and whether the central value lies in the MC p10-p90 band
    ii = [i for i in range(len(sites)) if Rc[i] is not None and num(A[i]["R"]) is not None]
    p10 = np.array([num(A[i]["R_p10"]) if num(A[i]["R_p10"]) is not None else np.nan for i in ii]); p90 = np.array([num(A[i]["R_p90"]) if num(A[i]["R_p90"]) is not None else np.nan for i in ii])
    nsm = np.array([int(A[i]["n_samples"]) for i in ii]); dd = np.abs(rcc - rm); big = dd > 0.1; okb = ~np.isnan(p10) & ~np.isnan(p90)
    inband = (rcc >= p10 - 1e-6) & (rcc <= p90 + 1e-6)
    tail = dict(n_gt_0p1=int(big.sum()), n_gt_0p2=int((dd > 0.2).sum()), max_abs=round(float(dd.max()), 3),
                share_multi_sample_among_gt_0p1=round(float(np.mean(nsm[big] > 1)), 3) if big.any() else None,
                median_p90_minus_p10_among_gt_0p1=round(float(np.nanmedian((p90 - p10)[big])), 3) if big.any() else None,
                share_central_within_p10_p90=round(float(np.mean(inband[okb])), 4), n_checked=int(okb.sum()))
    rep = dict(n_sites=len(sites), n_sigrid_sites=int(len(rc)), sources=src_names, states=states,
               central_vs_MCmedian=dict(mean=round(float(np.mean(rcc - rm)), 4), p95_abs=round(float(np.percentile(np.abs(rcc - rm), 95)), 4),
                                        median_abs=round(float(np.median(np.abs(rcc - rm))), 4), **tail),
               T_gw_source_counts=dict(tsrc), inputs_md5=INPUTS_MD5, atlas_stage="ATL1b values (atlas_sites.csv as rewritten by ATL2f on 2026-12-05)",
               sizes_bytes={f: os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)})
    json.dump(rep, open(f"{OUT}/prep_report.json", "w"), indent=1); print(json.dumps(rep, indent=1))


def boundaries():
    gj = json.load(open(f"{ROOT}/datasets/australia/raw/abs_boundaries/STE_2021_generalised_0.005deg.geojson")); bnd = []
    for f in gj["features"]:
        geom = f["geometry"]
        if not geom:
            continue
        name = f["properties"].get("state_name_2021", "")
        for poly in (geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]):
            raw = np.array(poly[0])
            if max(np.ptp(raw[:, 0]), np.ptp(raw[:, 1])) < 0.05:      # drop islets < 0.05° across (invisible at atlas scales)
                continue
            ring = simplify_ring(raw, 0.01)
            if len(ring) >= 4:
                bnd.append(dict(name=name, ring=np.round(ring, 4).tolist()))
    json.dump(dict(source="ABS ASGS Edition 3 (2021) State and Territory boundaries, generalised; CC BY 4.0", polygons=bnd),
              open(f"{OUT}/boundaries.json", "w"))


if __name__ == "__main__":
    main()
