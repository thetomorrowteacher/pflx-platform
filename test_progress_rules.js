// Pausing, catching up and the X-Coin minimum: the pure rules, then the real functions in preview.html with the rules as a draft and as ready.
// Usage: node test_progress_rules.js   (set SHOTS=/dir to save screenshots)
const fs = require('fs'), vm = require('vm'), { chromium } = require('playwright');
const dir = __dirname + '/public/activity-guide/', read = f => fs.readFileSync(dir + f, 'utf8');
const { order, position, locked, countXc, message, sameWork } = require(dir + 'progress-rules.js'), { build } = require(dir + 'guide-map.js');
const map = JSON.parse(read('map.json')), rules = JSON.parse(read('progress-rules.json')), src = fs.readFileSync(__dirname + '/preview.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', m); };
const cohort = { id: 'cg-a', name: 'A' }, other = { id: 'cg-b', name: 'B' }, T0 = 1798800000000;
const r1 = build(map, 's1', '2027-08-30', {}, cohort, 'H', T0), r2 = build(map, 's2', '2027-11-08', {}, cohort, 'H', T0), r3 = build(map, 's1', '2028-02-07', {}, other, 'H', T0);
const cps = [...r1.checkpoints, ...r2.checkpoints, ...r3.checkpoints], ids = order(map).map(x => x.id), L = {}; order(map).forEach(x => L[x.letter] = L[x.letter] || x.id);
// done: letters finished in the first run
const at = (today, done, runs, rule) => { const tasks = runs.flatMap(r => r.tasks), yes = done.map(l => L[l]); return position(map, rule || rules, tasks, cps, t => r1.tasks.includes(t) && yes.includes(t.templateItem) ? 'submitted' : 'open', today); };
{ const sid = map.seasons[0].projects.flatMap(x => x.turnIns).find(t => t.copySupportFrom.length).copySupportFrom[0], h = build(map, 's1', '2027-08-30', { tasks: [{ id: sid, title: 'Help' }] }, cohort, 'H', T0).tasks.filter(t => t.helpItem);
  ok(h.length === 1 && /\.help1$/.test(h[0].helpItem) && h[0].templateItem === null && r1.tasks.every(t => t.helpItem === null), 'a supporting task carries its own key, a turn-in does not'); }
ok(map.seasons.length === 4 && r1.checkpoints.length === 5 && r1.checkpoints.every(c => Date.parse(c.endDate) - Date.parse(c.startDate) === 13 * 864e5), 'four seasons, five two-week checkpoints each');
{ const a = build(map, 's3', '2027-08-30', {}, cohort, 'H', T0), b = build(map, 's4', '2027-11-08', {}, cohort, 'H', T0), c = build(map, 's3', '2028-08-28', {}, other, 'H', T0), all = [...a.checkpoints, ...b.checkpoints, ...c.checkpoints], dw = r => r.projects.find(x => x.templateItem === 'developers-workshop-2');
  ok(!sameWork(dw(a), dw(b), all) && sameWork(dw(a), dw(c), all) && !sameWork(a.checkpoints[0], a.checkpoints[1], all), 'a project across two seasons pays once in each; a rerun of the same season does not pay again'); }
