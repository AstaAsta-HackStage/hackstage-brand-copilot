# Design review — „să nu arate a AI slop” (P6, sâmbătă 12 dec)

> **Status 18:30:** review-ul de mai jos e pe v1 (temă deschisă, Cormorant). Între timp DESIGN.md v2 **Studio Noir** (P4 + P6) a înlocuit tema: fundal negru, Manrope + IBM Plex Mono, sfere 3D pe Agenție, doză 3D pe pitch. Punctele de temă (1), fonturi, culoare grafic și hero Agenție sunt **depășite / rezolvate de redesign**.
>
> **Rămase valabile (QA pe telefon real, Android Chrome, Vercel):**
> - 🔴 Date de test pe Vercel: campania „HACKSTAGE 0 €” apare prima pe `/brand` → **Reset demo** înainte de QA și de finală (P1).
> - 🟠 Ținte tactile < 40 px: „Reset demo” 24 px (P1, topbar); tab-uri pitch Propunere/Clipuri și (01)(02)(03) 24 px, „Înapoi la portal” 14 px, marcaje timeline 10–14 px (P5); link „Campanii” 16 px (P4).
> - 🟠 Text < 11 px: vitrina (57 texte), pitch (37), `/brand` (15) — greu de citit pe telefon și proiector (P5).
> - 🟠 Engleză rămasă: descriere campanie + card risc (P1/P2), constatări audit „No #ad…”, „No change needed” (P3), reguli brief pe Creator (P1), bio creatori în vitrină (P1).
> - 🟡 Marcaje audit după finalul clipului de ~10 s (P3).
> - ✅ Fără overflow orizontal, ~60 fps peste tot, fără erori JS, încărcare < 4 s.

> Făcut pe local (`npm run dev`, date mock) la 1440×900 și 390×844, raportat la `DESIGN.md`.
> Fiecare punct: **ce se vede → de ce pare generat → ce schimbi concret**. Prioritate: 🔴 face cea mai mare diferență pe proiector · 🟠 vizibil · 🟡 finisaj.
> Regula de aur: juriul vede 4 minute. Repară întâi ce apare în demo (Agenție → campanie VOLTZ → telefon Creator → pitch hero → Approve).

---

## Ce merge deja (nu atingeți)
- **Pitch hero (P5):** obsidian + Cormorant + auriu, KPI pe linie subțire, doza VOLTZ ca vizual. Are identitate. Ăsta e nivelul la care trebuie adus restul.
- **Creator pe mobil (P4):** carduri pline, text mare, buton de upload lipit jos. Curat și utilizabil.
- **Graful de overlap:** e singurul element „al nostru” din toată Agenția — trebuie scos în față, nu micșorat.

---

## P1 — temă globală (`globals.css`, topbar) — cel mai mare câștig cu cel mai puțin cod

1. ✅ **FĂCUT de P6** (valorile din `:root` + tokenuri noi `obsidian/ivory/gold/amber/*-soft/*-line`; niciun nume schimbat, fonturile neatinse). P1: nu suprascrie la merge. — Era: **Tema e încă shadcn neutru** (alb pur `oklch(1 0 0)`, gri rece, umbre standard). `DESIGN.md` §2 cere canvas **cald** `#F8F7F4`, carduri albe cu hairline `#E4E4E7` și umbră caldă `0 2px 4px rgba(43,38,32,.06), 0 14px 24px -10px rgba(43,38,32,.14)`.
   → Înlocuiește valorile (nu numele) din `:root` cu cele din `docs/theme-tokens.css`. O singură modificare schimbă toată Agenția și Creatorul din „template” în „produs”.
   *(Notă: comentariul din `globals.css` spune „P6 replaces the token VALUES” — dacă preferi, P6 face PR-ul, cu acordul tău.)*
2. 🟠 **Topbar:** pe mobil iconițele Agenție/Creator/Brand și Demo Safe au < 40px. → `min-h-11 min-w-11` pe pastile.
3. 🟡 **Badge-ul „N” de la Next.js dev** acoperă butonul de upload pe mobil — doar în dev, dispare pe Vercel. Nu e nevoie de nimic, doar să știm.

