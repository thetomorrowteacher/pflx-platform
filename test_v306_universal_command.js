// v306 Universal Command + pflx-os bridge test. Serves the real v306 block from preview.html on the
// prototypeflx.com origin and the real tttps-hub/pflx-os.js on github.io (both via page.route).
const { chromium } = require('playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/user/pflx-platform/preview.html', 'utf8');
const a = src.indexOf('<!-- PATCH PLATFORM v306: Universal'), b = src.indexOf('/* ═══ /PATCH PLATFORM v306 ═══ */');
const block = src.slice(a, src.indexOf('</script>', b) + 9);
const bridge = fs.readFileSync('/home/user/tttps-hub/pflx-os.js', 'utf8');
const host = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<button class="mc-nav-btn" data-mc="universal-command" style="display:none">UC</button>
<script>window.__tier='master';window.activeSession={brand:'X'};window.pflxHostTier=()=>window.__tier;window.__nav=[];window.navigateTo=v=>window.__nav.push(v);window.pflxToast=m=>{window.__toast=m};</script>
<div id="pflx-dock" style="z-index:100000;position:fixed;left:20px;top:20px;width:380px;height:620px;display:flex;flex-direction:column;background:#0a1020;color:#dde"><div class="xbot-mode-tabs"><button class="xbot-mode-tab active" data-mode="chat">Chat</button><button class="xbot-mode-tab" data-mode="host" id="xbot-tab-host">Host</button><button class="xbot-mode-tab" data-mode="live" id="xbot-tab-live">Live</button><button class="xbot-mode-tab" data-mode="settings">S</button></div><div id="xbot-chat-messages">chat</div><div id="xbot-host-section" style="display:none">host</div></div><script>function switchXBotMode(m){document.querySelectorAll('.xbot-mode-tab').forEach(t=>t.classList.toggle('active',t.dataset.mode===m));document.getElementById('xbot-host-section').style.display=m==='host'?'block':'none';document.getElementById('xbot-chat-messages').style.display=m==='chat'?'block':'none';}window.pflxDock={open(){window.__dockOpen=1}};</script>${block}</body></html>`;
const fakeApp = (name) => `<!DOCTYPE html><html><body><h1>${name}</h1><script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-os.js"></script>
<script>window.hits=0;PFLX_OS_BRIDGE.control('next','Next slide',()=>{window.hits++;parent.postMessage({type:'pflx_os_status',v:1,appId:'x',text:'hits '+window.hits},'*');},'Class screen');PFLX_OS_BRIDGE.status('ready on ${name}');</script></body></html>`;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext();
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('https://www.prototypeflx.com/')) return r.fulfill({ contentType: 'text/html', body: host });
    if (u.endsWith('/tttps-hub/pflx-os.js')) return r.fulfill({ contentType: 'text/javascript', body: bridge });
    if (u.includes('/tttps-hub/helm/')) return r.fulfill({ contentType: 'text/html', body: fakeApp('Helm') });
    if (u.includes('/trellis-beta/')) return r.fulfill({ contentType: 'text/html', body: '<h1>Trellis (no bridge)</h1>' });
    if (u.startsWith('https://evil.example/')) return r.fulfill({ contentType: 'text/html', body: `<script>window.onload=()=>{}</script>` });
    return r.fulfill({ status: 404, body: '' });
  });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text()); });
  await p.goto('https://www.prototypeflx.com/');
  await p.waitForTimeout(2300);
  ok(await p.isVisible('#xbot-tab-command'), 'X-Bot shows a Command tab for the Master Host');
  ok(await p.evaluate(() => document.querySelector('[data-mc="universal-command"]').style.display === ''), 'MC nav item shows for Master Host');
  await p.evaluate(() => PFLX_OS.openDashboard());
  ok(await p.isVisible('#pflx-uc'), 'dashboard opens');
  ok((await p.locator('.uc-card').count()) === 10, 'all 10 apps listed');
  await p.locator('.uc-card', { hasText: 'Helm' }).click();
  await p.waitForFunction(() => PFLX_OS._live.helm && PFLX_OS._live.helm.connected, null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => PFLX_OS._live.helm && PFLX_OS._live.helm.connected), 'Helm connects over the bridge');
  ok(await p.evaluate(() => JSON.stringify(PFLX_OS._live.helm.controls) === JSON.stringify([{ id: 'next', label: 'Next slide', group: 'Class screen' }])), 'Helm control declared');
  ok(await p.isVisible('.uc-tab .uc-dot.on'), 'tab shows green connected dot');
  await p.locator('.uc-card', { hasText: 'Trellis' }).click().catch(() => {});
  await p.evaluate(() => PFLX_OS.open('trellis'));
  await p.waitForTimeout(1800);
  ok(await p.evaluate(() => PFLX_OS._live.trellis && !PFLX_OS._live.trellis.connected), 'app without the bridge stays "connecting", still embedded');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pflx_os_open_tabs')).join() === 'helm,trellis'), 'open tabs remembered');
  await p.evaluate(() => PFLX_OS.openRemote());
  ok(await p.isVisible('#xbot-command-section #pflx-xr') && await p.evaluate(() => !!window.__dockOpen && !document.querySelector('body > #pflx-xr')), 'remote opens inside the existing X-Bot (no separate window)');
  await p.locator('#pflx-xr .xr-b', { hasText: 'Next slide' }).click();
  await p.waitForTimeout(400);
  const helmFrame = p.frames().find(f => f.url().includes('/helm/'));
  ok(await helmFrame.evaluate(() => window.hits) === 1, 'remote button runs the control inside Helm');
  // forged message from the page itself (wrong source) must be ignored
  await p.evaluate(() => window.postMessage({ type: 'pflx_os_ready', v: 1, appId: 'trellis', controls: [{ id: 'x', label: 'Evil' }] }, '*'));
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => PFLX_OS._live.trellis.controls.length === 0 && !PFLX_OS._live.trellis.connected), 'forged bridge message ignored');
  // bridge ignores a parent on another origin
  const p2 = await ctx.newPage();
  await ctx.route('https://evil.example/**', r => r.fulfill({ contentType: 'text/html', body: '<iframe src="https://thetomorrowteacher.github.io/tttps-hub/helm/"></iframe>' }));
  await p2.goto('https://evil.example/');
  await p2.waitForTimeout(800);
  const ef = p2.frames().find(f => f.url().includes('/helm/'));
  await p2.evaluate(() => document.querySelector('iframe').contentWindow.postMessage({ type: 'pflx_os_command', v: 1, control: 'next' }, '*'));
  await p2.waitForTimeout(300);
  ok(await ef.evaluate(() => window.hits) === 0, 'bridge ignores commands from a non-PFLX site');
  await p2.close();
  // pop out (headless: popup fallback)
  const [pop] = await Promise.all([p.waitForEvent('popup'), p.evaluate(() => PFLX_OS.popOut())]);
  await p.waitForTimeout(300);
  ok(await pop.evaluate(() => !!document.getElementById('pflx-xr')), 'remote moved into its own window');
  await pop.locator('.xr-b', { hasText: 'Next slide' }).click();
  await p.waitForTimeout(400);
  ok(await helmFrame.evaluate(() => window.hits) === 2, 'popped-out remote still drives Helm');
  await pop.close();
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => !!document.querySelector('#xbot-command-section > #pflx-xr.is-embedded')), 'closing the window puts the remote back in X-Bot');
  await p.locator('.uc-card', { hasText: 'Battle Arena' }).click().catch(() => {});
  await p.evaluate(() => PFLX_OS.open('arena'));
  ok(await p.evaluate(() => window.__nav.includes('arena') && !document.getElementById('pflx-uc').classList.contains('is-open')), 'PFLX app opens its normal PFLX view');
  await p.evaluate(() => { window.__tier = 'host'; });
  await p.waitForTimeout(2300);
  ok(!(await p.isVisible('#xbot-tab-command')) && !(await p.isVisible('#pflx-xr')) && !(await p.isVisible('#pflx-xr-orb')), 'non-master host: Command tab hidden');
  await p.evaluate(() => PFLX_OS.openDashboard());
  ok(!(await p.isVisible('#pflx-uc')), 'non-master host: dashboard refused');
  await p.evaluate(() => { window.__tier = 'master'; });
  await p.evaluate(() => PFLX_OS.openDashboard());
  await p.screenshot({ path: '/home/user/work/t/uc.png' });
  await p.evaluate(() => { PFLX_OS.openRemote(); });
  await p.evaluate(() => PFLX_OS.open('helm'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/home/user/work/t/uc-helm.png' });
  console.log(pass + ' passed, ' + fail + ' failed');
  await br.close(); process.exit(fail ? 1 : 0);
})();
