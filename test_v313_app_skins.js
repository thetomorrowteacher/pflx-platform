// v313: PFLX sends Reality Warp skins to its app frames; tttps-hub/pflx-skin.js paints them.
const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('/home/user/pflx-platform/preview.html', 'utf8');
const cut = (start, end) => { const a = src.indexOf(start), b = src.indexOf(end); return src.slice(a, src.indexOf('</script>', b) + 9); };
const v306 = cut('<!-- PATCH PLATFORM v306: Universal', '/* ═══ /PATCH PLATFORM v306 ═══ */');
const v313 = cut('<!-- PATCH PLATFORM v313:', '/* ═══ /PATCH PLATFORM v313 ═══ */');
const recv = fs.readFileSync('/home/user/tttps-hub/pflx-skin.js', 'utf8');
const css = `<style>[data-pflx-skin="cyberpunk"]{--cyan:#39ff14;--magenta:#ff0080;--gold:#ffe600;--green:#00ff9c;--dark-bg:#050a05;--dark-panel:rgba(5,12,5,.92);--border-color:rgba(57,255,20,.25);--border-glow:rgba(57,255,20,.5)}[data-pflx-skin="neonmoss"]{--cyan:#ff00aa;--dark-bg:#100010}</style>`;
const host = `<!DOCTYPE html><html><head><meta charset="utf-8">${css}</head><body>
<script>window.activeSession={brand:'X'};window.pflxHostTier=()=>'master';window.navigateTo=()=>{};window.pflxToast=()=>{};window.PFLX_SKINS={cyberpunk:{name:'Cyberpunk'},neonmoss:{name:'Neon Moss'}};</script>
<iframe data-app="xcoin" src="https://pflx-xcoin-app.vercel.app/"></iframe>
<iframe data-app="darkcampus" src="https://pflx-darkcampus.vercel.app/"></iframe>
${v306}${v313}</body></html>`;
const app = (name) => `<!DOCTYPE html><html><head><style>:root{--cyan:#00d4ff;--dc-cyan:#06d6a0}.a{color:#00d4ff;background-color:rgba(0,212,255,0.2)}.k{color:#123456}</style>
<script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-skin.js" data-app="${name}" async></script></head>
<body><div class="a" id="a">A</div><div class="k" id="k">K</div><div id="i" style="border:1px solid rgba(0, 212, 255, 0.5);color:#a78bfa">I</div></body></html>`;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext();
  await ctx.route('**/*', r => { const u = r.request().url();
    if (u.startsWith('https://www.prototypeflx.com/')) return r.fulfill({ contentType: 'text/html', body: host });
    if (u.startsWith('https://pflx-xcoin-app.vercel.app/')) return r.fulfill({ contentType: 'text/html', body: app('xcoin') });
    if (u.startsWith('https://pflx-darkcampus.vercel.app/')) return r.fulfill({ contentType: 'text/html', body: app('darkcampus') });
    if (u.endsWith('/tttps-hub/pflx-skin.js')) return r.fulfill({ contentType: 'text/javascript', body: recv });
    return r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('https://www.prototypeflx.com/'); await p.waitForTimeout(800);
  const fr = n => p.frames().find(f => f.url().includes(n));
  const xs = () => fr('xcoin').evaluate(() => { const g = id => getComputedStyle(document.getElementById(id)); return { a: g('a').color, abg: g('a').backgroundColor, k: g('k').color, ib: g('i').borderTopColor, ic: g('i').color, v: getComputedStyle(document.documentElement).getPropertyValue('--cyan').trim(), body: g('a').color }; });
  const orig = await xs();
  ok(orig.a === 'rgb(0, 212, 255)' && !(await fr('xcoin').evaluate(() => !!document.getElementById('pflx-skin-vars'))), 'default skin: X-Coin untouched');
  await p.evaluate(() => document.documentElement.setAttribute('data-pflx-skin', 'cyberpunk')); await p.waitForTimeout(500);
  let s = await xs();
  ok(s.a === 'rgb(57, 255, 20)', 'stylesheet brand cyan -> skin accent: ' + s.a);
  ok(s.abg === 'rgba(57, 255, 20, 0.2)', 'alpha kept on remapped colour: ' + s.abg);
  ok(s.ib === 'rgba(57, 255, 20, 0.5)', 'inline style remapped: ' + s.ib);
  ok(s.k === 'rgb(18, 52, 86)', 'non-brand colour untouched');
  ok(s.v === 'rgb(57, 255, 20)', 'app CSS var --cyan set from tokens: ' + s.v);
  await fr('xcoin').evaluate(() => { const d = document.createElement('div'); d.id = 'n'; d.style.color = '#00d4ff'; document.body.appendChild(d); }); await p.waitForTimeout(150);
  ok((await fr('xcoin').evaluate(() => getComputedStyle(document.getElementById('n')).color)) === 'rgb(57, 255, 20)', 'element added later is repainted');
  await fr('xcoin').evaluate(() => { document.getElementById('i').style.color = '#a78bfa'; }); await p.waitForTimeout(150);
  const ic = await fr('xcoin').evaluate(() => getComputedStyle(document.getElementById('i')).color);
  ok(ic !== 'rgb(167, 139, 250)', 'React-style rewrite of inline colour is repainted again: ' + ic);
  const dc = await fr('darkcampus').evaluate(() => getComputedStyle(document.getElementById('a')).color);
  ok(dc === 'rgb(0, 212, 255)', 'DarkCampus leaves its own 24 skins (cyberpunk) to skins.css');
  await p.evaluate(() => document.documentElement.setAttribute('data-pflx-skin', 'neonmoss')); await p.waitForTimeout(500);
  const dcv = await fr('darkcampus').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--dc-cyan').trim());
  ok(dcv === 'rgb(255, 0, 170)', 'DarkCampus gets token vars for skins it lacks: ' + dcv);
  s = await xs();
  ok(s.a === 'rgb(255, 0, 170)', 'switching skins repaints from the originals (no chaining): ' + s.a);
  // spoof: a message from inside the frame itself (not the parent) is ignored
  await fr('xcoin').evaluate(() => window.postMessage({ type: 'pflx_os_skin', v: 1, skin: { id: 'x', tokens: { ac: 'rgb(1, 2, 3)' } } }, '*')); await p.waitForTimeout(150);
  ok((await xs()).a === 'rgb(255, 0, 170)', 'message not from the PFLX parent is ignored');
  await p.evaluate(() => document.documentElement.removeAttribute('data-pflx-skin')); await p.waitForTimeout(500);
  s = await xs();
  ok(s.a === orig.a && s.abg === orig.abg && s.ib === orig.ib && s.v === orig.v && s.ic === orig.ic, 'default restores every original colour');
  // reload asks for the skin again
  await p.evaluate(() => document.documentElement.setAttribute('data-pflx-skin', 'cyberpunk')); await p.waitForTimeout(300);
  await fr('xcoin').evaluate(() => location.reload()); await p.waitForTimeout(900);
  ok((await xs()).a === 'rgb(57, 255, 20)', 'after the app reloads it gets the skin again');
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); process.exit(fail ? 1 : 0);
})();
