// v314/v315: loading-scene reveal follows the skin's motion family; cleans up; reduced motion = none.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const R = '/home/user/pflx-platform';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
async function run(reduced) {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 1000, height: 640 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 'www.prototypeflx.com') { let p = decodeURIComponent(u.pathname); if (p === '/') p = '/preview.html'; const f = path.join(R, p); if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f }); }
    return r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://www.prototypeflx.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
  const res = {};
  for (const skin of reduced ? ['cyberpunk'] : ['default', 'cyberpunk', 'mechanical', 'nintendored', 'metroidprime', 'splatoon', 'afrofuturistic', 'corporate']) {
    await p.evaluate(s => { if (s === 'default') document.documentElement.removeAttribute('data-pflx-skin'); else document.documentElement.setAttribute('data-pflx-skin', s); }, skin);
    await p.waitForTimeout(1300);
    await p.evaluate(() => { PFLX_LOADING.show('xcoin', 600); });
    await p.waitForTimeout(250);
    const inAnim = await p.evaluate(() => getComputedStyle(document.getElementById('pflx-loading-screen')).animationName);
    await p.waitForTimeout(820 /* v315: the closing cover adds 320ms */);
    const ov = await p.evaluate(() => { const o = document.querySelector('.pflx-lsout'); return o ? o.className.replace('pflx-lsout pflx-lsout-', '') : 'none'; });
    await p.waitForTimeout(1300);
    res[skin] = { inAnim, ov, left: await p.evaluate(() => document.querySelectorAll('.pflx-lsout').length) };
  }
  await br.close();
  return { res, errs };
}
(async () => {
  const { res, errs } = await run(false);
  const want = { default: 'core', cyberpunk: 'glitch', mechanical: 'mech', nintendored: 'pixel', metroidprime: 'scan', splatoon: 'pop', afrofuturistic: 'drift', corporate: 'glide' };
  for (const k of Object.keys(want)) ok(res[k].ov === want[k] && res[k].left === 0 && res[k].inAnim !== 'none', `${k}: in=${res[k].inAnim}, reveal=${res[k].ov}, cleaned up`);
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  const r2 = await run(true);
  ok(r2.res.cyberpunk.ov === 'none' && r2.res.cyberpunk.inAnim === 'none', 'reduced motion: no loading animation or reveal');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
