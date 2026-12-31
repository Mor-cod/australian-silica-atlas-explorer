# Australian Silica Atlas Explorer

An offline, portable interactive map of thermodynamic silica-limited water recovery for 72,453 measured Australian groundwater sites. It is a companion to a manuscript in preparation on silica scaling in Australian groundwater desalination.

> **Status: release candidate v1.2.0-rc2, not a public release.** Do not distribute or deposit until the steps under *Release status* are complete.

> **What it provides.** The Explorer estimates thermodynamic silica-limited water recovery from measured groundwater chemistry: the recovery at which amorphous silica (SiO₂(am)) reaches saturation along a closed-system reverse-osmosis concentration path, under the selected temperature and scenario assumptions. Methods, assumptions and interpretation limits are described in **About & methods** and `docs/USER_GUIDE.md`.

<p align="center">
  <img src="release_extras/screenshots/00_default_opening_view.png" alt="Opening view of the Australian Silica Atlas Explorer: national map of silica-limited recovery" width="100%">
</p>
<p align="center"><em>Opening view: silica-limited recovery (F3 design-minimum temperature, Monte Carlo median) for 72,453 measured groundwater sites, aggregated into map cells at national scale.</em></p>

<table>
  <tr>
    <td width="33%" valign="top"><img src="release_extras/screenshots/02_region_sites_inspector.png" alt="Site inspector for a WA Goldfields groundwater site"></td>
    <td width="33%" valign="top"><img src="release_extras/screenshots/03_charts.png" alt="Charts panel for the WA Goldfields sites"></td>
    <td width="33%" valign="top"><img src="release_extras/screenshots/04_compare_original_vs_50pct_removal.png" alt="Compare mode: recovery without and with 50 % silica removal"></td>
  </tr>
  <tr>
    <td valign="top"><b>Site detail.</b> WA Goldfields at site scale. The inspector lists the measured composition, temperature inputs and modelled recovery of the selected site.</td>
    <td valign="top"><b>Charts.</b> Distribution of the current layer, SiO₂ versus recovery, regional comparison and recovery distributions for the 1,211 WA Goldfields sites in view.</td>
    <td valign="top"><b>Compare mode.</b> Central-estimate recovery without silica removal (left) and with 50 % pretreatment silica removal (right); F3 temperature, β 1.17, 75 % target recovery.</td>
  </tr>
</table>

<sub>Screenshots from the v1.2.0-rc2 build, using the bundled release data.</sub>

## Start
1. Unzip `Australian_Silica_Atlas_Explorer_v<version>.zip`.
2. Open `index.html` in a current web browser: Chrome, Edge, Firefox or Safari, on Windows, macOS or Linux.

The application runs offline directly from `file://`, with no installation; all code and data are bundled.

**Single-file alternative:** open `Australian_Silica_Atlas_Explorer_v<version>_single.html`. This one file (about 35 MB) contains the whole application and data.

## Contents
| Path | Content |
|---|---|
| `index.html`, `css/`, `js/` | the application (vanilla JavaScript; Canvas 2D rendering) |
| `data/` | the scientific data bundle (site table, central saturation-index grids, ABS boundaries, build record) |
| `docs/USER_GUIDE.md`, `docs/ARCHITECTURE_AND_VALIDATION.md` | user guide; architecture, tests and validation |
| `build/` | the build scripts (`prepare_data.py`, `build.py`, `citation.py`) |
| `CHANGELOG.md` | changes between versions |
| `tests/` | data-integrity tests (Python), numerical tests (Node), browser tests, and the reference fixtures |
| `release_extras/` | screenshots, benchmark and test reports |
| `release_manifest.json` | version, file list, sizes and SHA-256 checksums |
| `LICENSE` | MIT License for the original software code |
| `NOTICE.md` | licence scope, research affiliation, citation request |
| `THIRD_PARTY_AND_DATA_ATTRIBUTION.md` | third-party data licences and required attributions |
| `CITATION.cff` | machine-readable citation metadata (the software record is the primary citation) |

## Authors and credits
| Creator | ORCID | Affiliation | Role |
|---|---|---|---|
| Morteza Jamshidi (corresponding author) | https://orcid.org/0000-0001-5025-7670 | School of Natural Sciences, Chemistry, University of Tasmania, Hobart, Tasmania 7001, Australia | software developer: design, implementation, data integration, testing and documentation |
| Brian F. Yates | https://orcid.org/0000-0001-9663-3301 | School of Natural Sciences, Chemistry, University of Tasmania, Hobart, Tasmania 7001, Australia | scholarly supervision and review |

