#!/usr/bin/env python3
"""Licence, attribution and citation consistency of a built release (standard library only).
Usage: test_release_meta.py <release folder> [<single html>]   -> prints PASS/FAIL lines, writes test_release_meta_report.json in cwd.
Checks that LICENSE is the unmodified MIT text, NOTICE/README/attribution/user guide/About state the licence scope and the UTAS
affiliation without an ownership or endorsement claim, CITATION.cff and js/citation.js are generated from citation.json for this
version, and no publication details are present that citation.json does not contain."""
import json, os, re, sys

rel = sys.argv[1]; single = sys.argv[2] if len(sys.argv) > 2 else None; res = []
rd = lambda f: open(os.path.join(rel, f), encoding="utf-8").read() if os.path.exists(os.path.join(rel, f)) else ""


def check(name, ok, detail=""):
    res.append(dict(test=name, ok=bool(ok), detail=str(detail)[:300])); print("PASS" if ok else "FAIL", name, str(detail)[:120])


version = rd("VERSION").strip(); cj = json.loads(rd("citation.json") or "{}"); art = cj.get("article", {}); sw = cj.get("software", {})
lic = rd("LICENSE")
check("LICENSE is the standard MIT text with copyright and permission notice",
      lic.startswith("MIT License") and "Copyright (c) 2026" in lic and "Permission is hereby granted, free of charge" in lic
      and "The above copyright notice and this permission notice shall be included" in lic and 'THE SOFTWARE IS PROVIDED "AS IS"' in lic)
check("LICENSE claims no institutional copyright", "University of Tasmania" not in lic and "UTAS" not in lic)
shipped = {f: rd(f) for f in ("README.md", "NOTICE.md", "THIRD_PARTY_AND_DATA_ATTRIBUTION.md", "docs/USER_GUIDE.md", "js/about.js", "js/app.js")}
check("NT DEPWS: CC BY 4.0 with the custodian's attribution statement; no 'version not stated' left",
      all("version not stated" not in v for v in shipped.values())
      and "Supplied by the Department of Environment and Natural Resources. Copyright Northern Territory Government." in shipped["THIRD_PARTY_AND_DATA_ATTRIBUTION.md"])
check("README: authors and credits, AI-assistance declaration, acknowledgements, release status; no internal build paths",
      all(h in shipped["README.md"] for h in ("## Authors and credits", "## AI-assistance declaration", "## Acknowledgements", "## Release status"))
      and "/u/" not in shipped["README.md"] and "## Rebuild from source" not in shipped["README.md"])
nt = rd("NOTICE.md")
check("NOTICE: licence scope separates code from third-party data and model outputs",
      "original software code" in nt and "does **not** relicense third-party material" in nt and "CC BY 4.0" in nt)
check("NOTICE: independent project; University of Tasmania named as affiliation only; no ownership/endorsement or funding claim",
      "independent software project" in nt and "School of Natural Sciences, Chemistry, University of Tasmania, Hobart, Tasmania 7001, Australia" in nt
      and "does **not** claim that the University of Tasmania owns or endorses" in nt and "no University of Tasmania grant" in nt)
auth = sw.get("authors", [])
check("creators: no placeholders; each has a valid ORCID URL; both appear in CITATION.cff",
      auth and not any(a.get("_placeholder") or "[" in a.get("family-names", "") for a in auth)
      and all(re.fullmatch(r"https://orcid\.org/\d{4}-\d{4}-\d{4}-\d{3}[\dX]", a.get("orcid", "")) for a in auth)
      and all(f'orcid: "{a["orcid"]}"' in rd("CITATION.cff") for a in auth))
check("NOTICE: unrestricted use incl. commercial, no permission, citation requested not required",
      "commercial" in nt and "No permission is needed" in nt and "requested, not a licence condition" in nt)
cff = rd("CITATION.cff")
check("CITATION.cff: cff-version 1.2.0, this version, MIT, software is the primary citation (no preferred-citation), journal only as in citation.json",
      "cff-version: 1.2.0" in cff and f'version: "{version}"' in cff and 'license: "MIT"' in cff
      and "preferred-citation:" not in cff and "Zenodo software record" in cff
      and ((f'journal: "{art["journal"]}"' in cff) if art.get("journal") else ("journal:" not in cff)))
