# ktools · Material Design 3

The modern-design edition of **[k](https://github.com/sdwrmxx/k)**. `k` stays the place for
experiments with logic; this repository is the polished front end: same idea, MD3 look, themes,
languages and a few extra tools.

Plain static files — no build step, no framework, no CDN at runtime. Works from any static host
(GitHub Pages serves it at `/ktools/`), under any sub-path, and with JavaScript turned off.

- Design/implementation notes: [`BUILD-NOTES.md`](BUILD-NOTES.md).

## What's here

| Page | Path |
| --- | --- |
| Home | [`/`](index.html) |
| About / Projects / Contact | [`about/`](about/index.html), [`projects/`](projects/index.html), [`contact/`](contact/index.html) |
| Tools | [`pgen/`](pgen/index.html), [`uuid/`](uuid/index.html), [`base64/`](base64/index.html), [`binclock/`](binclock/index.html), [`hello/`](hello/index.html) |
| Settings | [`settings/`](settings/index.html) |
| Extras | [`tokens/`](tokens/index.html) (token explorer), [`playground/`](playground/index.html) (theme playground) |
| Not found | [`404.html`](404.html) |

## Features

- **Themes**: light, dark, system. No flash of the wrong theme — a tiny inline pre-paint script
  sets `data-theme` before the first paint, and `<meta name="theme-color">` follows the surface.
- **Accent colour** from a seed (MD3 tonal palettes generated in the browser), 8 presets + custom.
- **Languages** RU / EN, UI only; tool output is never translated. `?lang=ru|en` forces one visit.
- **Settings** in a single versioned `localStorage` key (`k:settings`, `v: 2`) with validation and
  migrations, synced across tabs.
- **Accessible**: skip link, landmarks, keyboard operation of menus/dialogs, visible focus,
  WCAG AA contrast in both themes, `prefers-reduced-motion` respected.
- **No JavaScript**: content, styles and a static navigation still work; nothing depends on JS to
  be readable.
- **Security**: no `eval`, no inline handlers, one SHA-256-pinned inline script (see BUILD-NOTES).

## Relationship to k

`ktools` is a standalone site, not a sub-tree of `k`. The two differ on purpose: `k` is where the
logic and tools are worked on, `ktools` is where the design lands first. Links between them point
at each other's live pages with root-absolute URLs (`/ktools/…`, `/k/…`), which is correct for
GitHub Pages project sites.

Earlier, a banner on the classic pages of `k` invited visitors here. With the design living in its
own repository, the classic pages need no banner: the footer link is enough. See
[`BUILD-NOTES.md`](BUILD-NOTES.md#relationship-to-k) for the mapping between the two.

## Working on it

```sh
python tools/gen.py            # regenerate <head>, no-JS nav, skip link on every page
python tools/check.py          # dead links, i18n parity, JS syntax, CSP hash, path hygiene
```

`gen.py` owns only the generated parts of each page (`<head>`, the noscript block and the `<body>`
data attributes); the page content in between is hand-written and preserved.

`tools/inject_banner.py` belongs to the `k` repository (it patches the classic pages there) and is
kept here for reference only; it finds nothing to patch in this tree.

## Local preview

```sh
python -m http.server 8000
# open http://localhost:8000/
```
