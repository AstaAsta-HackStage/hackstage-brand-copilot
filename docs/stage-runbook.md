# Ghid de scenă — Finala HackStage AI 2026 (duminică 13 dec, 11:00)

> Pentru oricine prezintă (nu neapărat P6). 4:00 demo + 3:00 Q&A.
> Textul complet de spus e în `docs/pitch-script.md`; aici e **cine, unde, pe ce dă click și când**.
> `BASE` = URL-ul Vercel: **https://hackstage-brand-copilot.vercel.app**

---

## 1. Cine stă unde

| Persoană | Ecran | Ce ține deschis înainte de start |
|---|---|---|
| **Speaker** (P6 sau co-speaker de rezervă) | microfon, fără laptop | `docs/pitch-script.md` pe telefon, cronometru |
| **Operator Agenție** (P4) | Laptop 1 → proiector | Tab A: `BASE/agency?agency=wave-talent-lab` · Tab B: campania VOLTZ · Tab C: videoul backup (pauzat, ecran complet gata) |
| **Operator Creator** (P3 sau P2) | Telefon oglindit pe proiector | `BASE/creator?campaign=d0000000-0000-4000-8000-000000000001&creator=c0000000-0000-4000-8000-000000000005` · `voltz-fail.mp4` salvat în galerie |
| **Operator Brand** (P5) | Laptop 2 (sau Laptop 1, tab D) | Tab D: `BASE/pitch/voltz-genz-energy` · Tab E: `BASE/brand?campaign=d0000000-0000-4000-8000-000000000001` |
| **Rezervă** (P1) | lângă scenă | laptop cu videoul backup + hotspot telefon |

**Speaker de rezervă:** stabilit până la 09:45. Dacă P6 pleacă (Brașov ~12:00), co-speaker-ul a repetat scriptul de min. 2 ori.

## 2. URL-uri exacte

| Ce | URL |
|---|---|
| Agenție (Wave) | `BASE/agency?agency=wave-talent-lab` |
| Campania demo VOLTZ | `BASE/agency/campaigns/d0000000-0000-4000-8000-000000000001` |
| Creator `@radu.respawn` pe VOLTZ | `BASE/creator?campaign=d0000000-0000-4000-8000-000000000001&creator=c0000000-0000-4000-8000-000000000005` |
| Pitch — 01 · Propunere & Buget | `BASE/pitch/voltz-genz-energy` |
| Pitch — tab Clipuri | `BASE/pitch/voltz-genz-energy?tab=deliverables` |
| Pitch ca client (ce deschide QR-ul) | `BASE/pitch/voltz-genz-energy?budget=15000&view=client` |
| Portal Brand (Approve) | `BASE/brand?campaign=d0000000-0000-4000-8000-000000000001`: **folosiți link-ul cu `?campaign=`**; fără el, `/brand` poate deschide altă campanie (Lumina sau una de test) |
| Agenția 2 (dacă arăți white-label) | `BASE/agency?agency=nova-records` (roșu `#E11D48`) |

