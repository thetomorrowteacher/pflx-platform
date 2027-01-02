/* X-Bot Brain: search and browse every PFLX word, and give X-Bot the exact meaning when a player asks.
   Data: brain.json, built by scripts/xbot-brain/build.mjs. Nothing here saves or sends anything.
   window.pflxBrain: ready(), find(text), context(question), answer(question), open(word). */
(function () {
  'use strict';
  var URL_ = 'public/xbot-brain/brain.json', data = null, loading = null, byId = {}, names = [], MAX = 40, shown = MAX;
  var WORD = { the: 1, a: 1, an: 1, of: 1, 'is': 1, are: 1, to: 1, 'in': 1, 'for': 1, and: 1, my: 1, i: 1, me: 1, what: 1, whats: 1, how: 1, 'do': 1, 'does': 1, mean: 1, means: 1, meaning: 1, define: 1, explain: 1, tell: 1, about: 1, word: 1, it: 1, you: 1, can: 1, please: 1, on: 1, with: 1 };
  // Everyday words that are also terms. They only count when the whole question is that word.
  var COMMON = { says: 1, thinks: 1, feels: 1, style: 1, test: 1, define: 1, level: 1, badge: 1, badges: 1, studio: 1, studios: 1, client: 1, player: 1, letter: 1, fine: 1, primary: 1, premium: 1, exclusive: 1, signature: 1, feedback: 1, robot: 1, fonts: 1, privacy: 1, balance: 1, credit: 1, problem: 1, solution: 1, submit: 1, approved: 1, kindness: 1, chapter: 1, panel: 1 };
  function norm(s) { return String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/'/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function one(w) { return w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1') : w; }
  function stem(s) { return norm(s).split(' ').map(one).join(' '); }
  Object.keys(COMMON).forEach(function (w) { COMMON[stem(w)] = 1; });
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function isHost() { try { return !!(window.pflxPlayerAI && window.pflxPlayerAI.isHostSession()); } catch (e) { return false; } }
  function open_(t) { return t.status === 'live' || isHost(); }
  function el(id) { return document.getElementById(id); }

  function ready() {
    if (data) return Promise.resolve(data);
    if (loading) return loading;
    return loading = fetch(URL_, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('brain ' + r.status); return r.json(); }).then(function (d) {
      if (!d || d.format !== 'pflx.brain.v1') throw new Error('brain format');
      byId = {}; names = [];
      d.terms.forEach(function (t) {
        byId[t.id] = t; t._n = [t.term].concat(t.aliases || []).map(stem); t._d = stem([t.def].concat(t.steps || [], t.examples || [], t.kind === 'fact' ? [] : t.choices || []).join(' '));
        if (t.kind !== 'fact' && t.kind !== 'fix' && t.kind !== 'question' && t.kind !== 'help') t._n.forEach(function (n, i) { names.push({ n: n, t: t, main: !i }); });
      });
      names.sort(function (a, b) { return b.n.length - a.n.length || b.main - a.main; });
      data = d; return d;
    }).catch(function (e) { loading = null; throw e; });
  }

  /* ---------- search ---------- */
  function score(t, q, words) {
    var s = 0;
    for (var i = 0; i < t._n.length; i++) { var n = t._n[i], v = n === q ? 100 : n.indexOf(q) === 0 ? 70 : (' ' + n + ' ').indexOf(' ' + q) >= 0 ? 55 : 0; if (i && v) v -= 5; if (v > s) s = v; }
    var hay = ' ' + t._n.join(' ') + ' ', all = true, pts = 0;
    words.forEach(function (w) { if (hay.indexOf(' ' + w) >= 0) pts += 12; else if ((' ' + t._d).indexOf(' ' + w) >= 0) pts += 4; else all = false; });
    if (all && words.length) s = Math.max(s, 15 + Math.min(30, pts));
    return s && (t.choices) ? s - 6 : s;
  }
  function find(text, list) {
    if (!data) return [];
    var q = stem(text), words = q.split(' ').filter(function (w) { return w && !WORD[w]; });
    if (words.length) q = words.join(' ');
    if (!q) return [];
    return (list || data.terms.filter(open_)).map(function (t) { return { t: t, s: score(t, q, words) }; }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s || a.t._n[0].length - b.t._n[0].length; }).map(function (x) { return x.t; });
  }
  /* Terms the question names word for word, longest name first. */
  function named(question) {
    if (!data) return [];
    var full = stem(question), hay = ' ' + full + ' ', bare = full.split(' ').filter(function (w) { return !WORD[w]; }).join(' '), out = [], took = [];
    names.forEach(function (x) {
      if (!open_(x.t) || out.indexOf(x.t) >= 0) return;
      var exact = x.n === bare || x.n === full;
      if (!exact) {
        if (x.n.length < 3 || COMMON[x.n] || WORD[x.n] || hay.indexOf(' ' + x.n + ' ') < 0) return;
        if (took.some(function (n) { return n !== x.n && (' ' + n + ' ').indexOf(' ' + x.n + ' ') >= 0; })) return;
      }
      out.push(x.t); took.push(x.n);
    });
    return out;
  }
  function line(t) { return t.term + ': ' + t.def + (t.steps && t.kind !== 'question' ? '\nSteps: ' + t.steps.map(function (s, i) { return (i + 1) + '. ' + s; }).join('  ') : '') + (t.examples ? '\nFor example: ' + t.examples.slice(0, 3).join(', ') : ''); }
  function place(t) {
    var m = (t.modules || [])[0], p = (t.projects || [])[0];
    var P = p && data.projects.filter(function (x) { return x.key === p; })[0], M = m && data.modules.filter(function (x) { return x.id === m; })[0];
    return M && (M.status === 'live' || isHost()) ? M.name : P ? P.name : t.org ? 'ASBGV' : (t.sources && t.sources[0] && t.sources[0].type === 'guide') ? 'Activity Guide' : 'PFLX';
  }
  /* For the AI. Quiz questions stay out, so X-Bot does not hand out module answers. */
  function context(question) {
    var a = named(question).slice(0, 6), b = find(question).filter(function (t) { return t.kind !== 'fact' && a.indexOf(t) < 0; }).slice(0, 8 - a.length);
    var all = a.concat(b); if (!all.length) return '';
    return '\n— from "PFLX Brain" (official word list. If another passage says something different, use this one) —\n' + all.map(function (t) { return line(t) + ' [' + place(t) + ']'; }).join('\n') + '\n';
  }
  /* A plain answer with no AI. Empty when the question does not name a term. */
  function answer(question) {
    var a = named(question); if (!a.length) return '';
    var n = a[0]._n, same = a.filter(function (t) { return t._n.some(function (x) { return n.indexOf(x) >= 0; }); }).slice(0, 3);
    return same.map(function (t) { return line(t) + (same.length > 1 ? '\n(' + place(t) + ')' : ''); }).join('\n\n');
  }

  /* ---------- the Brain tab ---------- */
  var ui = { q: '', w: '', open: {} };
  function options() {
    var sel = function (v) { return ui.w === v ? ' selected' : ''; }, o = '<option value="">All words</option><option value="pflx"' + sel('pflx') + '>PFLX basics</option>', host = isHost();
    data.checkpoints.map(function (c) { return c.season; }).filter(function (s, i, a) { return a.indexOf(s) === i; }).forEach(function (s, i) {
      o += '<optgroup label="Season ' + (i + 1) + '">';
      data.checkpoints.filter(function (c) { return c.season === s; }).forEach(function (c) {
        var ps = c.projects.map(function (k) { return data.projects.filter(function (p) { return p.key === k; })[0].name; }).join(' + ');
        // Checkpoint numbers and letters come from the season template. Players see them once it is live.
        if (host || data.season.status === 'live') o += '<option value="c:' + c.key + '"' + sel('c:' + c.key) + '>Checkpoint ' + c.number + ' (' + esc(c.letter) + '): ' + esc(ps) + '</option>';
      });
      if (!host && data.season.status !== 'live') data.projects.filter(function (p) { return p.season === s; }).forEach(function (p) { if (data.terms.some(function (t) { return open_(t) && (t.projects || []).indexOf(p.key) >= 0; })) o += '<option value="p:' + p.key + '"' + sel('p:' + p.key) + '>' + esc(p.name) + '</option>'; });
      o += '</optgroup>';
    });
    var pw = []; data.modules.forEach(function (m) { if (pw.indexOf(m.pathway) < 0) pw.push(m.pathway); });
    pw.sort().forEach(function (p) {
      o += '<optgroup label="' + esc(p) + '"><option value="w:' + esc(p) + '"' + sel('w:' + p) + '>All ' + esc(p) + ' words</option>';
      data.modules.filter(function (m) { return m.pathway === p && (host || m.status === 'live'); }).forEach(function (m) { o += '<option value="m:' + esc(m.id) + '"' + sel('m:' + m.id) + '>' + esc(m.name) + (m.status === 'live' ? '' : ' (draft)') + '</option>'; });
      o += '</optgroup>';
    });
    return o;
  }
  function inPlace(t) {
    var w = ui.w, k = w.slice(2);
    if (!w) return true;
    if (w === 'pflx') return !(t.modules || t.projects);
    if (w[0] === 'c') return (t.checkpoints || []).indexOf(k) >= 0;
    if (w[0] === 'p') return (t.projects || []).indexOf(k) >= 0;
    if (w[0] === 'w') return (t.pathways || []).indexOf(k) >= 0;
    return (t.modules || []).indexOf(k) >= 0;
  }
  var ORDER = { term: 0, process: 1, tool: 2, question: 3, help: 4, fix: 5, fact: 6 };
  function list() {
    var l = data.terms.filter(function (t) { return open_(t) && inPlace(t); });
    if (ui.q.trim()) return find(ui.q, l);
    return l.slice().sort(function (a, b) { return ORDER[a.kind] - ORDER[b.kind] || a.term.localeCompare(b.term); });
  }
  function mix(t) { return t.choices.map(function (c, i) { return { c: c, right: i === 0, k: (t.id.length * 7 + i * (t.def.length + 3)) % 11 }; }).sort(function (a, b) { return a.k - b.k; }); }
  function card(t) {
    var more = '', on = ui.open[t.id] !== undefined;
    if (on) {
      if (t.choices) more = '<div class="xbr-pick">' + mix(t).map(function (c) { return '<button type="button" class="xbot-quick-btn" data-br-pick="' + esc(t.id) + '" data-right="' + (c.right ? 1 : 0) + '">' + esc(c.c) + '</button>'; }).join('') + '</div><div class="xbr-note" role="status"></div>';
      if (t.steps) more += '<ol>' + t.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
      if (t.ask) more += '<p>Ask yourself: ' + esc(t.ask) + '</p>';
      if (t.examples) more += '<p>Examples: ' + esc(t.examples.join(', ')) + '</p>';
      (t.see || []).map(function (i) { return byId[i]; }).filter(open_).slice(0, 3).forEach(function (s) { more += '<p>In ' + esc(place(s)) + ': ' + esc(s.def) + '</p>'; });
      more += '<div class="xbr-foot"><span>' + esc(place(t)) + (t.org ? ' · ASBGV only' : '') + (t.status === 'live' ? '' : ' · Draft, hosts only') + '</span>' + (t.choices ? '' : '<button type="button" class="xbot-quick-btn" data-br-ask="' + esc(t.id) + '">Ask X-Bot more</button>') + '</div>';
    }
    return '<div class="xbr-card"><button type="button" class="xbr-head" data-br-open="' + esc(t.id) + '" aria-expanded="' + on + '"><b>' + esc(t.term) + '</b><span>' + (t.choices ? 'Tap to answer' : esc(t.kind === 'process' && t.steps && t.def.split('. ').length > 2 ? t.steps.length + ' steps' : t.def)) + '</span></button>' + (on ? '<div class="xbr-more">' + more + '</div>' : '') + '</div>';
  }
  function draw() {
    var box = el('xbr-list'); if (!box || !data) return;
    var l = list(), part = l.slice(0, shown);
    el('xbr-count').textContent = l.length + (l.length === 1 ? ' result' : ' results');
    box.innerHTML = l.length ? part.map(card).join('') + (l.length > shown ? '<button type="button" class="xbot-quick-btn" data-br-next>Show more</button>' : '')
      : '<p class="xbr-empty">No match' + (ui.w ? ' here' : '') + '. Try a shorter word.</p>' + (ui.w ? '<button type="button" class="xbot-quick-btn" data-br-all>Search all words</button>' : '');
  }
  function render() {
    var root = el('xbot-brain-root'); if (!root) return;
    root.innerHTML = '<div class="xbr-title">BRAIN</div><div class="xbr-sub">Every PFLX word in one place. Search, or pick a project or module.</div>'
      + '<label class="xbr-label" for="xbr-q">Search</label><input type="search" id="xbr-q" class="xbr-in" placeholder="Try: empathy map" autocomplete="off">'
      + '<label class="xbr-label" for="xbr-w">Show</label><select id="xbr-w" class="xbr-in">' + options() + '</select>'
      + '<div id="xbr-count" class="xbr-sub" role="status"></div><div id="xbr-list"></div>';
    el('xbr-q').value = ui.q; draw();
  }
  function show() {
    var root = el('xbot-brain-root'); if (!root) return;
    if (data) { render(); return; }
    root.innerHTML = '<div class="xbr-sub" role="status">Loading the Brain…</div>';
    ready().then(render, function () { root.innerHTML = '<p class="xbr-empty">The Brain did not load. Check your internet.</p><button type="button" class="xbot-quick-btn" data-br-retry>Try again</button>'; });
  }
  function ask(t) {
    window.switchXBotMode('chat');
    var i = el('xbot-chat-input'); if (!i) return;
    i.value = 'Tell me more about "' + t.term + '" and give me an example.'; i.focus();   // fills the box. The player sends it.
  }
  document.addEventListener('input', function (e) {
    if (e.target.id === 'xbr-q') { ui.q = e.target.value; shown = MAX; draw(); }
  });
  document.addEventListener('change', function (e) { if (e.target.id === 'xbr-w') { ui.w = e.target.value; shown = MAX; draw(); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#xbot-brain-root button'); if (!b) return;
    var d = b.dataset, id;
    if (d.brOpen !== undefined) { id = d.brOpen; if (ui.open[id] !== undefined) delete ui.open[id]; else ui.open[id] = 1; draw(); var h = el('xbr-list').querySelector('[data-br-open="' + id + '"]'); if (h) h.focus({ preventScroll: true }); }
    else if (d.brAsk) ask(byId[d.brAsk]);
    else if (d.brPick) {
      var right = d.right === '1', note = b.closest('.xbr-more').querySelector('.xbr-note');
      b.classList.add(right ? 'xbr-yes' : 'xbr-no'); note.textContent = right ? 'Yes! That is the best answer.' : 'Not that one. Try again.';
    }
    else if (d.brNext !== undefined) { shown += MAX; draw(); }
    else if (d.brAll !== undefined) { ui.w = ''; el('xbr-w').value = ''; draw(); }
    else if (d.brRetry !== undefined) show();
  });
  window.pflxBrain = { ready: ready, find: find, context: context, answer: answer, show: show, open: function (w) { ui.q = w || ''; ui.w = ''; shown = MAX; window.switchXBotMode('brain'); } };
})();
