// @ts-nocheck
import { layout, esc, xcChip, dark, reviewButtons, BG_SOLID_IMG, BRAND_NAME, BRAND_SITE } from "./brand.ts";
// PFLX notify logic -- pure helpers (no I/O) so they can be unit-tested in
// Node by stripping the `export` keywords. Kept free of TypeScript-only
// syntax on purpose for exactly that reason.

export const MAX_PER_PLAYER_PER_HOUR = 15;   // emails to one player in a rolling hour
export const MAX_PER_DAY = 400;              // global daily cap (Gmail free sends ~500/day)
export const INFLIGHT_MS = 90 * 1000;        // a 'pending' row younger than this is being sent
export const MAX_ATTEMPTS = 3;               // give up on one event after this many tries
export const SITE_URL = 'https://www.prototypeflx.com';

export function normalizeEmail(e) {
  return String(e || '').trim().toLowerCase();
}

export function isValidEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
}

export function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// Only short, simple identifiers are accepted from the client.
export function cleanId(v) {
  var s = String(v == null ? '' : v);
  if (!s || s.length > 120) return '';
  return /^[A-Za-z0-9._:\-]+$/.test(s) ? s : '';
}

// Roster list lives either as a bare array or as { items: [...] }.
export function itemsOf(data) {
  if (Array.isArray(data)) return data;
  return data && Array.isArray(data.items) ? data.items : [];
}

// "badge-self-directed-player" -> "Self Directed Player"
export function prettyBadgeName(id) {
  var s = String(id || '').replace(/^badge-/, '').replace(/[-_]+/g, ' ').trim();
  if (!s) return 'Digital Badge';
  return s.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
}

// Which of a player's stored copies hold this badge? Records can store
// badges as bare id strings or { id, endorsements } objects.
export function badgeHolding(records, badgeId) {
  var has = false, endorsements = 0, nameFromRecord = '';
  (records || []).forEach(function (rec) {
    if (!rec || !Array.isArray(rec.badges)) return;
    rec.badges.forEach(function (b) {
      var id = (b && typeof b === 'object') ? b.id : b;
      if (id !== badgeId) return;
      has = true;
      var n = (b && typeof b === 'object' && typeof b.endorsements === 'number') ? b.endorsements : 1;
      if (n > endorsements) endorsements = n;
      if (b && typeof b === 'object' && b.name && !nameFromRecord) nameFromRecord = String(b.name);
    });
  });
  return { has: has, endorsements: has ? Math.max(1, endorsements) : 0, nameFromRecord: nameFromRecord };
}

// Resolve what to call a badge, never trusting client-supplied text.
export function resolveBadge(catalogItems, badgeId, nameFromRecord) {
  var cat = (catalogItems || []).find(function (b) { return b && b.id === badgeId; });
  var name = (cat && cat.name) || nameFromRecord || '';
  if (!name && badgeId === 'pflx-user-cert') name = 'PFLX User Certification';
  if (!name) name = prettyBadgeName(badgeId);
  if (badgeId === 'pflx-user-cert') name = 'PFLX User Certification';
  var xc = cat && typeof cat.xc === 'number' ? cat.xc : 0;
  // Art is served by the pflx-badge-art function; only raster catalog images work in email.
  var hasArt = !!(cat && typeof cat.image === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(cat.image));
  var tier = cat && typeof cat.tier === 'string' ? cat.tier.replace(/[^A-Za-z ]/g, '').slice(0, 20) : '';
  return { name: String(name).slice(0, 120), xc: xc, hasArt: hasArt, tier: tier };
}

// Was this task actually approved for this player? Handles the per-player
// submissions[] shape and the legacy single-track shape.
export function verifyTaskApproval(task, playerId, player) {
  if (!task || !playerId) return { ok: false, reason: 'no_task' };
  var keys = {};
  keys[playerId] = 1;
  if (player) {
    if (player.brand) keys[player.brand] = 1;
    if (player.name) keys[player.name] = 1;
  }
  var subs = Array.isArray(task.submissions) ? task.submissions : [];
  var mine = subs.find(function (s) {
    return s && (keys[s.playerId] || keys[s.submittedBy] || keys[s.submittedById]);
  });
  if (mine) return mine.status === 'approved' ? { ok: true } : { ok: false, reason: 'not_approved' };
  if (task.status === 'approved') {
    var sub = task.submission || {};
    var assigned = Array.isArray(task.assignedTo) ? task.assignedTo : [];
    if (keys[sub.submittedBy] || keys[task.playerId] || assigned.indexOf(playerId) >= 0) return { ok: true };
  }
  return { ok: false, reason: 'not_approved' };
}

