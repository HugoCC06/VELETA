/* Veleta build: turns the site into real pages Google can index.
   Run: node build.js   (Vercel runs this automatically on every deploy, see vercel.json)
   Output goes to dist/: the site itself plus
     /internships/            all programmes, grouped by status
     /internships/<id>/       one page per programme
     /articles/<id>/          one page per article
     sitemap.xml, robots.txt
   No dependencies. */
const fs = require('fs'), path = require('path'), vm = require('vm');

const SITE = 'https://veletafinance.com';
const ROOT = __dirname, OUT = path.join(ROOT, 'dist');

/* ---------- load data ---------- */
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['articles.js', 'internships.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const A = ctx.window.VELETA_ARTICLES.slice().sort((x, y) => y.date.localeCompare(x.date));
const IN = ctx.window.VELETA_INTERNSHIPS;
const CHECKED = ctx.window.VELETA_CHECKED;

const CATS = { investing: 'Investing', stocks: 'Stocks', research: 'Research', etfs: 'ETFs', dividends: 'Dividends', vc: 'Venture capital', startups: 'Startups', 'personal-finance': 'Personal finance', careers: 'Careers' };
const SEC = { IB: 'Investment banking', AM: 'Asset management', HF: 'Hedge funds', PC: 'Private capital', MT: 'Markets & trading' };

/* ---------- helpers ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fmt = (d, o) => d.toLocaleDateString('en-GB', Object.assign({ day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }, o || {}));
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const today = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); };
const DAY = 864e5;
function phase(x, t) { /* same rules as the board on the home page */
  const o = pd(x.o), c = x.c && x.c !== 'ongoing' ? pd(x.c) : null;
  if (o > t) return { col: 'soon', d: o, est: x.e };
  if (x.c === 'ongoing' && (t - o) / DAY < 300) return { col: 'open', d: null };
  if (c && c >= t) return { col: 'open', d: c };
  if (!c && (t - o) / DAY <= 70) return { col: 'open', d: null };
  const n = new Date(o); do n.setUTCFullYear(n.getUTCFullYear() + 1); while (n <= t);
  if ((n - t) / DAY <= 120) return { col: 'soon', d: n, est: 1, rolled: 1 };
  return { col: 'closed', d: c, next: n };
}
function write(rel, html) { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }

