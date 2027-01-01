// Activity Guide map: ids agree across the map, compare() reports the right changes, and the page renders read-only.
// Usage: node test_guide_map.js   (set SHOTS=/dir to save screenshots)
const fs = require('fs'), { chromium } = require('playwright');
const { compare } = require('./public/activity-guide/guide-map.js');
const map = JSON.parse(fs.readFileSync(__dirname + '/public/activity-guide/map.json', 'utf8'));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', m); };
const T = n => 'task-17878500000' + String(n).padStart(2, '0'), BB = 'proj-1787740348737';
const names = ['Client Briefing', 'Client Profile', 'Empathy Map', 'Phase 1 Submission', 'Spark Lab', "Developer's Workshop", 'FeedForward Force', 'Exhibit Design', 'Self Evaluation', 'Access the Layout', 'Round 1', 'Generate 3 Ideas', 'Select and Refine', 'Ideation Plan Layout'];
const AE = ['1787021593361', '1787021848606', '1787022127347', '1787022460367', '1787022700272', '1787023357430'];
const round = i => 'cp-2027-' + (i < 4 ? 'gamma' : i === 4 || i > 8 ? 'delta' : i < 7 ? 'zeta' : 'omega');
const live = () => ({
  projects: [[BB, 'BrandBuilder'], ['proj-1786963491771', 'Alter Ego'], ['proj-1787761718364', 'SparkLab']].map(([id, name]) => ({ id, name })),
  tasks: names.map((title, i) => ({ id: T(i + 1), title, roundId: round(i), submissions: [] })).concat(AE.map((n, i) => ({ id: 'task-' + n, title: 'Alter Ego ' + (i + 1), roundId: 'cp-2027-alpha', submissions: [] }))),
  checkpoints: ['alpha', 'gamma', 'delta', 'zeta', 'omega'].map(k => ({ id: 'cp-2027-' + k, name: 'Checkpoint ' + k[0].toUpperCase() + k.slice(1) })) });
const cps = map.projects.flatMap(p => p.checkpoints), uniq = a => new Set(a).size === a.length;
ok(cps.map(c => c.id).sort((a, b) => a.slice(2) - b.slice(2)).join() === Array.from({ length: 14 }, (_, i) => 'CP' + (i + 1)).join(), 'Guide 1 to 14, once each');
ok(uniq(cps.map(c => c.turnInTaskId)), 'every checkpoint has its own turn-in task');
ok(!cps.some(c => c.supportingTaskIds.some(t => cps.some(d => d.turnInTaskId === t))), 'no supporting task is also a turn-in');
ok(cps.every(c => c.steps.every((s, i) => s.id === `${c.id}.${i + 1}`)), 'step ids follow file order');
ok(map.projects.every(p => map.windows.some(w => w.id === p.windowId)), 'every project sits in a two-week checkpoint');
ok(uniq(map.projects.map(p => p.id)) && map.projects.length === 8, 'eight projects, unique ids');
const k = (r, kind) => r.changes.filter(c => c.kind === kind).length;
const now = live(), frozen = JSON.stringify(now), r = compare(map, now);
ok(k(r, 'project') === 5 && k(r, 'task') === 10 && k(r, 'label') === 4 && k(r, 'window') === 4 && k(r, 'move') === 7 && r.ready === 0, 'today: ' + ['project', 'task', 'label', 'window', 'move'].map(x => k(r, x) + ' ' + x).join(', '));
ok(JSON.stringify(now) === frozen, 'compare() leaves the records untouched');
const done = live();
map.projects.forEach(p => { if (!done.projects.some(x => x.id === p.id)) done.projects.push({ id: p.id }); });
cps.forEach(c => { let t = done.tasks.find(x => x.id === c.turnInTaskId); if (!t) done.tasks.push(t = { id: c.turnInTaskId }); t.guideCheckpointId = c.id; });
map.projects.forEach(p => p.checkpoints.forEach(c => [c.turnInTaskId, ...c.supportingTaskIds].forEach(id => { done.tasks.find(t => t.id === id).roundId = c.windowId || p.windowId; })));
done.checkpoints.forEach(c => { c.name = map.windows.find(w => w.id === c.id).name; });
ok(compare(map, done).changes.length === 0 && compare(map, done).ready === 14, 'after the changes: nothing left to do');
const js = fs.readFileSync(__dirname + '/public/activity-guide/guide-map.js', 'utf8');
ok(!/mcSaveData|localStorage|supabase|method:/i.test(js), 'the page script has no way to save');
(async () => {
  const src = fs.readFileSync(__dirname + '/preview.html', 'utf8');
  const css = src.slice(src.indexOf('        .mc-nav-btn {'), src.indexOf('        .mc-game-sub { display: none; }'));
  const at = src.indexOf('<div class="mc-panel" id="mc-panel-guidemap">'), panel = src.slice(at, src.indexOf('<div class="mc-panel" id="mc-panel-progress">', at));
  const evil = live(); evil.tasks[3].title = '<img src=x onerror=window.__xss=1>';
  const page = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>:root{--cyan:#00f0ff}body{margin:0;padding:16px;background:#0a0e1c;color:#e0e6ff;font-family:sans-serif}${css}</style>${panel}
<script>let mcProjects=${JSON.stringify(evil.projects)},mcTasks=${JSON.stringify(evil.tasks)},mcCheckpoints=${JSON.stringify(evil.checkpoints)};</script><script src="/public/activity-guide/guide-map.js"></script>`.replace('<img src=x onerror', '\\u003cimg src=x onerror');
  const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const w of [1280, 375]) {
    let broken = true; const errs = [], other = [];
    const p = await br.newPage({ viewport: { width: w, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
    await p.route('**/*', q => {
      const u = new URL(q.request().url()).pathname;
      if (u === '/') return q.fulfill({ contentType: 'text/html', body: page });
      if (u.endsWith('map.json') && broken) return q.fulfill({ status: 500, body: '' });
      if (u.startsWith('/public/activity-guide/')) return q.fulfill({ body: fs.readFileSync(__dirname + u), contentType: u.endsWith('.js') ? 'text/javascript' : 'application/json' });
      other.push(q.request().method() + u); return q.fulfill({ status: 404, body: '' });
    });
    await p.goto('https://pflx.test/'); await p.evaluate(() => { document.getElementById('mc-panel-guidemap').classList.add('active'); mcRenderGuideMap(); });
    await p.getByText('did not load').waitFor(); broken = false; await p.getByRole('button', { name: 'Refresh' }).click(); await p.locator('.mc-table').waitFor();
    ok(await p.locator('.mc-table tbody tr').count() === 2, w + ': error, then Refresh shows BrandBuilder');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': no sideways page scroll');
    ok(!await p.evaluate(() => window.__xss) && !errs.length && !other.filter(x => !/favicon/.test(x)).length, w + ': titles escaped, no errors, no other requests ' + errs + other);
    await p.evaluate(t => { mcTasks.forEach((x, i) => { x.title = t[i] || x.title; }); mcRenderGuideMap(); }, names);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/guide-map-${w}.png`, fullPage: true });
    await p.getByRole('button', { name: 'Hide work' }).click();
    ok(await p.locator('.mc-table').count() === 0 && await p.evaluate(() => document.activeElement.textContent) === 'Show work', w + ': hides, keeps focus'); await p.close();
  }
  await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
