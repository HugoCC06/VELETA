/* Downloads small firm icons into dist/assets/logos/<firm-slug>.png.
   Runs in the publish workflow after build.js. Any icon that fails is skipped:
   the tracker then shows the firm's initials instead. */
const fs = require('fs'), path = require('path');
const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'logos.json'), 'utf8'));
const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const out = path.join(__dirname, '..', 'dist', 'assets', 'logos');
fs.mkdirSync(out, { recursive: true });
(async () => {
  let ok = 0;
  await Promise.all(Object.entries(map).map(async ([firm, domain]) => {
    try {
      const r = await fetch(`https://www.google.com/s2/favicons?domain=${domain}&sz=64`);
      if (!r.ok) return;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 200) return; // tiny default icon
      fs.writeFileSync(path.join(out, slug(firm) + '.png'), buf); ok++;
    } catch (e) { /* skip */ }
  }));
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(fs.readdirSync(out).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4))));
  console.log(`Fetched ${ok} of ${Object.keys(map).length} logos`);
})();
