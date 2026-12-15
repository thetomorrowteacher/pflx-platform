// v307 phase 2: Helm / Trellis / Nexus adapters in tttps-hub/pflx-os.js, grouped X-Bot remote, Helm sign-in handoff.
const { chromium } = require('playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/user/pflx-platform/preview.html', 'utf8');
const a = src.indexOf('<!-- PATCH PLATFORM v306: Universal'), b = src.indexOf('/* ═══ /PATCH PLATFORM v306 ═══ */');
const block = src.slice(a, src.indexOf('</script>', b) + 9);
const bridge = fs.readFileSync('/home/user/tttps-hub/pflx-os.js', 'utf8');
const PASS = 'eyJwaWQiOiJ0ZXN0In0.c2lnbmF0dXJlLXRlc3Q';
const host = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<script>window.__tier='master';window.activeSession={brand:'X'};window.pflxHostTier=()=>window.__tier;window.navigateTo=()=>{};window.pflxToast=()=>{};
window.pflxAuth={token:()=>'${PASS}'};</script>${block}</body></html>`;
const BR = '<script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-os.js"></script>';
const helm = `<!DOCTYPE html><html><body><h1>Helm</h1>
<button id="gl-rm-next" onclick="SCR.step++;window.log.push('next')">N</button><button id="gl-rm-prev" onclick="window.log.push('prev')">B</button>
<button id="gl-rm-send">S</button><button id="gl-rm-eyes" data-rm-scene="pause">E</button>
<button class="gl-rm-tile" data-rm-scene="overview" onclick="SCR.scene='overview'">o</button><button class="gl-rm-tile" data-rm-scene="timer" onclick="SCR.scene='timer';window.log.push('timer')">t</button>
<button data-rm-min="5">5</button><button id="gl-rm-plus1">+</button>
<script>window.log=[];const SCR={scene:'today',cls:'6.1',off:false,step:0};window.loads=(+sessionStorage.getItem('loads')||0)+1;sessionStorage.setItem('loads',window.loads);</script>${BR}</body></html>`;
const trellis = `<!DOCTYPE html><html><body><h1>Trellis</h1><script>const VIEWS={home:{t:'Curriculum home'},classes:{t:'Classes and gradebook'},host:{t:'Master host'}};let S={view:'home'};function nav(v){S.view=v;}</script>${BR}</body></html>`;
const nexus = `<!DOCTYPE html><html><body><h1>Nexus</h1><button id="ribbon-play" onclick="window.played=1">P</button><button id="btn-save">S</button>${BR}</body></html>`;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext();
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('https://www.prototypeflx.com/')) return r.fulfill({ contentType: 'text/html', body: host });
    if (u.endsWith('/tttps-hub/pflx-os.js')) return r.fulfill({ contentType: 'text/javascript', body: bridge });
    if (u.includes('/tttps-hub/helm/')) return r.fulfill({ contentType: 'text/html', body: helm });
    if (u.includes('/trellis-beta/')) return r.fulfill({ contentType: 'text/html', body: trellis });
    if (u.includes('/nexus-studio-beta/')) return r.fulfill({ contentType: 'text/html', body: nexus });
    return r.fulfill({ status: 404, body: '' });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('https://www.prototypeflx.com/');
  await p.evaluate(() => { PFLX_OS.open('helm'); PFLX_OS.open('trellis'); PFLX_OS.open('nexus-studio'); PFLX_OS.openRemote(); });
  const hf = () => p.frames().find(f => f.url().includes('/helm/'));
  await p.waitForFunction(() => PFLX_OS._live.helm && PFLX_OS._live.helm.connected && PFLX_OS._live.helm.controls.length > 5, null, { timeout: 15000 }).catch(() => {});
  ok(await hf().evaluate(() => window.loads) === 2, 'Helm with nobody signed in got the PFLX pass and reloaded once');
  ok(await hf().evaluate(p => localStorage.getItem('helmHostToken') === p, PASS), 'Helm keeps the pass where its own PFLX sign-in goes');
  await p.waitForTimeout(3000);
  ok(await hf().evaluate(() => window.loads) === 2, 'no reload loop after signing in');
  const hc = await p.evaluate(() => PFLX_OS._live.helm.controls.map(c => c.id + ':' + c.group).join());
  ok(hc === 'next:Class screen,prev:Class screen,send:Class screen,eyes:Class screen,overview:Scenes,timer:Timer,t5:Timer,plus1:Timer', 'Helm offers only the buttons it has, in groups: ' + hc);
  await p.waitForTimeout(2800); const st0 = await p.evaluate(() => PFLX_OS._live.helm.status); ok(/On screen: today · class 6\.1/.test(st0), 'Helm status shows the scene and class: ' + st0);
  await p.locator('#pflx-xr .xr-b', { hasText: 'Next step' }).click();
  await p.locator('#pflx-xr .xr-b', { hasText: /^Timer$/ }).click();
  await p.waitForTimeout(400);
  ok((await hf().evaluate(() => window.log.join())) === 'next,timer', 'remote presses Helm\'s own Next and Timer');
  await p.waitForTimeout(3000);
  ok(/On screen: timer/.test(await p.evaluate(() => PFLX_OS._live.helm.status)), 'status follows the change');
  ok((await p.locator('#pflx-xr .xr-grp').allTextContents()).join().includes('Class screen'), 'remote shows group headings');
  await p.waitForFunction(() => PFLX_OS._live.trellis && PFLX_OS._live.trellis.controls.length === 3, null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => PFLX_OS._live.trellis.controls.map(c => c.label).join()) === 'Master host,Curriculum home,Classes and gradebook', 'Trellis offers only views it has');
  await p.evaluate(() => PFLX_OS.command('trellis', 'go-classes'));
  await p.waitForTimeout(3200);
  const tf = p.frames().find(f => f.url().includes('/trellis-beta/'));
  ok(await tf.evaluate(() => S.view) === 'classes', 'remote moves Trellis with its own nav()');
  ok(/Classes and gradebook/.test(await p.evaluate(() => PFLX_OS._live.trellis.status)), 'Trellis status shows its view');
  ok(await p.evaluate(() => !PFLX_OS._live.trellis.passSent && !PFLX_OS._live['nexus-studio'].passSent), 'pass never sent to Trellis or Nexus');
  await p.waitForFunction(() => PFLX_OS._live['nexus-studio'] && PFLX_OS._live['nexus-studio'].controls.length === 2, null, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => PFLX_OS.command('nexus-studio', 'play'));
  await p.waitForTimeout(300);
  ok(await p.frames().find(f => f.url().includes('/nexus-studio-beta/')).evaluate(() => window.played) === 1, 'remote presses Nexus Play');
  // a non-master session must never hand over a pass
  await p.evaluate(() => { window.__tier = 'host'; });
  await hf().evaluate(() => { localStorage.removeItem('helmHostToken'); sessionStorage.removeItem('pflx_os_signin_at'); });
  await p.evaluate(() => { PFLX_OS._live.helm.passSent = false; });
  await hf().evaluate(() => location.reload());
  await p.waitForTimeout(2500);
  ok(await hf().evaluate(() => !localStorage.getItem('helmHostToken')), 'no pass handed over when not Master Host');
  await p.evaluate(() => { window.__tier = 'master'; });
  console.log(pass + ' passed, ' + fail + ' failed');
  await br.close(); process.exit(fail ? 1 : 0);
})();
