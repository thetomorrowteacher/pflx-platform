/* PROJECT X: players make a project, a host approves it, and it appears in Core Pathways and Mission Control.
   Details: docs/PROJECT_X.md

   One app_data row per player, pflx_projectx_<playerId>:
     { playerId, brand, cohort, items: { <id>: { status, sent, ok, off, askOff, note, askedAt, by, at } } }
     sent = what the player wrote. ok = the version a host approved. status is about "sent".
   A player only ever writes their own row. The host's browser writes the two shared places:
     projectPitches      one record per project (the Core Pathways map reads it)
     pflx_mc_projects    one Mission Control project, through mcSaveData
   Both use ids made from the project's id, so approving again updates and never doubles. */
(function () {
  'use strict';
  var PATHWAYS = [['professional-entrepreneur', 'Professional Entrepreneur'], ['content-creator', 'Content Creator'], ['digital-artist', 'Digital Artist'],
    ['3d-modeler', '3D Modeler'], ['cs-ai-specialist', 'CS/AI Specialist'], ['sound-designer', 'Sound Designer'], ['game-designer', 'Game Designer'], ['industrial-designer', 'Industrial Designer']];
  var LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
  var ENTRY_ID = 'proj-project-x';
  var mine = null, rows = [], edit = null, panelTab = 'pending';

  // ── small helpers ──
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function same(a, b) {
    function s(v) { return JSON.stringify(v, function (k, x) { return x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce(function (o, n) { o[n] = x[n]; return o; }, {}) : x; }); }
    return s(a || null) === s(b || null);
  }
  function label(list, v) { var f = list.find(function (x) { return x[0] === v; }); return f ? f[1] : ''; }
  // Other PFLX pages print project names straight into the page, so nothing that could be code is ever stored.
  function text(v, max) { return String(v == null ? '' : v).replace(/[<>`]/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, max); }
  function line(v, max) { return text(v, max).replace(/\s+/g, ' ').replace(/"/g, '”'); }
  function link(v) { // https only: this address opens inside PFLX
    var s = String(v || '').trim(); if (!s) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
    try { var u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && /\.[a-z]{2,}$/i.test(u.hostname) ? u.href.replace(/['"<>`\\]/g, encodeURIComponent) : ''; } catch (e) { return ''; }
  }
  function tidy(f) {
    f = f || {}; var w = f.where || {};
    return { title: line(f.title, 60), what: text(f.what, 600), steps: text(f.steps, 900), learn: text(f.learn, 400), url: link(f.url), open: f.open === 'tab' ? 'tab' : 'in',
      image: link(f.image), level: label(LEVELS, f.level) ? f.level : 'beginner', pathway: label(PATHWAYS, f.pathway) ? f.pathway : PATHWAYS[0][0], where: { map: !!w.map, mc: !!w.mc } };
  }
  function problem(f) {
    if (!f.title) return ['px-title', 'Give your project a name.'];
    if (f.what.length < 20) return ['px-what', 'Say a little more about what it is. One or two sentences is enough.'];
    if (!f.steps) return ['px-steps', 'Write what players do in your project.'];
    if (!f.url) return ['px-url', 'Add the link to your project. It has to start with https://'];
    if (!f.where.map && !f.where.mc) return ['px-map', 'Choose where your project appears.'];
    return null;
  }
  function me() { var s = window.activeSession || {}; return { id: String(s.id || ''), brand: line(s.brand || s.name || 'Player', 60), cohort: String(s.cohort || '') }; }
  function isHost() { try { return typeof pflxViewerIsHost === 'function' && pflxViewerIsHost(); } catch (e) { return false; } }
  function mayApprove() { try { return isHost() && (!_pflxApprovalEnforce() || _scopedApprovalCan('approve.node')); } catch (e) { return isHost(); } }
  function sfx(n) { try { pflxPlaySfx(n); } catch (e) {} }
  function rowKey(pid) { return 'pflx_projectx_' + pid; }
  function isLive(i) { return !!(i && i.ok && !i.off); }

  // ── the cloud ── (throws when the cloud says no, so nothing is ever shown as saved when it is not)
  function client() { var c = typeof window.pflxSupabase === 'function' ? window.pflxSupabase() : null; if (!c) throw new Error('no cloud'); return c; }
  async function read(key) { var r = await client().from('app_data').select('data').eq('key', key).maybeSingle(); if (r && r.error) throw r.error; return (r && r.data && r.data.data) || null; }
  async function write(key, data) { var r = await client().from('app_data').upsert({ key: key, data: data, updated_at: new Date().toISOString() }, { onConflict: 'key' }); if (r && r.error) throw r.error; }
  // Every change reads the newest row first and touches one project only.
  async function change(pid, id, fn) {
    var row = await read(rowKey(pid)) || { playerId: pid, items: {} }; row.items = row.items || {};
    var next = fn(row.items[id] || null, row); if (next === undefined) return row;
    if (next === null) delete row.items[id]; else row.items[id] = next;
    await write(rowKey(pid), row); return row;
  }

  // ── look ── (same colours and type as the rest of PFLX)
  function css() {
    if (document.getElementById('px-css')) return;
    var s = document.createElement('style'); s.id = 'px-css';
    s.textContent = '.px-back{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(0,0,0,.8);backdrop-filter:blur(8px)}'
      + '.px-box{width:min(680px,100%);max-height:92dvh;overflow-y:auto;padding:24px;border:1px solid rgba(245,200,66,.35);border-radius:18px;background:linear-gradient(180deg,#12121c,#0a0a14);box-shadow:0 24px 80px rgba(0,0,0,.6)}'
      + '.px{color:#e0e6ff;font:500 15px/1.5 Jura,sans-serif;text-align:left}.px *{box-sizing:border-box}.px p{margin:0}.px h2,.px h3,.px h4{margin:0;font-family:Orbitron,sans-serif;letter-spacing:.06em;overflow-wrap:anywhere}'
      + '.px h2{font-size:19px;color:#f5c842}.px h3{font-size:15px;color:#f5c842}.px h4{font-size:15px;color:#f0f0ff;letter-spacing:.02em}.px .dim{color:#a3abc9;font-size:14px}.px .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}'
      + '.px label.f{display:block;margin:16px 0 5px;font-weight:700;color:#cdd6ff}.px label.f small{font-size:13px;font-weight:500;color:#a3abc9}'
      + '.px input:not([type=checkbox]):not([type=file]),.px textarea,.px select{width:100%;min-height:44px;padding:10px 12px;border:1px solid rgba(255,255,255,.2);border-radius:8px;background:rgba(10,18,40,.8);color:#e0e6ff;font:inherit}.px textarea{resize:vertical}'
      + '.px button,.px a.b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 16px;border:1px solid rgba(255,255,255,.22);border-radius:10px;background:rgba(255,255,255,.06);color:#e0e6ff;font:700 14px Jura,sans-serif;text-decoration:none;cursor:pointer}'
      + '.px button.go,.px a.go{border-color:rgba(245,200,66,.55);background:rgba(245,200,66,.16);color:#f5c842}.px button.yes{border-color:#22c55e;background:#15803d;color:#fff}.px a.see{border-color:rgba(0,240,255,.5);background:rgba(0,240,255,.12);color:#7df9ff}'
      + '.px button:disabled{opacity:.5;cursor:not-allowed}.px button:hover:not(:disabled),.px a.b:hover{filter:brightness(1.2)}.px :focus-visible{outline:2px solid #00f0ff;outline-offset:2px}'
      + '.px .x{min-width:44px;margin-left:auto;padding:0}.px .pill{padding:3px 10px;border:1px solid;border-radius:999px;font-size:13px;font-weight:700;white-space:nowrap}'
      + '.px .card{margin-top:12px;padding:14px 16px;border:1px solid rgba(255,255,255,.14);border-radius:12px;background:rgba(10,18,40,.5)}.px .tick{display:flex;gap:12px;align-items:center;min-height:44px;font-weight:700}.px .tick input{width:22px;height:22px;accent-color:#f5c842;flex:none}'
      + '.px .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 14px}.px .note{margin-top:8px;color:#9cc7ff;overflow-wrap:anywhere}.px .say{min-height:1.5em;margin-top:12px;color:#f8e3a0}.px .say.bad{color:#ff9d9d}'
      + '.px .pic{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;background:#0b1226}.px .none{display:grid;place-items:center;font-size:44px}.px ol{margin:6px 0 0;padding-left:22px}.px li{overflow-wrap:anywhere}.px .words{white-space:pre-line;overflow-wrap:anywhere}'
      + '.px .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin-top:14px}.px .grid .card{margin:0;padding:12px}';
    document.head.appendChild(s);
  }
  function shut() { var o = document.getElementById('px-modal'); if (!o) return; var b = o._back; o.remove(); document.removeEventListener('keydown', keys, true); try { b && b.focus(); } catch (e) {} }
  function unsaved() { var t = document.getElementById('px-form'); return !!t && t.dataset.touched === '1'; }
  function askShut() { if (!unsaved() || confirm('Close without saving what you wrote?')) shut(); }
  function keys(e) {
    var o = document.getElementById('px-modal'); if (!o || document.getElementById('pflx-dlg-root')) return; // PFLX's own question box is on top
    if (e.key === 'Escape') { e.stopPropagation(); askShut(); }
    if (e.key !== 'Tab') return;
    var f = [].filter.call(o.querySelectorAll('button,a[href],input,select,textarea'), function (x) { return !x.disabled && x.offsetParent; }); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function modal(html, name) {
    css(); var o = document.getElementById('px-modal');
    if (!o) { o = document.createElement('div'); o.id = 'px-modal'; o.className = 'px-back'; o._back = document.activeElement; o.addEventListener('mousedown', function (e) { if (e.target === o) askShut(); }); document.body.appendChild(o); document.addEventListener('keydown', keys, true); }
    o.innerHTML = '<div class="px-box px" role="dialog" aria-modal="true" aria-label="' + esc(name) + '" tabindex="-1">' + html + '</div>';
    o.firstChild.focus(); return o.firstChild;
  }
  function head(t) { return '<div class="row"><h2>' + esc(t) + '</h2><button type="button" class="x" data-px="shut" aria-label="Close">✕</button></div>'; }
  function say(m, bad) { var e = document.querySelector('#px-modal .say'); if (e) { e.textContent = m || ''; e.className = 'say' + (bad ? ' bad' : ''); } }
  function busy(on) { document.querySelectorAll('#px-modal button').forEach(function (b) { b.disabled = on; }); }
  function picture(f) { return f.image ? '<img class="pic" src="' + esc(f.image) + '" alt="">' : '<div class="pic none" aria-hidden="true">🚀</div>'; }
  function steps(f) { return '<ol>' + String(f.steps || '').split('\n').filter(function (x) { return x.trim(); }).map(function (x) { return '<li>' + esc(x.replace(/^\s*(\d+[.)]|[-•*])\s*/, '')) + '</li>'; }).join('') + '</ol>'; }
  function places(f) { return [f.where.map ? 'Core Pathways (' + label(PATHWAYS, f.pathway) + ')' : '', f.where.mc ? 'Mission Control' : ''].filter(Boolean).join(' and '); }
  function state(i) {
    if (i.status === 'pending') return ['#f5c842', isLive(i) ? 'Live, change waiting' : 'Waiting for your host'];
    if (i.status === 'returned') return ['#7fb5ff', 'Needs a change'];
    if (i.off) return ['#ff9d9d', 'Taken down'];
    if (i.status === 'draft') return ['#a3abc9', isLive(i) ? 'Live, change not sent' : 'Draft'];
    return ['#4ade80', 'Live'];
  }

  // ── the player's side ──
  async function openMine(pathway) {
    var who = me();
    if (!who.id) { modal(head('Project X') + '<p style="margin-top:12px">Sign in to PFLX to make your own project.</p>', 'Project X'); return; }
    modal(head('Project X') + '<p class="dim" style="margin-top:12px">Loading your projects…</p>', 'Project X');
    try { mine = await read(rowKey(who.id)) || { playerId: who.id, items: {} }; } catch (e) { modal(head('Project X') + '<p style="margin:12px 0">Your projects did not load. Check your internet.</p><button type="button" class="go" data-px="mine">Try again</button>', 'Project X'); return; }
    if (document.getElementById('px-modal')) { if (pathway || !Object.keys(mine.items || {}).length) form(null, pathway); else list(); }
  }
  function list(msg) {
    var items = mine.items || {}, ids = Object.keys(items).sort(function (a, b) { return String(items[b].askedAt || '').localeCompare(String(items[a].askedAt || '')); });
    modal(head('Project X') + '<p class="dim" style="margin-top:6px">Make your own project and publish it for other players.</p><p class="say" role="status">' + esc(msg || '') + '</p>'
      + '<button type="button" class="go" data-px="new">Create a project</button>'
      + ids.map(function (id) {
        var i = items[id], f = i.sent || i.ok || {}, s = state(i);
        return '<section class="card" data-id="' + esc(id) + '"><div class="row"><h4 style="flex:1 1 180px">' + esc(f.title || 'Untitled') + '</h4><span class="pill" style="color:' + s[0] + '">' + s[1] + '</span></div>'
          + (i.note && i.status === 'returned' ? '<p class="note"><b>Your host says:</b> ' + esc(i.note) + '</p>' : '') + (i.note && i.off && i.status !== 'returned' ? '<p class="note"><b>Your host says:</b> ' + esc(i.note) + '</p>' : '')
          + (i.askOff && isLive(i) ? '<p class="note">You asked your host to take this down.</p>' : '')
          + '<div class="row" style="margin-top:12px"><button type="button" data-px="edit">' + (i.status === 'draft' ? 'Keep working' : 'Edit') + '</button>'
          + (isLive(i) && !i.askOff ? '<button type="button" data-px="askoff">Ask to take it down</button>' : '') + (!i.ok ? '<button type="button" data-px="drop">Delete</button>' : '') + '</div></section>';
      }).join(''), 'Project X');
  }
  function opts(l, v) { return l.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function form(id, pathway) {
    var i = id && mine.items[id], f = tidy((i && (i.sent || i.ok)) || { pathway: pathway, where: { map: true, mc: true } });
    edit = { id: id || 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), image: f.image, was: i ? JSON.stringify(i) : '' };
    var ai = ''; try { ai = PFLX_AI_ASSIST.toolbarHtml('px-title', 'px-what'); } catch (e) {}
    var b = modal(head(i ? 'Edit your project' : 'Create your project') + (i && i.status === 'returned' && i.note ? '<p class="note"><b>Your host says:</b> ' + esc(i.note) + '</p>' : '')
      + '<form id="px-form" novalidate><label class="f" for="px-title">Project name</label><input id="px-title" maxlength="60" value="' + esc(f.title) + '">'
      + '<label class="f" for="px-what">What is it?</label>' + ai + '<textarea id="px-what" rows="3" maxlength="600">' + esc(f.what) + '</textarea>'
      + '<label class="f" for="px-steps">What do players do? <small>One step on each line</small></label><textarea id="px-steps" rows="4" maxlength="900">' + esc(f.steps) + '</textarea>'
      + '<label class="f" for="px-learn">What will they learn? <small>You can skip this</small></label><input id="px-learn" maxlength="400" value="' + esc(f.learn) + '">'
      + '<label class="f" for="px-url">Link to your project <small>Your game, app, website, video or Nexus Studio page</small></label><input id="px-url" type="url" inputmode="url" placeholder="https://" value="' + esc(f.url) + '">'
      + '<div class="two"><div><label class="f" for="px-open">How it opens on the map</label><select id="px-open">' + opts([['in', 'Inside PFLX'], ['tab', 'In a new tab']], f.open) + '</select></div><div><label class="f" for="px-level">Level</label><select id="px-level">' + opts(LEVELS, f.level) + '</select></div></div>'
      + '<p class="dim" style="margin-top:6px">Some sites stay blank inside PFLX. If yours does, pick a new tab.</p>'
      + '<label class="f" for="px-file">Picture <small>You can skip this</small></label><input id="px-file" type="file" accept="image/png,image/jpeg,image/webp" style="min-height:44px;max-width:100%">'
      + '<fieldset style="margin:16px 0 0;padding:0;border:0;min-width:0"><legend style="padding:0;font-weight:700;color:#cdd6ff">Where it appears</legend><label class="tick"><input type="checkbox" id="px-map"' + (f.where.map ? ' checked' : '') + '>Core Pathways, as a stop on a map</label>'
      + '<div id="px-pw"><label class="f" style="margin-top:4px" for="px-pathway">Which map?</label><select id="px-pathway">' + opts(PATHWAYS, f.pathway) + '</select></div><label class="tick"><input type="checkbox" id="px-mc"' + (f.where.mc ? ' checked' : '') + '>Mission Control, as a project</label></fieldset>'
      + '<h3 style="margin-top:20px">What players will see</h3><div class="card" id="px-show" style="max-width:340px"></div><p class="say" role="status"></p>'
      + '<div class="row"><button type="submit" class="go">Send to your host</button><button type="button" data-px="draft">Save for later</button>' + (Object.keys(mine.items || {}).length ? '<button type="button" data-px="list">My projects</button>' : '') + '</div>'
      + '<p class="dim" style="margin-top:10px">' + (isLive(i) ? 'The version players see now stays up until your host approves this one.' : 'Other players see it after your host approves it.') + '</p></form>', 'Create your project');
    b.querySelector('form').addEventListener('input', function (e) { e.currentTarget.dataset.touched = '1'; show(); });
    b.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); save('pending'); });
    b.querySelector('#px-file').addEventListener('change', upload); show();
  }
  function val(id) { var e = document.getElementById(id); return e ? e.value : ''; }
  function fields() { return tidy({ title: val('px-title'), what: val('px-what'), steps: val('px-steps'), learn: val('px-learn'), url: val('px-url'), open: val('px-open'), level: val('px-level'), pathway: val('px-pathway'), image: edit.image, where: { map: document.getElementById('px-map').checked, mc: document.getElementById('px-mc').checked } }); }
  function show() {
    var f = fields(), e = document.getElementById('px-show'); document.getElementById('px-pw').hidden = !f.where.map;
    e.innerHTML = picture(f) + '<h4 style="margin-top:10px">' + esc(f.title || 'Your project') + '</h4><p class="dim">by ' + esc(me().brand) + ' · ' + label(LEVELS, f.level) + '</p><p class="words" style="margin-top:6px">' + esc(f.what) + '</p>' + (f.steps ? steps(f) : '');
  }
  async function upload(e) {
    var file = e.target.files && e.target.files[0], now = edit; if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { say('Use a PNG, JPG or WebP picture.', true); return; }
    say('Adding your picture…'); busy(true);
    try {
      var url = link(await pflxUploadBannerToStorage(await _mcDownscaleImageDataUrl(file, 1280, 720, 0.82), 'projectx')); // on failure it hands back the raw picture, which is too big for a row
      if (!url) throw new Error('not stored'); if (now !== edit) return;
      edit.image = url; show(); say('Picture added.');
    } catch (x) { console.warn('[project x] picture', x); say('That picture did not upload. Try again, or send your project without one.', true); }
    busy(false);
  }
  async function save(status) {
    var f = fields(), who = me(), id = edit.id, was = edit.was, bad = status === 'pending' ? problem(f) : (f.title ? null : ['px-title', 'Give your project a name first.']);
    if (bad) { say(bad[1], true); sfx('error'); var el = document.getElementById(bad[0]); if (el) el.focus(); return; }
    if (val('px-url').trim() && !f.url) { say('That link does not work here. It has to start with https://', true); document.getElementById('px-url').focus(); return; }
    busy(true); say('Saving…');
    try {
      mine = await change(who.id, id, function (i, row) {
        row.playerId = who.id; row.brand = who.brand; row.cohort = who.cohort;
        if (i && was && i.status === 'pending' && JSON.parse(was).status !== 'pending') was = '';
        var n = Object.assign({}, i || {}, { status: status, sent: f, askedAt: new Date().toISOString() }); if (status === 'pending') n.note = ''; return n;
      });
      sfx('success'); list(status === 'pending' ? 'Sent. Your host will look at it before other players see it.' : 'Saved. Only you can see it.');
    } catch (e) { console.warn('[project x] save', e); busy(false); say('That did not save. Check your internet and try again.', true); }
  }

  // ── publishing (host only) ──
  function pitchOf(row, id, ok, old) {
    return Object.assign({ completionCount: 0, residualPercent: 10, createdAt: new Date().toISOString() }, old || {}, {
      id: 'pp-px-' + id, projectX: true, title: ok.title, description: ok.what, steps: ok.steps, learn: ok.learn, level: ok.level, status: 'live', pathway: ok.pathway, pathwayNodeId: 'px-' + id,
      creatorId: row.playerId, creatorName: line(row.brand, 60), xcValue: ok.xc || 0, courseUrl: ok.url, openIn: ok.open, image: ok.image, updatedAt: Date.now() });
  }
  async function setPitch(row, id, ok) { // ok = null takes it off the map
    var key = 'pp-px-' + id, l = await read('projectPitches') || []; if (!Array.isArray(l)) throw new Error('projectPitches is not a list');
    var n = l.findIndex(function (x) { return x && x.id === key; });
    if (n >= 0 && l[n].creatorId !== row.playerId) throw new Error('this id belongs to another player');
    if (!ok) { if (n < 0 || l[n].status === 'offline') return; l[n] = Object.assign({}, l[n], { status: 'offline', updatedAt: Date.now() }); }
    else { var p = pitchOf(row, id, ok, l[n]); if (n < 0) l.push(p); else l[n] = p; }
    await write('projectPitches', l);
  }
  function setProject(row, id, ok) { // mcSaveData merges with the cloud copy by id and updatedAt
    try { mcLoadData(); } catch (e) {}
    var pid = 'proj-px-' + id, n = mcProjects.findIndex(function (x) { return x && x.id === pid; }), old = n < 0 ? null : mcProjects[n];
    if (!ok) { if (!old || old.status === 'inactive') return; mcProjects[n] = Object.assign({}, old, { status: 'inactive', updatedAt: Date.now() }); }
    else {
      var p = Object.assign(blank(), old || {}, { id: pid, name: ok.title, description: ok.what, link: ok.url, bannerImage: ok.image, skillLevel: ok.level, learningObjectives: ok.learn, deliverables: ok.steps,
        pathway: ok.where.map ? ok.pathway : '', pathwayNodeName: ok.where.map ? ok.title : '', pathwayNodeId: ok.where.map ? 'px-' + id : '', projectXId: id, creatorId: row.playerId, creatorName: line(row.brand, 60), updatedAt: Date.now() });
      if (!old) { p.team = [line(row.brand, 60)]; p.checkpointId = ok.checkpointId || ''; } else if (ok.checkpointId) p.checkpointId = ok.checkpointId;
      if (!old || old.status === 'inactive') p.status = 'open';
      if (old) mcProjects[n] = p; else mcProjects.push(p);
    }
    mcSaveData('projects');
    try { pflxSyncBus.publish('mc:projects', { action: old ? 'update' : 'create', project: mcProjects.find(function (x) { return x.id === pid; }) }); } catch (e) {}
    try { if (document.getElementById('mc-projects-list')) mcRenderProjects(); } catch (e) {}
  }
  function blank() { // the same fields Mission Control's own project form saves
    return { status: 'open', flpTracking: 'monitoring', subtasks: [], topics: [], budget: 0, price: 0, team: [], checkpointId: '', link: '', links: [], taskIds: [], rewardBadges: [], signatureBadgeId: '', signatureRoyaltyPaid: [], fineTaxIds: [], cohortIds: [], assignedPlayers: [], attachments: [],
      applyEnabled: false, skipCompletionApproval: false, feedforwardEnabled: false, completionApprovalAt: {}, timeframeInherit: 'global', timeframeScope: 'checkpoint', dueDate: '', embedUrl: '', lockMessage: '', bannerImage: '', createdAt: new Date().toISOString().split('T')[0],
      nodeType: 'project', coopMode: 'solo', maxPlayers: 4, sessionCode: '', dcChannelEnabled: false, xbotEnabled: false, coopPlayers: [] };
  }
  // Project X itself, as a project in Mission Control. Nothing adds it by itself: a host presses the button once.
  function entry() {
    return Object.assign(blank(), { id: ENTRY_ID, projectX: true, name: 'Project X', description: 'Make your own project and publish it. Build a game, an app, a video, a story or a challenge, then share it with every player on the Core Pathways map and here in Mission Control.',
      skillLevel: 'beginner', learningObjectives: 'Turn an idea into something other people can use. Explain it clearly. Improve it after feedback.',
      deliverables: 'A working link to your project\nA name, a picture and a short description\nClear steps for the players who try it', maxPlayers: 99, updatedAt: Date.now() });
  }
  function hasEntry() { return typeof mcProjects !== 'undefined' && mcProjects.some(function (p) { return p && p.id === ENTRY_ID; }); }

  // ── the host's side ──
  async function pull() {
    if (!isHost()) return;
    try {
      var r = await client().from('app_data').select('data').like('key', 'pflx\\_projectx\\_%'); if (!r || r.error || !Array.isArray(r.data)) return;
      rows = r.data.map(function (x) { return x.data; }).filter(function (x) { return x && x.playerId && x.items; });
      try { renderApprovalsCard(); } catch (e) {} panel(); strip();
    } catch (e) { console.warn('[project x] could not load', e); }
  }
  function all() { var o = []; rows.forEach(function (r) { Object.keys(r.items).forEach(function (id) { var i = r.items[id]; if (i && (i.status !== 'draft' || i.ok)) o.push({ row: r, id: id, i: i }); }); }); return o.sort(function (a, b) { return String(b.i.askedAt || '').localeCompare(String(a.i.askedAt || '')); }); }
  function needs(x) { return x.i.status === 'pending' || (x.i.askOff && isLive(x.i)); }
  function waiting() { return mayApprove() ? all().filter(needs) : []; }
  function homeItems() {
    return waiting().map(function (x) { return { kind: 'projectx', id: x.row.playerId + '::' + x.id, cohort: x.row.cohort, submittedAt: x.i.askedAt, brand: x.row.brand || 'Player', title: 'Project X: ' + ((x.i.sent || x.i.ok).title || 'Untitled'), sub: x.i.status === 'pending' ? 'Wants to publish to ' + places(tidy(x.i.sent)) + '.' : 'Asks you to take it down.', link: '', file: '' }; });
  }
  function strip() { // Mission Control > Approvals
    var e = document.getElementById('px-approvals'), n = waiting().length; if (!e) return; css();
    e.innerHTML = n ? '<div class="px card row" style="margin:0 0 14px;border-color:rgba(245,200,66,.4)"><span style="flex:1 1 200px;font-weight:700">' + n + ' Project X ' + (n === 1 ? 'project is' : 'projects are') + ' waiting for you.</span><button type="button" class="go" data-px="panel">Review</button></div>' : '';
  }
  var TABS = [['pending', 'Waiting'], ['returned', 'Sent back'], ['live', 'Live'], ['down', 'Taken down'], ['all', 'All']];
  function inTab(x) { return panelTab === 'all' || (panelTab === 'pending' ? needs(x) : panelTab === 'returned' ? x.i.status === 'returned' : panelTab === 'live' ? isLive(x.i) : !!x.i.off); }
  function panel() { // Mission Control > Project X
    var e = document.getElementById('px-panel'); if (!e) return; css(); var l = all().filter(inTab);
    e.innerHTML = '<div class="px">' + (!hasEntry() && mayApprove() ? '<section class="card row" style="margin:0 0 16px;border-color:rgba(245,200,66,.4)"><div style="flex:1 1 260px"><h4>Project X is not in your projects yet</h4><p class="dim">Add it so players can start their own projects from Mission Control.</p></div><button type="button" class="go" data-px="entry">See and add it</button></section>' : '')
      + '<div class="mc-subtabs">' + TABS.map(function (t) { return '<button type="button" class="mc-subtab' + (t[0] === panelTab ? ' active' : '') + '" aria-pressed="' + (t[0] === panelTab) + '" data-px="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + (l.length ? '<div class="grid">' + l.map(function (x) {
        var f = tidy(x.i.status === 'pending' ? x.i.sent : x.i.ok || x.i.sent), s = state(x.i), t = needs(x) ? (x.i.status === 'pending' ? 'Waiting for you' : 'Asks to come down') : s[1];
        return '<article class="card" data-pid="' + esc(x.row.playerId) + '" data-id="' + esc(x.id) + '">' + picture(f) + '<h4 style="margin:10px 0 4px">' + esc(f.title) + '</h4><p class="dim">by ' + esc(x.row.brand) + '</p><p class="dim">' + esc(places(f)) + '</p><div class="row" style="margin-top:10px"><span class="pill" style="color:' + (needs(x) ? '#f5c842' : s[0]) + '">' + t + '</span></div><button type="button" style="width:100%;margin-top:12px" class="' + (needs(x) ? 'go' : '') + '" data-px="review">' + (needs(x) ? 'Review' : 'Open') + '</button></article>';
      }).join('') + '</div>' : '<p class="dim" style="margin-top:14px">' + (panelTab === 'pending' ? 'Nothing is waiting. Players send projects from the Project X button on Home Base.' : 'Nothing here yet.') + '</p>') + '</div>';
  }
  async function review(pid, id, msg) {
    if (!mayApprove()) { try { pflxToast('Your access tier can’t approve this item.', 'error'); } catch (e) {} return; }
    var row; try { row = await read(rowKey(pid)); } catch (e) { try { pflxToast('The project did not load. Try again.', 'error'); } catch (x) {} return; }
    var i = row && row.items && row.items[id]; if (!i) { pull(); return; }
    var ask = i.status === 'pending', f = tidy(ask ? i.sent : i.ok || i.sent), ok = i.ok || {}, cps = '<option value="">No checkpoint</option>';
    try { cps += mcCheckpoints.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === ok.checkpointId ? ' selected' : '') + '>' + esc(c.name || c.title || c.id) + '</option>'; }).join(''); } catch (e) {}
    var b = modal(head(f.title || 'Project') + '<p class="dim">by ' + esc(row.brand) + ' · ' + label(LEVELS, f.level) + '</p>' + (ask && isLive(i) ? '<p class="note">This changes a project that is already live. The old version stays up until you approve.</p>' : '') + (i.askOff && isLive(i) ? '<p class="note">The player asks you to take this down.</p>' : '')
      + '<div style="margin-top:14px">' + picture(f) + '</div><p class="words" style="margin-top:12px">' + esc(f.what) + '</p><h3 style="margin-top:14px">What players do</h3>' + steps(f) + (f.learn ? '<h3 style="margin-top:14px">What they learn</h3><p>' + esc(f.learn) + '</p>' : '')
      + '<h3 style="margin-top:14px">Where it appears</h3><p>' + esc(places(f)) + '</p><div class="row" style="margin-top:14px"><a class="b see" id="px-see" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">Open the project</a><span class="dim" style="overflow-wrap:anywhere">' + esc(f.url) + '</span></div>'
      + (ask ? '<div class="two">' + (f.where.map ? '<div><label class="f" for="px-xc">XC for finishing it on the map</label><input id="px-xc" type="number" min="0" max="1000" step="10" value="' + (Number(ok.xc) || 0) + '"></div>' : '') + (f.where.mc ? '<div><label class="f" for="px-cp">Checkpoint in Mission Control</label><select id="px-cp">' + cps + '</select></div>' : '') + '</div>' : '')
      + '<p class="say" role="status">' + esc(msg || (ask ? 'Open the project and try it before you approve it.' : '')) + '</p><div class="row">' + (ask ? '<button type="button" class="yes" data-a="yes" disabled>Approve and publish</button><button type="button" data-a="note" data-do="back">Send back</button>' : '')
      + (isLive(i) ? '<button type="button" data-a="note" data-do="off">Take it down</button>' : '') + (i.off && !ask ? '<button type="button" class="go" data-a="up">Put it back up</button>' : '') + '</div>'
      + '<div id="px-note-box" hidden><label class="f" for="px-note"></label><textarea id="px-note" rows="3" maxlength="400"></textarea><div class="row" style="margin-top:10px"><button type="button" class="go" data-a="send"></button></div></div>', 'Review a project');
    var seen = false, mode = '';
    b.querySelector('#px-see').addEventListener('click', function () { seen = true; var y = b.querySelector('[data-a=yes]'); if (y) y.disabled = false; say(''); });
    b.addEventListener('click', async function (e) {
      var t = e.target.closest('[data-a]'); if (!t) return; var a = t.dataset.a;
      if (a === 'note') { mode = t.dataset.do; b.querySelector('#px-note-box').hidden = false; b.querySelector('#px-note-box label').textContent = mode === 'back' ? 'What should the player change?' : 'Why is it coming down? The player will read this.'; b.querySelector('[data-a=send]').textContent = mode === 'back' ? 'Send to the player' : 'Take it down'; b.querySelector('#px-note').focus(); return; }
      var note = text(val('px-note'), 400); if (a === 'send' && !note) { say('Write a short note for the player first.', true); return; }
      var xc = Math.max(0, Math.min(1000, parseInt(val('px-xc'), 10) || 0)), cp = val('px-cp'), act = a === 'send' ? mode : a;
      busy(true); say('Saving…');
      try {
        var done = await answer(pid, id, act, { shown: i.sent, xc: xc, cp: cp, note: note });
        if (!done) { review(pid, id, 'The player changed this project. Look at it again.'); pull(); return; }
        sfx('success'); shut(); try { pflxToast(act === 'yes' || act === 'up' ? 'Published to ' + places(f) + '.' : act === 'back' ? 'Sent back to the player.' : 'Taken down.', 'success'); } catch (x) {}
      } catch (x) { console.warn('[project x] answer', x); busy(false); var y = b.querySelector('[data-a=yes]'); if (y) y.disabled = !seen; say('That did not save. Check your internet and try again.', true); }
      pull();
    });
  }
  // yes, back, off, up. Gives false when the player sent something newer than what the host read.
  async function answer(pid, id, act, o) {
    if (!mayApprove()) throw new Error('hosts only');
    var row = await read(rowKey(pid)), i = row && row.items && row.items[id]; if (!i) return false;
    if ((act === 'yes' || act === 'back') && (i.status !== 'pending' || !same(i.sent, o.shown))) return false;
    var stamp = { by: me().brand, at: new Date().toISOString(), note: o.note || '' }, ok = i.ok;
    if (act === 'yes') { ok = tidy(i.sent); if (problem(ok)) return false; ok.xc = o.xc || 0; ok.checkpointId = o.cp || ''; }
    if (typeof _mcCloudPulledOnce !== 'undefined' && !_mcCloudPulledOnce) throw new Error('Mission Control is still loading'); // before its first load it refuses to save
    if (act === 'yes' || act === 'up') { await setPitch(row, id, ok.where.map ? ok : null); setProject(row, id, ok.where.mc ? ok : null); }
    if (act === 'off') { await setPitch(row, id, null); setProject(row, id, null); }
    var kept = true;
    await change(pid, id, function (n) { // the player may have saved again while this ran: keep their newer words
      if (!n) return undefined;
      var newer = !same(n.sent, i.sent); kept = true; n = Object.assign({}, n);
      if (act === 'yes') { n.ok = ok; n.off = false; n.askOff = ''; if (!newer) Object.assign(n, stamp, { status: 'approved' }); }
      if (act === 'back' && !newer) Object.assign(n, stamp, { status: 'returned' });
      if (act === 'off') Object.assign(n, stamp, { off: true, askOff: '' });
      if (act === 'up') Object.assign(n, stamp, { off: false });
      return n;
    });
    return kept;
  }
  function showEntry() {
    var p = entry();
    var b = modal(head('Add Project X') + '<p style="margin-top:10px">This adds one project to Mission Control. Every player can open it and start their own project from there.</p><div class="card"><h4>' + esc(p.name) + '</h4><p style="margin-top:6px">' + esc(p.description) + '</p><h3 style="margin-top:12px">What they learn</h3><p>' + esc(p.learningObjectives) + '</p><h3 style="margin-top:12px">What they hand in</h3>' + steps({ steps: p.deliverables }) + '</div>'
      + '<p class="say" role="status"></p><div class="row"><button type="button" class="go" data-a="add">Add to Mission Control</button></div>', 'Add Project X');
    b.querySelector('[data-a=add]').addEventListener('click', function () {
      if (!mayApprove()) return; try { mcLoadData(); } catch (e) {} if (!hasEntry()) { mcProjects.push(p); mcSaveData('projects'); } shut(); panel(); try { mcRenderProjects(); } catch (e) {} try { pflxToast('Project X is in Mission Control.', 'success'); } catch (e) {}
    });
  }

  // ── inside a Mission Control project page ──
  function mapHref(p) { return '?pathwayId=' + encodeURIComponent(p.pathway) + '&nodeId=' + encodeURIComponent(p.pathwayNodeId) + '&nodeName=' + encodeURIComponent(p.pathwayNodeName || ''); }
  function detail(p) {
    if (!p) return ''; css();
    if (p.id === ENTRY_ID) {
      var l = ppGetProjects().filter(function (x) { return x.projectXId; });
      return '<div class="px" style="margin-top:16px"><button type="button" class="go" data-px="mine">Create your project</button>' + (p.deliverables ? '<h3 style="margin-top:16px">What you hand in</h3>' + steps({ steps: p.deliverables }) : '')
        + '<h3 style="margin-top:18px">Made by players</h3>' + (l.length ? '<div class="grid">' + l.map(function (x) { return '<article class="card">' + picture({ image: link(x.bannerImage) }) + '<h4 style="margin:10px 0 4px">' + esc(x.name) + '</h4><p class="dim">by ' + esc(x.creatorName || 'a player') + '</p><button type="button" style="width:100%;margin-top:10px" data-px="open" data-id="' + esc(x.id) + '">Open</button></article>'; }).join('') + '</div>' : '<p class="dim">No player projects yet. Yours can be the first.</p>') + '</div>';
    }
    if (!p.projectXId) return '';
    var u = link(p.link);
    return '<div class="px" style="margin-top:14px"><p class="dim">Made by <b style="color:#e0e6ff">' + esc(p.creatorName || 'a player') + '</b> in Project X</p>' + (p.deliverables ? '<h3 style="margin-top:14px">What you do</h3>' + steps({ steps: p.deliverables }) : '') + (p.learningObjectives ? '<h3 style="margin-top:14px">What you learn</h3><p>' + esc(p.learningObjectives) + '</p>' : '')
      + '<div class="row" style="margin-top:16px">' + (u ? '<a class="b go" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Open the project</a>' : '') + (p.pathwayNodeId && p.pathway ? '<a class="b see" href="' + esc(mapHref(p)) + '" onclick="return pflxOpenPathwayNode(event,this)">Find it on the map</a>' : '') + '</div></div>';
  }

  // ── clicks and messages ──
  document.addEventListener('click', async function (e) {
    var t = e.target.closest && e.target.closest('[data-px]'); if (!t) return; var a = t.dataset.px, c = t.closest('[data-id]'), id = c && c.dataset.id;
    if (a === 'shut') askShut(); else if (a === 'mine') openMine(); else if (a === 'new') form(); else if (a === 'edit') form(id);
    else if (a === 'list') { if (!unsaved() || confirm('Leave without saving what you wrote?')) list(); }
    else if (a === 'draft') save('draft');
    else if (a === 'open') { try { ppNav('project-detail', { id: id }); } catch (x) {} }
    else if (a === 'tab') { panelTab = t.dataset.tab; panel(); } else if (a === 'panel') { try { mcNav('pitches'); } catch (x) {} }
    else if (a === 'entry') showEntry(); else if (a === 'review') review(c.dataset.pid, id);
    else if (a === 'drop' || a === 'askoff') {
      if (!confirm(a === 'drop' ? 'Delete this project? You can’t get it back.' : 'Ask your host to take this project down?')) return;
      busy(true);
      try { mine = await change(me().id, id, function (i) { if (!i || (a === 'drop' && i.ok)) return undefined; return a === 'drop' ? null : Object.assign({}, i, { askOff: new Date().toISOString() }); }); list(a === 'drop' ? 'Deleted.' : 'Your host will see your request.'); }
      catch (x) { busy(false); say('That did not save. Check your internet and try again.', true); }
    }
  });
  window.addEventListener('message', function (e) { // the Project X button on the Core Pathways map
    var d = e.data; try { if (typeof d === 'string' && d.indexOf('pflx_open_projectx') >= 0) d = JSON.parse(d); } catch (x) { return; }
    if (d && d.type === 'pflx_open_projectx' && !document.getElementById('px-modal')) openMine(label(PATHWAYS, d.pathway) ? d.pathway : '');
  });
  window.pflxOpenProjectX = openMine;
  window.pflxProjectX = { homeItems: homeItems, waiting: waiting, pull: pull, panel: function () { panel(); pull(); }, strip: strip, review: function (k) { var p = String(k).split('::'); review(p[0], p[1]); }, detail: detail, entry: entry, keep: ['projectX', 'projectXId', 'creatorId', 'creatorName', 'pathwayNodeId'], _test: { tidy: tidy, link: link, answer: answer } };
  setTimeout(pull, 6000); setInterval(function () { if (!document.hidden) pull(); }, 90000);
})();
