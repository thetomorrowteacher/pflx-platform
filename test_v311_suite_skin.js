// v311: PFLX sends the active Reality Warp skin to embedded suite apps (pflx_os_skin).
const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('/home/user/pflx-platform/preview.html', 'utf8');
const a = src.indexOf('<!-- PATCH PLATFORM v306: Universal'), b = src.indexOf('/* ═══ /PATCH PLATFORM v306 ═══ */');
const block = src.slice(a, src.indexOf('</script>', b) + 9);
const css = `<style>[data-pflx-skin="cyberpunk"]{--cyan:#39ff14;--magenta:#ff0080;--gold:#ffe600;--green:#00ff9c;--dark-bg:#050a05;--dark-panel:rgba(5,12,5,.92);--border-color:rgba(57,255,20,.25);--border-glow:rgba(57,255,20,.5)}</style>`;
const host = `<!DOCTYPE html><html><head><meta charset="utf-8">${css}</head><body>
<script>window.activeSession={brand:'X'};window.pflxHostTier=()=>'master';window.navigateTo=()=>{};window.pflxToast=()=>{};window.PFLX_SKINS={cyberpunk:{name:'Cyberpunk'}};</script>${block}</body></html>`;
const nexus = `<!DOCTYPE html><html><body><script>window.got=[];addEventListener('message',e=>{if(e.origin==='https://www.prototypeflx.com'&&e.data&&e.data.type==='pflx_os_skin')window.got.push(e.data.skin)});</script></body></html>`;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext();
  await ctx.route('**/*', r => { const u = r.request().url();
    if (u.startsWith('https://www.prototypeflx.com/')) return r.fulfill({ contentType: 'text/html', body: host });
    if (u.includes('/nexus-studio-beta/')) return r.fulfill({ contentType: 'text/html', body: nexus });
    return r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('https://www.prototypeflx.com/');
  await p.evaluate(() => PFLX_OS.open('nexus-studio')); await p.waitForTimeout(2200);
  const nf = () => p.frames().find(f => f.url().includes('/nexus-studio-beta/'));
  let got = await nf().evaluate(() => window.got);
  ok(got.length >= 1 && got.every(x => x === null), 'default skin: app gets skin null');
  await p.evaluate(() => document.documentElement.setAttribute('data-pflx-skin', 'cyberpunk')); await p.waitForTimeout(400);
  got = await nf().evaluate(() => window.got); const sk = got[got.length - 1];
  ok(sk && sk.id === 'cyberpunk' && sk.name === 'Cyberpunk', 'warp sends id + name');
  ok(sk && sk.tokens.ac === 'rgb(57, 255, 20)' && sk.tokens.bg === 'rgb(5, 10, 5)', 'tokens resolve to the skin colours: ' + (sk && sk.tokens.ac));
  const bad = sk ? Object.entries(sk.tokens).filter(([k, v]) => /url\(|var\(/.test(v)) : [1];
  ok(bad.length === 0 && sk && Object.keys(sk.tokens).length >= 20, 'no url()/var() and ' + (sk && Object.keys(sk.tokens).length) + ' tokens');
  await p.evaluate(() => document.documentElement.removeAttribute('data-pflx-skin')); await p.waitForTimeout(400);
  got = await nf().evaluate(() => window.got);
  ok(got[got.length - 1] === null, 'back to default sends null');
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); process.exit(fail ? 1 : 0);
})();
