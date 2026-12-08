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
const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const firmSlug = f => slug(f);
const crumbLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) });
const faqLd = qa => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) });
const faqHtml = qa => `<h2 class="sub">Common questions</h2><div class="faq">${qa.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
function shareHtml(url, text) {
  const u = encodeURIComponent(SITE + url), t = encodeURIComponent(text);
  return `<div class="share"><span>Share</span><a href="https://wa.me/?text=${t}%20${u}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${u}" target="_blank" rel="noopener">LinkedIn</a><a href="https://x.com/intent/post?text=${t}&url=${u}" target="_blank" rel="noopener">X</a><button type="button" data-copy="${SITE + url}">Copy link</button></div>
<script>document.addEventListener('click',e=>{const b=e.target.closest('[data-copy]');if(!b)return;navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy link',1600)})})</script>`;
}
function ics(x, d) { /* all-day event on the opening date, with a reminder the day before */
  const ymd = dt => dt.toISOString().slice(0, 10).replace(/-/g, ''), end = new Date(d.getTime() + DAY);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Veleta Finance//Internships//EN', 'BEGIN:VEVENT', `UID:${x.id}-${ymd(d)}@veletafinance.com`, `DTSTAMP:${ymd(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(end)}`, `SUMMARY:${x.f} ${x.p === 'summer' ? 'summer internship' : 'spring week'} opens${x.e ? ' (estimate)' : ''}`,
    `DESCRIPTION:${x.n}. Check dates and apply: ${SITE}/internships/${x.id}/`, `URL:${SITE}/internships/${x.id}/`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${x.f} applications open tomorrow`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
function write(rel, html) { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }

/* ---------- shared page shell ---------- */
function page({ title, desc, url, body, type = 'website', ld = [] }) {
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
${ld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<header class="mast"><div class="wrap mrow">
<a class="logo" href="/" aria-label="Veleta Finance home"><span class="tab"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 22V6M5 9h14M14 9l5-3M5 9l3 3"/><circle cx="12" cy="4" r="1.6" fill="#fff" stroke="none"/></svg></span>Veleta<em>&nbsp;Finance</em></a>
<nav class="sect" aria-label="Sections"><a href="/#invest">Invest</a><a href="/#careers">Careers</a></nav>
</div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap"><div class="fgrid">
<div><b class="flogo">Veleta Finance</b><p>Independent writing on markets, companies, venture and the finance career. Education, never financial advice.</p></div>
<div><h4>Invest</h4><a href="/topics/investing/">Investing</a><a href="/topics/stocks/">Stocks</a><a href="/topics/etfs/">ETFs</a><a href="/topics/dividends/">Dividends</a><a href="/#tools">Calculators</a></div>
<div><h4>Careers</h4><a href="/spring-weeks/">Spring weeks</a><a href="/summer-internships/">Summer internships</a><a href="/internships/">All internships</a><a href="/#internships">Internship board</a><a href="/#outreach">Outreach tracker</a><a href="/topics/careers/">Career articles</a></div>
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
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/${x.p === 'summer' ? 'summer-internships' : 'spring-weeks'}/">${x.p === 'summer' ? 'Summer internships' : 'Spring weeks'}</a> / <a href="/firms/${firmSlug(x.f)}/">${esc(x.f)}</a></nav>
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
<div class="cta">${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Go to the application ↗</a>` : `<a class="btn" href="https://www.google.com/search?q=${encodeURIComponent(x.f + ' ' + x.n + ' UK')}" target="_blank" rel="noopener">Find the application ↗</a>`}${ph.col === 'soon' ? `<a class="btn ghost" href="/internships/${x.id}/opens.ics" download>Add opening date to calendar</a>` : ''}<a class="btn ghost" href="/#internships">Open the live board</a></div>
${shareHtml(`/internships/${x.id}/`, `${x.f} ${kind}: ${ph.col === 'soon' ? (ph.est ? 'likely opens ' : 'opens ') + fmt(ph.d) : ph.col === 'open' ? 'applications are open' : 'dates and next round'}`)}
<p class="muted small">Dates change every year and rolling programmes can fill early. Always confirm on ${esc(x.f)}’s own careers site.</p>
<div class="prose">${PREP[x.p]}</div>
${others.length ? `<h2 class="sub">Other programmes at ${esc(x.f)}</h2><ul class="plist">${others.map(r => li(r)).join('')}</ul>` : ''}
${soon.length ? `<h2 class="sub">Other ${x.p === 'summer' ? 'summer internships' : 'spring weeks'} opening soon</h2><ul class="plist">${soon.map(r => li(r)).join('')}</ul>` : ''}
</div>`;
    if (ph.col === 'soon') write(`internships/${x.id}/opens.ics`, ics(x, ph.d));
    write(`internships/${x.id}/index.html`, page({
      ld: [crumbLd([['Careers', '/#careers'], [x.p === 'summer' ? 'Summer internships' : 'Spring weeks', x.p === 'summer' ? '/summer-internships/' : '/spring-weeks/'], [x.f, `/firms/${firmSlug(x.f)}/`], [name, `/internships/${x.id}/`]])],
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
<nav class="crumbs"><a href="/topics/${a.cat}/">${CATS[a.cat]}</a></nav>
<h1>${a.title}</h1>
<p class="dek">${a.dek}</p>
<p class="meta">By Veleta Research · ${fmt(pd(a.date))} · ${mins} min read</p>
<div class="prose">${a.body}</div>
${shareHtml(`/articles/${a.id}/`, strip(a.title))}
<p class="muted small disc">This article is for education only and is not investment, tax or legal advice. Rules and figures vary by country and change over time.</p>
${a.cat === 'careers' ? `<div class="cta"><a class="btn" href="/internships/">See UK internship opening dates</a></div>` : ''}
${more.length ? `<h2 class="sub">More in ${CATS[a.cat]}</h2><ul class="alist">${more.map(m => `<li><a href="/articles/${m.id}/"><b>${m.title}</b><span>${m.dek}</span></a></li>`).join('')}</ul>` : ''}
</article>`;
    const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: strip(a.title), description: strip(a.dek), datePublished: a.date, dateModified: a.date, image: SITE + '/assets/og.png', mainEntityOfPage: SITE + `/articles/${a.id}/`, author: { '@type': 'Organization', name: 'Veleta Finance', url: SITE }, publisher: { '@type': 'Organization', name: 'Veleta Finance', logo: { '@type': 'ImageObject', url: SITE + '/assets/og.png' } } }, crumbLd([[CATS[a.cat], `/topics/${a.cat}/`], [strip(a.title), `/articles/${a.id}/`]])];
    write(`articles/${a.id}/index.html`, page({ title: `${strip(a.title)} | Veleta Finance`, desc: strip(a.dek), url: `/articles/${a.id}/`, body, type: 'article', ld }));
  }
}

