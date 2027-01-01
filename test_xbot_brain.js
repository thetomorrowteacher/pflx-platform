// X-Bot Brain: data shape, search, and answers with no AI.
const fs = require('fs'), path = require('path'), vm = require('vm');
let bad = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
const P = f => path.join(__dirname, f), brain = JSON.parse(fs.readFileSync(P('public/xbot-brain/brain.json'), 'utf8')), src = fs.readFileSync(P('preview.html'), 'utf8');
const T = brain.terms, mods = new Set(brain.modules.map(m => m.id)), prj = new Set(brain.projects.map(p => p.key)), cps = new Set(brain.checkpoints.map(c => c.key));
ok('ids are unique', new Set(T.map(t => t.id)).size === T.length);
ok('every entry has a term, a meaning, a source and a status', T.every(t => t.term && t.def && t.sources.length && /^(live|draft)$/.test(t.status)));
ok('links point to real modules, projects, checkpoints and terms', T.every(t => (t.modules || []).every(m => mods.has(m)) && (t.projects || []).every(p => prj.has(p)) && (t.checkpoints || []).every(c => cps.has(c)) && (t.see || []).every(i => T.some(x => x.id === i))));
ok('questions have 2 or more choices, answer first', T.filter(t => t.kind === 'fix' || t.kind === 'fact').every(t => t.choices.length > 1 && t.choices[0] === t.def));
ok('every module has entries', [...mods].every(m => T.some(t => (t.modules || []).includes(m))));
const text = JSON.stringify(T);
ok('no retired or banned words', !/Massive Dynamic|design thinking game|Evo Ranks|Executive badge|\bcasino\b|\baddict/i.test(text));
ok('no html in the text', !/<\/?(b|i|br|span)>/.test(text));
let n = 0, broken = 0, m; const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
while ((m = re.exec(src))) { if (/type=["'](?!text\/javascript|module)/.test(m[1])) continue; n++; try { new vm.Script(m[2]); } catch (e) { broken++; console.log('  block', n, e.message); } }
ok('all ' + n + ' inline scripts parse', !broken);
let host = false; const win = { pflxPlayerAI: { isHostSession: () => host } };
const ctx = { window: win, document: { addEventListener() {}, getElementById: () => null }, fetch: async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(brain)) }), Promise };
vm.runInNewContext(fs.readFileSync(P('public/xbot-brain/brain.js'), 'utf8'), ctx);
(async () => {
  const B = win.pflxBrain; ok('no answer before it loads', B.answer('What is an empathy map?') === '');
  await B.ready();
  for (const [q, want] of [['What is an empathy map?', 'Empathy Map: A chart'], ['whats a Build Map', 'Build Map: ProtoDev'], ['explain SCAMPER', 'SCAMPER: Change'], ['what does rehook mean', 'Rehook: Right after'], ['How do I fill in my daily growth log?', 'Daily Growth Log: '], ['stakes', 'Stakes: Make us care'], ['what are x-coins', 'X-Coin: '], ['What is procedural geometry', ''], ['what is parallax', null]])
    { const a = B.answer(q); ok(q + ' -> ' + JSON.stringify(a.slice(0, 60)), want === null || (want ? a.startsWith(want) : a === '')); }
  for (const q of ['hi', 'What does my friend think?', 'can you help me with my homework', 'does it work']) ok('no made-up answer: ' + q + ' ' + JSON.stringify(B.answer(q).slice(0, 50)), B.answer(q) === '');
  ok('draft terms hidden from players', B.find('procedural geometry').every(t => t.status === 'live'));
  host = true; ok('hosts see drafts', B.answer('What is procedural geometry').startsWith('Procedural geometry')); host = false;
  ok('AI context leads with the exact term', /^\n— from "PFLX Brain"[^\n]*\nEmpathy Map:/.test(B.context('What is an Empathy Map?')));
  ok('AI context has no quiz questions', !T.filter(t => t.kind === 'fact').some(t => B.context(t.term).includes(t.term + ': ' + t.def)));
  ok('search finds by meaning', B.find('camera looks up')[0].term === 'Low angle');
  console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})();
