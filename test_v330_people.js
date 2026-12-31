// v330: tttps-hub/seen.js (which apps report, when) and the People tab in Universal Command. All data here is made up.
const { chromium } = require('playwright');
const fs = require('fs');
const HUB = '/home/user/tttps-hub/', SHOTS = process.env.SHOTS || '/tmp';
const src = fs.readFileSync(__dirname + '/preview.html', 'utf8');
const a = src.indexOf('<!-- PATCH PLATFORM v306: Universal'), b = src.indexOf('/* ═══ /PATCH PLATFORM v306 ═══ */');
const block = src.slice(a, src.indexOf('</script>', b) + 9);
const tag = (src.match(/<script src="[^"]*seen\.js"[^>]*><\/script>/) || [''])[0];
const host = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body>
<script>window.__tier='master';window.activeSession={brand:'X'};window.pflxHostTier=()=>window.__tier;window.navigateTo=()=>{};window.pflxToast=()=>{};window.PFLX_SUPABASE_URL='https://db.test';window.pflxAuth={token:()=>'HOSTPASS'};window.pflxDock={open(){}};</script>${block}</body></html>`;
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', m); };
const iso = min => new Date(Date.now() - min * 6e4).toISOString(), use = (min, days) => ({ first: iso(min + days * 1440), last: iso(min), days });
const P = (id, brand, name, group, apps) => ({ id, kind: 'pflx', brand, name, group, role: 'player', apps });
const DATA = { people: [
  P('1', 'NovaByte', 'Sample Student A', 'Alpha', { pflx: use(2, 9), nexus: use(3, 4), arena: use(1500, 2) }), P('2', 'PixelRune', 'Sample Student B', 'Alpha', { pflx: use(190, 5), pathways: use(200, 3) }),
  P('3', '<img src=x onerror=window.__xss=1>', 'Sample Student C', 'Beta', { xcoin: use(14000, 1) }), P('4', 'EchoVale', 'Sample Student D', 'Beta', {}), P('5', 'Lumen', 'Lumen', '', { trellis: use(45, 1), hub: use(60, 1) })],
  site: { today: { visits: 4, views: 9 }, last7: { visits: 31, views: 80 }, range: { visits: 112, views: 301 }, all_time: { visits: 112, views: 301 }, pages: [{ name: '/', views: 140 }, { name: '/prototypes/', views: 61 }] } };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  // 1. who reports
  const pf = ['pflx_auth_v1', JSON.stringify({ token: 'PASS' })], se = ['ttt.session', JSON.stringify({ token: 'SESS' })];
  const skin = app => `<script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-skin.js" data-app="${app}"></script>`, os = '<script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-os.js"></script>';
  const cases = [
    ['https://www.prototypeflx.com/', tag, pf, 'pflx:PASS'], ['https://pflx-xcoin-app.vercel.app/', skin('xcoin'), pf, 'xcoin:PASS'], ['https://a.test/', skin('arena'), pf, 'arena:PASS'], ['https://a.test/', skin('pathways'), pf, 'pathways:PASS'],
    ['https://a.test/', skin('darkcampus'), pf, 'darkcampus:PASS'], ['https://a.test/', skin('lite'), pf, 'xlive:PASS'], ['https://a.test/', skin('arena'), null, ''],
    ['https://thetomorrowteacher.github.io/tttps-hub/', os, se, 'hub:SESS'], ['https://hub.thetomorrowteacher.org/', os, se, 'hub:SESS'],
    ['https://thetomorrowteacher.github.io/tttps-hub/helm/', os, se, 'helm:SESS'], ['https://helm.thetomorrowteacher.org/', os, ['helmHostToken', 'HP'], 'helm:HP'],
    ['https://thetomorrowteacher.github.io/trellis-beta/', os, ['trellis.auth.keep', JSON.stringify({ api: true, token: 'TK' })], 'trellis:TK'], ['https://trellis.thetomorrowteacher.org/', os, se, 'trellis:SESS'],
    ['https://nexusstudio.thetomorrowteacher.org/', os, ['nexus.pflx.token', 'NX'], 'nexus:NX'], ['https://thetomorrowteacher.github.io/nexus-studio-beta/', os, ['nexus.pflx.token', 'NX', 'session'], 'nexus:NX'],
    ['https://thetomorrowteacher.github.io/some-other-page/', os, se, '']];
  for (const [url, head, kv, want] of cases) {
    const ctx = await br.newContext(), hits = [];
    await ctx.route('**/*', r => {
      const u = r.request().url();
      if (u.includes('/app-seen/v1/seen')) { const d = JSON.parse(r.request().postData()); hits.push(d.app + ':' + d.token + (Object.keys(d).length > 2 ? ' EXTRA' : '')); return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
      if (/tttps-hub\/(seen|pflx-os|pflx-skin)\.js$/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(HUB + u.split('/').pop()) });
      return r.fulfill({ contentType: 'text/html', body: u === url ? '<!DOCTYPE html><html><head>' + (kv ? `<script>${kv[2] || 'local'}Storage.setItem(${JSON.stringify(kv[0])},${JSON.stringify(kv[1])})</script>` : '') + head + '</head><body></body></html>' : '' });
    });
    const p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(250);
    await p.evaluate(() => { for (let i = 0; i < 3; i++) document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(80);
    ok(hits.join() === want, url + ' -> ' + (hits.join() || 'nothing sent')); await ctx.close();
  }
  for (const [style, want] of [['display:none', ''], ['', 'xcoin']]) { // PFLX preloads X-Coin out of sight: that is not "using" it
    const ctx = await br.newContext(), hits = []; const p = await ctx.newPage(); await p.clock.install();
    await ctx.route('**/*', r => {
      const u = r.request().url();
      if (u.includes('/v1/seen')) { hits.push(JSON.parse(r.request().postData()).app); return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
      if (/tttps-hub\/(seen|pflx-skin)\.js$/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(HUB + u.split('/').pop()) });
      return r.fulfill({ contentType: 'text/html', body: u.startsWith('https://www.prototypeflx.com/') ? `<iframe src="https://xcoin.test/" style="${style}"></iframe>` : `<head><script>localStorage.setItem('pflx_auth_v1','{"token":"T"}')</script>${skin('xcoin')}</head><body>x</body>` });
    });
    await p.goto('https://www.prototypeflx.com/'); await p.waitForTimeout(400); const early = hits.length;
    await p.clock.runFor(21000); await p.waitForTimeout(150);
    ok(!early && hits.join() === want, 'X-Coin framed, ' + (style || 'on screen') + ' -> ' + (hits.join() || 'nothing sent')); await ctx.close();
  }
  // 2. the People tab
  let mode = 200, raw = '', asked = [];
  for (const w of [1280, 375]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 800 } });
    await ctx.route('**/*', r => {
      const u = r.request().url();
      if (u.startsWith('https://db.test/')) { asked.push(u + r.request().postData()); return r.fulfill({ status: mode, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: raw || JSON.stringify(mode === 200 ? DATA : {}) }); }
      if (u.includes('/tttps-hub/logos/') || u.includes('/public/')) return r.fulfill({ contentType: 'image/png', body: '' });
      return u.startsWith('https://www.prototypeflx.com/') ? r.fulfill({ contentType: 'text/html', body: host }) : r.fulfill({ status: 404, body: '' });
    });
    const p = await ctx.newPage(); p.on('pageerror', e => ok(false, 'page error ' + e.message));
    await p.goto('https://www.prototypeflx.com/'); await p.evaluate(() => PFLX_OS.openDashboard());
    const before = asked.length; await p.getByRole('tab', { name: 'People' }).click(); await p.locator('.uc-t tbody tr').first().waitFor();
    ok(asked.length === before + 1 && asked.at(-1) === 'https://db.test/functions/v1/app-seen/v1/people{"token":"HOSTPASS"}', w + ': asks once, with the Master Host pass');
    ok((await p.locator('.uc-stats').first().innerText()).replace(/\s+/g, ' ') === '5 Accounts 1 Here now 3 Seen in the last 7 days 1 Not seen yet', w + ': totals');
    const names = () => p.locator('[aria-label="People and the apps they use"] tbody th').evaluateAll(t => t.map(x => x.firstChild.textContent));
    ok((await names()).join().startsWith('NovaByte,Lumen,PixelRune,<img') && !(await p.evaluate(() => window.__xss)), w + ': most recent first, names shown as plain text');
    ok(await p.evaluate(() => { const b = document.querySelector('.uc-body') || document.body; return document.documentElement.scrollWidth <= innerWidth && b.scrollWidth <= b.clientWidth + 1; }), w + ': page does not scroll sideways');
    if (w === 1280) await p.evaluate(() => [...document.querySelectorAll('.uc-t tbody th')].forEach(t => { if (t.firstChild.textContent[0] === '<') t.firstChild.textContent = 'VoltFern'; }));
    if (w === 375) await p.evaluate(() => [...document.querySelectorAll('.uc-t tbody th')].forEach(t => { if (t.firstChild.textContent[0] === '<') t.firstChild.textContent = 'VoltFern'; }));
    await p.screenshot({ path: `${SHOTS}/people-${w}.png` });
    await p.getByLabel('Show people who used').selectOption('nexus'); ok((await names()).join() === 'NovaByte', w + ': app filter');
    await p.getByLabel('Show people who used').selectOption(''); await p.getByLabel('Find a person').fill('beta'); ok((await names()).length === 2, w + ': search by cohort');
    await p.getByLabel('Find a person').fill('zzz'); ok(await p.getByText('Nobody matches that search.').isVisible(), w + ': empty search says so');
    if (w === 1280) {
      const box = p.getByLabel('Find a person'), re = p.locator('.uc-find .uc-btn');
      await box.fill('no'); await p.evaluate(() => document.querySelector('.uc-find .uc-btn').click()); await p.keyboard.type('va'); await p.waitForTimeout(300); await p.keyboard.type('b');
      ok(await box.inputValue() === 'novab' && (await names()).join() === 'NovaByte' && await re.innerText() === 'Refresh', 'typing carries on through a refresh');
      await p.keyboard.press('Escape'); ok(await box.isVisible(), 'Escape in the search box does not close Universal Command'); await box.fill('');
      for (const bad of ['<html>wifi', '{}']) { raw = bad; await re.click(); ok(await p.getByText("The list didn't load.").waitFor({ timeout: 3000 }).then(() => 1, () => 0), 'bad reply explained: ' + bad); raw = ''; await p.getByRole('button', { name: 'Refresh', exact: true }).click(); await re.waitFor(); }
      mode = 403; await p.getByRole('button', { name: 'Refresh', exact: true }).last().click(); ok(await p.getByText('This list is for the Master Host.').waitFor().then(() => 1, () => 0), 'refusal is shown');
      mode = 200; await p.getByRole('tab', { name: 'All apps' }).click(); ok(await p.locator('.uc-card').first().isVisible(), 'All apps still opens');
    }
    await ctx.close();
  }
  await br.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