/* ---------- landing pages for the big searches ---------- */
function groupList(rows, k, title, sort) {
  const l = rows.filter(r => r.ph.col === k).sort(sort);
  return l.length ? `<h2 class="sub">${title} <span class="muted">${l.length}</span></h2><ul class="plist">${l.map(r => li(r)).join('')}</ul>` : '';
}
const byOpen = (a, b) => (a.ph.d || Infinity) - (b.ph.d || Infinity), bySoon = (a, b) => a.ph.d - b.ph.d, byNext = (a, b) => a.ph.next - b.ph.next;
function landingPages(rows) {
  const yr = (() => { const y = rows.map(r => (r.x.n.match(/20\d\d/) || [])[0]).filter(Boolean).sort(); return y.length ? y[Math.floor(y.length / 2)] : String(new Date().getUTCFullYear() + 1); })();
  const L = {
    spring: {
      url: '/spring-weeks/', h1: `Spring weeks ${yr}: UK finance opening dates and deadlines`,
      title: `Spring weeks ${yr}: UK finance opening dates and deadlines | Veleta Finance`,
      desc: `Every UK finance spring week we track, from investment banks to hedge funds: which are open now, which open next and when. Updated every week.`,
      dek: 'Spring weeks are short insight programmes, mostly for first-year students. Here is every one we track at UK banks, boutiques, asset managers, hedge funds and trading firms, sorted by what is open now and what opens next.',
      faq: [
        ['When do spring weeks open?', 'Most UK finance spring weeks open between September and January, and a few open as early as the summer before. Many close as soon as they have enough applicants, so it pays to apply in the first weeks.'],
        ['Who can apply to a spring week?', 'Most are aimed at first-year undergraduates on a three-year degree, or second-years on a four-year degree. A few are open to any year or to specific groups. Check each firm’s eligibility before you apply.'],
        ['Do spring weeks lead to internships?', 'Often. Many firms use their spring week to fast-track strong attendees into the next summer’s internship interviews, so a spring week can be the easiest route into a summer offer.'],
        ['How many spring weeks should I apply to?', 'There is no fixed number, but because places are limited and many programmes are rolling, students commonly apply to several firms across different sectors rather than relying on one or two.']
      ]
    },
    summer: {
      url: '/summer-internships/', h1: `Summer internships ${yr}: UK finance opening dates and deadlines`,
      title: `Summer internships ${yr}: UK finance opening dates and deadlines | Veleta Finance`,
      desc: `Opening dates and deadlines for UK finance summer internships at banks, boutiques, asset managers, hedge funds and trading firms. Updated every week.`,
      dek: 'Summer internships are the main route into a graduate job in finance. Here is every UK programme we track, sorted by what is open now, what opens next and what has closed for this cycle.',
      faq: [
        ['When do finance summer internships open in the UK?', 'Most open between July and October of the year before the internship, and trading firms and some hedge funds open even earlier. Many review applications on a rolling basis, so the earliest applicants have the best chance.'],
        ['Who can apply to a summer internship?', 'Most are for penultimate-year students, meaning the year before your final year. Some firms also run programmes for first-years, which are marked on each page.'],
        ['What is the application process like?', 'It usually starts with an online application and a test or video interview, followed by interviews and often an assessment centre. The exact steps vary by firm.'],
        ['What if I miss the deadline?', 'Look at off-cycle roles, smaller boutiques that recruit later, and spring weeks if you are eligible, and add next year’s opening date to your calendar from the programme page.']
      ]
    }
  };
  for (const kind of ['spring', 'summer']) {
    const c = L[kind], r = rows.filter(z => z.x.p === kind);
    const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / ${kind === 'spring' ? 'Spring weeks' : 'Summer internships'}</nav>
<h1>${c.h1}</h1>
<p class="dek">${c.dek}</p>
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/${kind === 'spring' ? 'summer-internships' : 'spring-weeks'}/">${kind === 'spring' ? 'Summer internships' : 'Spring weeks'}</a></div>
${shareHtml(c.url, c.h1)}
${groupList(r, 'open', 'Open now', byOpen)}
${groupList(r, 'soon', 'Opening soon', bySoon)}
${groupList(r, 'closed', 'Closed for this cycle', byNext)}
${faqHtml(c.faq)}
<p class="muted small disc">Dates are checked every week, and those marked ~ are estimates based on last year. Always confirm on the firm’s own careers site.</p>
</div>`;
    write(c.url.slice(1) + 'index.html', page({ title: c.title, desc: c.desc, url: c.url, body, ld: [faqLd(c.faq), crumbLd([['Careers', '/#careers'], [kind === 'spring' ? 'Spring weeks' : 'Summer internships', c.url]])] }));
  }
  return ['/spring-weeks/', '/summer-internships/'];
}

/* ---------- one page per firm ---------- */
function firmPages(rows) {
  const firms = [...new Set(rows.map(r => r.x.f))].sort((a, b) => a.localeCompare(b));
  for (const f of firms) {
    const r = rows.filter(z => z.x.f === f), secs = [...new Set(r.map(z => SEC[z.x.s]))].join(', ');
    const url = `/firms/${firmSlug(f)}/`, nOpen = r.filter(z => z.ph.col === 'open').length, nSoon = r.filter(z => z.ph.col === 'soon').length;
    const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/firms/">Firms</a> / ${esc(f)}</nav>
<p class="kicker">${secs}</p>
<h1>${esc(f)} internships and spring weeks in the UK</h1>
<p class="dek">Every ${esc(f)} summer internship and spring week we track, with opening dates, deadlines and links to apply. ${nOpen ? `${nOpen} open now.` : nSoon ? `${nSoon} opening soon.` : 'All closed for this cycle.'}</p>
${groupList(r, 'open', 'Open now', byOpen)}
${groupList(r, 'soon', 'Opening soon', bySoon)}
${groupList(r, 'closed', 'Closed for this cycle', byNext)}
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/firms/">All firms</a></div>
</div>`;
    write(url.slice(1) + 'index.html', page({ title: `${f} internships and spring weeks (UK): dates and deadlines | Veleta Finance`, desc: `${f} UK summer internship and spring week opening dates, deadlines and how to apply. Updated every week.`, url, body, ld: [crumbLd([['Careers', '/#careers'], ['Firms', '/firms/'], [f, url]])] }));
  }
  const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / Firms</nav>
<h1>Finance firms hiring interns in the UK</h1>
<p class="dek">${firms.length} banks, boutiques, asset managers, hedge funds and trading firms with UK summer internships or spring weeks.</p>
<ul class="flist">${firms.map(f => { const r = rows.filter(z => z.x.f === f); return `<li><a href="/firms/${firmSlug(f)}/"><b>${esc(f)}</b><span>${[...new Set(r.map(z => SEC[z.x.s]))].join(', ')} · ${r.length} programme${r.length > 1 ? 's' : ''}</span></a></li>`; }).join('')}</ul>
</div>`;
  write('firms/index.html', page({ title: 'Finance firms with UK internships and spring weeks | Veleta Finance', desc: `${firms.length} UK finance firms with summer internships and spring weeks, with opening dates and deadlines for each.`, url: '/firms/', body }));
  return ['/firms/'].concat(firms.map(f => `/firms/${firmSlug(f)}/`));
}

/* ---------- one page per topic ---------- */
function topicPages() {
  const urls = [];
  for (const [id, name] of Object.entries(CATS)) {
    const l = A.filter(a => a.cat === id); if (!l.length) continue;
    const url = `/topics/${id}/`; urls.push(url);
    const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#${id === 'careers' ? 'careers' : 'invest'}">${id === 'careers' ? 'Careers' : 'Invest'}</a> / ${name}</nav>
<h1>${name}</h1>
<p class="dek">${l.length} articles from Veleta Finance on ${name.toLowerCase()}, newest first.</p>
<ul class="alist">${l.map(m => `<li><a href="/articles/${m.id}/"><b>${m.title}</b><span>${m.dek}</span></a></li>`).join('')}</ul>
${id === 'careers' ? '<div class="cta"><a class="btn" href="/internships/">See UK internship opening dates</a></div>' : ''}
</div>`;
    write(url.slice(1) + 'index.html', page({ title: `${name}: articles and guides | Veleta Finance`, desc: `${l.length} clear, practical articles on ${name.toLowerCase()} from Veleta Finance.`, url, body, ld: [crumbLd([[name, url]])] }));
  }
  return urls;
}

/* ---------- run ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of ['index.html', 'articles.js', 'internships.js', 'CNAME'].filter(f => fs.existsSync(path.join(ROOT, f)))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
const rows = internshipPages();
articlePages();
const extra = [].concat(landingPages(rows), firmPages(rows), topicPages());
const urls = ['/', '/internships/'].concat(extra, IN.map(x => `/internships/${x.id}/`), A.map(a => `/articles/${a.id}/`));
const lastmod = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${urls.length} pages into dist/ (${IN.length} internships, ${A.length} articles).`);
