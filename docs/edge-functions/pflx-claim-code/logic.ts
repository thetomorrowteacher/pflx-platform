// @ts-nocheck
import { layout, esc, dark, BG_SOLID_IMG, BRAND_NAME, BRAND_SITE } from "./brand.ts";
// PFLX claim-code logic -- pure helpers (no I/O) so they can be unit-tested
// in Node by stripping the `export` keywords. Kept free of TypeScript-only
// syntax on purpose for exactly that reason.

export const CODE_TTL_MS = 10 * 60 * 1000;        // a code is good for 10 minutes
export const MAX_ATTEMPTS = 5;                    // wrong guesses before the code locks
export const RESEND_COOLDOWN_MS = 45 * 1000;      // min gap between sends to one email
export const WINDOW_MS = 15 * 60 * 1000;          // rate-limit window
export const MAX_SENDS_PER_WINDOW = 3;            // sends per email per window

export function normalizeEmail(e) {
  return String(e || '').trim().toLowerCase();
}

export function isValidEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
}

// ej*****@asdubai.org -- enough for the player to recognise their own inbox.
export function maskEmail(e) {
  const s = normalizeEmail(e);
  const at = s.indexOf('@');
  if (at < 1) return '';
  const local = s.slice(0, at);
  const domain = s.slice(at);
  const keep = Math.min(2, Math.max(1, local.length - 1));
  return local.slice(0, keep) + '*****' + domain;
}

// rand32: an unsigned 32-bit integer from crypto.getRandomValues.
export function generateCode(rand32) {
  return String(Number(rand32) % 10000).padStart(4, '0');
}

export async function hashCode(code, salt, email) {
  const data = new TextEncoder().encode(String(salt) + ':' + normalizeEmail(email) + ':' + String(code));
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

export function timingSafeEqual(a, b) {
  const x = String(a), y = String(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

// recentCreatedAtMs: createdAt (ms) of this email's codes, any order.
export function rateLimitDecision(recentCreatedAtMs, now) {
  const inWindow = (recentCreatedAtMs || []).filter(function (t) { return now - t < WINDOW_MS; });
  if (inWindow.length) {
    const newest = Math.max.apply(null, inWindow);
    if (now - newest < RESEND_COOLDOWN_MS) {
      return { ok: false, error: 'cooldown', retryAfterSec: Math.ceil((RESEND_COOLDOWN_MS - (now - newest)) / 1000) };
    }
  }
  if (inWindow.length >= MAX_SENDS_PER_WINDOW) return { ok: false, error: 'too_many' };
  return { ok: true };
}

// Find the roster entry that owns this email (optionally pinned to a player id).
export function findRosterMatch(items, email, playerId) {
  const k = normalizeEmail(email);
  if (!k || !Array.isArray(items)) return null;
  const hits = items.filter(function (p) { return p && normalizeEmail(p.email) === k; });
  if (playerId) {
    const pinned = hits.find(function (p) { return p.id === playerId; });
    return pinned || null;
  }
  return hits[0] || null;
}

// row: { used, attempts, expires_at_ms }. Says whether a guess may be checked.
export function attemptDecision(row, now) {
  if (!row || row.used) return 'expired';
  if (now > row.expires_at_ms) return 'expired';
  if ((row.attempts || 0) >= MAX_ATTEMPTS) return 'locked';
  return 'check';
}

// Branded claim-code email (v284). code: 4 digits (already validated by the caller).
export function buildClaimEmail(name, code) {
  var safeName = String(name || 'Player').replace(/[<>&"']/g, '').slice(0, 60);
  var digits = String(code).replace(/\D/g, '').slice(0, 4).split('');
  var boxes = '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr>' +
    digits.map(function (d) {
      return '<td align="center" ' + dark('#0a1020', BG_SOLID_IMG) + 'width:58px;height:70px;border:2px solid #00b8d9;border-radius:14px;' +
        'font-family:\'Arial Black\',\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:38px;line-height:70px;font-weight:900;color:#38a0ff;">' + d + '</td>' +
        '<td width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>';
    }).join('') + '</tr></table>';
  var body = boxes + '<div style="height:20px;line-height:20px;font-size:0;">&nbsp;</div>' +
    '<div style="font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:14px;line-height:22px;color:#7f8fc4;">This code expires in <b style="color:#38a0ff;">10 minutes</b>. ' +
    'After you enter it you will choose your own new PIN.</div>' +
    '<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>' +
    '<div style="font-family:\'Helvetica Neue\',Helvetica,Arial,sans-serif;font-size:12px;line-height:19px;color:#6f7aa3;">Did not ask for this? You can safely ignore this email.</div>';
  var subject = 'Your ' + BRAND_NAME + ' claim code: ' + code;
  var html = layout({
    title: subject, preheader: 'Your claim code is ' + code + '. It expires in 10 minutes.',
    tag: 'Claim your account', tagColor: '#00b8d9',
    heading: 'Hi ' + esc(safeName) + ', here is your code.',
    lead: 'Enter this code to prove the account is yours.',
    bodyHtml: body, cta: null, unsubUrl: '',
    footNote: '',
  });
  var text = 'Hi ' + safeName + ',\n\nYour ' + BRAND_NAME + ' account claim code is ' + code + '\n\nIt expires in 10 minutes. After you enter it you will be asked to choose your own new PIN.\n\nIf you did not request this, you can ignore this email.\n\n- ' + BRAND_NAME;
  return { subject: subject, text: text, html: html };
}
