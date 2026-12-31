#!/usr/bin/env python3
"""Reproducible build of the Australian Silica Atlas Explorer (standard library only).
Usage: build.py [--package]   (cwd irrelevant; paths relative to this file)
  default  : assemble dist/<name>_v<version>/ (portable folder) + <name>_v<version>_single.html (self-contained)
  --package: also add release extras (screenshots, test reports) and write the ZIP + release_manifest.json
Inputs : src/ (application), build/data/ (prepare_data.py outputs incl. prep_report.json with upstream input md5s and atlas_check.json),
         citation.json (-> CITATION.cff, js/citation.js), docs/, README, CHANGELOG, LICENSE, NOTICE, attribution, tests/, build/*.py (shipped so
         that the package documents its own build; rebuilding the data bundle needs the project store inputs on Kunanyi),
         release_extras/ (screenshots, test reports; optional), VERSION."""
import base64, datetime, hashlib, json, os, re, shutil, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import citation as CIT

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
NAME = "Australian_Silica_Atlas_Explorer"
VERSION = open(os.path.join(ROOT, "VERSION")).read().strip()
DATA = os.path.join(HERE, "data"); SRC = os.path.join(ROOT, "src"); DIST = os.path.join(ROOT, "dist"); OUT = os.path.join(DIST, f"{NAME}_v{VERSION}")
ATLAS_CHECK = os.path.join(DATA, "atlas_check.json") if os.path.exists(os.path.join(DATA, "atlas_check.json")) else None


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def js_wrap(var, obj_text):
    return f"window.{var} = " + obj_text.replace("</", "<\\/") + ";\n"


def citation_files():
    """CITATION.cff and js/citation.js from citation.json; the README citation block must match (no stale citation text)."""
    c = CIT.load(VERSION); cff = CIT.cff(c)
    open(os.path.join(ROOT, "CITATION.cff"), "w").write(cff)
    rd = open(os.path.join(ROOT, "README.md")).read(); blk = CIT.readme_block(c)
    if blk not in rd:
        raise SystemExit("README.md citation block is stale: regenerate it with build/citation.py --readme")
    return c, cff


def build():
    c, cff = citation_files()
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    shutil.copytree(SRC, OUT)
    open(os.path.join(OUT, "js", "citation.js"), "w").write(CIT.js(c))
    os.makedirs(os.path.join(OUT, "data"), exist_ok=True)
    for var, fn in (("ASA_SITES", "sites.json"), ("ASA_SIGRID", "sigrid.json"), ("ASA_BOUNDARIES", "boundaries.json")):
        txt = open(os.path.join(DATA, fn)).read()
        open(os.path.join(OUT, "data", fn.replace(".json", ".js")), "w").write(js_wrap(var, txt))
    prep = json.load(open(os.path.join(DATA, "prep_report.json")))
    chk = json.load(open(ATLAS_CHECK)) if ATLAS_CHECK else {}
    rem = [v for v in chk.values() if isinstance(v, dict)]
    info = dict(version=VERSION, built_utc=datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC"),
                prep={k: prep[k] for k in ("n_sites", "n_sigrid_sites", "central_vs_MCmedian", "sources", "states", "T_gw_source_counts", "atlas_stage") if k in prep},
                validation=dict(removal_p95=max([v["p95_abs"] for v in rem], default=None), removal_max=max([v["max_abs"] for v in rem], default=None),
                                removal_check_n=sum(v["n"] for v in rem) if rem else None),
                inputs={fn: sha256(os.path.join(DATA, fn)) for fn in ("sites.json", "sigrid.json", "boundaries.json")},
                upstream_inputs_md5=prep.get("inputs_md5"), atlas_check_md5=hashlib.md5(open(ATLAS_CHECK, "rb").read()).hexdigest() if ATLAS_CHECK else None,
                citation_placeholders=CIT.placeholders(c))
    open(os.path.join(OUT, "data", "build_info.js"), "w").write(js_wrap("ASA_BUILD", json.dumps(info)))
    for d in ("docs", "tests"):
        if os.path.isdir(os.path.join(ROOT, d)):
            shutil.copytree(os.path.join(ROOT, d), os.path.join(OUT, d))
    os.makedirs(os.path.join(OUT, "build"), exist_ok=True)                 # build scripts (MIT, see NOTICE.md); data inputs are not shipped
    for fn in sorted(os.listdir(HERE)):
        if fn.endswith(".py"):
            shutil.copy(os.path.join(HERE, fn), os.path.join(OUT, "build", fn))
    os.makedirs(os.path.join(OUT, "tests", "fixtures"), exist_ok=True)
    for fn in ("reference.json", "expected.json", "prep_report.json", "test_data_report.json", "atlas_check.json"):
        if os.path.exists(os.path.join(DATA, fn)):
            shutil.copy(os.path.join(DATA, fn), os.path.join(OUT, "tests", "fixtures", fn))
    for f in ("README.md", "CHANGELOG.md", "LICENSE", "NOTICE.md", "THIRD_PARTY_AND_DATA_ATTRIBUTION.md", "CITATION.cff", "citation.json", "VERSION"):
        if os.path.exists(os.path.join(ROOT, f)):
            shutil.copy(os.path.join(ROOT, f), OUT)
    # single self-contained HTML
    html = open(os.path.join(OUT, "index.html")).read()
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: "<style>\n" + open(os.path.join(OUT, m.group(1))).read() + "\n</style>", html)
    html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + open(os.path.join(OUT, m.group(1))).read().replace("</script", "<\\/script") + "\n</script>", html)
    single = os.path.join(DIST, f"{NAME}_v{VERSION}_single.html"); open(single, "w").write(html)
    return info, single


def package(single):
    ex = os.path.join(ROOT, "release_extras")
    if os.path.isdir(ex):
        shutil.copytree(ex, os.path.join(OUT, "release_extras"), dirs_exist_ok=True)
    shutil.copy(single, OUT)
    files = []
    for dp, _, fns in os.walk(OUT):
        for fn in sorted(fns):
            p = os.path.join(dp, fn); files.append(dict(path=os.path.relpath(p, OUT), bytes=os.path.getsize(p), sha256=sha256(p)))
    man = dict(application="Australian Silica Atlas Explorer", version=VERSION, license_code="MIT", license_data="source licences (THIRD_PARTY_AND_DATA_ATTRIBUTION.md); project model outputs CC BY 4.0",
               affiliation=CIT.load(VERSION)["software"]["affiliation_statement"], created_utc=datetime.datetime.utcnow().isoformat() + "Z",
               entry_point="index.html", single_file=os.path.basename(single), n_files=len(files), files=files)
    json.dump(man, open(os.path.join(OUT, "release_manifest.json"), "w"), indent=1)
    z = os.path.join(DIST, f"{NAME}_v{VERSION}.zip")
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for dp, _, fns in os.walk(OUT):
            for fn in fns:
                p = os.path.join(dp, fn); zf.write(p, os.path.join(f"{NAME}_v{VERSION}", os.path.relpath(p, OUT)))
    rel = dict(zip=os.path.basename(z), zip_bytes=os.path.getsize(z), zip_sha256=sha256(z), single_html=os.path.basename(single),
               single_bytes=os.path.getsize(single), single_sha256=sha256(single), manifest=man["created_utc"])
    json.dump(rel, open(os.path.join(DIST, f"RELEASE_v{VERSION}.json"), "w"), indent=1)
    return rel


if __name__ == "__main__":
    info, single = build(); print(json.dumps(info, indent=1))
    if "--package" in sys.argv:
        print(json.dumps(package(single), indent=1))
