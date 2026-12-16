// v315: loading screens open AND close with a transition; suite apps get loading screens; "Update ready" pop-up.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const R = '/home/user/pflx-platform';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
let livePatch = null; // what the "server" says is live
async function boot(reduced) {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 1000, height: 640 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 'www.prototypeflx.com') { let p = decodeURIComponent(u.pathname); if (p === '/') p = '/preview.html';
      const f = path.join(R, p);
      if (p === '/preview.html' && u.searchParams.has('v') && livePatch) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(f, 'utf8').slice(0, 20000).replace(/PFLX_PATCH\s*=\s*\d+/, 'PFLX_PATCH   = ' + livePatch) });
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f }); }
    if (u.hostname.endsWith('github.io')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>app</title><p>app</p>' });
    return r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://www.prototypeflx.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
  await p.evaluate(() => { try { PFLX_LOADING.hide(); } catch (e) {} }); await p.waitForTimeout(1500);
  return { br, p, errs };
}
(async () => {
  const { br, p, errs } = await boot(false);
  const want = { default: 'core', cyberpunk: 'glitch', mechanical: 'mech', nintendored: 'pixel', metroidprime: 'scan', splatoon: 'pop', afrofuturistic: 'drift', corporate: 'glide' };
  for (const skin of Object.keys(want)) {
    const f = want[skin];
    await p.evaluate(s => { if (s === 'default') document.documentElement.removeAttribute('data-pflx-skin'); else document.documentElement.setAttribute('data-pflx-skin', s); }, skin);
    await p.waitForTimeout(1300);
    await p.evaluate(() => { PFLX_LOADING.show('xcoin', 700); });
    await p.waitForTimeout(120);
    const start = await p.evaluate(f => !!document.querySelector('.pflx-lsin-' + f), f);
    await p.waitForTimeout(700); // hide() called at 700ms -> cover closing
    const mid = await p.evaluate(f => ({ cover: !!document.querySelector('.pflx-lsclose-' + f), active: document.getElementById('pflx-loading-screen').classList.contains('active') }), f);
    await p.waitForTimeout(380); // cover closed -> screen hidden, reveal running
    const end = await p.evaluate(f => ({ reveal: !!document.querySelector('.pflx-lsout-' + f), active: document.getElementById('pflx-loading-screen').classList.contains('active') }), f);
    await p.waitForTimeout(1400);
    const left = await p.evaluate(() => document.querySelectorAll('.pflx-lsin, .pflx-lsclose, .pflx-lsout').length);
    ok(start && mid.cover && mid.active && end.reveal && !end.active && left === 0, `${skin}: start edge=${start}, end cover=${mid.cover} over active screen, then reveal=${end.reveal}, cleaned=${left === 0}`);
  }
  // re-show during the closing cover keeps the screen up
  await p.evaluate(() => { PFLX_LOADING.show('xcoin', 400); }); await p.waitForTimeout(500);
  await p.evaluate(() => { PFLX_LOADING.show('arena', 2000); }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('pflx-loading-screen').classList.contains('active') && !document.querySelector('.pflx-lsclose')), 'show() during the closing cover cancels it and keeps the screen');
  await p.waitForTimeout(2600);

  // suite apps
  await p.evaluate(() => { window.pflxHostTier = () => 'master'; window.pflxMimicIsActive = () => false; });
  await p.evaluate(() => PFLX_OS.open('trellis')); await p.waitForTimeout(150);
  const t1 = await p.evaluate(() => ({ on: document.getElementById('pflx-loading-screen').classList.contains('active'), label: document.getElementById('pflx-loading-text').textContent, logo: document.querySelector('.pflx-loading-logo-img').getAttribute('src') }));
  ok(t1.on && t1.label === 'TRELLIS' && /suite-trellis-icon/.test(t1.logo), 'opening Trellis plays its loading screen: ' + JSON.stringify(t1));
  await p.waitForTimeout(2200);
  ok(await p.evaluate(() => !document.getElementById('pflx-loading-screen').classList.contains('active')), 'Trellis loading screen ends once the app has loaded');
  await p.evaluate(() => PFLX_OS.open('helm')); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.getElementById('pflx-loading-text').textContent === 'HELM' && document.getElementById('pflx-loading-screen').classList.contains('active')), 'switching to Helm plays the HELM loading screen');
  await p.waitForTimeout(2200);
  await p.evaluate(() => { [...document.querySelectorAll('#pflx-uc .uc-tab')].find(t => /trellis/i.test(t.textContent + t.innerHTML)).click(); }); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.getElementById('pflx-loading-text').textContent === 'TRELLIS' && document.getElementById('pflx-loading-screen').classList.contains('active')), 'tab back to Trellis plays a short loading screen');
  await p.waitForTimeout(1800);
  await p.evaluate(() => PFLX_OS.open('trellis')); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !document.getElementById('pflx-loading-screen').classList.contains('active')), 'opening the app already on screen: no loading screen');
  await p.evaluate(() => { window.pflxHostTier = () => 'host'; PFLX_OS.close(); }); await p.waitForTimeout(100);
  await p.evaluate(() => PFLX_OS.open('helm')); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !document.getElementById('pflx-loading-screen').classList.contains('active')), 'non-Master: no suite loading screen');

  // update pop-up
  livePatch = null; await p.evaluate(() => pflxCheckForUpdate()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.getElementById('pflx-update-pop')), 'same patch live: no pop-up');
  livePatch = 999; await p.evaluate(() => pflxCheckForUpdate()); await p.waitForTimeout(800);
  const pop = await p.evaluate(() => { const d = document.getElementById('pflx-update-pop'); return d ? d.innerText : ''; });
  ok(/Update ready/i.test(pop) && /Patch 999/.test(pop) && /Refresh now/.test(pop), 'newer patch live: pop-up shows: ' + pop.replace(/\n/g, ' | '));
  await p.screenshot({ path: '/tmp/v315_pop.png' });
  await p.click('#pflx-update-pop .up-later'); await p.evaluate(() => pflxCheckForUpdate()); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !document.getElementById('pflx-update-pop')), 'Later hides it and it stays away for now');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  await br.close();

  const r = await boot(true);
  await r.p.evaluate(() => { PFLX_LOADING.show('xcoin', 400); }); await r.p.waitForTimeout(100);
  const a = await r.p.evaluate(() => document.querySelectorAll('.pflx-lsin').length); await r.p.waitForTimeout(420);
  const b = await r.p.evaluate(() => ({ cover: document.querySelectorAll('.pflx-lsclose').length, active: document.getElementById('pflx-loading-screen').classList.contains('active') }));
  ok(a === 0 && b.cover === 0 && !b.active, 'reduced motion: no start/end transitions, hides at once');
  await r.br.close();
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
