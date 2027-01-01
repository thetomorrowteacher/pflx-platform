// Mission Control > Activity Guide. Compares the Guide map (map.json) with the
// records Mission Control already holds and shows what would change.
// READ ONLY: nothing in this file may save, sync or edit a record.
(function (root) {
    'use strict';
    var MAP_URL = '/public/activity-guide/map.json';

    // Pure: (map, {projects, tasks, checkpoints}) -> what exists and what would change.
    function compare(map, live) {
        function index(list) { var o = {}; (list || []).forEach(function (r) { if (r && r.id) o[r.id] = r; }); return o; }
        var projects = index(live.projects), tasks = index(live.tasks), seasonCps = index(live.checkpoints);
        var out = { projects: [], changes: [], total: 0, ready: 0, turnedIn: 0 };
        var windows = index(map.windows), placed = {};
        map.windows.forEach(function (w) {
            var rec = seasonCps[w.id];
            if (!rec) out.changes.push({ kind: 'window', id: w.id, text: 'Create ' + w.name });
            else if (rec.name !== w.name) out.changes.push({ kind: 'window', id: w.id, text: 'Rename ' + rec.name + ' to ' + w.name.replace('Checkpoint ', '') });
        });
        map.projects.forEach(function (p) {
            var rec = projects[p.id] || null;
            if (!rec) out.changes.push({ kind: 'project', id: p.id, text: 'Create the project ' + p.name });
            var rows = p.checkpoints.map(function (c) {
                var task = tasks[c.turnInTaskId] || null, win = windows[c.windowId || p.windowId];
                [c.turnInTaskId].concat(c.supportingTaskIds).forEach(function (id) { placed[id] = win; });
                var subs = task && Array.isArray(task.submissions) ? task.submissions.length : 0;
                out.total++; out.turnedIn += subs;
                if (!task) out.changes.push({ kind: 'task', id: c.turnInTaskId, text: 'Create a turn-in for ' + p.name + ' (Guide ' + c.id.slice(2) + ')' });
                else if (task.guideCheckpointId !== c.id) out.changes.push({ kind: 'label', id: task.id, text: 'Label “' + (task.title || task.name || task.id) + '” as Guide ' + c.id.slice(2) });
                else out.ready++;
                return { cp: c, task: task, win: win, submissions: subs, state: !task ? 'missing' : (task.guideCheckpointId === c.id ? 'ready' : 'unlabelled') };
            });
            out.projects.push({ project: p, record: rec, win: windows[p.windowId], rows: rows });
        });
        Object.keys(placed).forEach(function (id) {
            var t = tasks[id], w = placed[id];
            if (t && t.roundId !== w.id) out.changes.push({ kind: 'move', id: id, text: 'Move “' + (t.title || t.name || id) + '” to ' + w.letter });
        });
        return out;
    }

    if (typeof module !== 'undefined' && module.exports) { module.exports = { compare: compare }; return; }

    var loaded = null, openId = '';
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    var STATE = {
        ready: ['Connected', '#22c55e', '34,197,94'],
        unlabelled: ['Needs its label', '#f5c842', '245,200,66'],
        missing: ['Needs a turn-in', '#ff9f40', '255,159,64']
    };
    function pill(label, color, rgb) { return '<span class="mc-pill" style="white-space:nowrap;color:' + color + ';background:rgba(' + rgb + ',0.12);">' + esc(label) + '</span>'; }
    function muted(s) { return '<div style="font-size:12px;color:rgba(255,255,255,0.55);margin-top:3px;">' + esc(s) + '</div>'; }

    function checkpointRow(r) {
        var s = STATE[r.state], c = r.cp;
        var steps = !c.steps.length ? '' : '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:12px;color:var(--cyan);">' + c.steps.length + ' steps</summary><ol style="margin:6px 0 0;padding-left:18px;font-size:12px;line-height:1.7;">' +
            c.steps.map(function (x) { return '<li>' + esc(x.name) + '</li>'; }).join('') + '</ol></details>';
        return '<tr><td style="min-width:190px;"><strong>' + esc(c.name) + '</strong>' + muted('Guide ' + c.id.slice(2) + ' · ' + c.phase + (c.guideSteps ? ' · steps ' + c.guideSteps.replace('-', ' to ') : '')) + steps +
            (c.check ? '<div style="font-size:12px;color:#f5c842;margin-top:6px;">Check: ' + esc(c.check) + '</div>' : '') + '</td>' +
            '<td style="min-width:170px;">' + (r.task ? esc(r.task.title || r.task.name) + muted(r.submissions + (r.submissions === 1 ? ' submission' : ' submissions')) : '<span style="color:rgba(255,255,255,0.55);">None yet</span>') + '</td>' +
            '<td style="white-space:nowrap;">' + esc(r.win.letter) + '</td><td>' + pill(s[0], s[1], s[2]) + '</td></tr>';
    }

    function projectCard(p) {
        var n = p.rows.length, open = openId === p.project.id;
        var state = p.record ? pill('In Mission Control', '#22c55e', '34,197,94') : pill('Not created', '#ff9f40', '255,159,64');
        return '<div class="mc-card" data-guide-project="' + esc(p.project.id) + '">' +
            '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;"><div style="flex:1;min-width:200px;"><div class="mc-card-title" style="margin-bottom:0;">' + p.project.order + '. ' + esc(p.project.name) + '</div>' +
            muted(p.win.letter + ' · ' + p.win.suggestedDates + ' (suggested)') + (n ? muted('Activity Guide ' + p.rows.map(function (r) { return r.cp.id.slice(2); }).join(', ')) : '') + (p.project.note ? muted(p.project.note) : '') + '</div>' + state +
            (n ? '<button class="mc-btn" aria-expanded="' + open + '" data-guide-toggle="' + esc(p.project.id) + '">' + (open ? 'Hide work' : 'Show work') + '</button>' : '') + '</div>' +
            (n && open ? '<div style="overflow-x:auto;margin-top:16px;"><table class="mc-table"><thead><tr><th>Work</th><th>Turn-in task</th><th>Checkpoint</th><th>Status</th></tr></thead><tbody>' + p.rows.map(checkpointRow).join('') + '</tbody></table></div>' : '') + '</div>';
    }

    function changesCard(res) {
        var groups = [['window', 'Two-week checkpoints to rename'], ['project', 'Projects to create'], ['task', 'Turn-in tasks to create'], ['label', 'Existing tasks to label'], ['move', 'Tasks to move']];
        var body = groups.map(function (g) {
            var items = res.changes.filter(function (c) { return c.kind === g[0]; });
            return items.length ? '<div style="flex:1;min-width:220px;"><div style="font-size:13px;font-weight:700;color:#e0e6ff;">' + g[1] + ' (' + items.length + ')</div><ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.7);">' +
                items.map(function (c) { return '<li>' + esc(c.text) + '</li>'; }).join('') + '</ul></div>' : '';
        }).join('');
        return '<div class="mc-card" id="mc-guide-changes"><div class="mc-card-title">What would change</div>' + (body ? '<div style="display:flex;gap:24px;flex-wrap:wrap;">' + body + '</div>' : '<div style="font-size:13px;">Nothing. Mission Control matches the map.</div>') +
            '<div style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:16px;">Submissions, grades and rewards stay as they are. Letters and dates are suggestions until they are confirmed.</div></div>';
    }

    function draw(body) {
        // mcProjects, mcTasks and mcCheckpoints are Mission Control's own lists in preview.html.
        /* global mcProjects, mcTasks, mcCheckpoints */
        var res = compare(loaded, { projects: mcProjects, tasks: mcTasks, checkpoints: mcCheckpoints });
        var made = res.projects.filter(function (p) { return p.record; }).length;
        var stat = function (v, l) { return '<div class="mc-stat-card"><div class="mc-stat-value" style="color:var(--cyan);">' + v + '</div><div class="mc-stat-label" style="color:rgba(255,255,255,0.55);">' + l + '</div></div>'; };
        body.innerHTML = (loaded.status === 'draft' ? '<div class="mc-card" style="border-color:rgba(245,200,66,0.35);font-size:13px;"><strong style="color:#f5c842;">Draft map.</strong> This page only reads. Players and classes see no change.</div>' : '') +
            '<div class="mc-stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));">' + stat(made + ' / ' + res.projects.length, 'PROJECTS CREATED') + stat(res.ready + ' / ' + res.total, 'TURN-INS CONNECTED') + stat(res.turnedIn, 'SUBMISSIONS SO FAR') + '</div>' +
            res.projects.map(projectCard).join('') + changesCard(res);
        body.querySelectorAll('[data-guide-toggle]').forEach(function (b) {
            b.onclick = function () {
                var id = b.getAttribute('data-guide-toggle'); openId = openId === id ? '' : id; draw(body);
                var again = body.querySelector('[data-guide-toggle="' + id + '"]'); if (again) again.focus();
            };
        });
    }

    root.mcRenderGuideMap = function () {
        var body = document.getElementById('mc-guidemap-body');
        if (!body) return;
        if (loaded) { draw(body); return; }
        body.innerHTML = '<div style="color:rgba(255,255,255,0.55);padding:24px;text-align:center;">Loading the map…</div>';
        fetch(MAP_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (m) {
            loaded = m;
            openId = m.openFirst || '';
            draw(body);
        }).catch(function (e) {
            console.warn('[guide-map] load failed', e); loaded = null;
            body.innerHTML = '<div class="mc-card" style="text-align:center;">The Activity Guide map did not load. Check your connection, then press Refresh.</div>';
        });
    };
})(typeof window !== 'undefined' ? window : this);
