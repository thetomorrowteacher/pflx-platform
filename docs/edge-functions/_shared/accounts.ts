// @ts-nocheck
// Shared by the PFLX Edge Functions: who a player is comes from their account record
// (pflx_accounts), and the sign-in pass from pflx-auth says who is asking.

export async function loadAccounts(sb) {
  const out = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('pflx_accounts').select('player_id,role,claim_email').order('player_id').range(from, from + 999);
    if (error) throw new Error('accounts unavailable');
    for (const a of data || []) out[a.player_id] = { role: String(a.role || 'player').toLowerCase(), email: String(a.claim_email || '').trim().toLowerCase() };
    if (!data || data.length < 1000) return out;
  }
}

// Roster entries with the email and role of their account. An entry that has no account yet keeps
// its own email and counts as a player.
export function applyAccounts(roster, accounts) {
  return (roster || []).filter((p) => p && p.id).map((p) => {
    const a = Object.prototype.hasOwnProperty.call(accounts, p.id) ? accounts[p.id] : null;
    const role = a ? a.role : 'player';
    const q = Object.assign({}, p, { email: a ? a.email : (p.email || ''), role });
    if (role === 'player') { delete q.hostTier; q.isHost = false; }
    return q;
  });
}
export async function withAccounts(sb, roster) { return applyAccounts(roster, await loadAccounts(sb)); }

const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
let passKey = null;
function getPassKey(sb) {
  if (!passKey) passKey = (async () => {
    const { data, error } = await sb.from('pflx_auth_config').select('v').eq('k', 'sign_key').single();
    if (error || !data) throw new Error('no key');
    const raw = new Uint8Array(data.v.match(/.{2}/g).map((h) => parseInt(h, 16)));
    return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  })().catch((e) => { passKey = null; throw e; });
  return passKey;
}
// Returns { pid, exp } for a good pass, or null.
export async function readPass(sb, tok) {
  const [body, sig] = String(tok || '').split('.');
  if (!body || !sig) return null;
  const k = await getPassKey(sb);
  try {
    if (!await crypto.subtle.verify('HMAC', k, unb64u(sig), new TextEncoder().encode(body))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    // "kind" marks special tickets (phone controllers), which are never sign-in passes.
    if (!p || !p.pid || !p.exp || p.exp < Date.now() || p.kind) return null;
    return p;
  } catch { return null; }
}
