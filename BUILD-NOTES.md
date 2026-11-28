# ktools build notes

The Material Design 3 edition of **[k](https://github.com/sdwrmxx/k)**, as a standalone site.

**Division of labour:** `k` is where the logic and the tools are developed; `ktools` (this
repository) is where the modern design lands first. The two are independent static sites, published
next to each other on GitHub Pages, and they link to each other's live pages.

## Stack

- **Plain static HTML + CSS custom properties + vanilla ES modules.** No build step, no framework,
  no runtime CDN. Chosen over `@material/web` because the site must open from any static host and
  every page stays readable without JS; hand-written components on MD3 tokens are easier to keep
  consistent and to localise than a bundled component library with its own i18n gaps.
- **Tokens**: MD3 baseline (`--md-sys-*`) authored by hand from
  `material-foundation/material-tokens` and Material color utilities. A palette generator
  (`shared/js/color.js`) derives `primary/secondary/tertiary/neutral/neutral-variant/error` tonal
  ramps (HCT-like approximation) from a seed colour and writes both light and dark schemes
  at runtime; `tokens.css` is the no-JS `:root` fallback.
- **Fonts**: system UI stack + local `Roboto` fallback list. No webfont download: keeps the site
  offline-capable, CSP-clean and fast. Decision recorded here because "self-hosted subset" fonts
  are not in the repo and downloading them would add binary artefacts.
- **Icons**: inline SVG sprite in `shared/icons.svg` (no icon font, no third party). The PNG set in
  `icon/` is used only for the favicon fallback and the web app manifest.

## Path scheme

The site is published as a GitHub Pages **project** site, so it lives under a sub-path
(`/ktools/`). Every internal link is **relative** and resolved against the page or the module URL
(`shared/js/paths.js` → `SITE_ROOT`), so the tree works under `/`, `/ktools/`, or from `file://`.
The only root-absolute links are the deliberate cross-site ones to `/k/…`.

## Relationship to k

| ktools | k | Notes |
| --- | --- | --- |
| `/` | `/k/home/` | Home. `k/index.html` redirects to `k/home/`. |
| `about/`, `projects/`, `contact/` | same paths | Same paths in both. |
| `pgen/`, `uuid/`, `base64/`, `binclock/`, `hello/` | same paths (no `base64/` in k) | Tools; `base64/` is new here. |
| `tokens/`, `playground/`, `settings/` | — | MD3-only pages. |
| `404.html` | `k/404.html` | Each repo keeps its own. |

The Settings page and the footer link to `https://github.com/sdwrmxx/k` ("Open k" / "Source on
GitHub"). Cross-site navigation uses root-absolute `/k/…` URLs, which is correct for GitHub Pages
project sites.

There is **no banner** any more: the design lives in its own repository now, so the classic pages
in `k` need no invitation to it. `tools/inject_banner.py` is kept only for reference (it belongs to
`k` and finds nothing to patch here).

## Pages

| Path | Page id | Nav |
| --- | --- | --- |
| `/` | `home` | Home |
| `about/` | `about` | About |
| `projects/` | `projects` | Projects |
| `contact/` | `contact` | Contact |
| `pgen/` | `pgen` | Passwords |
| `uuid/` | `uuid` | UUID |
| `base64/` | `base64` | Base64 |
| `binclock/` | `binclock` | Clock |
| `hello/` | `hello` | Hello |
| `settings/` | `settings` | Settings |
| `tokens/` | `tokens` | (not in the nav) |
| `playground/` | `playground` | (not in the nav) |
| `404.html` | `404` | — |

`shared/tools/pages.json` holds the metadata; `tools/gen.py` regenerates every `<head>`, the no-JS
navigation and the skip link. Hand-written `<body>` content is preserved.

## Inline script / CSP

Exactly one inline script per page: the theme + language pre-paint, copied verbatim from
`shared/js/prepaint.js` by `gen.py`. To prevent a silent drift between the file and the pages,
its SHA-256 is pinned here. Change `prepaint.js` → re-run `gen.py` → update this line.

```
Content-Security-Policy:
  script-src 'self' 'sha256-8SPLjsSs1NSEbeTkLTkUFdznbrxGIY9EYm8Bq0FB6Ww='
  style-src  'self'
  img-src    'self' data:
  font-src   'self'
  connect-src 'self'
  base-uri   'self'
  form-action 'self'
  object-src 'none'
```

`tools/check.py` recomputes the hash of every inline script and fails if it is not listed here.
There is no `eval`, `new Function`, inline `onclick` or `javascript:` URL in the tree.

## Assumptions

1. **Separate repository.** The design lives in `ktools`; `k` keeps the logic. Neither is a
   sub-tree of the other.
2. **i18n scope**: UI strings localise (RU/EN). User content and tool results (passwords, UUIDs,
   hashes, Base64 output) are never translated.
3. **Locale order**: saved → `navigator.language` → `en`; `?lang=ru|en` overrides for one visit.
4. **Theme preference** is stored in a single versioned key (`k:settings`, v2) and shared with `k`,
   so a visitor who likes dark mode on one site gets it on the other when both are on the same
   origin (GitHub Pages project sites are).
5. **Theme-color** meta is updated to the active scheme's `surface`; the media-scoped pair is kept
   in sync as well.
6. **Seed presets** (`color.js` → `PRESETS`): MD3 baseline purple `#6750A4`, blue `#00639B`,
   teal `#00696E`, green `#386A20`, orange `#8B5000`, red `#B3261E`, pink `#984061`,
   indigo `#4355B9`, plus a custom colour picker.
7. **`base64/`** is new content ported from the earlier `ktools` MD3 attempt and is not present in
   `k/`.
8. **No `<base href>`**: all URLs are page-relative. The generator and the shell each compute paths
   from their own module URL.

## Regenerating / checking

```sh
python tools/gen.py              # rewrite <head>, no-JS nav, skip link
python tools/gen.py --check      # exit 1 if a page is stale
python tools/check.py            # links, i18n, JS syntax, CSP hash, path hygiene
```

Browser suites (Playwright, outside the repo): `first-look.cjs` (every page boots),
`md3-check.cjs` (theme, seed, language, cross-tab, no-JS), `a11y-check.cjs` (contrast, keyboard,
focus, reduced motion).
