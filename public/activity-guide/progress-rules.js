// Pausing, catching up and the X-Coin minimum for the season template. The rules and every
// number are in progress-rules.json. While its status is not "ready" nothing here locks,
// fines or credits anyone: every hook in preview.html gets the answer it would get without this file.
// Only records made from the template (templateItem or helpItem) are ever touched,
// apart from the two fine checks, skipMissed and oneFine, which cover every task once ready.
(function (root) {
    'use strict';
    var DAY = 86400000;
    function addDays(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10); }
    function day(iso) { return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
    function keyOf(x) { return (x && (x.templateItem || x.helpItem)) || ''; }
    function byId(list, id) { return (id && (list || []).filter(function (x) { return x && x.id === id; })[0]) || null; }
    function checkpointOf(item, checkpoints) { return byId(checkpoints, item.roundId || item.checkpointId); }
    // Last day a checkpoint's unfinished work stays active: the end of the next checkpoint. Each one lasts two weeks.
    function carryEnd(cp, rules) { return addDays(cp.endDate, 14 * rules.carryCheckpoints); }

    // Turn-ins in campaign order, Season 1 first: [{id, letter, season}].
    function order(map) {
        return map.seasons.reduce(function (out, s) {
            var all = s.projects.reduce(function (a, p) { return a.concat(p.turnIns); }, []);
            return out.concat(all.map(function (t, i) { return { id: t.id, letter: t.letter, season: s.name, place: s.letters.indexOf(t.letter), at: i }; })
                .sort(function (a, b) { return a.place - b.place || a.at - b.at; }));
        }, []);
    }

    // Two records from the same template item, in the same template season. A project that runs across two
    // seasons has one record in each, and both are real work. If a season is not known, they count as the same.
    function sameWork(a, b, checkpoints) {
        function season(x) { var cp = x.checkpointId ? byId(checkpoints, x.checkpointId) : x; return String((cp && cp.templateItem) || '').split('-')[0]; }
        return !!keyOf(a) && keyOf(a) === keyOf(b) && (!season(a) || !season(b) || season(a) === season(b));
    }

    // Pure: where one player is. tasks = template tasks they can see; stateOf(task) is 'open', 'submitted' or 'approved'.
    // Work that is turned in counts as done here, so a player never waits on a host's review.
    // state: on-track | carrying | catch-up | paused | waiting (paused, and the date it opens again is known). lockFrom = the first place in the order that is locked, or -1.
    function position(map, rules, tasks, checkpoints, stateOf, today) {
        var line = order(map), carrying = [], i;
        for (i = 0; i < line.length; i++) {
            var mine = tasks.filter(function (t) { return t.templateItem === line[i].id; });
            if (!mine.length || mine.some(function (t) { return stateOf(t) !== 'open'; })) continue;
            var runs = mine.map(function (t) { return checkpointOf(t, checkpoints); }).filter(function (c) { return c && c.startDate && c.endDate; });
            var begun = runs.filter(function (c) { return c.startDate <= today; });
            if (!begun.length) continue;
            var live = begun.filter(function (c) { return today <= carryEnd(c, rules); });
            if (live.length) { if (live.every(function (c) { return today > c.endDate; })) carrying.push(line[i]); continue; }
            var last = begun.map(function (c) { return carryEnd(c, rules); }).sort().pop();
            var later = tasks.some(function (t) { var c = checkpointOf(t, checkpoints); return c && c.startDate <= today && c.endDate > last && today <= c.endDate && begun.every(function (b) { return b.seasonId !== c.seasonId; }); });
            if (rules.resume === 'next-season' && later) return { state: 'catch-up', at: line[i], lockFrom: i + 1, carrying: carrying, resumesOn: '' };
            var next = runs.filter(function (c) { return c.startDate > today; }).map(function (c) { return c.startDate; }).sort()[0];
            return { state: next ? 'waiting' : 'paused', at: line[i], lockFrom: i, carrying: carrying, resumesOn: next || '' };
        }
        return { state: carrying.length ? 'carrying' : 'on-track', at: carrying[0] || null, lockFrom: -1, carrying: carrying, resumesOn: '' };
    }

    // Pure: is this template task locked at that position? A supporting task follows the last turn-in of its checkpoint.
    function locked(map, pos, task, tasks) {
        if (pos.lockFrom < 0 || !keyOf(task)) return false;
        var ids = order(map).map(function (x) { return x.id; }), at = ids.indexOf(task.templateItem);
        if (at < 0) at = Math.max.apply(null, [-1].concat(tasks.filter(function (t) { return t.roundId === task.roundId; }).map(function (t) { return ids.indexOf(t.templateItem); })));
        return at >= pos.lockFrom;
    }

    // Counts X-Coin earned (a total that only goes up) between a checkpoint's start and its deadline.
    // Writes cp.xcCount, which marks each player once, and returns the players to fine.
    // Not fined: players who joined after the count began, and everyone if the count began late.
    // A player with work waiting for review is judged once that review is done.
    function countXc(cp, players, rules, today) {
        if (!cp.startDate || !cp.endDate || today < cp.startDate) return { fine: [], changed: false };
        var changed = false, fine = [], c = cp.xcCount;
        if (today <= cp.endDate) {
            if (!c) { c = cp.xcCount = { from: today, start: {}, late: {}, result: {} }; changed = true; }
            players.forEach(function (p) {
                if (c.start[p.id] !== undefined) return;
                c.start[p.id] = p.total; changed = true;
                if (today > c.from) c.late[p.id] = true;
            });
        } else if (c && c.from <= addDays(cp.startDate, rules.xc.countStartsWithinDays)) {
            players.forEach(function (p) {
                if (c.start[p.id] === undefined || c.late[p.id] || c.result[p.id] || p.waiting) return;
                var earned = p.total - c.start[p.id], short = earned < rules.xc.minimum;
                c.result[p.id] = { earned: earned, fined: short ? rules.xc.fine : 0 }; changed = true;
                if (short) fine.push(p.id);
            });
        }
        return { fine: fine, changed: changed };
    }

    function message(pos, rules) {
        var s = pos.at.season + ', ' + pos.at.letter;
        if (pos.state === 'catch-up') return 'Finish ' + s + ' first. Turn it in and this opens.';
        return (pos.resumesOn ? 'Your campaign continues with ' + s + ' on ' + day(pos.resumesOn) + '.' : 'Your campaign is paused at ' + s + '. It opens again the next time ' + pos.at.season + ' runs.') +
            ' Until then you can keep earning X-Coin in ' + rules.sideQuests.slice(0, -1).join(', ') + ' and ' + rules.sideQuests[rules.sideQuests.length - 1] + '.';
    }

    if (typeof module !== 'undefined' && module.exports) { module.exports = { order: order, position: position, locked: locked, countXc: countXc, message: message, carryEnd: carryEnd, sameWork: sameWork, keyOf: keyOf }; return; }

    /* global mcTasks, mcCheckpoints, mcProjects, mcPlayers, mcIsHost, mcSaveData, _mcCloudPulledOnce, pflxTaskStateForPlayer, pflxPlayerCanSeeItem, pflxPlayerCohorts */
    var rules = null, map = null;
    function today() { return new Date().toISOString().slice(0, 10); }
    function ready() { return !!(rules && map && rules.status === 'ready'); }
    function own(t, pid) { return pflxTaskStateForPlayer(t, pid, true); }
    function templateTasks(player) {
        var cohorts = pflxPlayerCohorts(player);
        return mcTasks.filter(function (t) { return keyOf(t) && pflxPlayerCanSeeItem(t, player.id, cohorts); });
    }

    root.pflxProgress = {
        // null, or why this task is closed to this player for now.
        lock: function (task, player) {
            if (!ready() || !keyOf(task) || own(task, player.id) !== 'open') return null;
            var mine = templateTasks(player), pos = position(map, rules, mine, mcCheckpoints, function (t) { return own(t, player.id); }, today());
            return locked(map, pos, task, mine) ? { reason: 'paused', cpName: pos.at.letter, message: message(pos, rules) } : null;
        },
        // True while a closed checkpoint's work is still active beside the next checkpoint.
        carried: function (item) {
            if (!ready() || !keyOf(item)) return false;
            var cp = checkpointOf(item, mcCheckpoints);
            return !!(cp && cp.endDate && cp.startDate <= today() && today() <= carryEnd(cp, rules));
        },
        // True when this player finished the same work in an earlier run of the season.
        credited: function (task, pid) {
            if (!ready() || !pid || !keyOf(task)) return false;
            var k = keyOf(task), cp = checkpointOf(task, mcCheckpoints);
            return !!cp && mcTasks.some(function (t) {
                if (!t || t.id === task.id || keyOf(t) !== k) return false;
                var c = checkpointOf(t, mcCheckpoints);
                return !!c && c.startDate < cp.startDate && own(t, pid) === 'approved';
            }) && own(task, pid) === 'open';
        },
        // True when an earlier run of this project or checkpoint already paid this player.
        paidBefore: function (rec, pid) {
            if (!ready() || !keyOf(rec)) return false;
            return mcProjects.concat(mcCheckpoints).some(function (r) { return r && r.id !== rec.id && sameWork(r, rec, mcCheckpoints) && r.completionAwards && r.completionAwards[pid]; });
        },
        // True when a missed-deadline fine must not be charged (yet): turned in, still the due day, or still carried.
        skipMissed: function (item, pid) {
            if (!ready()) return false;
            return own(item, pid) !== 'open' || String(item.dueDate || '').slice(0, 10) >= today() || root.pflxProgress.carried(item);
        },
        // True when one sent-back turn-in may bring only one fine.
        oneFine: function () { return ready(); },
        sweep: function () {
            if (!ready() || !mcIsHost() || !_mcCloudPulledOnce || !root.pflxModifiers) return;
            var due = [], changed = false;
            mcCheckpoints.forEach(function (cp) {
                if (!cp || !cp.templateItem) return;
                var players = mcPlayers.filter(function (p) { return p && p.id && (p.role || 'player') === 'player' && pflxPlayerCanSeeItem(cp, p.id, pflxPlayerCohorts(p)); }).map(function (p) {
                    return { id: p.id, total: Number(p.totalXcoin) || 0, waiting: mcTasks.some(function (t) { return t && t.roundId === cp.id && own(t, p.id) === 'submitted'; }) };
                });
                var r = countXc(cp, players, rules, today());
                if (r.changed) { changed = true; cp.updatedAt = Date.now(); }
                r.fine.forEach(function (pid) { due.push([pid, cp]); });
            });
            if (changed) mcSaveData('checkpoints'); // the marks are saved before any fine is charged
            due.forEach(function (d) {
                root.pflxModifiers.applyToPlayer({ id: 'checkpoint-xc-minimum', name: 'Checkpoint X-Coin Minimum', type: 'tax', effectType: 'xc_deduct', effectValue: rules.xc.fine, duration: 'immediate', description: 'Earned less than ' + rules.xc.minimum + ' XC in ' + d[1].name + '.' },
                    d[0], { reason: 'Fine: under ' + rules.xc.minimum + ' XC in ' + d[1].name, targetType: 'checkpoint', targetId: d[1].id, source: 'progress-rules' });
            });
        }
    };
    // The edit forms rebuild a record from their own fields. Template records keep what the forms do not know.
    root.pflxKeepTemplate = function (before, after) {
        if (!keyOf(before)) return after;
        ['templateItem', 'helpItem', 'xcCount', 'completionAwards', '_missFired'].forEach(function (k) { if (after[k] === undefined && before[k] !== undefined) after[k] = before[k]; });
        return after;
    };

    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function muted(s) { return '<div style="font-size:12px;color:rgba(255,255,255,0.55);margin-top:3px;">' + esc(s) + '</div>'; }
    function pill(label) { return '<span class="mc-pill" style="white-space:nowrap;color:#ff9f40;background:rgba(255,159,64,0.12);">' + esc(label) + '</span>'; }
    function draw() {
        var body = document.getElementById('mc-progress-rules-body');
        if (!body) return;
        if (!rules) { body.innerHTML = ''; return; }
        body.innerHTML = '<div class="mc-card" id="mc-progress-rules"><div class="mc-card-title">Pausing and catching up</div>' +
            (rules.status === 'ready' ? '' : '<div style="font-size:13px;color:rgba(255,255,255,0.7);">Draft. No player is paused or fined by these rules yet.</div>') +
            '<ol style="margin:12px 0 0;padding-left:18px;font-size:13px;line-height:1.5;">' + rules.rules.map(function (r) { return '<li style="margin-top:8px;"><strong>' + esc(r.name) + '</strong>' + muted(r.detail) + '</li>'; }).join('') + '</ol>' +
            '<div style="overflow-x:auto;margin-top:16px;"><table class="mc-table"><thead><tr><th>Setting</th><th>Value</th></tr></thead><tbody>' +
            rules.suggestions.map(function (s) { return '<tr><td style="min-width:150px;"><strong>' + esc(s.name) + '</strong> ' + pill('Suggestion') + muted(s.why) + '</td><td>' + esc(s.value) + '</td></tr>'; }).join('') +
            '<tr><td style="min-width:150px;"><strong>When a paused letter opens again</strong> ' + pill('To confirm') + '</td><td>' + esc(rules.resumeChoices[rules.resume]) + '</td></tr></tbody></table></div></div>';
    }
    function get(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
    function load() {
        return get('/public/activity-guide/progress-rules.json').then(function (r) {
            if (r.status !== 'ready') { rules = r; return; }
            return get('/public/activity-guide/map.json').then(function (m) { map = m; rules = r; });
        }).catch(function (e) { console.warn('[progress-rules] load failed', e); });
    }
    var guide = root.mcRenderGuideMap;
    root.mcRenderGuideMap = function () { if (guide) guide(); if (rules) draw(); else load().then(draw); };
    load().then(function () { setTimeout(root.pflxProgress.sweep, 20000); setInterval(root.pflxProgress.sweep, 5 * 60 * 1000); });
})(typeof window !== 'undefined' ? window : this);
