# Plan: HackStage Brand Copilot, după prezentare — login creatori + admin (00:30 → 02:00)

## Context

Prezentarea a ieșit foarte bine. Echipa continuă în 4 oameni: P2, P3, P4 și P5. P1 (bază de date, tipuri, shell) și P6 (documentație, asset-uri) au ieșit, deci zonele lor se împart.

Starea de acum, verificată în cod și în DB (`main` = `e388efb`):
- **Nu există niciun login.** API-ul primește `agencyId` din browser și scrie cu cheia de service role, așa că oricine poate crea campanii sau aproba clipuri pentru orice agenție.
- **`/creator` alege creatorul din `?creator=`.** Creatorul nu are niciun buton de Accept / Refuz. `campaign_creators.offer_status` (`pending | sent | accepted | declined`) există, dar nicio rută nu-l schimbă.
- **Conturi:** 40 de creatori în DB (26 Wave, 14 Nova) și 0 conturi în Supabase Auth. `@supabase/ssr` e deja instalat, iar `createServerSupabase()` (`src/lib/supabase/server.ts`) e gata.
- **RLS:** toate tabelele au doar politica „anon read” (citire pentru `anon` și `authenticated`). Un login nu strică citirile.

**Ce vrem la 02:00:**
- un creator se loghează, își vede ofertele și le acceptă sau le refuză;
- un admin de agenție vede și modifică doar agenția lui;
- un super-admin vede toate agențiile.

Nu e nevoie de migrații și nici de pachete noi.

## Decizii (luate cu tine)

| Subiect | Decizie |
|---|---|
| Admin | **Ambele:** admin de agenție (Wave, Nova) + super-admin de platformă |
| Login | **Email + parolă**, prin Supabase Auth. Conturile sunt create dintr-un script cu service role, cu `email_confirm: true`, deci nu se trimit emailuri |
| Ce acceptă creatorul | **Doar ofertele primite** (rândurile lui din `campaign_creators`) |
| Timp | 00:30 → 02:00, adică ~90 de minute |

**Cum se leagă contul de rol, fără migrație:** în `app_metadata` (scris doar cu service role, nu din browser):
- `{ role: "creator", agency_id, creator_id }`
- `{ role: "agency_admin", agency_id }`
- `{ role: "super_admin" }`

**Conturile (fictive, pe domeniul rezervat `example.com`):**
- `<handle fără @>@example.com` pentru fiecare dintre cei 40 de creatori;
- `admin.wave@example.com` și `admin.nova@example.com`;
- `superadmin@example.com`.

O singură parolă de demo, în `.env.local` ca `DEMO_ACCOUNT_PASSWORD`, trimisă echipei în privat și niciodată în commit. Conturile rămân în DB după test: nu sunt date de test.

**Ce rămâne public:** pitch-ul și `/brand`, cu acțiunile brandului:
- campania: `sent_to_brand → approved_by_brand | draft`;
- clipul: `agency_approved → brand_approved | revision_requested`.

Orice altă scriere cere login.

## Zonele lui P1 și P6, de acum

| Zonă | Nou owner | De ce |
|---|---|---|
| `supabase/`, `src/types/`, `src/lib/supabase/`, `mock-data.ts`, `src/proxy.ts`, `api/demo/`, `package.json` | **P2** | backend și date |
| `src/components/shell/`, `src/app/{layout,page,globals.css}`, `/login`, `/admin` | **P5** | design și shell |
| `docs/`, `README.md`, `DESIGN.md`, `public/assets/` | **P5** (după 02:00) | pitch și design |
| Merge în `main` | cine are drept de merge (până acum Martin Claudiu-Mihai); altfel P2 | |

P2 scrie asta în `AGENTS.md` în primul PR.

## Golden path pentru 02:00

- [ ] 1. `/login` → intră `mici.si.covrigi@example.com` → ajunge pe `/creator`.
- [ ] 2. Pe `/creator` apare „Ofertele mele”: VOLTZ (trimisă). Cu `alex.lifts.cluj@example.com` se văd și VOLTZ „Acceptat” și Lumina „Așteaptă aprobarea brandului”.
- [ ] 3. Apasă **Accept** la VOLTZ: `offer_status = accepted`, apoi intră în fluxul existent (concepte, upload, verificare AI).
- [ ] 4. Ieși → intră `admin.wave@example.com` → `/agency` arată doar Wave, iar pe campanie se vede „Acceptat” la @mici.si.covrigi.
- [ ] 5. Ieși → intră `superadmin@example.com` → `/admin` arată ambele agenții cu campaniile lor.
- [ ] 6. Fără login, `/pitch/voltz-genz-energy` și aprobarea brandului merg ca înainte.

## Plan pe persoană

### P2 — Auth și API (tu, cu mine). Potrivire: cea mai mare, pentru că login-ul și verificarea drepturilor sunt backend

**PR A, până la 00:50, merge imediat** (e aditiv și nu strică nimic):
1. Tag `v1-pitch` pe `e388efb`, ca rollback.
2. `AGENTS.md`: tabelul de ownership de mai sus.
3. `scripts/create-demo-accounts.mjs`:
   - idempotent: `auth.admin.listUsers`, apoi `createUser` sau `updateUserById`, cu `app_metadata`;
   - îl rulez și verific un `signInWithPassword` din Node, ca să confirm că login-ul cu email e pornit în proiect.
