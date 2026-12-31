# User guide: Australian Silica Atlas Explorer

## 1. Layout
| Area | What it holds |
|---|---|
| **Left panel** | map layer, display mode and colour scale; **Scenario explorer**; **Filters** (Clear all resets them). Collapse it with ‹. |
| **Map** | drag to pan, wheel or double-click to zoom; hover for values; click a site to inspect it, or click an aggregated cell to zoom in. The status bar shows cursor coordinates and whether cells or individual sites are displayed. |
| **Right panel** | **Site** inspector, **Statistics** (filtered sites in the current view, with regional and state tables), **Charts**. Collapse it with ›. |
| **Top bar** | search (region, state, site ID, or "lat, lon"); **Reset view**; **Compare**; **Export**; **Light/dark**; **Full screen**; **How to cite**; **About & methods**. |

## 2. Reading the map
- **Every layer is tagged** *Measured*, *Derived*, *Model input*, *Model*, *Uncertainty*, *Scenario* or *Coverage*.
- **Zoomed out**, sites are grouped into screen cells. A cell shows the **median of the measured sites inside it** (the mean for share layers, the most frequent class for categories, the count for coverage). Grey land means no measured site. **Nothing is interpolated.**
- **Zoomed in** (or with Display = individual sites), every measured site is drawn.
- **Colour scales** are single-hue for magnitudes. Diverging scales are used only where there is a meaningful centre: Ca/Mg = 1, SI = 0, a Shapley contribution of 0, and a recovery change of 0 ("Recovery change vs baseline": losses and gains have different hues).
- **Your own scale limits:** set them under *Colour scale*. An empty field keeps the default for that end. Invalid limits (minimum ≥ maximum, or a minimum ≤ 0 on a logarithmic scale) are rejected with a message and the previous scale stays in use; *Default scale* restores the defaults.
- **Map titles** say what each layer is based on. Layers precomputed by Monte Carlo (recovery median, p10, p90, uncertainty, F1 recovery) and other static layers show their fixed basis and the note "not affected by the scenario controls"; only scenario layers show the current scenario.

## 3. Scenario explorer
| Control | Range | Meaning |
|---|---|---|
| Temperature | F3 / F1 / fixed 10–45 °C | F3 = design-minimum membrane T (min of groundwater T and SILO annual-mean daily-minimum air T); F1 = feed at groundwater T. Groundwater T is measured where available, otherwise the prior: Benz et al. 2024 modelled 30 m subsurface T + calibrated bias (SILO mean-annual air T + 4.48 °C as fallback where Benz is unavailable) |
| Silica removal | 0–75 % | hypothetical pretreatment that removes this fraction of feed SiO₂ |
| Concentration polarisation β | 1.00–1.20 | membrane-surface enrichment (1.00 = bulk). Applies to the central-estimate layers only; Monte Carlo layers sample β 1.14–1.20 |
| Target recovery | 30–90 % | used by probability and SI-at-target layers. The membrane concentration factor β/(1 − r) must not exceed 10 (the computed range) |

- **Central-estimate layers** ("Scenario (central)") update immediately for any setting in these ranges. The sliders cannot leave the ranges.
- **SI at target recovery** needs a membrane concentration factor β/(1 − r) ≤ 10, the largest computed CF; values are never extrapolated. At β 1.17 this allows targets up to 88 %. At higher targets (or higher β) the layer is not drawn, the legend and the scenario panel say why, and the site inspector shows *not available*. Lower the target or β.
- **Monte Carlo layers** (median recovery, uncertainty, probabilities) exist only for their pre-computed settings:
  - probabilities: F3 or F1, no removal, target 50/60/70/75/80/90 %;
  - removal gain: F3 at 25/50/75 %.

  For other settings the panel names the central layer to use instead.
- **β and Monte Carlo layers:** the probability and removal-gain layers come from the Monte Carlo, which samples β between 1.14 and 1.20. They do not change with the β slider. Their titles say "β 1.14–1.20 (Monte Carlo)", and a note under the β slider appears while such a layer is shown.

