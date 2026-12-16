// v316: a suite app's own opening scene (Helm intro) waits for PFLX's loading screen to finish.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const R = '/home/user/pflx-platform', HUB = '/home/user/tttps-hub';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
const helmPage = '<!doctype html><title>Helm</title><body style="background:#123"><p>helm app</p><script src="intro.js"></script><script>HelmIntro.mount()</script></body>';
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 1000, height: 640 } });
  await ctx.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 'www.prototypeflx.com') { let p = decodeURIComponent(u.pathname); if (p === '/') p = '/preview.html'; const f = path.join(R, p); if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f }); }
    if (/helm\/intro\.js$/.test(u.pathname)) return r.fulfill({ path: path.join(HUB, 'helm/intro.js'), contentType: 'application/javascript' });
    if (/\/helm\/?$/.test(u.pathname) || /\/helm\/index\.html$/.test(u.pathname)) return r.fulfill({ contentType: 'text/html', body: helmPage });
    if (u.hostname.endsWith('github.io') || u.hostname.endsWith('thetomorrowteacher.org')) return r.fulfill({ contentType: 'text/html', body: '<p>app</p>' });
    return r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://www.prototypeflx.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
  await p.evaluate(() => { try { PFLX_LOADING.hide(); } catch (e) {} }); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.pflxHostTier = () => 'master'; window.pflxMimicIsActive = () => false; PFLX_OS.open('helm'); });
  const helmFrame = async () => p.frames().find(f => /helm/.test(f.url()));
  const intro = async () => { const f = await helmFrame(); return f ? f.evaluate(() => !!document.querySelector('.hi-ov')).catch(() => null) : null; };
  const lsOn = () => p.evaluate(() => document.getElementById('pflx-loading-screen').classList.contains('active'));
  let sawHeld = false, t = 0;
  while (t < 3000) { await p.waitForTimeout(100); t += 100; if (await lsOn()) { const i = await intro(); if (i === false) sawHeld = true; if (i === true) break; } else break; }
  ok(sawHeld, 'Helm intro held back while the PFLX loading screen is up');
  ok(!(await lsOn()), 'PFLX loading screen ended once Helm loaded');
  ok((await intro()) === false, 'intro still held during PFLX closing cover + reveal');
  await p.waitForTimeout(1200);
  ok((await intro()) === true, 'Helm opening scene plays after PFLX loading is done');
  // a Helm page opened outside PFLX plays its intro straight away
  const q = await ctx.newPage(); await q.goto('https://thetomorrowteacher.github.io/tttps-hub/helm/'); await q.waitForTimeout(400);
  ok(await q.evaluate(() => !!document.querySelector('.hi-ov')), 'standalone Helm: intro plays at once');
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' | '));
  await br.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
