# Weekly internship board update

The board's data lives in three text files here, and `gen_intern.py` turns them into `../../internships.js`.

- `summer.txt` and `spring.txt`: one programme per line, `sector|firm|programme|opens|closes|last year's opening|link` (spring rows add `|eligibility`). Dates are written like `05 Oct 26`. An empty `opens` means not open yet; the board then estimates from last year's date. The link is written without `https://`.
- `links.txt`: `firm|summer or spring or *|url`, the firm's own student careers page, used when a programme has no direct application link.
- Sector codes: IB investment banking, AM asset management, HF hedge funds, PC private capital, MT markets and trading. Only finance firms in these five areas go on the board (no consultancies, Big 4, insurers or corporates).

## Steps

1. Open `https://app.the-trackr.com/uk-finance/summer-internships` in Chrome, wait for the table, and run this in the page to collect rows:

   ```js
   window.__R=[...document.querySelectorAll('table tbody tr')].map(tr=>{const td=[...tr.querySelectorAll('td')];if(td.length<8)return null;const t=i=>(td[i]?.innerText||'').trim().replace(/\s+/g,' ');const a=[...td[2].querySelectorAll('a[href]')].map(x=>x.href).find(h=>!h.includes('the-trackr.com'))||'';let c='';try{const u=new URL(a);c=(u.host+u.pathname).replace(/[;=&?].*/,'')}catch(e){}return [t(1),t(2).replace(/\s\d+$/,''),t(3),t(4),t(6),c].join('|')}).filter(Boolean); window.__R.length
   ```

   Then read `window.__R.slice(0,100)`, `slice(100,200)` and so on (results are cut off above about 100 items).
   For `https://app.the-trackr.com/uk-finance/spring-weeks` the columns are different: use `t(1),t(2),t(4),t(5),t(7)` for firm, programme, opens, closes, last year's opening, and `t(3)` for eligibility.
2. Update `summer.txt` and `spring.txt`: change dates for programmes already listed, add new finance programmes with the right sector code, and keep the line format.
   Leave the link empty when the Trackr link was a search page or needed a query string to work, so the firm page from `links.txt` is used instead.
3. For any firm with no link at all, find its official student careers page and add it to `links.txt`.
4. Run `python3 tools/board/gen_intern.py` from the repo root. It rewrites `internships.js`, sets the checked date, and adds redirects for renamed programmes to `redirects.json`.
5. Spot-check five new or changed links in Chrome (title loads, not an error page).
6. Run `node build.js`, then commit and push to `main`. GitHub Actions publishes the site.
