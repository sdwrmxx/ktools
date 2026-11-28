#!/usr/bin/env python3
"""
Idempotent integration of the MD3 banner into the classic pages of k/.

For every classic page (a directory index.html, plus the root 404.html) this
script ensures exactly one line before </body>:

    <script src="<relto>/md3/banner.js" defer data-k-banner></script>

and exactly one <html lang="…" data-k-md3-banner> attribute set. Nothing else
is changed: page text, styles and scripts stay byte-identical.

Usage (from anywhere):
    python md3/tools/inject_banner.py            # apply
    python md3/tools/inject_banner.py --check    # verify only, exit 1 if drift
    python md3/tools/inject_banner.py --remove   # undo (uses backups if present)

Backups of every modified file are written to md3/tools/backup/ on first change,
keyed by a path hash, so a later --remove restores the exact original bytes.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # .../k
MD3 = ROOT / "md3"
BACKUP = MD3 / "tools" / "backup"

# Directories that are not classic site pages.
SKIP_DIRS = {".git", ".github", "md3", "node_modules", ".venv", "__pycache__"}

# Sub-pages that exist but are not shipped: the root redirect stub (it only
# meta-refreshes to home/) and experiments kept for reference.
SKIP_PAGES = {"index.html", "test/index.html", "pgen2/index.html", "home-experimental/index.html"}

SCRIPT_MARK = "data-k-banner"
BANNER_RE = re.compile(
    r"[ \t]*<script\b[^>]*\bdata-k-banner\b[^>]*>\s*</script>[ \t]*\r?\n?", re.I
)
HTML_ATTR_MARK = "data-k-md3-banner"
HTML_TAG_RE = re.compile(r"<html\b([^>]*)>", re.I)
HTML_ATTR_RE = re.compile(rf"\s{re.escape(HTML_ATTR_MARK)}(?:=\"[^\"]*\")?", re.I)


def classic_pages() -> list[Path]:
    pages: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        here = Path(dirpath)
        rel_parts = here.relative_to(ROOT).parts
        if rel_parts and rel_parts[0] in SKIP_DIRS:
            dirnames[:] = []
            continue
        if any(part in SKIP_DIRS for part in rel_parts):
            dirnames[:] = []
            continue
        dirnames[:] = sorted(d for d in dirnames if not d.startswith(".") and d not in SKIP_DIRS)
        if "index.html" in filenames:
            page = here / "index.html"
            if page.relative_to(ROOT).as_posix() not in SKIP_PAGES:
                pages.append(page)
        # Page directories are depth-1 siblings (about/, pgen/, …); descend one
        # level to find them, but not into asset folders below a page.
        if len(rel_parts) >= 1:
            dirnames[:] = []
    root404 = ROOT / "404.html"
    if root404.exists():
        pages.append(root404)
    return pages


def rel_prefix(page: Path) -> str:
    """Relative URL prefix from the page's directory back to the k root."""
    rel = os.path.relpath(ROOT, page.parent).replace(os.sep, "/")
    return "" if rel == "." else rel + "/"


def script_line(page: Path, indent: str) -> str:
    return f'{indent}<script src="{rel_prefix(page)}md3/banner.js" defer {SCRIPT_MARK}></script>'


def desired(page: Path, text: str) -> tuple[str, list[str]]:
    """Return (patched_text, problems). Only ever adds, never rewrites."""
    problems: list[str] = []

    # 1) <html> gets a marker attribute, once.
    m = HTML_TAG_RE.search(text)
    if not m:
        problems.append("no <html> tag")
        return text, problems
    tag_attrs = m.group(1)
    if not re.search(rf"\s{re.escape(HTML_ATTR_MARK)}\b", tag_attrs, re.I):
        new_tag = f"<html{tag_attrs.rstrip()} {HTML_ATTR_MARK}>"
        text = text[: m.start()] + new_tag + text[m.end():]

    # 2) exactly one defer script immediately before </body>, matching the
    #    file's own line ending so the diff stays one added line.
    close = re.search(r"([ \t]*)</body\s*>", text, re.I)
    if not close:
        problems.append("no </body>")
        return text, problems
    if BANNER_RE.search(text) is None:
        indent = close.group(1)
        eol = "\r\n" if text.count("\r\n") > text.count("\n") - text.count("\r\n") else "\n"
        line = eol + script_line(page, indent)
        text = text[: close.start()] + line + eol + text[close.start():]
    return text, problems


def normalize(page: Path, text: str) -> tuple[str, bool]:
    """Return (new_text, changed)."""
    new_text, _ = desired(page, text)
    return new_text, new_text != text


def backup_path(page: Path) -> Path:
    digest = hashlib.sha1(str(page.relative_to(ROOT)).encode("utf-8")).hexdigest()[:12]
    return BACKUP / f"{page.relative_to(ROOT).as_posix().replace('/', '__')}.{digest}.bak"


def ensure_backup(page: Path, raw: bytes) -> None:
    BACKUP.mkdir(parents=True, exist_ok=True)
    dst = backup_path(page)
    if dst.exists():
        return
    dst.write_bytes(raw)


def process(check: bool, remove: bool) -> int:
    drift = 0
    changed = 0
    for page in classic_pages():
        raw = page.read_bytes()
        original = raw.decode("utf-8")
        if remove:
            bak = backup_path(page)
            if bak.exists():
                content = bak.read_bytes().decode("utf-8")
            else:
                content = HTML_ATTR_RE.sub("", original)
                content = BANNER_RE.sub("", content)
            if content != original:
                if check:
                    print(f"would restore {page.relative_to(ROOT)}")
                    drift += 1
                else:
                    ensure_backup(page, raw)
                    page.write_bytes(content.encode("utf-8"))
                    print(f"restored {page.relative_to(ROOT)}")
            continue

        new_text, bad = desired(page, original)
        for b in bad:
            print(f"skip {page.relative_to(ROOT)}: {b}")
            drift += 1
        if new_text == original:
            continue
        if check:
            print(f"drift  {page.relative_to(ROOT)}")
            drift += 1
        else:
            ensure_backup(page, raw)
            page.write_bytes(new_text.encode("utf-8"))
            print(f"patched {page.relative_to(ROOT)}")
            changed += 1

    if check:
        print("OK: every classic page is patched." if drift == 0 else f"drift on {drift} page(s)")
        return 0 if drift == 0 else 1
    print(f"done: {changed} file(s) changed at {time.strftime('%H:%M:%S')}" if not remove else "remove complete")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--check", action="store_true", help="verify only")
    g.add_argument("--remove", action="store_true", help="undo the banner injection")
    args = ap.parse_args()
    return process(check=args.check, remove=args.remove)


if __name__ == "__main__":
    sys.exit(main())