## P1 — texte din `mock-data.ts` (copy-ul e jumătate din „AI vibe”)

4. 🔴 **Engleză în UI românesc:** obiectivul campaniei („Launch VOLTZ Zero…”, apare și în hero-ul pitch-ului), textul Exa Risk, regulile din brief („Name VOLTZ Zero within…”), bio-urile creatorilor, `brandFeedback` („Love the can-sound beat…”), alertele audit. Amestecul RO/EN e semnul nr. 1 de „generat”.
   → Traducere naturală, scurtă. Ex: *„Lansăm VOLTZ Zero la studenții din orașele mari, în sesiunea de iarnă. Vrem cât mai mulți oameni noi, nu aceiași fani de trei ori.”*
5. 🔴 **Replici forțate în conceptele TikTok:** „Watch this.”, „Pssst-ul devine hi-hat”, „focus mode on”, „Unu… doi… trei… și ULTIMUL!”, iar „zero zahăr, energie full” apare de 3–4 ori în același clip.
   → Mesajul obligatoriu **o singură dată**, la final. Restul — cum ar vorbi omul real. Ex. Mara: *„Am făcut un beat doar din sunetul unei doze. Ascultă până la drop.”* · Radu: *„Ultima rundă, 1 la 4. Nu promit nimic.”* (Șabloanele din `src/lib/ai/fallback.ts` ale lui P3 sunt deja pe tonul bun — folosiți-le ca model.)
6. 🟠 **Audit fail (P1 + P3):** concurentul e „Thunder Rush”, clipul arată RedPeak; markeri la 11–23 s pe clip de 10 s. (detaliat în raportul QA)

## P4 — Agenție (`/agency`, `/agency/campaigns/[id]`)

7. 🔴 **`/agency` e layout-ul „landing AI” clasic:** eyebrow mono mic „BRIEF NOU · WAVE TALENT LAB” → titlu centrat „De la X la Y în 10 secunde.” → 3 rânduri gri centrate → card centrat → pastile cu iconița ✨ `Sparkles`. Exact ce generează orice tool.
   → Scoate `Sparkles` din `brief-intake.tsx` (pune iconița de fișier PDF sau nimic). Titlu mai scurt și concret, aliniat la stânga cu dropzone-ul: *„Brief nou”* + sub el *„Trage PDF-ul. Restul îl facem noi.”* Subtitlul de 3 rânduri → o propoziție.
8. 🔴 **Butonul principal „Analizează brief-ul” e albastru șters (disabled)** și e primul lucru colorat de pe ecran — arată stricat pe proiector.
   → Ascunde-l până există fișier/URL, sau stare disabled gri neutru, nu albastru pal.
9. 🟠 **KPI-urile din campanie:** etichetele mono se rup pe 2–3 rânduri („COST / VIZUALIZARE”, „OVERLAP AUDIENȚĂ”), pe mobil „→ 8%” intră peste coloana vecină și „12.000 EUR” e tăiat.
   → Etichete scurte („Reach unic”, „Overlap”, „Cost/view”, „Total”), `whitespace-nowrap`, pe mobil grilă 2×2.
10. 🟠 **Toggle-ul „Clasic · cei mai mari / Optimizat · reach unic” se rupe pe 2 rânduri** în ambele butoane.
    → „Clasic” / „Optimizat”. Explicația merge în tooltip sau sub graf.
11. 🟠 **Graful e momentul „wow” și e mic:** noduri gri foarte șterse, etichete minuscule, mult gol. 
    → Nodurile neselectate mai vizibile (opacitate 0.5, nu 0.2), etichete de procent mai mari pe muchiile roșii, animație scurtă la comutarea Clasic → Optimizat (muchiile roșii se sting). Pe proiector trebuie citit de la 10 m.
12. 🟡 **Avatare cu inițiale în cerc albastru** (MB, RR, AL) peste tot — semn de template.
    → Avatar neutru (cerc `#F4F4F5`, inițiale gri închis) sau culoarea nișei (muzică/gaming/fitness/street) — dă și sens vizual mix-ului.
