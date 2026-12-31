# Architecture and validation (v1.2.0-rc2)

## Architecture decision (benchmarked with the complete 72,453-site dataset)
Measured in headless Chromium 153. The values are ranges over the v1.0.0 and v1.1.0 benchmark runs; timings vary between runs, but the ranking never changed. The rendering code is unchanged since v1.1.0; the v1.1.0 values are in `release_extras/test_reports/benchmark_report_v1.1.0.json`.

| Approach | Load → first render | Pan frame (median) | Notes |
|---|---|---|---|
| **Custom Canvas 2D (chosen)** | 0.9–1.0 s to ready | **21 ms** | aggregated render 21 ms; scenario recompute (72,453 sites) 17 ms; filter apply 21 ms; all 72,453 sites drawn individually 0.28 s (only when zoomed in, with off-screen culling) |
| MapLibre GL JS 4.7 (GeoJSON circles) | 2.1–4.9 s | 56–82 ms | WebGL in software (SwiftShader) in headless tests. Faster on a GPU, but Web Mercator only: no Albers equal-area. Adds about 0.8 MB of library. |
| Leaflet 1.9 (canvas renderer, circleMarkers) | 7.8–8.2 s | 235–239 ms | one JavaScript object per site |

**Why Canvas 2D was chosen:**
- It renders the **Albers equal-area projection** used in the article's figures.
- It works from `file://` with **no dependencies**.
- It gives the fastest interaction on the full dataset.

Aggregation: screen-space cells hold the median of measured sites (no interpolation). Individual sites are drawn when zoomed in.

## Data and scientific consistency
- **Sources:** atlas site table `atlas_sites.csv` (verified column by column), P3 per-sample SI paths (central SI grids), the groundwater-temperature prior (Benz et al. 2024 + bias; SILO for the F3 design minimum and the fallback), Q3 (Shapley), W2 (Al/Fe), ABS boundaries. The md5 of every upstream input file is recorded in `data/build_info.js` (`upstream_inputs_md5`).
- **Scenario explorer:** a JavaScript port of `p3_aggregate.recover`, evaluated on per-site central SI grids (T 10–45 °C, 5 °C grid with linear interpolation, as in P3).
  - Silica-removal shift log₁₀(1 − f), checked against exact PHREEQC paths (p95 |Δrecovery| 5 × 10⁻⁵, max 4 × 10⁻⁴).
  - Central estimate vs Monte Carlo median: median |Δ| 0.0009, p95 0.010. The tail is wider: about 600 sites differ by more than 0.1 (max ≈ 0.77), almost all multi-sample sites with wide Monte Carlo bands; the central value lies inside the MC p10–p90 band at every site. Exact numbers for each build are in `data/build_info.js` (`prep.central_vs_MCmedian`) and are shown in About & methods.
- **Removal gains (Monte Carlo):** paired draws (common random numbers), so the gain is ≥ 0 by construction.

## Tests (v1.2.0-rc2)
| Suite | Result |
|---|---|
| `tests/test_data.py`: bundle vs validated sources (value-identical columns, site order, coordinates, MC invariants, P monotonic in r, p10 ≤ median ≤ p90, gain ≥ 0, grid shape, boundaries) | 32/32 (data bundle unchanged since this run) |
| `tests/test_core.cjs`: shipped `core.js` vs Python (recovery on 2,400 scenario cases to < 1e-5, projection round trip, every state/region/range/metal/T filter count, national and regional medians, domain refusals, no CF extrapolation, colour-scale endpoints, timing) | 39/39 (Node 18) |
| `tests/test_release_meta.py`: licence, attribution and citation consistency (MIT text, licence scope, affiliation wording, creators and ORCIDs, NT attribution, citation generated from `citation.json`, release manifest) | 24/24 |
| `tests/browser_test.cjs`: offline `file://` load of both distributions, no network requests, no console errors, all 33 layers, scenario guards, filters vs Python, inspector, statistics, charts, synchronised compare mode, all five exports (content checked), How to cite, dark mode, About | 31/31 (headless Chromium) |

Reports: `release_extras/test_reports/`. File checksums: `release_manifest.json`.

**Browser coverage:**
- Automated tests ran in Chromium, the engine of Chrome and **Edge on Windows**.
- The application uses only standard web APIs: Canvas 2D, ResizeObserver, `<dialog>`, Blob downloads, CSS `color-mix` (Chrome/Edge 111+, Firefox 113+, Safari 16.2+).
- Firefox, Safari and a physical Windows machine were **not** tested automatically.
