# Veleta Finance

A UK finance careers site: every spring week and summer internship with opening dates checked weekly, plus test practice (Veleta Pro), a CV checker, interview prep and application guides.

**Careers** is the main section and the home page. **Markets** (the old Invest section: investing articles and calculators) stays as background reading for interviews.

- `index.html` is the interactive site, `articles.js` holds every article and `internships.js` holds the internship board data.
- `build.js` turns them into real pages Google can index: one page per internship (`/internships/<id>/`), one per article (`/articles/<id>/`), an internships index, `sitemap.xml` and `robots.txt`. It writes everything to `dist/`. Styles for those pages live in `assets/page.css`.

## Publishing (GitHub Pages)

The site is published at https://veletafinance.com by GitHub Pages. The workflow in `.github/workflows/pages.yml` runs `node build.js` and publishes `dist/` on every push to `main`, and again every morning so the open/closed statuses on the static pages stay current. In the repo's Settings → Pages, **Source** must be set to **GitHub Actions**, and the custom domain stays `veletafinance.com`.

To preview locally: `node build.js`, then serve `dist/` (for example `python3 -m http.server -d dist`).

## Interview question bank

`interview.js` holds the interview questions (`VELETA_IQ`) and their topics (`VELETA_IQ_CATS`). `build.js` turns them into `/interview-questions/` and one page per topic, with FAQ structured data and a practice mode. To add a question, copy an entry and set `c` (topic id), `l` (1 basic, 2 intermediate, 3 hard), `q` and `a`.

## Renamed programmes

`redirects.json` maps old programme ids to their current pages. `build.js` writes a small redirect page for each, so old links and Google results keep working. Add an entry whenever a programme's id changes.

## Adding an article

Open `articles.js`, copy an existing entry and change `id`, `cat`, `date`, `title`, `dek` and `body`. `cat` must be one of: investing, stocks, research, etfs, dividends, vc, startups, personal-finance, careers. Articles are sorted by date automatically and reading time is calculated from the word count.

## Updating the internship board

Open `internships.js` and add or edit an `R(...)` line: firm, programme, sector (`IB`, `AM`, `HF`, `PC`, `MT`), kind (`summer` or `spring`), opening date, closing date (or `''`), `1` if the opening date is an estimate, `1` if first years can apply, the link, last cycle's opening date, the link type (`apply` for a direct application page, `page` for the firm's student careers page) and any eligibility note (for example `Women`). The board sorts programmes into Opening soon, Open and Closed from today's date, so you only need to update dates once a year. Change `VELETA_CHECKED` when you re-check them.

Visitors' statuses on the board and their outreach tracker entries are stored in their own browser only.

## Link-preview images

Each programme and firm page uses its own preview image from `assets/og/p/` and `assets/og/f/` (pages without one fall back to `assets/og.png`). To make images for new programmes, run `python3 tools/og/gen.py` from the repo root (needs Python Playwright). Article images live in `assets/og/a/`; run `python3 tools/og/gen_articles.py` after adding articles (it only makes the missing ones).

## Search engines

Google Search Console is set up for veletafinance.com. After each push, the publish workflow also submits every page to IndexNow (Bing, Yandex and others) using the key file in the site root.

## Calendar feeds and logos

`build.js` writes subscribable calendars to `/calendar/all.ics`, `/calendar/spring.ics` and `/calendar/summer.ics` (openings, plus deadlines for open programmes). The board links to them for Google and Apple Calendar; subscribers get updates whenever the site rebuilds.

`tools/fetch-logos.js` runs in the publish workflow and saves small firm icons to `/assets/logos/`. Domains live in `tools/logos.json`; when a new firm is added to `internships.js`, add its domain there. Firms without an icon show their initials.
