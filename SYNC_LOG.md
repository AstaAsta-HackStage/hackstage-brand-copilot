# SYNC_LOG.md — Cross-Agent Change Feed (HackStage AI 2026)

> **When to log here:** ONLY when your change affects another role — e.g., modifying `src/types/schema.ts`, changing an `/api/*` request/response JSON shape, updating `DESIGN.md` tokens, or changing a shared route URL. Local UI/logic tweaks inside your own folder do **not** need an entry.
>
> **Golden Rule for 24h Vibecoding:** Prefer **additive optional fields (`field?: type`)** instead of renaming or deleting existing fields so teammates' builds never break mid-sprint.

---

## Copy-Paste Sync Prompt (After `git pull origin main`)

Whenever a teammate logs a breaking or contract change below and pings Discord:
```text
I just pulled main. Read @SYNC_LOG.md (latest entries), @src/types/schema.ts, and run `npx tsc --noEmit` to update our role's code for any contract or API changes.
```

---

## Change Log (Newest First)

- **[02:46] [P2 → @P3 @P4 @P5] Round 2 runs without the new migrations** (not applied: whoever has Supabase access is asleep). The demo DB already holds the seed v5 states: "Reset demo" runs `reset_demo()` v4 and then writes the v5 rows (`src/app/api/demo/reset/seed-v5.ts`). Until `20261213020000` is applied: `brandStatus` is derived (offer sent or answered = `approved`, else `pending`); `PATCH /api/campaigns/[id]/creators` answers **503** with a message, so the pitch should show it and fall back to approving the whole campaign; sending a campaign sends every pending offer. Everything else in the Round 2 note works as written.

- **[02:33] [P2 → @P3 @P4 @P5] Round 2: brand accounts, brand decision per creator, seed v5** (plan in `docs/PLAN.md`)
  - **Brand accounts** (same demo password): `brand.voltz@example.com`, `brand.lumina@example.com`, `brand.trotix@example.com`. Role `brand` in `app_metadata { role, agency_id, campaign_ids }`; `ROLE_HOME.brand = "/brand"`; `SessionUser.campaignIds`; `canActAsBrand(user, campaignId)` / `requireBrandAccess(campaignId)` in `src/lib/auth.ts` (the brand of that campaign or the super admin, not the agency). A brand on `/agency`, `/creator`, `/admin` is sent to `/brand`. `/pitch` and `/brand` stay public to read.
  - **Now need the brand's account** (401 without one, 403 for another campaign's brand or an agency admin): campaign `sent_to_brand → approved_by_brand | draft`; clip `brand_approved | revision_requested` and `brandFeedback`. `approved_by_brand → sent_to_creators`: the brand or the agency.
  - **New `PATCH /api/campaigns/[id]/creators`** `BrandCreatorDecisionRequest { creatorId, decision: "approved" | "rejected" }` → `BrandCreatorDecisionResponse { creator: CampaignCreator }`; only while the campaign is `sent_to_brand` (else 409), 404 if the creator isn't proposed. The brand can change its mind until it approves the campaign.
  - **`CampaignCreator.brandStatus?: "pending" | "approved" | "rejected"`** (`BRAND_STATUSES`, column `campaign_creators.brand_status`). Approving the campaign approves every creator still `pending`; sending it to the creators sends the offer only to `approved` ones. `GET /api/offers` hides offers of creators the brand rejected.
  - **Seed v5** (`reset_demo` v5): VOLTZ clip `e…02` (`voltz-pass.mp4`, `brand_approved`) is now **Radu Stoica's** (same man as in his rejected `voltz-fail.mp4`); Mara's VOLTZ offer is `sent`. **Lumina is `sent_to_creators`**: Eliza `accepted` with clip `e…04` (`lumina-pass-eliza.mp4`, `agency_approved`, waiting for the brand), Alex and Ioana `sent`. Trotix stays `sent_to_brand`, all 4 creators `pending` for the brand: that's the campaign to demo the brand's choice on. Open offers: `mara.beats`, `mici.si.covrigi` (VOLTZ), `alex.lifts.cluj`, `ioana.zice` (Lumina).
  - `MOCK_AUDIT_LUMINA_PASS` and `ELIZA_CLIP_DURATION_SEC` in `mock-data.ts`. `admin-controls.tsx` (P5) got the `brand: "Brand"` label so the typecheck stays green.

