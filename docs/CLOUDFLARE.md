# Cloudflare hosting

This repo deploys to the Cloudflare Worker **pflx-platform** through Workers Builds. Every push to main runs `npx wrangler deploy` with no build step.

- Config: `wrangler.jsonc`, `_worker/index.js` (rewrites and headers when no file matches), `_headers`, `.assetsignore` (files never uploaded; each file must be under 25 MiB).
- Preview address: https://pflx-platform.prototypeflx.workers.dev
- Vercel still serves production until the prototypeflx.com DNS move is tested. Keep `vercel.json` and the Cloudflare files in step.
