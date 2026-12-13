# AGENTS.md — HackStage AI (03 Brand Partnerships · Varianta A)

## Product Goal: White-label B2B SaaS (Agency, Mobile-First Creator, Brand Client)
1. Native PDF/URL brief ingestion + Exa AI Brand Reputation Risk check.
2. Semantic matchmaking (Supabase pgvector, agency_id tenant) + mathematical Unique Reach optimizer (@xyflow/react).
3. Multimodal MP4 Video Pre-Check (@google/genai) for ANPC #ad, competitors in frame, and brief compliance.
4. Interactive Brand Pitch Microsite (GSAP, nuqs, Recharts, ElevenLabs preview) + Verified Delivery Room.

## Hard Rules
- Strictly follow @DESIGN.md. No generic purple gradients, no box-in-box cards, max 1 primary CTA/screen, no 14-link sidebar.
- Contract first: all types live in src/types/schema.ts; UI builds immediately against src/lib/mock-data.ts.
- Folder ownership (from Dec 13, 00:30, P1 and P6 left): P2(api, auth, supabase, types, proxy) | P3(api/match,audit-video,voiceover,concept-image,lib/ai) | P4((agency),(creator)) | P5(pitch,(brand),login,admin,shell,docs). Map below.
- Art. 5.2 & Art. 9: Fictive creators only (GDPR Art. 9.5); server-only API keys; "AI-Assisted (EU AI Act)" badge (Art. 9.2); list all OSS & AI tools in README.md.

## Folder map (who writes where)
| Owner | Paths |
|---|---|
| P2 | `src/app/api/{creators,campaigns,deliverables,brief,offers,admin,demo}/`, `src/lib/{realtime,auth}.ts`, `src/proxy.ts`, `scripts/`, `supabase/`, `src/types/`, `src/lib/supabase/`, `src/lib/mock-data.ts`, `src/lib/{routes,demo,utils,presenter}.ts`, `next.config.ts`, `package.json`, `.env.example` (ex-P1) |
| P3 | `src/app/api/{match,audit-video,voiceover,concept-image}/`, `src/lib/ai/` |
| P4 | `src/app/(agency)/agency/`, `src/app/(creator)/creator/`, `src/components/{agency,creator}/` |
| P5 | `src/app/pitch/[slug]/`, `src/app/(brand)/brand/`, `src/components/{pitch,brand}/`, `src/app/login/`, `src/app/(admin)/admin/`, `src/components/shell/`, `src/app/{layout.tsx,page.tsx,globals.css}` (ex-P1), `DESIGN.md`, `README.md`, `docs/`, `public/` (ex-P6) |
| shared | `src/components/ui/` (shadcn — add components, don't rewrite others') |

## Shared conventions
- Routes: `/agency`, `/creator`, `/brand`, `/pitch/[slug]` (see `src/lib/routes.ts`). Query params `?agency=<slug>&campaign=<uuid>` survive the Role Switcher.
- Tenant: every DB query is scoped by `agency_id` (`resolveAgencyId()` in `src/lib/supabase/tenant.ts`).
- Supabase clients: `server.ts` (request cookies), `admin.ts` (service role, server only), `client.ts` (browser/Realtime).
- Demo Safe Mode: cookie `hs_demo_safe=1` → AI routes return cached results (`meta.source = "cache"`). Use `isDemoSafe(req)` from `src/lib/demo.ts`.
- Video uploads (≤30 MB) go **browser → Supabase Storage directly** (Vercel route bodies cap at ~4.5 MB); then POST the URL to `/api/deliverables`.
- Theme tokens: use `bg-brand`/`text-brand` for the agency color; never hard-code hex.
- Package installs: ask P2 (package.json/lockfile owner) to avoid lockfile conflicts.
- Need a contract change? Ask P2 (owner of `schema.ts` since Dec 13).
- Auth: Supabase Auth email + password, accounts from `scripts/create-demo-accounts.mjs`. Role in the JWT `app_metadata` (`creator` | `agency_admin` | `super_admin` | `brand`; a brand also carries the `campaign_ids` it decides on). Server code uses `getSessionUser()`, `requireAgencyAccess()`, `requireCreatorOrAgency()` and `requireBrandAccess()` from `src/lib/auth.ts`; never trust an `agencyId`, `creatorId` or `campaignId` from the browser alone. Pitch and `/brand` stay public to read; the brand's decisions (creators, campaign, clips) need that campaign's brand account.

## Workflow
- One branch per role: `P2` … `P5`. Work on your own branch, open a PR into `main`. Whoever has merge rights merges; the plan in `docs/PLAN.md` sets the order.
- Stay current: `git checkout PN && git pull origin main` after every merge round.
- Before pushing: `npm run typecheck`.
- Supabase is live; the migrations are applied except `20261213020000` and `20261213020100` (round 2, pending; the code works without them, see `SYNC_LOG.md`); ask P2 for schema or `schema.ts` changes.
- Additive contracts first: when adding fields to `src/types/schema.ts` or `/api/*` payloads, prefer optional fields (`field?: type`) so teammates are never broken mid-sprint.
- Cross-agent sync (`@SYNC_LOG.md`): whenever modifying `src/types/schema.ts`, `/api/*` payload shapes, or `DESIGN.md`, append a 1-line tagged note in `SYNC_LOG.md` (`[HH:MM] [PN → @PX] ...`).
- After every `git pull origin main`, read `@SYNC_LOG.md` and run `npm run typecheck` to reconcile cross-role updates cleanly.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
