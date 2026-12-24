/* Checks generated Veleta Pro questions: each must have distinct options and exactly one option that the
   independent solver agrees is correct, at every difficulty level. Usage: node tools/verify-oa.js [count] */
const G = require('../assets/oa-gen.js');
global.window = {}; require('../assets/oa-bank.js'); const B = window.OA_BANK;
const N = +process.argv[2] || 1000; let fail = 0; const topics = {};
function check(label, q) {
  const c = G.solve(q), distinct = new Set(q.o).size === q.o.length;
  topics[q.topic] = (topics[q.topic] || 0) + 1;
  if (!(distinct && c.length === 1 && c[0] === q.a && q.e && q.q)) { fail++; if (fail < 8) console.log('FAIL', label, JSON.stringify({ q: q.q, o: q.o, a: q.a, solved: c })); }
}
for (const [name, gen] of [['numerical', G.numerical], ['logical', G.logical]]) for (const L of [1, 2, 3]) {
  let made = 0; while (made < N) { const batch = gen(20, L); if (!batch.length) { console.log('EMPTY', name, L); fail++; break; } for (const q of batch) { if (made >= N) break; check(name + ' L' + L, q); made++; } }
  console.log(`${name} level ${L}: ${made} checked`);
}
for (const seed of [20261211]) { const a = JSON.stringify(G.numerical(4, 1, seed).map(q => q.q)), b = JSON.stringify(G.numerical(4, 1, seed).map(q => q.q)); if (a !== b) { fail++; console.log('FAIL free test not stable'); } }
B.sjt.forEach((x, i) => { if (!(x.o.length === 4 && new Set(x.o).size === 4 && x.a >= 0 && x.a < 4 && x.e && x.tag && x.s)) { fail++; console.log('FAIL sjt', i); } });
console.log('situational judgement:', B.sjt.length, 'questions; topics seen:', Object.keys(topics).length);
console.log(fail ? `${fail} FAILURES` : 'ALL PASSED'); process.exit(fail ? 1 : 0);