## 4. Compare mode
**Compare** shows two synchronised maps. Choose the right-hand layer below that map. Tick *own scenario* to give it a different silica removal or temperature; β and the target recovery always follow the left-hand settings. Examples: "original vs 50 % removal", "Ca vs Mg", "recovery vs uncertainty", or the same layer at two target recoveries.

## 5. Filters
- **Categories:** states, regions and data sources (choose several).
- **Value ranges:** min and/or max for SiO₂, Ca, Mg, Ca/Mg, pH, ionic strength, groundwater T, recovery, P(supersaturation at 75 %) and uncertainty.
- **Metals and data:** Al/Fe availability or the metal-sensitive flag; measured groundwater T only.
- **Behaviour:** filters combine (AND). A site missing a filtered value is excluded by that filter. The statistics, charts and exports follow the active filters.

## 6. Site inspector
The inspector shows, for the selected site:
- coordinates, state, regions, data sources and repeat samples;
- measured composition;
- temperatures (measured or prior);
- recovery (Monte Carlo median and range, F1, central and scenario);
- the probability table;
- removal gains;
- the Shapley controls;
- metal flags;
- the **SI curve along the concentration path** (scenario vs baseline; SI > 0 means supersaturated).

Missing values are shown explicitly as *not available*.

## 7. Export
| Export | Content |
|---|---|
| Current map (PNG) | the map with legend, attribution and citation line; the scenario line for scenario layers, the fixed basis for static model layers |
| Filtered data (CSV) | all bundled fields for the filtered sites, plus the scenario recovery and SI; header lines give the version, scenario, filters, units and attribution |
| Selected site (CSV) | every field for the selected site, with units and kinds |
| Regional summary (CSV) | the statistics table for the current view and filters |
| Scenario settings (JSON) | the scenario, filters, layer and view, for reproducing a map |

## 8. Limits of interpretation
Thermodynamic tier only. There are no kinetics, nucleation, antiscalant, colloid or operational effects. Calcite often limits recovery before silica at typical antiscalant tolerance, so silica-limited recovery is not the operational recovery limit. See **About & methods** for assumptions, validity domains, validation numbers, references and data licences.

## 9. How to cite, licence and affiliation
- **How to cite.** Use the **How to cite** button in the top bar, or the link in the status bar. It shows:
  - the citation of the software version (the primary, self-contained citation: its version-specific Zenodo software record);
  - the companion manuscript in preparation, as optional related work (not required);
  - a BibTeX entry.

  Each has a **Copy** button. If the browser blocks clipboard access (some browsers restrict it for files opened from disk), the text is selected so you can press Ctrl+C (Cmd+C on macOS). `CITATION.cff` in the release folder holds the same metadata in machine-readable form.
  - The Zenodo DOI has not been reserved yet. Until it is, the citation shows "[Zenodo DOI pending; reserved DOI to be inserted upon reservation]" and no invented DOI. No article DOI or journal is needed to cite the software.
  - Exported CSV, JSON and PNG files carry a short citation line.
- **Licence.** The original software code is released under the **MIT License** (`LICENSE`). It is free for academic, personal, commercial, industry and government use, modification, redistribution and further development, with no permission needed. Keep the copyright and licence notice in redistributed copies.
  - The licence does not cover third-party data: these keep their original licences (`THIRD_PARTY_AND_DATA_ATTRIBUTION.md`).
  - Model outputs computed by the project are CC BY 4.0.
  - `NOTICE.md` explains the scope.
- **Authors and affiliation.** Creators: Morteza Jamshidi (software developer; corresponding author) and Brian F. Yates (scholarly supervision and review). This is an independent software project of the authors; the University of Tasmania (School of Natural Sciences, Chemistry, Hobart, Tasmania, Australia) is named solely as their academic affiliation. This does not imply ownership or endorsement by the University of Tasmania, and no University of Tasmania grant funded the project.
- **AI assistance.** Developed with the assistance of Anthropic Claude Code (Claude Opus 5.5); see the README, *AI-assistance declaration*.
- **Acknowledgements.** Kunanyi HPC (TPAC; Digital Research Services, IT Services, University of Tasmania) and the ARDC Nectar Research Cloud (enabled by NCRIS); see the README, *Acknowledgements*.
