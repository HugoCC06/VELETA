/* Veleta CV checker: runs entirely in the browser. Nothing is uploaded. */
(function () {
  const $ = s => document.querySelector(s);
  const ta = $('#cvtext'), out = $('#cvout'), file = $('#cvfile'), st = $('#cvst');

  const VERBS = 'achieved analysed analyzed advised assessed automated built calculated championed coached collaborated completed conducted coordinated created cut debated delivered designed developed directed drafted drove earned established evaluated executed expanded forecast founded generated grew handled identified implemented improved increased initiated launched led managed mentored modelled modeled monitored negotiated organised organized oversaw pitched planned prepared presented produced raised ranked reduced redesigned researched resolved restructured reviewed revamped saved scaled secured selected shortlisted simplified sold spearheaded streamlined structured supervised taught tracked trained translated tutored valued won wrote'.split(' ');
  const WEAK = [['responsible for', 'Say what you did and what changed, not what you were responsible for.'], ['helped', '“Helped” hides your part. Say exactly what you did.'], ['assisted with', '“Assisted with” hides your part. Say exactly what you did.'], ['worked on', '“Worked on” is vague. Use a specific verb.'], ['duties included', 'List achievements, not duties.'], ['tasked with', 'Say what you achieved, not what you were asked to do.'], ['involved in', '“Involved in” is vague. Say what you did.'], ['various', '“Various” is filler. Name the things.']];
  const CLICHE = ['hard-working', 'hardworking', 'team player', 'passionate', 'go-getter', 'detail-oriented', 'detail oriented', 'self-starter', 'self starter', 'motivated individual', 'highly motivated', 'think outside the box', 'results-driven', 'results driven', 'dynamic', 'synergy', 'excellent communication skills', 'strong work ethic', 'proven track record'];
  const FIN = ['excel', 'financial model', 'dcf', 'valuation', 'bloomberg', 'capital iq', 'factset', 'python', 'vba', 'sql', 'powerpoint', 'm&a', 'equity research', 'stock pitch', 'investment', 'trading', 'portfolio', 'cfa', 'accounting', 'financial statements', 'lbo', 'comps', 'pitch book', 'pitchbook', 'markets', 'derivatives', 'fixed income', 'credit'];
  const US = [['organization', 'organisation'], ['analyze', 'analyse'], ['optimize', 'optimise'], ['organized', 'organised'], ['analyzed', 'analysed'], ['color', 'colour'], ['program ', 'programme '], ['center', 'centre'], ['utilize', 'use'], ['modeling', 'modelling']];
  const SECTIONS = [['Education', /\b(education|academic)\b/i], ['Experience', /\b(experience|employment|work history|internships?)\b/i], ['Skills', /\b(skills|technical|languages)\b/i], ['Leadership or activities', /\b(leadership|activities|extra-?curricular|positions of responsibility|achievements|societ(y|ies))\b/i], ['Interests', /\b(interests|hobbies)\b/i]];

  file && file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    st.textContent = 'Reading ' + f.name + '…';
    try {
      if (/\.pdf$/i.test(f.name)) {
        if (!window.pdfjsLib) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise; let txt = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const c = await (await pdf.getPage(i)).getTextContent(); let lastY = null;
          for (const it of c.items) { const y = it.transform[5]; if (lastY !== null && Math.abs(y - lastY) > 2) txt += '\n'; txt += it.str; lastY = y; }
          txt += '\n';
        }
        ta.value = txt.replace(/[ \t]+\n/g, '\n'); file.dataset.pages = pdf.numPages;
      } else { ta.value = await f.text(); delete file.dataset.pages; }
      st.textContent = 'Loaded. Checking…'; run();
    } catch (e) { st.textContent = 'Could not read that file. Paste the text of your CV instead.'; }
  });
  $('#cvgo').addEventListener('click', run);

  function run() {
    const raw = ta.value.trim();
    if (raw.split(/\s+/).length < 60) { st.textContent = 'Paste your full CV (at least a few paragraphs) to get a useful check.'; out.innerHTML = ''; return; }
    st.textContent = '';
    const low = raw.toLowerCase(), words = raw.split(/\s+/).length;
    const lines = raw.split(/\n+/).map(l => l.trim()).filter(Boolean);
    const bullets = lines.filter(l => /^[•\-–▪●*·▪◦]/.test(l) || (l.split(' ').length >= 7 && (l.match(/,/g) || []).length < 3 && /^[A-Z][a-z]+(ed|ing)?\b/.test(l)))
      .map(l => l.replace(/^[•\-–▪●*·▪◦]\s*/, ''));
    const fixes = [], good = []; let score = 100;
    const hit = (pts, sev, msg) => { score -= pts; fixes.push({ sev, msg }); };

    /* length */
    const pages = +file.dataset.pages || 0;
    if (pages > 1) hit(12, 'high', `Your CV is ${pages} pages. For UK finance internships and spring weeks, keep it to one page.`);
    else if (words > 750) hit(10, 'high', `At about ${words} words it will probably run past one page. Aim for 400 to 650 words.`);
    else if (words < 280) hit(8, 'med', `At about ${words} words it looks thin. Add results and numbers to your experience, or more on activities and leadership.`);
    else good.push(`Good length: about ${words} words, which fits on one page.`);

    /* contact */
    const email = /[\w.+-]+@[\w-]+\.[\w.]+/.test(raw), phone = /(\+?\d[\d\s()-]{8,}\d)/.test(raw), li = /linkedin\.com\/in\//i.test(raw);
    if (!email) hit(10, 'high', 'No email address found. Put it in the header.');
    if (!phone) hit(4, 'med', 'No phone number found. Add one to the header.');
    if (!li) hit(3, 'low', 'Add your LinkedIn URL (linkedin.com/in/yourname). Recruiters often check it.');
    if (email && phone) good.push('Contact details are there.');

    /* sections */
    const missing = SECTIONS.filter(([, re]) => !re.test(raw)).map(([n]) => n);
    if (missing.includes('Education')) hit(10, 'high', 'No Education section found. For students it should be the first section.');
    if (missing.includes('Experience')) hit(8, 'high', 'No Experience section found. Include part-time jobs, internships and any work experience.');
    const softMissing = missing.filter(m => m !== 'Education' && m !== 'Experience');
    if (softMissing.length) hit(3 * softMissing.length, 'low', 'Consider adding: ' + softMissing.join(', ') + '. Finance recruiters like evidence of leadership and a few specific interests to talk about.');
    if (!missing.length) good.push('All the usual sections are there.');

    /* grades */
    if (!/(2:1|2\.1|first[- ]class|\bfirst\b|predicted|a\*|\ba-levels?\b|\bib\b|gpa|\d{2,3}\s?%|\b[a-c]\*?[a-c]\*?[a-c]\b|grade)/i.test(raw)) hit(8, 'high', 'No grades found. Finance firms screen on grades: add your degree classification (or predicted grade) and A-level or equivalent results.');
    else good.push('Grades are included.');

    /* bullets: numbers, verbs, weak phrases, length */
    if (bullets.length >= 4) {
      const withNum = bullets.filter(b => /\d|£|\$|€|%/.test(b)).length, pct = Math.round(100 * withNum / bullets.length);
      if (pct < 30) hit(12, 'high', `Only ${pct}% of your bullet points include a number. Aim for at least half: how many, how much, by what percentage, ranked out of how many.`);
      else if (pct < 50) hit(5, 'med', `${pct}% of your bullet points include a number. Push towards half or more.`);
      else good.push(`${pct}% of your bullet points include a number. Recruiters like that.`);
      const verbStart = bullets.filter(b => VERBS.includes(b.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, ''))).length, vp = Math.round(100 * verbStart / bullets.length);
      if (vp < 50) hit(8, 'med', `Only ${vp}% of your bullets start with a strong action verb. Start each with a verb like led, built, analysed, presented or negotiated.`);
      else good.push('Most bullets start with an action verb.');
      const long = bullets.filter(b => b.split(/\s+/).length > 32);
      if (long.length) hit(Math.min(8, 2 * long.length), 'med', `${long.length} bullet point${long.length > 1 ? 's are' : ' is'} over 32 words. Keep each to one or two lines.`);
    } else hit(6, 'med', 'I could not find clear bullet points. Use short bullets under each role rather than paragraphs.');

    const weakFound = WEAK.filter(([w]) => low.includes(w));
    weakFound.forEach(([w, tip]) => hit(3, 'med', `Weak phrase “${w}”: ${tip}`));
    const cl = CLICHE.filter(c => low.includes(c));
    if (cl.length) hit(Math.min(10, 3 * cl.length), 'med', `Clichés found: ${cl.map(c => '“' + c + '”').join(', ')}. Show these qualities with examples instead of claiming them.`);
    const fp = (raw.match(/\b(I|my|me)\b/g) || []).length;
    if (fp > 3) hit(5, 'low', `“I”, “me” or “my” appears ${fp} times. CVs are usually written without them: “Led a team of 5”, not “I led a team of 5”.`);

    /* UK conventions */
    if (/\b(date of birth|d\.o\.b|dob:|marital status|nationality:)\b/i.test(raw)) hit(5, 'med', 'Remove date of birth, marital status and nationality. UK CVs leave them out. Right to work can be one short line if needed.');
    const us = US.filter(([a]) => low.includes(a));
    if (us.length) hit(Math.min(6, 2 * us.length), 'low', `US spellings found: ${us.map(([a, b]) => a.trim() + ' → ' + b.trim()).join(', ')}. Use UK spelling for UK applications.`);
    if (/\breferences available\b/i.test(raw)) hit(2, 'low', 'Delete “references available on request”. It wastes a line.');

    /* finance signal */
    const fin = [...new Set(FIN.filter(k => low.includes(k)).map(k => k.trim()))];
    if (fin.length < 3) hit(8, 'med', 'Little evidence of interest in finance. Mention a stock pitch, investment society, trading competition, online course, Excel or modelling skills, or markets you follow.');
    else good.push('Shows finance interest and skills: ' + fin.slice(0, 6).join(', ') + '.');

    score = Math.max(5, Math.min(100, Math.round(score)));
    if (window.vt) vt('cv_check', String(score));
    const band = score >= 85 ? 'Strong' : score >= 70 ? 'Good, with fixes' : score >= 50 ? 'Needs work' : 'Major changes needed';
    const order = { high: 0, med: 1, low: 2 }; fixes.sort((a, b) => order[a.sev] - order[b.sev]);
    const sevName = { high: 'Fix first', med: 'Improve', low: 'Polish' };
    const weakBullets = bullets.filter(b => !/\d|£|%/.test(b)).slice(0, 4);
    out.innerHTML = `<div class="cvscore"><div class="n">${score}<span>/100</span></div><div><b>${band}</b><p>${fixes.length ? fixes.length + ' thing' + (fixes.length > 1 ? 's' : '') + ' to fix, most important first.' : 'Nothing major to fix.'}</p></div></div>
${fixes.length ? `<h2 class="sub">What to fix</h2><ol class="cvfix">${fixes.map(f => `<li><span class="sev ${f.sev}">${sevName[f.sev]}</span>${esc(f.msg)}</li>`).join('')}</ol>` : ''}
${weakBullets.length ? `<h2 class="sub">Bullets to strengthen</h2><p class="muted">These have no numbers. Add a result: how many people, how much money, what percentage, what ranking.</p><ul class="cvb">${weakBullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
${good.length ? `<h2 class="sub">What’s working</h2><ul class="cvgood">${good.map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}
<p class="muted small">This checker follows common advice from UK finance recruiters. It cannot judge content the way a person can, so ask someone in the industry to read it too.</p>
<div class="cta"><a class="btn" href="/spring-weeks/">See which spring weeks are open</a><a class="btn ghost" href="/interview-questions/">Practise interview questions</a></div>`;
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
})();
