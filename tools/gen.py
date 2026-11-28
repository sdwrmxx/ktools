#!/usr/bin/env python3
"""
Generate or verify every page shell from shared/tools/page_template.html.

One source of truth for <head>, prepaint script, CSS order, the site header
offset and the shell <script>. Page-specific content lives in the HTML source
that carries the markers:

    <!-- @head -->          replaced by the generated <head>…</head>
    <!-- @noscript -->      static no-JS navigation (only when --noscript)
    <!-- @dialog-extras --> optional extra tabs/actions inside the settings dialog

Usage:
    python tools/gen.py            # write/generate missing pages, refresh
    python tools/gen.py --check    # exit 1 if any page is out of date

Only files produced by this tool are rewritten. Hand-written blocks inside
<body> are preserved byte-for-byte.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]  # .../ktools
ROOT_DRIVE = Path(ROOT.anchor)  # "/" on POSIX, "C:\" on Windows
TEMPLATE = ROOT / "shared" / "tools" / "page_template.html"

SITE_NAME = "ktools"
GITHUB = "https://github.com/sdwrmxx/ktools"

NAV = [
    ("home", "", "nav.home"),
    ("about", "about/", "nav.about"),
    ("projects", "projects/", "nav.projects"),
    ("contact", "contact/", "nav.contact"),
    ("pgen", "pgen/", "nav.pgen"),
    ("uuid", "uuid/", "nav.uuid"),
    ("base64", "base64/", "nav.base64"),
    ("binclock", "binclock/", "nav.clock"),
    ("hello", "hello/", "nav.hello"),
    ("settings", "settings/", "nav.settings"),
]

HEAD_RE = re.compile(r"<!-- @head -->.*?</head>", re.S)
# A head this tool already produced (no marker left behind).
GEN_HEAD_RE = re.compile(r"<head>\s*<meta charset=\"utf-8\">.*?</head>", re.S)
DIALOG_EXTRA_RE = re.compile(r"<!-- @dialog-extras -->.*?<!-- /@dialog-extras -->", re.S)
BODY_RE = re.compile(r"<body\b[^>]*>.*</body>", re.S)
NOSCRIPT_RE = re.compile(r'<!-- @noscript -->.*?<!-- /@noscript -->', re.S)


def prepaint_source() -> str:
    return (ROOT / "shared" / "js" / "prepaint.js").read_text(encoding="utf-8")


def prepaint_inline() -> str:
    """Single-line inline script; must match CSP_HASH in tools/check.py."""
    src = prepaint_source()
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    lines = [ln.strip() for ln in src.splitlines()]
    return "".join(ln for ln in lines if ln)


def prepaint_hash() -> str:
    digest = hashlib.sha256(prepaint_inline().encode("utf-8")).digest()
    import base64

    return "sha256-" + base64.b64encode(digest).decode("ascii")


def render_head(meta: dict) -> str:
    """Build the full <head> block for one page. All URLs are page-relative."""
    path = meta["path"]  # "" or "pgen/"
    rel = "../" * path.count("/")
    title_key = meta.get("title_key", "")
    desc_key = meta.get("desc_key", "")
    title_static = meta.get("title", "k")
    desc_static = meta.get("description", "")

    lines = [
        "<head>",
        '    <meta charset="utf-8">',
        '    <meta name="viewport" content="width=device-width, initial-scale=1">',
        f'    <title>{html.escape(title_static)}</title>',
        f'    <meta name="description" content="{html.escape(desc_static)}">',
        '    <meta name="color-scheme" content="light dark">',
        '    <meta name="theme-color" content="#fffbfe" media="(prefers-color-scheme: light)">',
        '    <meta name="theme-color" content="#141218" media="(prefers-color-scheme: dark)">',
        '    <meta name="theme-color" content="#fffbfe">',
        '    <meta name="referrer" content="strict-origin-when-cross-origin">',
        f'    <link rel="alternate" hreflang="x-default" href="{html.escape(rel + path)}">',
        f'    <link rel="alternate" hreflang="en" href="{html.escape(rel + path)}?lang=en">',
        f'    <link rel="alternate" hreflang="ru" href="{html.escape(rel + path)}?lang=ru">',
        f'    <link rel="icon" href="{rel}shared/favicon.svg" type="image/svg+xml">',
        f'    <link rel="icon" href="{rel}icon/favicon-32x32.png" sizes="32x32" type="image/png">',
        f'    <link rel="apple-touch-icon" href="{rel}icon/apple-touch-icon.png">',
        f'    <link rel="manifest" href="{rel}icon/site.webmanifest">',
        f'    <link rel="stylesheet" href="{rel}shared/css/tokens.css">',
        f'    <link rel="stylesheet" href="{rel}shared/css/base.css">',
        f'    <link rel="stylesheet" href="{rel}shared/css/components.css">',
        f'    <link rel="stylesheet" href="{rel}shared/css/pages.css">',
    ]
    if meta.get("extra_css"):
        lines.append(f'    <link rel="stylesheet" href="{rel}shared/css/{meta["extra_css"]}">')
    if meta.get("og"):
        lines += [
            '    <meta property="og:type" content="website">',
            f'    <meta property="og:title" content="{html.escape(title_static)}">',
            f'    <meta property="og:description" content="{html.escape(desc_static)}">',
            '    <meta property="og:site_name" content="k">',
            '    <meta name="twitter:card" content="summary">',
        ]
    # Theme prepaint: inline, tiny, works even if modules fail.
    lines.append(f'    <script>{prepaint_inline()}</script>')
    for script in meta.get("module_scripts", []):
        # Scripts under shared/ are relative to md3 root; page scripts sit
        # next to the page itself.
        src = rel + script if script.startswith("shared/") else script
        lines.append(f'    <script type="module" src="{src}"></script>')
    lines.append("</head>")
    del title_key, desc_key
    return "\n".join(lines)


GEN_NOSCRIPT_RE = re.compile(
    r'(?:<a class="md-skip-link"[^>]*>.*?</a>\s*)?'
    r'<div class="md-noscript-only" data-k-static="noscript">.*?</div>',
    re.S,
)


def render_noscript(rel: str, current_id: str) -> str:
    items = "\n".join(
        f'    <li><a href="{rel}{p}"{" aria-current=\"page\"" if pid == current_id else ""}>{label}</a></li>'
        for pid, p, label in STATIC_NAV
    )
    return (
        "<!-- @noscript -->\n"
        '    <a class="md-skip-link" href="#main" data-i18n="nav.skip">Skip to content</a>\n'
        '    <div class="md-noscript-only" data-k-static="noscript">\n'
        "      <ul>\n"
        f"{items}\n"
        "      </ul>\n"
        "    </div>\n"
        "    <!-- /@noscript -->"
    )


# Static (no-JS) navigation labels. Tools keep their product names untranslated.
STATIC_NAV = [
    ("home", "", "Home · Главная"),
    ("about", "about/", "About · О сайте"),
    ("projects", "projects/", "Projects · Проекты"),
    ("contact", "contact/", "Contact · Контакты"),
    ("pgen", "pgen/", "Password generator"),
    ("uuid", "uuid/", "UUID"),
    ("base64", "base64/", "Base64"),
    ("binclock", "binclock/", "Binary clock"),
    ("hello", "hello/", "Hello"),
    ("tokens", "tokens/", "Design tokens"),
    ("settings", "settings/", "Settings · Настройки"),
]


def load_meta_map() -> dict:
    raw = (ROOT / "shared" / "tools" / "pages.json").read_text(encoding="utf-8-sig")
    return json.loads(raw)


def body_attrs(meta: dict) -> dict:
    attrs = {"data-page": meta["id"]}
    if meta.get("root"):
        attrs["data-root"] = "true"
    return attrs


def apply_body_attrs(text: str, attrs: dict) -> str:
    m = re.search(r"<body\b([^>]*)>", text, re.I)
    if not m:
        raise SystemExit("page has no <body>")
    inner = m.group(1)
    for k in attrs:
        inner = re.sub(rf"\s{k}(?:=\"[^\"]*\")?", "", inner, flags=re.I)
    new_attrs = "".join(f' {k}="{html.escape(v)}"' for k, v in attrs.items())
    return text[: m.start()] + f"<body{inner}{new_attrs}>" + text[m.end():]


def ensure_dialog_extras(text: str, extras: str) -> str:
    """Extras are inserted before the dialog actions row, idempotently."""
    if not extras:
        return text
    block = f"<!-- @dialog-extras -->\n{extras}\n          <!-- /@dialog-extras -->"
    if DIALOG_EXTRA_RE.search(text):
        return DIALOG_EXTRA_RE.sub(lambda _m: block, text, count=1)
    marker = '    <div class="md-dialog__actions">'
    if marker in text:
        return text.replace(marker, block + "\n" + marker, 1)
    return text


def generate(path: Path, meta: dict) -> str:
    """Return the full page text for `meta`, preserving the hand-written body."""
    rel = "../" * meta["path"].count("/")
    text = path.read_text(encoding="utf-8") if path.exists() else skeleton(meta)

    # 1) head
    head = render_head(meta)
    if HEAD_RE.search(text):
        text = HEAD_RE.sub(lambda _m: head, text, count=1)
    elif GEN_HEAD_RE.search(text):
        text = GEN_HEAD_RE.sub(lambda _m: head, text, count=1)
    else:
        # Hand-written page without the marker: insert the generated head
        # (an inline <head>…</head> placeholder is replaced if present).
        inline = re.search(r"<head>.*?</head>", text, re.S | re.I)
        if inline:
            text = text[: inline.start()] + head + text[inline.end():]
        else:
            text = re.sub(r"(<html\b[^>]*>)", lambda m: m.group(1) + "\n" + head, text, count=1, flags=re.I)

    # 2) html attrs (lang + data attrs)
    html_attrs = [f'lang="{meta.get("lang", "en")}"']
    for k, v in meta.get("html_attrs", {}).items():
        html_attrs.append(f'{k}="{html.escape(str(v))}"')
    text = re.sub(r"<html\b[^>]*>", lambda _m: "<html " + " ".join(html_attrs) + ">", text, count=1, flags=re.I)

    # 2b) no <base> tag: relative URLs resolve against the page itself.
    text = re.sub(r'^ *<base href="[^"]*" data-k-base>\n', "", text, flags=re.M)

    # 3) sprite references → page-relative sprite URL, once per file
    sprite = rel + "shared/icons.svg#"
    text = re.sub(r'<use href="(?:\.\./)*shared/icons\.svg#(i-[a-z0-9-]+)"',
                  lambda m: f'<use href="{sprite}{m.group(1)}"', text)
    text = re.sub(r'<use href="/[^"]*?(?:^|/)shared/icons\.svg#(i-[a-z0-9-]+)"',
                  lambda m: f'<use href="{sprite}{m.group(1)}"', text)
    text = re.sub(r'<use href="#(i-[a-z0-9-]+)"',
                  lambda m: f'<use href="{sprite}{m.group(1)}"', text)

    # 4) body attrs
    text = apply_body_attrs(text, body_attrs(meta))

    # 4) noscript nav
    if meta.get("noscript", True):
        if NOSCRIPT_RE.search(text):
            text = NOSCRIPT_RE.sub(lambda _m: render_noscript(rel, meta["id"]), text, count=1)
        elif GEN_NOSCRIPT_RE.search(text):
            block = render_noscript(rel, meta["id"])
            block = block.split("\n", 1)[1].rsplit("\n", 1)[0]  # strip markers
            text = GEN_NOSCRIPT_RE.sub(lambda _m: block, text, count=1)
    # 5) dialog extras
    text = ensure_dialog_extras(text, meta.get("dialog_extras", "").strip())

    return text


def skeleton(meta: dict) -> str:
    template = TEMPLATE.read_text(encoding="utf-8")
    body = meta.get("body", "<!-- page content -->")
    text = template.replace("{{BODY}}", body)
    text = text.replace("{{HEAD}}", render_head(meta))
    rel = "../" * meta["path"].count("/")
    text = text.replace("{{NOSCRIPT}}", render_noscript(rel, meta["id"]))
    return text


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("only", nargs="*", help="page ids to regenerate")
    args = ap.parse_args()
    pages = load_meta_map()
    drift = 0
    for meta in pages:
        if args.only and meta["id"] not in args.only:
            continue
        path = ROOT / meta["path"] / ("index.html" if meta["path"] else "index.html")
        if meta["id"] == "404":
            path = ROOT / "404.html"
        before = path.read_text(encoding="utf-8") if path.exists() else None
        after = generate(path, meta)
        if before == after:
            continue
        if args.check:
            print(f"stale {path.relative_to(ROOT)}")
            drift += 1
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(after, encoding="utf-8", newline="\n")
            print(f"wrote {path.relative_to(ROOT)}")
    if args.check:
        print("pages up to date" if drift == 0 else f"{drift} page(s) out of date")
        return 0 if drift == 0 else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
