/* Copies Paperhands and Payday into the site at /paperhands/ and /payday/.
   The workflow checks both repos out into apps/ first, so their latest data comes along on every publish.
   Usage: node tools/embed-apps.js <paperhands dir> <divweb dir> */
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'dist');
const bar = (name) => `<div id="veleta-bar" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 14px;background:#111;color:#eee;font:500 13px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;position:relative;z-index:9999;white-space:nowrap"><style>@media(max-width:560px){#veleta-bar .vb-n{display:none}}</style><a href="/" style="color:#fff;text-decoration:none;display:inline-flex;align-items:center;gap:8px"><b style="background:#e5261b;color:#fff;border-radius:4px;padding:1px 6px">V</b>Veleta Finance</a><span class="vb-n" style="opacity:.6">${name}</span><a href="/#invest" style="color:#eee;text-decoration:none">More tools →</a></div>`;
function embed(src, dest, name, title, desc) {
  if (!src || !fs.existsSync(path.join(src, 'index.html'))) { console.log(`Skipped ${name}: no checkout at ${src}`); return; }
  const to = path.join(OUT, dest);
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(src, to, { recursive: true, filter: f => !/^(\.git|\.github|scripts|build)([\\/]|$)/.test(path.relative(src, f)) });
  const p = path.join(to, 'index.html');
  let h = fs.readFileSync(p, 'utf8');
  h = h.replace(/<body([^>]*)>/i, m => m + bar(name));
  const head = `<link rel="canonical" href="https://veletafinance.com/${dest}/"><meta property="og:site_name" content="Veleta Finance"><meta property="og:url" content="https://veletafinance.com/${dest}/"><meta property="og:image" content="https://veletafinance.com/assets/og.png">`;
  if (!/rel="canonical"/.test(h)) h = h.replace(/<\/head>/i, head + '</head>');
  if (!/name="description"/.test(h)) h = h.replace(/<\/head>/i, `<meta name="description" content="${desc}"></head>`);
  if (!/cloudflareinsights/.test(h)) h = h.replace(/<\/head>/i, `<script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "ce3d54d99c8649e2a09f30cc41e08d18"}'></script></head>`);
  fs.writeFileSync(p, h);
  console.log(`Embedded ${name} at /${dest}/`);
}
embed(process.argv[2], 'paperhands', 'Paperhands', 'Paperhands', 'Paperhands: a daily game from Veleta Finance. Name the company from its share price chart in as few guesses as you can.');
embed(process.argv[3], 'payday', 'Payday · dividend calendar', 'Payday', 'Payday by Veleta Finance: a dividend calendar for US and UK stocks with ex-dates, pay dates, income totals and DRIP projections.');
