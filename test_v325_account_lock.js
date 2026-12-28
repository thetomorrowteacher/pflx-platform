// v325: host role and email saves also go through pflx-auth setAccount.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, 'preview.html'), 'utf8');
let bad = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
ok('PFLX_PATCH >= 325', +(src.match(/window\.PFLX_PATCH\s*=\s*(\d+)/) || [])[1] >= 325);
let n = 0, broken = 0; const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g; let m;
while ((m = re.exec(src))) { if (/type=["'](?!text\/javascript|module)/.test(m[1])) continue; n++; try { new vm.Script(m[2]); } catch (e) { broken++; console.log('  block', n, e.message); } }
ok('all ' + n + ' inline scripts parse', broken === 0);
const a = src.indexOf('window.pflxAuth = (function () {'), b = src.indexOf("window.PFLX_BUILD   = '2026.12';");
const calls = [], toasts = []; let answer = { ok: true };
const store = {}; const tok = Buffer.from(JSON.stringify({ exp: Date.now() + 9e5 })).toString('base64') + '.x';
const win = { PFLX_SUPABASE_URL: 'https://db', PFLX_SUPABASE_ANON: 'k', pflxShowSaveToast: t => toasts.push(t) };
const ctx = { window: win, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, atob: s => Buffer.from(s, 'base64').toString(), console: { warn() {} }, Date, JSON, Promise, String,
  fetch: (u, o) => { calls.push(JSON.parse(o.body)); return Promise.resolve({ json: () => Promise.resolve(answer) }); } };
vm.runInNewContext(src.slice(a, b), ctx);
(async () => {
  await win.pflxHostSetAccount('p1', { email: 'a@b.co' });
  ok('not signed in: nothing sent, host told', calls.length === 0 && toasts.length === 1 && /log in again/.test(toasts[0]));
  win.pflxAuth.adopt({ token: tok, player: { id: 'admin', brand: 'A', role: 'admin' } });
  await win.pflxHostSetAccount('p1', {}); ok('nothing changed: nothing sent', calls.length === 0);
  await win.pflxHostSetAccount('p1', { email: '' }); ok('clearing an email is sent', calls.length === 1 && calls[0].email === '' && !('role' in calls[0]));
  await win.pflxHostSetAccount('p1', { role: 'instructor' }); ok('role only', calls[1].action === 'setAccount' && calls[1].role === 'instructor' && calls[1].targetId === 'p1' && !('email' in calls[1]));
  ok('no message when it saves', toasts.length === 1);
  answer = { ok: false, error: 'forbidden' }; await win.pflxHostSetAccount('p1', { role: 'admin' }); ok('refused: host told', toasts.length === 2 && /host level/.test(toasts[1]));
  ok('every host save path calls it', (src.match(/window\.pflxHostSetAccount\(/g) || []).length === 6);
  // the edit form only sends what changed
  const i = src.indexOf('// v325 — role and claim email also go to the locked server copy.', src.indexOf('pm-ed-save'));
  const blk = src.slice(src.indexOf('try {', i), src.indexOf('} catch (e) {}', i) + 14);
  const run = (p, em, ro) => { let got; vm.runInNewContext(blk, { p, __acEmail: em, __acRole: ro, window: { pflxHostSetAccount: (id, o) => { got = o; } } }); return JSON.stringify(got); };
  ok('edit: unchanged sends nothing', run({ id: 'x', email: 'A@b.co', role: 'player' }, 'a@b.co', 'player') === '{}');
  ok('edit: new email only', run({ id: 'x', email: 'c@b.co', role: 'player' }, 'a@b.co', 'player') === '{"email":"c@b.co"}');
  ok('edit: new role only', run({ id: 'x', email: 'a@b.co', role: 'host' }, 'a@b.co', 'player') === '{"role":"host"}');
  if (bad) { console.log(bad + ' FAILED'); process.exit(1); } console.log('ALL PASS');
})();
