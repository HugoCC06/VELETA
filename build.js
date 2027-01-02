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
const YR = (() => { const y = IN.map(x => (x.n.match(/20\d\d/) || [])[0]).filter(Boolean).sort(); return y.length ? y[Math.floor(y.length / 2)] : String(new Date().getUTCFullYear() + 1); })();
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
<script defer src='/assets/t.js'></script><script defer src='/assets/seen.js'></script><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "ce3d54d99c8649e2a09f30cc41e08d18"}'></script></head>
<body>
<header class="mast"><div class="wrap mrow">
<a class="logo" href="/" aria-label="Veleta Finance home"><span class="tab"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 22V6M5 9h14M14 9l5-3M5 9l3 3"/><circle cx="12" cy="4" r="1.6" fill="#fff" stroke="none"/></svg></span>Veleta<em>&nbsp;Finance</em></a>
<nav class="sect" aria-label="Sections"><a href="/#careers">Careers</a><a href="/#internships" class="hb">Board</a><a href="/pro/">Pro</a><a href="/#invest">Markets</a></nav>
<nav class="mlinks"><a class="pill hide" href="/#about">About</a><a class="pill hide" href="/#contact">Contact</a></nav>
</div></header>
<main>${body}<div class="wrap narrow"><section class="nlbox" aria-label="Email sign-up"><h2>Never miss an opening date</h2><p>Get an email when UK spring weeks and internships open, plus The Vane, our short Sunday letter. Free, unsubscribe any time.</p><form class="nlf" novalidate><label class="vh" for="nlx">Email address</label><input id="nlx" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Sign up</button></form><p class="st" role="status" aria-live="polite"></p></section></div></main>
<script>document.addEventListener('submit',function(e){var f=e.target.closest('.nlf');if(!f)return;e.preventDefault();var st=f.parentElement.querySelector('.st'),em=f.querySelector('input').value.trim();if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(em)){st.textContent='Please enter a valid email address.';return}var w=f.getAttribute('data-w')||'alerts,vane',ok=f.getAttribute('data-ok')||"You're on the list. Look out for the first email.";var b=new URLSearchParams({'entry.1299758212':em,'entry.1040740538':w+' | '+location.pathname});st.textContent='Signing you up…';fetch('https://docs.google.com/forms/d/e/1FAIpQLSfFihjIVIQbMgp56ZvN_vxvg6BE-Hj_ReKJMCPJtz5Xh5VHug/formResponse',{method:'POST',mode:'no-cors',body:b}).then(function(){f.reset();st.textContent=ok}).catch(function(){st.textContent='Something went wrong. Please try again in a minute.'})});</script>
<footer class="foot"><div class="wrap"><div class="fgrid">
<div><b class="flogo">Veleta Finance</b><p>Every UK finance spring week and internship, checked weekly, and the tools to get through each stage. Education, never financial advice.</p></div>
<div><h4>Careers</h4><a href="/this-week/">Opening this week</a><a href="/cv-template/">CV template</a><a href="/spring-weeks/">Spring weeks ${YR}</a><a href="/summer-internships/">Summer internships ${YR}</a><a href="/internships/diversity/">Diversity programmes</a><a href="/internships/">All internships</a><a href="/#internships">Internship board</a><a href="/#outreach">Outreach tracker</a><a href="/insights/when-finance-internships-open/">When internships open</a><a href="/interview-questions/">Interview questions</a><a href="/practice/">Test practice</a><a href="/pro/">Veleta Pro</a><a href="/cv-checker/">CV checker</a><a href="/compare/">Compare firms</a><a href="/embed/">Free widget</a><a href="/topics/careers/">Career articles</a><a href="/about/methodology/">How we check dates</a></div>
<div><h4>Markets</h4><a href="/topics/investing/">Investing</a><a href="/topics/stocks/">Stocks</a><a href="/topics/etfs/">ETFs</a><a href="/topics/dividends/">Dividends</a><a href="/#tools">Calculators</a></div>
<div><h4>Veleta</h4><a href="/#all">All articles</a><a href="/#about">About</a><a href="/#contact">Contact</a></div>
</div><p class="fine">© ${new Date().getFullYear()} Veleta Finance. Content is for education only and is not investment advice.</p></div></footer>
</body>
</html>`;
}

/* ---------- Pro call-out, shown on programme and firm pages ---------- */
const proBox = who => `<aside class="probox"><p class="kicker">Next step</p><h2>Get past the online test${who ? ' for ' + esc(who) : ''}</h2><p>Most applicants are rejected at the online test, before anyone reads their CV. Practise the numerical, verbal, situational judgement and mental maths tests banks and trading firms use, timed and with explanations.</p><div class="cta"><a class="btn" href="/practice/">Try a free test</a><a class="btn ghost" href="/pro/">See Veleta Pro</a></div></aside>`;

/* ---------- internship pages ---------- */
const kindName = x => x.p === 'summer' ? 'summer internship' : 'spring week';
const progTitle = x => (x.n.toLowerCase().includes(x.f.toLowerCase()) ? x.n : `${x.f} ${x.n}`);
const PREP = {
  summer: `<h2>How to prepare</h2>
<p>Summer internships at UK finance firms are aimed mainly at penultimate-year students, and most lead straight to graduate offers. Many firms review applications as they arrive, so places can fill well before the closing date. Have your CV, a short cover letter and your answer to “why this firm?” ready before applications open.</p>
<ul><li>Expect an online test or video interview, then interviews and often an assessment centre. <a href="/practice/">Practise the online tests free</a>.</li><li>Learn the basics: the three financial statements, how a DCF works, and one recent deal or market story you can talk about.</li><li>Reach out to analysts at the firm before you apply. A short, specific message works best.</li></ul>`,
  spring: `<h2>How to prepare</h2>
