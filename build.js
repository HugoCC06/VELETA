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
for (const f of ['articles.js', 'internships.js', 'interview.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const A = ctx.window.VELETA_ARTICLES.slice().sort((x, y) => y.date.localeCompare(x.date));
const IN = ctx.window.VELETA_INTERNSHIPS;
const CHECKED = ctx.window.VELETA_CHECKED;
const IQ = ctx.window.VELETA_IQ || [], IQC = ctx.window.VELETA_IQ_CATS || [];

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
const pos = n => /s$/i.test(n) ? n + '’' : n + '’s';
const ORG_LD = { '@context': 'https://schema.org', '@type': 'Organization', name: 'Veleta Finance', url: SITE, logo: SITE + '/assets/og.png', description: 'Independent UK finance education site with a free, weekly-checked tracker of finance spring weeks and summer internships.' };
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
function page({ title, desc, url, body, type = 'website', ld = [], img = '' }) {
  const ogImg = img && fs.existsSync(path.join(ROOT, img)) ? SITE + '/' + img : SITE + '/assets/og.png';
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
<meta property="og:image" content="${ogImg}">
<link rel="alternate" type="application/rss+xml" title="Veleta Finance" href="/feed.xml">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/page.css">
<link rel="stylesheet" href="/assets/v2.css">
${[ORG_LD].concat(ld).map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "ce3d54d99c8649e2a09f30cc41e08d18"}'></script></head>
<body>
<header class="mast"><div class="wrap mrow">
<a class="logo" href="/" aria-label="Veleta Finance home"><span class="tab"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 22V6M5 9h14M14 9l5-3M5 9l3 3"/><circle cx="12" cy="4" r="1.6" fill="#fff" stroke="none"/></svg></span>Veleta<em>&nbsp;Finance</em></a>
<nav class="sect" aria-label="Sections"><a href="/#invest">Invest</a><a href="/#careers">Careers</a></nav>
</div></header>
<main>${body}<div class="wrap narrow"><section class="nlbox" aria-label="Email sign-up"><h2>Never miss an opening date</h2><p>Get an email when UK spring weeks and internships open, plus The Vane, our short Sunday letter. Free, unsubscribe any time.</p><form class="nlf" novalidate><label class="vh" for="nlx">Email address</label><input id="nlx" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Sign up</button></form><p class="st" role="status" aria-live="polite"></p></section></div></main>
<script>document.addEventListener('submit',function(e){var f=e.target.closest('.nlf');if(!f)return;e.preventDefault();var st=f.parentElement.querySelector('.st'),em=f.querySelector('input').value.trim();if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(em)){st.textContent='Please enter a valid email address.';return}var b=new URLSearchParams({'entry.1299758212':em,'entry.1040740538':'alerts,vane | '+location.pathname});st.textContent='Signing you up…';fetch('https://docs.google.com/forms/d/e/1FAIpQLSfFihjIVIQbMgp56ZvN_vxvg6BE-Hj_ReKJMCPJtz5Xh5VHug/formResponse',{method:'POST',mode:'no-cors',body:b}).then(function(){f.reset();st.textContent="You're on the list. Look out for the first email."}).catch(function(){st.textContent='Something went wrong. Please try again in a minute.'})});</script>
<footer class="foot"><div class="wrap"><div class="fgrid">
<div><b class="flogo">Veleta Finance</b><p>Independent writing on markets, companies, venture and the finance career. Education, never financial advice.</p></div>
<div><h4>Invest</h4><a href="/topics/investing/">Investing</a><a href="/topics/stocks/">Stocks</a><a href="/topics/etfs/">ETFs</a><a href="/topics/dividends/">Dividends</a><a href="/#tools">Calculators</a></div>
<div><h4>Careers</h4><a href="/this-week/">Opening this week</a><a href="/spring-weeks/">Spring weeks</a><a href="/summer-internships/">Summer internships</a><a href="/internships/">All internships</a><a href="/#internships">Internship board</a><a href="/#outreach">Outreach tracker</a><a href="/insights/when-finance-internships-open/">When internships open</a><a href="/interview-questions/">Interview questions</a><a href="/topics/careers/">Career articles</a><a href="/about/methodology/">How we check dates</a></div>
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
function answerText(x, ph) { /* one plain sentence that AI tools and search snippets can quote */
  const k = kindName(x), who = x.p === 'spring' ? 'first-year students (or second-years on four-year degrees)' : x.y ? 'penultimate-year students, and first-years can also apply' : 'penultimate-year students';
  let when;
  if (ph.col === 'soon') when = `${ph.est ? 'is expected to open around' : 'opens on'} ${fmt(ph.d)}${x.l ? ` (last cycle it opened on ${fmt(pd(x.l))})` : ''}`;
  else if (ph.col === 'open') when = `is open now${ph.d ? ` and closes on ${fmt(ph.d)}` : ', with no published closing date, so apply early'}`;
  else when = `is closed for this cycle; the next round is expected to open around ${fmt(ph.next, { day: undefined })}`;
  return `The ${x.f} ${k} (${x.n}) ${when}. It is aimed at ${who}${x.d ? `, specifically ${x.d} applicants` : ''}. Applications are made on ${pos(x.f)} own careers site. Last checked by Veleta Finance on ${fmt(pd(CHECKED))}.`;
}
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
    let body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/${x.p === 'summer' ? 'summer-internships' : 'spring-weeks'}/">${x.p === 'summer' ? 'Summer internships' : 'Spring weeks'}</a> / <a href="/firms/${firmSlug(x.f)}/">${esc(x.f)}</a></nav>
<p class="kicker">${x.p === 'summer' ? 'Summer internship' : 'Spring week'} · ${SEC[x.s]}</p>
<h1>${esc(name)}</h1>
<p class="dek">When the ${esc(x.f)} ${kind} opens and closes, who it is for, and where to apply.</p>
<div class="status">${statusHtml(x, ph)}</div>
<p class="answer"><b>Short answer:</b> ${esc(answerText(x, ph))}</p>
<table class="facts">
<tr><th>Firm</th><td>${esc(x.f)}</td></tr>
<tr><th>Programme</th><td>${esc(x.n)}</td></tr>
<tr><th>Type</th><td>${x.p === 'summer' ? 'Summer internship' : 'Spring week / insight programme'}</td></tr>
<tr><th>Sector</th><td>${SEC[x.s]}</td></tr>
<tr><th>Applications open${x.e ? ' (estimate)' : ''}</th><td>${fmt(pd(x.o))}${x.e ? ' <span class="muted">based on last year’s date</span>' : ''}</td></tr>
<tr><th>Closing date</th><td>${closes}</td></tr>
<tr><th>First-year students</th><td>${x.p === 'spring' ? 'Usually the main audience' : x.y ? 'Can apply' : 'Usually penultimate year only'}</td></tr>
${x.l ? `<tr><th>Opened last cycle</th><td>${fmt(pd(x.l))}</td></tr>` : ''}
${x.d ? `<tr><th>Eligibility</th><td>Aimed at ${esc(x.d)} applicants</td></tr>` : ''}
<tr><th>Where the link goes</th><td>${x.k === 'apply' ? 'Straight to the application page' : 'To ' + esc(pos(x.f)) + ' student careers page, where this programme is listed'}</td></tr>
<tr><th>Last checked</th><td>${fmt(pd(CHECKED))}</td></tr>
</table>
<div class="cta">${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${x.k === 'apply' ? 'Apply on ' + esc(pos(x.f)) + ' site ↗' : 'Go to ' + esc(pos(x.f)) + ' careers page ↗'}</a>` : `<a class="btn" href="https://www.google.com/search?q=${encodeURIComponent(x.f + ' ' + x.n + ' UK')}" target="_blank" rel="noopener">Find the application ↗</a>`}${ph.col === 'soon' ? `<a class="btn ghost" href="/internships/${x.id}/opens.ics" download>Add opening date to calendar</a>` : ''}<a class="btn ghost" href="/#internships">Open the live board</a></div>
${shareHtml(`/internships/${x.id}/`, `${x.f} ${kind}: ${ph.col === 'soon' ? (ph.est ? 'likely opens ' : 'opens ') + fmt(ph.d) : ph.col === 'open' ? 'applications are open' : 'dates and next round'}`)}
<p class="muted small">Dates change every year and rolling programmes can fill early. Always confirm on ${esc(pos(x.f))} own careers site.</p>
<div class="prose">${PREP[x.p]}</div>
${others.length ? `<h2 class="sub">Other programmes at ${esc(x.f)}</h2><ul class="plist">${others.map(r => li(r)).join('')}</ul>` : ''}
${soon.length ? `<h2 class="sub">Other ${x.p === 'summer' ? 'summer internships' : 'spring weeks'} opening soon</h2><ul class="plist">${soon.map(r => li(r)).join('')}</ul>` : ''}
</div>`;
    const qa = [
      [`When does the ${x.f} ${kind} open?`, ph.col === 'soon' ? `${ph.est ? 'It is expected to open around' : 'It opens on'} ${fmt(ph.d)}.${x.l ? ' Last cycle it opened on ' + fmt(pd(x.l)) + '.' : ''}` : ph.col === 'open' ? 'Applications are open now.' : `It is closed for this cycle. The next round is expected around ${fmt(ph.next, { day: undefined })}.`],
      [`What is the deadline for the ${x.f} ${kind}?`, x.c === 'ongoing' ? 'The firm lists it as ongoing, and many firms review applications as they arrive, so apply early.' : x.c ? `The published closing date is ${fmt(pd(x.c))}. Places can fill before then because many firms recruit on a rolling basis.` : 'No closing date is published. Many firms recruit on a rolling basis, so apply as early as possible.'],
      [`Who can apply to the ${x.f} ${kind}?`, (x.p === 'spring' ? 'It is aimed at first-year undergraduates (or second-years on four-year degrees).' : x.y ? 'It is aimed at penultimate-year students, and first-years can also apply.' : 'It is aimed at penultimate-year undergraduates.') + (x.d ? ` It is a programme for ${x.d} applicants.` : '')],
      [`How do I apply to the ${x.f} ${kind}?`, x.k === 'apply' ? `Apply directly on ${pos(x.f)} application page, linked from Veleta Finance’s page for this programme.` : `Apply through ${pos(x.f)} student careers page, where this programme is listed.`]
    ];
    body = body.replace('<div class="prose">', `<h2 class="sub">Quick answers</h2><dl class="qa">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>\n<div class="prose">`);
    if (ph.col === 'soon') write(`internships/${x.id}/opens.ics`, ics(x, ph.d));
    write(`internships/${x.id}/index.html`, page({
      ld: [crumbLd([['Careers', '/#careers'], [x.p === 'summer' ? 'Summer internships' : 'Spring weeks', x.p === 'summer' ? '/summer-internships/' : '/spring-weeks/'], [x.f, `/firms/${firmSlug(x.f)}/`], [name, `/internships/${x.id}/`]]), faqLd(qa)],
      img: `assets/og/p/${x.id}.jpg`,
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
    write(`articles/${a.id}/index.html`, page({ title: `${strip(a.title)} | Veleta Finance`, desc: strip(a.dek), url: `/articles/${a.id}/`, body, type: 'article', ld, img: `assets/og/a/${a.id}.jpg` }));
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
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/this-week/">Opening this week</a><a class="btn ghost" href="/${kind === 'spring' ? 'summer-internships' : 'spring-weeks'}/">${kind === 'spring' ? 'Summer internships' : 'Spring weeks'}</a></div>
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
function firmAnswer(f, r) {
  const sp = r.filter(z => z.x.p === 'spring'), su = r.filter(z => z.x.p === 'summer');
  const desc = l => { const nxt = l.filter(z => z.ph.col === 'soon').sort(bySoon)[0], op = l.filter(z => z.ph.col === 'open'); return op.length ? `${op.length} open now` : nxt ? `the next expected to open ${nxt.ph.est ? 'around ' : 'on '}${fmt(nxt.ph.d)}` : 'all closed for this cycle'; };
  const parts = [];
  if (sp.length) parts.push(`${sp.length} spring week${sp.length > 1 ? 's' : ''} (${desc(sp)})`);
  if (su.length) parts.push(`${su.length} summer internship${su.length > 1 ? 's' : ''} (${desc(su)})`);
  return `Veleta Finance tracks ${parts.join(' and ')} at ${f} in the UK. Dates were last checked on ${fmt(pd(CHECKED))}.`;
}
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
<p class="answer"><b>Short answer:</b> ${esc(firmAnswer(f, r))}</p>
${groupList(r, 'open', 'Open now', byOpen)}
${groupList(r, 'soon', 'Opening soon', bySoon)}
${groupList(r, 'closed', 'Closed for this cycle', byNext)}
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/firms/">All firms</a></div>
</div>`;
    const fq = [[`Does ${f} offer spring weeks or internships in the UK?`, firmAnswer(f, r)]].concat(r.slice(0, 6).map(z => [`When does the ${f} ${z.x.n} open?`, strip(answerText(z.x, z.ph))]));
    write(url.slice(1) + 'index.html', page({ img: `assets/og/f/${firmSlug(f)}.jpg`, title: `${f} internships and spring weeks (UK): dates and deadlines | Veleta Finance`, desc: `${f} UK summer internship and spring week opening dates, deadlines and how to apply. Updated every week.`, url, body, ld: [crumbLd([['Careers', '/#careers'], ['Firms', '/firms/'], [f, url]]), faqLd(fq)] }));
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

/* ---------- this week: rebuilt every day ---------- */
function thisWeekPage(rows) {
  const t = today(), in7 = new Date(t.getTime() + 7 * DAY), in30 = new Date(t.getTime() + 30 * DAY);
  const opening = rows.filter(r => r.ph.col === 'soon' && r.ph.d <= in7).sort(bySoon);
  const closing = rows.filter(r => r.ph.col === 'open' && r.ph.d && r.ph.d <= in7).sort(byOpen);
  const justOpened = rows.filter(r => r.ph.col === 'open' && (t - pd(r.x.o)) / DAY <= 7).sort((a, b) => pd(b.x.o) - pd(a.x.o));
  const later = rows.filter(r => r.ph.col === 'soon' && r.ph.d > in7 && r.ph.d <= in30).sort(bySoon);
  const sec = (title, l, empty) => `<h2 class="sub">${title} <span class="muted">${l.length}</span></h2>${l.length ? `<ul class="plist">${l.map(r => li(r)).join('')}</ul>` : `<p class="muted">${empty}</p>`}`;
  const wk = `${fmt(t, { year: undefined })} to ${fmt(in7, { year: undefined })}`;
  const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / This week</nav>
<h1>Finance internships and spring weeks opening this week</h1>
<p class="dek">What opens, closes and has just opened at UK banks, boutiques, asset managers, hedge funds and trading firms between ${fmt(t, { year: undefined })} and ${fmt(in7, { year: undefined })}. This page updates itself every morning.</p>
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/spring-weeks/">All spring weeks</a></div>
${shareHtml('/this-week/', `UK finance internships and spring weeks opening this week (${wk})`)}
${sec('Opening in the next 7 days', opening, 'Nothing we track is expected to open in the next seven days.')}
${sec('Closing in the next 7 days', closing, 'No published deadlines fall in the next seven days.')}
${sec('Opened in the last 7 days', justOpened, 'Nothing new opened in the last seven days.')}
${sec('Coming up in the next 30 days', later, 'Nothing else is expected in the next month.')}
<p class="muted small disc">Dates marked ~ are estimates based on last year. Always confirm on the firm’s own careers site.</p>
</div>`;
  write('this-week/index.html', page({ title: `Finance internships and spring weeks opening this week (UK) | Veleta Finance`, desc: `UK finance spring weeks and summer internships opening and closing this week, updated every morning.`, url: '/this-week/', body, ld: [crumbLd([['Careers', '/#careers'], ['This week', '/this-week/']])] }));
  return ['/this-week/'];
}

/* ---------- data piece: when programmes open, by month ---------- */
function insightPages(rows) {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const cyc = rows.filter(r => /2027/.test(r.x.n) || pd(r.x.o) < new Date(Date.UTC(2027, 0, 1)) && pd(r.x.o) >= new Date(Date.UTC(2026, 2, 1)));
  const buckets = {}; // key YYYY-MM
  for (const r of cyc) { const o = pd(r.x.o), k = `${o.getUTCFullYear()}-${String(o.getUTCMonth() + 1).padStart(2, '0')}`; (buckets[k] = buckets[k] || { summer: 0, spring: 0 })[r.x.p]++; }
  const keys = Object.keys(buckets).sort();
  const max = Math.max(...keys.map(k => buckets[k].summer + buckets[k].spring));
  const W = 720, H = 300, pad = 34, bw = (W - pad * 2) / keys.length;
  const bars = keys.map((k, i) => { const b = buckets[k], x = pad + i * bw + 6, w = bw - 12, hs = (b.summer / max) * (H - 70), hp = (b.spring / max) * (H - 70), base = H - 34;
    const [y, m] = k.split('-');
    return `<rect x="${x}" y="${base - hs}" width="${w}" height="${hs}" rx="3" fill="#2e6f8e"><title>${MON[+m - 1]} ${y}: ${b.summer} summer internships</title></rect><rect x="${x}" y="${base - hs - hp}" width="${w}" height="${hp}" rx="3" fill="#e3120b"><title>${MON[+m - 1]} ${y}: ${b.spring} spring weeks</title></rect><text x="${x + w / 2}" y="${base - hs - hp - 6}" text-anchor="middle" font-size="12" fill="currentColor">${b.summer + b.spring}</text><text x="${x + w / 2}" y="${H - 16}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">${MON[+m - 1]}</text><text x="${x + w / 2}" y="${H - 3}" text-anchor="middle" font-size="9" fill="currentColor" opacity=".5">${y.slice(2)}</text>`; }).join('');
  const chart = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Number of UK finance programmes opening each month" style="width:100%;height:auto;margin:10px 0 6px">${bars}</svg><p class="cap"><span style="color:#2e6f8e">■</span> Summer internships &nbsp; <span style="color:#e3120b">■</span> Spring weeks. Opening month of each programme in the current cycle.</p>`;
  const med = l => { const d = l.map(r => pd(r.x.o).getTime()).sort((a, b) => a - b); return d.length ? new Date(d[Math.floor(d.length / 2)]) : null; };
  const summer = cyc.filter(r => r.x.p === 'summer'), spring = cyc.filter(r => r.x.p === 'spring');
  const share = (l, a, b) => Math.round(100 * l.filter(r => { const o = pd(r.x.o); return o >= a && o < b; }).length / Math.max(1, l.length));
  const sumAugOct = share(summer, new Date(Date.UTC(2026, 7, 1)), new Date(Date.UTC(2026, 10, 1)));
  const sumBeforeAug = share(summer, new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2026, 7, 1)));
  const sprSepDec = share(spring, new Date(Date.UTC(2026, 8, 1)), new Date(Date.UTC(2027, 0, 1)));
  const sectorRows = Object.keys(SEC).map(k => { const l = summer.filter(r => r.x.s === k); const m = med(l); return l.length ? `<tr><td>${SEC[k]}</td><td class="n">${l.length}</td><td>${m ? fmt(m, { day: undefined }) : '-'}</td></tr>` : ''; }).join('');
  const earliest = summer.slice().sort((a, b) => pd(a.x.o) - pd(b.x.o)).slice(0, 5);
  const url = '/insights/when-finance-internships-open/';
  const title = 'When do UK finance internships open? We tracked ' + cyc.length + ' programmes';
  const body = `<article class="wrap narrow">
<nav class="crumbs"><a href="/topics/careers/">Careers</a> / Insights</nav>
<p class="kicker">Data</p>
<h1>${title}</h1>
<p class="dek">The opening dates of ${summer.length} summer internships and ${spring.length} spring weeks at UK banks, boutiques, asset managers, hedge funds and trading firms, month by month.</p>
<p class="meta">By Veleta Research · Updated ${fmt(pd(CHECKED))}</p>
<div class="prose">
<p>Finance recruits a year ahead, but the exact timing varies a lot by firm and by type of programme. We tracked the opening date of every programme on our <a href="/#internships">internship board</a> for the current cycle. Here is what the calendar looks like.</p>
${chart}
<h2>The key numbers</h2>
<ul><li><b>${sumAugOct}%</b> of summer internships opened between August and October.</li><li><b>${sumBeforeAug}%</b> opened before August, almost all at hedge funds, trading firms and other buy-side investors.</li><li><b>${sprSepDec}%</b> of spring weeks opened between September and December.</li></ul>
<h2>Summer internships by sector</h2>
<table><thead><tr><th>Sector</th><th class="n">Programmes</th><th>Typical opening month</th></tr></thead><tbody>${sectorRows}</tbody></table>
<p class="cap">Typical opening month is the median opening date for each sector.</p>
<h2>The earliest openers</h2>
<p>The buy side moves first: hedge funds, trading firms and private capital firms often open months before the banks. These were the earliest summer internships to open this cycle:</p>
<ul>${earliest.map(r => `<li><a href="/internships/${r.x.id}/">${esc(r.x.f)}</a>: ${fmt(pd(r.x.o))}</li>`).join('')}</ul>
<h2>What this means if you are applying</h2>
<p>Many programmes review applications as they arrive and close early, so the opening date matters more than the deadline. Have your CV ready by the summer before you apply, and add the dates you care about to your calendar from each <a href="/firms/">firm page</a>.</p>
<h2>How we collected this</h2>
<p>Opening dates come from firms’ careers pages and public trackers, and are checked every week. Where a firm had not yet announced a date, we used last year’s date as an estimate. The numbers on this page update automatically as dates are confirmed.</p>
</div>
${shareHtml(url, title)}
<div class="cta"><a class="btn" href="/this-week/">See what opens this week</a><a class="btn ghost" href="/spring-weeks/">All spring weeks</a></div>
</article>`;
  write(url.slice(1) + 'index.html', page({ title: `${title} | Veleta Finance`, desc: `${sumAugOct}% of UK finance summer internships open between August and October. Month-by-month opening dates for ${cyc.length} programmes.`, url, body, type: 'article', ld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: title, datePublished: CHECKED, dateModified: CHECKED, author: { '@type': 'Organization', name: 'Veleta Finance' }, publisher: { '@type': 'Organization', name: 'Veleta Finance' } }] }));
  return [url];
}

/* ---------- RSS feed and llms.txt ---------- */
function calendarFeeds() { /* subscribable feeds: every opening (and deadline) in the next year */
  const t = new Date(new Date().toISOString().slice(0, 10)), ymd = dt => dt.toISOString().slice(0, 10).replace(/-/g, '');
  const tx = v => String(v).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
  const fold = l => { const o = []; while (l.length > 74) { o.push(l.slice(0, 74)); l = ' ' + l.slice(74); } o.push(l); return o.join('\r\n'); };
  const ev = (x, d, kind) => {
    const what = x.p === 'summer' ? 'summer internship' : 'spring week', end = new Date(d.getTime() + DAY), url = `${SITE}/internships/${x.id}/`;
    const sum = kind === 'open' ? `${x.f} ${what} opens${x.est ? ' (estimate)' : ''}` : `${x.f} ${what} closes`;
    return ['BEGIN:VEVENT', `UID:${x.id}-${kind}-${ymd(d)}@veletafinance.com`, `DTSTAMP:${ymd(t)}T000000Z`, `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(end)}`,
      `SUMMARY:${tx(sum)}`, `DESCRIPTION:${tx(x.n + '. Dates and application link: ' + url)}`, `URL:${url}`,
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${tx(kind === 'open' ? x.f + ' applications open tomorrow' : x.f + ' applications close tomorrow')}`, 'END:VALARM', 'END:VEVENT'].map(fold).join('\r\n');
  };
  const build = (list, name) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Veleta Finance//Internships//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${name}`, 'X-WR-TIMEZONE:Europe/London', 'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D'].concat(list.flatMap(x => {
      const ph = phase(x, t), out = [];
      if (ph.col === 'soon') out.push(ev(Object.assign({}, x, { est: ph.est }), ph.d, 'open'));
      else if (ph.col === 'closed') out.push(ev(Object.assign({}, x, { est: 1 }), ph.next, 'open'));
      else if (ph.d) out.push(ev(x, ph.d, 'close'));
      return out;
    }), ['END:VCALENDAR']).join('\r\n') + '\r\n';
  write('calendar/all.ics', build(IN, 'UK finance internships · Veleta'));
  write('calendar/spring.ics', build(IN.filter(x => x.p === 'spring'), 'UK spring weeks · Veleta'));
  write('calendar/summer.ics', build(IN.filter(x => x.p === 'summer'), 'UK summer internships · Veleta'));
}

function dataFiles() { /* open data: easy for AI tools, journalists and other sites to cite */
  const t = today();
  const rows = IN.map(x => { const ph = phase(x, t); return {
    firm: x.f, programme: x.n, type: x.p === 'summer' ? 'Summer internship' : 'Spring week', sector: SEC[x.s],
    status: ph.col === 'soon' ? 'Opening soon' : ph.col === 'open' ? 'Open' : 'Closed',
    opens: ph.col === 'soon' ? ph.d.toISOString().slice(0, 10) : x.o, opens_is_estimate: !!(ph.col === 'soon' ? ph.est : x.e),
    closes: x.c || '', opened_last_cycle: x.l || '', first_years: x.p === 'spring' || !!x.y, eligibility: x.d || '',
    page: `${SITE}/internships/${x.id}/`, apply_link: x.u || '' }; });
  write('data/internships.json', JSON.stringify({ source: 'Veleta Finance', url: SITE + '/internships/', checked: CHECKED, licence: 'Free to use with a link to veletafinance.com', count: rows.length, programmes: rows }, null, 1));
  const cols = Object.keys(rows[0]), q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  write('data/internships.csv', [cols.join(',')].concat(rows.map(r => cols.map(c => q(r[c])).join(','))).join('\n') + '\n');
  const line = r => `- ${r.firm}: ${r.programme} (${r.type}, ${r.sector}). Status: ${r.status}. Opens: ${r.opens}${r.opens_is_estimate ? ' (estimate)' : ''}. Closes: ${r.closes || 'not published'}.${r.eligibility ? ' For ' + r.eligibility + ' applicants.' : ''} ${r.page}`;
  write('llms-full.txt', `# Veleta Finance: UK finance spring weeks and summer internships\n\n> Full list of the ${rows.length} UK finance programmes Veleta Finance tracks, with opening dates and deadlines. Last checked ${CHECKED}. Dates marked estimate are based on the previous cycle. Data also available as JSON (${SITE}/data/internships.json) and CSV (${SITE}/data/internships.csv).\n\n## Spring weeks\n${rows.filter(r => r.type === 'Spring week').map(line).join('\n')}\n\n## Summer internships\n${rows.filter(r => r.type !== 'Spring week').map(line).join('\n')}\n\n## Interview questions\n${IQ.map(x => `- ${strip(x.q)}`).join('\n')}\n`);
  const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / How we check the data</nav>
<h1>How Veleta Finance checks internship dates</h1>
<p class="dek">Where our spring week and summer internship dates come from, how often we check them, and how to use the data.</p>
<div class="prose">
<p>Veleta Finance tracks ${rows.length} UK finance spring weeks and summer internships at banks, boutiques, asset managers, hedge funds and trading firms. The list was last checked on ${fmt(pd(CHECKED))}.</p>
<h2>How we check</h2>
<p>Every week we review each programme against the firm’s own careers site and public listings. We record when applications open, when they close, who can apply, and a link to the application page or, where a firm does not publish a direct link, its student careers page.</p>
<h2>Estimated dates</h2>
<p>When a firm has not announced this year’s opening date, we estimate it from the date it opened in the previous cycle and mark it clearly as an estimate. Firms often open within a week or two of the previous year’s date.</p>
<h2>Use the data</h2>
<p>The full list is free to use with a link back to veletafinance.com. Download it as <a href="/data/internships.csv">CSV</a> or <a href="/data/internships.json">JSON</a>, or subscribe to the <a href="/calendar/all.ics">calendar feed</a>.</p>
<h2>Corrections</h2>
<p>If a date or link is wrong, tell us through the <a href="/#contact">contact page</a> and we will fix it in the next update.</p>
</div></div>`;
  write('about/methodology/index.html', page({ title: 'How we check internship dates | Veleta Finance', desc: `How Veleta Finance checks opening dates and deadlines for ${rows.length} UK finance spring weeks and internships every week, and how to download the data.`, url: '/about/methodology/', body, ld: [crumbLd([['Careers', '/#careers'], ['How we check the data', '/about/methodology/']])] }));
}

function feeds() {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const items = A.slice(0, 30).map(a => `<item><title>${x(strip(a.title))}</title><link>${SITE}/articles/${a.id}/</link><guid>${SITE}/articles/${a.id}/</guid><pubDate>${pd(a.date).toUTCString()}</pubDate><description>${x(strip(a.dek))}</description></item>`).join('\n');
  write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Veleta Finance</title><link>${SITE}/</link><description>Investing explained clearly, plus UK finance internship and spring week dates.</description><language>en-gb</language>\n${items}\n</channel></rss>\n`);
  write('llms.txt', `# Veleta Finance\n\n> Independent finance education site with a free tracker of UK finance summer internships and spring weeks (opening dates, deadlines, links to apply), updated weekly.\n\n## Careers\n- [Spring weeks](${SITE}/spring-weeks/): every UK finance spring week we track, open now / opening soon / closed\n- [Summer internships](${SITE}/summer-internships/): UK finance summer internships with opening dates and deadlines\n- [This week](${SITE}/this-week/): programmes opening and closing in the next 7 days\n- [Firms](${SITE}/firms/): one page per firm\n- [When internships open](${SITE}/insights/when-finance-internships-open/): month-by-month data\n- [Interview questions](${SITE}/interview-questions/): finance interview questions with model answers\n- [How we check the data](${SITE}/about/methodology/): sources and update schedule\n\n## Data\n- [Full programme list](${SITE}/llms-full.txt): every programme with dates, in plain text\n- [JSON](${SITE}/data/internships.json) and [CSV](${SITE}/data/internships.csv): free to use with a link back\n\n## Articles\n${A.slice(0, 40).map(a => `- [${strip(a.title)}](${SITE}/articles/${a.id}/): ${strip(a.dek)}`).join('\n')}\n`);
}


/* ---------- interview question bank ---------- */
function interviewPages() {
  const lvl = ['', 'Basic', 'Intermediate', 'Hard'];
  const qHtml = (x, i) => `<details class="iq" data-c="${x.c}" data-l="${x.l}"><summary><span class="iqn">${String(i + 1).padStart(2, '0')}</span><span class="iqq">${esc(x.q)}</span><span class="iql l${x.l}">${lvl[x.l]}</span></summary><div class="iqa">${x.a}</div></details>`;
  const faq = list => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: list.map(x => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: strip(x.a) } })) });
  const practice = `<section class="drill" id="drill" hidden><div class="dcard"><p class="dmeta"></p><h2 class="dq"></h2><div class="da" hidden></div><div class="dbtn"><button type="button" class="btn" data-a="show">Show answer</button><button type="button" class="btn ghost" data-a="next">Next question</button></div><p class="dprog"></p></div></section>
<script>document.addEventListener('DOMContentLoaded',function(){const all=[...document.querySelectorAll('details.iq')];let pool=all,i=0;const d=document.getElementById('drill');if(!d)return;const q=d.querySelector('.dq'),a=d.querySelector('.da'),m=d.querySelector('.dmeta'),pr=d.querySelector('.dprog');
function shuffle(x){x=x.slice();for(let k=x.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[x[k],x[j]]=[x[j],x[k]]}return x}
function show(){const e=pool[i];q.textContent=e.querySelector('.iqq').textContent;a.innerHTML=e.querySelector('.iqa').innerHTML;a.hidden=true;m.textContent=(e.closest('[data-cat]')||{dataset:{}}).dataset.cat||e.querySelector('.iql').textContent;pr.textContent='Question '+(i+1)+' of '+pool.length}
document.querySelectorAll('[data-drill]').forEach(b=>b.addEventListener('click',()=>{const c=b.dataset.drill;pool=shuffle(c==='all'?all:all.filter(e=>e.dataset.c===c));i=0;d.hidden=false;show();d.scrollIntoView({behavior:'smooth',block:'start'})}));
d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='show')a.hidden=false;else{i=(i+1)%pool.length;show()}});});</script>`;
  const catBlock = c => { const list = IQ.filter(x => x.c === c.id); return `<section class="iqs" data-cat="${esc(c.name)}" id="${c.id}"><div class="iqh"><h2><a href="/interview-questions/${c.id}/">${esc(c.name)}</a> <span class="muted">${list.length}</span></h2><button type="button" class="btn ghost sm" data-drill="${c.id}">Practise these</button></div><p class="muted">${esc(c.d)}</p>${list.map(qHtml).join('')}</section>`; };
  const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / Interview questions</nav>
