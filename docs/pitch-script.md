# Pitch Finala Live — 4:00 max (țintă 3:45) + Q&A 3:00

## Logistică
- Dacă pleci spre Brașov la ~12:00: stabilește dimineață ordinea pe scenă sau desemnează un **co-speaker de rezervă** care știe scriptul.
- Pe scenă: laptop Agenție (P4), telefon Creator cu `clip_a_fail_test.mp4` salvat în galerie, ecran mare cu QR. Backup: videoul OpenScreen local + `demoSafe=1`.
- Reset Demo înainte de intrare. Telefon: mod avion off, Wi-Fi conectat, luminozitate max.

## Script cronometrat
| Timp | Vorbește | Pe ecran | Text |
|---|---|---|---|
| 0:00–0:35 | Tu | Slide/landing: „0 creatori pe wbt.ro” | „Astăzi, pe wbt.ro sunt listați zero creatori. Brandurile își trimit brief-urile pe email, agențiile gestionează campanii în Excel și DM-uri, sponsorii plătesc de trei ori aceiași fani, iar o singură scăpare fără #ad înseamnă amendă ANPC. Noi am construit un Shopify white-label pentru agenții de talente.” |
| 0:35–1:35 | Tu + P4 | `/agency` → upload `VoltPulse_Zero_Brief.pdf` → Exa Risk + graf | „Încărcăm brief-ul PDF pentru VoltPulse Zero, buget 15.000 de euro. În câteva secunde avem scorul de reputație Exa AI Brand Risk și graful de suprapunere a audienței. În loc să luăm top creatori din aceeași bulă cu 42% fani dublați, optimizarea noastră scade overlap-ul la 8% și aduce cu 35% mai mult reach unic în același buget.” |
| 1:35–2:25 | Coleg telefon + Tu | Telefon (oglindit) → `/creator/...` → upload Clip A → QA Gate | „Creatorul primește pe telefon 3 concepte adaptate stilului său, ascultă un preview audio ElevenLabs marcat conform EU AI Act și încarcă direct din galerie clipul filmat. Auditul multimodal detectează instant două probleme cu timestamp exact: lipsa marcajului #ad și un produs concurent pe masă la secunda 00:07, iar clipul apare live pe ecranul agenției prin Realtime.” |
| 2:25–3:15 | Tu / P5 | `/pitch/[slug]` + QR → slider 15→20k → `/brand` Approve | „Cu un click trimitem oferta către brand — puteți scana chiar acum codul QR de pe ecran. Clientul mișcă sliderul de buget live între 15 și 20 de mii de euro, iar în Delivery Room vede exclusiv clipurile curate, deja verificate ANPC, și dă Approve.” |
| 3:15–3:45 | Tu | Slide final: logo + `agency_id` | „Arhitectura este multi-tenant privată prin agency_id — fiecare agenție își păstrează confidențiale prețurile și rosterul, gata de integrat mâine în WBT, Global Records sau NIBIRU. Mulțumim!” |

Repetă de 3 ori cu cronometru. Dacă depășești 3:50, taie din 2:25–3:15 (QR rămâne).

## Q&A — battle cards
1. **„Nu e doar un prompt peste GPT?”** — Nu: 1) căutare vectorială `pgvector` + algoritm submodular greedy pe matricea de overlap (42% → 8%), 2) audit multimodal nativ pe cadrele `.mp4` la secundă cu `@google/genai`, 3) due-diligence live pe știri cu Exa AI și sincronizare Realtime mobil–desktop.
2. **„De ce ar folosi WBT același site cu o agenție rivală?”** — Nu le amestecăm: model Shopify white-label multi-tenant. Fiecare agenție are propriul URL și branding; baza izolează strict prin `agency_id` creatorii, tarifele și pitch-urile.
3. **„De unde aveți datele reale de audiență / overlap?”** — La hackathon am respectat Art. 9.5 GDPR: 40 de creatori fictivi, structurați realist pe 6 bule. În producție, modulul se leagă la Meta și TikTok Creator Marketplace API și la istoricul intern al agenției.
4. **„Cum garantezi că nu dă rateuri auditul video pe branduri noi?”** — Auditul e Pre-Check pentru creator și Copilot pentru manager, nu postează automat: orice alertă ANPC sau de concurență are timestamp clicabil, ca managerul să decidă în 10 secunde în QA Gate.

5b. **„Clipurile sunt filmate sau generate?”** — Pentru demo le-am generat cu AI (Gemini) și le-am etichetat EU AI Act, ca să nu folosim persoane reale sau mărci reale (Art. 9.1 / 9.5); concurentul e brandul fictiv BlitzVolt. Auditul funcționează identic pe orice `.mp4` filmat cu telefonul — putem urca acum un clip filmat pe loc, dacă doriți.

## Întrebări suplimentare probabile
5. **„Cum câștigați bani?”** — Abonament SaaS per agenție + comision opțional pe campanie la deliverables aprobate. (Ipoteză de prezentat ca direcție, nu ca date validate.)
6. **„Ce se întâmplă cu datele creatorilor / GDPR?”** — Izolare pe `agency_id`, date minime, consimțământ explicit al creatorului pentru audit video; în demo, 100% date sintetice.
7. **„Ce e AI și ce e determinist?”** — AI: citire brief, audit video, concepte, voiceover. Determinist: optimizarea overlap, bugete, stări workflow. Tot conținutul AI e etichetat EU AI Act.
8. **„Ce urmează?”** — Integrare API Meta/TikTok, istoric real de audiență, e-semnătură contracte, plăți escrow pe aprobare.

## Ordinea de siguranță pe scenă
1. Wi-Fi cade → comută `demoSafe=1` (răspunsuri cache). 2. Telefonul nu urcă clipul → Clip A din cache în QA Gate. 3. Tot cade → pornește videoul de backup și povestește peste el.