<p>Spring weeks are short insight programmes, usually for first-year students, held around the Easter break. They are one of the main routes into a summer internship the following year, and many firms review applications on a rolling basis, so apply early.</p>
<ul><li>Keep your CV to one page and lead with what you have done, not what you are like.</li><li>Expect a short online test or video interview. <a href="/practice/">Practise the online tests free</a>, and practise answering “why finance?” and “why this firm?” in under a minute.</li><li>During the week, meet as many people as you can and follow up afterwards.</li></ul>`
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
function alertBox(x, ph) {
  const firm = esc(x.f), kind = x.p === 'summer' ? 'summer internship' : 'spring week';
  const h = ph.col === 'open' ? `Remind me before ${firm} closes` : `Alert me when ${firm} opens`;
  const p = ph.col === 'open' ? `One email a few days before the ${kind} closes. Free, and you can unsubscribe any time.`
    : `One email the day the ${firm} ${kind} opens${ph.col === 'soon' && ph.d ? ' (' + (ph.est ? 'expected around ' : '') + fmt(ph.d) + ')' : ''}, plus our short Sunday deadline letter. Free, unsubscribe any time.`;
  const w = (ph.col === 'open' ? 'close:' : 'open:') + x.id;
  return `<section class="nlbox nlalert" aria-label="Email alert for this programme"><h2>${h}</h2><p>${p}</p><form class="nlf" novalidate data-w="${w}" data-ok="Done. We will email you ${ph.col === 'open' ? 'before it closes' : 'the day it opens'}."><label class="vh" for="al-${x.id}">Email address</label><input id="al-${x.id}" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">${ph.col === 'open' ? 'Remind me' : 'Alert me'}</button></form><p class="st" role="status" aria-live="polite"></p></section>`;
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
${alertBox(x, ph)}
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
${proBox(x.f)}
<div class="prose">${PREP[x.p]}</div>
<p class="small">See all <a href="/${x.p === 'summer' ? 'summer-internships' : 'spring-weeks'}/">${x.p === 'summer' ? 'UK finance summer internships' : 'UK spring weeks'} ${YR}</a> or just <a href="/${x.p === 'summer' ? 'summer-internships' : 'spring-weeks'}/${({ IB: 'investment-banking', MT: 'trading', AM: 'asset-management', HF: 'hedge-funds', PC: 'private-equity' })[x.s]}/">${SEC[x.s].toLowerCase()} ${x.p === 'summer' ? 'internships' : 'spring weeks'}</a>.</p>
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
      url: `/internships/${x.id}/`, body: body + `<div id="vprog" hidden data-id="${x.id}" data-f="${esc(x.f)}"></div>`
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
${a.cat === 'careers' ? `<div class="cta"><a class="btn" href="/internships/">See UK internship opening dates</a></div>${proBox('')}` : `<div class="cta"><a class="btn ghost" href="/#careers">Applying for finance internships? Start here</a></div>`}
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
  const out = [];
  const upd = fmt(pd(CHECKED));
  const nm = k => k === 'spring' ? 'spring weeks' : 'summer internships';
  const closingTable = (r, max) => {
    const l = r.filter(z => z.ph.col === 'open' && z.ph.d).sort(byOpen).slice(0, max);
    return l.length ? `<h2 class="sub">Closing soonest</h2><table class="facts dl"><tr><th>Programme</th><th>Closes</th></tr>${l.map(({ x, ph }) => `<tr><td><a href="/internships/${x.id}/"><b>${esc(x.f)}</b> ${esc(x.n)}</a></td><td>${fmt(ph.d, { year: undefined })}</td></tr>`).join('')}</table>` : '';
  };
  const itemLd = (r, url) => ({ '@context': 'https://schema.org', '@type': 'ItemList', name: url, itemListElement: r.slice(0, 50).map((z, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + `/internships/${z.x.id}/`, name: `${z.x.f} ${z.x.n}` })) });
  const countLine = (r, k) => { const o = r.filter(z => z.ph.col === 'open').length, s = r.filter(z => z.ph.col === 'soon').length; return `${r.length} ${nm(k)} tracked: ${o} open now, ${s} opening soon. Last checked ${upd}.`; };
  const firmsOf = (r, col, n) => [...new Set(r.filter(z => z.ph.col === col).sort(col === 'open' ? byOpen : bySoon).map(z => z.x.f))].slice(0, n);
  const SSLUG = { IB: 'investment-banking', MT: 'trading', AM: 'asset-management', HF: 'hedge-funds', PC: 'private-equity' };
  const SNAME = { IB: 'investment banking', MT: 'trading and markets', AM: 'asset management', HF: 'hedge fund', PC: 'private equity and private capital' };
  const SABOUT = {
    IB: 'Investment banking programmes cover advisory (M&A and capital raising) and often markets too. They are the most applied-for programmes in UK finance, and the big banks fill places on a rolling basis, so early applications matter most here.',
    MT: 'Trading and markets programmes sit on the sales and trading floor, at banks and at proprietary trading firms. Expect numerical and mental maths tests, and at trading firms, probability and market-making games instead of competency questions.',
    AM: 'Asset management programmes cover portfolio management, research and distribution. Asset managers tend to recruit later and in smaller numbers than banks, and many value a real interest in markets, such as a stock pitch you can talk through.',
    HF: 'Hedge fund programmes are few and very small, often a handful of places each. Several of the largest funds recruit far earlier than banks, and quantitative funds lean on coding and statistics as much as finance.',
    PC: 'Private equity and private capital programmes cover buyouts, growth investing, private credit and infrastructure. Formal programmes are rare, so the ones that exist are competitive, and modelling skills come up early in interviews.'
  };
  const GUIDE = {
    spring: `<h2 class="sub">How spring weeks work</h2><div class="prose"><p>A spring week is a paid or unpaid insight programme of one to five days, usually held around Easter. You rotate through teams, attend talks, and are often assessed on a group task or a short interview at the end.</p><p>They matter because many firms use them as the first step into their summer internship: strong attendees can be fast-tracked or offered a place for the following summer. For a first-year student, a spring week is often the easiest route into a top internship.</p><p>Most applications ask for a CV and a short form, then an online test. The tests are where most applicants drop out, so practise before you apply. Our <a href="/practice/starter/">free practice test</a> covers the numerical, logical and situational judgement questions firms use, and the <a href="/cv-checker/">CV checker</a> flags common problems in under a minute.</p></div>`,
    summer: `<h2 class="sub">How summer internships work</h2><div class="prose"><p>A summer internship in finance usually runs for eight to ten weeks between June and September, and most are for penultimate-year students. For many firms it is the main way they hire graduates: interns who do well are offered a full-time job before their final year starts.</p><p>The process normally runs from an online application to a test or video interview, then one or two rounds of interviews or an assessment centre. Banks and trading firms open first, often in the summer before, and many review applications as they arrive, so applying early matters more than applying perfectly.</p><p>The online test is where most applications end. Try our <a href="/practice/starter/">free practice test</a>, read the <a href="/interview-questions/">interview questions</a> for your firm, and run your CV through the <a href="/cv-checker/">CV checker</a> before you apply.</p></div>`
  };
  for (const kind of ['spring', 'summer']) {
    const c = L[kind], r = rows.filter(z => z.x.p === kind), K = kind === 'spring' ? 'Spring weeks' : 'Summer internships', base = kind === 'spring' ? 'spring-weeks' : 'summer-internships';
    const secs = Object.keys(SSLUG).filter(s => r.filter(z => z.x.s === s).length >= 5);
    const openF = firmsOf(r, 'open', 6), soonF = firmsOf(r, 'soon', 6);
    const faq = c.faq.concat([
      [`Which ${nm(kind)} are open now?`, `${r.filter(z => z.ph.col === 'open').length} UK finance ${nm(kind)} are open as of ${upd}${openF.length ? ', including ' + openF.join(', ') : ''}. The full list with closing dates is on this page and updates every week.`],
      [`Which ${nm(kind)} open next?`, soonF.length ? `The next to open include ${soonF.join(', ')}. Each programme page shows the expected date and lets you get an email when it opens.` : 'Most programmes for this cycle have already opened. Check the closed list for next year’s expected dates.']
    ].concat(kind === 'spring' ? [['Are spring weeks only for first years?', 'Mostly. UK spring weeks are aimed at first-year students on three-year degrees and second-years on four-year degrees. A few accept other years or are run for specific groups, which is shown on each programme page.'], ['What is a spring week?', 'A short insight programme at a bank or investment firm, usually one to five days around Easter, for first-year university students. Many lead to a fast-track or offer for the next summer’s internship.']] : [['Are there finance internships for first years?', 'Yes, but most UK summer internships are for penultimate-year students. First-years usually start with spring weeks, which are designed for them and often lead to summer offers. See our spring weeks page for every one we track.']]));
    const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / ${K}</nav>
<h1>${c.h1}</h1>
<p class="dek">${c.dek}</p>
<p class="answer"><b>${countLine(r, kind)}</b></p>
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/this-week/">Opening this week</a><a class="btn ghost" href="/${kind === 'spring' ? 'summer-internships' : 'spring-weeks'}/">${kind === 'spring' ? 'Summer internships ' + yr : 'Spring weeks ' + yr}</a></div>
<p class="small"><b>By sector:</b> ${secs.map(s => `<a href="/${base}/${SSLUG[s]}/">${SEC[s]} ${nm(kind)}</a>`).join(' · ')} · <a href="/internships/diversity/">Diversity programmes</a></p>
${shareHtml(c.url, c.h1)}
${closingTable(r, 12)}
${groupList(r, 'open', 'Open now', byOpen)}
${groupList(r, 'soon', 'Opening soon', bySoon)}
${GUIDE[kind]}
${groupList(r, 'closed', 'Closed for this cycle', byNext)}
${faqHtml(faq)}
<p class="muted small disc">Dates are checked every week, and those marked ~ are estimates based on last year. Always confirm on the firm’s own careers site.</p>
</div>`;
    const n = r.length;
    write(c.url.slice(1) + 'index.html', page({ title: `${K} ${yr}: all ${n} UK finance deadlines, updated weekly | Veleta Finance`, desc: `${countLine(r, kind)} Every UK ${nm(kind)} at banks, asset managers, hedge funds and trading firms, with opening dates, deadlines and free email alerts.`, url: c.url, body, ld: [faqLd(faq), itemLd(r, c.h1), crumbLd([['Careers', '/#careers'], [K, c.url]])] }));
    out.push(c.url);
    /* sector pages */
    for (const s of secs) {
      const rs = r.filter(z => z.x.s === s), url = `/${base}/${SSLUG[s]}/`, title = `${({ IB: 'Investment banking', MT: 'Trading', AM: 'Asset management', HF: 'Hedge fund', PC: 'Private equity' })[s]} ${nm(kind)} ${yr} (UK)`;
      const o2 = firmsOf(rs, 'open', 5), s2 = firmsOf(rs, 'soon', 5);
      const sfaq = [
        [`Which ${SNAME[s]} ${nm(kind)} are open now?`, o2.length ? `As of ${upd}: ${o2.join(', ')}${rs.filter(z => z.ph.col === 'open').length > o2.length ? ' and more' : ''}. Closing dates are listed on this page.` : `None are open as of ${upd}. The programmes opening next are listed on this page.`],
        [`When do ${SNAME[s]} ${nm(kind)} open?`, s2.length ? `The next to open are ${s2.join(', ')}. Each programme page shows the expected date and offers a free email alert.` : `Most ${SNAME[s]} ${nm(kind)} for this cycle have already opened. The closed list shows when each is expected to reopen.`],
        [`How many ${SNAME[s]} ${nm(kind)} are there in the UK?`, `Veleta Finance tracks ${rs.length} ${SNAME[s]} ${nm(kind)} at UK firms, checked every week.`]
      ];
      const sb = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="${c.url}">${K}</a> / ${SEC[s]}</nav>
<p class="kicker">${K} ${yr} · ${SEC[s]}</p>
<h1>${title}</h1>
<p class="dek">${SABOUT[s]}</p>
<p class="answer"><b>${countLine(rs, kind).replace(nm(kind), SNAME[s] + ' ' + nm(kind))}</b></p>
<div class="cta"><a class="btn" href="${c.url}">All ${nm(kind)} ${yr}</a><a class="btn ghost" href="/practice/starter/">Free practice test</a></div>
${closingTable(rs, 10)}
${groupList(rs, 'open', 'Open now', byOpen)}
${groupList(rs, 'soon', 'Opening soon', bySoon)}
${groupList(rs, 'closed', 'Closed for this cycle', byNext)}
${faqHtml(sfaq)}
<p class="small"><b>Other sectors:</b> ${secs.filter(t => t !== s).map(t => `<a href="/${base}/${SSLUG[t]}/">${SEC[t]}</a>`).join(' · ')}</p>
<p class="muted small disc">Dates are checked every week, and those marked ~ are estimates based on last year. Always confirm on the firm’s own careers site.</p>
</div>`;
      write(url.slice(1) + 'index.html', page({ title: `${title}: dates and deadlines | Veleta Finance`, desc: `${countLine(rs, kind).replace(nm(kind), SNAME[s] + ' ' + nm(kind))} Opening dates, deadlines and free email alerts.`, url, body: sb, ld: [faqLd(sfaq), itemLd(rs, title), crumbLd([['Careers', '/#careers'], [K, c.url], [SEC[s], url]])] }));
      out.push(url);
    }
  }
  /* diversity programmes */
  {
    const rd = rows.filter(z => z.x.d), url = '/internships/diversity/', title = `Diversity spring weeks and internships ${yr} (UK finance)`;
    const dfaq = [['What are diversity spring weeks?', 'Insight programmes and internships run for groups under-represented in finance, such as women, Black students and students from lower-income backgrounds. Many lead to fast-track interviews in the same way as general programmes.'], ['Can I apply to both a diversity programme and the general one?', 'Usually yes, but check each firm’s rules: some ask you to choose one route per cycle.']];
    write(url.slice(1) + 'index.html', page({ title: `${title} | Veleta Finance`, desc: `${rd.length} UK finance spring weeks and internships for women, Black, ethnic minority, LGBTQ+ and social mobility applicants, with dates and deadlines. Last checked ${upd}.`, url, ld: [faqLd(dfaq), itemLd(rd, title), crumbLd([['Careers', '/#careers'], ['Internships', '/internships/'], ['Diversity programmes', url]])], body: `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/internships/">Internships</a> / Diversity programmes</nav>
<h1>${title}</h1>
<p class="dek">Programmes run for women, Black and ethnic minority, LGBTQ+ and social mobility applicants at UK banks and investment firms. ${rd.length} tracked, last checked ${upd}.</p>
${rd.length ? `<ul class="plist">${rd.sort(byOpen).map(z => `<li><a href="/internships/${z.x.id}/"><span class="pw ${z.ph.col}">${z.ph.col}</span><span><b>${esc(z.x.f)}</b> ${esc(z.x.n)} <span class="muted">· ${esc(z.x.d)}</span></span></a></li>`).join('')}</ul>` : ''}
${faqHtml(dfaq)}
<div class="cta"><a class="btn" href="/spring-weeks/">All spring weeks ${yr}</a><a class="btn ghost" href="/summer-internships/">All summer internships ${yr}</a></div>
</div>` }));
    out.push(url);
  }
  return out;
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
<section class="nlbox nlalert" aria-label="Email alerts for ${esc(f)}"><h2>Get ${esc(f)} alerts</h2><p>One email when any ${esc(f)} spring week or internship opens, plus a reminder before it closes. Free, unsubscribe any time.</p><form class="nlf" novalidate data-w="firm:${firmSlug(f)}" data-ok="Done. We will email you when ${esc(f)} opens."><label class="vh" for="fa-${firmSlug(f)}">Email address</label><input id="fa-${firmSlug(f)}" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Alert me</button></form><p class="st" role="status" aria-live="polite"></p></section>
${groupList(r, 'open', 'Open now', byOpen)}
${groupList(r, 'soon', 'Opening soon', bySoon)}
${groupList(r, 'closed', 'Closed for this cycle', byNext)}
<div class="cta"><a class="btn" href="/#internships">Open the live board</a><a class="btn ghost" href="/firms/">All firms</a></div>
${proBox(f)}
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
  write('llms.txt', `# Veleta Finance\n\n> Independent finance education site with a free tracker of UK finance summer internships and spring weeks (opening dates, deadlines, links to apply), updated weekly.\n\n## Careers\n- [Spring weeks](${SITE}/spring-weeks/): every UK finance spring week we track, open now / opening soon / closed\n- [Summer internships](${SITE}/summer-internships/): UK finance summer internships with opening dates and deadlines\n- [This week](${SITE}/this-week/): programmes opening and closing in the next 7 days\n- [Firms](${SITE}/firms/): one page per firm\n- [When internships open](${SITE}/insights/when-finance-internships-open/): month-by-month data\n- [Interview questions](${SITE}/interview-questions/): finance interview questions with model answers\n- [Online test practice](${SITE}/practice/): numerical, verbal, critical thinking, situational judgement and mental maths practice\n- [CV checker](${SITE}/cv-checker/): free finance CV checker, runs in the browser\n- [Compare firms](${SITE}/compare/): two firms' spring weeks and internships side by side\n- [How we check the data](${SITE}/about/methodology/): sources and update schedule\n\n## Data\n- [Full programme list](${SITE}/llms-full.txt): every programme with dates, in plain text\n- [JSON](${SITE}/data/internships.json) and [CSV](${SITE}/data/internships.csv): free to use with a link back\n\n## Articles\n${A.slice(0, 40).map(a => `- [${strip(a.title)}](${SITE}/articles/${a.id}/): ${strip(a.dek)}`).join('\n')}\n`);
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