<p class="kicker">Careers · Interview prep</p>
<h1>Finance interview questions and answers</h1>
<p class="dek">${IQ.length} questions that come up in investment banking, markets, asset management and private equity interviews, with clear model answers. Read them, or switch to practice mode and test yourself one card at a time.</p>
<div class="cta"><button type="button" class="btn" data-drill="all">Start practice mode</button><a class="btn ghost" href="/#internships">See which programmes are open</a></div>
<nav class="iqnav">${IQC.map(c => `<a href="#${c.id}">${esc(c.name)}</a>`).join('')}</nav>
${practice}
${IQC.map(catBlock).join('')}
<p class="muted small">Model answers are a starting point. Interviewers want to hear your own reasoning, so practise saying answers out loud in your own words.</p>
${shareHtml('/interview-questions/', 'Finance interview questions with model answers, plus a practice mode')}
</div>`;
  write('interview-questions/index.html', page({ title: `Finance interview questions and answers (${IQ.length} questions) | Veleta Finance`, desc: `${IQ.length} investment banking, markets, asset management and private equity interview questions with model answers and a free practice mode.`, url: '/interview-questions/', body, ld: [faq(IQ)] }));
  const out = ['/interview-questions/'];
  for (const c of IQC) {
    const list = IQ.filter(x => x.c === c.id);
    const b = `<div class="wrap narrow"><nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/interview-questions/">Interview questions</a> / ${esc(c.name)}</nav>
