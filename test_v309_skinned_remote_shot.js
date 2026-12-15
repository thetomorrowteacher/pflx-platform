const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('/home/user/pflx-platform/preview.html', 'utf8');
const cut = (a, endMark) => { const i = src.indexOf(a); return src.slice(i, src.indexOf(endMark, i) + endMark.length); };
const v303 = cut('<style id="pflx-v303-windows">', '</style>');
const winA = cut('<style id="pflx-v303-win-A">', '</style>');
const a = src.indexOf('<!-- PATCH PLATFORM v306: Universal'), b = src.indexOf('/* ═══ /PATCH PLATFORM v306 ═══ */');
const v306 = src.slice(a, src.indexOf('</script>', b) + 9);
const v309 = cut('<style id="pflx-v309-skinned-remote">', '</style>') + cut('<script id="pflx-v309-skinned-remote-js">', '</script>');
const skin = process.argv[2] || 'cyberpunk';
const dock = `<div id="pflx-dock" style="position:fixed;left:40px;top:40px;width:420px;height:420px;display:flex;flex-direction:column;background:#0a1020;border:1px solid #234;color:#dde;font-family:sans-serif"><div class="pflx-dock-header" id="pflx-dock-header" style="display:flex;gap:8px;padding:8px"><button class="pflx-dock-tab active">X-BOT</button><button class="pflx-dock-tab">P2P CHAT</button></div><div style="padding:14px">X-Bot body</div></div>`;
const host = `<!DOCTYPE html><html data-pflx-skin="${skin}"><head><meta charset="utf-8">${v303}${winA}</head><body style="background:#111;margin:0;height:100vh">
<script>window.activeSession={brand:'X'};window.pflxHostTier=()=>'master';window.navigateTo=()=>{};window.pflxToast=()=>{};</script>${dock}${v306}${v309}</body></html>`;
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await br.newPage({ viewport: { width: 1000, height: 700 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://x.test/')) return r.fulfill({ contentType: 'text/html', body: host }); return r.fulfill({ status: 404, body: '' }); });
  await p.goto('https://x.test/');
  await p.evaluate(() => PFLX_OS.openRemote()); await p.waitForTimeout(400);
  console.log(await p.evaluate(() => ['pflx-dock','pflx-xr'].map(i => i + ':' + document.getElementById(i).className).join(' | ')));
  await p.screenshot({ path: `/home/user/work/t/v309-${skin}.png` });
  await br.close();
})();
