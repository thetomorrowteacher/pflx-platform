// v326: a new PIN typed in the Edit Player form is saved on the server.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, 'preview.html'), 'utf8');
let bad = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
ok('PFLX_PATCH >= 326', +(src.match(/window\.PFLX_PATCH\s*=\s*(\d+)/) || [])[1] >= 326);
let n = 0, broken = 0; const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g; let m;
while ((m = re.exec(src))) { if (/type=["'](?!text\/javascript|module)/.test(m[1])) continue; n++; try { new vm.Script(m[2]); } catch (e) { broken++; console.log('  block', n, e.message); } }
ok('all ' + n + ' inline scripts parse', broken === 0);
const a = src.indexOf('window.pflxAuth = (function () {'), b = src.indexOf("window.PFLX_BUILD   = '2026.12';");
const calls = [], toasts = []; let answer = { ok: true };
const store = {}; const tok = Buffer.from(JSON.stringify({ exp: Date.now() + 9e5 })).toString('base64') + '.x';
const win = { PFLX_SUPABASE_URL: 'https://db', PFLX_SUPABASE_ANON: 'k', pflxShowSaveToast: (t, k) => toasts.push([t, k]) };
const ctx = { window: win, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, atob: s => Buffer.from(s, 'base64').toString(), console: { warn() {} }, Date, JSON, Promise, String,
  fetch: (u, o) => { calls.push(JSON.parse(o.body)); return Promise.resolve({ json: () => Promise.resolve(answer) }); } };
vm.runInNewContext(src.slice(a, b), ctx);
// the PIN part of the form's Save, lifted from the page
const s0 = src.indexOf("var newPin = (card.querySelector('#pm-ed-pin')"), s1 = src.indexOf("p.email = (card.querySelector('#pm-ed-email')", s0);
const save = (typed, p) => { const alerts = []; const f = vm.runInNewContext('(function(card,p,newBrand,window,alert){' + src.slice(s0, s1) + 'return "saved";})');
  const r = f({ querySelector: q => ({ value: q === '#pm-ed-pin' ? typed : (p.name || '') }) }, p, p.brand, win, t => alerts.push(t)); return { r, alerts }; };
const tick = () => new Promise(r => setTimeout(r, 5));
(async () => {
  let x = save('1234', { id: 'p1', brand: 'B', name: 'N' }); await tick();
  ok('not signed in: nothing sent, host told', calls.length === 0 && toasts.length === 1 && /log in again/.test(toasts[0][0]) && toasts[0][1] === 'error');
  win.pflxAuth.adopt({ token: tok, player: { id: 'admin', brand: 'A', role: 'admin' } });
  const p = { id: 'p1', brand: 'B', name: 'N' };
  x = save('1234', p); await tick();
  ok('a new PIN goes to the server', x.r === 'saved' && calls.length === 1 && calls[0].action === 'setPin' && calls[0].newPin === '1234' && calls[0].targetId === 'p1');
  ok('the roster record holds no PIN', !('pin' in p));
  ok('host sees that it saved', /New PIN saved/.test(toasts[1][0]) && toasts[1][1] === undefined);
  x = save('', p); await tick(); ok('blank keeps the current PIN', x.r === 'saved' && calls.length === 1 && x.alerts.length === 0);
  for (const t of ['123', '12345', 'abcd']) { x = save(t, p); ok('refused before saving: ' + t.length + ' characters', x.r === undefined && x.alerts.length === 1); }
  await tick(); ok('nothing sent for a refused PIN', calls.length === 1);
  answer = { ok: false, error: 'forbidden' }; save('1234', p); await tick(); ok('server refusal: host told', /host level/.test(toasts[2][0]));
  if (bad) { console.log(bad + ' FAILED'); process.exit(1); } console.log('ALL PASS');
})();