ok(ids.length === 21 && order(map).slice(0, 3).map(x => x.letter).join() === 'Alpha,Beta,Gamma', 'campaign order');
ok(at('2027-09-26', ['Alpha'], [r1]).state === 'on-track', 'on the deadline day Beta is still simply due');
const carry = at('2027-09-27', ['Alpha'], [r1]); ok(carry.state === 'carrying' && carry.at.letter === 'Beta' && carry.lockFrom === -1 && at('2027-10-10', ['Alpha'], [r1]).state === 'carrying', 'unfinished Beta stays active through the next checkpoint, with nothing locked');
const p = at('2027-10-11', ['Alpha'], [r1]), task = (r, l) => r.tasks.find(t => t.templateItem === L[l]);
ok(p.state === 'paused' && p.at.letter === 'Beta' && !p.resumesOn && ['Beta', 'Gamma', 'Delta'].every(l => locked(map, p, task(r1, l), r1.tasks)) && !locked(map, p, task(r1, 'Alpha'), r1.tasks), 'then it pauses at Beta: Beta and every later letter wait, Alpha does not');
ok(!locked(map, p, { id: 'x', title: 'side quest' }, r1.tasks) && /paused at Season 1, Beta/.test(message(p, rules)) && /Battle Arena, Creator Showdown and open Core Pathways nodes/.test(message(p, rules)), 'side quests stay open and the message offers them');
ok(at('2027-11-10', ['Alpha'], [r1, r2]).state === 'paused' && locked(map, p, task(r2, 'Zeta'), [...r1.tasks, ...r2.tasks]), 'Season 2 does not reopen Beta, and Zeta waits too');
const nx = at('2027-11-10', ['Alpha'], [r1, r2], { ...rules, resume: 'next-season' });
ok(nx.state === 'catch-up' && !locked(map, nx, task(r1, 'Beta'), r1.tasks) && locked(map, nx, task(r1, 'Gamma'), r1.tasks) && locked(map, nx, task(r2, 'Zeta'), r2.tasks) && at('2027-10-20', ['Alpha'], [r1, r2], { ...rules, resume: 'next-season' }).state === 'paused', 'changing "resume" to next-season opens Beta in Season 2, before anything later');
ok(at('2028-02-01', ['Alpha'], [r1, r3]).resumesOn === '2028-02-21' && at('2028-02-20', ['Alpha'], [r1, r3]).at.letter === 'Beta' && at('2028-02-21', ['Alpha'], [r1, r3]).at.letter === 'Gamma', 'when Season 1 runs again the pause ends the day Beta opens, and only Gamma onward waits');
{ const f = map.calendar.firstRun, a = build(map, f.opens[0], f.start, {}, cohort, 'H', T0), b = build(map, 's1', '2027-04-25', {}, cohort, 'H', T0), when = d => position(map, rules, [...a.tasks, ...b.tasks], [...a.checkpoints, ...b.checkpoints], t => a.tasks.includes(t) && t.templateItem === L.Alpha ? 'submitted' : 'open', d);
  ok(f.opens.join() === 's1' && f.start === '2027-01-24' && when('2027-03-06').state === 'carrying' && when('2027-03-07').state === 'waiting' && when('2027-03-07').resumesOn === '2027-05-09' && when('2027-05-09').at.letter === 'Gamma', 'first run: unfinished Beta pauses on 7 March 2027 and continues on 9 May, as the card says'); }
