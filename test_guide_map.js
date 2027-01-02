// Season template: the plan matches Ennis's week list, plan() lays it on any start date, and the page renders read-only.
// Usage: node test_guide_map.js   (set SHOTS=/dir to save screenshots)
const fs = require('fs'), { chromium } = require('playwright');
const { plan, build, blocker, sharedStarts, calendar } = require('./public/activity-guide/guide-map.js');
const map = JSON.parse(fs.readFileSync(__dirname + '/public/activity-guide/map.json', 'utf8'));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', m); };
const uniq = a => new Set(a).size === a.length, keys = map.seasons.map(s => s.key);
const laid = s => s.letters.map(l => l + ':' + s.projects.filter(p => p.letters.includes(l)).map(p => p.key).join('+')).join(' ');
ok(map.seasons.map(laid).join(' | ') === 'Alpha:alter-ego Beta:alter-ego Gamma:digital-citizen Delta:digital-citizen Epsilon:digital-citizen | Zeta:brandbuilder-1 Theta:sparklab Iota:sparklab Kappa:pitch-stage Lambda:pitch-stage | Nu:developers-workshop-1 Omicron:developers-workshop-1 Pi:developers-workshop-1 Rho:feedforward Sigma:developers-workshop-2 | Tau:developers-workshop-2 Chi:developers-workshop-2 Xi:creators-showdown Psi:creators-showdown Omega:creators-showdown+final-reload', 'four seasons of five letters, in Ennis\'s order');
const projects = map.seasons.flatMap(s => s.projects), guide = projects.flatMap(p => p.turnIns);
ok(projects.flatMap(p => p.turnIns.flatMap(t => t.asbgvGuide).concat(p.retestsFromAsbgv || [])).sort((a, b) => a - b).join() === Array.from({ length: 14 }, (_, i) => i + 1).join(), 'work from ASBGV items 1 to 14 appears once each');
ok(map.seasons.every(s => uniq(s.projects.map(p => p.key))) && uniq(projects.map(p => p.key + (p.part || ''))) && projects.every(p => p.turnIns.every(g => p.letters.includes(g.letter))) && uniq(guide.map(g => g.id)) && guide.length === 21, 'project and turn-in ids unique, every turn-in inside its project');
ok(projects.filter(p => p.part).map(p => p.key + p.part + p.letters).join() === 'developers-workshop-21Sigma,developers-workshop-22Tau,Chi' && projects.every(p => !('weeks' in p)) && !/one week|In Season 2 you build|finish Season 1/i.test(JSON.stringify(map)), 'Developer\'s Workshop 2 is two parts, and nothing still assumes one week a letter or two seasons');
ok(map.seasons.every(s => s.letters.every(l => s.projects.flatMap(p => p.turnIns).filter(t => t.letter === l).length === (l === 'Omega' ? 2 : 1))), 'one turn-in a checkpoint, two in Omega');
ok(!guide.some(c => c.copySupportFrom.some(t => guide.some(d => d.copyTurnInFrom === t))), 'no supporting task is also a turn-in');
ok(guide.every(c => c.steps.every((s, i) => s.id === `${c.id}.s${i + 1}`)), 'step ids follow file order');
ok(!/\bCP\d|Checkpoint \d/.test(JSON.stringify(map)) && /unchanged/.test(map.otherTracks[0].status), 'ASBGV numbers are never used as template ids or names');
ok(!/20\d\d-\d\d/.test(JSON.stringify({ ...map, calendar: 0 })), 'the calendar holds the only date in the template');
const yr = (m, n) => calendar(m, n).map(x => x.season + ' ' + x.start + ' ' + x.end), brk = n => ({ ...map, calendar: { ...map.calendar, breakWeeks: n } }), dow = d => new Date(d + 'T00:00:00Z').getUTCDay();
ok(yr(map, 7).join() === 's3 2027-01-25 2027-04-03,s4 2027-04-25 2027-07-03,s1 2027-08-01 2027-10-09,s2 2027-10-31 2028-01-08,s3 2028-01-30 2028-04-08,s4 2028-04-30 2028-07-08,s1 2028-08-06 2028-10-14', 'the year plan: Season 3 this January, Season 1 from the first Sunday in August');
ok(calendar(map, 6).map(x => x.opens.join('+')).join() === 's1' + ',s1+s2+s3+s4'.repeat(5), 'the first run opens Season 1 only; every later run opens all four');
ok([0, 1, 2, 3, 4].every(n => calendar(brk(n), 60).every((x, i) => !x.clash && (!i || dow(x.start) === 0) && dow(x.end) === 6 && (x.season !== 's1' || /-08-0[1-7]$/.test(x.start)))) && calendar(brk(5), 9).some(x => x.clash) && yr(brk(2), 2)[1] === 's4 2027-04-18 2027-06-26', 'one number changes the break; Sunday to Saturday for 15 years; five weeks is flagged as too long');
const live = () => ({
  seasons: [{ id: 'old', name: 'PFLX Fall Forward', status: 'completed', startDate: '2026-10-04', endDate: '2026-12-05' },
    { id: 'season-2027-vision', name: 'From Vision to Reality', status: 'inactive', startDate: '2027-01-25', endDate: '2027-04-04', allCohorts: false, cohorts: ['Global Digital Intern'], schedule: [{ at: '2027-01-25', to: 'active', firedAt: null }] }],
  tasks: [{ id: 'a', submissions: [{}, {}] }, { id: 'b' }], checkpoints: [{ id: 'cp-2027-alpha', name: 'Checkpoint Alpha' }] });
