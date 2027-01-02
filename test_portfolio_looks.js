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
  // 7. Project stories: public page (opened as the student's own preview, since a link never carries stories)
  const show = (s, o = {}) => open('/p/Kitewave', { ...o, init: { content: `if (top === self) { localStorage.setItem('pflx_published_Kitewave', ${JSON.stringify(JSON.stringify(s))}); sessionStorage.setItem('pflx_preview_return', '1'); }` } });
  const pic = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const full = { type: 'Game', audience: 'Kids', purpose: 'To help', client: { name: 'Captain Mo', fear: 'Storms' }, empathy: { says: 'Hello', need: 'Mo needs help' }, ideas: { notes: [{ how: 'SCAMPER', text: 'Swap it' }], sketches: [{ img: pic, text: 'One' }] },
    develop: { kind: 'pitch', main: { url: 'https://youtu.be/abcdefghijk' } }, log: { entries: [{ date: '2026-10-07', goal: 'Second', mins: 30, img: pic }, { date: '2026-10-05', goal: 'First', mins: 60, img: pic }] }, improve: { before: { url: pic }, after: { url: pic }, changed: 'More color' }, final: { headline: 'Play it', about: 'Now' } };
  const IDS = ['title', 'client', 'empathy', 'ideas', 'develop', 'log', 'improve', 'final'], told = (look, story = full) => snap({ look, projects: [P('Tidewall', { story }), P('Two')], about: { character: { name: 'Kite', story: 'Flies' }, brand: { name: 'Kite', colors: ['#112233'] } } });
  for (const look of ['gallery', 'journal', 'ribbon', 'orbit', '']) for (const view of [{ width: 1280, height: 800 }, { width: 390, height: 780 }]) {
    t = await show((told(look)), { view }); const name = `${look || 'classic'} ${view.width}px story`; await t.pg.waitForSelector(look ? '.pf-' + look : '[data-pp-story="0"] button'); await t.pg.waitForTimeout(200);
    if (look === 'journal') for (let i = 0; i < (view.width < 700 ? 3 : 2); i++) { await t.pg.locator('.next').click(); await t.pg.waitForTimeout(80); }
    await t.pg.locator(look ? (look === 'journal' ? '.face:not([inert]) .go[data-open="0"]' : '.cases .go[data-open="0"]') : '[data-pp-story="0"] button').first().click(); await t.pg.waitForSelector('.deck[open]');
    const seen = []; let wide = 0; for (let i = 0; i < 8; i++) { await t.pg.waitForTimeout(120); const o = await t.pg.locator('.sl:not([inert])').evaluate(e => [e.className.slice(6), e.scrollWidth - e.clientWidth, Math.abs(e.getBoundingClientRect().left)]); seen.push(o[0]); wide = Math.max(wide, o[1], o[2] > 2 ? 99 : 0);
      if (o[0] === 'develop') ok(await t.pg.locator('.sl-develop iframe[src*="youtube.com/embed/abcdefghijk"]').count() === 1, name + ': the pitch video loads on its slide'); if (o[0] === 'log') ok(await t.pg.locator('.deck iframe').count() === 0 && /First/.test(await t.pg.locator('.deck .card').innerText()), name + ': leaving stops the video, timelapse starts on the first day'); await t.pg.keyboard.press('ArrowRight'); }
    ok(seen.join() === IDS.join() && wide <= 0 && t.errs.join() === baseErrs, name + ': eight parts in order, nothing sideways, no errors'); await t.pg.keyboard.press('Escape'); await t.pg.waitForTimeout(80);
    ok(await t.pg.locator('.deck').count() === 0, name + ': Escape closes it'); await t.done();
  }
  t = await show((told('orbit'))); await t.pg.waitForSelector('.cases'); await t.pg.locator('.cases [data-at=improve]').click(); await t.pg.waitForSelector('.deck[open]'); await t.pg.waitForTimeout(200); ok(await t.pg.locator('.sl-improve:not([inert]) .compare').count() === 1, 'a part link opens that part'); await t.pg.keyboard.press('Escape'); await t.pg.locator('[data-me]').click(); await t.pg.waitForSelector('.sl-character'); ok(await t.pg.locator('.sl').count() === 2, 'character and brand slides open'); await t.done();
  const bad = JSON.parse(JSON.stringify(full), (k, x) => typeof x === 'string' && k !== 'url' && k !== 'img' && k !== 'date' ? XSS : x); bad.final.media = { url: 'javascript:window.__xss=1' }; bad.develop.main = { url: base.replace('http:', 'https:') + '/', kind: XSS }; bad.ideas.sketches[0].img = '"><img src=x onerror=window.__xss=1>';
  for (const look of ['gallery', '']) { const s = told(look, bad); s.about = { character: { name: XSS, story: XSS, traits: [XSS], img: XSS }, brand: { name: XSS, colors: [XSS, '#112233'] } }; t = await show((s)); await t.pg.locator(look ? '.cases .go[data-open="0"]' : '[data-pp-story="0"] button').click(); await t.pg.waitForSelector('.deck[open]'); for (let i = 0; i < 8; i++) { await t.pg.waitForTimeout(100); if (i === 4) ok(!/same-origin/.test(await t.pg.locator('.sl-develop iframe').getAttribute('sandbox')), 'a framed PFLX page cannot reach the login'); await t.pg.keyboard.press('ArrowRight'); } ok(!(await t.pg.evaluate(() => window.__xss)) && !(await t.pg.locator('.deck [src^="javascript"]').count()), (look || 'classic') + ': unsafe story text is shown as text'); await t.done(); }
  t = await show((told('gallery')), { block: /story\.js/ }); await t.pg.waitForSelector('.pf-gallery'); await t.pg.locator('.grid [data-open="0"]').click(); ok(await t.pg.locator('.pf-dialog[open] h2').innerText() === 'Tidewall', 'story file missing: the plain project window still opens'); await t.done();

  // 8. Project stories: the form
  for (const view of [{ width: 1280, height: 800 }, { width: 390, height: 780 }]) {
    t = await open('/', { view }); await t.pg.waitForFunction(() => typeof portfolioEditStory === 'function'); const pg = t.pg, pfs = pg.locator('.pfs'), part = id => pg.locator(`.pfs-steps [data-go=${id}]`).click(), load = () => pg.evaluate(() => portfolioLoadData());
    await pg.evaluate(() => { activeSession = { id: 't1', brand: 'Kitewave', name: 'Sample' }; PLAYERS.push({ id: 't1', brand: 'Kitewave', name: 'Sample' }); window.pflxAuth.token = () => 'tok';
      window.pflxSupabase = () => ({ from: n => ({ upsert: () => Promise.resolve({}), select: () => ({ eq: (k, id) => ({ limit: () => Promise.resolve({ data: [] }), order: () => ({ limit: () => Promise.resolve({ data: n === 'module_saves' && id === 't1' ? [{ updated_at: '2027-01-01T00:00:00Z', save_state: { d: { ownname: 'Real Person', cp_prob: 'Lost keys', em_says: 'Module says', need: 'a hook', why: 'keys vanish', w0: 'Glue', fl0: 'Magnet', log: [{ at: '2026-12-30T10:00:00Z', now: 'a', goal: 'Draw', end: 'Drawn', next: 'Paint', mins: 40 }, null] } } }, { save_state: { blocks: 1 } }] : [] }) }) }) }) }) });
      portfolioSaveData({ bio: 'Hi', hideRealName: true, projects: [{ title: 'Old', url: 'https://example.com', description: 'd', tags: 'a', linkLabel: 'Go', mediaType: 'html', embedUrl: '', embedHtml: '<b>x</b>', coverImage: '', slotKey: null, addedAt: 'x1' }] }); portfolioAddProject(); });
    await pfs.waitFor(); await pfs.locator('[data-a=save]').click(); ok(/title first/.test(await pfs.locator('.say').innerText()), view.width + 'px form: asks for a title');
    await pfs.locator('[data-p=title]').fill('New one'); await part('empathy'); await pfs.locator('[data-p="story.empathy.says"]').fill('My own words'); await pfs.locator('[data-a=answers]').click(); await pg.waitForFunction(() => /Added to/.test(document.querySelector('.pfs .say').textContent));
    ok(await pfs.locator('[data-p="story.empathy.says"]').inputValue() === 'My own words' && /a hook because keys vanish/.test(await pfs.locator('[data-p="story.empathy.need"]').inputValue()), 'module answers fill only the blanks');
    await part('log'); await pfs.locator('[data-a=paste]').click(); await pfs.locator('[data-logs]').fill('Logo: Growth Log 1\nStart: paper\nGoal: cut it\nEnd: shapes\nMinutes: 35\nNext goal: glue\nPhoto: https://example.com/a.png\n\nLogo: Growth Log 2\nStart: shapes\nGoal: glue it\nEnd: a box\nsturdy\nMinutes: 50\nNext goal: paint'); await pfs.locator('[data-a=read]').click();
    ok(await pfs.locator('.item:has([data-a=drop])').count() === 3, 'logs pasted from Helm become entries');
    await pg.route('**/nexus-api/v1/creations/list', r => r.fulfill({ json: { creations: [{ title: 'My trailer', fileName: 'a.mp4', kind: 'video', mime: 'video/mp4', url: 'https://example.com/a.mp4' }, { title: 'Bad', kind: 'video', url: 'javascript:1' }] }, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
    await part('final'); await pfs.locator('[data-a=pick]').click(); await pfs.locator('.pfs-list [data-i]').first().waitFor(); ok(await pfs.locator('.pfs-list [data-i]').count() === 1, 'Nexus Studio list shows only usable work'); await pfs.locator('.pfs-list [data-i="0"]').click();
    ok(await pfs.locator('.pfs-body').evaluate(b => b.scrollWidth <= b.clientWidth), 'form fits'); await pfs.locator('[data-a=see]').click(); await pg.waitForSelector('.deck[open]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(80); ok(await pfs.count() === 1 && !(await pg.locator('.deck').count()), 'Escape in the slides goes back to the form');
    await pfs.locator('[data-a=save]').click(); await pfs.waitFor({ state: 'detached' }); let d = await load(), p = d.projects[1], out = await pg.evaluate(() => portfolioBuildSnapshot().projects[1].story);
    ok(d.projects.length === 2 && d.bio === 'Hi' && p.story.final.media.kind === 'video' && p.story.log.entries[2].end === 'a box\nsturdy' && p.story.client.conflict === 'Lost keys' && !/Real Person/.test(JSON.stringify(d)), 'saved with the portfolio, without the client’s real name');
    ok(out.final && !out.client && !out.empathy && !out.ideas && !out.log && !out.hide, 'client parts and module answers stay off the public page until shown');
    await pg.evaluate(() => portfolioEditStory(0)); await pfs.locator('[data-p=description]').fill('new words'); await pfs.locator('[data-a=shut]').click(); ok(/Save your changes/.test(await pfs.locator('.say').innerText()), 'closing asks about unsaved changes'); await pfs.locator('[data-a=save]').click(); await pfs.waitFor({ state: 'detached' }); d = await load();
    ok(d.projects.length === 2 && d.projects[0].description === 'new words' && d.projects[0].embedHtml === '<b>x</b>' && d.projects[0].mediaType === 'html' && d.projects[0].addedAt === 'x1', 'editing an old project keeps its embed');
    await pg.evaluate(() => portfolioEditAbout()); await pfs.locator('[data-p="character.name"]').fill('Kite'); await pfs.locator('[data-a=save]').click(); await pfs.waitFor({ state: 'detached' }); ok((await pg.evaluate(() => portfolioBuildSnapshot().about.character.name)) === 'Kite', 'About Me slides saved and published');
    const html = await pg.evaluate(() => { window.pflxRole = 'host'; const d = pflxSanitizePortfolioForViewing(portfolioLoadData()); window.pflxRole = ''; return [JSON.stringify(d), pflxRenderPortfolioFullHtml(PLAYERS.find(p => p.id === 't1'), d)]; }); ok(!/Lost keys/.test(html[0]) && /See the full story/.test(html[1]), 'profile viewer: hidden parts left out, story button there');
    ok(t.errs.join() === baseErrs, 'form: no errors'); await t.done();
  }
  // 9. Project stories: a host approves before anything goes public
  t = await open(hash(told('gallery'))); await t.pg.waitForSelector('.pf-gallery'); await t.pg.waitForTimeout(200); ok(!(await t.pg.locator('.cases').count()) && !(await t.pg.locator('[data-me]').count()), 'a link that carries its own data shows no stories'); await t.done();
  for (const view of [{ width: 1280, height: 800 }, { width: 390, height: 780 }]) {
    t = await open('/', { view }); const pg = t.pg; await pg.waitForFunction(() => typeof portfolioPublish === 'function');
    await pg.evaluate(story => { activeSession = { id: 't1', brand: 'Kitewave', name: 'Sample' }; PLAYERS.push({ id: 't1', brand: 'Kitewave', name: 'Sample' }, { id: 't2', brand: 'Other', name: 'Other' }); const db = window.__db = {}; window.__down = false;
      const q = rows => { const o = { eq: (k, v) => q(rows.filter(r => r.key === v)), in: (k, v) => q(rows.filter(r => v.includes(r.key))), like: (k, v) => q(rows.filter(r => r.key.startsWith(v.replace(/\\/g, '').slice(0, -1)))), order: () => o, limit: () => o, maybeSingle: async () => window.__down ? { error: { message: 'down' } } : { data: rows[0] || null }, then: (a, b) => Promise.resolve({ data: rows }).then(a, b) }; return o; };
      const flip = v => Array.isArray(v) ? v.map(flip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, flip(x)])) : v; // the cloud does not keep key order
      window.pflxSupabase = () => ({ from: () => ({ select: () => q(Object.entries(db).map(([key, data]) => ({ key, data: flip(JSON.parse(JSON.stringify(data))) }))), upsert: async r => { if (window.__down) return { error: { code: 'x', message: 'down' } }; db[r.key] = JSON.parse(JSON.stringify(r.data)); return {}; } }) });
      portfolioSaveData({ bio: 'Hi', hideRealName: true, projects: [{ title: 'Tidewall', addedAt: 'a1', story }, { title: 'Plain', addedAt: 'a2' }], about: { character: { name: 'Kite', story: 'Flies' }, brand: { name: 'Kite', slogan: 'Up' } } }); }, full);
    const page = () => pg.evaluate(() => window.__db.pflx_portfolio_pub_kitewave), edit = f => pg.evaluate(f), w = view.width + 'px approval: ';
    const publish = async () => { await pg.evaluate(() => portfolioPublish()); await pg.waitForTimeout(50); const s = await pg.evaluate(() => { const b = [...document.querySelectorAll('h3')].find(h => h.textContent === 'Portfolio Published'), x = b && b.parentElement; const s = x ? x.innerText : ''; if (x) x.parentElement.remove(); return s; }); return s; };
    const line = () => pg.evaluate(() => portfolioReviewLine('a1', portfolioLoadData().projects[0].story));
    const host = on => pg.evaluate(on => { window.pflxRole = on ? 'host' : ''; }, on);
    let said = await publish(), p = await page(); ok(/2 stories are waiting/.test(said) && p.projects.length === 2 && !p.projects[0].story && !p.about, w + 'publishing puts the page live without the stories');
    ok(/Waiting for your host/.test(await line()), w + 'the student sees it is waiting');
    await pg.evaluate(() => { window.__pfReviewAt = 0; }); const other = await pg.evaluate(async () => { activeSession = { id: 't2', brand: 'Other', name: 'Other' }; await pflxOpenPlayerPortfolio('t1'); const h = document.body.innerText + JSON.stringify(window.__pfViewing); pflxClosePortfolioModal(); activeSession = { id: 't1', brand: 'Kitewave', name: 'Sample' }; return h; }); ok(!/Captain Mo|See the full story/.test(other), w + 'other players cannot see a waiting story');
    await host(true); await pg.evaluate(() => pflxPullStoryReviews()); ok((await pg.evaluate(() => pflxStoryReviewItems())).length === 1, w + 'the host sees the request');
    await pg.evaluate(() => { pflxOpenStoryReview('Kitewave'); }); const d = pg.locator('.pf-review'), sec = d.locator('section[data-k=a1]'); await sec.waitFor();
    ok(await sec.locator('[data-a=yes]').isDisabled() && await d.evaluate(e => e.scrollWidth <= e.clientWidth), w + 'approve stays off until the slides are opened');
    await sec.locator('[data-a=see]').click(); await pg.waitForSelector('.deck[open]'); if (SHOTS) await pg.screenshot({ path: `${SHOTS}/review-deck-${view.width}.png` }); await pg.keyboard.press('Escape'); await pg.waitForTimeout(100); if (SHOTS) await pg.screenshot({ path: `${SHOTS}/review-${view.width}.png` });
    await sec.locator('[data-a=ask]').click(); await sec.locator('textarea').fill('Blur the <b>street</b> sign'); await sec.locator('[data-a=back]').click(); await pg.waitForFunction(() => /Sent back/.test(document.querySelector('.pf-review [role=status]').textContent)); await d.locator('[data-a=shut]').click(); await host(false);
    said = await publish(); ok(/asked for a change in one story/.test(said) && !(await page()).projects[0].story && /Blur the &lt;b&gt;street/.test(await line()), w + 'sent back: the student reads the note and it stays private');
    await edit(() => { const d = portfolioLoadData(); d.projects[0].story.purpose = 'To help more'; portfolioSaveData(d); }); await publish(); await host(true); await pg.evaluate(() => { pflxOpenStoryReview('Kitewave'); }); await sec.waitFor(); await sec.locator('[data-a=see]').click(); await pg.waitForSelector('.deck[open]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);
    await pg.evaluate(() => { const i = window.__db.pflx_story_review_kitewave.items.a1; i.sent.story.purpose = 'Swapped'; }); await sec.locator('[data-a=yes]').click(); await pg.waitForFunction(() => /changed this story/.test(document.querySelector('.pf-review [role=status]').textContent)); ok(!(await page()).projects[0].story && await sec.locator('[data-a=yes]').isDisabled(), w + 'a story changed during the review must be read again');
    await pg.evaluate(() => { window.__db.pflx_story_review_kitewave.items.a1.sent.story.purpose = 'To help more'; }); await d.locator('[data-a=shut]').click(); await pg.evaluate(() => { pflxOpenStoryReview('Kitewave'); }); await sec.waitFor(); await sec.locator('[data-a=see]').click(); await pg.waitForSelector('.deck[open]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(80); await sec.locator('[data-a=yes]').click(); await pg.waitForFunction(() => /public page now/.test(document.querySelector('.pf-review [role=status]').textContent));
    p = await page(); ok(p.projects[0].story.purpose === 'To help more' && !p.about && p.bio === 'Hi', w + 'approved: the story joins the public page, the rest stays'); await d.locator('[data-a=shut]').click(); await host(false);
    await edit(() => { const d = portfolioLoadData(), s = d.projects[0].story; s.client.name = 'New name'; s.hide = { empathy: true }; portfolioSaveData(d); }); await publish(); p = (await page()).projects[0].story; ok(p.client.name === 'Captain Mo' && !p.empathy, w + 'a changed part keeps its approved version, a hidden part goes at once');
    await edit(() => { const d = portfolioLoadData(); d.projects[0].story.client.name = 'Captain Mo'; portfolioSaveData(d); }); await publish(); ok(/Approved/.test(await line()) && !(await pg.evaluate(() => window.__db.pflx_story_review_kitewave.items.a1.sent)), w + 'nothing new to approve: no request left behind');
    const before = JSON.stringify(await page()); await pg.evaluate(() => { window.__down = true; }); await edit(() => { const d = portfolioLoadData(); d.bio = 'New'; portfolioSaveData(d); }); said = await publish(); ok(said === '' && JSON.stringify(await page()) === before, w + 'cloud down: the live page is left alone');
    ok(t.errs.join() === baseErrs, w + 'no errors'); if (t.errs.length) console.log(t.errs); await t.done();
  }
  await br.close(); server.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
