// PFLX: swaps a PFLX sign-in pass for a 1-hour database session.
//   POST {token}                      -> {ok, dbToken, dbExp, player:{id, role}}
// And answers the two things the claim screens need before anyone is signed in:
//   POST {action:'lookup', email|name} -> {ok, match:'none'|'open'|'claimed', id?}   (id only for an email)
//   POST {action:'profile', ticket}    -> {ok, player:{id, name, brand, cohort}}      (ticket = emailed code was right)
// The pass is the one pflx-auth issues (HMAC, key in the private pflx_auth_config table).
// The session is a standard JWT the database checks itself. It carries pflx_id and pflx_role, read from
// the private accounts table, so a page can't choose its own role.
// Setting PFLX_DB_SIGNING_JWK: the private ES256 key (JWK, with its "kid") that is also imported
// under JWT Signing Keys. Until it is set this answers not_ready and apps carry on as before.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { withAccounts, readPass } from '../_shared/accounts.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const SITE = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(SITE, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const LIFE = 3600;

const enc = new TextEncoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let dbKey: Promise<{ key: CryptoKey; kid: string } | null> | null = null;
function getDbKey() {
  if (!Deno.env.get('PFLX_DB_SIGNING_JWK')) return Promise.resolve(null);
  if (!dbKey) dbKey = (async () => {
    const raw = Deno.env.get('PFLX_DB_SIGNING_JWK');
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (j.kty !== 'EC' || j.crv !== 'P-256' || !j.d || !j.kid) throw new Error('bad signing key');
    const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    return { key, kid: String(j.kid) };
  })().catch((e) => { dbKey = null; throw e; });
  return dbKey;
}
// The database expects "sub" to be a UUID, and PFLX ids are not, so make a stable one from the id.
async function uuidFor(pid: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('pflx:' + pid))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x80; h[8] = (h[8] & 0x3f) | 0x80;
  const x = Array.from(h).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
async function roster(): Promise<any[]> {
  const { data, error } = await sb.from('app_data').select('data').eq('key', 'pflx_mc_players').maybeSingle();
  if (error || !data) throw new Error('no roster');
  const d = (data as any).data;
  const all = Array.isArray(d) ? d : (d && Array.isArray(d.items) ? d.items : []);
  return all.filter((p: any) => p && p.id && String(p.deleted) !== 'true');
}
// A whole class can share one address, so this only stops someone trying names by the hundred.
const LOOKUPS = 150, WINDOW = 15 * 60 * 1000;
async function tooMany(req: Request) {
  const k = 'lookup:' + ((req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown');
  const { data } = await sb.from('pflx_auth_attempts').select('fails,first_at').eq('k', k).maybeSingle();
  const fresh = !data || Date.now() - new Date(data.first_at).getTime() > WINDOW;
  if (!fresh && data!.fails >= LOOKUPS) return true;
  await sb.from('pflx_auth_attempts').upsert({ k, fails: fresh ? 1 : data!.fails + 1, first_at: fresh ? new Date().toISOString() : data!.first_at });
  return false;
}
async function lookup(req: Request, b: any) {
  const email = norm(b.email), name = norm(b.name);
  if (!email && !name) return json({ ok: false, error: 'bad_input' }, 400);
  if (await tooMany(req)) return json({ ok: false, error: 'too_many_attempts' }, 429);
  const all = email ? await withAccounts(sb, await roster()) : await roster();
  const p = email ? all.find((x: any) => norm(x.email) === email) : all.find((x: any) => norm(x.name) === name);
  if (!p) return json({ ok: true, match: 'none' });
  let claimed = p.claimed === true;
  if (!claimed) {
    const { data } = await sb.from('app_data').select('data').eq('key', 'pflx_player_' + p.id).maybeSingle();
    claimed = (data as any)?.data?.claimed === true;
  }
  return json({ ok: true, match: claimed ? 'claimed' : 'open', ...(email ? { id: p.id } : {}) });
}
async function profile(b: any) {
  const t = String(b.ticket || '');
  if (!/^[0-9a-f]{64}$/.test(t)) return json({ ok: false, error: 'bad_ticket' }, 400);
  const h = hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
  const { data } = await sb.from('pflx_claim_codes').select('player_id,verified_at,ticket_used').eq('ticket_hash', h).limit(1);
  const row: any = data && data[0];
  if (!row || row.ticket_used || !row.verified_at || Date.now() - new Date(row.verified_at).getTime() > LIFE * 1000) return json({ ok: false, error: 'expired' }, 410);
  const p = (await roster()).find((x) => String(x.id) === String(row.player_id));
  if (!p) return json({ ok: false, error: 'no_player' }, 404);
  return json({ ok: true, player: { id: p.id, name: p.name || '', brand: p.brand || p.brandName || '', cohort: p.cohort || '' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  let b: any; try { b = await req.json(); } catch { return json({ ok: false, error: 'bad_json' }, 400); }
  try {
    if (b?.action === 'lookup') return await lookup(req, b);
    if (b?.action === 'profile') return await profile(b);
    const k = await getDbKey();
    if (!k) return json({ ok: false, error: 'not_ready' });
    const pass = await readPass(sb, b?.token);
    if (!pass) return json({ ok: false, error: 'invalid_token' }, 401);
    const { data, error } = await sb.rpc('pflx_auth_player', { p_id: pass.pid });
    if (error) return json({ ok: false, error: 'server_error' }, 500);
    const p = Array.isArray(data) ? data[0] : data;
    if (!p || !p.id) return json({ ok: false, error: 'no_player' }, 401);
    const role = String(p.role || 'player').toLowerCase();
    const now = Math.floor(Date.now() / 1000);
    const exp = Math.min(now + LIFE, Math.floor(pass.exp / 1000));
    const head = b64u(enc.encode(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: k.kid })));
    const claims = b64u(enc.encode(JSON.stringify({
      iss: SITE + '/auth/v1', aud: 'authenticated', role: 'authenticated', sub: await uuidFor(String(p.id)),
      iat: now, exp, pflx_id: String(p.id), pflx_role: role, pflx_brand: String(p.brand || ''),
    })));
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.key, enc.encode(head + '.' + claims)));
    return json({ ok: true, dbToken: head + '.' + claims + '.' + b64u(sig), dbExp: exp * 1000, player: { id: p.id, role } });
  } catch {
    return json({ ok: false, error: 'server_error' }, 500);
  }
});
