// PATCH PLATFORM v303 — Reality Warp Gallery + skinned popup windows (static checks)
const fs = require('fs');
const s = fs.readFileSync(__dirname + '/preview.html', 'utf8');
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }
ok(/window\.PFLX_PATCH\s*=\s*(\d+)/.exec(s)[1] >= 303, 'PFLX_PATCH >= 303');
ok(s.includes('function realityWarp(skinId, animate, applyOnly, forcePublish)'), 'realityWarp takes forcePublish');
ok(s.includes("(old !== _activeSkin || forcePublish)"), 'forcePublish publishes the skin already shown');
ok(s.includes('id="pflx-warp-gallery-slot"'), 'master admin card is the gallery slot');
ok(s.includes('window.pflxWarpGalleryMount()'), 'system events panel mounts the gallery');
ok(s.includes('id="pflx-v303-warp-gallery-js"') && s.includes('id="pflx-v303-warp-gallery"'), 'gallery style + script present');
ok(s.includes("window.pflxRealityWarp(id, true, true)"), 'preview is local only (applyOnly)');
ok(s.includes("window.pflxRealityWarp(id, false, false, true)"), 'Warp everyone uses forcePublish');
ok(s.includes('id="pflx-v303-windows"') && s.includes('id="pflx-v303-windows-js"'), 'window engine present');
ok(s.indexOf('id="pflx-v303-windows-js"') < s.indexOf('id="pflx-v303-win-A"'), 'engine before skin batches');
ok(/if \(!root\.hasAttribute\('data-pflx-skin'\) \|\| !document\.body\) return;/.test(s), 'default skin popups untouched');
const reg = s.slice(s.indexOf('var PFLX_SKINS = {'), s.indexOf('};', s.indexOf('var PFLX_SKINS = {')));
const ids = [...reg.matchAll(/^\s*'([a-z0-9]+)'\s*:/gm)].map(m => m[1]).filter(x => x !== 'default');
const win = ['A','B','C','D'].map(b => { const i = s.indexOf('id="pflx-v303-win-' + b + '"'); return s.slice(i, s.indexOf('</style>', i)); }).join('\n');
ids.forEach(id => ok(win.includes('html[data-pflx-skin="' + id + '"] .pflx-win'), 'window design for ' + id));
ok(!/Orbitron|Rajdhani/.test(win), 'no Orbitron/Rajdhani in window designs');
ok(!/\[data-pflx-skin="default"\]/.test(win), 'nothing styles the default skin window');
ok(s.includes('return c;   // PATCH PLATFORM v303'), 'canvasLoop returns its canvas (Code Fall fix)');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
