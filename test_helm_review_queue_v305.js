// PATCH PLATFORM v305: Helm review queue applier. Extracts the live block from preview.html and runs it on fakes.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/preview.html', 'utf8');
const a = src.indexOf('// ── PATCH PLATFORM v305 -- HELM REVIEW QUEUE');
const b = src.indexOf('window.pflxHelmReviewTick = tick;', a);
const body = src.slice(src.indexOf('(function () {', a), src.indexOf('})();', b) + 5);
let pass = 0, fail = 0; const t = (c, m) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m); } };
async function run(opts) {
  const calls = { approve: [], reject: [], done: [], toasts: [] };
  const queue = opts.queue; const claimed = new Set();
  const mcTasks = opts.tasks;
  const _mcFindPlayerSub = (task, pid) => (task.submissions || []).find((s) => s.playerId === pid) || null;
  const mcApprovePlayerSubmission = (tid, pid) => { calls.approve.push(tid + '|' + pid); const s = _mcFindPlayerSub(mcTasks.find((t) => t.id === tid), pid); if (!opts.approveFails) s.status = 'approved'; };
  const mcRejectPlayerSubmission = (tid, pid, note) => { calls.reject.push(tid + '|' + pid + '|' + note); };
  const pflxToast = (m) => calls.toasts.push(m);
  const sb = { rpc: async (fn, args) => {
    if (fn === 'helm_mc_reviews_pending') return { data: queue };
    if (fn === 'helm_mc_review_claim') { if (opts.claimLost || claimed.has(args.p_id)) return { data: false }; claimed.add(args.p_id); return { data: true }; }
    if (fn === 'helm_mc_review_done') { calls.done.push(args.p_id + ':' + args.p_state + ':' + args.p_result); return { data: true }; }
  } };
  const window = { pflxIsHost: () => opts.host !== false, pflxSupabase: () => sb };
  const document = { hidden: false };
  const timers = []; const setTimeout = (f) => timers.push(f), setInterval = () => 0;
  new Function('window', 'document', 'mcTasks', '_mcFindPlayerSub', 'mcApprovePlayerSubmission', 'mcRejectPlayerSubmission', 'pflxToast', 'setTimeout', 'setInterval', 'console', body)
    (window, document, mcTasks, _mcFindPlayerSub, mcApprovePlayerSubmission, mcRejectPlayerSubmission, pflxToast, setTimeout, setInterval, console);
  await window.pflxHelmReviewTick();
  return calls;
}
const tasks = () => [{ id: 'task-1', submissions: [{ playerId: 'p1', status: 'pending' }, { playerId: 'p2', status: 'approved' }, { playerId: 'p3', status: 'pending' }] }];
(async () => {
  let c = await run({ tasks: tasks(), queue: [{ id: 'r1', taskId: 'task-1', playerId: 'p1', action: 'approve' }] });
  t(c.approve.join() === 'task-1|p1' && c.done[0] === 'r1:done:approved', 'approve applies through mcApprovePlayerSubmission and marks done');
  t(/Helm/.test(c.toasts[0] || ''), 'host sees a Helm toast');
  c = await run({ tasks: tasks(), queue: [{ id: 'r2', taskId: 'task-1', playerId: 'p2', action: 'approve' }] });
  t(!c.approve.length && c.done[0] === 'r2:skipped:already approved', 'already approved is skipped, no double XC');
  c = await run({ tasks: tasks(), queue: [{ id: 'r3', taskId: 'task-1', playerId: 'p3', action: 'reject', note: 'Add your sources' }] });
  t(c.reject[0] === 'task-1|p3|Add your sources' && c.done[0] === 'r3:done:sent back', 'send back passes the note (no prompt) and marks done');
  c = await run({ tasks: tasks(), queue: [{ id: 'r4', taskId: 'task-9', playerId: 'p1', action: 'approve' }] });
  t(c.done[0] === 'r4:skipped:not found in Mission Control', 'unknown task is skipped');
  c = await run({ tasks: tasks(), queue: [{ id: 'r5', taskId: 'task-1', playerId: 'p1', action: 'approve' }], claimLost: true });
  t(!c.approve.length && !c.done.length, 'a review another host tab claimed is left alone');
  c = await run({ tasks: tasks(), queue: [{ id: 'r6', taskId: 'task-1', playerId: 'p1', action: 'approve' }], host: false });
  t(!c.approve.length && !c.done.length, 'player sessions never apply reviews');
  c = await run({ tasks: tasks(), queue: [{ id: 'r7', taskId: 'task-1', playerId: 'p1', action: 'approve' }], approveFails: true });
  t(c.done[0] === 'r7:failed:not approved', 'an approve that did not stick is reported as failed');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
