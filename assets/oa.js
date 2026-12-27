/* Veleta Pro: online test practice. Runs in the browser; nothing is sent anywhere except anonymous start/finish events.
   Numerical and logical questions come from assets/oa-gen.js; situational judgement, verbal and critical thinking from assets/oa-bank.js. */
(function () {
  const root = document.getElementById('oa'); if (!root) return;
  const TEST = root.dataset.test;
  const B = window.OA_BANK || {}, G = window.OA_GEN;
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
  /* PLACEHOLDER ACCESS CHECK. Pro is currently unlocked by a code stored in this browser. Replace with a server-verified licence before charging at scale. */
  const isPro = () => !!LS.get('veleta_pro', null);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = l => l[Math.floor(R() * l.length)];
  const shuffle = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const round = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;
  const LEVELS = ['Easy', 'Medium', 'Hard'];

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

  function sjtQs(list, seeded) { return list.map((x, n) => { if (seeded) R = rng(7 + n); const o = shuffle(x.o); R = Math.random; return { sec: 'Situational judgement', topic: x.tag, data: `<div class="oap">${esc(x.s)}</div>`, q: 'Which is the most effective response?', o, a: o.indexOf(x.o[x.a]), e: x.e }; }); }
  const starter = () => { const s = 20261224; const n = G.numerical(4, 1, s), l = G.logical(4, 1, s); R = rng(s); const j = shuffle(B.sjt).slice(0, 4); R = Math.random; return n.concat(l, sjtQs(j, true)); };

  /* per test: question count, seconds per question by level, who can take it */
  const CFG = {
    starter: { name: 'Free starter test', free: true, per: [60], make: () => starter(), note: '12 questions: 4 numerical, 4 logical and 4 situational judgement, at easy level. Free, the same each time.' },
    numerical: { name: 'Numerical reasoning', levels: true, per: [60, 75, 90], make: L => G.numerical(16, L), note: 'Pro: a new 16-question test every time, at the level you choose. Tables, percentages, currency, growth and averages.' },
    logical: { name: 'Logical reasoning', levels: true, per: [45, 60, 75], make: L => G.logical(16, L), note: 'Pro: a new 16-question test every time, at the level you choose. Number and letter sequences, codes and number grids.' },
    sjt: { name: 'Situational judgement', per: [60], make: () => sjtQs(shuffle(B.sjt).slice(0, 20)), note: 'Pro: 20 scenarios drawn from a bank of 40, with explanations.' },
    mental: { name: 'Mental maths', per: [6], legacyFree: () => mental(40), make: () => mental(80), freeNote: 'Free: one 40-question round a day, 4 minutes.', note: 'Pro: unlimited 80-question rounds, 8 minutes, like trading firm tests.' },
    verbal: { name: 'Verbal reasoning', per: [45], legacyFree: () => verbal(false), make: () => verbal(true), freeNote: 'Free sample: 2 passages, 8 statements.', note: 'Pro: 5 random passages from the full bank each time.' },
    critical: { name: 'Critical thinking', per: [50], legacyFree: () => critical(false), make: () => critical(true), freeNote: 'Free sample: 5 questions.', note: 'Pro: all 20 questions across five sections, shuffled.' }
  }[TEST];
  if (!CFG) return;
  const RUNKEY = 'veleta_oa_run_' + TEST;

  /* ---------- saved progress ---------- */
  function topicStats() { return LS.get('veleta_oa_topics', {}); }
  function addTopicStats(qs, ans, tm) {
    const all = topicStats();
    qs.forEach((q, i) => { const k = q.topic || q.sec; const t = all[k] || (all[k] = { r: 0, n: 0, s: 0 }); t.n++; t.s += Math.round((tm[i] || 0) / 1000); if (right(q, ans[i])) t.r++; });
    LS.set('veleta_oa_topics', all);
  }
  function weakest(stats, keys, min) {
    return Object.entries(stats).filter(([k, t]) => (!keys || keys.includes(k)) && t.n >= (min || 1)).map(([k, t]) => ({ k, acc: t.r / t.n, avg: t.s / t.n, r: t.r, n: t.n })).sort((a, b) => a.acc - b.acc || b.avg - a.avg).slice(0, 3);
  }

  let S = null, timer = null;
  const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  const save = () => { if (S) { tick(); LS.set(RUNKEY, Object.assign({}, S, { saved: Date.now() })); } };
  function tick() { if (S && S.qt) { S.tm[S.i] = (S.tm[S.i] || 0) + (Date.now() - S.qt); S.qt = Date.now(); } }

  function intro() {
    clearInterval(timer);
    const pro = isPro(), free = !!CFG.free, legacy = !pro && CFG.legacyFree, canTake = pro || free || legacy;
    const hist = LS.get('veleta_oa_hist', []).filter(h => h.t === TEST).slice(-8);
    const today = new Date().toISOString().slice(0, 10), usedToday = TEST === 'mental' && !pro && LS.get('veleta_mm_day', '') === today;
    const saved = LS.get(RUNKEY, null), resumable = saved && saved.left > 0 && Date.now() - saved.saved < 3 * 864e5 && (pro || free || !saved.pro);
    const level = LS.get('veleta_oa_level_' + TEST, 2);
    const w = weakest(topicStats(), null, 2);
    root.innerHTML = `<div class="oacard">
<div class="oarow"><span class="oatag">${free ? 'Free' : pro ? 'Pro' : legacy ? 'Free sample' : 'Pro'}</span><span class="muted small">${free || pro ? CFG.note : legacy ? CFG.freeNote : CFG.note}</span></div>
${!canTake ? `<p class="oalock">This test is part of <b>Veleta Pro</b>. Try the <a href="/practice/starter/">free starter test</a> first: 12 questions covering numerical, logical and situational judgement.</p><div class="cta"><a class="btn" href="/practice/starter/">Take the free starter test</a><a class="btn ghost" href="/pro/">See Veleta Pro</a></div>` : `
<p>Answer as many as you can before the timer ends. You can move back and forward between questions, and your progress is saved in this browser if you leave. Use a calculator and paper for numerical questions, as you would in the real test${TEST === 'mental' ? ', except here: mental maths tests ban calculators' : ''}.</p>
${CFG.levels && pro ? `<div class="oalv" role="radiogroup" aria-label="Difficulty">${LEVELS.map((l, i) => `<button type="button" role="radio" class="oalvb${level === i + 1 ? ' on' : ''}" aria-checked="${level === i + 1}" data-l="${i + 1}">${l}</button>`).join('')}</div>` : ''}
${resumable ? `<p class="oaresume">You have an unfinished test: question ${saved.i + 1} of ${saved.qs.length}, ${clock(saved.left)} left. <button type="button" class="btn ghost" id="oaresume">Resume</button></p>` : ''}
${usedToday ? `<p class="oalock">You have used today’s free round. Come back tomorrow, or unlock unlimited rounds with <a href="/pro/">Veleta Pro</a>.</p>` : `<button class="btn" id="oastart" type="button">${resumable ? 'Start again' : free ? 'Start the free test' : pro ? 'Start a new test' : 'Start the free sample'}</button>`}
${!pro && !free ? `<p class="muted small">${CFG.note} <a href="/pro/">See Veleta Pro</a></p>` : ''}
${!pro && free ? `<p class="muted small">Want more? Veleta Pro has unlimited numerical and logical tests at three levels, and 40 situational judgement scenarios. <a href="/pro/">See Veleta Pro</a></p>` : ''}`}
${w.length ? `<h3 class="sub">Your weakest areas so far</h3><table class="oasec">${w.map(x => `<tr><th>${esc(x.k)}</th><td>${x.r} of ${x.n} right</td><td>${Math.round(x.avg)}s a question</td></tr>`).join('')}</table>` : ''}
${hist.length ? `<h3 class="sub">Your recent scores</h3><div class="oahist">${hist.map(h => `<div title="${h.d}${h.l ? ' · ' + LEVELS[h.l - 1] : ''}"><span style="height:${Math.max(4, h.p)}%"></span><b>${h.p}%</b></div>`).join('')}</div>` : ''}
</div>`;
    root.querySelectorAll('.oalvb').forEach(b => b.onclick = () => { LS.set('veleta_oa_level_' + TEST, +b.dataset.l); intro(); });
    const b = document.getElementById('oastart'); if (b) b.onclick = () => { LS.del(RUNKEY); start(); };
    const rb = document.getElementById('oaresume'); if (rb) rb.onclick = () => resume(saved);
  }
  function start() {
    const pro = isPro(), L = CFG.levels ? LS.get('veleta_oa_level_' + TEST, 2) : 1;
    const qs = pro || CFG.free ? CFG.make(L) : CFG.legacyFree();
    if (TEST === 'mental' && !pro) LS.set('veleta_mm_day', new Date().toISOString().slice(0, 10));
    const per = CFG.per[Math.min(L, CFG.per.length) - 1];
    S = { qs, ans: qs.map(() => null), tm: qs.map(() => 0), i: 0, left: qs.length * per, total: qs.length * per, t0: Date.now(), pro, L: CFG.levels ? L : 0 };
    if (window.vt) vt('test_start', TEST + ':' + (CFG.free ? 'free' : pro ? 'pro' : 'free') + (S.L ? ':L' + S.L : ''));
    run();
  }
  function resume(saved) { S = saved; delete S.saved; run(); }
  function run() {
    clearInterval(timer);
    timer = setInterval(() => { S.left--; const el = document.getElementById('oatime'); if (el) el.textContent = clock(S.left); if (S.left % 5 === 0) save(); if (S.left <= 0) finish(); }, 1000);
    show();
  }
  function go(i) { tick(); S.i = i; save(); show(); }
  function show() {
    const q = S.qs[S.i], n = S.qs.length; S.qt = Date.now();
    root.innerHTML = `<div class="oacard oarun">
<div class="oabar"><span>${esc(CFG.name)}${S.L ? ' · ' + LEVELS[S.L - 1] : ''} · Question ${S.i + 1} of ${n}</span><span id="oatime" class="oatime">${clock(S.left)}</span></div>
<div class="oaprog"><span style="width:${S.i / n * 100}%"></span></div>
${q.data ? `<div class="oadata">${q.data}</div>` : ''}
<p class="oaq">${q.typed ? `<span class="oabig">${esc(q.q)} =</span>` : q.q}</p>
${q.typed ? `<form id="oaf" autocomplete="off"><input id="oain" inputmode="decimal" aria-label="Your answer" value="${S.ans[S.i] ?? ''}"><button class="btn" type="submit">Next</button></form>`
        : `<div class="oaopts" role="radiogroup">${q.o.map((o, k) => `<button type="button" role="radio" aria-checked="${S.ans[S.i] === k}" class="oaopt${S.ans[S.i] === k ? ' on' : ''}" data-k="${k}"><span>${String.fromCharCode(65 + k)}</span>${esc(o)}</button>`).join('')}</div>`}
<div class="oanav">${S.i ? '<button type="button" class="btn ghost" id="oaprev">Back</button>' : '<span></span>'}${q.typed ? '' : `<button type="button" class="btn" id="oanext">${S.i === n - 1 ? 'Finish' : 'Next'}</button>`}</div>
<p class="muted small">${q.typed ? 'Press Enter to move on. Decimals are fine, for example 0.375. ' : ''}<button type="button" class="linkbtn" id="oaend">End test and see results</button></p>
</div>`;
    root.querySelectorAll('.oaopt').forEach(b => b.onclick = () => { S.ans[S.i] = +b.dataset.k; root.querySelectorAll('.oaopt').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); save(); });
    const nx = document.getElementById('oanext'); if (nx) nx.onclick = () => S.i === n - 1 ? finish() : go(S.i + 1);
    const pv = document.getElementById('oaprev'); if (pv) pv.onclick = () => go(S.i - 1);
    document.getElementById('oaend').onclick = finish;
    const f = document.getElementById('oaf');
    if (f) { const inp = document.getElementById('oain'); inp.focus(); f.onsubmit = e => { e.preventDefault(); S.ans[S.i] = inp.value.trim() === '' ? null : inp.value.trim(); if (S.i === n - 1) finish(); else go(S.i + 1); }; }
  }
  const right = (q, a) => q.typed ? (a !== null && Math.abs(parseFloat(String(a).replace(/,/g, '')) - q.ans) < 1e-6) : a === q.a;
  function finish() {
    clearInterval(timer); if (!S) return; tick();
    const n = S.qs.length, ok = S.qs.filter((q, i) => right(q, S.ans[i])).length, p = Math.round(ok / n * 100), used = Math.min(S.total, Math.round(S.tm.reduce((a, b) => a + b, 0) / 1000));
    if (window.vt) vt('test_finish', TEST + ':' + (CFG.free ? 'free' : S.pro ? 'pro' : 'free') + ':' + p);
    const hist = LS.get('veleta_oa_hist', []); hist.push({ t: TEST, d: new Date().toISOString().slice(0, 10), p, l: S.L || undefined }); LS.set('veleta_oa_hist', hist.slice(-200));
    addTopicStats(S.qs, S.ans, S.tm); LS.del(RUNKEY);
    const by = {}; S.qs.forEach((q, i) => { const k = q.topic || q.sec; const t = by[k] || (by[k] = { r: 0, n: 0, s: 0 }); t.n++; t.s += (S.tm[i] || 0) / 1000; if (right(q, S.ans[i])) t.r++; });
    const weak = weakest(by).filter(x => x.acc < 1);
    const verdict = p >= 80 ? 'Strong. Scores like this usually pass the online test stage.' : p >= 60 ? 'Borderline. Many firms set the bar around here, so a bit more practice would make you safer.' : 'Below the usual pass mark. Work through the explanations below and try again.';
    const ansText = (q, a) => a === null || a === undefined ? 'No answer' : q.typed ? String(a) : q.o[a];
    const corrText = q => q.typed ? String(Math.round(q.ans * 1000) / 1000) : q.o[q.a];
    const pro = S.pro, free = !!CFG.free;
    root.innerHTML = `<div class="oacard">
<div class="cvscore"><div class="n">${ok}<span>/${n}</span></div><div><b>${p}% · ${clock(used)} used${S.L ? ' · ' + LEVELS[S.L - 1] : ''}</b><p>${verdict}</p></div></div>
<h3 class="sub">Your weakest areas in this test</h3>
${weak.length ? `<table class="oasec">${weak.map(x => `<tr><th>${esc(x.k)}</th><td>${x.r} of ${x.n} right</td><td>${Math.round(x.avg)}s a question</td></tr>`).join('')}</table>` : '<p class="muted">None: you got every question type right.</p>'}
<h3 class="sub">Score by question type</h3>
<table class="oasec">${Object.entries(by).map(([k, t]) => `<tr><th>${esc(k)}</th><td>${t.r} / ${t.n}</td><td>${Math.round(t.s / t.n)}s avg</td></tr>`).join('')}</table>
<div class="cta"><button class="btn" id="oaagain" type="button">${pro && !free ? 'New test' : 'Back to start'}</button>${!pro ? '<a class="btn ghost" href="/pro/">Unlock unlimited tests with Pro</a>' : ''}</div>
<section class="nlbox nlalert" aria-label="Email sign-up"><h2>One free practice question every Sunday</h2><p>Plus every spring week and internship deadline for the week ahead, so you keep practising between tests. Free, unsubscribe any time.</p><form class="nlf" novalidate data-w="oa:${esc(TEST)}:${p}|${esc(weak.slice(0, 3).map(x => x.k).join('/'))}" data-ok="Done. Your first question comes on Sunday."><label class="vh" for="oanl">Email address</label><input id="oanl" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Send it to me</button></form><p class="st" role="status" aria-live="polite"></p></section>
${!pro ? `<div class="oaup"><b>Most applicants are rejected at the online test stage.</b> Veleta Pro gives you unlimited numerical and logical tests at three levels, 40 situational judgement scenarios and progress tracking. <a href="/pro/">See Veleta Pro</a></div>` : ''}
<h3 class="sub">Every answer, worked through</h3>
<ol class="oarev">${S.qs.map((q, i) => { const a = S.ans[i], good = right(q, a); return `<li class="${good ? 'ok' : 'no'}"><p class="oarevh"><span>${esc(q.topic || q.sec)}</span><span>${Math.round((S.tm[i] || 0) / 1000)}s</span><span class="${good ? 'okt' : 'not'}">${good ? 'Correct' : a === null ? 'Not answered' : 'Wrong'}</span></p><p>${q.typed ? esc(q.q) + ' =' : q.q}</p><p>Your answer: <b>${esc(ansText(q, a))}</b>${good ? '' : ` · Correct answer: <b>${esc(corrText(q))}</b>`}</p>${q.e ? `<p class="muted">${esc(q.e)}</p>` : ''}</li>`; }).join('')}</ol>
</div>`;
    document.getElementById('oaagain').onclick = intro;
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    S = null;
  }
  window.addEventListener('pagehide', save);
  intro();
})();
