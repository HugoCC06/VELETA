/* Veleta Pro: online assessment practice. Runs in the browser; nothing is sent anywhere. */
(function () {
  const root = document.getElementById('oa'); if (!root) return;
  const TEST = root.dataset.test;
  const B = window.OA_BANK || {};
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const isPro = () => !!LS.get('veleta_pro', null);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* seeded random numbers, so the free sample is the same every time */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = l => l[Math.floor(R() * l.length)];
  const shuffle = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const round = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;
  const num = (v, dp = 0) => round(v, dp).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });

  /* build 5 options from a correct value and plausible wrong ones */
  function opts(correct, wrongs, f) {
    const seen = new Set([f(correct)]), out = [f(correct)];
    for (const w of shuffle(wrongs)) { const s = f(w); if (!seen.has(s) && isFinite(w) && w !== 0 && out.length < 5) { seen.add(s); out.push(s); } }
    let k = 1; while (out.length < 5) { const w = correct * (1 + (k % 2 ? 1 : -1) * (0.04 + 0.03 * k)); const s = f(w); if (!seen.has(s)) { seen.add(s); out.push(s); } k++; }
    const sh = shuffle(out); return { o: sh, a: sh.indexOf(f(correct)) };
  }

  /* ---------- numerical reasoning generators ---------- */
  const table = (cap, head, rows) => `<figure class="oat"><figcaption>${cap}</figcaption><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</tbody></table></figure>`;
  function setRevenue() {
    const divs = shuffle(['Retail banking', 'Corporate banking', 'Wealth management', 'Global markets', 'Insurance', 'Payments']).slice(0, 4), yrs = [2023, 2024, 2025];
    const v = divs.map(() => { let x = ri(120, 900); return yrs.map((_, i) => i ? (x = Math.round(x * (1 + (ri(-12, 25) / 100)))) : x); });
    const data = table('Annual revenue by division (£ millions)', ['Division'].concat(yrs), divs.map((d, i) => [d].concat(v[i].map(x => num(x)))));
    const qs = [];
    let i = ri(0, 3); const ch = (v[i][2] - v[i][0]) / v[i][0] * 100;
    qs.push(Object.assign({ data, q: `By what percentage did ${divs[i]} revenue change between 2023 and 2025?`, e: `(${num(v[i][2])} − ${num(v[i][0])}) ÷ ${num(v[i][0])} × 100 = ${num(ch, 1)}%.` }, opts(ch, [(v[i][2] - v[i][0]) / v[i][2] * 100, (v[i][1] - v[i][0]) / v[i][0] * 100, (v[i][2] - v[i][1]) / v[i][1] * 100, ch * 1.1, Math.abs(ch) + 2], x => (x < 0 ? '−' : '+') + num(Math.abs(x), 1) + '%')));
    i = ri(0, 3); const tot = v.reduce((s, r) => s + r[2], 0), sh = v[i][2] / tot * 100;
    qs.push(Object.assign({ data, q: `What share of total 2025 revenue came from ${divs[i]}?`, e: `Total 2025 revenue is £${num(tot)}m. ${num(v[i][2])} ÷ ${num(tot)} × 100 = ${num(sh, 1)}%.` }, opts(sh, [v[i][2] / (tot - v[i][2]) * 100, v[i][1] / v.reduce((s, r) => s + r[1], 0) * 100, 100 / 4, sh + 3, sh - 2.5], x => num(x, 1) + '%')));
    const g = v.map(r => (r[2] - r[1]) / r[1]), best = g.indexOf(Math.max(...g));
    const lab = shuffle(divs.slice()); qs.push({ data, q: 'Which division had the highest percentage growth in revenue from 2024 to 2025?', o: lab, a: lab.indexOf(divs[best]), e: `Growth rates: ${divs.map((d, k) => `${d} ${(g[k] * 100).toFixed(1)}%`).join(', ')}.` });
    i = ri(0, 3); const r1 = v[i][2] / v[i][1], nxt = v[i][2] * r1;
    qs.push(Object.assign({ data, q: `If ${divs[i]} revenue grows from 2025 to 2026 at the same percentage rate as from 2024 to 2025, what will its 2026 revenue be, to the nearest £1m?`, e: `Growth factor = ${num(v[i][2])} ÷ ${num(v[i][1])} = ${r1.toFixed(4)}. ${num(v[i][2])} × ${r1.toFixed(4)} = £${num(nxt)}m.` }, opts(nxt, [v[i][2] + (v[i][2] - v[i][1]), v[i][2] * (v[i][2] / v[i][0]), v[i][2] * 1.1, nxt * 0.95, nxt * 1.06], x => '£' + num(x) + 'm')));
    return qs;
  }
  function setFx() {
    const r = { USD: ri(118, 136) / 100, EUR: ri(110, 121) / 100, JPY: ri(178, 202), CHF: ri(104, 116) / 100 }, fee = pick([1, 1.5, 2, 2.5]);
    const data = table(`Exchange rates: units of currency per £1. A bureau charges a ${fee}% commission on the pounds exchanged.`, ['Currency', 'Rate per £1'], [['US dollar (USD)', r.USD.toFixed(2)], ['Euro (EUR)', r.EUR.toFixed(2)], ['Japanese yen (JPY)', r.JPY], ['Swiss franc (CHF)', r.CHF.toFixed(2)]]);
    const qs = [];
    const amt = pick([450, 750, 1200, 1800, 2500]), c = pick(['USD', 'EUR', 'CHF']), got = amt * (1 - fee / 100) * r[c];
    qs.push(Object.assign({ data, q: `A customer exchanges £${num(amt)} into ${c} at the bureau. How much ${c} do they receive after commission?`, e: `£${num(amt)} × (1 − ${fee}%) = £${num(amt * (1 - fee / 100), 2)}. × ${r[c]} = ${num(got, 2)} ${c}.` }, opts(got, [amt * r[c], amt * r[c] * (1 + fee / 100), amt / r[c], amt * r[c] - fee, got * 1.02], x => num(x, 2) + ' ' + c)));
    const e = pick([500, 800, 1500, 2000]), usd = e / r.EUR * r.USD;
    qs.push(Object.assign({ data, q: `Ignoring commission, how many US dollars are equivalent to €${num(e)}?`, e: `€${num(e)} ÷ ${r.EUR} = £${num(e / r.EUR, 2)}. × ${r.USD} = $${num(usd, 2)}.` }, opts(usd, [e * r.EUR * r.USD, e * r.USD, e / r.USD * r.EUR, usd * 1.03, usd * 0.97], x => '$' + num(x, 2))));
    const y = pick([50000, 80000, 120000]), gbp = y / r.JPY;
    qs.push(Object.assign({ data, q: `Ignoring commission, what is ¥${num(y)} worth in pounds, to the nearest penny?`, e: `¥${num(y)} ÷ ${r.JPY} = £${num(gbp, 2)}.` }, opts(gbp, [y * r.JPY / 1000, y / (r.JPY * 1.1), gbp * 1.1, gbp * 0.9, y / 100 / r.EUR], x => '£' + num(x, 2))));
    return qs;
  }
  function setStaff() {
    const offs = ['London', 'New York', 'Frankfurt', 'Hong Kong'], n = offs.map(() => ri(20, 150) * 10), p = offs.map(() => ri(40, 90));
    const data = table('Staff survey: number of staff and percentage satisfied with training', ['Office', 'Staff', 'Satisfied'], offs.map((o, i) => [o, num(n[i]), p[i] + '%']));
    const qs = [];
    let i = ri(0, 3); const s = n[i] * p[i] / 100;
    qs.push(Object.assign({ data, q: `How many staff in ${offs[i]} are satisfied with training?`, e: `${num(n[i])} × ${p[i]}% = ${num(s)}.` }, opts(s, [n[i] * (100 - p[i]) / 100, n[i] / p[i] * 10, s + 10, s * 1.1, s - 15], x => num(x))));
    let a = ri(0, 3), b = (a + ri(1, 3)) % 4; const da = n[a] * (100 - p[a]) / 100, db = n[b] * (100 - p[b]) / 100;
    if (da < db) [a, b] = [b, a];
    const dA = n[a] * (100 - p[a]) / 100, dB = n[b] * (100 - p[b]) / 100;
    qs.push(Object.assign({ data, q: `How many more staff are not satisfied with training in ${offs[a]} than in ${offs[b]}?`, e: `${offs[a]}: ${num(n[a])} × ${100 - p[a]}% = ${num(dA)}. ${offs[b]}: ${num(n[b])} × ${100 - p[b]}% = ${num(dB)}. Difference = ${num(dA - dB)}.` }, opts(dA - dB, [n[a] * p[a] / 100 - n[b] * p[b] / 100, n[a] - n[b], (p[b] - p[a]) * 10, dA - dB + 20, (dA - dB) * 1.15], x => num(Math.abs(x)))));
    const tot = n.reduce((x, y) => x + y, 0), sat = n.reduce((x, y, k) => x + y * p[k] / 100, 0), ov = sat / tot * 100;
    qs.push(Object.assign({ data, q: 'Across all four offices, what percentage of staff are satisfied with training?', e: `Satisfied staff = ${num(sat)} out of ${num(tot)}. ${num(sat)} ÷ ${num(tot)} × 100 = ${num(ov, 1)}%.` }, opts(ov, [p.reduce((x, y) => x + y, 0) / 4, ov + 2.4, ov - 3.1, Math.max(...p), (100 - ov)], x => num(x, 1) + '%')));
    return qs;
  }
  function setPortfolio() {
    const st = shuffle(['Unilever', 'BP', 'HSBC', 'AstraZeneca', 'Tesco', 'Rolls-Royce', 'Barclays', 'Diageo']).slice(0, 4);
    const mon = st.map(() => ri(150, 1200) / 100), fri = mon.map(m => round(m * (1 + ri(-8, 9) / 100), 2)), sh = st.map(() => ri(5, 40) * 10);
    const data = table('A portfolio’s holdings and share prices (£) on Monday and Friday', ['Company', 'Shares held', 'Monday', 'Friday'], st.map((s, i) => [s, num(sh[i]), mon[i].toFixed(2), fri[i].toFixed(2)]));
    const vm = sh.reduce((x, y, i) => x + y * mon[i], 0), vf = sh.reduce((x, y, i) => x + y * fri[i], 0), pc = (vf - vm) / vm * 100;
    return [
      Object.assign({ data, q: 'What is the total value of the portfolio on Friday?', e: `Sum of shares × Friday price = £${num(vf, 2)}.` }, opts(vf, [vm, fri.reduce((x, y) => x + y, 0) * sh.reduce((x, y) => x + y, 0) / 4, vf * 1.05, vf - 100, vf * 0.96], x => '£' + num(x, 2))),
      Object.assign({ data, q: 'By what percentage did the total value of the portfolio change from Monday to Friday?', e: `Monday £${num(vm, 2)}, Friday £${num(vf, 2)}. (${num(vf, 2)} − ${num(vm, 2)}) ÷ ${num(vm, 2)} × 100 = ${num(pc, 2)}%.` }, opts(pc, [(vf - vm) / vf * 100, fri.reduce((s, f, i) => s + (f - mon[i]) / mon[i], 0) / 4 * 100, pc * 1.5 + 0.3, -pc, pc + 1.1], x => (x < 0 ? '−' : '+') + num(Math.abs(x), 2) + '%'))
    ];
  }
  function numerical(n, seed) {
    R = seed ? rng(seed) : Math.random;
    const sets = shuffle([setRevenue, setFx, setStaff, setPortfolio, setRevenue, setStaff]); let qs = [];
    for (const f of sets) { qs = qs.concat(f()); if (qs.length >= n) break; }
    R = Math.random; return qs.slice(0, n).map(q => Object.assign(q, { sec: 'Numerical' }));
  }
  /* ---------- mental maths ---------- */
  function mental(n) {
    const g = [
      () => { const a = ri(12, 99), b = ri(12, 99); return [`${a} + ${b}`, a + b]; },
      () => { const a = ri(100, 999), b = ri(11, 99); return [`${a} − ${b}`, a - b]; },
      () => { const a = ri(12, 99), b = ri(3, 9); return [`${a} × ${b}`, a * b]; },
      () => { const a = ri(11, 25), b = ri(11, 25); return [`${a} × ${b}`, a * b]; },
      () => { const b = ri(3, 12), q = ri(6, 40); return [`${b * q} ÷ ${b}`, q]; },
      () => { const p = pick([5, 10, 15, 20, 25, 30, 40, 75]), v = ri(2, 24) * 20; return [`${p}% of ${v}`, p * v / 100]; },
      () => { const a = ri(2, 30) / 2, b = ri(2, 12); return [`${a} × ${b}`, a * b]; },
      () => { const [nu, de] = pick([[1, 4], [3, 4], [1, 8], [3, 8], [5, 8], [1, 5], [2, 5], [3, 20], [7, 20], [1, 16]]); return [`${nu}/${de} as a decimal`, nu / de]; },
      () => { const a = ri(10, 90) / 10, b = ri(10, 90) / 10; return [`${a} + ${b}`, round(a + b, 1)]; },
      () => { const a = ri(2, 9) / 10, b = ri(20, 90); return [`${a} × ${b}`, round(a * b, 2)]; }
    ];
    return Array.from({ length: n }, () => { const [q, a] = pick(g)(); return { q, ans: a, sec: 'Mental maths', typed: true }; });
  }
  /* ---------- bank-based tests ---------- */
  function verbal(full) {
    const ps = full ? shuffle(B.verbal).slice(0, 5) : B.verbal.slice(0, 2), O = ['True', 'False', 'Cannot say'], map = { T: 0, F: 1, C: 2 };
    return ps.flatMap(p => p.s.map(([st, ans, ex]) => ({ sec: 'Verbal', data: `<div class="oap">${esc(p.p)}</div>`, q: esc(st), o: O, a: map[ans], e: ex })));
  }
  const critical = full => (full ? shuffle(B.critical) : B.critical.slice(0, 5)).map(x => ({ sec: x.sec, data: `<div class="oap">${esc(x.p)}</div>`, q: esc(x.st), o: x.o, a: x.a, e: x.e }));
  const sjt = full => (full ? shuffle(B.sjt) : B.sjt.slice(0, 3)).map((x, n) => { if (!full) R = rng(7 + n); const o = shuffle(x.o); R = Math.random; return { sec: 'Situational judgement', data: `<div class="oap">${esc(x.s)}</div>`, q: 'Which is the most effective response?', o, a: o.indexOf(x.o[x.a]), e: x.e }; });

  const CFG = {
    numerical: { name: 'Numerical reasoning', per: 60, free: () => numerical(8, 20261211), pro: () => numerical(16), freeNote: 'Free sample: 8 questions, the same each time.', proNote: 'Pro: a new 16-question test every time, generated fresh.' },
    mental: { name: 'Mental maths', per: 6, free: () => mental(40), pro: () => mental(80), freeNote: 'Free: one 40-question round a day, 4 minutes.', proNote: 'Pro: unlimited 80-question rounds, 8 minutes, like trading firm tests.' },
    verbal: { name: 'Verbal reasoning', per: 45, free: () => verbal(false), pro: () => verbal(true), freeNote: 'Free sample: 2 passages, 8 statements.', proNote: 'Pro: 5 random passages from the full bank each time.' },
    critical: { name: 'Critical thinking', per: 50, free: () => critical(false), pro: () => critical(true), freeNote: 'Free sample: 5 questions.', proNote: 'Pro: all 20 questions across five sections, shuffled.' },
    sjt: { name: 'Situational judgement', per: 60, free: () => sjt(false), pro: () => sjt(true), freeNote: 'Free sample: 3 scenarios.', proNote: 'Pro: all 10 scenarios with explanations.' }
  }[TEST];
  if (!CFG) return;

  let S = null, timer = null;
  function intro() {
    clearInterval(timer);
    const pro = isPro(), hist = LS.get('veleta_oa_hist', []).filter(h => h.t === TEST).slice(-8);
    const today = new Date().toISOString().slice(0, 10), usedToday = TEST === 'mental' && !pro && LS.get('veleta_mm_day', '') === today;
    root.innerHTML = `<div class="oacard">
<div class="oarow"><span class="oatag">${pro ? 'Pro' : 'Free sample'}</span><span class="muted small">${pro ? CFG.proNote : CFG.freeNote}</span></div>
<p>Answer as many as you can before the timer ends. You can move back and forward between questions. Use a calculator for numerical questions, as you would in the real test${TEST === 'mental' ? ', except here: mental maths tests ban calculators' : ''}.</p>
${usedToday ? `<p class="oalock">You have used today’s free round. Come back tomorrow, or unlock unlimited rounds with <a href="/pro/">Veleta Pro</a>.</p>` : `<button class="btn" id="oastart" type="button">Start ${pro ? 'a new test' : 'the free sample'}</button>`}
${!pro ? `<p class="muted small">${CFG.proNote} <a href="/pro/">See Veleta Pro</a></p>` : ''}
${hist.length ? `<h3 class="sub">Your recent scores</h3><div class="oahist">${hist.map(h => `<div title="${h.d}"><span style="height:${Math.max(4, h.p)}%"></span><b>${h.p}%</b></div>`).join('')}</div>` : ''}
</div>`;
    const b = document.getElementById('oastart'); if (b) b.onclick = start;
  }
  function start() {
    const pro = isPro(), qs = pro ? CFG.pro() : CFG.free();
    if (TEST === 'mental' && !pro) LS.set('veleta_mm_day', new Date().toISOString().slice(0, 10));
    S = { qs, ans: qs.map(() => null), i: 0, left: qs.length * CFG.per, t0: Date.now(), pro };
    if (window.vt) vt('test_start', TEST + ':' + (pro ? 'pro' : 'free'));
    timer = setInterval(() => { S.left--; const el = document.getElementById('oatime'); if (el) el.textContent = clock(S.left); if (S.left <= 0) finish(); }, 1000);
    show();
  }
  const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  function show() {
    const q = S.qs[S.i], n = S.qs.length;
    root.innerHTML = `<div class="oacard oarun">
<div class="oabar"><span>${CFG.name} · Question ${S.i + 1} of ${n}</span><span id="oatime" class="oatime">${clock(S.left)}</span></div>
<div class="oaprog"><span style="width:${(S.i) / n * 100}%"></span></div>
${q.data ? `<div class="oadata">${q.data}</div>` : ''}
<p class="oaq">${q.typed ? `<span class="oabig">${esc(q.q)} =</span>` : q.q}</p>
${q.typed ? `<form id="oaf" autocomplete="off"><input id="oain" inputmode="decimal" aria-label="Your answer" value="${S.ans[S.i] ?? ''}"><button class="btn" type="submit">Next</button></form>`
        : `<div class="oaopts" role="radiogroup">${q.o.map((o, k) => `<button type="button" role="radio" aria-checked="${S.ans[S.i] === k}" class="oaopt${S.ans[S.i] === k ? ' on' : ''}" data-k="${k}"><span>${String.fromCharCode(65 + k)}</span>${esc(o)}</button>`).join('')}</div>`}
<div class="oanav">${S.i ? '<button type="button" class="btn ghost" id="oaprev">Back</button>' : '<span></span>'}${q.typed ? '' : `<button type="button" class="btn" id="oanext">${S.i === n - 1 ? 'Finish' : 'Next'}</button>`}</div>
${q.typed ? `<p class="muted small">Press Enter to move on. Decimals are fine, for example 0.375. <button type="button" class="linkbtn" id="oaend">End round</button></p>` : `<p class="muted small"><button type="button" class="linkbtn" id="oaend">End test and see results</button></p>`}
</div>`;
    root.querySelectorAll('.oaopt').forEach(b => b.onclick = () => { S.ans[S.i] = +b.dataset.k; root.querySelectorAll('.oaopt').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); });
    const nx = document.getElementById('oanext'); if (nx) nx.onclick = () => S.i === n - 1 ? finish() : (S.i++, show());
    const pv = document.getElementById('oaprev'); if (pv) pv.onclick = () => { S.i--; show(); };
    document.getElementById('oaend').onclick = finish;
    const f = document.getElementById('oaf');
    if (f) { const inp = document.getElementById('oain'); inp.focus(); f.onsubmit = e => { e.preventDefault(); S.ans[S.i] = inp.value.trim() === '' ? null : inp.value.trim(); if (S.i === n - 1) finish(); else { S.i++; show(); } }; }
  }
  const right = (q, a) => q.typed ? (a !== null && Math.abs(parseFloat(String(a).replace(/,/g, '')) - q.ans) < 1e-6) : a === q.a;
  function finish() {
    clearInterval(timer); if (!S) return;
    const n = S.qs.length, ok = S.qs.filter((q, i) => right(q, S.ans[i])).length, p = Math.round(ok / n * 100), used = Math.round((Date.now() - S.t0) / 1000);
    if (window.vt) vt('test_finish', TEST + ':' + (S.pro ? 'pro' : 'free') + ':' + p);
    const hist = LS.get('veleta_oa_hist', []); hist.push({ t: TEST, d: new Date().toISOString().slice(0, 10), p }); LS.set('veleta_oa_hist', hist.slice(-200));
    const secs = {}; S.qs.forEach((q, i) => { const s = secs[q.sec] || (secs[q.sec] = [0, 0]); s[1]++; if (right(q, S.ans[i])) s[0]++; });
    const verdict = p >= 80 ? 'Strong. Scores like this usually pass the online test stage.' : p >= 60 ? 'Borderline. Many firms set the bar around here, so a bit more practice would make you safer.' : 'Below the usual pass mark. Review the explanations below and try again.';
    root.innerHTML = `<div class="oacard">
<div class="cvscore"><div class="n">${ok}<span>/${n}</span></div><div><b>${p}% · ${clock(used)} used</b><p>${verdict}</p></div></div>
${Object.keys(secs).length > 1 ? `<table class="oasec">${Object.entries(secs).map(([k, [a, b]]) => `<tr><th>${esc(k)}</th><td>${a} / ${b}</td></tr>`).join('')}</table>` : ''}
<div class="cta"><button class="btn" id="oaagain" type="button">${S.pro ? 'New test' : 'Back to start'}</button>${!S.pro ? '<a class="btn ghost" href="/pro/">Unlock unlimited tests with Pro</a>' : ''}</div>
${!S.pro ? `<div class="oaup"><b>Most applicants are rejected at the online test stage.</b> Veleta Pro gives you unlimited fresh numerical tests, the full verbal, critical thinking and situational banks, unlimited mental maths and your score history. <a href="/pro/">See Veleta Pro</a></div>` : ''}
<h3 class="sub">Review your answers</h3>
<ol class="oarev">${S.qs.map((q, i) => { const a = S.ans[i], good = right(q, a); return `<li class="${good ? 'ok' : 'no'}"><p>${q.typed ? esc(q.q) + ' =' : q.q}</p><p><b>${good ? 'Correct' : 'Your answer: ' + (a === null ? 'none' : esc(q.typed ? a : q.o[a]))}</b>${good ? '' : ` · Correct answer: <b>${esc(q.typed ? (Math.round(q.ans * 1000) / 1000) : q.o[q.a])}</b>`}</p>${q.e ? `<p class="muted">${esc(q.e)}</p>` : ''}</li>`; }).join('')}</ol>
</div>`;
    document.getElementById('oaagain').onclick = intro;
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    S = null;
  }
  intro();
})();