const gdi = { id: 'cg-seed-gdi', name: 'Global Digital Intern' }, neu = { id: 'cg-new', name: 'New Cohort' };
const now = live(), frozen = JSON.stringify([now, map]), r = plan(map, 's1', '2027-01-25', now, '2027-01-01', gdi);
ok(r.checkpoints.map(c => c.letter + ' ' + c.start + ' ' + c.end).join() === 'Alpha 2027-01-25 2027-02-06,Beta 2027-02-07 2027-02-20,Gamma 2027-02-21 2027-03-06,Delta 2027-03-07 2027-03-20,Epsilon 2027-03-21 2027-04-03' && r.end === '2027-04-03', 'Alpha starts Monday 25 January, every other checkpoint on a Sunday, and all end on a Saturday');
ok(r.overlaps.length === 1 && r.overlaps[0].opens === '2027-01-25' && !r.warnings.length, 'flags the hidden season that opens by itself, not the completed one');
ok(!plan(map, 's1', '2027-01-25', { ...now, seasons: now.seasons.map(s => ({ ...s, schedule: [] })) }, '2027-01-01', gdi).overlaps.length, 'a closed season with its opening turned off no longer blocks');
ok(r.kept.submissions === 2 && JSON.stringify([now, map]) === frozen, 'plan() leaves records and template untouched');
ok(plan(map, 's1', '2027-08-30', now, '2027-01-01', gdi).overlaps.length === 0 && plan(map, 's1', '2027-12-27', now, '2027-01-01').end === '2028-03-04', 'works on any date, across years and a leap day');
const none = plan(map, 's2', '', now, '2027-01-01');
ok(none.checkpoints.map(c => c.letter).join() === 'Zeta,Theta,Iota,Kappa,Lambda' && !none.start && !none.checkpoints[0].start, 'Season 2 lays out with no date');
ok(plan(map, 's1', '2027-01-01', now, '2027-01-01').warnings.length === 1, 'warns when the start is not in the future');
ok(keys.map(k => plan(map, k, '', now, '').turnIns).join() === '5,5,5,6', 'turn-ins: 5 a season, 6 in Season 4');
const rich = live();
const srcTask = id => ({ id, title: 'Old ' + id, description: 'Do it', roundId: 'cp-2027-alpha', submissions: [{ playerId: 'p1', status: 'approved' }], xcReward: 50, rewardBadges: ['b'], dueDate: '2027-02-07', subtasks: [{ id: 'x', label: 'Step', completed: true, completedBy: 'p1' }] });
rich.tasks = [...new Set(guide.flatMap(g => [g.copyTurnInFrom, ...g.copySupportFrom]).filter(Boolean))].map(srcTask);
rich.projects = projects.filter(p => p.copyFrom).map(p => ({ id: p.copyFrom, name: 'Old', embedUrl: 'https://x', signatureRoyaltyPaid: ['p1'], taskIds: ['z'] }));
const before = JSON.stringify(rich), b = build(map, 's1', '2027-08-30', rich, gdi, 'HOST', 1798800000000), all = [...b.seasons, ...b.checkpoints, ...b.projects, ...b.tasks];
const oldIds = new Set([...rich.seasons, ...rich.tasks, ...rich.projects, ...rich.checkpoints].map(x => x.id));
ok(JSON.stringify(rich) === before && uniq(all.map(x => x.id)) && !all.some(x => oldIds.has(x.id)), 'build() edits nothing old and every new id is new');
ok(b.seasons.length === 1 && b.checkpoints.length === 5 && b.projects.length === 2 && b.tasks.length === 5 + plan(map, 's1', '2027-08-30', rich, '').support, 'counts match what the page lists');
ok(b.tasks.every(t => !t.submissions.length && !t.xcReward && !t.rewardBadges.length && t.subtasks.every(x => !x.completed && !x.completedBy)) && !/signatureRoyaltyPaid|"p1"/.test(JSON.stringify(all)), 'no submissions, completions or rewards come along');
ok(all.filter(x => x.schedule).every(x => x.schedule[0].at >= '2027-08-30' && !x.schedule[0].firedAt) && b.checkpoints.every(c => c.status === 'inactive' && c.taskIds.length && c.seasonId === b.seasons[0].id), 'everything starts closed, opens on its date, and no checkpoint is empty');
ok(keys.every(k => { const x = build(map, k, '2027-08-30', rich, gdi, 'H', 1798800000000); return x.tasks.every(t => { const c = x.checkpoints.find(c => c.id === t.roundId); return c.taskIds.includes(t.id) && t.dueDate === c.endDate && Date.parse(c.endDate) - Date.parse(c.startDate) === (c.startDate === '2027-08-30' ? 12 : 13) * 864e5 && x.projects.some(p => p.id === t.projectId && p.taskIds.includes(t.id)); }); }), 'every task is due on the last day of its own two-week checkpoint and linked both ways');
const nb = plan(map, 's1', '2027-01-25', now, '2027-01-01', neu), off = plan(map, 's1', '2027-02-08', now, '2027-01-01', neu);
ok(sharedStarts(now.seasons, '2027-01-01').join() === '2027-01-25' && !sharedStarts(now.seasons, '2027-01-25').length, 'shared starts are the seasons still to open, not past or closed ones');
ok(!nb.overlaps.length && nb.beside.length === 1 && blocker({ status: 'ready' }, nb, neu, now, true) === '', 'a new cohort can start Season 1 beside another cohort on the same start');
ok(off.offbeat.length === 1 && /line up/.test(blocker({ status: 'ready' }, off, neu, now, true)), 'a start partway through another cohort\'s ten weeks is refused');
const groups = [{ id: 'cg-all', name: 'All Interns', cohorts: ['Global Digital Intern', 'Others'] }], open = { ...now, groups, seasons: [{ ...now.seasons[1], allCohorts: true }] };
ok(plan(map, 's1', '2027-01-25', { ...now, groups }, '2027-01-01', groups[0]).overlaps.length === 1 && plan(map, 's1', '2027-01-25', open, '2027-01-01', neu).overlaps.length === 1, 'a group that includes the cohort, or a season open to everyone, still clashes');
// BrandBuilder: the template's own words, real links, host approval and courses, whatever the old records say.
{
  const old = live(), step = (label, link) => ({ id: 'x', label, link, completed: true });
  old.tasks = [...new Set(guide.flatMap(g => [g.copyTurnInFrom, ...g.copySupportFrom]).filter(Boolean))].map(id => ({ id, title: 'Old', description: 'Submit in Google Classroom by 2027-02-21', submitInstructions: 'Google Classroom', links: [], subtasks: [step('Click the slide image', '')] }));
  old.tasks.find(t => t.id === 'task-1787023357430').description = ''; old.tasks.find(t => t.id === 'task-1787023357430').subtasks = [step('Watch the video', 'https://v.test/1'), step('Pick colors', '')];
  old.projects = projects.filter(p => p.copyFrom).map(p => ({ id: p.copyFrom, description: 'Google Classroom', dueDate: '2027-04-04', skipCompletionApproval: true }));
  const nodes = projects.filter(p => p.course).map(p => ({ id: p.course.nodeId })), onMap = { ...old, pathways: [{ id: 'professional-entrepreneur', nodes }] };
  const both = l => keys.map(k => build(map, k, '2027-08-30', l, gdi, 'H', 1798800000000)), made = both(onMap), tasks = made.flatMap(x => x.tasks), mine = made.flatMap(x => x.projects).filter(p => projects.find(q => q.key === p.templateItem).course), its = tasks.filter(t => mine.some(p => p.id === t.projectId));
  ok(mine.length === 6 && its.length === 19 && !/classroom|slide image|20\d\d-0[1-4]/i.test(JSON.stringify([mine, its].flat().map(x => [x.title, x.name, x.description, x.submitInstructions, x.links]))), 'BrandBuilder work sends no one to Google Classroom and keeps no old date or wording');
  const named = { 'Character Forge': 'character', ClientCall: 'clientcall', ThinkTable: 'thinktable', ProtoDev: 'protodev', 'Nexus Studio': 'nexus', 'FeedForward file': 'feedforward', 'Empathy Map template': 'empathy', 'Client Profile template': 'profile', 'Nexus Narratives': 'narratives', 'Ideation Development Form': 'form', 'SparkLab game': 'sparklab', 'Daily Growth Log for': 'growthlog' };
  const missing = Object.entries(map.wording).flatMap(([k, w]) => Object.entries(named).filter(([n, l]) => w.steps.some(s => s.includes(n)) && !w.links.includes(l)).map(([n]) => k + ' ' + n));
  ok(!missing.length && its.every(t => t.links.length && t.links.every(l => l.label && /^https:\/\//.test(l.url))), 'every tool a step names has its link, and every BrandBuilder task has one ' + missing);
  const sug = tasks.filter(t => (map.wording[t.templateItem] || {}).suggested), want = ['digital-citizen', 'pitch-stage', 'creators-showdown', 'final-reload'];
  ok(sug.length === 10 && sug.some(t => t.templateItem === 'alter-ego.t2' && t.links.length === 11) && guide.every(g => map.wording[g.id] || g.copyTurnInFrom) && guide.filter(g => want.includes(g.id.split('.')[0])).length === 9 && sug.every(t => /^1\. /m.test(t.description) && /TURN IN ON THIS PAGE/.test(t.description) && t.submitInstructions && !/suggest|claude|classroom|20\d\d/i.test(JSON.stringify([t.title, t.description]))) && made.flatMap(x => x.projects).filter(p => want.includes(p.templateItem)).every(p => p.description), 'every turn-in has instructions, and players never see the Suggested mark');
  const parts = made.flatMap(x => x.projects).filter(p => p.templateItem === 'developers-workshop-2');
  ok(parts.length === 2 && /Part 1$/.test(parts[0].name) && /Part 2$/.test(parts[1].name) && parts[0].id !== parts[1].id && parts[0].dueDate === made[2].seasons[0].endDate && parts[1].dueDate === made[3].checkpoints[1].endDate, 'Developer\'s Workshop 2 makes its own project in Season 3 and in Season 4, each due where its part ends');
  const race = tasks.find(t => t.templateItem === 'brandbuilder-1.t1');
  ok(/TURN IN ON THIS PAGE/.test(race.description) && /time PFLX saves/.test(race.description) && race.allowFileUpload && race.allowLinkSubmit && its.filter(t => t.templateItem).every(t => /TURN IN ON THIS PAGE/.test(t.description) && t.submitInstructions), 'every BrandBuilder turn-in is handed in on its own page, and the race goes by the PFLX time');
  ok(made.every(x => [...x.projects, ...x.checkpoints].every(p => p.skipCompletionApproval === false)), 'a host approves finished projects and checkpoints, even when the old project skipped it');
  const plain = both(old), pl = k => plan(map, k, '', onMap, '').noCourse.length + plan(map, k, '', old, '').noCourse.length;
  ok(its.filter(t => t.templateItem).every(t => t.pathwayId === 'professional-entrepreneur' && nodes.some(n => n.id === t.pathwayNodeId)) && !plain.some(x => x.tasks.some(t => t.pathwayNodeId)) && keys.map(pl).join() === '0,2,3,1', 'a turn-in opens its course once the course is on the map, never before, and the page says which are missing');
  const bb = tasks.find(t => /Watch the video/.test(t.description)), se = tasks.find(t => t.title === 'Self Evaluation and Future Steps');
  ok(bb.description === '1. Watch the video\n2. Pick colors' && bb.links[0].url === 'https://v.test/1' && se.dueDate === made[3].seasons[0].endDate, 'copied steps and their links show on the player page; Self Evaluation is due in the last week');
}
const n1 = build(map, 's1', '2027-08-30', rich, neu, 'H', 1798800000000), n2 = build(map, 's2', '2027-08-30', rich, gdi, 'H', 1798800000000), ids = x => [...x.seasons, ...x.checkpoints, ...x.projects, ...x.tasks].map(i => i.id);
ok(uniq([...ids(b), ...ids(n1), ...ids(n2)]) && n1.tasks.every(t => t.cohortIds.join() === 'cg-new') && n2.tasks.every(t => t.cohortIds.join() === 'cg-seed-gdi'), 'two cohorts get separate records, even in the same season on the same date');
ok(n2.tasks.find(t => t.templateItem === 'brandbuilder-1.t1').title.startsWith('Zeta: '), 'a turn-in name starts with its letter');
const ready = { ...map, status: 'ready' }, free = plan(map, 's1', '2027-08-30', rich, '2027-01-01');
ok(/every player/.test(blocker(ready, free, { id: 'cg-seed-playerpool', name: 'PlayerPool' }, rich, true)), 'a season cannot start for PlayerPool, which every player can see');
ok(/draft/.test(blocker(map, free, gdi, rich, true)) && blocker(ready, free, gdi, rich, true) === '' && /already has a season/.test(blocker(ready, r, gdi, rich, true)) && /who/.test(blocker(ready, free, null, rich, true)) && /loading/.test(blocker(ready, free, gdi, rich, false)) && /already/.test(blocker(ready, free, gdi, { seasons: b.seasons }, true)), 'start is blocked for a draft, an overlap, no cohort, before sync, and a second time');
ok([b.seasons[0], ...b.checkpoints].every(x => x.schedule.length === 2 && x.schedule[1].to === 'closed' && x.schedule[1].at === new Date(Date.parse(x.endDate) + 864e5).toISOString().slice(0, 10)) && /closed: 'completed'/.test(fs.readFileSync(__dirname + '/preview.html', 'utf8')), 'the season and every checkpoint close as completed the day after their own end, never inactive');
const src = fs.readFileSync(__dirname + '/preview.html', 'utf8');
{ // whose season: the lookups the banner, portal and loot box use, taken from preview.html
  const fn = n => { const i = src.indexOf('        function ' + n + '('); return src.slice(i, src.indexOf('\n        }\n', i) + 11); }, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const S = (id, cohorts, x) => ({ id, name: id, status: 'active', startDate: day(-7), endDate: day(7), allCohorts: !cohorts, cohorts: cohorts || [], lootBox: { pool: [{}] }, ...x });
  const env = (seasons, session, mh) => new Function('mcSeasons', 'activeSession', 'mh', `const window = { activeSession, pflxCohortCanon: c => String(c || '').trim() }, mcCohortGroups = [{ id: 'cg-new', name: 'New Cohort' }], mcPlayers = [{ id: 'p0', cohort: 'Old Cohort' }, { id: 'p1', cohorts: ['PlayerPool', 'New Cohort'] }], escapeHtml = String, pflxMhpmCohorts = () => mh;
    window.pflxPlayerCohortList = p => p.cohorts || [p.cohort]; window.pflxPlayerInCohort = (p, c) => window.pflxPlayerCohortList(p).includes(c);
    ${['pflxSeasonIsLive', 'pflxLiveSeasons', 'pflxSeasonForCohorts', 'pflxCurrentLiveSeason', 'pflxSeasonCohortNames', 'pflxSeasonCardHtml', 'ppViewerCohorts', 'ppGetSeason', 'pflxGetActiveSeason', 'pflxSeasonAppliesToPlayer', 'mcGetCurrentPlayer'].map(fn).join('')}
    return { pflxCurrentLiveSeason, pflxSeasonCardHtml, ppGetSeason, pflxGetActiveSeason, pflxSeasonAppliesToPlayer, mcGetCurrentPlayer };`)(seasons, session, mh || null);
  const two = [S('Two', ['Old Cohort']), S('One', ['cg-new'])], kid = { id: 'p1', role: 'player', cohorts: ['New Cohort'] }, e = env(two, kid), me = e.mcGetCurrentPlayer();
  ok(me.id === 'p1' && e.ppGetSeason().id === 'One' && e.pflxGetActiveSeason(me).id === 'One' && e.pflxSeasonAppliesToPlayer(e.pflxGetActiveSeason(me), me), 'a new-cohort player gets their own season in the portal and loot box, on their own record');
  const card = (o) => (e.pflxSeasonCardHtml(o).match(/class="pflx-season-card"/g) || []).length;
  ok(/One/.test(e.pflxSeasonCardHtml({ myCohorts: ['New Cohort'] })) && card({ myCohorts: ['New Cohort'] }) === 1 && card({ isHost: true }) === 2 && card({ myCohorts: ['Elsewhere'] }) === 0, 'banner: own season for a player, both for a host, none for a cohort outside them');
  ok(env([S('All'), two[1]], kid).ppGetSeason().id === 'One' && env([S('All')], kid).ppGetSeason().id === 'All' && env(two, { role: 'host' }).ppGetSeason().id === 'Two' && env(two, { role: 'host' }, ['New Cohort']).ppGetSeason().id === 'One', 'own season beats one for everyone; a host sees the first, or the cohort they play as');
  ok(env([S('Ended', ['New Cohort'], { startDate: day(-90), endDate: day(-20) }), two[1]], kid).pflxGetActiveSeason(me).id === 'One' && env(two, kid).pflxGetActiveSeason().id === 'Two', 'an ended season left open does not hide the new one; no player given works as before');
}
(async () => {
  const css = src.slice(src.indexOf('        .mc-nav-btn {'), src.indexOf('        .mc-game-sub { display: none; }'));
  const at = src.indexOf('<div class="mc-panel" id="mc-panel-guidemap">'), panel = src.slice(at, src.indexOf('<div class="mc-panel" id="mc-panel-progress">', at));
  const evil = live(); evil.seasons[1].name = '<img src=x onerror=window.__xss=1>';
  const page = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>:root{--cyan:#00f0ff;color-scheme:dark}body{margin:0;padding:16px;background:#0a0e1c;color:#e0e6ff;font-family:sans-serif}${css}</style>${panel}
<script>let mcSeasons=${JSON.stringify(evil.seasons)},mcTasks=${JSON.stringify(evil.tasks)},mcCheckpoints=${JSON.stringify(evil.checkpoints)},mcProjects=[],mcCohortGroups=[{id:'cg-seed-gdi',name:'Global Digital Intern'}],_mcCloudPulledOnce=true,activeSession={brand:'HOST'};window.saved=[];function mcIsHost(){return true}function mcSaveData(t){saved.push(t)}function mcGetPathwayCatalog(){return[]}</script><script src="/public/activity-guide/guide-map.js"></script>`.replace('<img src=x onerror', '\\u003cimg src=x onerror');
  const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  for (const w of [1280, 375]) {
    let broken = true; const errs = [], other = [];
    const p = await br.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 }); p.on('pageerror', e => errs.push(e.message));
    await p.route('**/*', q => {
      const u = new URL(q.request().url()).pathname;
      if (u === '/') return q.fulfill({ contentType: 'text/html', body: page });
      if (u.endsWith('map.json') && broken) return q.fulfill({ status: 500, body: '' });
      if (u.startsWith('/public/activity-guide/')) return q.fulfill({ body: fs.readFileSync(__dirname + u), contentType: u.endsWith('.js') ? 'text/javascript' : 'application/json' });
      other.push(q.request().method() + u); return q.fulfill({ status: 404, body: '' });
    });
    await p.clock.setFixedTime('2027-01-02T12:00:00Z'); await p.goto('https://pflx.test/'); await p.evaluate(() => { document.getElementById('mc-panel-guidemap').classList.add('active'); mcRenderGuideMap(); });
    await p.getByText('did not load').waitFor(); broken = false; await p.getByRole('button', { name: 'Refresh' }).click(); await p.locator('[data-guide-checkpoint]').first().waitFor();
    ok(await p.locator('[data-guide-season]').count() === 4 && await p.locator('[data-guide-checkpoint]').count() === 5 && /Alpha\n[^]*25 Jan 2027 to 6 Feb 2027/.test(await p.locator('[data-guide-checkpoint]').first().innerText()), w + ': error, then Refresh shows five dated checkpoints');
    ok(!await p.evaluate(() => window.__xss) && !errs.length && !other.filter(x => !/favicon/.test(x)).length, w + ': names escaped, no errors, no other requests ' + errs + other);
    await p.evaluate(() => { mcSeasons[1].name = 'From Vision to Reality'; mcRenderGuideMap(); });
    const yc = await p.locator('#mc-guide-year').innerText();
    ok(/Season 3\n25 Jan 2027 to 3 Apr 2027\nOpens Season 1 letters only\nSeason 4\n25 Apr 2027 to 3 Jul 2027\nOpens all four seasons\nSeason 1\n1 Aug 2027 to 9 Oct 2027/.test(yc) && /3-week break between seasons is a suggestion/.test(yc) && /working default, not approved yet/.test(yc) && /Checkpoints run Sunday to Saturday/.test(yc), w + ': the year plan lists the runs, and says the break is a suggestion');
    await p.getByLabel('Season start').selectOption('2027-01-25');
    ok(/25 Jan 2027 \(Season 3 run\)/.test(await p.locator('#mc-guide-shared option:checked').innerText()) && /25 Jan 2027 to 6 Feb 2027/.test(await p.locator('[data-guide-checkpoint]').first().innerText()), w + ': Season 1 letters start on the Season 3 run');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/season1-${w}.png`, fullPage: true });
    await p.getByLabel('Season start').selectOption({ label: 'New start date' });
    await p.locator('#mc-guide-start').fill('2027-08-30'); await p.locator('#mc-guide-start').dispatchEvent('change');
    ok(/30 Aug 2027 to 11 Sept? 2027/.test(await p.locator('[data-guide-checkpoint]').first().innerText()) && await p.evaluate(() => document.activeElement.id) === 'mc-guide-start', w + ': a new start date moves every checkpoint, keeps focus');
    ok(await p.getByRole('button', { name: 'Start this season' }).isDisabled(), w + ': start button is off in the draft');
    await p.getByRole('button', { name: 'Season 4' }).click();
    ok(await p.locator('#mc-guide-shared').inputValue() === '2027-04-25' && /25 Apr 2027 to 8 May 2027/.test(await p.locator('[data-guide-checkpoint="s4-c1"]').innerText()) && /Part 2/.test(await p.locator('[data-guide-checkpoint="s4-c1"]').innerText()), w + ': a later season takes the next run that opens it');
    await p.locator('[data-guide-toggle="s4-c4"]').click(); await p.locator('[data-guide-suggested="creators-showdown.t2"] summary').click();
    ok(await p.locator('[data-guide-suggested]').count() === 1 && await p.getByText('Do the launch check.').isVisible() && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': a host can read the suggested instructions, marked as suggested');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/suggested-${w}.png`, fullPage: true });
    await p.locator('[data-guide-toggle="s4-c5"]').click();
    ok(await p.locator('.mc-table tbody tr').count() === 2, w + ': Omega shows its two turn-ins');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': no sideways page scroll');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/season4-${w}.png`, fullPage: true });
    await p.getByRole('button', { name: 'Hide work' }).click();
    ok(await p.locator('.mc-table').count() === 0 && await p.evaluate(() => document.activeElement.textContent) === 'Show work' && !(await p.evaluate(() => saved.length)), w + ': hides, keeps focus, saved nothing');
    if (w === 1280) { // the same page with a ready template
      await p.unroute('**/*'); await p.route('**/*', q => { const u = new URL(q.request().url()).pathname; return u === '/' ? q.fulfill({ contentType: 'text/html', body: page }) : u.endsWith('map.json') ? q.fulfill({ contentType: 'application/json', body: JSON.stringify(ready) }) : q.fulfill({ contentType: 'text/javascript', body: fs.existsSync(__dirname + u) && u !== '/' ? fs.readFileSync(__dirname + u) : '' }); });
      await p.goto('https://pflx.test/'); await p.evaluate(() => { document.getElementById('mc-panel-guidemap').classList.add('active'); mcRenderGuideMap(); });
      await p.getByLabel('Season start').selectOption({ label: 'New start date' }); await p.locator('#mc-guide-start').fill('2099-08-31'); await p.locator('#mc-guide-start').dispatchEvent('change'); await p.getByLabel('Who it is for').selectOption('cg-seed-gdi');
      const was = await p.evaluate(() => JSON.stringify([mcSeasons, mcCheckpoints, mcTasks]));
      await p.getByRole('button', { name: 'Start this season' }).click(); const asked = await p.evaluate(() => saved.length);
      await p.getByRole('button', { name: 'Create it for Global Digital Intern' }).click();
      ok(asked === 0 && await p.evaluate(() => saved.join()) === 'projects,tasks,checkpoints,seasons' && await p.evaluate(() => JSON.stringify([mcSeasons.slice(0, 2), mcCheckpoints.slice(0, 1), mcTasks.slice(0, 2)])) === was && await p.getByText('Season 1 is created').count() === 1 && await p.getByRole('button', { name: 'Start this season' }).isDisabled(), 'ready: asks first, adds four kinds of record, old ones unchanged, cannot repeat');
    }
    await p.close();
  }
  await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
