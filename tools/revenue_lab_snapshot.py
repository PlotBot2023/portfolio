"""Copy the Revenue lab's published pages into the site as guides/revenue-lab/, ready for harden_docs.py.

    python tools/revenue_lab_snapshot.py --src <a clone of PlotBot2023/revenue-lab> [--ref origin/data/attendance]

The lab (a private repository) publishes only its docs/ folder: the built pages, never its code or data. This copies
docs/ exactly as the given commit holds it (git archive, never the folder on disk), and:
  - adds one link back to the portfolio's Projects page on each page;
  - checks each page has <meta charset="utf-8">, which is where harden_docs.py inserts the page's Content-Security-Policy;
  - refuses a page that loads anything from another site, or that names a folder on the owner's PC.
The source folder's location is never written into the output. Rerun after the lab refreshes its pages.
"""
import argparse
import io
import pathlib
import re
import shutil
import subprocess
import tarfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "guides" / "revenue-lab"
CHARSET = re.compile(r'<meta\s+charset=["\']?utf-?8["\']?\s*/?>', re.I)
OUTSIDE = re.compile(r'(?:src|href)\s*=\s*["\'](?:https?:)?//', re.I)
LOCAL_PATH = re.compile(r'[A-Za-z]:\\\\?(?:Users|dev)\b', re.I)
BACK = ('<a href="../../projects.html" style="display:inline-flex;align-items:center;min-height:44px;margin:12px 16px 0;'
        'padding:0 18px;border-radius:999px;border:1.5px solid #8fd3ff;background:#0f1630;color:#eef1fb;'
        'font:700 16px system-ui,sans-serif;text-decoration:none">Back to the portfolio</a>')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, type=pathlib.Path, help="a clone of the revenue-lab repository")
    ap.add_argument("--ref", default="origin/data/attendance", help="the commit whose pages to copy")
    a = ap.parse_args()
    sha = subprocess.run(["git", "-C", str(a.src), "rev-parse", "--short", a.ref], check=True, capture_output=True,
                         text=True).stdout.strip()
    tar_bytes = subprocess.run(["git", "-C", str(a.src), "archive", "--format=tar", a.ref, "docs"], check=True,
                               capture_output=True).stdout
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    n = 0
    with tarfile.open(fileobj=io.BytesIO(tar_bytes)) as tar:
        for m in tar.getmembers():
            if not m.isfile():
                continue
            rel = pathlib.PurePosixPath(m.name).relative_to("docs")
            if rel.name == ".nojekyll":
                continue
            data = tar.extractfile(m).read()
            if rel.suffix in (".html", ".js", ".css"):
                t = data.decode("utf-8")
                if OUTSIDE.search(t):
                    raise SystemExit(f"{rel} loads something from another site")
                if LOCAL_PATH.search(t):
                    raise SystemExit(f"{rel} names a folder on the owner's PC")
                if rel.suffix == ".html":
                    if not CHARSET.search(t):
                        raise SystemExit(f"{rel}: no charset tag, so harden_docs.py could not add its policy")
                    t, k = re.subn(r"(<body\b[^>]*>)", r"\1" + BACK, t, count=1, flags=re.I)
                    if k != 1:
                        raise SystemExit(f"{rel}: no <body> tag found")
                data = t.encode("utf-8")
            dest = OUT / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
            n += 1
    print(f"wrote {OUT.relative_to(ROOT).as_posix()}/: {n} files from the lab at {sha}")


if __name__ == "__main__":
    main()
