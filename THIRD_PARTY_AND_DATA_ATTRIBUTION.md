# Third-party components and data attribution

## Licence scope
Each part of the release keeps its own licence:
- **Original software code** (`index.html`, `css/`, `js/`, `build/`, `tests/`): MIT License (`LICENSE`).
- **Third-party data** from which `data/` is derived: the original licences in the table below.
- **Model outputs computed by the project** (recovery, probabilities, attributions, flags in `data/`): CC BY 4.0, with attribution to this software (version-specific Zenodo software record, doi:10.5281/zenodo.25851983).

The MIT License does not relicense any third-party material. See `NOTICE.md`.

## Software
- **The application uses no third-party libraries.** All code in `js/` and `css/` was written for this project.
- **No fonts, map tiles or remote resources are bundled or requested.** System fonts are used.

## Data (bundled in `data/`, derived from the following sources)
| Source | Licence | Required attribution |
|---|---|---|
| Geoscience Australia, HYDROCHEM (AllHydrochemistryAnalyses; WFS, retrieved 2026-11-27) | CC BY 4.0 | © Commonwealth of Australia (Geoscience Australia) 2022 |
| SA Department for Environment and Water, WaterConnect water chemistry | CC BY 4.0 | © Crown in right of the State of South Australia |
| NT Government (DEPWS), NT bore locations, water quality and groundwater levels (`WaterResources_NT_Bores.zip`, retrieved 2026-11-27); metadata record "Bore sites in the Northern Territory", ANZLIC identifier 2DBCB7711FC106B6E040CD9B0F274EFE | CC BY 4.0 (stated in the NTLIS metadata record, https://www.ntlis.nt.gov.au/metadata/export_data?metadata_id=2DBCB7711FC106B6E040CD9B0F274EFE&type=html, checked 2026-12-31) | Supplied by the Department of Environment and Natural Resources. Copyright Northern Territory Government. |
| QLD DNRM hydrochemistry with QA/QC (Bioregional Assessment derived dataset, 2014) | CC BY 4.0 | © Commonwealth of Australia (Bioregional Assessment Programme); © State of Queensland (DNRM) |
| QLD OGIA Surat CMA water chemistry | CC BY 4.0 | © State of Queensland (Office of Groundwater Impact Assessment) |
| NSW Office of Water groundwater quality extract (Bioregional Assessment) | CC BY 3.0 AU | © State of New South Wales (Office of Water) |
| CSIRO Continental Scale Hydrogeochemical Data Collection, **version 4** (CSIRO DAP collection csiro:58850 v4, published 2025-01-17; data file `Continental_Scale_Hydro_Data_Release_February_2024_GDA2020.xlsx`, retrieved 2026-11-27) | CC BY 4.0 | Reid, N., Hunt, A., Thorne, R., Hille, J., Plet, C., Henne, A., Noble, R., Pinchand, T., Pirlo, M., Gray, D., Giblin, A. (2023). Continental Scale Hydrogeochemical Data Collection. v4. CSIRO. Data Collection. doi:10.25919/fxy3-pj89; © CSIRO 2023 |
| ABS ASGS Edition 3 (2021) State and Territory boundaries (generalised) | CC BY 4.0 | © Commonwealth of Australia (Australian Bureau of Statistics) |
| SILO climate data (daily minimum/maximum air temperature 1991–2020, reduced to annual-mean climatologies) | CC BY 4.0 | SILO climate data, Queensland Government; Jeffrey, S.J., Carter, J.O., Moodie, K.B., Beswick, A.R. (2001). Using spatial interpolation to construct a comprehensive archive of Australian climate data. Environmental Modelling & Software 16, 309–330. doi:10.1016/S1364-8152(01)00008-1 |
| Modelled subsurface temperature 2020, 30 m (Benz et al. 2024) | CC0 1.0 | Benz et al. 2024, Nat. Geosci. 17:545–551, doi:10.1038/s41561-024-01453-x |
| PHREEQC 3 databases (phreeqc.dat, pitzer.dat; used upstream, not bundled) | public domain (USGS) | Parkhurst & Appelo 2013; Appelo 2015 (Applied Geochemistry 55, 62–71) |

**Bundled values:** site medians of measured hydrochemistry, coordinates, and model outputs computed by the project from these data. The PHREEQC databases (used to compute the model outputs) and the digitised literature values cited in the README under *Additional scientific references* are not bundled.

**Use of the temperature data.** The groundwater-temperature prior (where no temperature was measured) is the Benz et al. 2024 modelled 30 m subsurface temperature plus a calibrated bias; where Benz is unavailable, SILO mean-annual air temperature + 4.48 °C (plus the bias) is the fallback. SILO is otherwise used only for the F3 design-minimum membrane temperature, min(groundwater T, SILO annual-mean daily-minimum air T). The site counts per source are recorded in `data/build_info.js` (`prep.T_gw_source_counts`).

## Changes made to the licensed material (CC BY 4.0 §3(a)(1)(B); CC BY 3.0 AU)
Changes were made to all third-party data. The bundled values are not the custodians' original records:
- **Hydrochemistry (all seven sources):** records were harmonised across custodians (fields, units, site identifiers), quality-filtered (charge-balance error ≤ 10 %, measured alkalinity required, duplicates removed; no imputation and no forced charge balance) and reduced to per-site medians over repeat samples. Derived quantities (ionic strength, saturation indices, recovery, probabilities, attributions, flags) were computed by the project.
- **ABS boundaries:** the ABS generalised (0.005°) outlines were further simplified (Douglas–Peucker, 0.01° tolerance), islands smaller than 0.05° across were removed, and coordinates were rounded to 10⁻⁴°.
- **SILO:** daily gridded temperatures were reduced to 1991–2020 annual-mean climatologies and sampled at the sites.
- **Benz et al. 2024:** the modelled temperature grid was sampled at the sites and a calibrated bias was added.

None of the custodians endorses the project, its outputs or this software.

## Which bundled columns carry which licence
| Columns in `data/sites.js` | Licence |
|---|---|
| site identifiers, `lat`, `lon`, measured site medians (`SiO2`, `Ca`, `Mg`, `CaMg`, `pH`, `Al`, `Fe`, `SiO2_min`, `SiO2_max`), `n_samples`, `T_measured`, `state`, `sources` | the custodians' licences above (with the changes listed) |
| derived and model columns (`I_feed`, `T_gw`, `T_mem`, `T_feed`, `R`, `R_p10`, `R_p90`, `unc`, `R_F1`, `R_central`, `P*`, `dR_rem*`, `dRdT`, `phi_*`, `SiO2_dominant`, `secondary`, `metal_n`, `metal_sens`, `domain`, `regions`) and `data/sigrid.js` | CC BY 4.0 (project model outputs), with the upstream attributions above |
| `data/boundaries.js` | CC BY 4.0, © Commonwealth of Australia (Australian Bureau of Statistics), simplified as listed |

**Redistribution:** the bundled data are redistributed under the source licences above. Keep this attribution file with any copy, and keep the custodians' attribution statements in derived maps or tables.
