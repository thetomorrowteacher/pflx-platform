// Mission Control > Activity Guide. Lays the season template (map.json) over a start
// date and shows what starting that season would create, and what it would leave alone.
// READ ONLY: nothing in this file may save, sync or edit a record.
(function (root) {
    'use strict';
    var MAP_URL = '/public/activity-guide/map.json';
    var DAY = 86400000;

    function addDays(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10); }
    function validDate(iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && !isNaN(Date.parse(iso + 'T00:00:00Z')); }
    function subCount(t) { return Array.isArray(t.submissions) ? t.submissions.length : 0; }

    // Pure: (template, season key, start date or '', live records, today) -> the season laid out.
    function plan(template, seasonKey, start, live, today) {
        var season = template.seasons.filter(function (s) { return s.key === seasonKey; })[0];
        var dated = validDate(start), i, liveSeasons = live.seasons || [], liveTasks = live.tasks || [];
        var out = { season: season, start: dated ? start : '', end: dated ? addDays(start, season.letters.length * 7 - 1) : '', checkpoints: [], projects: season.projects.length, turnIns: 0, support: 0, warnings: [], overlaps: [] };
        for (i = 0; i < season.letters.length; i += 2) {
            out.checkpoints.push({
                key: season.key + '-c' + (i / 2 + 1), number: i / 2 + 1, letters: season.letters.slice(i, i + 2), weeks: [i + 1, i + 2],
                start: dated ? addDays(start, i * 7) : '', end: dated ? addDays(start, i * 7 + 13) : '', projects: []
            });
        }
        out.checkpoints.forEach(function (cp) {
            season.projects.forEach(function (p) {
                var weeks = p.weeks.filter(function (w) { return cp.weeks.indexOf(w) !== -1; });
                if (!weeks.length) return;
                var guide = p.turnIns.filter(function (g) { return cp.weeks.indexOf(g.week) !== -1; });
                out.turnIns += guide.length;
                cp.projects.push({ project: p, letters: weeks.map(function (w) { return season.letters[w - 1]; }), turnIns: guide });
            });
            cp.turnIns = cp.projects.reduce(function (n, p) { return n + p.turnIns.length; }, 0);
        });
        var copied = {};
        season.projects.forEach(function (p) { p.turnIns.forEach(function (g) { g.copySupportFrom.forEach(function (id) { copied[id] = 1; }); }); });
        out.support = Object.keys(copied).length;
        if (dated) {
            if (today && start <= today) out.warnings.push('This start date is not in the future. Checkpoints already due would open at once.');
            out.overlaps = liveSeasons.filter(function (s) {
                return s && s.startDate && s.endDate && s.startDate <= out.end && s.endDate >= start && !/^(completed|closed|archived)$/.test(s.status || '');
            }).map(function (s) {
                var opens = (s.schedule || []).filter(function (e) { return e && e.to === 'active' && !e.firedAt; })[0];
                return { id: s.id, name: s.name, opens: opens ? opens.at : '', active: s.status === 'active' };
            });
        }
        out.kept = {
            seasons: liveSeasons.length, checkpoints: (live.checkpoints || []).length, tasks: liveTasks.length,
            submissions: liveTasks.reduce(function (n, t) { return n + subCount(t); }, 0)
        };
        return out;
    }

    if (typeof module !== 'undefined' && module.exports) { module.exports = { plan: plan, addDays: addDays }; return; }

    var loaded = null, seasonKey = '', starts = {}, openKey = '';
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function day(iso) { return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
    function pill(label, color, rgb) { return '<span class="mc-pill" style="white-space:nowrap;color:' + color + ';background:rgba(' + rgb + ',0.12);">' + esc(label) + '</span>'; }
    function muted(s) { return '<div style="font-size:12px;color:rgba(255,255,255,0.55);margin-top:3px;">' + esc(s) + '</div>'; }
    function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

    function guideRow(g, letter) {
        var steps = !g.steps.length ? '' : '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:12px;color:var(--cyan);">' + g.steps.length + ' steps</summary><ol style="margin:6px 0 0;padding-left:18px;font-size:12px;line-height:1.7;">' +
            g.steps.map(function (x) { return '<li>' + esc(x.name) + '</li>'; }).join('') + '</ol></details>';
        return '<tr><td style="white-space:nowrap;">' + esc(letter) + '</td><td style="min-width:190px;"><strong>' + esc(g.name) + '</strong>' +
            muted(g.phase + ' · from ASBGV item ' + g.asbgvGuide) + steps +
            '</td>' +
            '<td>' + (g.undecided ? pill('Not settled', '#f5c842', '245,200,66') : g.copyTurnInFrom ? pill('Copy of today’s task', '#22c55e', '34,197,94') : pill('New task', '#00f0ff', '0,240,255')) + '</td></tr>';
    }

    function checkpointCard(cp, season) {
        var open = openKey === cp.key, notes = {};
        var rows = cp.projects.map(function (p) { return p.turnIns.map(function (g) { if (g.undecided) notes[g.undecided] = 1; return guideRow(g, season.letters[g.week - 1]); }).join(''); }).join('');
        return '<div class="mc-card" data-guide-checkpoint="' + esc(cp.key) + '">' +
            '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;"><div style="flex:1;min-width:200px;"><div class="mc-card-title" style="margin-bottom:0;">' + esc(cp.letters.join(' + ')) + '</div>' +
            muted('Checkpoint ' + cp.number + ' of 5 · ' + (cp.start ? day(cp.start) + ' to ' + day(cp.end) : 'weeks ' + cp.weeks.join(' and '))) + '</div>' +
            (cp.turnIns ? '<button class="mc-btn" aria-expanded="' + open + '" data-guide-toggle="' + esc(cp.key) + '">' + (open ? 'Hide work' : 'Show work') + '</button>' : pill('No turn-in yet', '#ff9f40', '255,159,64')) + '</div>' +
            '<ul style="list-style:none;margin:12px 0 0;padding:0;font-size:13px;line-height:1.5;">' + cp.projects.map(function (p) {
                return '<li style="margin-top:8px;"><strong>' + esc(p.project.name) + '</strong> <span style="color:rgba(255,255,255,0.55);">' + esc(p.letters.join(', ')) + '</span>' + (p.project.note ? muted(p.project.note) : '') + '</li>';
            }).join('') + '</ul>' +
            (cp.turnIns && open ? '<div style="overflow-x:auto;margin-top:16px;"><table class="mc-table"><thead><tr><th>Week</th><th>Work</th><th>Turn-in task</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + Object.keys(notes).map(muted).join('') : '') + '</div>';
    }

    function effectsCard(r) {
        var li = function (items) { return '<ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.7);">' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; };
        var col = function (h, items) { return '<div style="flex:1;min-width:220px;"><div style="font-size:13px;font-weight:700;color:#e0e6ff;">' + h + '</div>' + li(items) + '</div>'; };
        var stop = r.overlaps.map(function (s) {
            return s.active ? s.name + ' is open now and overlaps. Close it first, or pick a later date.' : s.name + ' overlaps' + (s.opens ? ' and is set to open by itself on ' + day(s.opens) + '. Turn that off first.' : '. Leave it closed.');
        }).concat(r.warnings);
        return '<div class="mc-card" id="mc-guide-effects"><div class="mc-card-title">What starting this season would do</div><div style="display:flex;gap:24px;flex-wrap:wrap;">' +
            col('Create, as new records', ['1 season and 5 checkpoints', plural(r.projects, 'project'), plural(r.turnIns, 'turn-in task'), plural(r.support, 'supporting task') + ', copied']) +
            col('Leave as they are', [plural(r.kept.seasons, 'season') + ' and ' + plural(r.kept.checkpoints, 'checkpoint'), plural(r.kept.tasks, 'task'), plural(r.kept.submissions, 'submission') + ', with their grades and rewards']) +
            (stop.length ? col('Settle first', stop) : '') + '</div></div>';
    }

    function draw(body) {
        // These lists are Mission Control's own, in preview.html.
        /* global mcSeasons, mcTasks, mcCheckpoints */
        var start = starts[seasonKey] || '';
        var r = plan(loaded, seasonKey, start, { seasons: mcSeasons, tasks: mcTasks, checkpoints: mcCheckpoints }, new Date().toISOString().slice(0, 10));
        body.innerHTML = (loaded.status === 'draft' ? '<div class="mc-card" style="border-color:rgba(245,200,66,0.35);font-size:13px;"><strong style="color:#f5c842;">Draft official PFLX template.</strong> This page only reads. Picking a date here saves nothing, and players see no change. ' + esc(loaded.otherTracks[0].note) + '</div>' : '') +
            '<div class="mc-card"><div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap;"><div role="group" aria-label="Season" style="display:flex;gap:8px;">' +
            loaded.seasons.map(function (s) { var on = s.key === seasonKey; return '<button class="mc-btn' + (on ? ' mc-btn-purple' : '') + '" aria-pressed="' + on + '" data-guide-season="' + esc(s.key) + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' +
            '<label style="font-size:12px;color:rgba(255,255,255,0.7);">Start date<input type="date" id="mc-guide-start" value="' + esc(start) + '" style="display:block;margin-top:4px;background:rgba(10,18,40,0.7);border:1px solid rgba(255,255,255,0.08);color:#e0e6ff;padding:8px;border-radius:6px;"></label>' +
            '<div style="font-size:13px;color:rgba(255,255,255,0.7);flex:1;min-width:180px;">' + (r.start ? 'Ends ' + day(r.end) + '. ' : 'Pick a start date to fill in the calendar. ') + 'One letter is one week.</div></div></div>' +
            r.checkpoints.map(function (cp) { return checkpointCard(cp, r.season); }).join('') + effectsCard(r);
        function again(sel) { draw(body); var el = body.querySelector(sel); if (el) el.focus(); }
        body.querySelectorAll('[data-guide-season]').forEach(function (b) { b.onclick = function () { seasonKey = b.getAttribute('data-guide-season'); openKey = ''; again('[data-guide-season="' + seasonKey + '"]'); }; });
        body.querySelectorAll('[data-guide-toggle]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-guide-toggle'); openKey = openKey === k ? '' : k; again('[data-guide-toggle="' + k + '"]'); }; });
        var input = body.querySelector('#mc-guide-start');
        input.onchange = function () { starts[seasonKey] = input.value; again('#mc-guide-start'); };
    }

    root.mcRenderGuideMap = function () {
        var body = document.getElementById('mc-guidemap-body');
        if (!body) return;
        if (loaded) { draw(body); return; }
        body.innerHTML = '<div style="color:rgba(255,255,255,0.55);padding:24px;text-align:center;">Loading the template…</div>';
        fetch(MAP_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (m) {
            loaded = m;
            seasonKey = m.seasons[0].key;
            m.seasons.forEach(function (s) { starts[s.key] = s.exampleStart || ''; });
            draw(body);
        }).catch(function (e) {
            console.warn('[guide-map] load failed', e); loaded = null;
            body.innerHTML = '<div class="mc-card" style="text-align:center;">The season template did not load. Check your connection, then press Refresh.</div>';
        });
    };
})(typeof window !== 'undefined' ? window : this);
