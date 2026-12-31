#!/usr/bin/env python3
"""Data-integrity tests (run after prepare_data.py; requires ATLAS_PROJECT_ROOT, see build/prepare_data.py). Compares the application bundle with the validated sources
(atlas/atlas_sites.csv = ATL2b; P3_aggregate_primary_atlas/p3_sites.csv = ATL1) and checks scientific invariants.
Writes build/data/expected.json (independent Python statistics that the JavaScript tests must reproduce) and
build/data/test_data_report.json. Exit code 1 on any failure."""
import base64, csv, json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(os.path.dirname(HERE), "build", "data")
if not os.environ.get("ATLAS_PROJECT_ROOT"):
    sys.exit("test_data.py: set ATLAS_PROJECT_ROOT to the project directory holding analysis/geo (validated atlas inputs; not shipped).")
G = os.path.join(os.environ["ATLAS_PROJECT_ROOT"], "analysis", "geo")
res, fails = [], []


def check(name, ok, detail=""):
    res.append(dict(test=name, ok=bool(ok), detail=str(detail)[:300]))
    if not ok:
        fails.append(name)


def col(c):
    b = base64.b64decode(c["data"]); return np.frombuffer(b, {"f32": np.float32, "u8": np.uint8, "i32": np.int32}[c["type"]])


def main():
    S = json.load(open(os.path.join(DATA, "sites.json"))); M = S["meta"]; C = {k: col(v) for k, v in S["columns"].items()}
    A = list(csv.DictReader(open(f"{G}/atlas/atlas_sites.csv"))); P3 = {r["site"]: r for r in csv.DictReader(open(f"{G}/P3_aggregate_primary_atlas/p3_sites.csv"))}
    n = M["n_sites"]
    check("site count = 72,453", n == 72453 == len(A), n)
    check("site ids unique", len(set(M["site_ids"])) == n)
    check("site order matches atlas_sites.csv", M["site_ids"] == [r["site"] for r in A])
    for k in ("lat", "lon", "SiO2", "Ca", "Mg", "CaMg", "pH", "I_feed", "R", "R_p10", "R_p90", "R_F1", "unc", "dRdT", "P75", "P90_F1", "dR_rem50"):
        src = np.array([float(r[k]) if r[k] not in ("", "None") else np.nan for r in A], np.float32)
        same = np.array_equal(np.isnan(src), np.isnan(C[k])) and np.allclose(src[~np.isnan(src)], C[k][~np.isnan(src)], rtol=0, atol=0)
        check(f"column {k} identical to atlas source (float32)", same)
    r3 = np.array([float(P3[s]["rec_mem_med"]) for s in M["site_ids"]], np.float32)
    check("R equals P3 atlas rec_mem_med for every site", np.array_equal(r3, C["R"]))
    lat, lon = C["lat"], C["lon"]
    check("coordinates finite and inside Australia (112–154.5°E, 44.5–9.5°S)", np.all(np.isfinite(lat)) and lat.min() > -44.5 and lat.max() < -9.5 and lon.min() > 112 and lon.max() < 154.5,
          (float(lat.min()), float(lat.max()), float(lon.min()), float(lon.max())))
    P = np.stack([C[f"P{r}"] for r in (50, 60, 70, 75, 80, 90)])
    okP = ~np.isnan(P).any(0)
    check("P(supersat) non-decreasing with target recovery (MC property)", np.all(np.diff(P[:, okP], axis=0) >= -1e-6))
    check("probabilities within [0,1]", np.nanmin(P) >= 0 and np.nanmax(P) <= 1)
    ok = ~np.isnan(C["R_p10"]) & ~np.isnan(C["R_p90"])
    check("p10 <= median <= p90", np.all(C["R_p10"][ok] <= C["R"][ok] + 1e-6) and np.all(C["R"][ok] <= C["R_p90"][ok] + 1e-6))
    check("unc = p90 - p10 (to 1e-4)", np.nanmax(np.abs(C["unc"][ok] - (C["R_p90"][ok] - C["R_p10"][ok]))) < 1e-4)
    for f in (25, 50, 75):
        d = C[f"dR_rem{f}"]; check(f"silica removal {f}% never lowers recovery (paired MC gain >= 0)", np.nanmin(d) >= 0, float(np.nanmin(d)))
    g = json.load(open(os.path.join(DATA, "sigrid.json"))); gs = g["shape"]
    check("SI grid shape = (n, 8 T, 8 CF)", gs == [n, 8, 8], gs)
    rep = json.load(open(os.path.join(DATA, "prep_report.json")))
    check("central path vs MC median: p95 |Δ| < 0.05", rep["central_vs_MCmedian"]["p95_abs"] < 0.05, rep["central_vs_MCmedian"])
    b = json.load(open(os.path.join(DATA, "boundaries.json"))); check("boundaries present (>= 8 polygons)", len(b["polygons"]) >= 8, len(b["polygons"]))
    # expected statistics for the JavaScript tests (independent implementation)
    med = lambda a: (lambda x: float(np.median(x)) if len(x) else None)(a[~np.isnan(a)])
    exp = dict(n=n, by_state={st: int(np.sum(C["state"] == k)) for k, st in enumerate(M["states"])},
               by_region={rg: int(np.sum((C["regions"] & (1 << k)) > 0)) for k, rg in enumerate(M["regions"])},
               median_R_by_region={rg: med(C["R"][(C["regions"] & (1 << k)) > 0]) for k, rg in enumerate(M["regions"])},
               median_R_national=med(C["R"]),
               filter_SiO2_20_60_pH_ge_7p5=int(np.sum((C["SiO2"] >= 20) & (C["SiO2"] <= 60) & (C["pH"] >= 7.5))),
               filter_metal_sensitive=int(np.sum(C["metal_sens"] > 0)), filter_metal_has_data=int(np.sum(C["metal_n"] > 0)),
               filter_Tmeasured=int(np.sum(C["T_measured"] == 1)),
               filter_QLD_and_R_lt_0p75=int(np.sum((C["state"] == M["states"].index("QLD")) & (C["R"] <= 0.75))) if "QLD" in M["states"] else None)
    json.dump(exp, open(os.path.join(DATA, "expected.json"), "w"), indent=1)
    json.dump(dict(passed=len(res) - len(fails), failed=fails, tests=res), open(os.path.join(DATA, "test_data_report.json"), "w"), indent=1)
    print(json.dumps(dict(passed=len(res) - len(fails), failed=fails), indent=1))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
