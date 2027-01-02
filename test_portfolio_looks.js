// Student page looks: the picker in the portfolio editor, the snapshot, and the public page. All data here is made up.
// Run: node test_portfolio_looks.js   (SHOTS=/some/folder saves screenshots)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((q, r) => { // same routes as vercel.json
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/' || /^(\/p)?\/[^/.]+$/.test(p)) p = '/preview.html';
  fs.readFile(path.join(__dirname, p), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b || ''); });
});
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', m); };
const XSS = '<img src=x onerror=window.__xss=1>';
const P = (title, more) => ({ title, description: 'What ' + title + ' is.', tags: 'Art, 3D', linkLabel: 'View', url: 'https://example.com/a', mediaType: 'none', embedUrl: '', embedHtml: '', coverImage: '', ...more });
const snap = (more, n = 5) => ({ bio: 'I build things.', tagline: 'Maker', banner: '', hideRealName: true, projects: [P('Clip', { mediaType: 'video', embedUrl: 'https://youtu.be/abcdefghijk' }), P('Two'), P('Three'), P('Four'), P('Five')].slice(0, n),
  _user: { brand: 'Kitewave', realName: '', cohort: 'Sample', xc: 5, totalXcoin: 4850, badgeCounts: { primary: 3, premium: 1, executive: 0, signature: 0 }, image: '' }, ...more });
