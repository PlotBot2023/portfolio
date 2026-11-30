"""Copy the Maine Land Atlas into the site as guides/maine-atlas/, ready for harden_docs.py.

    python tools/maine_atlas.py --src <the atlas's gui folder>  [--fonts]

The atlas is a static page (index.html) that reads its own files: sample.json, basemap/*, reports/site_zones.json.
On this site it always runs on that built-in sample data. This copy:
  - leaves out the 9 Christmas Tree Lane site report and its entries in the page, so no private address is published;
  - removes the desktop-app manifest and hides the desktop-only controls (Install as app, Connect live data,
    "Desktop app unlocks"), and says "the live version" where the page said "the desktop app";
  - swaps the Google Fonts links for local copies of Barlow Condensed and Public Sans (fonts/, SIL Open Font
    License), so no visitor request leaves the site and the map lettering keeps its look; --fonts downloads them;
  - writes the charset as <meta charset="utf-8">, where harden_docs.py inserts the page's Content-Security-Policy;
  - adds one link back to the portfolio's Projects page.
The source folder's location is never written into the output. Rerun after the atlas changes.
"""
import argparse, json, pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "guides" / "maine-atlas"
PRIVATE_SITE = "christmas-tree-lane"
FONT_LINK = re.compile(r'\s*<link\b[^>]*\bhref="https?://fonts\.(googleapis|gstatic)\.com[^"]*"[^>]*>', re.I)
MANIFEST = re.compile(r'\s*<script type="application/json" id="claude-artifacts-manifest">.*?</script>', re.S)
CHARSET = re.compile(r'<meta\s+charset=["\']?utf-?8["\']?\s*/?>', re.I)
BACK = ('<a class="backlink" href="../../projects.html" style="position:fixed;left:12px;top:122px;z-index:9999;display:inline-flex;'
        'align-items:center;min-height:36px;padding:0 14px;border-radius:999px;border:1.5px solid #dedcd4;background:#163d25;'
        'color:#f3efe6;font:700 14px system-ui,sans-serif;text-decoration:none;box-shadow:0 3px 10px #0005">&larr; Portfolio</a>')
HIDE = ('<style>/* public copy: desktop-only controls hidden */ #install,#connect,.unlock,.unlockbar,#panel#panel .unlockmini{display:none!important}'
        ' body:has(#xfpanel:not([hidden])) .backlink,body:has(#morepop:not([hidden])) .backlink{display:none!important}'
        '</style><link rel="stylesheet" href="fonts/fonts.css">')
FAMILIES = "family=Barlow+Condensed:ital,wght@0,500;0,600;0,700;0,800;1,500;1,600&family=Public+Sans:wght@400;500;600;700"


def fetch_fonts():
    """Download the two families' latin woff2 files once and write fonts/fonts.css pointing at them."""
    import requests
    ua = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"}
    css = requests.get("https://fonts.googleapis.com/css2?" + FAMILIES + "&display=swap", headers=ua, timeout=30).text
    out, kept = [], 0
    for block in re.findall(r"/\* ([\w-]+) \*/\s*(@font-face\s*\{.*?\})", css, re.S):
        subset, face = block
        if subset != "latin":
            continue
        url = re.search(r"url\((https://[^)]+\.woff2)\)", face).group(1)
        fam = re.search(r"font-family:\s*'([^']+)'", face).group(1).replace(" ", "")
        style = re.search(r"font-style:\s*(\w+)", face).group(1)
        weight = re.search(r"font-weight:\s*(\d+)", face).group(1)
        name = f"{fam}-{weight}{'i' if style == 'italic' else ''}.woff2"
        (OUT / "fonts").mkdir(parents=True, exist_ok=True)
        (OUT / "fonts" / name).write_bytes(requests.get(url, headers=ua, timeout=30).content)
        out.append(face.replace(url, name))
        kept += 1
    (OUT / "fonts" / "fonts.css").write_text("/* Barlow Condensed and Public Sans, SIL Open Font License 1.1 */\n" + "\n".join(out) + "\n",
                                            encoding="utf-8")
    print(f"fonts: {kept} latin faces")


def scrub(o):
    """Drop every dict key and list item that names the private site, at any depth."""
    if isinstance(o, dict):
        return {k: scrub(v) for k, v in o.items() if PRIVATE_SITE not in str(k)}
    if isinstance(o, list):
        return [scrub(v) for v in o if not (isinstance(v, str) and PRIVATE_SITE in v)]
    return o


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, type=pathlib.Path)
    ap.add_argument("--fonts", action="store_true", help="download the font files (once)")
    a = ap.parse_args()
    src = a.src
    OUT.mkdir(parents=True, exist_ok=True)
    if a.fonts or not (OUT / "fonts" / "fonts.css").exists():
        fetch_fonts()

    t = (src / "index.html").read_text(encoding="utf-8")
    t, n_fonts = FONT_LINK.subn("", t)
    t, n_man = MANIFEST.subn("", t)
    t = t.replace('slug === "christmas-tree-lane" ? "9 Christmas Tree Ln" : ', "")
    t = t.replace('.concat([["9 Christmas Tree Ln", async () => { await goTownByName("Raymond"); S.wetAoi = "9 Christmas Tree Ln"; render(); }]])', "")
    t = t.replace("needs the desktop app", "is in the live version").replace("Needs the desktop app", "In the live version")
    t = t.replace("Live data needs the desktop app", "Sample data; live data is in the live version")
    t = t.replace("come with the desktop app", "come with the live version")
    if re.search(r"christmas tree l|9 christmas|" + PRIVATE_SITE, t, re.I):  # the industry's "Christmas trees" stay
        raise SystemExit("the page still names Christmas Tree Lane; update the replacements above")
    t, n_charset = CHARSET.subn('<meta charset="utf-8">', t, count=1)
    if n_charset != 1:
        raise SystemExit("no charset tag found: harden_docs.py could not add the page's Content-Security-Policy")
    t = t.replace("</head>", HIDE + "</head>", 1)
    t, n_body = re.subn(r"(<body\b[^>]*>)", r"\1" + BACK, t, count=1, flags=re.I)
    if n_body != 1:
        raise SystemExit("no <body> tag found")
    (OUT / "index.html").write_text(t, encoding="utf-8")

    sample = json.loads((src / "sample.json").read_text(encoding="utf-8"))
    sample.get("reports", {}).pop(PRIVATE_SITE, None)
    sample = scrub(sample)  # the build log in "meta" also lists the private site's sections
    s = json.dumps(sample, separators=(",", ":"))
    if re.search(r"christmas tree l|9 christmas|" + PRIVATE_SITE, s, re.I):
        raise SystemExit("sample.json still holds the private site")
    (OUT / "sample.json").write_text(s, encoding="utf-8")

    (OUT / "reports").mkdir(exist_ok=True)
    zones = json.loads((src / "reports" / "site_zones.json").read_text(encoding="utf-8"))
    zones.get("sites", {}).pop(PRIVATE_SITE, None)
    (OUT / "reports" / "site_zones.json").write_text(json.dumps(zones, separators=(",", ":")), encoding="utf-8")

    if (OUT / "basemap").exists():
        shutil.rmtree(OUT / "basemap")
    shutil.copytree(src / "basemap", OUT / "basemap")
    if (src / "favicon.ico").exists():
        shutil.copy2(src / "favicon.ico", OUT / "favicon.ico")
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"wrote {OUT.relative_to(ROOT).as_posix()}: {n_fonts} font links swapped, manifest removed: {bool(n_man)}, "
          f"{size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