<p class="kicker">Interview prep</p><h1>${esc(c.name)} interview questions</h1><p class="dek">${esc(c.d)}</p>
<div class="cta"><button type="button" class="btn" data-drill="${c.id}">Practise these</button><a class="btn ghost" href="/interview-questions/">All ${IQ.length} questions</a></div>
${practice}<section class="iqs" data-cat="${esc(c.name)}">${list.map(qHtml).join('')}</section>
<h2 class="sub">More question sets</h2><ul class="plist">${IQC.filter(o => o !== c).map(o => `<li><a href="/interview-questions/${o.id}/"><span class="pw open">${IQ.filter(x => x.c === o.id).length} Qs</span><span><b>${esc(o.name)}</b> ${esc(o.d)}</span></a></li>`).join('')}</ul></div>`;
    write(`interview-questions/${c.id}/index.html`, page({ title: `${c.name} interview questions and answers | Veleta Finance`, desc: `${list.length} ${c.name.toLowerCase()} interview questions with model answers. ${c.d}`, url: `/interview-questions/${c.id}/`, body: b, ld: [faq(list)] }));
    out.push(`/interview-questions/${c.id}/`);
  }
  return out;
}


/* ---------- redirects for programme pages that were renamed (keeps old links and Google results working) ---------- */
function redirectPages() {
  const f = path.join(ROOT, 'redirects.json');
  if (!fs.existsSync(f)) return;
  const R = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [oldId, to] of Object.entries(R)) {
    if (IN.some(x => x.id === oldId)) continue;
    write(`internships/${oldId}/index.html`, `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><title>Moved | Veleta Finance</title><link rel="canonical" href="${SITE}${to}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${to}"><script>location.replace(${JSON.stringify(to)})</script></head><body><p>This page has moved to <a href="${to}">${SITE}${to}</a>.</p></body></html>`);
  }
}

/* ---------- IndexNow key (lets Bing and others be told about new pages) ---------- */
const INDEXNOW_KEY = 'a7c3e9f15b2d4c86b0e4f9a1d3c5e7b2';

/* ---------- run ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of ['index.html', 'articles.js', 'internships.js', 'interview.js', 'CNAME'].filter(f => fs.existsSync(path.join(ROOT, f)))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
const rows = internshipPages();
articlePages();
const extra = [].concat(thisWeekPage(rows), insightPages(rows), landingPages(rows), firmPages(rows), topicPages(), interviewPages());
feeds();
dataFiles();
calendarFeeds();
redirectPages();
write(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
const urls = ['/', '/internships/', '/about/methodology/', '/paperhands/', '/payday/'].concat(extra, IN.map(x => `/internships/${x.id}/`), A.map(a => `/articles/${a.id}/`));
const lastmod = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('urls.txt', urls.map(u => SITE + u).join('\n') + '\n');
write('robots.txt', ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'CCBot'].map(b => `User-agent: ${b}\nAllow: /\n`).join('\n') + `\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${urls.length} pages into dist/ (${IN.length} internships, ${A.length} articles).`);
