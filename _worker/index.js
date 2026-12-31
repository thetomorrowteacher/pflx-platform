// Cloudflare Worker for prototypeflx.com. Runs only when no static file matches the path.
// Same routes as the old vercel.json: / and brand links (/mybrand, /p/mybrand) load
// preview.html, /landing loads landing.html, /favicon.ico is the PFLX favicon.
const FRAME = { 'X-Frame-Options': 'ALLOWALL', 'Content-Security-Policy': 'frame-ancestors *' };

async function serve(env, request, path, extra) {
  const res = await env.ASSETS.fetch(new Request(new URL(path, request.url), request));
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries({ ...FRAME, ...(extra || {}) })) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    const noCache = { 'Cache-Control': 'public, max-age=0, must-revalidate' };
    if (parts.length === 0) return serve(env, request, '/preview.html', noCache);
    if (url.pathname === '/landing') return serve(env, request, '/landing.html', noCache);
    if (url.pathname === '/favicon.ico') return serve(env, request, '/public/PFLX%20Favicon%2032.png');
    const isBrand = !last.includes('.') && (parts.length === 1 || (parts.length === 2 && parts[0] === 'p'));
    if (isBrand) return serve(env, request, '/preview.html', noCache);
    return env.ASSETS.fetch(request);
  }
};