Fișiere demo: `BASE/demo-samples/VOLTZ_Energy_Brief.pdf`, `voltz-fail.mp4` (fără #ad, RedPeak la 00:07), `voltz-pass.mp4` (curat). Clipuri din roster: `voltz-pass-alexandra.mp4` (@alex.lifts.cluj), `lumina-pass-eliza.mp4` (@eliza.glowup, campania **Lumina Skin**, apare în QA Gate / Delivery Room Lumina după ce P1 îl leagă în mock-data + DB; pe 12 dec, 20:40 încă nu era legat). Copii locale pe Laptop 1 (Desktop) și pe telefon.

## 3. Click cu click (cronometrat)

| Timp | Cine | Click | Ce trebuie să apară |
|---|---|---|---|
| 0:00–0:35 | Speaker | — (slide 1 din `docs/pitch-slides.html`, F = fullscreen) | „0 creatori pe wbt.ro” |
| 0:35–1:35 | Op. Agenție | Tab A → derulează sub hero → trage `VOLTZ_Energy_Brief.pdf` în „Trage brief-ul aici” (sau chip-ul **VOLTZ Zero** de la *Demo rapid*) | analiza → card Exa Risk → graf suprapunere. Comută mixul pe **„Optimizat · reach unic”**: **42% → 8%**, **+35%** reach |
| 1:35–2:25 | Op. Creator | Telefon: concepte → preview audio (eticheta AI vizibilă) → **„Încarcă video din galerie”** → alege `voltz-fail.mp4` → **„Trimite către Agenție”** | Raport AI pe secunde: **2 alerte** — lipsă `#ad` + RedPeak la **00:07**. Pe Laptop 1 (Tab B, QA Gate) clipul apare „nou · live” |
| 2:25 | Op. Agenție | Tab B (`?tab=qa`) → la clipul `@alex.lifts.cluj` („De verificat”) → **„Aprobă pentru Brand”** | Clipul trece în Istoric. **Fără pasul ăsta, pe `/brand` nu există niciun clip de aprobat** (cel al lui `@mara.beats` e deja aprobat în starea inițială). |
| 2:25–3:15 | Op. Brand | Tab D: arată QR-ul (juriul scanează) → mișcă sliderul **15.000 → 20.000 €** → tab **Clipuri** (sus-dreapta) → Tab E (`/brand?campaign=…0001`) → la clipul `@alex.lifts.cluj` → **„Aprobă clip”** | Doar clipuri curate („ANPC #ad prezent”) → „Aprobat pentru postare” |
| 3:15–3:45 | Speaker | Slide final (`agency_id`, multi-tenant) | „Mulțumim!” |

Dacă trece de 3:50 → taie din 2:25–3:15, dar păstrează QR-ul.

## 4. Înainte de a urca pe scenă (T-15 min)

> **Reset demo e obligatoriu înainte de FIECARE rundă** (fiecare repetiție, fiecare QA: 01:00, 08:30, fiecare trecere prin demo) **și înainte de finală.** După fiecare rundă, starea e murdară: clipul `@alex.lifts.cluj` e deja aprobat, `voltz-fail.mp4` e deja urcat, iar pe `/brand` nu mai e nimic de aprobat. Fără reset, următoarea rundă pică la 2:25.
>
> Pe scurt: **Reset demo → verifică `/brand` = VOLTZ → verifică QA Gate: `@alex.lifts.cluj` „De verificat” → abia apoi start.**

- [ ] **Reset doar după ce P1 confirmă că migrarea `reset_demo v4` e aplicată pe Supabase.** Cu v3, reset-ul readuce seed-ul vechi (texte în engleză, clipuri vechi).
- [ ] Laptop 1: în topbar apasă punctul de **Reset demo** (dreapta) → apare „Resetezi demo-ul? ✓ ✕” → **✓**. Pagina se reîncarcă curată.
- [ ] **Nicio campanie de test:** pe `/brand` campania selectată e **VOLTZ Energy** (nu „HACKSTAGE” sau alt brief urcat de probă). Dacă apare alta, Reset demo din nou. Nu urcați brief-uri de test pe Vercel după reset.
- [ ] **Duminică (ziua finalei): zero brief-uri / campanii de test pe Vercel.** Testele se fac doar pe `localhost`. Campaniile noi ies primele în liste (ex. „AuditZeroCreator”, „Shard1 ProbeBrand” din 12 dec).
- [ ] **Demo Safe** (butonul din topbar) **ON** pe Laptop 1, Laptop 2 și telefon — e cookie per browser (`hs_demo_safe=1`), trebuie pornit pe fiecare dispozitiv.
- [ ] Agenția activă = **Wave Talent Lab** (punct albastru în topbar).
- [ ] În QA Gate (Tab B), clipul `@alex.lifts.cluj` e la „De verificat” (încă **neaprobat** — îl aprobi live la 2:25).
- [ ] Toate tab-urile din §1 deschise și încărcate o dată (cache cald).
- [ ] Pe `/agency`, sferele 3D din hero se încarcă (pe telefon e normal ca pitch-ul să arate doza ca imagine statică, iar `/creator` să nu aibă 3D).
- [ ] Telefon: Wi-Fi conectat, mod avion off, luminozitate max, notificări oprite (Nu deranja), oglindire testată.
- [ ] Laptop: notificări oprite, zoom browser 100%, bara de bookmark-uri ascunsă.
- [ ] Videoul backup OpenScreen deschis local, pe pauză.

## 5. Dacă ceva pică

| Problemă | Ce faci (fără să te oprești din vorbit) |
|---|---|
| Wi-Fi lent / pică | Demo Safe e deja ON → AI-ul răspunde din cache. Treci pe hotspot telefon (P1). |
| Upload PDF nu merge | Butonul **Demo rapid** din zona de brief. |
| Telefonul nu urcă clipul | Op. Agenție arată clipul din QA Gate (Tab B) — alertele vin din cache. |
| Oglindirea telefonului pică | Op. Agenție deschide URL-ul creatorului pe Laptop 1 și face pașii acolo. |
| QR nu se scanează | Speaker citește: „îl primiți și pe link”; Op. Brand continuă cu sliderul. |
| Eroare / ecran alb | F5 o dată. Dacă tot nu, **Tab C: videoul backup**, speaker povestește peste. |
| Totul pică | Videoul backup cap-coadă + scriptul. Nu explica problema mai mult de o propoziție. |

## 6. Q&A (3 min)

Battle cards în `docs/pitch-script.md` (inclusiv „Clipurile sunt filmate sau generate?” → Gemini Veo, etichetate EU AI Act, RedPeak fictiv). Op. Agenție ține Tab B deschis — dacă juriul cere, urcă `voltz-pass.mp4` live și arată 0 alerte.
