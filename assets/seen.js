/* After three programme pages, offer alerts for those programmes. No-op elsewhere. */
(function () {
  var K = 'veleta_seen', D = 'veleta_seen_off';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  document.addEventListener('submit', function (e) { if (e.target.closest && e.target.closest('.nlf') && !e.target.closest('#procode')) set(D, '1'); }, true);
  var el = document.getElementById('vprog');
  if (!el || get(D)) return;
  var seen = [];
  try { seen = JSON.parse(get(K) || '[]'); } catch (e) {}
  var id = el.getAttribute('data-id'), f = el.getAttribute('data-f');
  seen = seen.filter(function (s) { return s.id !== id; });
  seen.unshift({ id: id, f: f });
  seen = seen.slice(0, 6);
  set(K, JSON.stringify(seen));
  if (seen.length < 3) return;
  var pick = seen.slice(0, 3), names = [];
  pick.forEach(function (s) { if (names.indexOf(s.f) < 0) names.push(s.f); });
  var list = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var box = document.createElement('aside');
  box.className = 'seenbar';
  box.setAttribute('aria-label', 'Email alerts for programmes you viewed');
  box.innerHTML = '<button class="seenx" type="button" aria-label="Close">×</button><b>Get alerts for ' + esc(list) + '?</b><p>One email when each opens and a reminder before it closes. Free, unsubscribe any time.</p>' +
    '<form class="nlf" novalidate data-w="multi:' + esc(pick.map(function (s) { return s.id; }).join(',')) + '" data-ok="Done. We will email you about all three."><label class="vh" for="seenem">Email address</label><input id="seenem" type="email" placeholder="you@example.com" autocomplete="email" required><button type="submit">Alert me</button></form><p class="st" role="status" aria-live="polite"></p>';
  setTimeout(function () {
    document.body.appendChild(box);
    if (window.vt) window.vt('seen_prompt', String(seen.length));
  }, 6000);
  box.querySelector('.seenx').addEventListener('click', function () { set(D, '1'); box.remove(); });
})();
