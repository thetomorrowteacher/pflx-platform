// Swaps the hosted packages for small stand-ins, so the functions run in plain Node.
const M = {
  'jsr:@supabase/supabase-js@2': 'export const createClient = () => globalThis.__sb;',
  'npm:@supabase/supabase-js@2': 'export const createClient = () => globalThis.__sb;',
  'https://deno.land/x/denomailer@1.6.0/mod.ts': 'export class SMTPClient { async send(m) { globalThis.__mail.push(m); } async close() {} }',
};
export async function resolve(s, c, n) { return M[s] ? { url: 'data:text/javascript,' + encodeURIComponent(M[s]), shortCircuit: true } : n(s, c); }
