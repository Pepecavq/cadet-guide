# Cadet Guide 2026–27 (unofficial)

**Unofficial student-made guide. Always confirm with your TAC or the school.**
*Guía no oficial hecha por estudiantes. Confirma siempre con tu TAC o con la escuela.*

**Open the guide: https://pepecavq.github.io/cadet-guide/**

A bilingual (English / Español) guide for high school cadets of the St. John's Northwestern Academies Corps of Cadets: daily schedule, rules, uniforms, ranks, campus map, key dates, travel, packing checklist and a Beacon Notes study trainer.

- Everything comes from the school's 2026-27 documents; each fact shows its source. When documents disagree, the guide shows a "Mixed information" box with what each one says.
- No accounts, no tracking. Checklists, language and quiz scores are saved only in your browser (localStorage). Nothing is sent to any server.
- Not an official St. John's Northwestern publication. Not affiliated with or endorsed by the school. Icons: [Tabler Icons](https://tabler.io/icons) (MIT). Fonts: Graduate, Barlow Condensed, Manrope (SIL Open Font License 1.1, licenses in `assets/fonts/`).

## How it works

Plain HTML, CSS and JavaScript — no build step.

| Folder | What's in it |
|---|---|
| `index.html` | Page shell (sidebar, mobile bar, search, footer) |
| `js/app.js` | Router (`#section/anchor`), language switch, search, shared helpers |
| `js/sections/*.js` | One file per section |
| `data/*.json` | All content, in English and Spanish |
| `i18n/en.json`, `i18n/es.json` | Interface text |
| `css/styles.css` | Styles |
| `assets/` | Icon sprite, fonts |
| `tools/build_icons.py` | Rebuilds `assets/icons.svg` from Tabler Icons |

To preview locally: `python -m http.server 8000` in this folder, then open http://localhost:8000.

To update a fact: edit the matching file in `data/` (both `en` and `es`), and change `lastUpdated` in `data/meta.json`.

## Offline

The guide works without internet after the first visit (service worker in `sw.js`). After changing any site file, run `python tools/build_sw.py` so phones get the new version. Edit `tools/sw.template.js`, not `sw.js`.
