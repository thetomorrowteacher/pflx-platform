// Builds public/xbot-brain/brain.json: every PFLX term in one file. X-Bot and the flash decks read it. Never edit brain.json by hand.
//   node scripts/xbot-brain/build.mjs --portal ../pflx-pathway-portal [--draft ref,ref] [--map file] [--check]
// --draft  portal branches that are not live yet. Terms found only there get status "draft", and only hosts see them in X-Bot.
// --map    the season template. Default public/activity-guide/map.json. Checkpoints come from it, so run this again if it changes.
import fs from 'fs'; import path from 'path'; import vm from 'vm';
import { execFileSync } from 'child_process'; import { createRequire } from 'module';
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const PORTAL = path.resolve(arg('portal', path.join(ROOT, '../pflx-pathway-portal')));
const DRAFT = arg('draft', '').split(',').filter(Boolean);
const MAP = JSON.parse(fs.readFileSync(arg('map', path.join(ROOT, 'public/activity-guide/map.json')), 'utf8'));
const OUT = path.join(ROOT, 'public/xbot-brain/brain.json');
const git = (...a) => execFileSync('git', ['-C', PORTAL, ...a], { maxBuffer: 1e8, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const plain = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const norm = s => plain(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const slug = s => norm(s).replace(/'/g, '').split(' ').slice(0, 9).join('-') || 'term';
const uniq = a => [...new Set(a)];
const fail = m => { console.error('brain: ' + m); process.exit(1); };

/* ---------- season: week -> letter and two-week checkpoint ---------- */
const project = {}, checkpoint = {}, projectsOf = {};
for (const s of MAP.seasons) for (const p of s.projects) {
  const cps = uniq(p.weeks.map(w => `${s.key}-c${Math.ceil(w / 2)}`));
  project[p.key] = { key: p.key, name: p.name, season: s.key, weeks: p.weeks, letters: p.weeks.map(w => s.letters[w - 1]), checkpoints: cps, modules: p.moduleIds };
  for (const c of cps) { const n = +c.split('-c')[1]; (checkpoint[c] ||= { key: c, season: s.key, number: n, letters: s.letters.slice(n * 2 - 2, n * 2), projects: [] }).projects.push(p.key); }
  for (const m of p.moduleIds) (projectsOf[m] ||= []).push(p.key);
}

// Modules the official guide uses in a project that the season template does not list yet.
for (const [m, p] of [['cs-prompt', 'digital-citizen'], ['pe-portfolio', 'final-reload']]) if (project[p]) { (projectsOf[m] ||= []).includes(p) || projectsOf[m].push(p); project[p].modules = uniq([...project[p].modules, m]); }

/* ---------- portal courses, live first, then drafts ---------- */
const DIR = 'scripts/modules/courses/', modules = {}, seen = new Map();
const load = ref => git('ls-tree', '--name-only', ref, DIR).trim().split('\n').filter(f => f.endsWith('.js')).flatMap(f => {
  const m = { exports: {} }; vm.runInNewContext(git('show', `${ref}:${f}`), { module: m, exports: m.exports }, { filename: f, timeout: 5000 });
  return m.exports.m.map(c => ({ c, pw: m.exports.pw }));
});
// BrandBuilder, SparkLab, Workshop and FeedForward repeat one set of "Build Map" words. It belongs to the first Workshop.
const FAMILY = ['pe-brandbuilder', 'pe-sparklab', 'pe-developers-workshop', 'pe-feedforward'];
const rows = [];
function add(r) {
  const k = norm(r.term) + '|' + norm(r.def), old = seen.get(k);
  if (old) {
    old.modules = uniq([...old.modules, ...r.modules]); old.pathways = uniq([...old.pathways, ...r.pathways]); old.projects = uniq([...old.projects, ...r.projects]);
    for (const s of r.sources) if (!old.sources.some(x => x.ref === s.ref)) old.sources.push(s);
    return;
  }
  seen.set(k, r); rows.push(r);
}
const row = (scope, term, def, kind, x = {}) => ({ id: `${scope}.${slug(term)}`, term: plain(term), def: plain(def), kind, aliases: [], steps: [], examples: [], ask: '', choices: [], pathways: [], modules: [], projects: [], sources: [], org: '', status: 'live', ...x });

for (const g of require('./terms.js')) for (const [term, def, x = {}] of g.terms) {
  const mods = x.modules || g.modules || [], projects = x.projects || g.projects || [], src = x.src || g.src;
  for (const p of projects) if (!project[p]) fail(`${term}: no project "${p}" in the season template`);
  add(row(g.scope, term, def, x.kind || 'term', { aliases: x.aka || [], steps: x.steps || [], examples: x.eg || [], pathways: g.pathways || (mods.some(m => m.startsWith('pe-')) ? ['Professional Entrepreneur'] : []), modules: mods, projects, sources: [src], org: x.org || '', status: x.status || g.status || 'live', week: x.week || '' }));
}
const courses = (ref, status) => { for (const { c, pw } of load(ref)) {
  const live = modules[c.id]?.status === 'live';
  modules[c.id] ||= { id: c.id, name: plain(c.t), pathway: pw, about: plain(c.lead), status };
  const fam = FAMILY.includes(c.id), base = { modules: fam ? FAMILY.slice() : [c.id], pathways: [pw], status,
    projects: fam ? ['developers-workshop-1', 'brandbuilder-1', 'sparklab', 'feedforward'] : projectsOf[c.id] || [],
    sources: [{ type: 'module', ref: c.id, label: fam ? 'BrandBuilder' : plain(c.t) }] };
  const scope = fam ? 'pe-brandbuilder' : c.id, put = (...a) => add(row(scope, ...a));
  for (const [, term, def, ask, eg] of c.parts?.i || []) put(term, def, /\?$/.test(term) ? 'question' : 'term', { ...base, ask: plain(ask || ''), examples: (eg || []).map(plain) });
  if (c.order) { const steps = c.order[1].map(s => plain(s[1])); put(c.order[0], steps.map(x => /[.?!]$/.test(x) ? x : x + '.').join(' '), 'process', { ...base, steps }); }
  for (const [q, ch] of c.spot || []) put(q, ch[0], 'fix', { ...base, choices: ch.map(plain) });
  for (const [q, ch] of c.quiz || []) put(q, ch[0], 'fact', { ...base, choices: ch.map(plain) });
} };
courses('HEAD', 'live');
modules['storybuilding-nexus'] = { id: 'storybuilding-nexus', name: 'Storybuilding & Storyboarding', pathway: 'Content Creator', about: 'Build a story. Then plan it with pictures.', status: 'live' };
for (const r of DRAFT) courses(r, 'draft');

/* ---------- finish: ids, checkpoints, links between meanings ---------- */
const ids = new Set(), byName = {};
for (const r of rows) {
  let id = r.id, n = 2; while (ids.has(id)) id = `${r.id}-${n++}`; r.id = id; ids.add(id);
  r.checkpoints = uniq(r.projects.flatMap(p => project[p].checkpoints)); r.home = r.projects[0] ? project[r.projects[0]].checkpoints[0] : '';
  if (r.kind !== 'fix' && r.kind !== 'fact') (byName[norm(r.term)] ||= []).push(id);
  if (r.week) { const [s, w] = r.week.split('.'), c = `${s}-c${Math.ceil(w / 2)}`; if (!checkpoint[c]) fail('no week ' + r.week); r.checkpoints = [c]; r.home = c; r.letter = MAP.seasons.find(x => x.key === s).letters[w - 1]; }
  if (!r.def || !r.term) fail('empty term ' + id);
}
for (const r of rows) r.see = (byName[norm(r.term)] || []).filter(i => i !== r.id);
for (const r of rows) r.modules = r.modules.filter(m => modules[m]);
const clean = rows.map(r => Object.fromEntries(Object.entries(r).filter(([, v]) => !(v === '' || (Array.isArray(v) && !v.length)))));
const brain = { format: 'pflx.brain.v1', season: { title: MAP.title, status: MAP.status, source: MAP.format }, checkpoints: Object.values(checkpoint).sort((a, b) => a.key < b.key ? -1 : 1), projects: Object.values(project), modules: Object.values(modules), terms: clean };
// One term on each line keeps diffs short.
const text = JSON.stringify({ ...brain, terms: 0 }, null, 1).replace(/"terms": 0\n}$/, () => '"terms": [\n' + clean.map(t => JSON.stringify(t)).join(',\n') + '\n]}\n');
JSON.parse(text);
if (process.argv.includes('--check')) { if (fs.readFileSync(OUT, 'utf8') !== text) fail('brain.json is out of date. Run the build again.'); console.log('brain.json is up to date'); }
else fs.writeFileSync(OUT, text);
const md = arg('md', '');   // --md file: the same live terms as a reading copy, for a notebook app or for print
if (md) {
  const name = id => modules[id]?.name || id, L = ['# PFLX words and ideas', '', 'Made from the X-Bot Brain. Do not edit this copy.'];
  const put = (h, list) => { if (!list.length) return; L.push('', '## ' + h, ''); for (const r of list) L.push(`- **${r.term}** ${/[?….!]$/.test(r.term) ? '' : ': '}${r.def}${r.steps ? ' Steps: ' + r.steps.join('; ') + '.' : ''}${r.examples ? ' Examples: ' + r.examples.join('; ') + '.' : ''}`.replace('**  :', '**:').replace('** : ', '**: ')); };
  const live = clean.filter(r => r.status === 'live' && !r.org);
  put('PFLX', live.filter(r => !r.modules && !r.projects));
  for (const p of Object.values(project)) put(`Project: ${p.name}`, live.filter(r => r.projects?.[0] === p.key));
  for (const m of Object.values(modules)) put(`${m.pathway}: ${m.name}`, live.filter(r => !r.projects && r.modules?.[0] === m.id));
  fs.mkdirSync(path.dirname(md), { recursive: true }); fs.writeFileSync(md, L.join('\n') + '\n');
}
const by = k => Object.entries(clean.reduce((o, r) => (o[r[k]] = (o[r[k]] || 0) + 1, o), {})).map(e => e.join(' ')).join(', ');
console.log(`${clean.length} entries, ${Math.round(text.length / 1024)} KB | ${by('kind')} | ${by('status')}`);
const long = clean.filter(r => r.kind === 'term' && r.def.split(' ').length > 22); if (long.length) console.log('Over 22 words: ' + long.map(r => r.id).join(', '));
for (const c of brain.checkpoints) console.log(c.key, c.letters.join('+'), clean.filter(r => (r.checkpoints || []).includes(c.key)).length, 'entries,', clean.filter(r => r.home === c.key).length, 'home');