const g = at('2028-02-22', ['Alpha', 'Beta'], [r1, r3]); ok(g.state === 'waiting' && g.at.letter === 'Gamma' && /continues with Season 1, Gamma on 6 Mar 2028/.test(message(g, rules)), 'a player ahead of the new run waits for their own letter, with its date');
ok(at('2027-11-21', ['Alpha', 'Beta', 'Gamma', 'Delta'], [r1]).state === 'carrying' && at('2027-11-22', ['Alpha', 'Beta', 'Gamma', 'Delta'], [r1]).state === 'paused', 'the last checkpoint gets the same two extra weeks');
{ // X-Coin minimum
  const cp = { startDate: '2027-08-30', endDate: '2027-09-12' }, P = (id, total, waiting) => ({ id, total, waiting });
  ok(!countXc(cp, [P('a', 0)], rules, '2027-08-29').changed && countXc(cp, [P('a', 1000), P('b', 1000), P('w', 0)], rules, '2027-08-30').fine.length === 0, 'the count begins on the first day and fines nobody');
  countXc(cp, [P('a', 1100), P('b', 1100), P('w', 0), P('new', 0)], rules, '2027-09-08');
  const end = [P('a', 1199), P('b', 1200), P('w', 0, true), P('new', 0)];
  ok(countXc(cp, end, rules, '2027-09-12').fine.length === 0 && countXc(cp, end, rules, '2027-09-13').fine.join() === 'a', 'after the deadline: 199 earned is fined, 200 is not; not someone who joined late or is waiting for review');
  ok(countXc(cp, end, rules, '2027-09-14').fine.length === 0 && countXc(JSON.parse(JSON.stringify(cp)), end, rules, '2027-09-20').fine.length === 0, 'never fined twice for one checkpoint, also after a reload');
  ok(countXc(cp, [P('w', 200)], rules, '2027-09-15').fine.length === 0 && cp.xcCount.result.w.fined === 0, 'the waiting player is judged after the review, with its X-Coin counted');
  const late = { ...cp, xcCount: undefined }; countXc(late, [P('a', 0)], rules, '2027-09-05'); ok(!countXc(late, [P('a', 0)], rules, '2027-09-13').fine.length, 'a count that began late fines nobody');
}
ok(rules.status === 'draft' && rules.rules.length === 6 && rules.xc.minimum === 200 && rules.suggestions[0].value.includes('200') && rules.suggestions[1].value.includes('100') && !/20\d\d-\d\d/.test(read('progress-rules.json')), 'the file is a draft, its shown numbers match its settings, and it holds no dates');

