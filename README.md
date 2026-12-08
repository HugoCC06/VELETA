# Veleta Finance

A finance blog covering investing, stocks, ETFs, dividends, venture capital, startups, personal finance, finance careers and stock research.

The site has two sections, **Invest** (articles and calculators) and **Careers** (internship board, outreach tracker and career articles).

- `index.html` is the interactive site, `articles.js` holds every article and `internships.js` holds the internship board data.
- `build.js` turns them into real pages Google can index: one page per internship (`/internships/<id>/`), one per article (`/articles/<id>/`), an internships index, `sitemap.xml` and `robots.txt`. It writes everything to `dist/`. Styles for those pages live in `assets/page.css`.

## Publishing (GitHub Pages)

The site is published at https://veletafinance.com by GitHub Pages. The workflow in `.github/workflows/pages.yml` runs `node build.js` and publishes `dist/` on every push to `main`, and again every morning so the open/closed statuses on the static pages stay current. In the repo's Settings → Pages, **Source** must be set to **GitHub Actions**, and the custom domain stays `veletafinance.com`.

To preview locally: `node build.js`, then serve `dist/` (for example `python3 -m http.server -d dist`).

## Adding an article

Open `articles.js`, copy an existing entry and change `id`, `cat`, `date`, `title`, `dek` and `body`. `cat` must be one of: investing, stocks, research, etfs, dividends, vc, startups, personal-finance, careers. Articles are sorted by date automatically and reading time is calculated from the word count.

## Updating the internship board

Open `internships.js` and add or edit an `R(...)` line: firm, programme, sector (`IB`, `AM`, `HF`, `PC`, `MT`), kind (`summer` or `spring`), opening date, closing date (or `''`), `1` if the opening date is an estimate, `1` if first years can apply, and an optional careers-page link. The board sorts programmes into Opening soon, Open and Closed from today's date, so you only need to update dates once a year. Change `VELETA_CHECKED` when you re-check them.

Visitors' statuses on the board and their outreach tracker entries are stored in their own browser only.

## Link-preview images

Each programme and firm page uses its own preview image from `assets/og/p/` and `assets/og/f/` (pages without one fall back to `assets/og.png`). To make images for new programmes, run `python3 tools/og/gen.py` from the repo root (needs Python Playwright).

## Search engines

Google Search Console is set up for veletafinance.com. After each push, the publish workflow also submits every page to IndexNow (Bing, Yandex and others) using the key file in the site root.

## Calendar feeds and logos

`build.js` writes subscribable calendars to `/calendar/all.ics`, `/calendar/spring.ics` and `/calendar/summer.ics` (openings, plus deadlines for open programmes). The board links to them for Google and Apple Calendar; subscribers get updates whenever the site rebuilds.

`tools/fetch-logos.js` runs in the publish workflow and saves small firm icons to `/assets/logos/`. Domains live in `tools/logos.json`; when a new firm is added to `internships.js`, add its domain there. Firms without an icon show their initials.
