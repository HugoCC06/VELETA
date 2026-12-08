# Veleta Finance

A finance blog covering investing, stocks, ETFs, dividends, venture capital, startups, personal finance, finance careers and stock research.

The site has two sections, **Invest** (articles and calculators) and **Careers** (internship board, outreach tracker and career articles). It is three files: `index.html` (design and pages), `articles.js` (every article) and `internships.js` (the internship board data). It runs on GitHub Pages with no build step.

## Publish on GitHub Pages

Go to **Settings → Pages**, set the source to **Deploy from a branch**, choose `main` and `/ (root)`, then save. The site appears at `https://hugocc06.github.io/VELETA/`.

## Adding an article

Open `articles.js`, copy an existing entry and change `id`, `cat`, `date`, `title`, `dek` and `body`. `cat` must be one of: investing, stocks, research, etfs, dividends, vc, startups, personal-finance, careers. Articles are sorted by date automatically and reading time is calculated from the word count.

## Updating the internship board

Open `internships.js` and add or edit an `R(...)` line: firm, programme, sector (`IB`, `AM`, `HF`, `PC`, `MT`), kind (`summer` or `spring`), opening date, closing date (or `''`), `1` if the opening date is an estimate, `1` if first years can apply, and an optional careers-page link. The board sorts programmes into Opening soon, Open and Closed from today's date, so you only need to update dates once a year. Change `VELETA_CHECKED` when you re-check them.

Visitors' statuses on the board and their outreach tracker entries are stored in their own browser only.
