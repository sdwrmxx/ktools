#!/usr/bin/env python3
"""Static checks for the ktools site.

Run from anywhere:  python tools/check.py [--quiet]

Verifies, without a browser:
  * every generated page is up to date with gen.py (--check)
  * internal links and asset paths resolve on disk
  * the icon sprite references a symbol that exists
  * en.json and ru.json have identical key sets, no empty values
  * every JS module is valid ES (parsed as .mjs)
  * each inline <script> matches the CSP hash documented for it
  * no site-absolute URLs with a hard-coded domain inside ktools/
  * no `eval` / `new Function` anywhere in ktools/
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]        # .../ktools
SITE = ROOT                                      # the site is the repo root
QUIET = "--quiet" in sys.argv

problems: list[str] = []
notes: list[str] = []


def fail(msg: str) -> None:
    problems.append(msg)


def info(msg: str) -> None:
    if not QUIET:
        print(f"  {msg}")


def section(title: str) -> None:
    if not QUIET:
        print(f"\n{title}")


# ---------------------------------------------------------------- generators

def run_tool(*args: str) -> tuple[int, str]:
    out = subprocess.run(
        [sys.executable, str(Path(__file__).with_name(args[0])), *args[1:]],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    return out.returncode, (out.stdout or "") + (out.stderr or "")


def check_generators() -> None:
    section("generators")
    for tool, label in (("gen.py", "pages"),):
        code, out = run_tool(tool, "--check")
        if code == 0:
            info(f"{label}: up to date")
        else:
            fail(f"{tool} --check reported drift:\n{out.strip()}")


# --------------------------------------------------------------------- links

LINK_RE = re.compile(r'(?:href|src)="([^"]+)"')
SKIP_PREFIX = ("http://", "https://", "mailto:", "tel:", "data:", "#", "javascript:")


def html_pages() -> list[Path]:
    pages = [ROOT / "index.html", ROOT / "404.html"]
    for p in sorted(ROOT.iterdir()):
        page = p / "index.html"
        if p.is_dir() and p.name not in {"shared", "tools"} and page.exists():
            pages.append(page)
    return pages


def check_links() -> None:
    section("links")
    missing = 0
    checked = 0
    for page in html_pages():
        text = page.read_text(encoding="utf-8")
        # Only real navigation references; the hreflang alternates point at
        # this same page with a ?lang= param and are checked separately.
        for raw in LINK_RE.findall(text):
            if raw.startswith(SKIP_PREFIX):
                continue
            target = raw.split("#", 1)[0].split("?", 1)[0]
            if not target:
                continue
            if target.startswith("/"):
                # Root-absolute: resolve against the site root, then require
                # that it stays inside the site.
                resolved = (SITE / target.lstrip("/")).resolve()
                if not str(resolved).startswith(str(SITE.resolve())):
                    fail(f"{page.relative_to(SITE)}: {raw} escapes the site")
                    continue
            else:
                # Browsers resolve relative hrefs against the page URL, e.g.
                # /ktools/pgen/ + "about/" → /ktools/pgen/about/. Model that by
                # joining onto the *page directory* (the directory holding
                # index.html) when the page is exactly .../index.html.
                base_dir = page.parent
                joined = (base_dir / target)
                # Normalise "about/" → "about/index.html" through the browser
                # rule: a trailing slash means a directory.
                if target.endswith("/"):
                    resolved = (joined / "index.html").resolve()
                else:
                    resolved = joined.resolve()
            checked += 1
            if resolved.is_dir():
                resolved = resolved / "index.html"
            if not resolved.exists():
                missing += 1
                fail(f"{page.relative_to(SITE)}: dead link {raw}")
    info(f"{checked} internal references, {missing} dead")


def check_hreflang() -> None:
    section("hreflang alternates")
    bad = 0
    for page in html_pages():
        text = page.read_text(encoding="utf-8")
        has = set(re.findall(r'<link rel="alternate" hreflang="([^"]+)"', text))
        if has != {"en", "ru", "x-default"}:
            bad += 1
            fail(f"{page.relative_to(SITE)}: hreflang set is {sorted(has)}")
    info(f"{len(html_pages())} pages, {bad} with incomplete hreflang")


def sprite_ids() -> set[str]:
    svg = (ROOT / "shared" / "icons.svg").read_text(encoding="utf-8")
    return set(re.findall(r'<symbol id="([^"]+)"', svg))


def check_sprite() -> None:
    section("icons")
    ids = sprite_ids()
    used: set[str] = set()
    for page in html_pages():
        used |= set(re.findall(r"icons\.svg#(i-[a-z0-9-]+)", page.read_text(encoding="utf-8")))
    # JS may pass the name directly (`icon("i-copy")`) or via a variable
    # (`icon: "i-info"`, `{ system: "i-auto" }`), so collect every quoted
    # `i-…` token in the modules and filter by what the sprite defines. This
    # errs towards keeping an icon, never towards deleting a used one.
    quoted = re.compile(r'"(i-[a-z0-9-]+)"')
    for js in list((ROOT / "shared" / "js").glob("*.js")) + list(ROOT.glob("*/*.js")):
        used |= set(quoted.findall(js.read_text(encoding="utf-8")))
    unknown = sorted(used - ids)
    for name in unknown:
        fail(f"icon {name} is referenced but missing from shared/icons.svg")
    unused = sorted(ids - used)
    info(f"{len(ids)} symbols, {len(used & ids)} used, {len(unknown)} unknown, {len(unused)} unused")
    if unused:
        info(f"unused: {', '.join(unused)}")


# ---------------------------------------------------------------------- i18n

def check_i18n() -> None:
    section("i18n")
    d = ROOT / "shared" / "i18n"
    en = json.loads((d / "en.json").read_text(encoding="utf-8"))
    ru = json.loads((d / "ru.json").read_text(encoding="utf-8"))
    for k in sorted(set(en) - set(ru)):
        fail(f"i18n: {k} is in en.json but missing from ru.json")
    for k in sorted(set(ru) - set(en)):
        fail(f"i18n: {k} is in ru.json but missing from en.json")
    for code, table in (("en", en), ("ru", ru)):
        for k, v in table.items():
            if not isinstance(v, str) or not v.strip():
                fail(f"i18n: {code}.json has an empty value for {k}")
    # Every key referenced from markup or JS must exist.
    referenced: set[str] = set()
    for page in html_pages():
        referenced |= set(re.findall(r'data-i18n="([^"]+)"', page.read_text(encoding="utf-8")))
        referenced |= set(re.findall(r'data-i18n-attr="[^"]*?:([^",]+)', page.read_text(encoding="utf-8")))
    for js in list((ROOT / "shared" / "js").glob("*.js")) + list(ROOT.glob("*/*.js")):
        referenced |= set(re.findall(r'\bt\(\s*"([a-z0-9]+\.[a-z0-9.]+)"', js.read_text(encoding="utf-8")))
    unknown = sorted(k for k in referenced if k not in en)
    for k in unknown:
        fail(f"i18n: key {k} is referenced but not defined")
    info(f"{len(en)} keys in both languages, {len(referenced)} referenced, {len(unknown)} undefined")


# ------------------------------------------------------------------------ JS

def check_js() -> None:
    section("javascript")
    node = shutil.which("node")
    if not node:
        notes.append("node not found: JS syntax and CSP hash checks skipped")
        info("node not found, skipped")
        return
    files = sorted((ROOT / "shared" / "js").glob("*.js")) + sorted(ROOT.glob("*/*.js")) + [ROOT / "banner.js"]
    bad = 0
    with tempfile.TemporaryDirectory() as tmp:
        for f in files:
            tmpfile = Path(tmp) / (f.stem + ".mjs")
            tmpfile.write_text(f.read_text(encoding="utf-8"), encoding="utf-8")
            proc = subprocess.run([node, "--check", str(tmpfile)], capture_output=True, text=True)
            if proc.returncode != 0:
                bad += 1
                fail(f"{f.relative_to(SITE)}: syntax error\n{proc.stderr.strip()}")
        info(f"{len(files)} modules parsed, {bad} with errors")


def check_forbidden_js() -> None:
    section("forbidden constructs")
    hits = 0
    for js in list((ROOT / "shared" / "js").glob("*.js")) + list(ROOT.glob("*/*.js")) + [ROOT / "banner.js"]:
        text = js.read_text(encoding="utf-8")
        for pat, why in ((r"\beval\s*\(", "eval()"), (r"new\s+Function\s*\(", "new Function()")):
            if re.search(pat, text):
                hits += 1
                fail(f"{js.relative_to(SITE)}: uses {why}, blocked by CSP")
    info(f"{hits} CSP-violating constructs")


# ------------------------------------------------------------------- CSP hash

def check_csp() -> None:
    section("inline scripts / CSP")
    node = shutil.which("node")
    if not node:
        info("node not found, skipped")
        return
    inline_re = re.compile(r"<script>([^<]*)</script>", re.S)
    total = 0
    for page in html_pages():
        text = page.read_text(encoding="utf-8")
        for body in inline_re.findall(text):
            if not body.strip():
                continue
            total += 1
            digest = base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode()
            # The hash must be recorded next to the tool that owns the script,
            # so a change is visible in review rather than silent.
            owners = [ROOT / "tools" / "check.py", ROOT / "tools" / "gen.py", ROOT / "BUILD-NOTES.md"]
            if not any(digest in o.read_text(encoding="utf-8") for o in owners):
                fail(f"{page.relative_to(SITE)}: inline script sha256-{digest} is not documented")
    info(f"{total} inline scripts, each hash documented")


# ------------------------------------------------------------ path hygiene

URL_WITH_DOMAIN = re.compile(r'(?:href|src)="https?://(?!github\.com|www\.w3\.org)')


def check_hygiene() -> None:
    section("path hygiene")
    bad = 0
    for f in ROOT.rglob("*"):
        if f.is_dir() or f.suffix not in {".html", ".js", ".css"}:
            continue
        if "backup" in f.parts:
            continue
        text = f.read_text(encoding="utf-8", errors="replace")
        for m in URL_WITH_DOMAIN.finditer(text):
            bad += 1
            fail(f"{f.relative_to(SITE)}: absolute URL {m.group(0)!r} (use a relative path)")
    info(f"{bad} absolute site URLs")


def main() -> int:
    check_generators()
    check_links()
    check_hreflang()
    check_sprite()
    check_i18n()
    check_js()
    check_forbidden_js()
    check_csp()
    check_hygiene()

    print()
    for n in notes:
        print(f"note: {n}")
    if problems:
        print(f"{len(problems)} PROBLEM(S):")
        for p in problems:
            print(f"  - {p}")
        return 1
    print("ALL STATIC CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