4. `src/lib/auth.ts`:
   - `AccountRole`, `SessionUser { id, email, role, agencyId, creatorId }`;
   - `getSessionUser()`, din `createServerSupabase().auth.getUser()` și `app_metadata`;
   - `requireAgencyAccess(agencyId)` și `requireCreator(creatorId)`, care întorc `null` sau un `NextResponse` 401/403 cu `ApiError` în română.
5. `src/proxy.ts`: doar reîmprospătarea sesiunii (`@supabase/ssr`), fără redirecturi încă. Înainte citesc `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` și docs Supabase SSR (Context7).
6. Notă în `SYNC_LOG.md` cu forma `SessionUser` și a rutelor din PR B, ca P3, P4 și P5 să lucreze pe ea de la 00:50.

**PR B, până la 01:20** (merge după `/login` al lui P5):
1. `src/app/api/offers/route.ts` (folder nou, P2):
   - `GET` → `{ offers: { campaign: Campaign; offer: CampaignCreator }[] }` pentru creatorul logat;
   - `PATCH { campaignId, decision: "accepted" | "declined" }`: doar rândul propriu, doar când campania e `approved_by_brand | sent_to_creators` și oferta e `pending | sent`; altfel 409 cu `details`.
   - Schemele Zod în `schema.ts` (acum P2), cu notă în `SYNC_LOG.md`.
2. `campaigns/[id]/status`: la trecerea în `sent_to_creators`, ofertele `pending` devin `sent`.
3. Verificări pe rutele P2:
   - `POST campaigns`, `POST brief`, `GET creators` și tranzițiile de campanie ale agenției → `requireAgencyAccess`;
   - `POST deliverables` și `revision_requested → uploaded` → creatorul propriu sau agenția;
   - `agency_approved | agency_rejected` → agenția.
   - Tranzițiile brandului rămân publice.
4. `src/proxy.ts`, redirecturi:
   - fără sesiune, `/agency`, `/creator` și `/admin` duc la `/login?next=`;
   - rol greșit duce la pagina de start a rolului.
   - Excluse: `/login`, `/api`, `/pitch`, `/brand`, `/_next` și asset-urile.

**Dacă e timp:**
- `GET /api/admin/accounts` (doar super-admin) pentru tabelul lui P5;
- `api/demo/reset` acceptă și super-admin, nu doar `hs_presenter`;
- limita de brief-uri pe utilizator, nu pe IP.

**După noaptea asta:**
- RLS pe roluri în locul lui „anon read”;
- limite persistente în DB (cele din memorie se pierd la fiecare instanță Vercel);
- `campaign_creators` în Realtime, ca agenția să vadă Accept-ul live;
- teste Vitest pe tranziții și un job CI cu `typecheck` + `lint` înainte de deploy (acum `deploy.yml` doar construiește și publică).

### P4 — Creatorul și agenția. Potrivire: mare, pentru că `/creator` și `/agency` sunt ale lui

**Până la 01:20:**
1. `/creator` (`src/app/(creator)/creator/page.tsx`):
   - creatorul logat vine din `getSessionUser()`, iar `?creator=` e ignorat pentru rolul `creator`;
   - adminul de agenție și super-adminul pot previzualiza `?creator=` doar în agenția lor.
2. „Ofertele mele” (componentă nouă în `src/components/creator/`):
   - lista din `GET /api/offers`;
   - Accept / Refuz → `PATCH /api/offers`, cu stări: „Așteaptă aprobarea brandului” (nu se poate acționa), „Acceptat” (deschide fluxul existent) și „Refuzat”;
   - mesajele de eroare din `ApiError.error`.
3. `/agency`: pentru `agency_admin`, agenția vine din sesiune, nu din cookie-ul `hs_agency`.
   - `loadCampaigns` și `loadCampaignDetail` din `src/components/agency/live-data.ts` rămân neschimbate.

**Dacă e timp:**
- badge cu statusul ofertei (Acceptat, Refuzat, Trimis) pe fiecare creator, pe pagina campaniei din agenție;
- reîncărcarea ofertelor la revenirea pe tab.

**După noaptea asta:** profilul creatorului (tarif, bio, poză), notificare pentru oferte noi, stări goale și de eroare pe telefon.

### P5 — Login, shell și admin. Potrivire: mare, pentru că are design-ul și preia shell-ul de la P1

**Până la 01:20:**
1. `src/app/login/page.tsx`:
   - Studio Noir, după `DESIGN.md`: email + parolă, un singur CTA, erori în română;
   - `signInWithPassword` cu `createBrowserSupabase()`;
   - redirect după rol (`creator → /creator`, `agency_admin → /agency`, `super_admin → /admin`) sau după `?next=`.
   - Primul la merge: PR-ul P2 B depinde de el.
2. Topbar (`src/components/shell/`):
   - chip cu contul și „Ieși” (`signOut` + `router.refresh()`);
   - pastilele de rol filtrate după rol;
   - comutatorul de agenție doar pentru super-admin.