export function rateDecision(playerSentLastHour, globalSentLastDay) {
  if (globalSentLastDay >= MAX_PER_DAY) return { ok: false, error: 'daily_cap' };
  if (playerSentLastHour >= MAX_PER_PLAYER_PER_HOUR) return { ok: false, error: 'rate_limited' };
  return { ok: true };
}

// Decide what to do with an event_key that already has a row.
export function existingDecision(row, nowMs) {
  if (!row) return 'new';
  if (row.status === 'sent') return 'deduped';
  if (row.status === 'pending' && nowMs - new Date(row.created_at).getTime() < INFLIGHT_MS) return 'inflight';
  if ((row.attempts || 0) >= MAX_ATTEMPTS) return 'gave_up';
  return 'retry';
}

export function eventKeyTask(taskId, playerId) { return 'task:' + taskId + ':' + playerId; }
export function eventKeyCoin(playerId, badgeId, endorsements) { return 'coin:' + playerId + ':' + badgeId + ':' + endorsements; }

function openCta() { return { label: 'Open ' + BRAND_NAME, url: BRAND_SITE }; }

export function buildTaskEmail(o) {
  var name = String(o.name || 'Player').slice(0, 60);
  var title = String(o.title || 'your task').slice(0, 160);
  var xc = Number(o.xc) > 0 ? Number(o.xc) : 0;
  var subject = 'Task approved: ' + title;
  var text = 'Hi ' + name + ',\n\nYour task "' + title + '" was approved.' +
    (xc ? '\nTask reward: ' + xc.toLocaleString('en-US') + ' XC' : '') +
    '\n\nOpen ' + BRAND_NAME + ': ' + BRAND_SITE + '\n\nTo stop these emails: ' + o.unsubUrl + '\n\n- ' + BRAND_NAME;
  var body = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" ' +
    dark('#0a1020', BG_SOLID_IMG) + 'border:1px solid #566a9e;border-radius:14px;padding:18px 20px;font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;">' +
    '<div style="font-size:11px;letter-spacing:2.2px;text-transform:uppercase;color:#6f7aa3;margin-bottom:6px;">Approved task</div>' +
    '<div style="font-size:19px;line-height:26px;font-weight:800;color:#38a0ff;">' + esc(title) + '</div></td></tr></table>' +
    (xc ? '<div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>' + xcChip(xc, 'task reward') : '');
  var html = layout({
    title: subject, preheader: 'Your task "' + title + '" was approved' + (xc ? ' - +' + xc.toLocaleString('en-US') + ' XC' : '') + '.',
    tag: 'Task approved', tagColor: '#1fc27f',
    heading: 'Nice work, ' + esc(name) + '.',
    lead: 'A host just approved your submission. Keep the momentum going.',
    bodyHtml: body, cta: openCta(), unsubUrl: o.unsubUrl,
  });
  return { subject: subject, text: text, html: html };
}

export function buildCoinEmail(o) {
  var name = String(o.name || 'Player').slice(0, 60);
  var coin = String(o.badgeName || 'Digital Badge').slice(0, 120);
  var xc = Number(o.xc) > 0 ? Number(o.xc) : 0;
  var many = Number(o.endorsements) > 1;
  var subject = 'You earned a digital badge: ' + coin;
  var text = 'Hi ' + name + ',\n\nYou earned a digital badge: ' + coin + (many ? ' (x' + o.endorsements + ')' : '') + '.' +
    (xc ? '\nBadge value: ' + xc.toLocaleString('en-US') + ' XC' : '') +
    '\n\nOpen ' + BRAND_NAME + ': ' + BRAND_SITE + '\n\nTo stop these emails: ' + o.unsubUrl + '\n\n- ' + BRAND_NAME;
  var art = '';
  if (o.artUrl) {
    art = '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 20px"><tr>' +
      '<td align="center" ' + dark('#0a1020', BG_SOLID_IMG) + 'border:2px solid #00b8d9;border-radius:26px;padding:10px;">' +
      '<img class="art" src="' + esc(o.artUrl) + '" width="164" height="164" alt="' + esc(coin) + '" ' +
      'style="display:block;width:164px;height:164px;border:0;border-radius:18px;object-fit:cover;background:#0a1020;"></td></tr></table>';
  }
  var tier = o.tier ? '<div style="font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#8b5cf6;margin-bottom:6px;">' + esc(o.tier) + ' badge</div>' : '';
  var body = art + tier +
    '<div style="font-family:\'Arial Black\',\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:24px;line-height:30px;font-weight:900;color:#38a0ff;">' + esc(coin) +
    (many ? ' <span style="color:#00b8d9;">&times;' + esc(o.endorsements) + '</span>' : '') + '</div>' +
    (xc ? '<div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>' + xcChip(xc, 'badge value') : '');
  var html = layout({
    title: subject, preheader: 'You earned the ' + coin + ' badge' + (xc ? ' - worth ' + xc.toLocaleString('en-US') + ' XC' : '') + '.',
    tag: 'New digital badge', tagColor: '#d98f00',
    heading: 'You earned a badge, ' + esc(name) + '!',
    lead: 'It is in your inventory now and shows on your portfolio.',
    bodyHtml: body, cta: openCta(), unsubUrl: o.unsubUrl,
  });
  return { subject: subject, text: text, html: html };
}

