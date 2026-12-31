# Changelog: Australian Silica Atlas Explorer

## 1.2.0-rc2 (2026-12-31), release candidate
Metadata and documentation only. The scientific data bundle, the recovery calculations and the application logic are unchanged from 1.2.0-rc1.
- **Creators:** Morteza Jamshidi (ORCID 0000-0001-5025-7670; software developer, corresponding author) and Brian F. Yates (ORCID 0000-0001-9663-3301; scholarly supervision and review), School of Natural Sciences, Chemistry, University of Tasmania, Hobart, Tasmania 7001, Australia. Generated into `CITATION.cff`, the in-app citation, BibTeX and the README.
- **Licence:** MIT; `LICENSE` copyright holder Morteza Jamshidi. Independent project; the University of Tasmania is the authors' academic affiliation.
- **NT DEPWS data licence:** CC BY 4.0 (NTLIS metadata record 2DBCB7711FC106B6E040CD9B0F274EFE), with the custodian's attribution statement.
- **Documentation:** concise README with screenshots, AI-assistance statement, acknowledgements and release status; NOTICE, About panel and technical documentation tidied.
- **Tests:** release-metadata checks for creators, ORCIDs, NT attribution and README sections; the browser test captures the default view.
- **Published** 2026-12-31: GitHub release `v1.2.0-rc2` and Zenodo software record, DOI 10.5281/zenodo.25851983 (concept DOI 10.5281/zenodo.25851982). Release binaries: `release/downloads/`.

## 1.2.0-rc1 (2026-12-19), release candidate
- **Citation (updated 2026-12-31):** the primary citation is the version-specific Zenodo software record; the companion manuscript is optional related work. `CITATION.cff`, `js/citation.js`, BibTeX and the README block are generated from `citation.json`.
- README *Data sources and attribution* section added.

Fixes display and documentation defects found in a review of v1.1.0. The scientific values are unchanged: the data bundle was rebuilt from the same validated inputs and every shared column is identical to `atlas_sites.csv` to float32 precision. v1.1.0 and v1.0.0 are untouched in their own folders.


### Display correctness
- **Static Monte Carlo layers.** Recovery median, p10, p90, uncertainty, F1 recovery and temperature sensitivity no longer show the live scenario in their title. They state their fixed basis (for example "F3 design-minimum T · no silica removal · β 1.14–1.20 (Monte Carlo) · not affected by the scenario controls"). A note in the scenario panel says when the layer shown ignores the scenario controls.
- **β and Monte Carlo layers.** The probability and removal-gain layers are labelled "β 1.14–1.20 (Monte Carlo); β slider not applied" instead of showing the slider value. A note under the β slider says the slider does not apply to them.
- **Recovery change vs baseline.** Uses a diverging scale (−0.4 to +0.4, neutral at 0), so losses (for example at a colder fixed temperature) are visible. v1.1.0 drew every negative change in the zero colour.
- **Colour-scale limits.** Empty fields keep the default. Minimum ≥ maximum, non-numbers, a minimum ≤ 0 on a logarithmic layer, and limits that do not straddle a diverging centre are rejected with a message, and the previous scale stays. `core.js` returns no colour, instead of throwing, for invalid limits or NaN. v1.1.0 blanked the map with a JavaScript error.
- **Target recovery and CF range.** When β/(1 − r) ≥ 10, the largest computed concentration factor (for example targets ≥ 89 % at β 1.17), the "Central SI at target recovery" layer is replaced by an explicit message that names the maximum target for the current β. The scenario panel and site inspector repeat it. v1.1.0 showed an empty map without explanation. The About text and user guide no longer claim that the application "refuses to compute" outside the limits.
- **Tooltip.** The cell tooltip shows the same statistic as the cell colour (true median for even counts; labelled "cell median", "cell mean", etc.).
- **Compare mode.** The right-hand map's own scenario now follows later changes of β and target recovery on the left.
- **Labels.** The regional chart's "P(R<0.75)" is now "share of sites R<0.75"; the statistics table explains the column.
- **PNG footer.** The scenario line is printed only for scenario layers. Static layers print their fixed basis, measured layers neither.
- **Escaping.** Site IDs, region, state, source and layer names are HTML-escaped wherever they are inserted as HTML (370 site IDs contain "&").
- **Layer grouping.** "Temperature sensitivity of recovery" moved from "Scenario explorer" to the model-recovery group (it is static).