/* ---------- shared page shell ---------- */
function page({ title, desc, url, body, type = 'website' }) {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Veleta Finance">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/page.css">
</head>
<body>
<header class="mast"><div class="wrap mrow">
<a class="logo" href="/" aria-label="Veleta Finance home"><span class="tab"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 22V6M5 9h14M14 9l5-3M5 9l3 3"/><circle cx="12" cy="4" r="1.6" fill="#fff" stroke="none"/></svg></span>Veleta<em>&nbsp;Finance</em></a>
<nav class="sect" aria-label="Sections"><a href="/#invest">Invest</a><a href="/#careers">Careers</a></nav>
</div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap"><div class="fgrid">
<div><b class="flogo">Veleta Finance</b><p>Independent writing on markets, companies, venture and the finance career. Education, never financial advice.</p></div>
<div><h4>Invest</h4><a href="/#investing">Investing</a><a href="/#stocks">Stocks</a><a href="/#etfs">ETFs</a><a href="/#dividends">Dividends</a><a href="/#tools">Calculators</a></div>
<div><h4>Careers</h4><a href="/internships/">All internships</a><a href="/#internships">Internship board</a><a href="/#outreach">Outreach tracker</a><a href="/#careers-reading">Career articles</a></div>
<div><h4>Veleta</h4><a href="/#all">All articles</a><a href="/#about">About</a><a href="/#contact">Contact</a></div>
</div><p class="fine">© ${new Date().getFullYear()} Veleta Finance. Content is for education only and is not investment advice.</p></div></footer>
</body>
</html>`;
}

/* ---------- internship pages ---------- */
const kindName = x => x.p === 'summer' ? 'summer internship' : 'spring week';
const progTitle = x => (x.n.toLowerCase().includes(x.f.toLowerCase()) ? x.n : `${x.f} ${x.n}`);
const PREP = {
  summer: `<h2>How to prepare</h2>
<p>Summer internships at UK finance firms are aimed mainly at penultimate-year students, and most lead straight to graduate offers. Many firms review applications as they arrive, so places can fill well before the closing date. Have your CV, a short cover letter and your answer to “why this firm?” ready before applications open.</p>
<ul><li>Expect an online test or video interview, then interviews and often an assessment centre.</li><li>Learn the basics: the three financial statements, how a DCF works, and one recent deal or market story you can talk about.</li><li>Reach out to analysts at the firm before you apply. A short, specific message works best.</li></ul>`,
  spring: `<h2>How to prepare</h2>
<p>Spring weeks are short insight programmes, usually for first-year students, held around the Easter break. They are one of the main routes into a summer internship the following year, and many firms review applications on a rolling basis, so apply early.</p>
<ul><li>Keep your CV to one page and lead with what you have done, not what you are like.</li><li>Expect a short online test or video interview. Practise answering “why finance?” and “why this firm?” in under a minute.</li><li>During the week, meet as many people as you can and follow up afterwards.</li></ul>`
};
function statusHtml(x, ph) {
  if (ph.col === 'soon') return `<span class="st soon">Opening soon</span><b>${ph.est ? 'Likely opens' : 'Opens'} ${fmt(ph.d)}</b>`;
  if (ph.col === 'open') return `<span class="st open">Open now</span><b>${ph.d ? 'Closes ' + fmt(ph.d) : 'No closing date published, apply early'}</b>`;
  return `<span class="st closed">Closed</span><b>Next round expected around ${fmt(ph.next, { day: undefined })}</b>`;
}
function internshipPages() {
  const t = today(), rows = IN.map(x => ({ x, ph: phase(x, t) }));
  for (const { x, ph } of rows) {
    const name = progTitle(x), kind = kindName(x), link = x.u;
    const others = rows.filter(r => r.x.f === x.f && r.x !== x);
    const soon = rows.filter(r => r.ph.col === 'soon' && r.x !== x && r.x.p === x.p).sort((a, b) => a.ph.d - b.ph.d).slice(0, 5);
    const closes = x.c === 'ongoing' ? 'Listed as ongoing' : x.c ? fmt(pd(x.c)) : 'Not published';
    const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/internships/">Internships</a> / ${esc(x.f)}</nav>
<p class="kicker">${x.p === 'summer' ? 'Summer internship' : 'Spring week'} · ${SEC[x.s]}</p>
<h1>${esc(name)}</h1>
<p class="dek">When the ${esc(x.f)} ${kind} opens and closes, who it is for, and where to apply.</p>
<div class="status">${statusHtml(x, ph)}</div>
<table class="facts">
<tr><th>Firm</th><td>${esc(x.f)}</td></tr>
<tr><th>Programme</th><td>${esc(x.n)}</td></tr>
<tr><th>Type</th><td>${x.p === 'summer' ? 'Summer internship' : 'Spring week / insight programme'}</td></tr>
<tr><th>Sector</th><td>${SEC[x.s]}</td></tr>
<tr><th>Applications open${x.e ? ' (estimate)' : ''}</th><td>${fmt(pd(x.o))}${x.e ? ' <span class="muted">based on last year’s date</span>' : ''}</td></tr>
<tr><th>Closing date</th><td>${closes}</td></tr>
<tr><th>First-year students</th><td>${x.p === 'spring' ? 'Usually the main audience' : x.y ? 'Can apply' : 'Usually penultimate year only'}</td></tr>
<tr><th>Last checked</th><td>${fmt(pd(CHECKED))}</td></tr>
</table>
<div class="cta">${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Go to the application ↗</a>` : `<a class="btn" href="https://www.google.com/search?q=${encodeURIComponent(x.f + ' ' + x.n + ' UK')}" target="_blank" rel="noopener">Find the application ↗</a>`}<a class="btn ghost" href="/#internships">Open the live board</a></div>
<p class="muted small">Dates change every year and rolling programmes can fill early. Always confirm on ${esc(x.f)}’s own careers site.</p>
<div class="prose">${PREP[x.p]}</div>
${others.length ? `<h2 class="sub">Other programmes at ${esc(x.f)}</h2><ul class="plist">${others.map(r => li(r)).join('')}</ul>` : ''}
${soon.length ? `<h2 class="sub">Other ${x.p === 'summer' ? 'summer internships' : 'spring weeks'} opening soon</h2><ul class="plist">${soon.map(r => li(r)).join('')}</ul>` : ''}
</div>`;
    write(`internships/${x.id}/index.html`, page({
      title: `${name}: opening date and deadline | Veleta Finance`,
      desc: `When the ${x.f} ${kind} ${ph.col === 'soon' ? 'opens' : 'opened'}, the closing date, who can apply and where to apply. Updated weekly.`,
      url: `/internships/${x.id}/`, body
    }));
  }
  /* index page */
  const group = (k, title, sort) => {
    const l = rows.filter(r => r.ph.col === k).sort(sort);
    return l.length ? `<h2 class="sub">${title} <span class="muted">${l.length}</span></h2><ul class="plist">${l.map(r => li(r)).join('')}</ul>` : '';
  };
  const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / Internships</nav>
<h1>UK finance internships and spring weeks</h1>
<p class="dek">Opening dates and deadlines for ${IN.length} summer internships and spring weeks at UK banks, boutiques, asset managers, hedge funds and trading firms. Updated every week.</p>
<div class="cta"><a class="btn" href="/#internships">Open the live board</a></div>
${group('open', 'Open now', (a, b) => (a.ph.d || Infinity) - (b.ph.d || Infinity))}
${group('soon', 'Opening soon', (a, b) => a.ph.d - b.ph.d)}
${group('closed', 'Closed for this cycle', (a, b) => a.ph.next - b.ph.next)}
</div>`;
  write('internships/index.html', page({
    title: 'UK finance internships and spring weeks: opening dates and deadlines | Veleta Finance',
    desc: `Opening dates and deadlines for ${IN.length} UK finance summer internships and spring weeks, from Goldman Sachs to Lazard. Updated every week.`,
    url: '/internships/', body
  }));
  return rows;
}
function li({ x, ph }) {
  const when = ph.col === 'soon' ? `${ph.est ? '~' : ''}${fmt(ph.d, { year: undefined })}` : ph.col === 'open' ? (ph.d ? 'closes ' + fmt(ph.d, { year: undefined }) : 'open') : 'closed';
  return `<li><a href="/internships/${x.id}/"><span class="pw ${ph.col}">${when}</span><span><b>${esc(x.f)}</b> ${esc(x.n)}</span></a></li>`;
}