top, _, refs = cff.partition("references:")
check("CITATION.cff: software DOI only if reserved in citation.json (otherwise a commented placeholder, never a value)",
      (f'doi: "{sw["doi"]}"' in top) if sw.get("doi") else ("\ndoi:" not in top and "# doi: [Zenodo DOI pending" in top))
check("CITATION.cff: companion manuscript only as optional related work; no article DOI/year/volume unless present in citation.json",
      "optional" in refs.lower() and all((f"    {k}:" in refs) == bool(art.get(k)) for k in ("doi", "year", "volume")))
cj_js = rd("js/citation.js"); m = re.match(r"window\.ASA_CITATION = (.*);\s*$", cj_js, re.S)
C = json.loads(m.group(1).replace("<\\/", "</")) if m else {}
check("js/citation.js generated for this version", C.get("software", {}).get("version") == version)
check("article citation shows no invented details",
      (not art.get("title") and "in preparation" in C.get("text", {}).get("article", "") and "doi.org" not in C.get("text", {}).get("article", ""))
      or (art.get("title") and art["title"] in C.get("text", {}).get("article", "")))
check("article DOI in app equals citation.json", C.get("article", {}).get("doi") == art.get("doi"))
stx = C.get("text", {}).get("software", "")
check("software citation: Zenodo record; reserved DOI if present, else the explicit placeholder and no invented DOI",
      "Zenodo" in stx and ((f"https://doi.org/{sw['doi']}" in stx) if sw.get("doi") else ("Zenodo DOI pending" in stx and "doi.org" not in stx)))
check("software DOI in app equals citation.json", C.get("software", {}).get("doi") == sw.get("doi"))
readme = rd("README.md")
check("README: licence, data sources and attribution, How to cite block (generated), affiliation without endorsement",
      "## Licence" in readme and "## Data sources and attribution" in readme and "## How to cite" in readme and "CITATION:BEGIN" in readme and C.get("text", {}).get("software", "#") in readme
      and "does not imply ownership or endorsement" in readme)
check("attribution file: licence scope section", "## Licence scope" in rd("THIRD_PARTY_AND_DATA_ATTRIBUTION.md")
      and "does not relicense" in rd("THIRD_PARTY_AND_DATA_ATTRIBUTION.md"))
check("user guide: How to cite, licence and affiliation section", "## 9. How to cite, licence and affiliation" in rd("docs/USER_GUIDE.md"))
idx = rd("index.html")
check("application: How to cite button, dialog and citation script", 'id="btnCite"' in idx and 'id="cite"' in idx and "js/citation.js" in idx)
ab = rd("js/about.js")
check("About panel: How to cite and software licence/affiliation sections", "<h3>How to cite</h3>" in ab and "Software licence and affiliation" in ab)
if single:
    s = open(single, encoding="utf-8").read()
    check("single HTML embeds citation metadata and the How to cite UI", "window.ASA_CITATION" in s and 'id="btnCite"' in s)
scripts = [os.path.join(d, f) for d in ("build", "tests") if os.path.isdir(os.path.join(rel, d)) for f in os.listdir(os.path.join(rel, d)) if f.endswith((".py", ".cjs", ".sh"))]
check("shipped scripts and docs contain no personal HPC paths", not [f for f in scripts + ["README.md", "NOTICE.md", "docs/ARCHITECTURE_AND_VALIDATION.md", "docs/USER_GUIDE.md"]
      if re.search(r"/u/[a-z][a-z0-9_]*/|/home/[a-z][a-z0-9_]*/|/data/project[s]/", rd(f))])
man = json.loads(rd("release_manifest.json") or "null")
if man:
    names = {f["path"] for f in man["files"]}
    check("release manifest lists LICENSE, NOTICE.md, CITATION.cff, citation.json", {"LICENSE", "NOTICE.md", "CITATION.cff", "citation.json"} <= names)
ph = [i for i, a in enumerate(sw.get("authors", [])) if a.get("_placeholder")]
fails = [r["test"] for r in res if not r["ok"]]
json.dump(dict(passed=len(res) - len(fails), failed=fails, author_placeholders=len(ph), tests=res), open("test_release_meta_report.json", "w"), indent=1)
print(f"{len(res) - len(fails)}/{len(res)} passed; author placeholders: {len(ph)}"); sys.exit(1 if fails else 0)