/* ---------- CV checker, comparison pages, embed widget ---------- */
function toolPages(rows) {
  const urls = ['/cv-checker/', '/compare/', '/embed/'];
  /* CV checker */
  const cvBody = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / CV checker</nav>
<p class="kicker">Free tool</p>
<h1>Finance CV checker</h1>
<p class="dek">Check your CV against what UK banks, asset managers and trading firms look for in spring week and internship applications. It takes ten seconds and runs in your browser: your CV is never uploaded or stored.</p>
<p class="small">Starting from scratch? Get the <a href="/cv-template/">free finance CV template</a>.</p>
<div class="cvin">
<label class="cvfile">Upload a PDF or text file<input id="cvfile" type="file" accept=".pdf,.txt,.md"></label>
<span class="muted small">or paste the text below</span>
<label class="vh" for="cvtext">CV text</label>
<textarea id="cvtext" rows="14" placeholder="Paste your CV here…"></textarea>
<button id="cvgo" class="btn" type="button">Check my CV</button>
<p id="cvst" class="muted" role="status" aria-live="polite"></p>
</div>
<div id="cvout"></div>
<div class="prose">
<h2>What the checker looks for</h2>
<ul><li><b>One page.</b> UK finance recruiters expect a one-page CV from students.</li>
<li><b>Grades.</b> Degree classification or predicted grade, plus A-levels or equivalent. Many firms screen on these first.</li>
<li><b>Numbers.</b> Bullet points with results (how many, how much, what percentage) stand out far more than lists of duties.</li>
<li><b>Action verbs.</b> Each bullet should start with what you did: led, built, analysed, presented.</li>
<li><b>Finance interest.</b> Evidence such as a stock pitch, an investment society, a trading competition, Excel or modelling skills.</li>
<li><b>UK conventions.</b> No photo, date of birth or marital status, and UK spelling.</li></ul>
<h2>After you fix your CV</h2>
<p>See which <a href="/spring-weeks/">spring weeks</a> and <a href="/summer-internships/">summer internships</a> are open now, and practise the <a href="/interview-questions/">interview questions</a> firms ask most.</p>
</div></div>
<script src="/assets/cv.js" defer></script>`;
  write('cv-checker/index.html', page({ title: 'Free finance CV checker for spring weeks and internships | Veleta Finance', desc: 'Check your CV against what UK banks and finance firms look for: one page, grades, numbers, action verbs and finance interest. Free, instant and private.', url: '/cv-checker/', body: cvBody,
    ld: [crumbLd([['Careers', '/#careers'], ['CV checker', '/cv-checker/']]), { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Veleta Finance CV checker', url: SITE + '/cv-checker/', applicationCategory: 'BusinessApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' } }] }));

  /* CV template */
  {
    urls.push('/cv-template/');
    const tfaq = [
      ['Should a finance CV be one page?', 'Yes. UK banks and investment firms expect one page from students and graduates, and recruiters often spend under a minute on each CV. If yours runs over, cut older or less relevant detail rather than shrinking the font.'],
      ['Should I put A-level grades on my CV?', 'Yes. Most UK finance firms screen on academic results, so list your degree grade or predicted grade and your A-levels (or equivalent) with grades.'],
      ['Should I include a photo on a UK CV?', 'No. UK CVs leave out photos, date of birth, nationality and marital status. Just your name, phone, email, location and LinkedIn.'],
      ['What if I have no finance experience?', 'Use a Projects section. A stock pitch, a valuation of a listed company or a simple Python backtest shows interest and skill, and first-year students can do all three on their own.'],
      ['Can I use this template in Google Docs?', 'Yes. Upload the Word file to Google Drive and open it with Google Docs, or open it in Word, Pages or LibreOffice. It uses Times New Roman, which every program has.'],
      ['Is the template free?', 'Yes, completely free. Enter your email to get the download and occasional emails when spring weeks and internships open. You can unsubscribe any time.']
    ];
    const tb = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / CV template</nav>
<p class="kicker">Free download</p>
<h1>Finance CV template for spring weeks and internships (UK)</h1>
<p class="dek">A free one-page CV template in the plain format UK banks, asset managers and trading firms expect, with worked examples for every section. Word format, works in Google Docs.</p>
<div class="cvtpl">
<img src="/assets/dl/cv-template-preview.jpg" width="900" height="1273" alt="Preview of the Veleta Finance one-page CV template with Education, Experience, Projects and Skills sections" loading="eager">
<div class="cvget">
<section class="nlbox nlalert" id="cvget" aria-label="Get the CV template"><h2>Get the free template</h2><p>Enter your email and the download appears straight away. We will also email you when spring weeks and internships open. Unsubscribe any time.</p>
<form class="nlf" novalidate data-w="cv-template" data-ok="Done. Your download is ready below."><label class="vh" for="cvtem">Email address</label><input id="cvtem" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Get the template</button></form><p class="st" role="status" aria-live="polite"></p>
<div id="cvdl" hidden><a class="btn" href="/assets/dl/veleta-finance-cv-template.docx" download data-dl="docx">Download Word file</a> <a class="btn ghost" href="/assets/dl/veleta-finance-cv-template.pdf" download data-dl="pdf">PDF example</a></div></section>
<ul class="cvfeat"><li>One page, A4, Times New Roman 11pt</li><li>Education, Experience, Projects, Skills</li><li>Example bullets with real numbers</li><li>Passes screening software: no tables, columns or graphics</li></ul>
<p class="small">Already written yours? Run it through the <a href="/cv-checker/">free CV checker</a>.</p>
</div></div>
<div class="prose">
<h2>How to fill in each section</h2>
<h3>Header</h3>
<p>Your name, then one line with location, phone, email and LinkedIn. Nothing else: no photo, no date of birth, no “Curriculum Vitae” heading.</p>
<h3>Education</h3>
<p>Put education first while you are a student. Give your degree, expected or current grade, and a few relevant modules with marks if they are strong. Add A-levels or equivalent with grades. Scholarships and prizes go here too.</p>
<h3>Experience</h3>
<p>Newest first. Part-time and non-finance jobs count: recruiters want to see responsibility and results. Write two or three bullets per role, each starting with a verb and ending with a number or outcome.</p>
<table class="facts"><tr><th>Weak</th><th>Strong</th></tr>
<tr><td>Responsible for helping customers</td><td>Handled 150+ customers a week and trained 4 new starters</td></tr>
<tr><td>Did research on companies</td><td>Built a comparable companies analysis of 12 listed UK software firms</td></tr>
<tr><td>Worked on Excel spreadsheets</td><td>Cut a weekly report from 3 hours to 45 minutes by rebuilding it in Excel</td></tr></table>
<h3>Projects</h3>
<p>This is where students without finance experience stand out. Three projects you can do alone: a valuation of a listed company with a short investment note, a stock pitch through your university’s investment society, and a simple backtest in Python or Excel. Give each a title, date, the tools you used and one or two results.</p>
<h3>Skills and interests</h3>
<p>Be specific: “Excel (lookups, pivot tables, three-statement models)” beats “good with Excel”. Add languages with levels, certifications such as Bloomberg Market Concepts, and two or three real interests. Interviewers often ask about them, so only list what you can talk about.</p>
<h2>Before you send it</h2>
<ul><li>Check it fits on one page and saves as a PDF cleanly.</li><li>Use UK spelling and the same date format throughout.</li><li>Read every number and name twice: small errors are the most common reason CVs get rejected.</li><li>Run it through the <a href="/cv-checker/">CV checker</a>, then see which <a href="/spring-weeks/">spring weeks</a> and <a href="/summer-internships/">summer internships</a> are open.</li></ul>
</div>
${faqHtml(tfaq)}
<div class="cta"><a class="btn" href="/practice/starter/">Next: free online test practice</a><a class="btn ghost" href="/cv-checker/">Check your CV</a></div>
</div>
<script>(function(){var f=document.querySelector('#cvget .nlf'),d=document.getElementById('cvdl');try{if(localStorage.getItem('veleta_cvt')){d.hidden=false;}}catch(e){}
f.addEventListener('submit',function(){var v=f.querySelector('input').value.trim();if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(v))return;setTimeout(function(){d.hidden=false;try{localStorage.setItem('veleta_cvt','1')}catch(e){}},400)});
d.addEventListener('click',function(e){var a=e.target.closest('[data-dl]');if(a&&window.vt)window.vt('cv_template_dl',a.getAttribute('data-dl'))});})();</script>`;
    write('cv-template/index.html', page({ title: 'Free finance CV template (UK) for spring weeks and internships | Veleta Finance', desc: 'Free one-page finance CV template in the format UK banks and investment firms expect, with example bullets, a Projects section and tips for every section. Word file, works in Google Docs.', url: '/cv-template/', body: tb, img: 'assets/og/cv-template.jpg',
      ld: [faqLd(tfaq), crumbLd([['Careers', '/#careers'], ['CV template', '/cv-template/']]), { '@context': 'https://schema.org', '@type': 'DigitalDocument', name: 'Veleta Finance CV template', url: SITE + '/cv-template/', encodingFormat: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', isAccessibleForFree: true, inLanguage: 'en-GB', publisher: { '@type': 'Organization', name: 'Veleta Finance' } }] }));
  }
  /* comparison pages */
  const POP = ['Goldman Sachs', 'J.P. Morgan', 'Morgan Stanley', 'Barclays', 'Citi', 'BofA Securities', 'Bank of America', 'UBS', 'Deutsche Bank', 'HSBC', 'Lazard', 'Evercore', 'Rothschild & Co', 'Centerview Partners', 'PJT Partners', 'Jane Street', 'Citadel', 'Citadel Securities', 'Optiver', 'IMC', 'Jump Trading', 'DRW', 'Hudson River Trading', 'Five Rings', 'D.E. Shaw', 'Point72', 'Millennium', 'BlackRock', 'Fidelity International', 'Schroders', 'Nomura', 'BNP Paribas', 'RBC Capital Markets', 'Jefferies', 'Houlihan Lokey', 'Moelis & Company', 'Perella Weinberg'];
  const have = new Set(rows.map(r => r.x.f));
  const firms = POP.filter(f => have.has(f));
  const groups = [['Goldman Sachs', 'J.P. Morgan', 'Morgan Stanley', 'Barclays', 'Citi', 'BofA Securities', 'Bank of America', 'UBS', 'Deutsche Bank', 'HSBC', 'Nomura', 'BNP Paribas', 'RBC Capital Markets', 'Jefferies'],
    ['Lazard', 'Evercore', 'Rothschild & Co', 'Centerview Partners', 'PJT Partners', 'Houlihan Lokey', 'Moelis & Company', 'Perella Weinberg', 'Goldman Sachs', 'J.P. Morgan'],
    ['Jane Street', 'Citadel', 'Citadel Securities', 'Optiver', 'IMC', 'Jump Trading', 'DRW', 'Hudson River Trading', 'Five Rings', 'D.E. Shaw'],
    ['Point72', 'Millennium', 'Citadel', 'D.E. Shaw', 'BlackRock', 'Fidelity International', 'Schroders']];
  const pairs = new Set();
  for (const g of groups) { const l = g.filter(f => have.has(f)); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) pairs.add([l[i], l[j]].sort().join('|')); }
  const when = z => z.ph.col === 'soon' ? `${z.ph.est ? '~' : ''}${fmt(z.ph.d)}` : z.ph.col === 'open' ? 'Open now' : `Closed (next ~${fmt(z.ph.next, { day: undefined })})`;
  const firstOpen = l => l.map(z => pd(z.x.l || z.x.o)).filter(Boolean).sort((a, b) => a - b)[0];
  const list = [];
  for (const p of pairs) {
    const [a, b] = p.split('|'), ra = rows.filter(z => z.x.f === a), rb = rows.filter(z => z.x.f === b);
    const slug = `${firmSlug(a)}-vs-${firmSlug(b)}`, url = `/compare/${slug}/`; urls.push(url); list.push([a, b, url]);
    const col = (f, r) => `<div class="cmpcol"><h2><a href="/firms/${firmSlug(f)}/">${esc(f)}</a></h2><p class="muted">${[...new Set(r.map(z => SEC[z.x.s]))].join(', ')}</p><ul class="cmpl">${r.map(z => `<li><a href="/internships/${z.x.id}/"><b>${esc(z.x.n)}</b><span>${z.x.p === 'summer' ? 'Summer internship' : 'Spring week'} · ${when(z)}${z.x.c && z.x.c !== 'ongoing' && z.ph.col === 'open' ? ' · closes ' + fmt(pd(z.x.c)) : ''}</span></a></li>`).join('')}</ul></div>`;
    const typ = ['summer', 'spring'].find(k => ra.some(z => z.x.p === k) && rb.some(z => z.x.p === k));
    const fa = typ && firstOpen(ra.filter(z => z.x.p === typ)), fb = typ && firstOpen(rb.filter(z => z.x.p === typ));
    const earlier = fa && fb ? (fa.getMonth() * 31 + fa.getDate() === fb.getMonth() * 31 + fb.getDate() ? null : ((fa.getMonth() + 4) % 12) * 31 + fa.getDate() < ((fb.getMonth() + 4) % 12) * 31 + fb.getDate() ? a : b) : null;
    const spA = ra.some(z => z.x.p === 'spring'), spB = rb.some(z => z.x.p === 'spring');
    const summary = `${a} has ${ra.length} UK programme${ra.length > 1 ? 's' : ''} on Veleta Finance and ${b} has ${rb.length}. ${earlier ? `In the last cycle ${earlier} opened its ${typ === 'summer' ? 'summer internship' : 'spring week'} applications first.` : ''} ${spA && spB ? 'Both run spring weeks for first-year students.' : spA ? `Only ${a} runs a spring week we track.` : spB ? `Only ${b} runs a spring week we track.` : 'Neither runs a spring week we track; both recruit through summer internships.'} Dates last checked ${fmt(pd(CHECKED))}.`;
    const qa = [[`Which opens first, ${a} or ${b}?`, earlier ? `In the last cycle ${earlier} opened its ${typ === 'summer' ? 'summer internship' : 'spring week'} applications first.` : 'They opened at a similar time in the last cycle.'], [`Do ${a} and ${b} offer spring weeks?`, spA && spB ? 'Yes, both run spring weeks in the UK.' : spA ? `${a} does; we do not track a spring week at ${b}.` : spB ? `${b} does; we do not track a spring week at ${a}.` : 'Neither has a spring week we track.'], [`Can I apply to both ${a} and ${b}?`, 'Yes. Firms do not see where else you apply, and most students apply to 15 to 40 programmes in a cycle.']];
    const body = `<div class="wrap">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/compare/">Compare firms</a> / ${esc(a)} vs ${esc(b)}</nav>
<div class="narrow0"><h1>${esc(a)} vs ${esc(b)}: spring weeks and internships</h1>
<p class="dek">Opening dates, deadlines and programmes at ${esc(a)} and ${esc(b)} in the UK, side by side.</p>
<p class="answer"><b>Short answer:</b> ${esc(summary.replace(/\s+/g, ' ').trim())}</p></div>
<div class="cmp">${col(a, ra)}${col(b, rb)}</div>
<div class="narrow0"><h2 class="sub">Quick answers</h2><dl class="qa">${qa.map(([q, an]) => `<dt>${esc(q)}</dt><dd>${esc(an)}</dd>`).join('')}</dl>
<div class="cta"><a class="btn" href="/cv-checker/">Check your CV</a><a class="btn ghost" href="/#internships">Open the live board</a></div></div>
</div>`;
    write(url.slice(1) + 'index.html', page({ title: `${a} vs ${b} spring weeks and internships (UK) | Veleta Finance`, desc: `${a} vs ${b}: UK spring week and summer internship opening dates, deadlines and which opens first. Updated weekly.`, url, body, ld: [crumbLd([['Careers', '/#careers'], ['Compare firms', '/compare/'], [`${a} vs ${b}`, url]]), faqLd(qa)] }));
  }
  write('compare/index.html', page({ title: 'Compare finance firms: spring weeks and internships | Veleta Finance', desc: `${list.length} side-by-side comparisons of UK finance firms’ spring weeks and internships: opening dates, deadlines and programmes.`, url: '/compare/',
    body: `<div class="wrap narrow"><nav class="crumbs"><a href="/#careers">Careers</a> / Compare firms</nav><h1>Compare finance firms</h1><p class="dek">Spring weeks and internships at two firms side by side: which opens first, deadlines and programmes.</p><ul class="flist">${list.sort((x, y) => x[0].localeCompare(y[0])).map(([a, b, u]) => `<li><a href="${u}"><b>${esc(a)} vs ${esc(b)}</b></a></li>`).join('')}</ul></div>`,
    ld: [crumbLd([['Careers', '/#careers'], ['Compare firms', '/compare/']])] }));

  /* embed widget: a tiny standalone page, plus a page explaining how to use it */
  const t = today(), soon = rows.filter(r => r.ph.col === 'soon').sort(bySoon).slice(0, 6), closing = rows.filter(r => r.ph.col === 'open' && r.ph.d).sort(byOpen).slice(0, 4);
  const sd = d => d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' });
  const it = r => `<li><a href="${SITE}/internships/${r.x.id}/" target="_blank" rel="noopener"><span class="d">${r.ph.col === 'soon' ? (r.ph.est ? '~' : '') + sd(r.ph.d) : 'closes<br>' + sd(r.ph.d)}</span><span class="f">${esc(r.x.f)}</span><span class="n">${esc(r.x.n)}</span></a></li>`;
  write('embed/soon/index.html', `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>UK finance internships opening soon · Veleta Finance</title><style>
:root{color-scheme:light dark}body{margin:0;font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;background:#0a0e10;color:#eef2f3}.w{padding:14px 16px}h1{font:600 12px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:#93a3ab;margin:0 0 10px}h2{font:600 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:#93a3ab;margin:14px 0 6px}ul{list-style:none;margin:0;padding:0}li a{display:grid;grid-template-columns:72px 1fr;gap:0 10px;padding:7px 0;border-top:1px solid #20292e;color:inherit;text-decoration:none}li a:hover .f{text-decoration:underline}.d{font:600 12px ui-monospace,Menlo,monospace;color:#eef2f3;grid-row:span 2}.f{font-weight:600}.n{color:#93a3ab;font-size:12.5px}.by{display:block;margin-top:12px;font:600 11px ui-monospace,Menlo,monospace;color:#93a3ab;text-decoration:none}.by b{color:#eef2f3}
@media (prefers-color-scheme:light){body.auto{background:#fff;color:#111}body.auto .d{color:#111}body.auto li a{border-color:#e5e7eb}}</style></head><body class="auto"><div class="w">
<h1>UK finance internships · ${fmt(t, { year: undefined })}</h1><h2>Opening soon</h2><ul>${soon.map(it).join('')}</ul>${closing.length ? `<h2>Closing soon</h2><ul>${closing.map(it).join('')}</ul>` : ''}
<a class="by" href="${SITE}/?ref=embed" target="_blank" rel="noopener">All ${IN.length} programmes on <b>Veleta Finance ↗</b></a></div></body></html>`);
  const code = `<iframe src="${SITE}/embed/soon/" width="100%" height="520" style="border:0;max-width:420px" title="UK finance internships opening soon" loading="lazy"></iframe>`;
  write('embed/index.html', page({ title: 'Free internship tracker widget for your site | Veleta Finance', desc: 'Add a free, self-updating list of UK finance spring weeks and internships opening soon to your website, blog or Notion page.', url: '/embed/',
    body: `<div class="wrap narrow"><nav class="crumbs"><a href="/#careers">Careers</a> / Widget</nav><p class="kicker">Free widget</p><h1>Put the internship tracker on your site</h1><p class="dek">A small list of UK finance spring weeks and internships opening and closing soon. It updates itself every morning. Free for student blogs, careers pages, newsletters and Notion pages.</p>
<h2 class="sub">Copy this code</h2><textarea class="embcode" rows="4" readonly onclick="this.select()">${esc(code)}</textarea><button class="btn" type="button" onclick="navigator.clipboard.writeText(document.querySelector('.embcode').value);this.textContent='Copied'">Copy code</button>
<h2 class="sub">Preview</h2>${code}
<div class="prose"><p>In Notion, type /embed and paste <code>${SITE}/embed/soon/</code>. On WordPress, add a Custom HTML block and paste the code.</p></div></div>`,
    ld: [crumbLd([['Careers', '/#careers'], ['Widget', '/embed/']])] }));
  return urls;
}

/* ---------- Veleta Pro: online test practice ---------- */
const PRO_HASHES = ['69b22ffb1dd35ef9df34da04682ee37e1450685c92cd7bae1b6b0d901ab04bca','f07891653757d49b57af0774ab725ab164c5abaccb60dd4259f826c834bfe7f2','e9182d6c94bf5be94b8f1093ce57d261febb537a48c338019bba948e4a3863b3','eb8a3081ab127e7e72318c0c6e1d945d154716db33de86b595a9af7c69b20d37','a18019638db8e8195fd9c49f5ac061f3cf52d7b228c86cdbf14ac52c67c6bf8c','251a4c9b549f82c273cfca659f537e805abc52c79f9a4c9cc2396ab5f9b1a74a','bdb82b6ee7c61e948dc92d8210d822834711337a1ee1e49ede979e07da1e59d1','b1fddd2bda20812f814b350f8af14cf82385af71c845c8ba1a1579eba5062bd3','84a8574a11d3e3316ed859003bd5ef60bd0500a5420c6327669f575a40bab2b6','5902cc8c18ba83e004ff044e724fc92b3192cc7871105693e89d082123130834','0a565b8257c2a5821260c4f961160f8cfd473eb8490a9ad730ca5a788aeb5142'];
function practicePages() {
  const T = [
    ['starter', 'Free starter test', 'Free online test practice: starter test', '12 timed questions covering numerical reasoning, logical reasoning and situational judgement, with a worked explanation for every answer.', 'Free, no sign-up.', 'Take the free test'],
    ['numerical', 'Numerical reasoning', 'Numerical reasoning test practice', 'Tables and charts with percentages, growth, currency conversions and weighted averages, like the SHL-style tests most banks use. Three difficulty levels, and the questions never run out.', 'Used by most banks, asset managers and consultancies.', 'Practise'],
    ['logical', 'Logical reasoning', 'Logical reasoning test practice', 'Number and letter sequences, codes and number grids, like the inductive and logical tests many banks and trading firms use. Three difficulty levels, and the questions never run out.', 'Used by many banks, trading firms and graduate schemes.', 'Practise'],
    ['sjt', 'Situational judgement', 'Situational judgement test practice', '40 realistic workplace scenarios from spring weeks and internships. Choose the most effective response and see why.', 'Used by many banks and large employers.', 'Practise'],
    ['mental', 'Mental maths', 'Mental maths test practice for trading interviews', 'Fast arithmetic with no calculator: multiplication, division, percentages, fractions and decimals, like the tests used by Optiver, IMC, Flow Traders and other trading firms.', 'Used by market makers and trading firms.', 'Practise free'],
    ['verbal', 'Verbal reasoning', 'Free verbal reasoning test practice', 'Short passages about finance and business with True, False or Cannot say statements.', 'Used by most banks and graduate schemes.', 'Practise free'],
    ['critical', 'Critical thinking', 'Watson Glaser style critical thinking practice', 'Inference, assumptions, deduction, interpretation and evaluating arguments, in the style of the Watson Glaser test.', 'Common at law firms, some banks and consultancies.', 'Practise free']
  ];  const PROT = ['numerical', 'logical', 'sjt'];
  const card = ([id, n, , d, who, go]) => `<a class="door${id === 'starter' ? ' wide' : ''}" href="/practice/${id}/"><h2>${n}${PROT.includes(id) ? ' <span class="ptag">Pro</span>' : id === 'starter' ? ' <span class="ptag">Free</span>' : ''}</h2><p>${d}</p><p class="muted small">${who}</p><span class="go">${go} →</span></a>`;
  for (const [id, name, h1, d, who] of T) {
    const pro = PROT.includes(id);
    const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / <a href="/practice/">Test practice</a> / ${name}</nav>
<p class="kicker">Online test practice · ${who}</p>
<h1>${h1}</h1>
<p class="dek">${d} Timed, with a worked explanation for every answer and your weakest areas at the end. ${pro ? 'Part of Veleta Pro: try the <a href="/practice/starter/">free starter test</a> first.' : id === 'starter' ? 'Free and no sign-up.' : 'The free sample needs no sign-up.'}</p>
<div id="oa" data-test="${id}"></div>
<div class="prose">
<h2>Why practise?</h2>
<p>Online tests are the stage where most applicants are rejected, often before anyone reads their CV. Firms usually compare your score with other applicants, and many set the bar high. Candidates who have practised similar tests tend to work faster and feel calmer on the day.</p>
<h2>Tips for the real test</h2>
<ul><li>Find a quiet place and allow the full time. Most tests cannot be paused.</li><li>Do not spend too long on one question. Move on and come back if you can.</li><li>For numerical tests, have a calculator and paper ready, and read units carefully (thousands, millions, percentages).</li><li>For verbal and critical thinking tests, judge only on the information given, not on what you know.</li></ul>
<p>More practice: <a href="/practice/starter/">free starter test</a> · <a href="/practice/">all test types</a> · <a href="/interview-questions/">interview questions</a> · <a href="/cv-checker/">CV checker</a></p>
</div></div>
<script src="/assets/oa-gen.js" defer></script><script src="/assets/oa-bank.js" defer></script><script src="/assets/oa.js" defer></script>`;
    write(`practice/${id}/index.html`, page({ title: `${h1} | Veleta Finance`, desc: `${d} ${id === 'starter' ? 'Free, timed, with explanations.' : 'Free starter test; unlimited tests with Veleta Pro.'}`, url: `/practice/${id}/`, body, ld: [crumbLd([['Careers', '/#careers'], ['Test practice', '/practice/'], [name, `/practice/${id}/`]])] }));
  }
  write('practice/index.html', page({ title: 'Free online test practice for banks and finance firms | Veleta Finance', desc: 'Practise the online tests UK banks and finance firms use: numerical, logical, situational judgement, verbal, critical thinking and mental maths. Free starter test, unlimited with Veleta Pro.', url: '/practice/',
    body: `<div class="wrap"><nav class="crumbs"><a href="/#careers">Careers</a> / Test practice</nav><div class="narrow0"><p class="kicker">Online test practice</p><h1>Most applicants fail here. Practise first.</h1><p class="dek">Banks and finance firms reject most applicants at the online test stage, usually before a person reads their CV. Practise the test types they use, with a timer, a worked explanation for every answer and your weakest areas.</p><div class="cta"><a class="btn" href="/practice/starter/">Take the free starter test</a><a class="btn ghost" href="/pro/">See Veleta Pro</a></div></div><div class="doors">${T.map(card).join('')}</div></div>`,
    ld: [crumbLd([['Careers', '/#careers'], ['Test practice', '/practice/']])] }));
  /* Pro page */
  const body = `<div class="wrap narrow">
<nav class="crumbs"><a href="/#careers">Careers</a> / Veleta Pro</nav>
<p class="kicker">Veleta Pro</p>
<h1>Pass the online tests.</h1>
<p class="dek">Most spring week and internship applicants are rejected at the online test stage. Veleta Pro is unlimited practice for every test type banks use, with explanations and your progress over time.</p>
<table class="facts protab"><thead><tr><th></th><th>Free</th><th>Pro</th></tr></thead><tbody>
<tr><th>Starter test (numerical, logical, situational)</th><td>Yes, 12 questions</td><td>Yes</td></tr>
<tr><th>Numerical reasoning</th><td>In the starter test</td><td>Unlimited new tests at 3 levels</td></tr>
<tr><th>Logical reasoning</th><td>In the starter test</td><td>Unlimited new tests at 3 levels</td></tr>
<tr><th>Mental maths</th><td>One round a day</td><td>Unlimited 80-question rounds</td></tr>
<tr><th>Verbal reasoning</th><td>2 passages</td><td>Full bank, random each time</td></tr>
<tr><th>Critical thinking</th><td>5 questions</td><td>All 5 sections</td></tr>
<tr><th>Situational judgement</th><td>In the starter test</td><td>All 40 scenarios</td></tr>
<tr><th>Time per question, worked answers, weakest areas</th><td>Yes</td><td>Yes</td></tr>
<tr><th>Progress saved in your browser</th><td>Yes</td><td>Yes</td></tr>
<tr><th>Internship board, CV checker, interview questions</th><td>Free, always</td><td>Free, always</td></tr>
</tbody></table>
<div class="probuy" id="buy"><p class="prprice"><b>Veleta Pro</b> <span>Price to be confirmed at launch</span></p><!-- PAYMENT PLACEHOLDER: set data-checkout to the Stripe Payment Link URL when Stripe is set up --><button type="button" class="btn" id="probuybtn" data-checkout="" disabled>Buying opens soon</button><p class="muted small">Payments are not switched on yet.</p></div>
<div class="probuy"><b>Get told when Pro launches.</b> Leave your email and you will be first to get it, with a launch discount.<form class="nlf" novalidate><label class="vh" for="prox">Email address</label><input id="prox" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Notify me</button></form><p class="st" role="status" aria-live="polite"></p></div>
<h2 class="sub">Have a Pro code?</h2>
<form id="procode" class="nlf" autocomplete="off"><label class="vh" for="pc">Pro code</label><input id="pc" placeholder="VELETA-XXXXXX" required><button type="submit">Unlock</button></form><p id="pcst" class="muted" role="status" aria-live="polite"></p>
<div class="cta"><a class="btn" href="/practice/">Try the free tests</a></div>
<p class="muted small">Pro is unlocked in this browser on this device. Your practice stays on your device and is never uploaded.</p>
</div>
<script>(function(){var b=document.getElementById('probuybtn');if(b&&b.dataset.checkout){b.disabled=false;b.textContent='Get Veleta Pro';b.addEventListener('click',function(){if(window.vt)vt('pro_buy_click');location.href=b.dataset.checkout})}})();</script>
<script>(function(){var H=${JSON.stringify(PRO_HASHES)},st=document.getElementById('pcst');function on(){st.innerHTML='Veleta Pro is active in this browser. <a href="/practice/">Start practising</a>.'}try{if(localStorage.getItem('veleta_pro'))on()}catch(e){}
document.getElementById('procode').addEventListener('submit',async function(e){e.preventDefault();var c=document.getElementById('pc').value.trim().toUpperCase();if(!c)return;var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c));var h=Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('');if(window.vt)vt('pro_code',H.indexOf(h)>-1?'ok':'bad');if(H.indexOf(h)>-1){try{localStorage.setItem('veleta_pro',JSON.stringify({c:h.slice(0,8),d:new Date().toISOString()}))}catch(e){}on()}else st.textContent='That code is not valid. Check it and try again.'})})();</script>`;
  write('pro/index.html', page({ title: 'Veleta Pro: unlimited online test practice | Veleta Finance', desc: 'Unlimited numerical and logical reasoning tests at three levels, 40 situational judgement scenarios, plus verbal, critical thinking and mental maths practice for bank and finance online tests.', url: '/pro/', body, ld: [crumbLd([['Careers', '/#careers'], ['Veleta Pro', '/pro/']])] }));
  return ['/practice/', '/pro/'].concat(T.map(t => `/practice/${t[0]}/`));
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
const extra = [].concat(thisWeekPage(rows), insightPages(rows), landingPages(rows), firmPages(rows), topicPages(), interviewPages(), toolPages(rows), practicePages());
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
