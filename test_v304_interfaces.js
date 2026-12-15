// PATCH PLATFORM v304 -- Reality Warp Interfaces. Run: node test_v304_interfaces.js preview.html
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(process.argv[2] || 'preview.html', 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('PASS', m); };
const m = src.match(/<script id="pflx-v304-interfaces-js">([\s\S]*?)<\/script>/); ok(!!m, 'v304 Interfaces module is in preview.html');
const skinsSrc = src.slice(src.indexOf('var PFLX_SKINS =') + 'var PFLX_SKINS ='.length, src.indexOf('};', src.indexOf('var PFLX_SKINS =')) + 1);
const PFLX_SKINS = eval('(' + skinsSrc + ')');
function mk(opts) {
  opts = opts || {};
  const store = {}, rows = Object.assign({}, opts.rows || {}), upserts = [], awards = [], sent = [], toasts = [];
  const players = { p1: { id: 'p1', xc: opts.xc == null ? 2000 : opts.xc } };
  const q = (key) => ({ select() { return this; }, eq(k, v) { this.k = v; return this; }, limit() { return Promise.resolve({ data: rows[this.k] ? [{ data: JSON.parse(JSON.stringify(rows[this.k])) }] : [] }); } });
  const client = { from() { return { select() { return q().select(); }, upsert(r) { rows[r.key] = JSON.parse(JSON.stringify(r.data)); upserts.push(r); return Promise.resolve({}); } }; } };
  const win = {
    PFLX_SKINS, activeSession: opts.session || { id: 'p1', role: 'player' }, pflxSupabase: () => client,
    pflxToast: (t) => toasts.push(t), addEventListener() {},
    PflxDataBus: { get: id => players[id] ? Object.assign({}, players[id]) : null, award: (id, a) => { awards.push([id, a]); players[id].xc = Math.max(0, players[id].xc + a.xc); return Object.assign({}, players[id]); } },
    pflxWarpReapply: () => { win.__re = (win.__re || 0) + 1; }
  };
  const ctx = { window: win, document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, visibilityState: 'hidden', body: { appendChild() {} } },
    localStorage: { getItem: k => store[k] == null ? null : store[k], setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, console, Promise, JSON, Date, Math, Object, Array, String, Number };
  vm.createContext(ctx); vm.runInContext(m[1], ctx);
  return { S: win.pflxSkins, win, rows, upserts, awards, sent, toasts, players, src: { postMessage: s => sent.push(JSON.parse(s)) } };
}
const flush = () => new Promise(r => setImmediate(r));
(async () => {
  let t = mk(); const S = t.S;
  const cat = S.catalog(), by = {}; cat.forEach(c => by[c.rarity] = (by[c.rarity] || 0) + 1);
  ok(cat.length === 61 && !cat.some(c => c.id === 'default'), 'catalog: 61 Interfaces for sale, the default is free');
  ok(by.legendary === 6 && by.epic === 13 && by.rare === 21 && by.common === 21, 'rarities match X-Live: 6 / 13 / 21 / 21');
  ok(S.price('repulsor') === 1500 && S.price('codefall') === 900 && S.price('cyberpunk') === 500 && S.price('allblack') === 250, 'prices: Legendary 1500, Epic 900, Rare 500, Common 250 XC');
  ok(S.dropPrice('repulsor', { prices: { repulsor: 10 } }) === 750 && S.dropPrice('cyberpunk', { prices: { cyberpunk: 400 } }) === 400, 'drop price: host price kept, floor at half the rarity price');
  // merge
  const a = { players: { p1: { owned: { cyberpunk: { at: 100, xc: 500 } }, equipped: 'cyberpunk', equippedAt: 50 } } };
  const b = { players: { p1: { owned: { cyberpunk: { at: 90, xc: 500 }, allblack: { at: 200 } }, equipped: null, equippedAt: 80 }, p2: { owned: { vaporwave: { at: 1 } } } } };
  const mm = S.merge(a, b);
  ok(Object.keys(mm.players.p1.owned).sort().join() === 'allblack,cyberpunk' && mm.players.p1.owned.cyberpunk.at === 90, 'merge: owned is a union, keeping the earliest purchase');
  ok(mm.players.p1.equipped === null && mm.players.p1.equippedAt === 80 && !!mm.players.p2, 'merge: equipped is last-write-wins; other players kept');
  ok(Object.keys(S.merge(mm, { players: { p1: { owned: {} } } }).players.p1.owned).length === 2, 'merge: a stale copy with nothing owned never removes an Interface');
  // resolve
  ok(S.resolve('vaporwave', {}) === 'vaporwave', 'resolve: a player with nothing equipped sees the room warp');
  t = mk({ rows: { pflx_skin_collection: { players: { p1: { owned: { cyberpunk: { at: 1 } }, equipped: 'cyberpunk', equippedAt: 5 } } } } });
  await t.S.pull();
  ok(t.S.resolve('vaporwave', {}) === 'cyberpunk', 'resolve: a player\'s equipped Interface wins over a gallery warp');
  ok(t.S.resolve('vaporwave', { forceUntil: new Date(Date.now() + 60000).toISOString() }) === 'vaporwave', 'resolve: a live Reality Warp System Event repaints everyone');
  ok(t.S.resolve('vaporwave', { forceUntil: new Date(Date.now() - 60000).toISOString() }) === 'cyberpunk', 'resolve: after the event ends, the player\'s Interface returns');
  t.win.activeSession = { id: 'p1', role: 'host' };
  ok(t.S.resolve('vaporwave', {}) === 'vaporwave', 'resolve: hosts always see the room warp');
  t = mk({ rows: { pflx_skin_collection: { players: { p1: { owned: {}, equipped: 'cyberpunk', equippedAt: 5 } } } } }); await t.S.pull();
  ok(t.S.resolve('default', {}) === 'default', 'resolve: an equipped id the player does not own is ignored');
  // buy
  const drop = { sessionId: 'S9', title: 'Quiz Bowl', ids: ['cyberpunk', 'repulsor'], prices: { cyberpunk: 400, repulsor: 10 } };
  t = mk({ rows: { pflx_skin_drop: drop } });
  t.S.buy({ playerId: 'p1', skinId: 'allblack', ackId: 'a' }, t.src); await flush(); await flush();
  ok(t.sent.pop().error === 'not_in_drop' && !t.awards.length, 'buy: an Interface outside the current drop is refused, nothing charged');
  t.S.buy({ playerId: 'p2', skinId: 'cyberpunk' }, t.src); await flush();
  ok(t.sent.pop().error === 'identity' && !t.awards.length, 'buy: only the signed-in player can buy for themselves');
  t.S.buy({ playerId: 'p1', skinId: 'cyberpunk', price: 1, sessionId: 'S9', ackId: 'b' }, t.src); await flush(); await flush(); await flush();
  let r = t.sent.pop();
  ok(r.ok && r.cost === 400 && r.xc === 1600 && r.ackId === 'b', 'buy: charges the drop price (ignores the price X-Live sent) and replies with the new balance');
  ok(t.awards.length === 1 && t.awards[0][1].xc === -400 && t.awards[0][1].noMultiplier && t.awards[0][1].reason === 'lite.interface.cyberpunk', 'buy: charged through PflxDataBus.award (-400 XC, no multiplier)');
  await flush(); await flush();
  ok(t.rows.pflx_skin_collection && t.rows.pflx_skin_collection.players.p1.owned.cyberpunk.xc === 400 && t.rows.pflx_skin_collection.players.p1.owned.cyberpunk.session === 'S9', 'buy: ownership saved to app_data pflx_skin_collection');
  t.S.buy({ playerId: 'p1', skinId: 'cyberpunk' }, t.src); await flush();
  ok(t.sent.pop().error === 'owned' && t.awards.length === 1, 'buy: owning it already means no second charge');
  t.S.buy({ playerId: 'p1', skinId: 'repulsor' }, t.src); await flush(); await flush(); await flush();
  r = t.sent.pop(); ok(r.ok && r.cost === 750, 'buy: a host price under the floor is charged at half the rarity price (750)');
  t = mk({ rows: { pflx_skin_drop: drop }, xc: 100 });
  t.S.buy({ playerId: 'p1', skinId: 'cyberpunk' }, t.src); await flush(); await flush(); await flush();
  ok(t.sent.pop().error === 'funds' && !t.awards.length, 'buy: not enough XC is refused, nothing charged');
  t = mk({ rows: { pflx_skin_drop: drop }, session: { id: 'h1', role: 'host' } });
  t.S.buy({ playerId: 'h1', skinId: 'cyberpunk' }, t.src); await flush();
  ok(t.sent.pop().error === 'host', 'buy: hosts cannot buy Interfaces');
  // read-merge-write keeps another device's purchase
  t = mk({ rows: { pflx_skin_drop: drop, pflx_skin_collection: { players: { p1: { owned: { vaporwave: { at: 5 } } }, p9: { owned: { solarpunk: { at: 3 } } } } } } });
  t.S.buy({ playerId: 'p1', skinId: 'cyberpunk' }, t.src); await flush(); await flush(); await flush(); await flush(); await flush();
  const row = t.rows.pflx_skin_collection;
  ok(row.players.p1.owned.vaporwave && row.players.p1.owned.cyberpunk && row.players.p9.owned.solarpunk, 'push is read-merge-write: other devices\' and players\' Interfaces survive');
  // equip
  t.S.equip('cyberpunk'); await flush(); await flush();
  ok(t.S.rec('p1').equipped === 'cyberpunk' && t.win.__re >= 1, 'equip: an owned Interface is equipped and the Console re-resolves the warp');
  ok(t.S.equip('bloodborne') === false && t.S.rec('p1').equipped === 'cyberpunk', 'equip: a locked Interface cannot be equipped');
  t.S.equip('default'); ok(t.S.rec('p1').equipped === null, 'unequip returns to the room\'s Reality Warp');
  // wiring
  ok(/function applySkinFromRemote\(remoteSkin, setBy, data, quiet\)/.test(src) && src.includes("applySkinFromRemote(data.skin || 'default', data.setBy, data)"), 'remote warps pass the full row so forceUntil reaches resolve()');
  ok(src.includes("forceUntil: window.__pflxWarpForce || null") && /case 'reality_warp':[\s\S]{0,400}__pflxWarpForce = new Date[\s\S]{0,200}realityWarp\(evt\.skin \|\| 'afrofuturistic', true, false, true\)/.test(src), 'a Reality Warp System Event publishes forceUntil (repaints everyone)');
  ok(src.includes('data-mc="interfaces"') && src.includes('My Interfaces'), 'Mission Control nav has My Interfaces');
  ok(/window\.PFLX_PATCH\s*=\s*304;/.test(src), 'PFLX_PATCH is 304');
  const ui = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/['"][^'"\n]*\bskins?\b[^'"\n]*['"]/i.test(ui.replace(/skins\(\)|PFLX_SKINS|pflxSkins|pflx_skin_[a-z_]+|data-pflx-skin|\.skin\b/g, "")) , 'player-facing strings never say "skin"');
  console.log(n + ' passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
