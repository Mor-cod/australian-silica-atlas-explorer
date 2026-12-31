#!/usr/bin/env python3
"""Citation renderers (standard library only). Source: ../citation.json. Used by build.py and tests; run directly to print
the rendered texts and the README block:  citation.py [--readme]
Primary citation: the version-specific Zenodo software record (DOI placeholder until reserved; never invented).
The companion manuscript is optional contextual related work only (no journal or article DOI required)."""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BEGIN, END = "<!-- CITATION:BEGIN (generated from citation.json by build/citation.py; do not edit by hand) -->", "<!-- CITATION:END -->"


def load(version=None):
    c = json.load(open(os.path.join(ROOT, "citation.json")))
    c["software"]["version"] = version or open(os.path.join(ROOT, "VERSION")).read().strip()
    return c


def _initials(given):
    return " ".join(p[0] + "." for p in given.replace(".", ". ").split() if p and p[0].isalpha())


def _names(authors):
    """APA-style author list: 'Jamshidi, M., & Yates, B. F.' (placeholders are shown unchanged)."""
    n = [f"{a['family-names']}, {a['given-names'] if a['given-names'].startswith('[') else _initials(a['given-names'])}" for a in authors]
    return n[0] if len(n) == 1 else ", ".join(n[:-1]) + ", & " + n[-1]


def doi_text(s):
    """Software DOI as shown to users: the reserved Zenodo DOI, or the explicit placeholder (never an invented DOI)."""
    return f"https://doi.org/{s['doi']}" if s.get("doi") else "DOI: " + s.get("doi_placeholder", "[Zenodo DOI pending; reserved DOI to be inserted upon reservation]")


def article_text(c):
    a = c["article"]
    if not (a.get("title") and a.get("authors") and a.get("year")):
        return ("[Companion manuscript in preparation" + (f" for {a['journal']}" if a.get("journal") else "")
                + "; optional related work, not required for citing the software.]")
    parts = [f"{a['authors']} ({a['year']}). {a['title']}. {a.get('journal') or '[journal]'}"]
    if a.get("volume"):
        parts.append(f", {a['volume']}")
    if a.get("article_number"):
        parts.append(f", {a['article_number']}")
    elif a.get("pages"):
        parts.append(f", {a['pages']}")
    parts.append(".")
    if a.get("doi"):
        parts.append(f" https://doi.org/{a['doi']}")
    return "".join(parts)


def software_text(c):
    s = c["software"]; yr = s["date_released"][:4]
    return (f"{_names(s['authors'])} ({yr}). {s['title']} (version {s['version']}) [Computer software]. "
            f"{s.get('repository') or s['authors'][0]['affiliation']}. {doi_text(s)}")


def bibtex(c):
    s = c["software"]; a = c["article"]
    sw = ("@software{australian_silica_atlas_explorer,\n"
          f"  title   = {{{s['title']}}},\n  author  = {{{' and '.join(x['family-names'] + ', ' + x['given-names'] for x in s['authors'])}}},\n"
          f"  version = {{{s['version']}}},\n  year    = {{{s['date_released'][:4]}}},\n  license = {{{s['license']}}},\n"
          + (f"  publisher = {{{s['repository']}}},\n" if s.get("repository") else "")
          + (f"  doi     = {{{s['doi']}}},\n" if s.get("doi") else f"  % doi   = {s.get('doi_placeholder', '[Zenodo DOI pending]')}\n")
          + f"  note    = {{{s['affiliation_statement']}}}\n}}")
    if a.get("title") and a.get("authors") and a.get("year"):
        ar = ("@article{silica_atlas_companion_article,\n"
              f"  title   = {{{a['title']}}},\n  author  = {{{a['authors']}}},\n  journal = {{{a.get('journal') or ''}}},\n  year    = {{{a['year']}}}"
              + (f",\n  volume  = {{{a['volume']}}}" if a.get("volume") else "") + (f",\n  pages   = {{{a['article_number'] or a['pages']}}}" if (a.get("article_number") or a.get("pages")) else "")
              + (f",\n  doi     = {{{a['doi']}}}" if a.get("doi") else "") + "\n}")
    else:
        ar = "% Related work (optional): companion manuscript in preparation; not required for citing the software."
    return sw + "\n\n" + ar