13. 🟡 **Exa Risk are text tăiat cu „…”** în 3 bullet-uri la rând — pare umplutură.
    → 2 bullet-uri scurte, întregi, fără trunchiere.

## P4 — Creator (`/creator`)

14. 🟡 **Pastilele de schimbat creatorul** (@mara.beats, @radu.respawn…) sunt vizibile ca și cum ar fi parte din app-ul creatorului. Pe telefon, în demo, confuzează.
    → Ascunse în spatele unui buton mic „Demo” sau mutate jos.
15. 🟡 Avatar „RR” albastru → vezi punctul 12.

## P5 — Pitch (`/pitch/voltz-genz-energy`) și `/brand`

16. 🔴 **Graficul de buget e un bar chart Recharts albastru** (`#2563EB`) pe o pagină obsidian/aur — singurul element care rupe stilul de lux. Eticheta „Mix optimizat AI” e exact formularea care sună generat.
    → Bare în auriu `#C6A87D` vs. gri `#D6D3CD`, fără grid, fără axa Y cu 0/300/600/900/1200; o singură cifră mare deasupra fiecărei bare. Eticheta: „Selecție clasică” / „Mixul nostru”.
17. 🟠 **Fiecare secțiune are același șablon:** titlu serif lung + subtitlu gri de 1–2 rânduri + grilă. Șase la rând → monoton, „generat”.
    → Titluri de 3–6 cuvinte: „Bugetul”, „Creatorii”, „Siguranță”, „Scenarii”. Taie subtitlurile unde titlul se explică singur.
18. 🟠 **Copy de marketing gol:** „Garanția „Zero Surprize” înainte de postare”, „Mix Verificat Brand-Safe”, „Brand-Safety Creatori și reguli legale pentru VOLTZ Energy”.
    → Spune faptul, nu sloganul: *„Fiecare clip e verificat înainte să-l vezi: #ad, concurenți, mesajele din brief.”*
19. 🟠 **Prea multe etichete mono UPPERCASE** (34 în `components/pitch`, 16 în `components/brand`). Când totul e eyebrow, nimic nu iese în evidență.
    → Păstrează mono doar pentru cifre și timestamp-uri (`00:07`, `42% → 8%`); etichetele de secțiune în Inter normal.
20. 🟡 **Lista de creatori:** pătrate negre cu inițiale + bio în engleză. → bio în RO (P1), avatar ca la punctul 12.
21. 🟡 **Storyboard-ul pe telefon** repetă textul din stânga, doar mai mare. → Un cadru vizual (poza hero VOLTZ, timestamp, overlay „#ad”) în loc de text.
22. 🟡 **Delivery Room:** timeline-ul arată 00:26 lângă un video de 0:10 (date mock, punctul 6).

---

## Ordinea recomandată (ce rezolvă cel mai mult în cel mai puțin timp)
1. ✅ ~~**P1:** valorile de temă din `docs/theme-tokens.css` → `globals.css` (punctul 1)~~ — făcut de P6.
2. **P1:** copy RO în `mock-data.ts` + conceptele rescrise (4, 5) — 30–45 min.
3. **P4:** scoate ✨, scurtează hero-ul `/agency`, repară KPI și toggle (7–10) — 30 min.
4. **P5:** grafic buget auriu + titluri scurte + fără slogane (16–18) — 30 min.
5. Restul (🟡) doar dacă rămâne timp după QA-ul de la 01:00.

## Mesaj scurt pentru grup
```
Design review P6 → docs/design-review.md pe P6. Top 4:
P1: am pus eu (P6) valorile de temă din DESIGN.md în globals.css (doar valori + tokenuri noi, niciun nume schimbat) — nu le suprascrie la merge. Te rog traduce în RO textele EN din mock-data și taie "Watch this / pssst / energie full x3" din concepte.
P4: scoate iconița Sparkles din brief-intake, hero /agency mai scurt și aliniat stânga, KPI fără etichete rupte, toggle "Clasic / Optimizat".
P5: graficul de buget în auriu, nu albastru, fără "Mix optimizat AI"; titluri de secțiune scurte; fără "Garanția Zero Surprize".
```