// ───────────────────────── SUBMISSION EMAILS (v285) ─────────────────────────
// A player's submission triggers (a) a receipt to the player and (b) an alert to every host who can review it.

export function eventKeySubReceipt(subId) { return 'subrcpt:' + subId; }
export function eventKeySubHost(subId, hostId) { return 'subhost:' + subId + ':' + hostId; }

// Find the submission the browser says was made, in the stored task (never trust client text).
export function verifySubmission(task, playerId, subId) {
  if (!task || !playerId || !subId) return { ok: false, reason: 'no_task' };
  var subs = Array.isArray(task.submissions) ? task.submissions : [];
  var sub = subs.find(function (s) {
    return s && s.id === subId && (s.playerId === playerId || s.submittedById === playerId || s.submittedBy === playerId);
  });
  if (!sub) return { ok: false, reason: 'no_submission' };
  return { ok: true, sub: sub, pending: (sub.status || 'pending') === 'pending' };
}

function hostTierOf(p) {
  if (!p) return '';
  var t = String(p.hostTier || '').toLowerCase();
  if (t === 'cohost') return 'instructor';
  if (t === 'master' || t === 'admin' || t === 'instructor' || t === 'guest') return t;
  var r = String(p.role || '').toLowerCase();
  if (r === 'admin') return 'master';
  if (r === 'host') return 'admin';
  if (r === 'instructor' || r === 'teacher') return 'instructor';
  return '';
}

// Which hosts can review this task? Mirrors the Console's access tiers:
//  - Master / Admin hosts: always.
//  - Instructor / Guest hosts: only when their assigned scope covers it (task, its project, its checkpoint, or the
//    player's cohort). A scoped host with NO scope assigned is skipped (the Console is permissive there; email is not).
// Never the submitter. Needs a valid email. Returns [{ id, email, name, tier }].
export function resolveReviewers(roster, task, player) {
  var out = [], seen = {};
  var norm = function (x) { return String(x || '').toLowerCase().trim(); };
  var cohort = norm((player && player.cohort) || (task && task.cohort) || '');
  var taskId = task && task.id != null ? String(task.id) : '';
  var projectId = task && task.projectId != null ? String(task.projectId) : '';
  var cpId = task ? String(task.checkpointId != null ? task.checkpointId : (task.roundId != null ? task.roundId : '')) : '';
  (roster || []).forEach(function (h) {
    if (!h || (player && h.id === player.id)) return;
    var tier = hostTierOf(h);
    if (!tier) return;
    var email = normalizeEmail(h.email);
    if (!isValidEmail(email) || seen[email]) return;
    var ok = false;
    if (tier === 'master' || tier === 'admin') ok = true;
    else {
      var scope = [];
      if (Array.isArray(h.managedScope)) h.managedScope.forEach(function (e) { if (e && e.type && e.id != null) scope.push({ type: String(e.type), id: String(e.id) }); });
      if (h.managedProjectId) scope.push({ type: 'project', id: String(h.managedProjectId) });
      var bySc = scope.some(function (e) {
        return (e.type === 'task' && e.id === taskId) || (e.type === 'project' && projectId && e.id === projectId) || (e.type === 'checkpoint' && cpId && e.id === cpId);
      });
      var byCohort = cohort && Array.isArray(h.managedCohorts) && h.managedCohorts.some(function (c) { return norm(c) === cohort; });
      ok = bySc || byCohort;
    }
    if (!ok) return;
    seen[email] = 1;
    out.push({ id: h.id, email: email, name: h.brandName || h.brand || h.name || 'Host', tier: tier });
  });
  return out;
}

