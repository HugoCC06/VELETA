/* Veleta Pro question generators. Pure functions: no page, no network.
   Every generated question carries `v`, the raw inputs, so OA_GEN.solve(q) can work the answer out again
   independently and confirm that exactly one option is correct. Loaded by the test page and by tools/verify-oa.js. */
(function (root) {
  /* ---------- random numbers (seeded for the free test, so it is the same every time) ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = l => l[Math.floor(R() * l.length)];
  const shuffle = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const round = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;
  const num = (v, dp = 0) => round(v, dp).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });

  /* ---------- formats shared by generator and solver ---------- */
  const FMT = {
    spct1: x => (x < 0 ? '−' : '+') + num(Math.abs(x), 1) + '%',
    spct2: x => (x < 0 ? '−' : '+') + num(Math.abs(x), 2) + '%',
    pct1: x => num(x, 1) + '%',
    gbpm: x => '£' + num(x) + 'm',
    gbp2: x => '£' + num(x, 2),
    usd2: x => '$' + num(x, 2),
    int: x => num(x),
    raw: x => String(x)
  };
  const fmtCur = c => x => num(x, 2) + ' ' + c;
  const fmt = (f, x) => f.startsWith('cur:') ? fmtCur(f.slice(4))(x) : FMT[f](x);

  /* five options: the correct value plus plausible wrong ones, all distinct once formatted */
  function opts(correct, wrongs, f) {
    const F = x => fmt(f, x), c = F(correct), seen = new Set([c]), out = [c];
    for (const w of shuffle(wrongs)) { if (out.length >= 5) break; if (!isFinite(w)) continue; const s = F(w); if (!seen.has(s)) { seen.add(s); out.push(s); } }
    let k = 1; while (out.length < 5 && k < 60) { const w = correct * (1 + (k % 2 ? 1 : -1) * (0.04 + 0.03 * k)) + (correct === 0 ? k : 0); const s = F(w); if (!seen.has(s)) { seen.add(s); out.push(s); } k++; }
    const sh = shuffle(out); return { o: sh, a: sh.indexOf(c) };
  }
  const table = (cap, head, rows) => `<figure class="oat"><figcaption>${cap}</figcaption><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</tbody></table></figure>`;
  const Q = (o) => Object.assign({ sec: 'Numerical' }, o);

  /* =================== NUMERICAL REASONING =================== */
  function setRevenue(L) {
    const divs = shuffle(['Retail banking', 'Corporate banking', 'Wealth management', 'Global markets', 'Insurance', 'Payments']).slice(0, 4), yrs = [2023, 2024, 2025];
    const v = divs.map(() => { let x = L === 1 ? ri(12, 90) * 10 : ri(120, 900); return yrs.map((_, i) => i ? (x = L === 1 ? Math.round(x * (1 + ri(-2, 5) / 20) / 10) * 10 : Math.round(x * (1 + ri(-12, 25) / 100))) : x); });
    const data = table('Annual revenue by division (£ millions)', ['Division'].concat(yrs), divs.map((d, i) => [d].concat(v[i].map(x => num(x)))));
    const out = [];
    let i = ri(0, 3); const ch = (v[i][2] - v[i][0]) / v[i][0] * 100;
    out.push(Q(Object.assign({ topic: 'Percentage change', data, q: `By what percentage did ${divs[i]} revenue change between 2023 and 2025?`, e: `Change = (2025 − 2023) ÷ 2023 × 100 = (${num(v[i][2])} − ${num(v[i][0])}) ÷ ${num(v[i][0])} × 100 = ${num(ch, 1)}%.`, v: { k: 'pctchg', a: v[i][0], b: v[i][2], f: 'spct1' } },
      opts(ch, [(v[i][2] - v[i][0]) / v[i][2] * 100, (v[i][1] - v[i][0]) / v[i][0] * 100, (v[i][2] - v[i][1]) / v[i][1] * 100, ch * 1.1, -ch], 'spct1'))));
    i = ri(0, 3); const col = v.map(r => r[2]), tot = col.reduce((s, x) => s + x, 0), sh = col[i] / tot * 100;
    out.push(Q(Object.assign({ topic: 'Share of total', data, q: `What share of total 2025 revenue came from ${divs[i]}?`, e: `Total 2025 revenue = ${col.map(x => num(x)).join(' + ')} = £${num(tot)}m. Share = ${num(col[i])} ÷ ${num(tot)} × 100 = ${num(sh, 1)}%.`, v: { k: 'share', part: col[i], all: col, f: 'pct1' } },
      opts(sh, [col[i] / (tot - col[i]) * 100, v[i][1] / v.reduce((s, r) => s + r[1], 0) * 100, 25, sh + 3, sh - 2.5], 'pct1'))));
    if (L >= 2) {
      i = ri(0, 3); const f1 = v[i][2] / v[i][1], nxt = v[i][2] * f1;
      out.push(Q(Object.assign({ topic: 'Growth projection', data, q: `If ${divs[i]} revenue grows from 2025 to 2026 at the same percentage rate as from 2024 to 2025, what will its 2026 revenue be, to the nearest £1m?`, e: `Growth factor 2024→2025 = ${num(v[i][2])} ÷ ${num(v[i][1])} = ${f1.toFixed(4)}. 2026 = ${num(v[i][2])} × ${f1.toFixed(4)} = £${num(nxt)}m.`, v: { k: 'proj', a: v[i][1], b: v[i][2], f: 'gbpm' } },
        opts(nxt, [v[i][2] + (v[i][2] - v[i][1]), v[i][2] * (v[i][2] / v[i][0]), v[i][2] * 1.1, nxt * 0.95, nxt * 1.06], 'gbpm'))));
    }
    if (L === 3) {
      i = ri(0, 3); const cagr = (Math.sqrt(v[i][2] / v[i][0]) - 1) * 100;
      out.push(Q(Object.assign({ topic: 'Compound growth', data, q: `What was the average annual (compound) growth rate of ${divs[i]} revenue from 2023 to 2025?`, e: `Compound growth over two years: (2025 ÷ 2023)^(1/2) − 1 = (${num(v[i][2])} ÷ ${num(v[i][0])})^0.5 − 1 = ${num(cagr, 1)}% a year. Halving the total change would give the simple average, which is not the same.`, v: { k: 'cagr', a: v[i][0], b: v[i][2], n: 2, f: 'spct1' } },
        opts(cagr, [(v[i][2] - v[i][0]) / v[i][0] * 50, (v[i][2] - v[i][0]) / v[i][0] * 100, cagr + 0.8, cagr - 1.1, ((v[i][1] / v[i][0] - 1) + (v[i][2] / v[i][1] - 1)) * 50 + 0.35], 'spct1'))));
    }
    return out;
  }
  function setFx(L) {
    const r = { USD: ri(118, 136) / 100, EUR: ri(110, 121) / 100, JPY: ri(178, 202), CHF: ri(104, 116) / 100 }, fee = L === 1 ? 0 : pick([1, 1.5, 2, 2.5]);
    const data = table(`Exchange rates: units of currency per £1.${fee ? ` A bureau charges ${fee}% commission on the pounds exchanged.` : ''}`, ['Currency', 'Rate per £1'], [['US dollar (USD)', r.USD.toFixed(2)], ['Euro (EUR)', r.EUR.toFixed(2)], ['Japanese yen (JPY)', String(r.JPY)], ['Swiss franc (CHF)', r.CHF.toFixed(2)]]);
    const out = [];
    const amt = pick([450, 750, 1200, 1800, 2500]), c = pick(['USD', 'EUR', 'CHF']), got = amt * (1 - fee / 100) * r[c];
    out.push(Q(Object.assign({ topic: 'Currency conversion', data, q: `A customer exchanges £${num(amt)} into ${c}${fee ? ' at the bureau' : ''}. How much ${c} do they receive${fee ? ' after commission' : ''}?`, e: fee ? `£${num(amt)} × (1 − ${fee}%) = £${num(amt * (1 - fee / 100), 2)}. Then × ${r[c]} = ${num(got, 2)} ${c}.` : `£${num(amt)} × ${r[c]} = ${num(got, 2)} ${c}.`, v: { k: 'fx', amt, fee, rate: r[c], f: 'cur:' + c } },
      opts(got, [amt * r[c] * (1 - 2 * fee / 100), amt * r[c] * (1 + fee / 100) + (fee ? 0 : amt * 0.01), amt / r[c], amt * r[c] - 10, got * 1.02], 'cur:' + c))));
    const e = pick([500, 800, 1500, 2000]), usd = e / r.EUR * r.USD;
    out.push(Q(Object.assign({ topic: 'Cross rates', data, q: `Ignoring commission, how many US dollars are equivalent to €${num(e)}?`, e: `Convert euros to pounds, then pounds to dollars: €${num(e)} ÷ ${r.EUR} = £${num(e / r.EUR, 2)}. × ${r.USD} = $${num(usd, 2)}.`, v: { k: 'cross', amt: e, from: r.EUR, to: r.USD, f: 'usd2' } },
      opts(usd, [e * r.EUR * r.USD, e * r.USD, e / r.USD * r.EUR, usd * 1.03, usd * 0.97], 'usd2'))));
    if (L === 3) {
      const c2 = pick(['USD', 'EUR', 'CHF']), recv = pick([600, 900, 1400, 2200]), need = recv / r[c2] / (1 - fee / 100);
      out.push(Q(Object.assign({ topic: 'Reverse calculation', data, q: `A customer wants to receive exactly ${num(recv)} ${c2} after commission. How many pounds must they hand over, to the nearest penny?`, e: `Pounds after commission needed = ${num(recv)} ÷ ${r[c2]} = £${num(recv / r[c2], 2)}. That is ${100 - fee}% of what they hand over, so £${num(recv / r[c2], 2)} ÷ ${(1 - fee / 100).toFixed(3)} = £${num(need, 2)}.`, v: { k: 'fxrev', recv, fee, rate: r[c2], f: 'gbp2' } },
        opts(need, [recv / r[c2] * (1 + fee / 100), recv / r[c2], recv * r[c2], need * 1.01 + 3, need * 0.985], 'gbp2'))));
    }
    return out;
  }
  function setStaff(L) {
    const offs = ['London', 'New York', 'Frankfurt', 'Hong Kong'], n = offs.map(() => ri(20, 150) * 10), p = offs.map(() => L === 1 ? ri(8, 18) * 5 : ri(40, 90));
    const data = table('Staff survey: number of staff and percentage satisfied with training', ['Office', 'Staff', 'Satisfied'], offs.map((o, i) => [o, num(n[i]), p[i] + '%']));
    const out = [];
    let i = ri(0, 3); const s = n[i] * p[i] / 100;
    out.push(Q(Object.assign({ topic: 'Percentages of a total', data, q: `How many staff in ${offs[i]} are satisfied with training?`, e: `${num(n[i])} × ${p[i]}% = ${num(s)}.`, v: { k: 'pctof', n: n[i], p: p[i], f: 'int' } },
      opts(s, [n[i] * (100 - p[i]) / 100, n[i] / p[i] * 10, s + 10, s * 1.1, s - 15], 'int'))));
    if (L >= 2) {
      let a = ri(0, 3), b = (a + ri(1, 3)) % 4; if (n[a] * (100 - p[a]) < n[b] * (100 - p[b])) [a, b] = [b, a];
      const dA = n[a] * (100 - p[a]) / 100, dB = n[b] * (100 - p[b]) / 100;
      if (dA !== dB) out.push(Q(Object.assign({ topic: 'Differences', data, q: `How many more staff are not satisfied with training in ${offs[a]} than in ${offs[b]}?`, e: `${offs[a]}: ${num(n[a])} × ${100 - p[a]}% = ${num(dA)}. ${offs[b]}: ${num(n[b])} × ${100 - p[b]}% = ${num(dB)}. Difference = ${num(dA - dB)}.`, v: { k: 'diffnot', na: n[a], pa: p[a], nb: n[b], pb: p[b], f: 'int' } },
        opts(dA - dB, [Math.abs(n[a] * p[a] / 100 - n[b] * p[b] / 100), Math.abs(n[a] - n[b]), Math.abs(p[b] - p[a]) * 10, dA - dB + 20, (dA - dB) * 1.15], 'int'))));
      const tot = n.reduce((x, y) => x + y, 0), sat = n.reduce((x, y, k) => x + y * p[k] / 100, 0), ov = sat / tot * 100;
      out.push(Q(Object.assign({ topic: 'Weighted averages', data, q: 'Across all four offices, what percentage of staff are satisfied with training?', e: `Satisfied staff = ${n.map((x, k) => `${num(x)} × ${p[k]}%`).join(' + ')} = ${num(sat)}. Out of ${num(tot)} staff: ${num(sat)} ÷ ${num(tot)} × 100 = ${num(ov, 1)}%. Averaging the four percentages would ignore office sizes.`, v: { k: 'wavg', n, p, f: 'pct1' } },
        opts(ov, [p.reduce((x, y) => x + y, 0) / 4, ov + 2.4, ov - 3.1, Math.max(...p), 100 - ov], 'pct1'))));
    }
    if (L === 3) {
      const i2 = ri(0, 3), hire = ri(4, 12) * 10, hp = ri(5, 9) * 10, np = (n[i2] * p[i2] / 100 + hire * hp / 100) / (n[i2] + hire) * 100;
      out.push(Q(Object.assign({ topic: 'Changing totals', data, q: `${offs[i2]} hires ${hire} new staff, of whom ${hp}% are satisfied with training. What percentage of ${offs[i2]} staff are now satisfied?`, e: `Satisfied now = ${num(n[i2] * p[i2] / 100)} + ${num(hire * hp / 100)} = ${num(n[i2] * p[i2] / 100 + hire * hp / 100)}. Staff now = ${num(n[i2] + hire)}. ${num(n[i2] * p[i2] / 100 + hire * hp / 100)} ÷ ${num(n[i2] + hire)} × 100 = ${num(np, 1)}%.`, v: { k: 'newpct', n: n[i2], p: p[i2], h: hire, hp, f: 'pct1' } },
        opts(np, [(p[i2] + hp) / 2, (n[i2] * p[i2] / 100 + hire * hp / 100) / n[i2] * 100, p[i2] + hp / 10, np + 1.7, np - 1.3], 'pct1'))));
    }
    return out;
  }
  function setPortfolio(L) {
    const st = shuffle(['Unilever', 'BP', 'HSBC', 'AstraZeneca', 'Tesco', 'Rolls-Royce', 'Barclays', 'Diageo']).slice(0, 4);
    const mon = st.map(() => ri(150, 1200) / 100), fri = mon.map(m => round(m * (1 + ri(-8, 9) / 100), 2)), sh = st.map(() => ri(5, 40) * 10);
    const data = table('A portfolio’s holdings and share prices (£) on Monday and Friday', ['Company', 'Shares held', 'Monday', 'Friday'], st.map((s, i) => [s, num(sh[i]), mon[i].toFixed(2), fri[i].toFixed(2)]));
    const out = [];
    let i = ri(0, 3); const hv = sh[i] * fri[i];
    out.push(Q(Object.assign({ topic: 'Multiplication with money', data, q: `What is the portfolio’s holding in ${st[i]} worth on Friday?`, e: `${num(sh[i])} shares × £${fri[i].toFixed(2)} = £${num(hv, 2)}.`, v: { k: 'mul', a: sh[i], b: fri[i], f: 'gbp2' } },
      opts(hv, [sh[i] * mon[i], sh[i] * (fri[i] - mon[i]), hv * 1.1, hv + sh[i], hv / 10], 'gbp2'))));
    if (L >= 2) {
      const vm = sh.reduce((x, y, k) => x + y * mon[k], 0), vf = sh.reduce((x, y, k) => x + y * fri[k], 0), pc = (vf - vm) / vm * 100;
      out.push(Q(Object.assign({ topic: 'Percentage change', data, q: 'By what percentage did the total value of the portfolio change from Monday to Friday?', e: `Monday value = £${num(vm, 2)}, Friday value = £${num(vf, 2)}. (${num(vf, 2)} − ${num(vm, 2)}) ÷ ${num(vm, 2)} × 100 = ${num(pc, 2)}%. Averaging each share’s own change would ignore how many of each are held.`, v: { k: 'pctchg2', sh, a: mon, b: fri, f: 'spct2' } },
        opts(pc, [(vf - vm) / vf * 100, fri.reduce((s, f, k) => s + (f - mon[k]) / mon[k], 0) / 4 * 100, pc * 1.5 + 0.3, -pc, pc + 1.1], 'spct2'))));
    }
    if (L === 3) {
      const contrib = sh.map((s, k) => s * (fri[k] - mon[k])), best = contrib.indexOf(Math.max(...contrib));
      if (contrib.filter(c => c === contrib[best]).length === 1) {
        const lab = shuffle(st.slice());
        out.push(Q({ topic: 'Comparing contributions', data, q: 'Which holding added the most to the portfolio’s value in pounds between Monday and Friday?', o: lab, a: lab.indexOf(st[best]), e: `Gain in pounds = shares × (Friday − Monday): ${st.map((s, k) => `${s} £${num(contrib[k], 2)}`).join(', ')}. The biggest percentage mover is not always the biggest gain in pounds.`, v: { k: 'argmax', names: st, sh, a: mon, b: fri } }));
      }
    }
    return out;
  }
  const NUM_SETS = [setRevenue, setFx, setStaff, setPortfolio];
  function numerical(n, level, seed) {
    R = seed ? rng(seed) : Math.random;
    let qs = [], guard = 0;
    while (qs.filter(ok).length < n && guard++ < 50) { for (const f of shuffle(NUM_SETS)) { qs = qs.concat(f(level)); if (qs.filter(ok).length >= n) break; } }
    R = Math.random;
    return qs.filter(ok).slice(0, n).map(q => Object.assign(q, { level }));
  }

  /* =================== LOGICAL REASONING =================== */
  /* Every rule the solver knows. A question is only kept if exactly one option fits ANY rule that fits the shown terms. */
  const exactInt = x => Math.abs(x - Math.round(x)) < 1e-9;
  function predictions(t) {
    const P = new Set(), n = t.length, add = x => { if (isFinite(x) && exactInt(x)) P.add(Math.round(x)); };
    const diffs = a => a.slice(1).map((x, i) => x - a[i]);
    const allEq = a => a.length > 0 && a.every(x => Math.abs(x - a[0]) < 1e-9);
    const d1 = diffs(t), d2 = diffs(d1), d3 = diffs(d2);
    if (allEq(d1)) add(t[n - 1] + d1[0]);
    if (allEq(d2)) add(t[n - 1] + d1[d1.length - 1] + d2[0]);
    if (d3.length >= 2 && allEq(d3)) add(t[n - 1] + d1[d1.length - 1] + d2[d2.length - 1] + d3[0]);
    if (t.every(x => x !== 0)) { const q = t.slice(1).map((x, i) => x / t[i]); if (allEq(q)) add(t[n - 1] * q[0]); }
    if (n >= 3 && t.slice(2).every((x, i) => x === t[i] + t[i + 1])) add(t[n - 1] + t[n - 2]);
    if (n >= 3 && t[1] !== t[0]) { const k = (t[2] - t[1]) / (t[1] - t[0]), c = t[1] - k * t[0]; if (t.slice(1).every((x, i) => Math.abs(x - (k * t[i] + c)) < 1e-9)) add(k * t[n - 1] + c); }
    const odd = t.filter((_, i) => i % 2 === 0), even = t.filter((_, i) => i % 2 === 1), nextIsOdd = n % 2 === 0, grp = nextIsOdd ? odd : even;
    if (grp.length >= 2) { const dg = diffs(grp); if (allEq(dg)) add(grp[grp.length - 1] + dg[0]); if (grp.every(x => x !== 0)) { const qg = grp.slice(1).map((x, i) => x / grp[i]); if (allEq(qg)) add(grp[grp.length - 1] * qg[0]); } }
    for (const pw of [2, 3]) for (let s = -3; s <= 12; s++) { const k = t[0] - Math.pow(s, pw); if (t.every((x, i) => x === Math.pow(s + i, pw) + k)) add(Math.pow(s + n, pw) + k); }
    if (d1.length >= 2) { const r = d1.slice(1).map((x, i) => d1[i] !== 0 ? x / d1[i] : NaN); if (allEq(r) && isFinite(r[0])) add(t[n - 1] + d1[d1.length - 1] * r[0]); }
    if (d1.length >= 3) { const a2 = d1.filter((_, i) => i % 2 === 0), b2 = d1.filter((_, i) => i % 2 === 1); if (allEq(a2) && allEq(b2)) add(t[n - 1] + (d1.length % 2 === 0 ? a2[0] : b2[0])); }
    return P;
  }
  const L2N = c => c.charCodeAt(0) - 64, N2L = x => String.fromCharCode(64 + x);
  function seqTerms(level) {
    const lv = level;
    const R1 = [
      () => { const a = ri(1, 40), d = ri(2, 12) * pick([1, 1, -1]); return { t: [0, 1, 2, 3, 4, 5].map(i => a + d * i + (d < 0 ? 60 : 0)), why: `Each term changes by ${d > 0 ? '+' : '−'}${Math.abs(d)}.` }; },
      () => { const a = ri(1, 6), r = pick([2, 3]); return { t: [0, 1, 2, 3, 4].map(i => a * Math.pow(r, i)), why: `Each term is ${r} times the one before.` }; },
      () => { const a = ri(5, 40), x = ri(2, 9), y = ri(2, 9); if (x === y) return null; const t = [a]; for (let i = 1; i < 6; i++) t.push(t[i - 1] + (i % 2 ? x : -y)); return { t, why: `The steps alternate: +${x}, −${y}.` }; }
    ];
    const R2 = [
      () => { const a = ri(1, 20), d = ri(1, 6), dd = ri(1, 4); const t = [a]; for (let i = 1; i < 6; i++) t.push(t[i - 1] + d + dd * (i - 1)); return { t, why: `The gaps grow by ${dd} each time (+${d}, +${d + dd}, +${d + 2 * dd}…).` }; },
      () => { const s = ri(1, 6), k = ri(-5, 9); return { t: [0, 1, 2, 3, 4].map(i => (s + i) * (s + i) + k), why: `Square numbers from ${s}² ${k >= 0 ? 'plus ' + k : 'minus ' + (-k)}.` }; },
      () => { const a = ri(1, 20), b = ri(30, 60), da = ri(2, 6), db = -ri(2, 6); const t = []; for (let i = 0; i < 6; i++) t.push(i % 2 === 0 ? a + da * (i / 2) : b + db * ((i - 1) / 2)); return { t, why: `Two sequences take turns: one goes up by ${da}, the other down by ${-db}.` }; },
      () => { const a = ri(2, 6), m = pick([2, 3]), c = ri(1, 4) * pick([1, -1]); const t = [a]; for (let i = 1; i < 5; i++) t.push(t[i - 1] * m + c); if (t[1] <= 0) return null; return { t, why: `Each term is the one before × ${m} ${c > 0 ? '+ ' + c : '− ' + (-c)}.` }; }
    ];
    const R3 = [
      () => { const a = ri(1, 5), b = ri(2, 8); const t = [a, b]; for (let i = 2; i < 7; i++) t.push(t[i - 1] + t[i - 2]); return { t, why: 'Each term is the sum of the two before it.' }; },
      () => { const s = ri(1, 4), k = ri(-6, 10); return { t: [0, 1, 2, 3, 4].map(i => Math.pow(s + i, 3) + k), why: `Cube numbers from ${s}³ ${k >= 0 ? 'plus ' + k : 'minus ' + (-k)}.` }; },
      () => { const a = ri(1, 4), r = 2, b = ri(20, 40), d = ri(3, 7); const t = []; for (let i = 0; i < 7; i++) t.push(i % 2 === 0 ? a * Math.pow(r, i / 2) : b - d * ((i - 1) / 2)); return { t, why: `Two sequences take turns: one doubles, the other falls by ${d}.` }; },
      () => { const a = ri(2, 9), d = ri(1, 3), m = 2; const t = [a]; let g = d; for (let i = 1; i < 6; i++) { t.push(t[i - 1] + g); g *= m; } return { t, why: `The gaps double each time (+${d}, +${2 * d}, +${4 * d}…).` }; },
      () => { const a = ri(1, 9), m = 3, c = -ri(1, 3); const t = [a]; for (let i = 1; i < 5; i++) t.push(t[i - 1] * m + c); if (t[1] <= 0) return null; return { t, why: `Each term is the one before × 3 − ${-c}.` }; }
    ];
    const pool = lv === 1 ? R1 : lv === 2 ? R2 : R3;
    let g = null; while (!g) g = pick(pool)();
    return g;
  }
  function seqQuestion(level, letters) {
    for (let tries = 0; tries < 200; tries++) {
      let g;
      if (letters) {
        const st = ri(1, 6), k = level === 1 ? ri(2, 4) : level === 2 ? ri(3, 5) : 0;
        if (level === 3) { const t = [st]; for (let i = 1; i < 5; i++) t.push(t[i - 1] + i); g = { t: t.concat([t[4] + 5]), why: 'The gaps between letters grow by one each time (+1, +2, +3…).' }; }
        else { const t = [0, 1, 2, 3, 4, 5].map(i => st + k * i); g = { t, why: `Each letter moves ${k} places forward in the alphabet.` }; }
        if (g.t[g.t.length - 1] > 26) continue;
      } else g = seqTerms(level);
      const shown = g.t.slice(0, -1), ans = g.t[g.t.length - 1];
      if (shown.some(x => !exactInt(x) || Math.abs(x) > 9999) || !exactInt(ans)) continue;
      const P = predictions(shown); if (!P.has(ans)) continue;
      const d = shown[shown.length - 1] - shown[shown.length - 2];
      const cand = shuffle([ans + 1, ans - 1, ans + 2, ans - 2, shown[shown.length - 1] + d, ans + d, ans * 2, ans + 3, ans - 3, ans + 10, ans - 10, ans + 5]).filter(x => x !== ans && !P.has(x) && (!letters || (x >= 1 && x <= 26)) && (letters || x > -1000));
      const wrong = [...new Set(cand)].slice(0, 4); if (wrong.length < 4) continue;
      const F = letters ? N2L : String, o = shuffle([ans].concat(wrong)), show = shown.map(F).join(',  ');
      return { sec: 'Logical', topic: letters ? 'Letter sequences' : 'Number sequences', level, q: `What comes next?  <span class="oaseq">${show},  ?</span>`, o: o.map(F), a: o.indexOf(ans), e: `${g.why} So the next ${letters ? 'letter' : 'number'} is ${F(ans)}.`, v: { k: letters ? 'lseq' : 'seq', shown } };
    }
    return null;
  }
  function codeQuestion(level) {
    const words = ['BANK', 'FUND', 'LOAN', 'BOND', 'CASH', 'DEBT', 'RISK', 'GAIN', 'COST', 'DEAL', 'HOLD', 'SELL', 'RATE', 'PLAN', 'GROW', 'MOVE', 'FIRM', 'TEAM'];
    for (let tries = 0; tries < 100; tries++) {
      const [w1, w2] = shuffle(words).slice(0, 2), k = level === 2 ? ri(1, 4) : ri(2, 5), rev = level === 3;
      const enc = w => { const s = w.split('').map(c => N2L((L2N(c) - 1 + k) % 26 + 1)).join(''); return rev ? s.split('').reverse().join('') : s; };
      const ans = enc(w2);
      const alt = [k - 1, k + 1, -k].map(kk => { const s = w2.split('').map(c => N2L(((L2N(c) - 1 + kk) % 26 + 26) % 26 + 1)).join(''); return rev ? s.split('').reverse().join('') : s; });
      const wrong = [...new Set(alt.concat([rev ? ans.split('').reverse().join('') : enc(w2).split('').reverse().join('')]))].filter(x => x !== ans).slice(0, 4);
      if (wrong.length < 4) continue;
      const o = shuffle([ans].concat(wrong));
      return { sec: 'Logical', topic: 'Codes', level, q: `In a code, <b>${w1}</b> is written as <b>${enc(w1)}</b>. How is <b>${w2}</b> written?`, o, a: o.indexOf(ans), e: `Each letter moves ${k} place${k > 1 ? 's' : ''} forward in the alphabet${rev ? ', and the result is written backwards' : ''}. ${w2} becomes ${ans}.`, v: { k: 'code', w1, c1: enc(w1), w2 } };
    }
    return null;
  }
  const OPS = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b };
  function gridPredictions(g) {
    /* g: 3x3 with g[2][2] null. Try each operation row-wise and column-wise; keep those that fit every complete row/column. */
    const P = new Set();
    for (const [op, f] of Object.entries(OPS)) {
      if ([0, 1].every(r => f(g[r][0], g[r][1]) === g[r][2])) P.add(f(g[2][0], g[2][1]));
      if ([0, 1].every(c => f(g[0][c], g[1][c]) === g[2][c])) P.add(f(g[0][2], g[1][2]));
    }
    const rs = [0, 1].map(r => g[r][0] + g[r][1] + g[r][2]); if (rs[0] === rs[1]) P.add(rs[0] - g[2][0] - g[2][1]);
    const cs = [0, 1].map(c => g[0][c] + g[1][c] + g[2][c]); if (cs[0] === cs[1]) P.add(cs[0] - g[0][2] - g[1][2]);
    return P;
  }
  function gridQuestion(level) {
    for (let tries = 0; tries < 200; tries++) {
      const op = level === 3 ? pick(['×', '−']) : '+', f = OPS[op];
      const g = [0, 1, 2].map(() => { const a = ri(2, level === 3 ? 9 : 20), b = ri(1, level === 3 ? 9 : 20); const [x, y] = op === '−' && b > a ? [b, a] : [a, b]; return [x, y, f(x, y)]; });
      const ans = g[2][2]; g[2][2] = null;
      const P = gridPredictions(g); if (!P.has(ans) || P.size !== 1) continue;
      const wrong = [...new Set(shuffle([ans + 1, ans - 1, ans + 2, ans - 2, g[2][0] + g[2][1], g[2][0] * g[2][1], Math.abs(g[2][0] - g[2][1]), ans + 10]))].filter(x => x !== ans && x >= 0 && !P.has(x)).slice(0, 4);
      if (wrong.length < 4) continue;
      const o = shuffle([ans].concat(wrong));
      const html = `<table class="oagrid">${g.map(r => `<tr>${r.map(c => `<td>${c === null ? '?' : c}</td>`).join('')}</tr>`).join('')}</table>`;
      return { sec: 'Logical', topic: 'Number grids', level, data: html, q: 'Which number replaces the question mark?', o: o.map(String), a: o.indexOf(ans), e: `In each row, the third number is the first ${op === '+' ? 'plus' : op === '×' ? 'times' : 'minus'} the second (${g[0][0]} ${op} ${g[0][1]} = ${g[0][2]}). So ${g[2][0]} ${op} ${g[2][1]} = ${ans}.`, v: { k: 'grid', g } };
    }
    return null;
  }
  function logical(n, level, seed) {
    R = seed ? rng(seed) : Math.random;
    const makers = level === 1 ? [() => seqQuestion(1), () => seqQuestion(1), () => seqQuestion(1, true)]
      : level === 2 ? [() => seqQuestion(2), () => seqQuestion(2), () => seqQuestion(2, true), () => codeQuestion(2), () => gridQuestion(2)]
        : [() => seqQuestion(3), () => seqQuestion(3), () => seqQuestion(3, true), () => codeQuestion(3), () => gridQuestion(3)];
    const out = []; let guard = 0;
    while (out.length < n && guard++ < n * 20) { const q = makers[out.length % makers.length](); if (q && ok(q)) out.push(q); }
    R = Math.random;
    return shuffle(out);
  }

  /* =================== INDEPENDENT SOLVER =================== */
  /* Works each answer out again from the raw inputs (v), without using the generator's stored answer.
     Returns the list of option indexes that are correct. */
  function solve(q) {
    const v = q.v || {}, hit = x => q.o.map((s, i) => (s === fmt(v.f, x) ? i : -1)).filter(i => i >= 0);
    switch (v.k) {
      case 'pctchg': return hit((v.b / v.a - 1) * 100);
      case 'share': return hit(v.part / v.all.reduce((a, b) => a + b, 0) * 100);
      case 'proj': return hit(v.b * v.b / v.a);
      case 'cagr': return hit((Math.pow(v.b / v.a, 1 / v.n) - 1) * 100);
      case 'fx': return hit(v.amt * v.rate * (100 - v.fee) / 100);
      case 'cross': return hit(v.amt * v.to / v.from);
      case 'fxrev': return hit(v.recv * 100 / (v.rate * (100 - v.fee)));
      case 'pctof': return hit(v.n * v.p / 100);
      case 'diffnot': return hit(v.na * (100 - v.pa) / 100 - v.nb * (100 - v.pb) / 100);
      case 'wavg': { let s = 0, t = 0; v.n.forEach((x, i) => { s += x * v.p[i]; t += x; }); return hit(s / t); }
      case 'newpct': return hit((v.n * v.p + v.h * v.hp) / (v.n + v.h));
      case 'mul': return hit(v.a * v.b);
      case 'pctchg2': { let m = 0, f = 0; v.sh.forEach((s, i) => { m += s * v.a[i]; f += s * v.b[i]; }); return hit((f - m) / m * 100); }
      case 'argmax': { const g = v.sh.map((s, i) => s * (v.b[i] - v.a[i])), mx = Math.max(...g); const names = v.names.filter((_, i) => g[i] === mx); return q.o.map((s, i) => (names.includes(s) ? i : -1)).filter(i => i >= 0); }
      case 'seq': { const P = predictions(v.shown); return q.o.map((s, i) => (P.has(Number(s)) ? i : -1)).filter(i => i >= 0); }
      case 'lseq': { const P = predictions(v.shown); return q.o.map((s, i) => (P.has(L2N(s)) ? i : -1)).filter(i => i >= 0); }
      case 'code': {
        const fits = []; for (let k = 1; k < 26; k++) for (const rev of [false, true]) {
          const enc = w => { const s = w.split('').map(c => N2L((L2N(c) - 1 + k) % 26 + 1)).join(''); return rev ? s.split('').reverse().join('') : s; };
          if (enc(v.w1) === v.c1) fits.push(enc(v.w2));
        }
        return q.o.map((s, i) => (fits.includes(s) ? i : -1)).filter(i => i >= 0);
      }
      case 'grid': { const P = gridPredictions(v.g); return q.o.map((s, i) => (P.has(Number(s)) ? i : -1)).filter(i => i >= 0); }
    }
    return [];
  }

  /* keep only questions the solver agrees have exactly one correct option */
  function ok(q) { const c = solve(q); return q.o.length >= 4 && new Set(q.o).size === q.o.length && c.length === 1 && c[0] === q.a; }

  const API = { ok, numerical, logical, solve, rng, FMT, version: 2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.OA_GEN = API;
})(typeof window !== 'undefined' ? window : globalThis);