// The real functions, cut out of preview.html.
const fn = (n, pad = 8) => { const s = ' '.repeat(pad), i = src.indexOf(`\n${s}function ${n}(`); if (i < 0) throw Error(n); return src.slice(i, src.indexOf(`\n${s}}\n`, i) + pad + 3); };
const addDays = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const world = async (status, offset, setup) => {
  const run = build(map, 's1', addDays(offset), {}, cohort, 'H', T0), old = build(map, 's1', addDays(offset - 140), {}, cohort, 'H', T0), log = [];
  const ctx = { console, Date, Number, JSON, Math, log, setTimeout: () => 0, setInterval: () => 0, mcTasks: run.tasks, mcCheckpoints: run.checkpoints, mcProjects: run.projects, mcPlayers: [{ id: 'p1', totalXcoin: 0 }], mcModifiers: [{ id: 'm5', name: 'Task Default', type: 'tax', autoApply: true, effectType: 'xc_deduct', effectValue: 5000, triggerEvent: 'incomplete_submission' }, { id: 'm1', name: 'Incomplete Submission', type: 'tax', autoApply: true, effectType: 'xc_deduct', effectValue: 500, triggerEvent: 'incomplete_submission' }, { id: 'm2', name: 'Deadline Neglect', type: 'tax', autoApply: true, effectType: 'xc_deduct', effectValue: 1000, triggerEvent: 'task_missed_deadline' }],
    _mcCloudPulledOnce: true, mcIsHost: () => true, mcSaveData: t => log.push('save ' + t), activeSession: { role: 'host' }, localStorage: { getItem: () => null, setItem() {} }, pflxPlayerCanSeeItem: () => true, pflxPlayerCohorts: () => [], pflxPlayerCohortList: () => [], ppItemInCheckpoint: (t, id) => t.roundId === id || t.checkpointId === id, mcChildProjectsForCheckpoint: () => [],
    fetch: async u => ({ ok: true, json: async () => u.includes('progress') ? { ...rules, status } : map }) };
  ctx.window = ctx; ctx.PflxDataBus = { award: (pid, a) => log.push(`${pid} ${a.xc}`) }; ctx.old = old; vm.createContext(ctx);
  const mod = src.slice(src.indexOf('        window.pflxModifiers = (function () {'), src.indexOf('        })();\n', src.indexOf('        window.pflxModifiers = (function () {')) + 14);
  vm.runInContext(['_mcTaskIsApproved', '_mcTaskIsSubmitted', 'pflxTaskStateForPlayer', 'pflxItemHierarchyClosed', 'pflxCheckpointTimeline', 'pflxPlayerClearedCheckpoint', 'mcChildTasksForProject', 'mcChildTasksForCheckpoint', 'pflxPlayerCheckpointProgress', 'pflxTaskCheckpointLock', 'pflxCheckpointLockMsg', '_mcRollupAwards', 'pflxScanDeadlines'].map(n => fn(n)).join('') + mod + read('progress-rules.js'), ctx);
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  setup && setup(ctx, run); return { ctx, run, log };
};
(async () => {
  for (const status of ['draft', 'ready']) {
    const on = status === 'ready', me = { id: 'p1', role: 'player' }, n = s => status + ': ' + s;
    // Day 29: Alpha and its extra checkpoint are over, and Beta's has begun.
    let w = await world(status, -28, (c, r) => { r.checkpoints[0].status = r.checkpoints[1].status = 'completed'; r.checkpoints[2].status = 'active'; }), T = l => w.run.tasks.find(t => t.templateItem === L[l]);
    const lock = w.ctx.pflxTaskCheckpointLock(T('Alpha'), me);
    ok(on ? lock.reason === 'paused' && /paused at Season 1, Alpha/.test(w.ctx.pflxCheckpointLockMsg(lock)) && w.ctx.pflxTaskCheckpointLock(T('Gamma'), me).reason === 'paused' : !lock && !w.ctx.pflxTaskCheckpointLock(T('Gamma'), me), n(on ? 'a player too far behind is paused' : 'nobody is locked'));
    ok(!w.ctx.pflxTaskCheckpointLock(T('Alpha'), { id: 'h', role: 'player' }) === !on && w.ctx.pflxItemHierarchyClosed(T('Beta')) === !on && w.ctx.pflxItemHierarchyClosed(T('Alpha')), n(on ? 'Beta is carried, Alpha is closed' : 'closed checkpoints close their work as today'));
    T('Alpha').submissions = [{ playerId: 'p1', status: 'submitted' }];
    ok(!w.ctx.pflxTaskCheckpointLock(T('Gamma'), me), n('turned-in work never pauses a player'));
    // Fines. Assigned by id, two weeks late.
    w.run.tasks.forEach(t => t.assignedTo = []); ['Alpha', 'Beta'].forEach(l => T(l).assignedTo = ['p1']); w.run.tasks.push({ id: 'plain', status: 'open', dueDate: addDays(-1), assignedTo: ['p1'] }); w.log.length = 0;
    w.ctx.pflxScanDeadlines(); w.ctx.pflxScanDeadlines();
    ok(w.log.filter(x => x === 'p1 -1000').length === (on ? 1 : 3), n(on ? 'missed-deadline fine skips turned-in and carried work, and is charged once for the one real miss' : 'missed-deadline fines as today'));
    w.log.length = 0; w.ctx.pflxModifiers.fireEvent('incomplete_submission', { playerId: 'p1', targetType: 'task', targetId: 'x' });
    ok(w.log.join() === (on ? 'p1 -500' : 'p1 -5000,p1 -500'), n(on ? 'one rejection brings one fine, the smallest' : 'rejection fines as today'));
    // A later run credits earlier work and does not pay for it again.
    w = await world(status, -5, (c, r) => { r.checkpoints[0].status = 'active'; c.old.tasks.forEach(t => t.submissions = [{ playerId: 'p1', status: 'approved' }]); c.old.checkpoints.concat(c.old.projects).forEach(x => x.completionAwards = { p1: 1 }); r.checkpoints[0].xcReward = 100; c.mcTasks = r.tasks.concat(c.old.tasks); c.mcCheckpoints = r.checkpoints.concat(c.old.checkpoints); c.mcProjects = r.projects.concat(c.old.projects); });
    ok(w.ctx.pflxTaskStateForPlayer(T('Alpha'), 'p1') === (on ? 'approved' : 'open') && w.ctx.pflxTaskStateForPlayer(T('Alpha'), 'p2') === 'open', n('earlier work ' + (on ? 'shows as completed, for that player only' : 'is not credited')));
    w.log.length = 0; w.ctx._mcRollupAwards('p1'); ok(!w.log.some(x => /^p1/.test(x)), n('no second payment for a checkpoint already paid'));
    // The X-Coin sweep.
    w = await world(status, 0); w.log.length = 0; w.ctx.pflxProgress.sweep();
    ok(!!w.run.checkpoints[0].xcCount === on && !w.run.checkpoints[1].xcCount, n(on ? 'the count begins with the open checkpoint' : 'no count begins'));
    if (on) { const cp = w.run.checkpoints[0]; cp.startDate = addDays(-14); cp.endDate = addDays(-1); cp.xcCount.from = cp.startDate; w.log.length = 0; w.ctx.pflxProgress.sweep(); w.ctx.pflxProgress.sweep(); ok(w.log.join() === 'save checkpoints,p1 -100', 'ready: short of the minimum: mark saved first, then one 100 XC fine, once'); }
    const keep = w.ctx.pflxKeepTemplate({ templateItem: 's1-c1', completionAwards: { p1: 1 }, title: 'old' }, { title: 'new' }), plain = w.ctx.pflxKeepTemplate({ completionAwards: { p1: 1 } }, { title: 'new' });
    ok(keep.templateItem === 's1-c1' && keep.completionAwards.p1 === 1 && keep.title === 'new' && Object.keys(plain).join() === 'title', n('editing a template record keeps its template link; other records save as today'));
  }
  ok((src.match(/window\.pflxKeepTemplate \? window\.pflxKeepTemplate\(/g) || []).length === 6, 'all six edit forms keep the link');
  const css = src.slice(src.indexOf('        .mc-nav-btn {'), src.indexOf('        .mc-game-sub { display: none; }')), i = src.indexOf('<div class="mc-panel" id="mc-panel-guidemap">'), panel = src.slice(i, src.indexOf('<div class="mc-panel" id="mc-panel-progress">', i));
  const page = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>:root{--cyan:#00f0ff;color-scheme:dark}body{margin:0;padding:16px;background:#0a0e1c;color:#e0e6ff;font-family:sans-serif}${css}</style>${panel}<script>let mcSeasons=[],mcTasks=[],mcCheckpoints=[],mcProjects=[],mcCohortGroups=[],_mcCloudPulledOnce=true,activeSession={brand:'H'};function mcIsHost(){return true}function mcSaveData(){}function mcGetPathwayCatalog(){return []}</script><script src="/public/activity-guide/guide-map.js"></script><script src="/public/activity-guide/progress-rules.js"></script>`;
  const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  for (const w of [1280, 375]) {
    const pg = await br.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 }), errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/*', q => { const u = new URL(q.request().url()).pathname; return u === '/' ? q.fulfill({ contentType: 'text/html', body: page }) : u.startsWith('/public/activity-guide/') ? q.fulfill({ body: fs.readFileSync(__dirname + u), contentType: u.endsWith('.js') ? 'text/javascript' : 'application/json' }) : q.fulfill({ status: 404, body: '' }); });
    await pg.goto('https://pflx.test/'); await pg.evaluate(() => { document.getElementById('mc-panel-guidemap').classList.add('active'); mcRenderGuideMap(); });
    const card = pg.locator('#mc-progress-rules'); await card.waitFor(); await pg.locator('[data-guide-checkpoint]').first().waitFor();
    ok(await card.locator('li').count() === 6 && await card.getByText('Suggestion', { exact: true }).count() === 3 && /No player is paused or fined/.test(await card.innerText()) && !errs.length && await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': the card shows six rules and three marked suggestions, no errors, no sideways scroll ' + errs);
    if (process.env.SHOTS) await card.screenshot({ path: `${process.env.SHOTS}/rules-${w}.png` });
    await pg.close();
  }
  await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