// Task title + player + date -> default submission name. Tokens: {task} {player} {date}. Matches the Console.
export function submissionNameFrom(template, taskTitle, player, whenIso) {
  var t = String(template || '').trim() || '{task} - {player}';
  var d = String(whenIso || '').slice(0, 10);
  return t.replace(/\{task\}/gi, String(taskTitle || '')).replace(/\{player\}/gi, String(player || '')).replace(/\{date\}/gi, d)
    .replace(/[\/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
}

var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtWhen(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  var h = d.getUTCHours(), m = d.getUTCMinutes();
  var ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear() + ' at ' + h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap + ' UTC';
}

export function receiptCode(subId) {
  var digits = String(subId || '').replace(/\D/g, '');
  var n = digits ? Number(digits.slice(-13)) : 0;
  var code = n ? n.toString(36).toUpperCase().slice(-6) : String(subId || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-6);
  return 'PFLX-' + (code || '000000');
}

function safeUrl(u) {
  var s = String(u == null ? '' : u).trim();
  return /^https?:\/\//i.test(s) ? s : '';
}
function isImageName(n) { return /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(String(n || '')); }
function hostOf(u) { var m = String(u).match(/^https?:\/\/([^\/?#]+)/i); return m ? m[1].replace(/^www\./, '') : 'link'; }

var ROW_LABEL = 'font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#6f7aa3;padding:10px 0 2px;';
var ROW_VAL = 'font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;font-weight:700;color:#38a0ff;padding:0 0 8px;word-break:break-word;';
function row(label, valueHtml) {
  return '<tr><td align="left" style="' + ROW_LABEL + '">' + esc(label) + '</td></tr><tr><td align="left" style="' + ROW_VAL + '">' + valueHtml + '</td></tr>';
}
function panel(rowsHtml) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" ' + dark('#0a1020', BG_SOLID_IMG) +
    'border:1px solid #566a9e;border-radius:14px;padding:12px 20px 6px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' + rowsHtml + '</table></td></tr></table>';
}
function evidenceHtml(o) {
  var parts = [];
  var fu = safeUrl(o.fileUrl), lk = safeUrl(o.link);
  if (fu) parts.push('<a href="' + esc(fu) + '" target="_blank" style="color:#00b8d9;text-decoration:underline;">' + esc(o.fileName || 'Open file') + '</a>');
  else if (o.fileName) parts.push(esc(o.fileName));
  if (lk) parts.push('<a href="' + esc(lk) + '" target="_blank" style="color:#00b8d9;text-decoration:underline;">Open link (' + esc(hostOf(lk)) + ')</a>');
  return parts.join('<br>');
}
function thumbHtml(o) {
  var fu = safeUrl(o.fileUrl);
  if (!fu || !isImageName(o.fileName || fu)) return '';
  return '<div style="height:16px;line-height:16px;font-size:0;">&nbsp;</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;width:100%;max-width:440px;"><tr><td ' + dark('#0a1020', BG_SOLID_IMG) +
    'border:1px solid #566a9e;border-radius:12px;padding:6px;"><a href="' + esc(fu) + '" target="_blank" style="text-decoration:none;"><img src="' + esc(fu) + '" width="428" alt="' + esc(o.fileName || 'Submitted image') +
    '" style="display:block;width:100%;max-width:428px;height:auto;border:0;border-radius:8px;"></a></td></tr></table>';
}
function openCta2() { return { label: 'Open ' + BRAND_NAME, url: BRAND_SITE }; }

// o: { name, taskTitle, subName, description, fileName, fileUrl, link, xc, whenIso, subId, unsubUrl, resubmitted }
export function buildReceiptEmail(o) {
  var name = String(o.name || 'Player').slice(0, 60);
  var taskTitle = String(o.taskTitle || 'your task').slice(0, 160);
  var subName = String(o.subName || taskTitle).slice(0, 120);
  var xc = Number(o.xc) > 0 ? Number(o.xc) : 0;
  var code = receiptCode(o.subId);
  var when = fmtWhen(o.whenIso);
  var subject = 'Receipt ' + code + ': we got your submission';
  var text = 'Hi ' + name + ',\n\nWe received your submission.\n\nReceipt: ' + code + '\nTask: ' + taskTitle + '\nSubmission: ' + subName +
    (o.fileName ? '\nFile: ' + o.fileName : '') + (safeUrl(o.link) ? '\nLink: ' + safeUrl(o.link) : '') + (when ? '\nSubmitted: ' + when : '') +
    (xc ? '\nReward when approved: ' + xc.toLocaleString('en-US') + ' XC' : '') +
    '\n\nA host will review it. You will get another email when it is approved or if changes are needed.\n\nOpen ' + BRAND_NAME + ': ' + BRAND_SITE +
    '\n\nTo stop these emails: ' + o.unsubUrl + '\n\n- ' + BRAND_NAME;
  var rows = row('Receipt', esc(code)) + row('Task', esc(taskTitle)) + row('Submission', esc(subName));
  var ev = evidenceHtml(o);
  if (ev) rows += row('Evidence', ev);
  if (when) rows += row('Submitted', esc(when));
  var body = panel(rows) + thumbHtml(o) + (xc ? '<div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>' + xcChip(xc, 'reward when approved') : '');
  var html = layout({
    title: subject, preheader: 'Receipt ' + code + ' - your submission for "' + taskTitle + '" is in.',
    tag: o.resubmitted ? 'Resubmission received' : 'Submission received', tagColor: '#00b8d9',
    heading: 'Got it, ' + esc(name) + '.',
    lead: 'Your work is in. A host will review it and you will hear back by email.',
    bodyHtml: body, cta: openCta2(), unsubUrl: o.unsubUrl,
  });
  return { subject: subject, text: text, html: html };
}

// o adds: { hostName, playerName, cohort, urls: { view, approve, deny } }
export function buildHostSubmissionEmail(o) {
  var player = String(o.playerName || 'A player').slice(0, 60);
  var taskTitle = String(o.taskTitle || 'a task').slice(0, 160);
  var subName = String(o.subName || taskTitle).slice(0, 120);
  var xc = Number(o.xc) > 0 ? Number(o.xc) : 0;
  var when = fmtWhen(o.whenIso);
  var desc = String(o.description || '').trim();
  if (desc.length > 320) desc = desc.slice(0, 317) + '...';
  var subject = (o.resubmitted ? 'Resubmitted: ' : 'New submission: ') + subName + ' (' + player + ')';
  var text = player + (o.realName ? ' (' + o.realName + ')' : '') + ' ' + (o.resubmitted ? 'resubmitted' : 'submitted') + ' work for "' + taskTitle + '".\n\nSubmission: ' + subName +
    (desc ? '\nNotes: ' + desc : '') + (o.fileName ? '\nFile: ' + o.fileName : '') + (safeUrl(o.fileUrl) ? '\nFile link: ' + safeUrl(o.fileUrl) : '') +
    (safeUrl(o.link) ? '\nLink: ' + safeUrl(o.link) : '') + (when ? '\nSubmitted: ' + when : '') + (xc ? '\nReward on approval: ' + xc.toLocaleString('en-US') + ' XC' : '') +
    '\n\nView: ' + o.urls.view + '\nApprove: ' + o.urls.approve + '\nDeny (with comment): ' + o.urls.deny + '\n\nApprove and Deny open PFLX so you can confirm; nothing happens until you do.\n\nTo stop these emails: ' + o.unsubUrl + '\n\n- ' + BRAND_NAME;
  var rows = row('Player', esc(player) + (o.realName ? ' <span style="color:#7f8fc4;font-weight:400;">(' + esc(o.realName) + ')</span>' : '') + (o.cohort ? ' <span style="color:#7f8fc4;font-weight:400;">&middot; ' + esc(o.cohort) + '</span>' : '')) +
    row('Task', esc(taskTitle)) + row('Submission', esc(subName));
  if (desc) rows += row('Notes', '<span style="font-weight:400;color:#7f8fc4;">' + esc(desc) + '</span>');
  var ev = evidenceHtml(o);
  if (ev) rows += row('Evidence', ev);
  if (when) rows += row('Submitted', esc(when));
  var body = panel(rows) + thumbHtml(o) + (xc ? '<div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>' + xcChip(xc, 'reward on approval') : '') +
    '<div style="height:24px;line-height:24px;font-size:0;">&nbsp;</div>' + reviewButtons(o.urls.view, o.urls.approve, o.urls.deny) +
    '<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>' +
    '<div style="font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:12px;line-height:19px;color:#6f7aa3;">Approve and Deny open PFLX so you can confirm. Deny lets you leave a comment for the player.</div>';
  var html = layout({
    title: subject, preheader: player + ' ' + (o.resubmitted ? 'resubmitted' : 'submitted') + ' "' + subName + '" for ' + taskTitle + '.',
    tag: o.resubmitted ? 'Resubmission to review' : 'New submission', tagColor: '#8b5cf6',
    heading: esc(player) + (o.resubmitted ? ' resubmitted.' : ' turned work in.'),
    lead: 'It is waiting for your review.',
    bodyHtml: body, cta: null, unsubUrl: o.unsubUrl,
    footLine: 'You get this because you can review ' + (o.cohort ? o.cohort + ' ' : '') + 'submissions in ' + BRAND_NAME + '.',
  });
  return { subject: subject, text: text, html: html };
}
