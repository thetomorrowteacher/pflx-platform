// node docs/edge-functions/test/accounts.test.mjs
// Emails and roles come from the account record.
import { register } from 'node:module'; import assert from 'node:assert/strict'; 
register('./hooks.mjs', import.meta.url);
const KEY = 'ab'.repeat(32), T = {
  pflx_accounts: [
    { player_id: 'p1', role: 'player', claim_email: 'p1@new.org' }, { player_id: 'fake', role: 'player', claim_email: 'fake@x.org' },
    { player_id: 'h1', role: 'admin', claim_email: 'h1@x.org' }],
  pflx_auth_config: [{ k: 'sign_key', v: KEY }], pflx_auth_attempts: [], pflx_claim_codes: [], pflx_notify_optout: [], pflx_notifications: [],
  app_data: [
    { key: 'pflx_mc_players', data: { items: [
      { id: 'p1', name: 'P One', brand: 'ONE', email: 'p1@old.org', cohort: 'C' },
      { id: 'fake', name: 'Fake', email: 'fake@x.org', role: 'admin', hostTier: 'master', isHost: true },
      { id: 'h1', name: 'Host' }, { id: 'n1', name: 'New', email: 'n1@x.org', role: 'admin' }] } },
    { key: 'pflx_mc_tasks', data: { items: [{ id: 't1', title: 'Task', xcReward: 50, submissions: [{ id: 's1', playerId: 'p1', status: 'pending', title: 'Mine' }] }] } },
  ],
};
globalThis.__mail = [];
globalThis.__sb = { from(t) {
  const f = []; let op = null, one = false, lim = null, ins = null;
  const run = () => {
    if (ins) { if (ins.event_key && T[t].some((r) => r.event_key === ins.event_key)) return { error: { code: '23505' } }; T[t].push({ id: T[t].length + 1, ...ins }); return { data: one ? T[t].at(-1) : null, error: null }; }
    const r = T[t].filter((x) => f.every((g) => g(x)));
    if (op) { r.forEach((x) => Object.assign(x, op)); return { data: r, error: null }; }
    return { data: one ? r[0] || null : (lim ? r.slice(...lim) : r), count: r.length, error: null };
  };
  const q = { select: () => q, order: () => q, eq: (k, v) => (f.push((x) => x[k] === v), q), gte: () => q, limit: () => q, range: (a, b) => (lim = [a, b + 1], q),
    maybeSingle: () => (one = true, q), single: () => (one = true, q), insert: (r) => (ins = r, q), update: (r) => (op = r, q), delete: () => q, upsert: async (r) => { T[t].push(r); return {}; },
    then: (a, b) => Promise.resolve(run()).then(a, b) };
  return q; } };
const ENV = { SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 's', GMAIL_USER: 'g', GMAIL_APP_PASSWORD: 'p' };
let H; globalThis.Deno = { env: { get: (k) => ENV[k] }, serve: (f) => { H = f; } };
const load = async (n) => { await import(`../${n}/index.ts`); return H; };
const post = async (h, b) => { const r = await h(new Request('https://x', { method: 'POST', body: JSON.stringify(b) })); return [r.status, await r.json()]; };

const claim = await load('pflx-claim-code');
assert.equal((await post(claim, { action: 'request', email: 'p1@old.org' }))[0], 404);
assert.equal((await post(claim, { action: 'request', email: 'P1@new.org', playerId: 'p1' }))[1].playerId, 'p1');
assert.equal((await post(claim, { action: 'request', email: 'n1@x.org' }))[1].playerId, 'n1');
assert.deepEqual(__mail.map((m) => m.to), ['p1@new.org', 'n1@x.org']); assert.match(__mail[0].subject, /claim code: \d{4}$/); __mail.length = 0;

const notify = await load('pflx-notify');
const sub = { action: 'submission', playerId: 'p1', taskId: 't1', submissionId: 's1' };
assert.deepEqual(await post(notify, sub), [200, { ok: true, receipt: 'sent', hosts: { sent: 1, deduped: 0, skipped: 0, failed: 0 } }]);
assert.deepEqual(__mail.map((m) => m.to), ['p1@new.org', 'h1@x.org']);
assert.equal((await post(notify, sub))[1].receipt, 'deduped'); assert.equal(__mail.length, 2);
assert.equal((await post(notify, { action: 'task_approved', playerId: 'p1', taskId: 't1' }))[1].error, 'not_verified');
T.app_data[1].data.items[0].submissions[0].status = 'approved';
assert.equal((await post(notify, { action: 'task_approved', playerId: 'p1', taskId: 't1' }))[1].sent, true); assert.equal(__mail[2].to, 'p1@new.org');

const db = await load('pflx-db-pass');
assert.deepEqual((await post(db, { action: 'lookup', email: 'p1@new.org' }))[1], { ok: true, match: 'open', id: 'p1' });
assert.deepEqual((await post(db, { action: 'lookup', email: 'p1@old.org' }))[1], { ok: true, match: 'none' });
assert.deepEqual((await post(db, { action: 'lookup', name: 'p one' }))[1], { ok: true, match: 'open' });
assert.equal((await post(db, { token: 'x.y' }))[1].error, 'not_ready');

console.log('all account checks passed');
