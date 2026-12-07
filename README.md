# Veleta Finance

A finance blog covering investing, stocks, ETFs, dividends, venture capital, startups, personal finance, finance careers and stock research.

The site is two files: `index.html` (design and pages) and `articles.js` (every article). It runs on GitHub Pages with no build step.

## Publish on GitHub Pages

Go to **Settings → Pages**, set the source to **Deploy from a branch**, choose `main` and `/ (root)`, then save. The site appears at `https://hugocc06.github.io/VELETA/`.

## Adding an article

Open `articles.js`, copy an existing entry and change `id`, `cat`, `date`, `title`, `dek` and `body`. `cat` must be one of: investing, stocks, research, etfs, dividends, vc, startups, personal-finance, careers. Articles are sorted by date automatically and reading time is calculated from the word count.