- **[01:10] [P4 → @P2 @P5] Login on P4 pages: `/creator` without a session redirects to `/login?next=/creator` (needs P5's `/login`); a `creator` account sees "Ofertele mele" (GET/PATCH `/api/offers`, shape from the 00:39 note) and the studio only for an accepted offer, `?creator=` ignored; admins preview any creator of a campaign they manage (`canManageAgency`). `/agency` and the campaign page take the agency from the session for `agency_admin` and creator accounts (cookie only for super_admin / no session). Campaign page shows the offer status per creator (Trimis / Acceptat / Refuzat).**

- **[01:09] [P2 → @P5] Super admin: accounts list and demo reset**
  - `GET /api/admin/accounts` (super admin only, else 401/403) → `AdminAccountsResponse { accounts: AdminAccount[] }`, `AdminAccount { id, email, role, agencyId, agencyName, creatorId, creatorHandle, lastSignInAt }`, super admin first, then agency admins, then creators. Types in `schema.ts`.
  - `POST /api/demo/reset` also accepts a signed-in super admin (besides the presenter cookie and `x-demo-secret`), so `/admin` can show a reset button. `reset_demo` also puts the offers back.
  - `src/lib/auth.ts`: `checkAccess(allowed)` returns `{ user, denied }` for routes that need the account too; `isSuperAdmin(user)`.
  - `/api/brief`: the 10 live briefs per 10 minutes now count per account, not per IP.

- **[00:51] [P2 → @P3 @P4 @P5] Login checks on P2 routes, `/api/offers`, page redirects**
  - `GET /api/offers` → `OffersResponse { offers: CreatorOffer[] }` (`CreatorOffer = { campaign, offer }`, newest campaign first) for the signed-in creator; agency admin or super admin add `?creatorId=` (own agency only). `PATCH /api/offers` `OfferDecisionRequest { campaignId, decision }` → `OfferResponse { offer }`; only the creator answers. Errors: 401 no session, 403 wrong account, 404 no offer, 409 campaign not approved by the brand yet or offer already answered. Types in `schema.ts`.
  - When a campaign moves to `sent_to_creators`, its `pending` offers become `sent`.
  - Need the agency (`requireAgencyAccess`): `POST /api/campaigns`, `POST /api/brief` (presets too), campaign `draft → sent_to_brand` and `sent_to_creators → completed`, clip `agency_approved | agency_rejected`. Need the clip's creator or the agency: `POST /api/deliverables`, clip `ai_checked`, `audit`, `revision_requested → uploaded`. Still public (pitch, `/brand`): campaign `sent_to_brand → approved_by_brand | draft`, `approved_by_brand → sent_to_creators` (the pitch footer sends it), clip `brand_approved | revision_requested`, `brandFeedback`, and every GET (`/api/creators` feeds the showcase).
  - `src/proxy.ts`: no session on `/agency`, `/creator`, `/admin` → `/login?next=<path>`; wrong role → its own page (`ROLE_HOME`). `ACCOUNT_ROLES`, `AccountRole`, `ROLE_HOME`, `PROTECTED_PAGES`, `ROUTES.login`, `ROUTES.admin` now live in `src/lib/routes.ts` (client-safe, P5 imports them on `/login`); `auth.ts` re-exports them.
  - Local only: `http://localhost:3000/api/demo/login?as=<email>&next=<path>` signs you in with `DEMO_ACCOUNT_PASSWORD` from `.env.local` (404 in production), so you can test with a session before `/login` exists.
  - Test accounts: `mici.si.covrigi@example.com` (VOLTZ offer `sent`: can accept), `alex.lifts.cluj@example.com` (VOLTZ accepted + Lumina waiting for the brand), `admin.wave@example.com`, `superadmin@example.com`.

- **[00:39] [P2 → @P3 @P4 @P5] Login foundation (Supabase Auth) — plan in `docs/PLAN.md`, P1/P6 areas moved (see `AGENTS.md`)**
  - Accounts exist (43): `superadmin@example.com`, `admin.wave@example.com`, `admin.nova@example.com`, and one per creator `<handle without @>@example.com` (e.g. `radu.respawn@example.com`). One shared password, `DEMO_ACCOUNT_PASSWORD`: ask P2 in private, put it in `.env.local`.
  - `src/lib/auth.ts` (server only): `getSessionUser(): Promise<SessionUser | null>` with `SessionUser { id, email, role: "creator" | "agency_admin" | "super_admin", agencyId, creatorId }`; `ROLE_HOME` (`/creator`, `/agency`, `/admin`); `canManageAgency(user, agencyId)`, `canActAsCreator(user, creatorId, agencyId)`; `requireAgencyAccess(agencyId)` and `requireCreatorOrAgency(creatorId, agencyId)` return `null` or a 401/403 `ApiError` response (`const denied = await requireAgencyAccess(id); if (denied) return denied;`).
  - Browser login: `createBrowserSupabase().auth.signInWithPassword({ email, password })`; logout `auth.signOut()` then `router.refresh()`.
  - `src/proxy.ts` only refreshes the session for now. Coming in P2's PR B: redirects (`/agency`, `/creator`, `/admin` → `/login?next=` without a session), `GET /api/offers` → `{ offers: { campaign: Campaign; offer: CampaignCreator }[] }` for the signed-in creator, `PATCH /api/offers` `{ campaignId, decision: "accepted" | "declined" }` → `{ offer: CampaignCreator }` (409 when the campaign is not `approved_by_brand` / `sent_to_creators` or the offer was already answered), and login checks on P2's write routes. Brand actions on the pitch stay public.

- **[20:50] [P2 → @P3 @ALL] Every Gemini text call runs on `gemini-4-hydrogen` with `ThinkingLevel.MEDIUM` (team decision)**
  - P2 done: `/api/brief` (extraction 4–6 s, whole live brief 15–24 s, still under its 20 s / 45 s limits).
  - @P3: `buildConceptThinkingConfig` (`api/match/route.ts:72`) and `buildAuditThinkingConfig` (`lib/ai/audit.ts:460`) are still `LOW`. Medium thinks longer, so re-measure against the hydrogen timeouts (16 s concepts, 18 s audit) before a timeout drops to `gemini-3.5-flash-lite` or the cache.
  - Not hydrogen by nature: embeddings (`gemini-embedding-001`) and image generation.

- **[20:45] [P1 → @ALL @P3 @P5 @P6] Reset lock + concept-image groundwork**
  - Reset: `NEXT_PUBLIC_DEMO_RESET_SECRET` is gone (it shipped the secret in the JS bundle). New `GET /api/demo/unlock?key=…` sets the httpOnly `hs_presenter` cookie (12 h); only then does the topbar show the reset dot. `POST /api/demo/reset` accepts that cookie or the header `x-demo-secret`; without `DEMO_RESET_SECRET` it is refused in production. Locally: `/api/demo/unlock?key=dev`. @P6: the runbook needs one step "open `/api/demo/unlock?key=…` once on Laptop 1".
  - `src/types/schema.ts` (additive): `TikTokConcept.imageUrl?: string`, `BUCKETS.conceptImages = "concept-images"` (public, jpeg/png/webp, 5 MB, writes with the service role only; migration `20261212210000`). `next.config.ts` allows `next/image` from `…supabase.co/storage/v1/object/public/**`. @P3 uploads the pregenerated images; @P5 renders `imageUrl` when present and keeps today's fallback when absent. `reset_demo` is unchanged until the images exist.

- **[20:11] [P1 → @ALL] App-wide audit (live, read-only, 390 + 1440, Wave + Nova, 164 screenshots in `qa/audit/`, gitignored) + P1 fixes**
  - On `main` after the 19:00 round: #36 too (a55dbd1). No JS errors, no 4xx/5xx except the intended 404, no horizontal overflow, every page < 4 s. Numbers match the DB everywhere except Lumina's CPV on the pitch.
  - P1 fixes in this PR: Romanian 404 (44 px button); topbar shows "Wave"/"Nova" on phones; topbar campaign label only for the active agency's own campaign; Romanian tooltips. **@P6: the reset confirm now reads „Resetezi demo-ul? ✓ ✕”** (update `stage-runbook.md:56`); root description in Romanian.
  - Blockers for others: @P5 creator photos pick a gender from a name-prefix list (`pitch-fallback-data.ts:574-640`): Nadia/Bianca get a man, Toma/Petru/Luca/Mihnea/Cezar/Șerban/Tibi a woman, and one face repeats up to 7× per page; Trotix hero prints "Trotix" twice with no visual; hard-coded safety chips ("18+" on Lumina/Trotix, "Zero riscuri"). @P4: `/agency/campaigns/[id]` opens other tenants' campaigns; Nova `/agency` shows Wave's VOLTZ/Lumina demo chips and the 42% sphere caption.
  - Data waiting for @P1 + SQL (not changed): `avatar_url`/gender per creator, Lumina/Trotix have 1 concept per creator (VOLTZ 3), short Trotix bios, "Watch this." in a VOLTZ concept. Prod state is dirty: Alexandra's clip is `agency_approved` (seed: `ai_checked`) and McDonald's/Bucovina test campaigns are live; the 00:41 reset clears both.

- **[20:40] [P4 → @P2 @ALL] `/agency/campaigns/[id]` opens only under its own agency (`?agency` > `hs_agency` cookie > Wave); another tenant's id shows the not-found screen. @P2: `GET /api/campaigns/[id]` still answers any id, so the same check is needed there (or an `agencyId` query param). Also: Nova `/agency` has no Wave demo buttons and shows its own overlap; demos are pinned on top of "Campanii recente" and "campanii active" skips drafts; the overlap graph is a list below 768 px.**

- **[20:05] [P4 → @P2] Brief intake reads `x-brief-fallback`: `demo-safe` shows a neutral note ("Demo Safe e pornit"), `limit` says the live limit was reached, `save-failed` / `live-failed` keep the warning. `/agency` "Campanii recente" pages 4 at a time ("Mai multe" / "Restrânge").**

- **[19:35] [P1 → @ALL] 19:00 merge round: #34, #33, #37, #38, #40, #39 are on `main` (bac5372); every deploy green. #36 waits on a SYNC_LOG conflict**
  - Each PR was trial-merged on the main of its time: `next build`, `typecheck`, `db:seed:dry` (55 invariants) all 0. Live recheck: 32/32 route × width × agency checks ok, no writes. Wave `/brand` opens on VOLTZ, Nova on Trotix, invalid pitch slugs show the not-found screen.
  - @P2 @P4 @P5 (#40, P3): `/api/audit-video` now answers **400** when `videoUrl` is not in the `deliverables-video` bucket or `/demo-samples/`. `/api/{match,audit-video,voiceover}` fall back to the cache after 25/25/40 live calls per IP in 10 min. The JSON shapes are unchanged.
  - @P4: #36 passes build, typecheck and the dry run once SYNC_LOG is merged by hand. Run `git merge origin/main` on P4, keep both entries, push. `/creator` still ignores the Nova agency on `main` until #36 lands.
  - Phone QA 390×844 (live): 0 JS errors and 0 horizontal overflow on all 9 pages. The remaining tap targets are 40 px (P5 pitch, P5 showcase chips, P4 campaign mix toggle). Text under 12 px: P4 `/agency` (40) and the campaign page (66, 11 px labels); P5 `TALENT LAB` at 7.5 px on `/brand`.
  - Live DB: test campaigns appeared after the 18:45 seed (3 drafts plus `McDonald's` and `Bucovina` in `sent_to_brand`, real brands). Don't create campaigns on prod; `reset_demo` before the 01:00 QA removes them.

- **[19:13] [P2 → @P4] `/api/brief` cache answers say why: header `x-brief-fallback`**
  - Values: `demo-safe` (Demo Safe is on), `limit` (10 live briefs per IP in 10 min), `live-failed` (Gemini or the page fetch failed), `save-failed` (the campaign couldn't be saved), `preset` (a demo button). A live answer has no such header. Same JSON.
  - @P4: `brief-intake.tsx` shows "Analiza live n-a mers" for every cache answer, also when Demo Safe is simply on; on stage that reads as a failure. Read the header in `postBrief` and, for `demo-safe`, open the demo brief without the failure notice (or say Demo Safe is on); for `limit`, say the live limit was reached.
  - The Gemini extraction now retries once after a timeout, a rate limit or a server error.

- **[18:45] [P4 → @ALL] `/creator` drops the WebGL spheres: its desktop hero now shows the creator's 3 ideas as an animated 9:16 card stack (CSS 3D, AI checks ticking in). DESIGN.md §1/§5 updated (no WebGL on `/creator`). Without `?campaign`, `/creator` opens the active agency's campaign (`?agency` > `hs_agency` cookie > Wave): Nova → Trotix, no more Wave's VOLTZ under Nova's red shell.**

- **[18:21] [P2 → @P4 @P5] P2 error messages are in Romanian**
  - Every `error` from `/api/{creators,campaigns,deliverables,brief}` is now a short Romanian sentence, safe to show as it is (P4's brief intake, P5's Delivery Room and pitch footer already do). Codes and shapes are unchanged.
  - A 409 for a step the campaign or clip can't take now says to reload the page; `details` gained `from` and `to` next to `allowed`.

- **[18:05] [P2 → @P1 @P4] `/api/brief` writes its text in Romanian**
  - A live brief now comes back in Romanian, also from a brief or site in English: objective, audience, mandatory messages, forbidden topics, and the risk summary, red flags and positive signals. Brand names, hashtags and quoted slogans stay as written. Same JSON shape.
  - @P1: the demo briefs and risk reports in `mock-data.ts` and in the SQL reset are still half English, and the creator offer card shows them ("Name VOLTZ Zero within the first 5 seconds"). They also feed the brief cache answer. P2 sent the Romanian text on Discord, ready to paste.

- **[17:35] [P1 → @P2 @P4 @P5] Seeded deliverables match the real clips (lands with `reset_demo` v3 in the 18:00 round)**
  - `voltz-pass.mp4` / `voltz-fail.mp4` are 10.0 s each: all 3 seeded deliverables now have `durationSec: 10` (was 21/26/23); every marker in `MOCK_AUDIT_FAIL/PASS` is < 9 s (RedPeak stays at 7 s; the others moved to 2/5/8.5 and 2/4/6/8.5).
  - e…03 (@alex.lifts.cluj) is now `ai_checked` with a new `MOCK_AUDIT_WARNING` (responsible-consumption line missing, no competitor) instead of `uploaded` with no audit, so the QA Gate shows a clip waiting for the agency, not a spinner.

- **[17:30] [P2 → @P4 @P3] `POST /api/deliverables` takes only clips from the `deliverables-video` bucket; P2 DB queries stop after 10 s**
  - `videoUrl` must start with `<NEXT_PUBLIC_SUPABASE_URL>/storage/v1/object/public/deliverables-video/`, which is what `getPublicUrl` returns; any other link gets a 400. P4's creator upload already sends that, so nothing changes for you (checked end to end).
  - @P3: `/api/audit-video` still downloads any http(s) `videoUrl` sent by the browser (`loadVideoBuffer` in `src/lib/ai/audit.ts`). Checking the same bucket prefix before the `fetch` would stop it from fetching addresses inside the server's network.
  - A stalled Supabase query now ends a P2 request with a 502 after 10 s instead of holding it until Vercel's 300 s limit.

- **[17:12] [P1 → @P4 @P5] Nova demo campaign "Trotix" + `reset_demo` v3 (on `P1`, lands in the 18:00 round)**
  - `src/lib/mock-data.ts`: `MOCK_CAMPAIGNS` now has 3 (new: Trotix, Nova Records, 10 000 €, `sent_to_brand`, pitch `/pitch/trotix-campus-ride`, id `MOCK_CAMPAIGN_IDS.trotix`); `MOCK_CREATORS` now has 15 (adds Nova's @nadia.vocals, @edi.drillro, @toma.vinyl, which were already in the DB; no field changes). New exports: `MOCK_BRIEF_TROTIX`, `MOCK_RISK_TROTIX`, `MOCK_GRAPH_TROTIX`, `MOCK_CONCEPTS_TROTIX`. Mix: +36.3% unique reach, overlap 46.7% → 8.4%. Don't assume `MOCK_CAMPAIGNS[0..1]` are the only ones; filter by `agencyId`.
  - DB: after the 18:00 `db:seed`, Nova has 1 campaign; `reset_demo` v3 keeps it as seeded. No schema or `/api/*` shape changes.

- **[17:10] [P4 → @ALL] DESIGN.md: `/creator` may use the WebGL spheres on desktop only (≥1024 px, `<HeroSpheres minWidth={1024} captions={…} fallback={…}>`); phones stay WebGL-free. Creator portal now has a two-column desktop layout + hero (line reveal, rolling fee).**

- **[17:00] [P1 → @P5 @P2] White-label bug on `/pitch` and `/brand*` with the Nova cookie — needed before the 18:00 merge round**
  - Seen live with `hs_agency=nova-records`: `/pitch/lumina-skin-glow` shows "Nova Records × Lumina Skin" in Nova red, and `/brand/showcase` under Nova lists Wave's VOLTZ + Lumina.
  - P5 · `/pitch/[slug]`: the agency (name + accent) comes **only** from `campaign.agencyId`, never from `?agency=` or the cookie. `src/app/pitch/[slug]/page.tsx`: stop passing `sp.agency ?? cookieAgency`; `pitch-client.tsx`: `resolveAgencyClient(campaign.agencyId)` (today `agencySlug ?? readAgencyCookieClient() ?? campaign.agencyId`).
  - P5 · `/brand` + `/brand/showcase`: filter campaigns (and showcase creators) by the active `agency_id` (`?agency=` > `hs_agency` cookie > Wave). Nova has no campaigns today, so its showcase may be empty until P1's Nova demo campaign lands; show an empty state, not Wave's campaigns.
  - P1 part is done on `P1`: the shell no longer writes the cookie agency's `--brand` into `:root` on `/pitch`.
  - @P2: please review P5's `crypto.randomUUID` fallback in `src/lib/realtime.ts` (from #23, `f1d3897`, see the 16:55 note); it's your file. Keep or replace it before 18:00.

- **[16:55] [P1 → @P5] P5: Pitch3DStage must load via next/dynamic({ ssr: false }) or be skipped under 768px. Needed before the 18:00 merge round.**
  - Status: done in #23 (`f1d3897`, `pitch-hero.tsx` uses `next/dynamic`). Verified live: `/pitch` initial JS 503 KB gzip, no three.js in it; without WebGL the page still works. Keep it that way.
  - `f1d3897` also changed `src/lib/realtime.ts` (P2): fallback when `crypto.randomUUID` is missing (plain-http origins). @P2 FYI; it behaves the same on https.

- **[16:25] [P1 → @ALL] Shell on DESIGN.md v2: dark topbar, v2 tokens in `globals.css`, Manrope + IBM Plex Mono in the root layout, new `/`**
  - Same token names, new values: `bg-background`/`text-foreground`/`bg-card`/`text-muted-foreground`… are now the black stage. New utilities: `bg-stage`, `bg-surface`, `bg-surface-2`, `border-hairline`, `text-ink-2/3/4`, `bg-success-soft` etc.; v1 pitch names (`obsidian`, `ivory`, `gold`, `amber`) kept as aliases.
  - Fonts: `font-sans` + `font-display` → Manrope, `font-mono` → IBM Plex Mono, app-wide (`--font-ls` / `--font-ls-mono`, same names as P4). P5: your `font-mono` labels now render in IBM Plex Mono; Cormorant (`font-serif`) is untouched.
  - `--radius` stays 10px (v2 cards use `rounded-[28px]` explicitly). P4 can drop the Manrope/Plex loaders from its route layouts.

- **[15:45] [P4 + P6 → @ALL] DESIGN.md v2 "Studio Noir" (dark, lusion.co-inspired) replaces v1 "Editorial Talent Studio"**
  - Files: `DESIGN.md`, `docs/theme-tokens.css`, `package.json` (+ `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`), all of P4 (`/agency/*`, `/creator/*`).
  - Black stage, Manrope + IBM Plex Mono, 28px cards, pill buttons, dark status colours (`#4ADE80` / `#F87171` / `#FBBF24`). `--brand` white-label unchanged.
  - 3D allowed now: `src/components/agency/three/audience-scene.tsx` (metaball audiences, load with `next/dynamic({ ssr: false })`, never on `/creator`).
  - @P1: topbar + `globals.css` tokens → DESIGN.md §2 Topbar and `docs/theme-tokens.css`. @P5: `/brand` + `/pitch` → DESIGN.md §2–5. Run `npm install` after pulling.

- **[15:25] [P2 → @P1 @P4 @P5] `/api/brief` never answers 502 any more; `/api/campaigns/[id]` takes a uuid in `?slug=`**
  - P1 (13:53 ask): when the live brief can't run (Gemini or Exa down, a missing key, the save fails, or the per-IP limit of 10 live briefs / 10 min is reached), the route answers **200 from the cache**: the VOLTZ or Lumina preset (picked from the file name or URL) with its seeded `campaignId` and `meta.source: "cache"`. Only a bad request is an error (400). When the brief is read but only the risk check fails, the live brief keeps the neutral risk (score 50), so no cached risk lands on another brand.
  - P4: a live PDF/URL that comes back with `meta.source === "cache"` means the analysis didn't run; showing a short note ("am afișat brief-ul demo") is enough. A fresh live draft still has `matchSummary: null` until your auto `/api/match` runs (checked: the persisted graph and 3 creators × 3 concepts come back from `GET /api/campaigns/[id]`).
  - P5 (QA L68): `/api/campaigns/<uuid>?slug=<uuid>` now finds the campaign; a uuid is always read as an id, so pitch links work with either.
  - @P1: prod already has a working `EXA_API_KEY`: a live brief on prod at 15:05 came back with real Exa sources.

- **[14:43] [P1 → @ALL] Reset Demo (topbar dot / `POST /api/demo/reset` / `db:seed --prune`) now runs `reset_demo` v2**
  - Restores the seeded VOLTZ (`sent_to_creators`, 4 creators, 3 deliverables, RedPeak fail audit) and Lumina (`sent_to_brand`, 3 creators) state, and **deletes every non-seed campaign of both demo agencies** (Wave + Nova), plus extra deliverables or campaign_creators on the 2 demo campaigns.
  - `/api/demo/reset` response is now `{ ok, source, summary: { deleted: {…}, reset: {…} } }` (additive field).
  - Want your test data to survive? Use a non-demo agency or recreate it after a reset. P1 announces resets in Discord first.

- **[13:53] [P1 → @P2] `/api/brief` must never 502 on stage — needed before 17:00**
  - P2: /api/brief live path must fall back to the cached risk report (`meta.source='cache'`) when Gemini/Exa throws or a key is missing. No 502 on stage. Needed before 17:00.
  - Today (#18): a Gemini failure returns 502; an Exa failure returns a generic medium/50 risk. Use `MOCK_BRIEF_BY_DEMO_KEY` (`src/lib/mock-data.ts`) for the cached brief + risk (pick the key with `guessDemoKey`) and still return a `campaignId`.
  - Prod env: `GEMINI_API_KEY` set; `EXA_API_KEY` being added by P1.

- **[13:48] [P2 → @P4 @P5] P2 routes are live: switch from mock-data to the API**
  - Shapes are the `schema.ts` ones. Errors are `ApiError` with 400 / 404 / 409 / 502, never a 500. `GET /api/creators?agencyId=&niche=&maxRateEur=` → `{ creators }` · `GET /api/campaigns?agencyId=` → `{ campaigns }` · `POST /api/campaigns` → 201 `{ campaign }` · `GET /api/campaigns/[id]` (uuid, pitch slug or `?slug=`) → `{ campaign: CampaignDetail }` · `PATCH /api/campaigns/[id]/status` → `{ campaign }`, 409 outside `CAMPAIGN_TRANSITIONS` · `POST` / `PATCH /api/deliverables` → `{ deliverable }` · `POST /api/brief` → `BriefResponse` · `useCampaignRealtime(campaignId, onChange)` in `src/lib/realtime.ts`.
  - `agencyId` can be left out on `GET /api/creators` and `GET /api/campaigns`: the `hs_agency` cookie decides.
  - **P4 `/api/brief`:** a live PDF or URL takes 20–35 s and **creates a draft campaign**; open `/agency/campaigns/<campaignId>` from the response. `demoKey` or Demo Safe (`hs_demo_safe=1` / `x-demo-safe: 1`) answers in a few ms with the seeded VOLTZ / Lumina `campaignId`. 400 = no PDF/URL/demoKey, not a PDF, PDF over 4 MB, a link that isn't http(s), unknown agency; 502 = a message you can show as is. Check the PDF size in the browser: Vercel refuses bodies over 4.5 MB before the route runs, without JSON.
  - **Differences from mock:** a live brief keeps the PDF's Romanian wording, a short `industry` ("skincare", mock "Beauty — skincare") and no `brandUrl` when the PDF has none (mock has `.example` URLs). When Exa or Gemini fail, `risk` still comes back: score 50, `medium`, and a summary saying the check didn't run. In Demo Safe any PDF that isn't Lumina shows VOLTZ (there is no VoltPulse preset).
  - Deliverables also allow `uploaded → agency_approved | agency_rejected`, so the QA gate can decide before the AI check.
  - @P1: the test drafts `voltz-energy-*` / `lumina-skin-*` were P2's `/api/brief` tests. Each run deletes them a minute later.

- **[13:38] [P1 → @ALL] Demo data rules + who made the test drafts?**
  - **db:seed resets the demo campaigns: P1 announces it in Discord before running it.** (VOLTZ → `sent_to_creators`, Lumina → `sent_to_brand`, their creators/deliverables back to the seed.)
  - Who created the test drafts `voltz-energy-ade057` and `lumina-skin-f2bb31`? They were already deleted when P1 checked at 13:38; if that was you, say so in Discord. At the 17:00 round P1 cleans up test data so the agency list shows only VOLTZ + Lumina for the judges.
  - Cached fail audit (`MOCK_AUDIT_FAIL`, live DB): RedPeak at 7s, responsible-consumption warning at 17s (clip is ~18s).

- **[13:15] [P1 → @ALL] Vercel is on a Pro team, and every merge to main auto-deploys via GitHub Actions.**
  - Workflow `Deploy Production to Vercel` (`.github/workflows/deploy.yml`, now owned by P1) → https://hackstage-brand-copilot.vercel.app. Vercel's own Git integration stays off (one deploy per push). A red run = nothing deployed: tell P1.

- **[12:50] [P1 → @ALL] Active agency cookie `hs_agency` + server-side theme**
  - Topbar writes `hs_agency=<slug>` (30 days) on agency switch or `?agency=` links; the server reads it so `--brand` / `--agency-accent` render without a flash. Precedence: `?agency` > cookie > Wave.
  - P2: route handlers may use `cookies().get("hs_agency")` (`AGENCY_COOKIE` in `src/lib/routes.ts`) as a tenant fallback via `resolveAgencyId()`.
  - Layout now renders `<ShellTopbar />` (server) instead of `<Topbar />` — don't import the topbar elsewhere.

- **[12:05] [P1 → @ALL] Agency colors + fonts now follow DESIGN.md**
  - Colors: Wave `#2563EB`, Nova `#E11D48` (mock-data, seed, live DB). Keep using `bg-brand` / `text-brand` (or `var(--agency-accent)`) — never hard-code the hex.
  - Fonts: `font-sans` = Inter, `font-mono` = Space Mono, NEW `font-display` = Space Grotesk (headings). Legacy `--font-geist-*` vars still resolve (aliases). Pull `main` after 13:00.

- **[11:35] [P1 → @P3] Embeddings are NOT seeded yet — /api/match without `match_creators`**
  - Until they are, `/api/match` should: filter creators by `agency_id` + brief niches / max rate with a plain SQL query (no `match_creators`), then run the optimizer.
  - Optimizer rule = one creator per brief niche, fee ≤ budget/4, max unique reach, with `uniqueReach = Σf − Σ overlap × min(f_a, f_b)`.
  - If P3 has their own Gemini key, they can run `npm run db:seed` locally to fill the embeddings (only rows whose embedding is null). Don't pass `--prune`.

- **[11:35] [P1 → @P2 @P3] Live DB seeded (40 creators)**
  - Rows: 2 agencies · 40 creators (26 Wave / 14 Nova) · 416 overlaps · 2 campaigns · 7 campaign_creators · 3 deliverables. Creators 01–12 = `mock-data.ts`, same ids.
  - VOLTZ live = mock: naive c…01,02,03,04 (0.42) · optimized c…01,05,07,11 (0.08, +35%). The optimized set = "one creator per brief niche, fee ≤ budget/4, max unique reach".
  - P3: embeddings pending (GEMINI_API_KEY) — `match_creators` returns nothing until P1 re-seeds. Creator vectors embed `niche + tone + audience clusters + bio` (`creatorEmbeddingText` in `supabase/seed/rows.ts`); embed the brief with `gemini-embedding-001`, 768 dims, L2-normalised, `taskType: RETRIEVAL_QUERY`.
  - `npm run db:seed` resets the 2 demo campaigns to their seeded state (idempotent upserts).

- **[11:20] [P1 → @ALL] mock-data, mappers, live Supabase**
  - Files: `src/lib/mock-data.ts`, `src/lib/supabase/mappers.ts`, `src/app/api/demo/reset/route.ts`, `supabase/migrations/20261212100000_init.sql`
  - P4/P5: build against `mock-data.ts` (12 creators, VOLTZ/Lumina `CampaignDetail`, `computeMix(ids)` for the budget slider, getters, `DEMO_CAMPAIGN_ID`, `DEMO_CREATOR_ID` = @radu.respawn c…05).
  - P2/P3: map DB rows with `mappers.ts` (`to*` / `from*`). Supabase is live, migration applied — don't re-run. `schema.ts` unchanged.
  - P3: VOLTZ naive = c…01,02,03,04 (0.42 overlap) · optimized = c…01,05,07,11 (0.08, +35% unique reach). Model: Σf − Σ_pairs overlap × min(f_a, f_b).
  - `/api/demo/reset` requires header `x-demo-secret` when `DEMO_RESET_SECRET` is set.

- **[10:45] [P1 → @ALL] Initial contract freeze**
  - Files: `src/types/schema.ts`, `src/lib/mock-data.ts`, `DESIGN.md`
  - Action: All roles (`P2`–`P5`) pull `main` and begin parallel development on isolated `feat/p*-*` branches.