const hash = s => '/p/Kitewave#d=' + Buffer.from(JSON.stringify(s)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
(async () => {
  await new Promise(r => server.listen(0, r)); const base = 'http://localhost:' + server.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  async function open(url, o = {}) {
    const ctx = await br.newContext({ viewport: o.view || { width: 1280, height: 800 }, reducedMotion: 'reduce' }), pg = await ctx.newPage(), errs = [];
    await ctx.route('**/*', r => r.request().url().startsWith(base) && !(o.block && o.block.test(r.request().url())) ? r.continue() : r.abort());
    if (o.init) await ctx.addInitScript(o.init);
    pg.on('pageerror', e => errs.push(e.message)); await pg.goto(base + url, { waitUntil: 'domcontentloaded' });
    return { pg, errs, done: () => ctx.close() };
  }
  const classicText = pg => pg.evaluate(() => document.getElementById('pflx-public-portfolio').innerText);

  // 1. Old portfolios (no look) keep the classic page and load nothing new
  let t = await open(hash(snap())); await t.pg.waitForSelector('.pflx-pp-container h1');
  const old = await classicText(t.pg); ok(/PROJECTS & LINKS/.test(old) && !(await t.pg.evaluate(() => window.PFLXLooks)), 'no look: classic page, look files not loaded');
  const baseErrs = t.errs.join(); await t.done();

  // 2. Every look, wide and phone
  for (const look of ['gallery', 'journal', 'ribbon', 'orbit']) for (const view of [{ width: 1280, height: 800 }, { width: 390, height: 780 }]) {
    t = await open(hash(snap({ look, lookStudio: 'innov8' })), { view }); await t.pg.waitForSelector('.pf-' + look); await t.pg.waitForTimeout(300);
    const wide = await t.pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(t.errs.join() === baseErrs && wide <= 0, `${look} ${view.width}px: draws, no new errors, no sideways scroll`);
    if (SHOTS) await t.pg.screenshot({ path: `${SHOTS}/${look}-${view.width}.png` }); await t.done();
  }

  t = await open(hash(snap({ look: 'orbit' }))); await t.pg.waitForFunction(() => { const r = document.querySelector('#pflx-public-portfolio > div').shadowRoot; return [...r.querySelectorAll('.sat img')].length === 5 && [...r.querySelectorAll('.sat img')].every(i => i.naturalWidth); });
  ok(true, 'a cover that will not load becomes a drawn card'); await t.done();

  // 3. Project window plays the embed and stops it on close
  t = await open(hash(snap({ look: 'orbit' }))); await t.pg.waitForTimeout(600); await t.pg.locator('.grid [data-open="0"]').click();
  ok(await t.pg.locator('dialog iframe[src*="youtube.com/embed/abcdefghijk"]').count() === 1, 'project window shows the video');
  await t.pg.keyboard.press('Escape'); await t.pg.waitForTimeout(100); ok(await t.pg.locator('dialog iframe').count() === 0, 'closing it removes the video');
  // the link changes while the page is open
  await t.pg.evaluate(h => { location.hash = h; }, hash(snap()).split('#')[1]); await t.pg.waitForSelector('.pflx-pp-container h1');
  ok((await classicText(t.pg)) === old && (await t.pg.evaluate(() => document.getElementById('pflx-public-portfolio').style.cssText)) === '', 'switching back gives the same classic page'); await t.done();

  // 4. Fallbacks
  for (const [name, s, block] of [['script missing', { look: 'gallery' }, /looks\.js/], ['styles missing', { look: 'gallery' }, /looks\.css/], ['unknown look', { look: 'nope' }]]) {
    t = await open(hash(snap(s)), { block }); await t.pg.waitForSelector('.pflx-pp-container h1'); ok((await classicText(t.pg)) === old, name + ': classic page'); await t.done();
  }

  // 5. Names, unsafe text, empty portfolio
  const evil = snap({ look: 'journal', hideRealName: false, tagline: XSS, bio: XSS, projects: [P(XSS, { url: 'javascript:window.__xss=1', mediaType: 'iframe', embedUrl: 'javascript:window.__xss=1' })] }); evil._user.brand = XSS; evil._user.realName = XSS;
  for (const look of ['gallery', 'journal', 'ribbon', 'orbit']) { t = await open(hash({ ...evil, look })); await t.pg.waitForSelector('.pf-' + look); if (look !== 'journal') { await t.pg.locator('.grid [data-open="0"]').click(); ok(!(await t.pg.locator('dialog iframe, dialog a').count()), look + ': unsafe links dropped'); } await t.pg.waitForTimeout(200); ok(!(await t.pg.evaluate(() => window.__xss)), look + ': text stays text'); await t.done(); }
  const real = snap({ look: 'orbit' }); real._user.realName = 'Sample Name';
  for (const hide of [true, false]) { t = await open(hash({ ...real, hideRealName: hide })); await t.pg.waitForSelector('.pf-orbit'); ok((await t.pg.getByText('Sample Name').count() > 0) === !hide, hide ? 'real name hidden' : 'real name shown when allowed'); await t.done(); }
  t = await open(hash(snap({ look: 'gallery' }, 0))); await t.pg.waitForSelector('.pf-gallery'); ok(t.errs.join() === baseErrs, 'no projects: still draws'); await t.done();

  // 6. Editor: pick, save, preview, exit
  for (const view of [{ width: 1280, height: 800 }, { width: 390, height: 780 }]) {
    t = await open('/', { view }); await t.pg.waitForFunction(() => typeof portfolioChooseLook === 'function');
    await t.pg.evaluate(() => { activeSession = { id: 't1', brand: 'Kitewave', name: 'Sample', studioId: 'studio-innov8' }; PLAYERS.push({ id: 't1', brand: 'Kitewave', name: 'Sample', studioId: 'studio-innov8' });
      portfolioSaveData({ bio: 'Hi', tagline: '', hideRealName: true, projects: [{ title: 'One', tags: '', description: '' }] }); portfolioChooseLook(); });
    const pop = t.pg.locator('#pf-look-pop');
    ok(await pop.locator('[name=pfl-look][value=""]').isChecked() && await pop.locator('.pfl-colors').evaluate(f => f.disabled), `${view.width}px: a new portfolio starts on Classic`);
    await pop.getByText('Flipbook').click(); ok(await pop.locator('[name=pfl-studio][value=innov8]').isChecked(), 'starts with the student’s own studio colors');
    await pop.getByText('Gentech').click(); await t.pg.waitForTimeout(250);
    ok(await pop.locator('img').evaluateAll(a => a.every(i => i.naturalWidth > 0)), 'all look pictures load');
    ok(await pop.locator('.pfl-box').evaluate(b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().right <= innerWidth), 'pop-up fits');
    if (SHOTS) await t.pg.screenshot({ path: `${SHOTS}/picker-${view.width}.png` });
    await pop.locator('[data-do=save]').click();
    const s = await t.pg.evaluate(() => ({ s: portfolioBuildSnapshot(), d: portfolioLoadData() }));
    ok(s.s.look === 'journal' && s.s.lookStudio === 'gentech' && s.d.bio === 'Hi' && s.d.projects.length === 1, 'save keeps the portfolio and adds the look');
    await t.pg.evaluate(() => portfolioChooseLook()); await pop.getByText('Orbit').click(); await t.pg.keyboard.press('Escape');
    ok(!(await pop.count()) && await t.pg.evaluate(() => portfolioLoadData().look) === 'journal', 'Escape closes without saving');
    await t.pg.evaluate(() => portfolioChooseLook()); await pop.getByText('3D Gallery').click(); await pop.locator('[data-do=preview]').click();
    await t.pg.waitForSelector('.pf-gallery'); const box = async q => t.pg.locator(q).boundingBox(), a = await box('#pflx-exit-preview-btn'), b = await box('.intro h1');
    ok(a.y + a.height <= b.y, 'preview: exit button clear of the name'); if (SHOTS) await t.pg.screenshot({ path: `${SHOTS}/preview-${view.width}.png` });
    await t.done();
  }
  await br.close(); server.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
