# CenPaya

CenPaya is a CEMAC-focused commerce and fintech application.

## Technology
- React 18, TypeScript, Vite and React Router
- Supabase Postgres: **the only application database**
- Supabase Auth: **the only identity provider**
- Supabase Edge Functions for server-side workflows
- Optional Cloudflare Workers for edge transport, media, scheduled tasks and integrations; they must use Supabase for persistent application data
- Cloudflare R2/KV may be used for object/cache infrastructure, not as a second relational database

## Repository layout
- `src/`, `public/`: frontend application and static assets.
- `supabase/`: Supabase CLI config, migrations and Edge Functions.
- `workers/`: Cloudflare edge utilities. The legacy D1 utility in `workers/cenpaya-api-secure` is retired (HTTP 410).
- `archive/d1-legacy/`: historical D1 reference only; not deployed or used by the application.
- `video-processor/`: video processing service.
- `.github/workflows/`: CI workflows.

## Database and authentication rules
- All application tables, views, RPCs and relational records are in the Supabase project.
- Supabase Auth handles sign-up, login, OAuth, email verification, sessions and password resets.
- Use the typed Supabase client and RLS for browser-accessible data.
- Use Supabase Edge Functions or a verified Cloudflare gateway for privileged operations. A gateway must validate Supabase JWTs and derive the actor from the verified token.
- Never use D1, a D1 session token, D1 SQL, D1 bindings, or D1 sync for runtime data.
- The Supabase `d1_import` schema is a retained historical import, not a live application schema. Do not query it from application code.
- Never expose service-role keys or private provider credentials in frontend code.

The frontend still contains legacy `d1*` function names for compatibility with existing page imports. Those functions use Supabase and do not connect to D1; new code should use the canonical `supabase*` exports.

## Local commands
- `npm install`
- `npm run dev`
- `npm run build`
- `npm run preview`
- `npm run dup-check`

Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Configure the optional edge gateway URLs only when the corresponding service is deployed. Never put a Supabase service-role key in a `VITE_*` variable.