def cff(c):
    """CITATION.cff 1.2.0 (YAML written by hand; all strings quoted)."""
    s = c["software"]; a = c["article"]; q = lambda x: json.dumps(x, ensure_ascii=False)
    L = ["# CITATION.cff generated from citation.json by build/citation.py. Do not edit by hand.",
         "cff-version: 1.2.0",
         "message: " + q("If you use this software or its scientific outputs in a publication, please cite this software version using its version-specific Zenodo software record ("
                         + (f"DOI {s['doi']}" if s.get("doi") else "Zenodo DOI pending; reserved DOI to be inserted upon reservation")
                         + "). The companion manuscript in preparation is optional related work and is not required."),
         "type: software", "title: " + q(s["title"]), "version: " + q(s["version"]), "date-released: " + q(s["date_released"]),
         "license: " + q(s["license"]), "abstract: " + q(s["abstract"]), "keywords:"] + [f"  - {q(k)}" for k in s["keywords"]] + ["authors:"]
    for au in s["authors"]:
        L += [f"  - family-names: {q(au['family-names'])}", f"    given-names: {q(au['given-names'])}"]
        if au.get("orcid"):
            L.append(f"    orcid: {q(au['orcid'])}")
        L.append(f"    affiliation: {q(au['affiliation'])}")
    if s.get("doi"):
        L.append("doi: " + q(s["doi"]))
    else:   # CFF requires a valid DOI pattern, so the placeholder is a comment, never a fake value
        L.append("# doi: " + s.get("doi_placeholder", "[Zenodo DOI pending; reserved DOI to be inserted upon reservation]"))
    if s.get("url"):
        L.append("url: " + q(s["url"]))
    # No preferred-citation: the software record itself is the primary citation.
    # The companion manuscript is listed only as optional contextual related work.
    L += ["references:", "  - type: article"] + (["    journal: " + q(a["journal"])] if a.get("journal") else [])
    L.append("    title: " + q(a["title"] or "[Companion manuscript in preparation]"))
    if a.get("status") and not a.get("doi"):
        L.append("    status: " + q(a["status"]))
    L.append("    authors:")
    if a.get("authors"):
        L.append("      - name: " + q(a["authors"]))
    else:
        for au in s["authors"]:
            L += [f"      - family-names: {q(au['family-names'])}", f"        given-names: {q(au['given-names'])}"]
    for k, ck in (("year", "year"), ("volume", "volume"), ("doi", "doi")):
        if a.get(k):
            L.append(f"    {ck}: {q(a[k])}")
    if a.get("article_number"):
        L.append("    start: " + q(a["article_number"]))
    L.append("    notes: " + q("Optional contextual related work; not required for citing this software."))
    return "\n".join(L) + "\n"


def js(c):
    out = dict(software=c["software"], article=c["article"], text=dict(article=article_text(c), software=software_text(c)), bibtex=bibtex(c))
    return "window.ASA_CITATION = " + json.dumps(out, ensure_ascii=False).replace("</", "<\\/") + ";\n"


def readme_block(c):
    s = c["software"]
    pending = [] if s.get("doi") else [
        "The Zenodo DOI has not been reserved yet. The reserved DOI will replace the placeholder above upon reservation; no DOI is shown until then.", ""]
    return "\n".join([BEGIN, "",
        "If you use this software or its scientific outputs (maps, exported data, figures) in a publication, please cite the version-specific Zenodo software record of the version you used. This citation is self-contained; no other citation is required. Citation is requested as good scholarly practice; it is not a condition of the licence.", "",
        "**Software (primary citation):**", "", "> " + software_text(c), ""] + pending + [
        "**Related work (optional context, not required):**", "", "> " + article_text(c), "",
        "Machine-readable metadata: `CITATION.cff`. BibTeX and a copy button: **How to cite** in the application.", "", END])


def placeholders(c):
    return ([f"software.authors[{i}]" for i, a in enumerate(c["software"]["authors"]) if a.get("_placeholder")]
            + ([] if c["software"].get("doi") else ["software.doi"]))


if __name__ == "__main__":
    c = load()
    print(readme_block(c) if "--readme" in sys.argv else cff(c) + "\n" + bibtex(c) + "\n\n" + software_text(c) + "\n" + article_text(c))