### Scientific wording and provenance
- **Groundwater-temperature prior.** It is described as Benz et al. 2024 (modelled 30 m subsurface temperature) plus a calibrated bias, with SILO mean-annual air temperature + 4.48 °C as the fallback where Benz is unavailable. SILO is otherwise used only for the F3 design-minimum air temperature. v1.1.0 said "SILO-based prior". This applies to the layer label, the inspector tag, About, the user guide and the embedded column description. A new column `T_gw_source` (0 measured, 1 Benz + bias, 2 SILO-MAAT fallback + bias, 3 constant + bias) lets the inspector name the source per site. The counts are in `build_info.prep.T_gw_source_counts`.
- **Central vs Monte Carlo.** About now discloses the tail of the difference between the deterministic central estimate and the MC median: the count above 0.1 and above 0.2, the maximum, the share of multi-sample sites, and containment in p10–p90. The numbers are computed by `prepare_data.py` and read from the build record.
- **Neutral framing.** The application is described as a companion to a manuscript in preparation; no journal is named (`citation.json` `article.journal = null`).
- **Attribution.**
  - Added the SILO citation (Jeffrey et al. 2001, doi:10.1016/S1364-8152(01)00008-1).
  - Added "© Commonwealth of Australia (Bioregional Assessment Programme)" for the QLD DNRM data and the year in the GA © line.
  - ABS is now "© Commonwealth of Australia (Australian Bureau of Statistics)".
  - Appelo 2015 now has its volume and pages.
  - An explicit CC BY "changes were made" statement appears in About, THIRD_PARTY, the export headers and the status bar.
  - A column → licence table was added.
  - **CSIRO version:** the collection metadata saved at download (2026-11-27, `collection_metadata.json`: `versionNumber` 4, published 2025-01-17, custodian attribution "… Continental Scale Hydrogeochemical Data Collection. v4. CSIRO …") show that the data used are collection **v4**, whose data file is named "February 2024 release". v1.1.0 (and the project record DATA_LICENSING.md A7) said "v3". The citation now reads v4, and this correction is recorded here and in the candidate report.
- **Provenance.**
  - `prepare_data.py` records the md5 of every upstream input in `prep_report.json`, and `build.py` copies them into `build_info.js` (`upstream_inputs_md5`). The inputs are `atlas_sites.csv`, `atlas_summary.json`, `atlas_check.json`, `p3_sites.csv`, `q3_sites.csv`, `t_sites_prior.csv`, `t_prior_model.json`, `p2_samples.csv`, `p3_aggregate.py`, the P3 SI chunks, the W2 chunks, the ABS boundaries and the script itself.
  - `atlas_check.json` is copied into the bundle.
  - `build/*.py` is now shipped in the package.
- **Docs.** The user guide matches the text buttons (no ◐/⛶ icons) and documents scale validation, the β/CF limits and the fixed-basis titles. `dist/README.md` labels v1.0.0 as superseded.

### Not changed
- Range filters still fire on both `input` (debounced) and `change`; this is harmless.
- Firefox and Safari remain untested.
- No benchmark rerun: the MapLibre/Leaflet comparison modules are not installed on the test host.

## 1.1.0 (2026-12-03)
Licence, attribution and citation release (MIT code licence, UTAS affiliation statement, CITATION.cff, How to cite dialog, citation lines in all exports).

## 1.0.0 (2026-12-02)
First build. Superseded by 1.1.0.
