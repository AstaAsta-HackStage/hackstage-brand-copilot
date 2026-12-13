# Plan: runda 2. Conturi de brand, creatorul băiat pe clip, oferte variate, clipuri pe pitch (02:25 → ~03:30)

## Context

Login-ul pentru creatori, admini și super-admin e pe producție (PR #51–#60). Echipa a cerut încă o rundă, cât mai scurtă, cu aceiași patru oameni (P2, P3, P4, P5):

1. **Clipul aprobat VOLTZ apare ca fiind al Marei Constantinescu, dar în video e un băiat.** În seed, clipul `e…02` (`/demo-samples/voltz-pass.mp4`, `brand_approved`) e pus pe `C.maraBeats`. `src/lib/mock-data.ts:1128`.
2. **Conturi pentru branduri.** Brandul logat acceptă sau refuză fiecare creator propus. Pitch-ul și `/brand` rămân vizibile fără cont. Acțiunile (creatori, campanie, clipuri) cer contul brandului.
3. **Ofertele sunt prea puțin variate.** Acum doar `@mici.si.covrigi` are o ofertă pe care o poate accepta:
   - VOLTZ: 3 oferte `accepted` + 1 `sent`;
   - Lumina și Trotix: toate `pending`.
4. **Clipul creatorului trebuie să apară pe pitch-ul public al campaniei după ce brandul îl aprobă.** Acum pitch-ul doar numără clipurile (`pitch-client.tsx:244`).

**Decizii luate cu tine:**
- **Timp:** cât mai rapid. Planul are o tăiere clară.
- **Acceptarea:** brandul decide pe fiecare creator.
- **Clipul:** apare pe pitch după aprobarea brandului.
- **Ce rămâne public:** pitch-ul și `/brand`; acțiunile cer cont.

## Decizii tehnice (P2, fără întrebări în plus)

- **Băiatul de pe clip:** clipul `e…02` trece la **Radu Stoica (`@radu.respawn`)**. Radu are deja oferta VOLTZ acceptată și primul clip respins (`voltz-fail.mp4`), deci povestea e: „a refăcut clipul și brandul l-a aprobat”. Mara rămâne în campanie, cu oferta `sent`. *De verificat pe video că e același băiat în ambele clipuri. Dacă nu e, clipul trece la alt băiat din VOLTZ.*
- **Seed v5:**

| Campanie | Starea campaniei | Creatori |
|---|---|---|
| VOLTZ (Wave) | `sent_to_creators` | Radu `accepted` (clip respins + clip aprobat); Alex `accepted` (clip `ai_checked`); **Mara `sent`**; Mici `sent` |
| Lumina (Wave) | **`sent_to_creators`** (brandul a aprobat toți creatorii) | **Eliza `accepted`**, cu clip nou `lumina-pass-eliza.mp4` în `agency_approved`, deci așteaptă brandul în Delivery Room; **Alex `sent`**; **Ioana `sent`** |
| Trotix (Nova) | `sent_to_brand` | toți cei 4 creatori `pending`; brandul încă n-a decis (aici se face demo-ul de acceptare pe creator) |

  Creatori care pot răspunde la o ofertă: Mara, Mici, Alex, Ioana (4, față de 1 acum). Creatori care au deja studio: Radu, Alex, Eliza.
- **Coloana nouă `campaign_creators.brand_status`:**
  - valori `pending | approved | rejected`, implicit `pending`, cu `check`;
  - migrare aditivă, deci codul de acum nu se strică;
  - schema: `BRAND_STATUSES`, iar `CampaignCreator.brandStatus` e opțional.
- **Rolul `brand`:**
  - `app_metadata { role: "brand", agency_id, campaign_ids: [uuid] }`, `ROLE_HOME.brand = "/brand"`;
  - conturile: `brand.voltz@example.com`, `brand.lumina@example.com`, `brand.trotix@example.com`, cu aceeași parolă demo;
  - un cont de brand care deschide `/agency`, `/creator` sau `/admin` e trimis pe `/brand`.

## Golden path

- [ ] 1. Fără cont: pe `/brand` (VOLTZ), clipul aprobat e al lui **Radu Stoica**. Pe `/pitch/voltz-genz-energy`, secțiunea „Clipuri livrate” îl arată.
- [ ] 2. Fără cont, pe `/pitch/trotix-campus-ride`: Accept / Refuz la creatori și „Aprobă campania” duc la `/login?next=/pitch/…`.
- [ ] 3. Logat cu `brand.trotix`: acceptă 3 creatori, refuză 1, apoi aprobă și trimite. Doar cei 3 primesc oferta `sent`; cel refuzat nu vede nimic.
- [ ] 4. Logat cu `mara.beats` (VOLTZ) sau `ioana.zice` (Lumina): vede oferta și o acceptă (fluxul existent).
- [ ] 5. Logat cu `brand.lumina`, în `/brand`: aprobă clipul Elizei, care apare apoi pe `/pitch/lumina-skin-glow`, la „Clipuri livrate”.
- [ ] 6. Fără cont, „Aprobă clipul” din Delivery Room cere login; adminul Wave primește 403 la aprobarea brandului.

## Plan pe persoană

### P2 — date, conturi, rute (eu, cu tine). Primul la merge, ~25 min

0. **Salvez versiunea care merge acum**, ca la `v1-pitch`: tag-ul `v2-login` pe `main` (`58a7def`, login live, golden path verificat pe producție), împins pe GitHub. Dacă runda asta strică ceva, revenim la el.
1. **Seed v5** în `src/lib/mock-data.ts`:
   - `e…02` → `C.raduRespawn`;
   - ofertele din tabelul de mai sus;
   - Lumina trece în `sent_to_creators`;
   - clip nou `e…04` (Eliza, Lumina, `agency_approved`);
   - `brandStatus` pe fiecare rând (VOLTZ și Lumina `approved`, Trotix `pending`).

   Helper-ul `campaignCreator()` primește `brandStatus`. Mai trebuie actualizate:
   - `supabase/seed/rows.ts` și `src/lib/supabase/mappers.ts`, pentru `brand_status`;
   - invarianții din `src/lib/mock-data.ts:1284` și `supabase/seed/invariants.ts`.
2. **Migrare** `supabase/migrations/2026121303xxxx_brand_status_reset_v5.sql`:
   - `alter table … add column brand_status …`;
   - `reset_demo` v5, generat cu `npx tsx supabase/seed/reset-sql.ts --write`.

   O aplic pe Supabase **după ce îmi dai ok**, apoi rulez reset-ul.
3. **`scripts/create-demo-accounts.mjs`:** cele 3 conturi de brand, legate de id-urile campaniilor din seed.
4. **`src/lib/auth.ts`:**
   - `SessionUser.campaignIds`;
   - `canActAsBrand(user, campaign)` (brandul campaniei sau super-adminul);
   - `requireBrandAccess(campaign)`.

   **`src/lib/routes.ts`:** rolul `brand` în `ACCOUNT_ROLES` și `ROLE_HOME`.
5. **Rute:**
   - **Status campanie:** mutările brandului (`sent_to_brand → approved_by_brand | draft`) cer brandul. `approved_by_brand → sent_to_creators` cere brandul sau agenția. La aprobare, creatorii rămași `pending` devin `approved`. La trimitere, doar ofertele cu `brand_status = approved` devin `sent`.
   - **Nou: `PATCH /api/campaigns/[id]/creators`** `{ creatorId, decision: "approved" | "rejected" }`:
     - doar brandul campaniei, doar cât campania e în `sent_to_brand`;
     - răspunde `{ creator: CampaignCreator }`;
     - erori: 401, 403, 404, 409.
   - **`/api/deliverables`:** `brand_approved`, `revision_requested` și `brandFeedback` cer brandul campaniei.
   - **`GET /api/offers`:** ascunde ofertele refuzate de brand.
6. **Contractul** în `schema.ts` și o notă în `SYNC_LOG.md`, **primele, în ~10 min**, ca P3, P4 și P5 să lucreze pe ele. Apoi PR, merge, deploy.

### P5 — pitch și brand. Potrivire: cea mai mare, ~45 min

1. **Pitch, lista de creatori** (`creator-roster.tsx`):
   - brandul logat vede Accept / Refuz la fiecare creator → `PATCH /api/campaigns/[id]/creators`;
   - starea se vede pe card: „Acceptat”, „Refuzat”, „De decis”;
   - fără cont, butoanele duc la `/login?next=/pitch/<slug>`.
2. **„Aprobă campania & trimite”** (`pitch-qr-footer.tsx`): la fel, cere contul brandului. Pe 401 sau 403 arată „Intră ca brand”.
3. **Secțiunea nouă „Clipuri livrate” pe pitch:** clipurile `brand_approved` din `campaign.deliverables`, cu video, poster, creator și eticheta `AI-Assisted · EU AI Act`. Se ascunde când nu există niciun clip. Datele vin din `GET /api/campaigns/[id]`, deja public.
4. **Delivery Room** (`delivery-room.tsx`): aprobarea și cererea de revizie cer contul brandului (401 → „Intră ca brand”). Fără cont, pagina rămâne vizibilă.
5. **Topbar și login:**
   - rolul `brand` are chip-ul cu emailul și „Ieși”;
   - după login, brandul ajunge pe `next` sau pe `/brand`;
   - `/brand` deschide direct campania brandului logat.
6. **`pitch-fallback-data.ts`:** clipul VOLTZ trece de la „Mara Ionescu” la Radu Stoica, ca datele de rezervă să fie aceleași cu seed-ul.

### P4 — agenția și creatorul. ~30 min

1. **Pagina campaniei din agenție** (`campaign-workspace.tsx`): lângă badge-ul ofertei, decizia brandului pe fiecare creator: „Brand: acceptat”, „Brand: refuzat”, „Brand: de decis”, din `brandStatus`.
2. **`/creator`:**
   - verifică pe conturile noi că mai multe oferte `sent` și un creator cu două campanii (Alex: VOLTZ acceptat + Lumina `sent`) se văd corect în „Ofertele mele”;
   - un rând refuzat de brand nu apare (îl filtrează serverul).
3. **Upload** (`upload-audit.tsx`): după încărcare, clipul ajunge pe drumul agenție → Delivery Room. Verifică cu Eliza (Lumina) că studioul se deschide și pentru Lumina.

### P3 — AI. ~30 min

1. **Auditul de rezervă pentru clipul Elizei:** `getFallbackAudit("/demo-samples/lumina-pass-eliza.mp4")` întoarce `MOCK_AUDIT_LUMINA_PASS`. Fixture-ul l-a scris P2 în seed.
2. **`mixForBrandChoice(campaign)`** în `src/lib/ai/optimizer.ts`: funcție pură care refolosește `computeMixMetrics` și reface `MixMetrics` (reach unic, cost, CPV) fără creatorii refuzați de brand. P5 o folosește pe pitch, ca cifrele să corespundă creatorilor rămași.
3. **Testele din `src/lib/ai/__tests__/`:** actualizează-le dacă depind de autorul clipului `voltz-pass.mp4` sau de ofertele din seed.

## Ceas

| Ora | Poartă | Dacă o ratăm |
|---|---|---|
| ~02:35 | Contractul P2 în `SYNC_LOG.md` + `schema.ts` (push pe P2) | ceilalți lucrează pe nota din `SYNC_LOG.md` |
| ~02:55 | PR-ul P2 merge-uit, migrarea aplicată, reset v5, conturile de brand create | P2 tace ruta pe creator; brandul aprobă tot mixul |
| ~03:15 | PR-urile P5, P4, P3, pe localhost | tăiem după ordinea de mai jos |
| 03:15–03:30 | Merge P5 → P4 → P3, golden path pe producție (Chrome headless, ca data trecută), reset demo | `git revert -m 1` pe merge-uri, sau revenim la tag-ul `v2-login` |

**Ordinea tăierilor:**
1. `mixForBrandChoice` (P3);
2. badge-urile cu decizia brandului din agenție (P4);
3. clipul Elizei pe Lumina (rămâne doar clipul lui Radu pe VOLTZ);
4. acceptarea pe fiecare creator (brandul aprobă tot mixul, dar cu cont).

**Minimul care rămâne:** clipul pe Radu, ofertele variate, conturile de brand cu acțiunile protejate, „Clipuri livrate” pe pitch.

## Riscuri

| Risc | Plan B |
|---|---|
| Migrarea pe DB-ul comun | E aditivă (coloană cu valoare implicită), deci codul vechi merge; o aplic doar cu ok-ul tău |
| Demo-ul de la prezentare se baza pe aprobarea brandului fără cont | Parola demo e aceeași; prezentatorul se loghează ca `brand.trotix` înainte |
| Bug de navigare care apare doar pe producție (ca la login) | Testez pe `next build && next start` local și pe producție, în Chrome headless |
| Conflicte în `mock-data.ts`, `SYNC_LOG.md`, pitch | Doar P2 scrie în seed; P5 doar citește tipurile; notele din `SYNC_LOG.md` se păstrează toate |
| Clipul `voltz-pass.mp4` nu e cu același băiat ca `voltz-fail.mp4` | Îl pun pe alt băiat din VOLTZ, care trece pe `accepted` |

## Verificare

- **curl, pe fiecare rută nouă sau schimbată:** fără cont 401, brandul altei campanii 403, adminul Wave la aprobarea brandului 403, brandul corect 200, decizie pe o campanie care nu e `sent_to_brand` 409.
- **Chrome headless** pe build-ul de producție local, apoi pe producție: golden path 1–6, la 390 px și 1280 px, 0 erori JavaScript.
- `npx tsc --noEmit`, lint și `npm run db:seed:dry` (invarianții) pe fiecare branch.
- **Curățenie:** reset demo cu `superadmin` la final; datele de test șterse; parola rămâne doar în `.env.local`.

## După aprobare

- Planul ajunge în `docs/PLAN.md`. Scriu câte un prompt pentru P3, P4 și P5, de lipit în sesiunea lor.
- Încep cu contractul P2 (`schema.ts` + `SYNC_LOG.md`), apoi seed-ul, migrarea, conturile și rutele. Cer ok-ul tău înainte de migrare, push și merge.
