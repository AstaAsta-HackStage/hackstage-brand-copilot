# HackStage Brand Copilot — white-label pentru agenții de talente

**HackStage AI 2026** · 12–13 Decembrie · HALO Events Center · Provocarea 03: *Brand Partnerships* · Ticket `HS-2PFGS5`
**Demo live:** https://hackstage-brand-copilot.vercel.app · **Repo:** https://github.com/AstaAsta-HackStage/hackstage-brand-copilot

Platformă white-label (model „Shopify”) pentru agenții de talente: brandul trimite un brief, agenția alege creatorii cu **suprapunere minimă de audiență**, creatorul primește concepte și își încarcă clipul, un **audit video AI** prinde încălcările ANPC / concurență, iar brandul aprobă doar livrabilele curate.

## Flux demo (4 minute)
1. **Agenție** (`/agency`): upload brief PDF/URL → scor Exa AI Brand Risk + graf de suprapunere (`42% → 8%`).
2. **Creator** (`/creator`, mobil 390×844): 3 concepte TikTok + preview audio ElevenLabs → upload `.mp4` din galerie.
3. **QA Gate** (`/agency/campaigns/[id]`): auditul Gemini marchează lipsa `#ad` și produsul concurent la `00:07`; Realtime mobil → desktop.
4. **Pitch** (`/pitch/[slug]`, tab `01 · Proposal`) cu simulator de buget + QR → **Delivery Room** (tab `02 · Delivery Room`): Approve / Request Revision.

## Arhitectură
- **Next.js (App Router)** + Tailwind v4 + shadcn/ui, deploy pe Vercel.
- **Supabase** (Postgres + `pgvector` + Realtime + Storage). **Multi-tenant** prin `agency_id`; tenant implicit rezolvat prin `resolveAgencyId()`.
- **White-label:** culoarea agenției vine din `primaryColor` și setează `--brand` la runtime (Wave Talent Lab cobalt, Nova Records vermilion).
- **Optimizator**: selecție submodulară greedy pe matricea `creator_overlaps` + similaritate vectorială (`src/lib/ai/optimizer.ts`).
- **Demo Safe Mode:** cookie `hs_demo_safe=1` (în ghidul P3 apare și ca `?demoSafe=1`) → rutele AI returnează rezultate salvate (`meta.source = "cache"`).
- **Upload video:** browser → Supabase Storage direct (≤ 30 MB), apoi `POST /api/deliverables`.
- Rute API: `creators`, `campaigns`, `deliverables`, `brief`, `match`, `audit-video`, `voiceover`.

## Cine scrie unde
| Rol | Zonă |
|---|---|
| P1 | `supabase/`, `src/types/`, `src/lib/supabase/`, `src/lib/mock-data.ts`, shell, `globals.css` |
| P2 | `src/app/api/{creators,campaigns,deliverables,brief}/`, `src/lib/realtime.ts` |
| P3 | `src/app/api/{match,audit-video,voiceover}/`, `src/lib/ai/` |
| P4 | `src/app/(agency)/`, `src/app/(creator)/`, `src/components/{agency,creator}/` |
| P5 | `src/app/pitch/[slug]/`, `src/app/(brand)/`, `src/components/{pitch,brand}/` |
| P6 | `DESIGN.md`, `README.md`, `docs/`, `public/assets/`, `public/demo-samples/` |

Workflow: branch `feat/pN-<topic>` → PR către `main`; P1 face merge la 2 ore. Înainte de push: `npm run typecheck`.

## Biblioteci open-source (Art. 5.2)
| Pachet | Rol |
|---|---|
| `next`, `react`, `react-dom` | framework UI / rutare |
| `tailwindcss` (v4), `tw-animate-css` | stilizare |
| `shadcn/ui` (+ Radix UI) | componente UI |
| `lucide-react` | iconuri |
| `zod` | validare scheme (concepte, răspunsuri AI) |
| `@supabase/supabase-js` | bază de date, Realtime, Storage |
| `@xyflow/react` | graful de suprapunere a audienței |
| `recharts` | grafice buget / reach |
| `gsap`, `@gsap/react` | animații pitch microsite |
| `three`, `@react-three/fiber`, `@react-three/drei` | sferele 3D de audiență (hero Agenție / pitch) |
| `nuqs` | stare în URL (`?budget=`) |
| `qrcode.react` | cod QR live |

Fonturi (licență OFL, `next/font/google`): Manrope, IBM Plex Mono (DESIGN.md v2 · Studio Noir); pitch-ul folosește încă Cormorant Garamond, Space Grotesk, Inter, Space Mono până migrează.

## Modele și tool-uri AI folosite (Art. 5.2 / 9.2)
| Tool / model | Folosire în produs |
|---|---|
| Google Gemini 2.5 Flash (`@google/genai`) | citire nativă brief PDF/URL; audit video multimodal (ANPC, concurenți); concepte TikTok |
| Gemini `text-embedding-004` | embeddings creatori pentru `pgvector` |
| Exa AI (`exa-js`) | Brand Reputation Risk (căutare știri) |
| ElevenLabs (`@elevenlabs/elevenlabs-js`) | preview audio voiceover (cache în Supabase Storage) |
| Google Gemini (Veo) | generarea celor 2 clipuri de test din `public/demo-samples/` (marcate `AI-Assisted · EU AI Act` direct în video) |
| Nano Banana 3 / Ideogram 4.6 | doar pentru vizualele care îl menționează explicit (vezi `docs/asset-guide.md`) |
| Claude (Anthropic) | asistare la dezvoltare, documentație, brief-uri fictive, scripturi de QA |

**Transparență (Art. 9.2, EU AI Act):** tot conținutul generat de AI afișat în aplicație (concepte, audio, alerte de audit, imagini generate) poartă eticheta vizibilă `AI-Assisted · EU AI Act`. Auditul AI este un Pre-Check / Copilot — decizia finală aparține omului (QA Gate).

## Date și conformitate
- **Art. 9.5 (GDPR):** toate datele sunt **100% sintetice**: cei 40 de creatori, audiențele, tarifele, agențiile (*Wave Talent Lab*, *Nova Records*), brandurile (*VOLTZ Zero*, *Lumina Skin*) și brief-urile din `public/demo-samples/`. Fără scraping, fără persoane reale. Clipurile de test sunt **generate integral cu AI** (persoana din ele nu există) și poartă eticheta EU AI Act.
- **Art. 9.1:** asseturile din `public/assets/` sunt originale (SVG desenate de echipă), fără materiale cu copyright de la terți. Concurentul din clipul de test este brandul **fictiv** *RedPeak*; nu apar mărci reale.
- **Art. 5.2:** cod de aplicație scris după Sâmbătă 10:00; dependențele și tool-urile AI sunt declarate mai sus.

## Rulare locală
```bash
npm install
cp .env.example .env.local   # GEMINI_API_KEY, EXA_API_KEY, ELEVENLABS_API_KEY, SUPABASE_*
npm run dev
```
`hs_demo_safe=1` pornește modul cu răspunsuri salvate; butonul discret `Reset Demo` readuce campania la starea inițială.

## Resurse demo (`public/demo-samples/`)
- `VOLTZ_Energy_Brief.pdf`, `Lumina_Skin_Brief.pdf` — brief-uri fictive.
- `voltz-fail.mp4` (lipsă `#ad` + concurentul fictiv RedPeak la `00:07`), `voltz-pass.mp4` (curat, `#ad • Parteneriat Plătit` de la `00:01`). Ambele generate AI, etichetate.
- Design: `DESIGN.md`. Valori de token pentru `globals.css`: `docs/theme-tokens.css`.
