/* About & methodology text. Validation numbers are taken from the build record (data/build_info.js), never hard-coded. */
(function (root) {
  "use strict";
  root.ASA_ABOUT = function () {
    const b = root.ASA_BUILD || {}, v = b.validation || {}, p = b.prep || {}, cm = p.central_vs_MCmedian || {};
    const f = (x) => (x == null ? "n/a" : x);
    const C = root.ASA_CITATION || {}, esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const n = (x) => (x == null ? "n/a" : Number(x).toLocaleString("en-US")), ts = p.T_gw_source_counts || {};
    const rc = /-rc\d*$/.test(String(b.version || ""));
    return `
<h2>Australian Silica Atlas Explorer <small>v${f(b.version)} · built ${f(b.built_utc)}</small></h2>
${rc ? `<div class="warn"><b>Release candidate v${f(b.version)}: not yet published.</b> The Zenodo software DOI is pending.</div>` : ""}
<p>Companion to a manuscript in preparation on silica scaling in Australian groundwater desalination.
It displays <b>measured</b> hydrochemistry, <b>model</b> predictions, their <b>uncertainty</b> and pre-computed <b>scenarios</b> for ${f(p.n_sites)} measured groundwater sites.
Every value comes from the project's validated calculations; the application performs no new chemistry beyond re-evaluating the published P3 recovery function on each site's central saturation-index grid.</p>
<h3>How to cite</h3>
<p>If you use this software or its scientific outputs in a publication, please cite the version-specific Zenodo software record of this version. This citation is self-contained; no other citation is required.</p>
<ul>
<li><b>Software (primary citation):</b> ${esc(C.text ? C.text.software : "Australian Silica Atlas Explorer v" + f(b.version) + ". Zenodo. DOI pending.")}</li>
<li><b>Related work (optional, not required):</b> ${esc(C.text ? C.text.article : "Companion manuscript in preparation.")}</li>
</ul>
<p><button type="button" class="small" onclick="document.getElementById('about').close(); window.ASA_APP && window.ASA_APP.openCite();">Copy citation / BibTeX</button></p>
<h3>What the maps show (and do not show)</h3>
<ul>
<li><b>Thermodynamic tier only.</b> Recovery and supersaturation refer to amorphous silica, SiO<sub>2</sub>(am), saturation along a closed-system reverse-osmosis concentration path. They are <b>not</b> kinetic scaling rates, induction times, scaling risk, or operational membrane limits. A validated geographic kinetic model does not exist (the project's kinetic models failed pre-registered validation) and none is shown.</li>
<li><b>No spatial interpolation.</b> Values exist only at measured sites. When zoomed out, the map aggregates sites into screen cells and shows the <i>median of the measured sites in each cell</i> (or the most frequent class); empty areas have no data.</li>
<li><b>Calcite and other carbonate limits are not mapped.</b> At a saturation-index tolerance of +1, calcite often limits recovery before silica; silica-limited recovery is therefore not the operational recovery limit.</li>
</ul>
<h3>Data</h3>
<ul>
<li>Australian groundwater hydrochemistry from seven custodians (below). Primary set: charge-balance error ≤ 10 %, measured alkalinity, duplicates removed, <b>no imputation and no forced charge balance</b>. Site values are medians over repeat samples (sample count shown in the site inspector).</li>
<li>Groundwater temperature: measured where available (${n(ts.measured)} sites); otherwise a prior, the modelled 30 m subsurface temperature of Benz et al. (2024) plus a calibrated bias (${n(ts.benz2024_30m_plus_bias)} sites). Where the Benz grid has no value, the SILO mean-annual air temperature + 4.48 °C plus the bias is used (${n(ts.silo_maat_fallback_plus_bias)} sites), and a constant 25 °C plus the bias for ${n(ts.constant_25C_plus_bias)} sites. The site inspector names the source for each site.</li>
<li>Membrane and feed temperature: F3 = design-minimum membrane temperature, min(groundwater T, SILO annual-mean daily-minimum <i>air</i> temperature); F1 = direct feed at groundwater temperature; both clipped to 10–45 °C. SILO air temperature is used only for this design minimum and for the fallback above; it is never used as groundwater temperature where Benz et al. (2024) is available.</li>
</ul>
<h3>Model</h3>
<ul>
<li>PHREEQC (Parkhurst &amp; Appelo 2013) with the Pitzer database (silica parameters of Appelo 2015) and the project's SiO<sub>2</sub>(am) solubility treatment; closed system, ideal rejection, concentration factors 1–10. Recovery = 1 − 1/CF at SiO<sub>2</sub>(am) saturation (log-linear interpolation in CF, as in P3).</li>
<li>Membrane surface: concentration polarisation β ∈ [1.14, 1.20]. Monte Carlo (200 draws per site) over the temperature prior, the solubility-model spread, repeat samples and β gives the median, p10/p90 and the probabilities of supersaturation at 50–90 % recovery. These Monte Carlo layers therefore do not respond to the β slider; their map titles say "β 1.14–1.20 (Monte Carlo)".</li>
<li>Pitzer validity: I ≤ 1 mol/kg validated; 1–4 weak support; above 4 outside (flag "domain" in the inspector).</li>
<li>Controls: exact Shapley attribution over SiO<sub>2</sub>, pH, Ca, Mg and NaCl (25 °C; 32 counterfactual paths per sample), plus the temperature contribution from the P3 grid.</li>
<li>Metal-sensitive sites: stoichiometric upper bound of Al/Fe silica co-removal ≥ 0.01 recovery, or Al > 0.05 mg/L with a recovery-class change under a hypothetical −0.2 log K apparent-solubility scenario (W2). A pretreatment/fouling flag, not a recovery modifier.</li>
</ul>
<h3>Scenario explorer (validated domain)</h3>
<ul>
<li><b>Central estimate</b>: each site's element-wise median SI path over its samples, including the P3 central solubility shift, on T = 10–45 °C (5 °C grid, linear interpolation as in P3), at β 1.17 in the baseline. It differs from the Monte Carlo median by median |Δ| ${f(cm.median_abs)}, 95th percentile |Δ| ${f(cm.p95_abs)} (mean ${f(cm.mean)}).</li>
<li><b>Where the central estimate and the Monte Carlo median differ.</b> The difference has a tail: ${n(cm.n_gt_0p1)} sites differ by more than 0.1 and ${n(cm.n_gt_0p2)} by more than 0.2 (largest ${f(cm.max_abs)}). ${cm.share_multi_sample_among_gt_0p1 == null ? "" : `Of the sites differing by more than 0.1, ${Math.round(100 * cm.share_multi_sample_among_gt_0p1)} % have several samples and their Monte Carlo p10–p90 band is wide (median width ${f(cm.median_p90_minus_p10_among_gt_0p1)}): the median of a path over samples is not the median of the recoveries. `}The central value lies inside the Monte Carlo p10–p90 band at ${cm.share_central_within_p10_p90 == null ? "n/a" : (100 * cm.share_central_within_p10_p90).toFixed(cm.share_central_within_p10_p90 === 1 ? 0 : 2)} % of the ${n(cm.n_checked)} sites. The scenario layers, "Recovery change vs baseline" and the "baseline" curve in the charts use the central estimate; the recovery, uncertainty and probability layers use the Monte Carlo results. Compare like with like.</li>
<li><b>Silica removal</b> (0–75 %): SI shifted by log<sub>10</sub>(1 − f); checked against exact PHREEQC paths on 300 random samples: p95 |Δrecovery| ${f(v.removal_p95)}, max ${f(v.removal_max)}. Removal fractions are hypothetical pretreatment scenarios, not technology claims.</li>
<li><b>Concentration polarisation</b> 1.00–1.20 and <b>target recovery</b> 30–90 %; the sliders cannot leave these ranges. The SI at the target recovery needs the membrane concentration factor β/(1 − r) to stay below 10, the largest computed CF; values are not extrapolated. At β 1.17 this allows targets up to 88 %. Beyond that the SI-at-target layer is not drawn, and the legend, the scenario panel and the site inspector say why.</li>
<li>Monte Carlo layers are shown only for their pre-computed scenarios: probabilities for F3 or F1 without removal at 50/60/70/75/80/90 % recovery; the median removal gain for F3 at 25/50/75 % removal. For other settings the legend says why and names the central layer to use. They always sample β 1.14–1.20, whatever the β slider shows.</li>
<li>Static layers (Monte Carlo recovery median, p10, p90, uncertainty, F1 recovery, temperature sensitivity, measured data) do not change with the scenario controls. Their map titles state their fixed basis instead of the scenario.</li>
</ul>
<h3>Limitations</h3>
<ul>
<li>No kinetics, nucleation, antiscalant, colloid or operational effects.</li>
<li>Equal Ca and Mg silica interaction parameters in the Pitzer model (a model property).</li>
<li>CO<sub>2</sub> treatment: the closed path is a lower bound in alkaline, high-carbonate waters (QLD Surat/Bowen). The vendor convention (constant feed pCO<sub>2</sub>) can raise silica-limited recovery there by up to about +0.13.</li>
<li>Al/Fe and Eh data are sparse; acidic hypersaline samples whose counterfactual paths failed (0.03 %) are absent from the attribution.</li>
</ul>
<h3>References</h3>
<ul>
<li>Parkhurst, D.L., Appelo, C.A.J. (2013). Description of input and examples for PHREEQC version 3. USGS Techniques and Methods 6-A43.</li>
<li>Appelo, C.A.J. (2015). Principles, caveats and improvements in databases for calculating hydrogeochemical reactions in saline waters from 0 to 200 °C and 1 to 1000 atm. Applied Geochemistry 55, 62–71.</li>
<li>Benz, S.A. et al. (2024). Nature Geoscience 17, 545–551. doi:10.1038/s41561-024-01453-x (modelled subsurface temperature; data doi:10.5683/SP3/GE4VEQ, CC0).</li>
<li>Jeffrey, S.J., Carter, J.O., Moodie, K.B., Beswick, A.R. (2001). Using spatial interpolation to construct a comprehensive archive of Australian climate data. Environmental Modelling &amp; Software 16, 309–330. doi:10.1016/S1364-8152(01)00008-1 (SILO).</li>
<li>Reid, N. et al. (2023). Continental Scale Hydrogeochemical Data Collection. v4. CSIRO. Data Collection. doi:10.25919/fxy3-pj89.</li>
</ul>
<h3>Data sources and licences</h3>
<ul>
<li>Geoscience Australia HYDROCHEM (CC BY 4.0, © Commonwealth of Australia (Geoscience Australia) 2022).</li>
<li>SA DEW WaterConnect (CC BY 4.0, © Crown in right of the State of South Australia).</li>
<li>NT DEPWS bore locations, water quality and groundwater levels (CC BY 4.0, NTLIS metadata record 2DBCB7711FC106B6E040CD9B0F274EFE; Supplied by the Department of Environment and Natural Resources. Copyright Northern Territory Government.).</li>
<li>QLD DNRM hydrochemistry with QA/QC (Bioregional Assessment derived dataset, CC BY 4.0, © Commonwealth of Australia (Bioregional Assessment Programme); © State of Queensland (DNRM)).</li>
<li>QLD OGIA Surat CMA water chemistry (CC BY 4.0, © State of Queensland (OGIA)).</li>
<li>NSW Office of Water groundwater quality extract (CC BY 3.0 AU, © State of New South Wales).</li>
<li>CSIRO Continental Scale Hydrogeochemical Data Collection, v4 (collection csiro:58850 v4; data file "February 2024 release", GDA2020; CC BY 4.0, © CSIRO 2023; Reid et al. 2023, doi:10.25919/fxy3-pj89).</li>
<li>Boundaries: ABS ASGS Edition 3 (2021) State and Territory, generalised (CC BY 4.0, © Commonwealth of Australia (Australian Bureau of Statistics)).</li>
<li>Temperature: Benz et al. 2024 modelled subsurface temperature (CC0; groundwater-T prior); SILO climate data, Queensland Government (CC BY 4.0; Jeffrey et al. 2001; air temperature for the F3 design minimum and the fallback). No basemap tiles are used.</li>
<li><b>Changes were made</b> to all third-party data: hydrochemistry records were harmonised, quality-filtered (charge balance, alkalinity, duplicates) and reduced to site medians, and derived quantities were computed; boundaries were simplified; SILO was reduced to climatologies; both temperature products were sampled at the sites. No custodian endorses this work. Details: <code>THIRD_PARTY_AND_DATA_ATTRIBUTION.md</code>.</li>
<li>Model outputs computed by the project (recovery, probabilities, attributions, flags): CC BY 4.0, with attribution to this software (version-specific Zenodo software record).</li>
</ul>
<h3>Software licence and affiliation</h3>
<ul>
<li><b>Original software code: MIT License</b> (<code>LICENSE</code>). Free for academic, personal, commercial, industry and government use; modification, redistribution and further development are permitted without asking permission. The copyright and licence notice must be kept in redistributed copies.</li>
<li>The software licence covers only the original code. It does not relicense the third-party data above, which keep their original licences (<code>THIRD_PARTY_AND_DATA_ATTRIBUTION.md</code>). The application bundles no third-party libraries, fonts or map tiles.</li>
<li>${esc(C.software ? C.software.affiliation_statement : "")} (<code>NOTICE.md</code>)</li>
</ul>
<h3>Authors, AI assistance and acknowledgements</h3>
<ul>
<li><b>Creators:</b> Morteza Jamshidi (ORCID 0000-0001-5025-7670; software developer, corresponding author) and Brian F. Yates (ORCID 0000-0001-9663-3301; scholarly supervision and review).</li>
<li><b>AI assistance:</b> developed with the assistance of Anthropic Claude Code (Claude Opus 5.5, <code>claude-opus-5-5</code>, for all recorded code and documentation work). The authors reviewed the code and are responsible for it and for the scientific interpretation. Details: README, <i>AI-assistance declaration</i>.</li>
<li><b>Acknowledgements:</b> this work used the Kunanyi high-performance computing system of the Tasmanian Partnership for Advanced Computing (TPAC), provided by Digital Research Services, IT Services at the University of Tasmania; the authors thank the Digital Research team for computational support. This research used the Australian Research Data Commons (ARDC) Nectar Research Cloud. The ARDC is enabled by the Australian Government's National Collaborative Research Infrastructure Strategy (NCRIS). No grant funding, ownership or endorsement is implied.</li>
</ul>`;
  };
})(typeof window !== "undefined" ? window : this);