/* ---------- article pages ---------- */
function articlePages() {
  for (const a of A) {
    const words = strip(a.body).split(' ').length, mins = Math.max(2, Math.round(words / 200));
    const more = A.filter(x => x.cat === a.cat && x !== a).slice(0, 3);
    const body = `<article class="wrap narrow">
<nav class="crumbs"><a href="/#${a.cat === 'careers' ? 'careers-reading' : a.cat}">${CATS[a.cat]}</a></nav>
<h1>${a.title}</h1>
<p class="dek">${a.dek}</p>
<p class="meta">By Veleta Research · ${fmt(pd(a.date))} · ${mins} min read</p>
<div class="prose">${a.body}</div>
<p class="muted small disc">This article is for education only and is not investment, tax or legal advice. Rules and figures vary by country and change over time.</p>
${a.cat === 'careers' ? `<div class="cta"><a class="btn" href="/internships/">See UK internship opening dates</a></div>` : ''}
${more.length ? `<h2 class="sub">More in ${CATS[a.cat]}</h2><ul class="alist">${more.map(m => `<li><a href="/articles/${m.id}/"><b>${m.title}</b><span>${m.dek}</span></a></li>`).join('')}</ul>` : ''}
</article>`;
    write(`articles/${a.id}/index.html`, page({ title: `${strip(a.title)} | Veleta Finance`, desc: strip(a.dek), url: `/articles/${a.id}/`, body, type: 'article' }));
  }
}

/* ---------- run ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of ['index.html', 'articles.js', 'internships.js', 'CNAME'].filter(f => fs.existsSync(path.join(ROOT, f)))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
internshipPages();
articlePages();
const urls = ['/', '/internships/'].concat(IN.map(x => `/internships/${x.id}/`), A.map(a => `/articles/${a.id}/`));
const lastmod = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${urls.length} pages into dist/ (${IN.length} internships, ${A.length} articles).`);
