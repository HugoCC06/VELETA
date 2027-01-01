/* Veleta Finance: anonymous activity log. No cookies, no personal data: an event name, the page,
   a random per-tab session id, device type and the referring site. */
(function () {
  if (window.vt) return;
  var FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSeqjyOYNW1rAGX9vC6Fw65DfPFH79vuxNVxRkkHYLAAxSczQA/formResponse', KEY = 'entry.1252254379';
  var off = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview|fetch|python|curl/i.test(navigator.userAgent || '') || /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.hostname.indexOf('veletafinance.com') < 0;
  var sid; try { sid = sessionStorage.getItem('vt_s'); if (!sid) { sid = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('vt_s', sid); } } catch (e) { sid = Math.random().toString(36).slice(2, 10); }
  var dev = matchMedia('(max-width: 760px)').matches ? 'mobile' : 'desktop', sent = 0, last = '';
  var ref = ''; try { var r = document.referrer && new URL(document.referrer).hostname; if (r && r.indexOf('veletafinance.com') < 0) ref = r.replace(/^www\./, ''); } catch (e) { }
  var clean = function (s) { return String(s == null ? '' : s).replace(/[|\n\r]/g, ' ').slice(0, 120); };
  window.vt = function (type, detail) {
    if (off || sent >= 80) return;
    var path = location.pathname + (location.hash && location.hash.length < 40 ? location.hash : '');
    var line = [clean(type), clean(path), clean(detail), sid, dev, ref].join('|');
    if (line === last) return; last = line; sent++;
    try { fetch(FORM, { method: 'POST', mode: 'no-cors', keepalive: true, body: new URLSearchParams([[KEY, line]]) }); } catch (e) { }
    ref = '';
  };
  window.vt('view');
  addEventListener('hashchange', function () { window.vt('view'); });
  /* outbound clicks: applications on firm sites */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="http"]'); if (!a) return;
    try { var h = new URL(a.href).hostname; if (h.indexOf('veletafinance.com') < 0) window.vt('out', h.replace(/^www\./, '')); } catch (x) { }
  }, true);
  /* email sign-ups anywhere */
  document.addEventListener('submit', function (e) { var f = e.target.closest && e.target.closest('.nlf, .sub'); if (f && f.id !== 'procode') window.vt(location.pathname.indexOf('/pro/') === 0 ? 'pro_notify' : 'signup', f.getAttribute('data-w') || ''); }, true);
})();