This is an independent software project of the authors; the University of Tasmania is their academic affiliation.

## AI-assistance declaration
This software was developed with the assistance of Anthropic Claude Code (Claude Opus 5.5). Claude Haiku 5.5 was used for read-only checks.

## Acknowledgements
This work used the Kunanyi high-performance computing system of the Tasmanian Partnership for Advanced Computing (TPAC), provided by Digital Research Services, IT Services at the University of Tasmania. The authors thank the Digital Research team for computational support. This research used the Australian Research Data Commons (ARDC) Nectar Research Cloud (https://ardc.edu.au/services/ardc-nectar-research-cloud/). The ARDC is enabled by the Australian Government's National Collaborative Research Infrastructure Strategy (NCRIS). These acknowledgements record the use of computing infrastructure and support only; they do not imply grant funding, ownership or endorsement.

## Licence
- **Code:** the original software code is free and open source under the **MIT License** (`LICENSE`). Copyright (c) 2026 Morteza Jamshidi. Anyone may use, modify, redistribute and further develop it, including for academic, personal, commercial, industry and government purposes, with no permission needed. Keep the copyright and licence notice in redistributed copies.
- **Data:** third-party data in `data/` keep their original licences (CC BY 4.0, CC BY 3.0 AU, CC0 1.0). Model outputs computed by the project are CC BY 4.0. See `THIRD_PARTY_AND_DATA_ATTRIBUTION.md` and `NOTICE.md`.
- **Affiliation:** independent software project of the authors; the University of Tasmania is named solely as their academic affiliation. This does not imply ownership or endorsement by the University of Tasmania.

## Data sources and attribution
**Licence status of redistributed data.** Every third-party dataset from which the bundled `data/` files are derived is published by its custodian under an open licence permitting redistribution with attribution: CC BY 4.0, CC BY 3.0 AU or CC0 1.0. Each licence was checked against the custodian's published terms at retrieval; the custodians' current terms govern. None of the custodians endorses this software or its outputs.

**Redistributed (in derived form) in `data/`**
| Provider | Dataset | Source | Licence | Required attribution |
|---|---|---|---|---|
| Geoscience Australia | HYDROCHEM, layer AllHydrochemistryAnalyses (WFS, retrieved 2026-11-27) | https://services.ga.gov.au/gis/hydrochemistry/wfs | CC BY 4.0 | © Commonwealth of Australia (Geoscience Australia) 2022 |
| SA Department for Environment and Water | WaterConnect Groundwater Data, water-chemistry bulk download (retrieved 2026-11-27) | https://www.waterconnect.sa.gov.au/Systems/GD/Pages/About.aspx | CC BY 4.0 | © Crown in right of the State of South Australia |
| NT Government (DEPWS) | NT bore locations, water quality and groundwater levels (`WaterResources_NT_Bores.zip`) | https://ftp-dlrm.nt.gov.au/ (data.nt.gov.au record) | CC BY 4.0 (NTLIS metadata record, ANZLIC identifier 2DBCB7711FC106B6E040CD9B0F274EFE, https://www.ntlis.nt.gov.au/metadata/export_data?metadata_id=2DBCB7711FC106B6E040CD9B0F274EFE&type=html; checked 2026-12-31) | Supplied by the Department of Environment and Natural Resources. Copyright Northern Territory Government. |
| Bioregional Assessment Programme; State of Queensland (DNRM) | QLD DNRM Hydrochemistry with QA/QC (BA derived dataset, 2014; from the QLD GWDB extract of 2013-11-11) | https://data.gov.au/data/dataset/3c2d12cd-51ec-431f-947b-9fe8a9a094f5 | CC BY 4.0 | © Commonwealth of Australia (Bioregional Assessment Programme); © State of Queensland (DNRM) |
| State of Queensland (OGIA) | Surat CMA water chemistry, `uwir_chemistry.xlsx` (export 2025-08-21), BABL sheet | https://www.data.qld.gov.au/dataset/e47b2c66-d390-4f19-a66b-8bfc00a1d712 | CC BY 4.0 | © State of Queensland (Office of Groundwater Impact Assessment) |
| State of New South Wales | NSW Office of Water groundwater quality extract (Quickem, 2013-11-28; Bioregional Assessment) | https://data.gov.au/data/dataset/09ce42ec-55e6-4d0c-beb5-f55ab64c1576 | CC BY 3.0 AU | © State of New South Wales (Office of Water) |
| CSIRO | Continental Scale Hydrogeochemical Data Collection, v4 (February 2024 release, GDA2020; retrieved 2026-11-27) | doi:10.25919/fxy3-pj89 | CC BY 4.0 | Reid et al. (2023), CSIRO Data Collection, doi:10.25919/fxy3-pj89; © CSIRO 2023 |
| Australian Bureau of Statistics | ASGS Edition 3 (2021) State and Territory boundaries, generalised 0.005° (retrieved 2026-11-27) | https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/STE/MapServer/0 | CC BY 4.0 | © Commonwealth of Australia (Australian Bureau of Statistics) |
| Benz et al. (Scholars Portal Dataverse) | Modelled subsurface temperature 2020, 30 m, v1 (groundwater-temperature prior; values sampled at sites) | doi:10.5683/SP3/GE4VEQ | CC0 1.0 | cite Benz et al. 2024, Nat. Geosci. 17:545–551, doi:10.1038/s41561-024-01453-x |
| Queensland Government (SILO) | SILO gridded daily minimum/maximum air temperature, 0.05°, 1991–2020 (annual-mean climatologies sampled at sites) | https://www.longpaddock.qld.gov.au/silo/ | CC BY 4.0 | SILO climate data, Queensland Government; Jeffrey et al. 2001, Environ. Model. Softw. 16:309–330, doi:10.1016/S1364-8152(01)00008-1 |

**Data Processing.** Hydrochemistry was harmonised across custodians, quality-filtered (charge-balance error ≤ 10 %, measured alkalinity required, duplicates removed; no imputation) and reduced to per-site medians; boundaries were further simplified (Douglas–Peucker 0.01°, small islands removed, coordinates rounded to 10⁻⁴°); SILO was reduced to 1991–2020 climatologies; both temperature products were sampled at the sites and a calibrated bias was added to the groundwater-temperature prior. All recovery, saturation-index, probability, attribution and flag values are model outputs computed by the project (CC BY 4.0). Column-level licences and the full change statement: `THIRD_PARTY_AND_DATA_ATTRIBUTION.md`. The md5 of every upstream input is recorded in `data/build_info.js` (`upstream_inputs_md5`).

**Additional scientific references.** PHREEQC 3 databases `phreeqc.dat`, `pitzer.dat` (USGS, public domain; Parkhurst & Appelo 2013; Appelo 2015), used to compute the model outputs. Digitised literature values (Sugita et al. 1998; Sugita & Yamamoto 1999; Koo 2002; Mustafa 2007), used for model validation in the companion work only and cited there.

## Release status
1. **Zenodo software record and DOI.** The software is to be cited through its version-specific Zenodo software record. The DOI has not been reserved yet; until it is, the citation shows "[Zenodo DOI pending; reserved DOI to be inserted upon reservation]".
2. **Public release.** This release candidate is not yet published. Public visibility, a GitHub release and the Zenodo deposit follow the corresponding author's final confirmation.

## How to cite
<!-- CITATION:BEGIN (generated from citation.json by build/citation.py; do not edit by hand) -->

If you use this software or its scientific outputs (maps, exported data, figures) in a publication, please cite the version-specific Zenodo software record of the version you used. This citation is self-contained; no other citation is required. Citation is requested as good scholarly practice; it is not a condition of the licence.

**Software (primary citation):**

> Jamshidi, M., & Yates, B. F. (2026). Australian Silica Atlas Explorer (version 1.2.0-rc2) [Computer software]. Zenodo. DOI: [Zenodo DOI pending; reserved DOI to be inserted upon reservation]

The Zenodo DOI has not been reserved yet. The reserved DOI will replace the placeholder above upon reservation; no DOI is shown until then.

**Related work (optional context, not required):**

> [Companion manuscript in preparation; optional related work, not required for citing the software.]

Machine-readable metadata: `CITATION.cff`. BibTeX and a copy button: **How to cite** in the application.

<!-- CITATION:END -->