3. `src/app/(admin)/admin/page.tsx`: doar super-admin. Arată agențiile (nume, culoare, nr. de creatori și de campanii) și campaniile fiecăreia, cu link spre pitch. Citește prin `createServerSupabase()`.

**Dacă e timp:**
- tabelul de conturi din `GET /api/admin/accounts` (P2);
- butonul de reset demo pentru super-admin;
- eroarea `Date.now()` din `isPresenterToken` (`src/lib/presenter.ts:51`), care apare la fiecare pagină în dev.

**După noaptea asta:** login pentru brand (link sau cont), meta tags pentru share, reverificarea zonelor de atingere și a textului mic din auditul de ieri, `README` și `docs` la zi.

### P3 — AI. Potrivire: medie la login, mare la îmbunătățirile AI

**Până la 01:20:**
1. Verificări cu helperii din `src/lib/auth.ts`:
   - `POST /api/match` → `requireAgencyAccess(body.agencyId)`;
   - `POST /api/audit-video` → creatorul clipului sau agenția.
   - `voiceover` și `concept-image` rămân publice (le folosește pitch-ul), cu limitele existente.
2. `allowLiveAiCall`: cheia limitei devine id-ul utilizatorului când există sesiune, altfel IP-ul.
3. Imaginile conceptelor din seed (VOLTZ, Lumina, Trotix): verifică câte au `imageUrl` (la 21:01 erau 0 din 12 la VOLTZ) și rulează pregenerarea.

**Dacă e timp:** în „Ofertele mele”, o frază „de ce ți se potrivește” din datele deja salvate de match (fără apel AI nou).

**După noaptea asta:** cote AI pe agenție, metrici de cost și latență, auditul video cu progres afișat.

## Ceas

| Ora | Poartă | Dacă o ratăm |
|---|---|---|
| 00:50 | PR A (P2) merge-uit; cele 43 de conturi există; contract în `SYNC_LOG.md` | P3, P4 și P5 lucrează pe forma din notă |
| 01:20 | Fiecare are pașii „Până la 01:20” pe localhost | tăiem după ordinea de mai jos |
| 01:20–01:45 | Merge în ordine: P5 (`/login`) → P2 B → P4 → P3; `typecheck` după fiecare | ce nu e verde rămâne pe branch, se termină mâine |
| 01:45–02:00 | Smoke pe producție (golden path 1–6) | `git revert -m 1` pe merge-uri, sau rămânem la `v1-pitch` |

**Ordinea tăierilor:** întâi `/admin` doar cu agențiile (fără conturi și reset), apoi imaginile seed și limitele pe utilizator ale lui P3, apoi badge-urile din agenție, apoi verificarea pe adminul de agenție. **Minimul care rămâne:** login creator + Accept / Refuz + Ieși.

## Riscuri

| Risc | Semn | Plan B |
|---|---|---|
| Login cu email dezactivat în Supabase | `signInWithPassword` din script dă eroare la 00:40 | P1 sau Martin îl pornesc din dashboard; altfel mutăm login-ul pe mâine |
| Bucle de redirect din proxy | `/login` redirecționează spre el însuși | matcher strict; testat fără sesiune înainte de merge |
| Brandul nu mai poate aproba pe pitch | 401 la aprobare | tranzițiile brandului rămân publice; testul 6 din golden path |
| Conflicte în topbar, `SYNC_LOG.md` sau `AGENTS.md` | conflict la merge | PR-uri mici; în `SYNC_LOG.md` păstrăm ambele note |
| Producția se strică la 2 noaptea | smoke picat | tag `v1-pitch` + revert; nu facem merge după 01:45 |
| Testul schimbă seed-ul VOLTZ | oferta lui Radu rămâne „accepted” | refacem `offer_status` după test sau reset demo |

## Verificare

- **Localhost:** golden path 1–6 cu cele 3 tipuri de cont, pe desktop și pe telefon (390 px).
- **curl:**
  - `PATCH /api/offers` fără sesiune → 401;
  - creatorul A pe oferta creatorului B → 403;
  - Accept pe o campanie `sent_to_brand` → 409;
  - adminul Wave cu `POST /api/campaigns` pentru `agencyId` Nova → 403;
  - aprobarea brandului `sent_to_brand → approved_by_brand` fără sesiune → 200, apoi revenim la starea inițială.
- `npm run typecheck` și `npm run lint` pe fiecare branch.
- Fără chei în commit, iar parola demo doar în `.env.local`.
- **După merge:** deploy-ul GitHub Actions e verde; pe producție paginile răspund 200, iar golden path-ul trece.
- **Curățenie:** ofertele modificate la test revin la starea din seed; campaniile de test sunt șterse.

## Ce scriu după aprobare

- Planul ca `docs/PLAN.md`, în PR-ul A.
- Câte un prompt scurt pentru P3, P4 și P5 (de lipit în sesiunea lor Claude), cu pașii de mai sus și contractul din `SYNC_LOG.md`.
- Apoi implementez doar partea P2 (PR A, apoi PR B), cu commit-uri pe numele tău.
