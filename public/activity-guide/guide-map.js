// Mission Control > Activity Guide. Lays the season template (map.json) over a start
// date and shows what starting that season would create, and what it would leave alone.
// Starting a season only ADDS records with new ids. It never edits or moves an existing
// one, and the start button stays off until the template's status is "ready".
(function (root) {
    'use strict';
    var MAP_URL = '/public/activity-guide/map.json';
    var DAY = 86400000;

    function addDays(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10); }
    function validDate(iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && !isNaN(Date.parse(iso + 'T00:00:00Z')); }
    function subCount(t) { return Array.isArray(t.submissions) ? t.submissions.length : 0; }

    function norm(c) { return String(c || '').trim().toLowerCase().replace(/\s+/g, ' '); }
    // Cohort names behind a list of group ids or names; a group can hold several cohorts.
    function cohortNames(list, groups) {
        return (list || []).reduce(function (out, v) {
            var g = (groups || []).filter(function (x) { return x && (x.id === v || x.name === v); })[0];
            return out.concat(g ? (g.cohorts && g.cohorts.length ? g.cohorts : [g.name]) : [v]);
        }, []).map(norm);
    }
    // Seasons that are open, or will open by themselves. Anything else is only a draft record.
    function running(seasons) {
        return (seasons || []).filter(function (s) { return s && s.startDate && s.endDate && !/^(completed|closed|archived)$/.test(s.status || ''); }).map(function (s) {
            var opens = (s.schedule || []).filter(function (e) { return e && e.to === 'active' && !e.firedAt; })[0];
            return { id: s.id, name: s.name, start: s.startDate, end: s.endDate, opens: opens ? opens.at : '', active: s.status === 'active', cohorts: s.allCohorts === false ? s.cohorts || [] : [] };
        }).filter(function (s) { return s.active || s.opens; });
    }
    // Pure: the season starts still to come, which every cohort shares.
    function sharedStarts(seasons, today) {
        return running(seasons).map(function (s) { return s.start; }).filter(function (d, i, all) { return d > today && all.indexOf(d) === i; }).sort();
    }

    // Pure: the Sunday a date's week begins on. Checkpoints run Sunday to Saturday, so a season that
    // starts on another day has a shorter first checkpoint and the rest keep to the week.
    function weekOf(iso) { return addDays(iso, -new Date(iso + 'T00:00:00Z').getUTCDay()); }

    // Pure: the next `count` season runs of the yearly rotation, from the template's calendar.
    // opens = the seasons whose letters run then: the first run has its own list, later runs have all four.
    // Season 1 always starts on the first Sunday in August. Every other season starts on the
    // first Sunday at least breakWeeks after the one before it. clash marks a run that would
    // start before the last one ends, which happens when the break is too long for the year.
    function calendar(template, count) {
        var c = template.calendar, keys = template.seasons.map(function (s) { return s.key; }), out = [], i = keys.indexOf(c.firstRun.season), start = c.firstRun.start, prev = null;
        function sunday(iso) { return addDays(iso, (7 - new Date(iso + 'T00:00:00Z').getUTCDay()) % 7); }
        while (out.length < count) {
            var s = template.seasons[i], end = addDays(weekOf(start), s.letters.length * 14 - 1);
            out.push({ season: s.key, name: s.name, start: start, end: end, opens: !prev && c.firstRun.opens || keys, clash: !!prev && start <= prev });
            prev = end; i = (i + 1) % keys.length;
            start = i ? sunday(addDays(end, Math.max(1, c.breakWeeks * 7))) : sunday(start.slice(0, 4) + '-08-01');
        }
        return out;
    }

    // Pure: (template, season key, start date or '', live records, today, cohort group) -> the season laid out.
    // overlaps: seasons this cohort would be in twice. beside: other cohorts' seasons on the same ten weeks.
    // offbeat: other cohorts' seasons this start would not line up with.
    function plan(template, seasonKey, start, live, today, cohort) {
        var season = template.seasons.filter(function (s) { return s.key === seasonKey; })[0];
        var dated = validDate(start), i, liveSeasons = live.seasons || [], liveTasks = live.tasks || [];
        var out = { season: season, start: dated ? start : '', end: dated ? addDays(weekOf(start), season.letters.length * 14 - 1) : '', checkpoints: [], projects: season.projects.length, turnIns: 0, support: 0, warnings: [], overlaps: [], beside: [], offbeat: [] };
        // One letter is one two-week checkpoint.
        for (i = 0; i < season.letters.length; i++) {
            out.checkpoints.push({
                key: season.key + '-c' + (i + 1), number: i + 1, letter: season.letters[i],
                start: !dated ? '' : i ? addDays(weekOf(start), i * 14) : start, end: dated ? addDays(weekOf(start), i * 14 + 13) : '', projects: [], turnIns: 0
            });
        }
        out.checkpoints.forEach(function (cp) {
            season.projects.forEach(function (p) {
                if (p.letters.indexOf(cp.letter) === -1) return;
                var guide = p.turnIns.filter(function (g) { return g.letter === cp.letter; });
                cp.projects.push({ project: p, turnIns: guide });
                cp.turnIns += guide.length; out.turnIns += guide.length;
            });
        });
        var copied = {};
        season.projects.forEach(function (p) { p.turnIns.forEach(function (g) { g.copySupportFrom.forEach(function (id) { copied[id] = 1; }); }); });
        out.support = Object.keys(copied).length;
        out.noCourse = season.projects.filter(function (p) { return p.course && !onMap(p.course, live.pathways); }).map(function (p) { return p.course.name; });
        if (dated) {
            if (today && start <= today) out.warnings.push('This start date is not in the future. Checkpoints already due would open at once.');
            var mine = cohort ? cohortNames([cohort.id], live.groups && live.groups.length ? live.groups : [cohort]) : [];
            running(liveSeasons).filter(function (s) { return s.start <= out.end && s.end >= start; }).forEach(function (s) {
                var theirs = cohortNames(s.cohorts, live.groups);
                var same = !theirs.length || theirs.some(function (c) { return mine.indexOf(c) !== -1; });
                (cohort && same ? out.overlaps : s.start === start ? out.beside : out.offbeat).push(s);
            });
        }
        out.kept = {
            seasons: liveSeasons.length, checkpoints: (live.checkpoints || []).length, tasks: liveTasks.length,
            submissions: liveTasks.reduce(function (n, t) { return n + subCount(t); }, 0)
        };
        return out;
    }

    // Work is copied by this list only, so submissions, completions, rewards, owners and dates never come along.
    var TASK_COPY = ['title', 'description', 'category', 'links', 'link', 'attachments', 'submitInstructions', 'allowFileUpload', 'allowLinkSubmit', 'xbotEnabled', 'coopMode', 'maxPlayers', 'peerReviewCount', 'selfEvalRequired', 'requirement'];
    var PROJECT_COPY = ['description', 'embedUrl', 'bannerImage', 'links', 'link', 'attachments', 'skillLevel', 'coopMode', 'maxPlayers', 'xbotEnabled', 'deliverables', 'learningObjectives'];
    function pick(from, keys) { var o = {}; keys.forEach(function (k) { if (from && from[k] !== undefined) o[k] = JSON.parse(JSON.stringify(from[k])); }); return o; }
    function merge(a, b) { Object.keys(b).forEach(function (k) { a[k] = b[k]; }); return a; }
    // A player's task page shows the description and links but not subtasks, so steps are written into those two.
    function numbered(steps) { return steps.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n'); }
    function withSteps(t, subs) {
        var links = (t.links || []).slice(), labels = subs.map(function (x) { return String(x.label || '').trim(); });
        subs.forEach(function (x, i) { if (x.link && !links.some(function (l) { return (l.url || l) === x.link; })) links.push({ label: labels[i].length > 80 ? labels[i].slice(0, 79).replace(/\s+\S*$/, '') + '…' : labels[i], url: x.link }); });
        // Some old descriptions already say the same steps.
        var fresh = labels.filter(function (l) { return l && String(t.description || '').indexOf(l) === -1; });
        return { description: [String(t.description || '').trim(), fresh.length ? numbered(labels) : ''].filter(Boolean).join('\n\n'), links: links, subtasks: [] };
    }
    // The template's own words, in place of the copied ones.
    function ownWords(w, links) {
        var o = { description: [w.about, numbered(w.steps), w.after, w.turnIn ? 'TURN IN ON THIS PAGE: ' + w.turnIn + '. Your host checks it. If it comes back, fix it and turn it in again.' : ''].filter(Boolean).join('\n\n'), links: w.links.map(function (k) { return { label: links[k].label, url: links[k].url }; }), link: '', attachments: [], submitInstructions: w.turnIn ? 'Turn in ' + w.turnIn + '.' : '', subtasks: [] };
        if (w.title) o.title = w.title;
        return o;
    }
    // Is this course on the Core Pathways map Mission Control last saw?
    function onMap(course, pathways) {
        return (pathways || []).some(function (p) { return p && p.id === course.pathwayId && (p.nodes || []).some(function (n) { return n && n.id === course.nodeId; }); });
    }
    // 'closed' sets the status to completed, never inactive: inactive work disappears for players.
    function opensOn(id, at, end) {
        return [{ id: 'sched-' + id, at: at, to: 'active', firedAt: null }].concat(end ? [{ id: 'sched-' + id + '-close', at: addDays(end, 1), to: 'closed', firedAt: null }] : []);
    }

    // Pure: the new records for one season on one start date, for one cohort group {id, name}.
    // Ids come from the season, date and cohort, so the same start can never be made twice.
    function runId(seasonKey, start, cohort) { return seasonKey + '-' + start.replace(/-/g, '') + '-' + String(cohort.id).replace(/^cg-(seed-)?/, '').replace(/[^A-Za-z0-9]+/g, '-'); }
    function build(template, seasonKey, start, live, cohort, by, now) {
        var r = plan(template, seasonKey, start, live, '', cohort), run = runId(seasonKey, start, cohort);
        var out = { seasons: [], checkpoints: [], projects: [], tasks: [] }, today = new Date(now).toISOString().slice(0, 10);
        function id(kind, key) { return kind + '-' + run + (key ? '-' + key.replace(/\./g, '-') : ''); }
        function find(list, x) { return x ? (list || []).filter(function (i) { return i && i.id === x; })[0] : null; }
        function at(letter) { return r.checkpoints[r.season.letters.indexOf(letter)]; }
        var seasonId = id('season'), made = {}, project = {};
        out.seasons.push({ id: seasonId, name: 'PFLX ' + r.season.name, templateItem: seasonKey, status: 'inactive', startDate: start, endDate: r.end, cohorts: [cohort.name], allCohorts: false, schedule: opensOn(seasonId, start, r.end), rewards: { badges: [], xcBonus: 0, upgrades: [], top3Bonus: 0 }, fines: [], updatedAt: now });
        r.season.projects.forEach(function (p) {
            var first = at(p.letters[0]), last = at(p.letters[p.letters.length - 1]), pid = id('proj', p.key);
            project[p.key] = merge(pick(find(live.projects, p.copyFrom), PROJECT_COPY), { skipCompletionApproval: false, id: pid, name: p.name, templateItem: p.key, status: 'planning', checkpointId: id('cp', first.key), taskIds: [], cohortIds: [cohort.id], assignedPlayers: [], rewardBadges: [], dueDate: last.end, schedule: opensOn(pid, first.start), createdAt: today, updatedAt: now });
            if (p.about) project[p.key].description = p.about;
            out.projects.push(project[p.key]);
        });
        r.checkpoints.forEach(function (cp) {
            var cid = id('cp', cp.key), taskIds = [];
            function task(key, title, source, item, pkey, course) { // helpItem names a supporting task, so a later run can recognise it
                var src = find(live.tasks, source), words = (template.wording || {})[item || source];
                var t = merge({ description: '', category: '', links: [], link: '', attachments: [], allowFileUpload: true, allowLinkSubmit: true, requirement: 'required', coopMode: 'solo', maxPlayers: 4 }, pick(src, TASK_COPY));
                merge(t, { id: id('task', key), templateItem: item, helpItem: item ? null : key, roundId: cid, projectId: project[pkey].id, status: 'open', dueDate: cp.end, cohortIds: [cohort.id], cohorts: [cohort.id], assignedTo: [], assignedPlayers: [], submissions: [], rewardBadges: [], xcReward: 0, totalXc: 0, fineTaxIds: [], checklist: [], dependsOn: [], completionMode: 'one-time', recurring: null, createdBy: by, createdAt: today, updatedAt: now });
                merge(t, words ? ownWords(words, template.links) : withSteps(t, (src && src.subtasks) || []));
                if (course && onMap(course, live.pathways)) merge(t, { pathwayId: course.pathwayId, pathwayNodeId: course.nodeId, pathwayNodeName: course.name, nodeType: 'course' });
                if (title) t.title = title;
                out.tasks.push(t); taskIds.push(t.id); project[pkey].taskIds.push(t.id);
            }
            cp.projects.forEach(function (p) {
                p.turnIns.forEach(function (g) {
                    g.copySupportFrom.forEach(function (sid, i) { if (!made[sid] && find(live.tasks, sid)) { made[sid] = 1; task(g.id + '.help' + (i + 1), '', sid, null, p.project.key); } });
                    task(g.id, cp.letter + ': ' + g.name, g.copyTurnInFrom, g.id, p.project.key, p.project.course);
                });
            });
            out.checkpoints.push({ skipCompletionApproval: false, id: cid, name: 'Checkpoint ' + cp.letter, templateItem: cp.key, seasonId: seasonId, status: 'inactive', startDate: cp.start, endDate: cp.end, schedule: opensOn(cid, cp.start, cp.end), taskIds: taskIds, projectIds: [], jobIds: [], assignedTo: [cohort.name], rewardBadges: [], xcReward: 0, fineTaxIds: [], links: [], attachments: [], createdBy: by, updatedAt: now });
        });
        return out;
    }
    // Pure: why a season cannot start yet, or '' when it can.
    function blocker(template, r, cohort, live, synced) {
        if (template.status !== 'ready') return 'The start button is off while the template is a draft.';
        if (!r.start) return 'Pick a start date.';
        if (r.warnings.length) return 'Pick a start date in the future.';
        if (!cohort) return 'Pick who it is for.';
        // pflxItemCohortsMatch shows anything tagged PlayerPool to every player.
        if (cohortNames([cohort.id], live.groups || [cohort]).concat(norm(cohort.name)).some(function (c) { return c.replace(/ /g, '') === 'playerpool'; })) return 'Work given to PlayerPool shows to every player. Pick another cohort.';
        if ((live.seasons || []).some(function (s) { return s && s.id === 'season-' + runId(r.season.key, r.start, cohort); })) return 'This season has already been created for this cohort and date.';
        if (r.overlaps.length) return 'This cohort already has a season in these weeks. Settle that one first.';
        if (r.offbeat.length) return 'This date falls inside another cohort’s ten weeks. Pick a shared start, so the weeks line up.';
        if (!synced) return 'Mission Control is still loading. Try again in a moment.';
        return '';
    }

    if (typeof module !== 'undefined' && module.exports) { module.exports = { plan: plan, build: build, blocker: blocker, sharedStarts: sharedStarts, calendar: calendar, addDays: addDays }; return; }

    var loaded = null, seasonKey = '', start = '', own = false, openKey = '', cohortId = '', asking = false, done = '';
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function day(iso) { return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
    function pill(label, color, rgb) { return '<span class="mc-pill" style="white-space:nowrap;color:' + color + ';background:rgba(' + rgb + ',0.12);">' + esc(label) + '</span>'; }
    function muted(s) { return '<div style="font-size:12px;color:rgba(255,255,255,0.55);margin-top:3px;">' + esc(s) + '</div>'; }
    function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

    function guideRow(g) {
        var steps = !g.steps.length ? '' : '<details style="margin-top:6px;"><summary style="cursor:pointer;font-size:12px;color:var(--cyan);">' + g.steps.length + ' steps</summary><ol style="margin:6px 0 0;padding-left:18px;font-size:12px;line-height:1.7;">' +
            g.steps.map(function (x) { return '<li>' + esc(x.name) + '</li>'; }).join('') + '</ol></details>';
        var w = loaded.wording[g.id];
        if (w && w.suggested) steps += '<details style="margin-top:6px;" data-guide-suggested="' + esc(g.id) + '"><summary style="cursor:pointer;font-size:12px;color:var(--cyan);">Suggested instructions</summary><div style="margin-top:6px;font-size:12px;line-height:1.7;white-space:pre-line;">' + esc(ownWords(w, loaded.links).description) + '</div></details>';
        return '<tr><td style="min-width:190px;"><strong>' + esc(g.name) + '</strong>' +
            (g.asbgvGuide.length ? muted((g.phase ? g.phase + ' · ' : '') + 'from ASBGV item' + (g.asbgvGuide.length > 1 ? 's ' : ' ') + g.asbgvGuide.join(' and ')) : '') + steps +
            '</td>' +
            '<td>' + (g.copyTurnInFrom ? pill('Copy of today’s task', '#22c55e', '34,197,94') : pill('New task', '#00f0ff', '0,240,255')) + '</td></tr>';
    }

    function checkpointCard(cp) {
        var open = openKey === cp.key;
        var rows = cp.projects.map(function (p) { return p.turnIns.map(function (g) { return guideRow(g); }).join(''); }).join('');
        return '<div class="mc-card" data-guide-checkpoint="' + esc(cp.key) + '">' +
            '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;"><div style="flex:1;min-width:200px;"><div class="mc-card-title" style="margin-bottom:0;">' + esc(cp.letter) + '</div>' +
            muted('Checkpoint ' + cp.number + ' of 5 · ' + (cp.start ? day(cp.start) + ' to ' + day(cp.end) : 'weeks ' + (cp.number * 2 - 1) + ' and ' + cp.number * 2)) + '</div>' +
            (cp.turnIns ? '<button class="mc-btn" aria-expanded="' + open + '" data-guide-toggle="' + esc(cp.key) + '">' + (open ? 'Hide work' : 'Show work') + '</button>' : pill('No turn-in yet', '#ff9f40', '255,159,64')) + '</div>' +
            '<ul style="list-style:none;margin:12px 0 0;padding:0;font-size:13px;line-height:1.5;">' + cp.projects.map(function (p) {
                return '<li style="margin-top:8px;"><strong>' + esc(p.project.name) + '</strong> <span style="color:rgba(255,255,255,0.55);">' + esc(p.project.letters.join(', ') + ' · ' + p.project.letters.length * 2 + ' weeks') + '</span>' + (p.project.note ? muted(p.project.note) : '') + '</li>';
            }).join('') + '</ul>' +
            (cp.turnIns && open ? '<div style="overflow-x:auto;margin-top:16px;"><table class="mc-table"><thead><tr><th>Work</th><th>Turn-in task</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') + '</div>';
    }

    function yearCard(runs) {
        var c = loaded.calendar, clash = runs.filter(function (x) { return x.clash; })[0];
        return '<div class="mc-card" id="mc-guide-year"><div class="mc-card-title">Year plan</div><ul style="list-style:none;margin:0;padding:0;display:flex;gap:12px 24px;flex-wrap:wrap;font-size:13px;line-height:1.5;">' +
            runs.map(function (x) { return '<li><strong>' + esc(x.name) + '</strong>' + muted(day(x.start) + ' to ' + day(x.end)) + muted('Opens ' + (x.opens.length === loaded.seasons.length ? 'all four seasons' : x.opens.map(function (k) { return loaded.seasons.filter(function (s) { return s.key === k; })[0].name; }).join(', ') + ' letters only')) + '</li>'; }).join('') + '</ul>' +
            '<div style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:12px;">Season 1 starts on the first Sunday in August. Which seasons open together is a working default, not approved yet. ' + esc('Checkpoints run Sunday to Saturday. A season that starts on another day, like ' + day(c.firstRun.start) + ', has a shorter first checkpoint. ' + (c.replaysBuilt ? '' : 'Running seasons side by side for each player is not built yet. ') + 'The ' + c.breakWeeks + '-week break between seasons is ' + (c.breakSuggested ? 'a suggestion.' : 'set.') +
            (clash ? ' The break is too long: ' + clash.name + ' would start before the last season ends.' : '')) + '</div></div>';
    }

    function effectsCard(r) {
        var li = function (items) { return '<ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.7);">' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; };
        var col = function (h, items) { return '<div style="flex:1;min-width:220px;"><div style="font-size:13px;font-weight:700;color:#e0e6ff;">' + h + '</div>' + li(items) + '</div>'; };
        var stop = r.overlaps.map(function (s) {
            return s.active ? s.name + ' is open now for this cohort. Close it first, or pick a later start.' : s.name + ' is set to open by itself for this cohort on ' + day(s.opens) + '. Turn that off first.';
        }).concat(r.offbeat.map(function (s) { return s.name + ' runs ' + day(s.start) + ' to ' + day(s.end) + '. This date starts partway through it, so the weeks would not line up.'; }), r.warnings);
        var beside = r.beside.map(function (s) { return s.name + (s.cohorts.length ? ' (' + s.cohorts.join(', ') + ')' : '') + ', on the same ten weeks'; });
        var later = r.noCourse.map(function (n) { return 'The ' + n + ' course is not on the Core Pathways map yet, so its turn-ins would have no course button.'; });
        return '<div class="mc-card" id="mc-guide-effects"><div class="mc-card-title">What starting this season would do</div><div style="display:flex;gap:24px;flex-wrap:wrap;">' +
            col('Create, as new records', ['1 season and 5 checkpoints', plural(r.projects, 'project'), plural(r.turnIns, 'turn-in task') + ', with no rewards set', plural(r.support, 'supporting task') + ', copied']) +
            col('Leave as they are', [plural(r.kept.seasons, 'season') + ' and ' + plural(r.kept.checkpoints, 'checkpoint'), plural(r.kept.tasks, 'task'), plural(r.kept.submissions, 'submission') + ', with their grades and rewards']) +
            (beside.length ? col('Run beside', beside) : '') + (stop.length || later.length ? col('Settle first', stop.concat(later)) : '') + '</div></div>';
    }

    function draw(body) {
        // These lists are Mission Control's own, in preview.html.
        /* global mcSeasons, mcTasks, mcCheckpoints, mcProjects, mcCohortGroups, mcGetPathwayCatalog, mcSaveData, _mcCloudPulledOnce, mcIsHost, activeSession */
        var live = { seasons: mcSeasons, tasks: mcTasks, checkpoints: mcCheckpoints, projects: mcProjects, groups: mcCohortGroups, pathways: mcGetPathwayCatalog() };
        var today = new Date().toISOString().slice(0, 10), shared = sharedStarts(mcSeasons, today);
        // The next five runs of the year plan. A season is offered the runs that open its letters.
        var runs = calendar(loaded, 400).filter(function (x) { return x.start > today; }).slice(0, 5);
        var starts = runs.filter(function (x) { return x.opens.indexOf(seasonKey) !== -1; }).map(function (x) { return x.start; }).concat(shared).filter(function (d, i, all) { return all.indexOf(d) === i; }).sort();
        if (!own && starts.indexOf(start) === -1) start = runs.filter(function (x) { return x.opens.indexOf(seasonKey) !== -1; })[0].start;
        var r = plan(loaded, seasonKey, start, live, today, group());
        body.innerHTML = (loaded.status === 'draft' ? '<div class="mc-card" style="border-color:rgba(245,200,66,0.35);font-size:13px;"><strong style="color:#f5c842;">Draft official PFLX template.</strong> Picking a date here saves nothing, and players see no change. ' + esc(loaded.proposed) + ' ' + esc(loaded.otherTracks[0].note) + '</div>' : '') +
            '<div class="mc-card"><div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap;"><div role="group" aria-label="Season" style="display:flex;gap:8px;flex-wrap:wrap;">' +
            loaded.seasons.map(function (s) { var on = s.key === seasonKey; return '<button class="mc-btn' + (on ? ' mc-btn-purple' : '') + '" aria-pressed="' + on + '" data-guide-season="' + esc(s.key) + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' +
            '<label style="font-size:12px;color:rgba(255,255,255,0.7);">Season start<select id="mc-guide-shared" style="display:block;margin-top:4px;background:rgba(10,18,40,0.7);border:1px solid rgba(255,255,255,0.08);color:#e0e6ff;padding:8px;border-radius:6px;">' +
                starts.map(function (d) { var x = runs.filter(function (y) { return y.start === d; })[0]; return '<option value="' + d + '"' + (!own && d === start ? ' selected' : '') + '>' + esc(day(d) + (x ? ' (' + x.name + ' run)' : '')) + '</option>'; }).join('') + '<option value=""' + (own ? ' selected' : '') + '>New start date</option></select></label>' +
            (own ? '<label style="font-size:12px;color:rgba(255,255,255,0.7);">New start date<input type="date" id="mc-guide-start" value="' + esc(start) + '" style="display:block;margin-top:4px;background:rgba(10,18,40,0.7);border:1px solid rgba(255,255,255,0.08);color:#e0e6ff;padding:8px;border-radius:6px;"></label>' : '') +
            '<div style="font-size:13px;color:rgba(255,255,255,0.7);flex:1;min-width:180px;">' + (r.start ? 'Ends ' + day(r.end) + '. ' : 'Pick a start date to fill in the calendar. ') + 'One letter is one two-week checkpoint. Cohorts running at the same time share a start date.</div></div></div>' + yearCard(runs) +
            r.checkpoints.map(function (cp) { return checkpointCard(cp); }).join('') + effectsCard(r) + startCard();
        function group() { return mcCohortGroups.filter(function (g) { return g.id === cohortId; })[0] || null; }
        function why() { return mcIsHost() ? blocker(loaded, r, group(), live, _mcCloudPulledOnce) : 'Only a host can start a season.'; }
        function startCard() {
            var stop = why(), g = group();
            return '<div class="mc-card" id="mc-guide-begin"><div class="mc-card-title">Start ' + esc(r.season.name) + '</div><div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap;">' +
                '<label style="font-size:12px;color:rgba(255,255,255,0.7);">Who it is for<select id="mc-guide-cohort" style="display:block;margin-top:4px;background:rgba(10,18,40,0.7);border:1px solid rgba(255,255,255,0.08);color:#e0e6ff;padding:8px;border-radius:6px;"><option value="">Choose a cohort</option>' +
                mcCohortGroups.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === cohortId ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join('') + '</select></label>' +
                (asking && !stop ? '<button class="mc-btn mc-btn-green" id="mc-guide-yes">Create it for ' + esc(g.name) + '</button><button class="mc-btn" id="mc-guide-no">Cancel</button>' : '<button class="mc-btn mc-btn-green" id="mc-guide-start-season"' + (stop ? ' disabled style="opacity:0.45;cursor:not-allowed;" aria-describedby="mc-guide-why"' : '') + '>Start this season</button>') +
                '</div><div id="mc-guide-why" role="status" style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:12px;">' + esc(done || (asking && !stop ? 'This adds the new records. Checkpoints open on their own dates, starting ' + day(r.start) + ', and each closes as completed the day after its deadline.' : stop)) + '</div></div>';
        }
        function begin() {
            if (why()) { asking = false; draw(body); return; }
            var by = (activeSession && activeSession.brand) || 'host', made = build(loaded, seasonKey, r.start, live, group(), by, Date.now());
            made.projects.forEach(function (x) { mcProjects.push(x); }); made.tasks.forEach(function (x) { mcTasks.push(x); });
            made.checkpoints.forEach(function (x) { mcCheckpoints.push(x); }); made.seasons.forEach(function (x) { mcSeasons.push(x); });
            ['projects', 'tasks', 'checkpoints', 'seasons'].forEach(function (t) { mcSaveData(t); });
            asking = false; done = r.season.name + ' is created and opens on ' + day(r.start) + '.'; draw(body);
        }
        function again(sel) { draw(body); var el = body.querySelector(sel); if (el) el.focus(); }
        body.querySelectorAll('[data-guide-season]').forEach(function (b) { b.onclick = function () { seasonKey = b.getAttribute('data-guide-season'); start = ''; own = false; openKey = ''; asking = false; done = ''; again('[data-guide-season="' + seasonKey + '"]'); }; });
        body.querySelectorAll('[data-guide-toggle]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-guide-toggle'); openKey = openKey === k ? '' : k; again('[data-guide-toggle="' + k + '"]'); }; });
        var input = body.querySelector('#mc-guide-start');
        if (input) input.onchange = function () { start = input.value; asking = false; done = ''; again('#mc-guide-start'); };
        var pickShared = body.querySelector('#mc-guide-shared');
        if (pickShared) pickShared.onchange = function () { start = pickShared.value; own = !pickShared.value; asking = false; done = ''; again('#mc-guide-shared'); };
        var who = body.querySelector('#mc-guide-cohort');
        who.onchange = function () { cohortId = who.value; asking = false; done = ''; again('#mc-guide-cohort'); };
        [['#mc-guide-start-season', function () { asking = true; done = ''; again('#mc-guide-yes'); }], ['#mc-guide-no', function () { asking = false; again('#mc-guide-start-season'); }], ['#mc-guide-yes', begin]].forEach(function (x) { var b = body.querySelector(x[0]); if (b) b.onclick = x[1]; });
    }

    root.mcRenderGuideMap = function () {
        var body = document.getElementById('mc-guidemap-body');
        if (!body) return;
        if (loaded) { draw(body); return; }
        body.innerHTML = '<div style="color:rgba(255,255,255,0.55);padding:24px;text-align:center;">Loading the template…</div>';
        fetch(MAP_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (m) {
            loaded = m;
            seasonKey = m.seasons[0].key;
            draw(body);
        }).catch(function (e) {
            console.warn('[guide-map] load failed', e); loaded = null;
            body.innerHTML = '<div class="mc-card" style="text-align:center;">The season template did not load. Check your connection, then press Refresh.</div>';
        });
    };
})(typeof window !== 'undefined' ? window : this);
