// v312: Helm, Trellis, Nexus Studio beside the PFLX apps, Master Host only.
const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('/home/user/pflx-platform/preview.html', 'utf8');
const cut = (start, end) => { const a = src.indexOf(start), b = src.indexOf(end); return src.slice(a, src.indexOf('</script>', b) + 9); };
const v306 = cut('<!-- PATCH PLATFORM v306: Universal', '/* ═══ /PATCH PLATFORM v306 ═══ */');
const v312 = cut('<!-- PATCH PLATFORM v312:', '/* ═══ /PATCH PLATFORM v312 ═══ */');
const host = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<div class="toolbar"><div class="toolbar-nav"><button class="nav-btn" data-view="home">H</button><button class="nav-btn" data-view="darkcampus">D</button><button id="help">?</button></div></div>
<div id="home-app-hub-grid"><button>X-Live</button><button>X-Coin</button></div>
<script>window.__tier='master';window.navCalls=[];window.activeSession={brand:'X'};window.pflxHostTier=()=>window.__tier;window.navigateTo=v=>navCalls.push(v);window.pflxToast=()=>{};</script>
${v306}${v312}
<script>document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>navigateTo(b.dataset.view)));
window.opened=[];var o=PFLX_OS.open;PFLX_OS.open=function(id){opened.push(id);};</script></body></html>`;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext();
  await ctx.route('**/*', r => r.request().url().startsWith('https://www.prototypeflx.com/') ? r.fulfill({ contentType: 'text/html', body: host }) : r.fulfill({ status: 404, body: '' }));
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('https://www.prototypeflx.com/'); await p.waitForTimeout(300);
  const order = await p.$$eval('.toolbar-nav > *', ns => ns.map(n => n.dataset.view || n.dataset.suite || n.className || n.id));
  ok(JSON.stringify(order) === JSON.stringify(['home', 'darkcampus', 'pflx-suite-nav-sep', 'helm', 'trellis', 'nexus-studio', 'help']), 'master: 3 suite buttons right after DarkCampus: ' + order);
  ok((await p.$$eval('#home-app-hub-grid .pflx-suite-tile', n => n.map(x => x.dataset.suite))).join() === 'helm,trellis,nexus-studio', 'master: 3 hub tiles after the PFLX tiles');
  await p.click('.nav-btn[data-suite="trellis"]');
  ok((await p.evaluate(() => opened.join())) === 'trellis' && (await p.evaluate(() => navCalls.length)) === 0, 'nav button opens Trellis via PFLX_OS, generic nav handler not hit');
  await p.click('.pflx-suite-tile[data-suite="nexus-studio"]');
  ok((await p.evaluate(() => opened.join())) === 'trellis,nexus-studio', 'hub tile opens Nexus Studio');
  await p.evaluate(() => { const g = document.getElementById('home-app-hub-grid'); g.innerHTML = ''; g.appendChild(document.createElement('button')); }); await p.waitForTimeout(100);
  ok((await p.$$('#home-app-hub-grid .pflx-suite-tile')).length === 3, 'tiles come back after the hub re-renders');
  await p.evaluate(() => { window.__tier = 'host'; pflxSuiteNavSync(); });
  ok((await p.$$('[data-suite]')).length === 0 && (await p.$$('.pflx-suite-nav-sep')).length === 0, 'non-master host: nothing shown');
  await p.evaluate(() => { window.__tier = 'master'; window.pflxMimicIsActive = () => true; pflxSuiteNavSync(); });
  ok((await p.$$('[data-suite]')).length === 0, 'master in mimic mode: hidden');
  await p.evaluate(() => { window.pflxMimicIsActive = () => false; pflxSuiteNavSync(); });
  ok((await p.$$('.nav-btn[data-suite]')).length === 3 && (await p.$$('.pflx-suite-tile')).length === 3, 'back to master: shown again, no duplicates');
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); process.exit(fail ? 1 : 0);
})();
