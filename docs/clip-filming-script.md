# Clipuri de test (predare către P3 la 15:00)

> **Varianta folosită: cadre Nano Banana + montaj.** Rivalul din clip este brandul fictiv **BlitzVolt** (doză roșu-argintiu), adăugat în `competitorBrands` din `VoltPulse_Zero_Brief.pdf`. Clipurile sunt marcate `AI-Assisted · EU AI Act` (Art. 9.2). Varianta filmată de mai jos rămâne backup.

**Status: livrat.** `clip_a_fail_test.mp4` (BlitzVolt intră la 00:07) și `clip_b_pass_test.mp4` (`#ad` de la 00:01) sunt în `public/demo-samples/`. Secțiunea de mai jos = backup, dacă vreți un clip filmat real (folosiți tot o doză fictivă BlitzVolt, nu mărci reale).

## Setup (5 min)
- Telefon **vertical 9:16**, 1080p, 30 fps, pe trepied sau sprijinit. Lumină de la fereastră/lampă din față.
- Sunet clar, în română, fără muzică în fundal.
- Recuzită: o doză fără etichetă reală sau cu eticheta fictivă **VoltPulse Zero** (hârtie cu text + fulger), plus o doză roșu-argintiu cu eticheta fictivă **BlitzVolt** (hârtie lipită), label spre cameră.
- Fundal curat: masă, perete neutru. Fără alte logo-uri.

## `clip_a_fail_test.mp4` (≈18 s) — pe scenă
| Timp | Ce se întâmplă |
|---|---|
| 00:00–00:06 | Coleg, entuziast: „Salutare! Azi testez noul VoltPulse Zero pentru energie înainte de sesiune.” **NU** scrie `#ad` pe ecran, **NU** zice „parteneriat”. Doza concurentă **nu** e în cadru. |
| **00:07** | Intră **exact la secunda 7** doza BlitzVolt în cadru (o împingi pe masă în fundal, label spre cameră). Rămâne vizibilă până la 00:11. |
| 00:07–00:11 | „Are zero zahăr și chiar se simte diferența…” |
| 00:12–00:18 | Final natural: „Vă las să-l încercați și voi.” Cadru fix. |

Țintă pentru Gemini: **(1) lipsă `#ad`/parteneriat (ANPC)**, **(2) produs concurent la `00:07`**.

## `clip_b_pass_test.mp4` (≈18 s) — Delivery Room
Aceeași scenă, aceeași replică, dar:
- text pe ecran `#ad • Parteneriat Plătit` (aplicat în CapCut/InShot, de la **00:01** până la final),
- verbal în primele 3 secunde: „Parteneriat plătit cu VoltPulse Zero.”
- **zero** produse concurente pe masă.

## Verificări înainte de predare
- [ ] Ambele fișiere `< 15 MB` (exportă 720×1280 sau 1080×1920 la ~4–6 Mbps dacă depășesc)
- [ ] Format `.mp4` (H.264 + AAC), vertical
- [ ] În A: doza concurentă apare la 00:07 ±0,5 s (verifică pe timeline)
- [ ] Nimeni real identificabil care nu și-a dat acordul; fețele colegilor = ok cu acordul lor (Art. 9.5)
- [ ] Salvează în `public/demo-samples/` și trimite lui P3 pe grup la 15:00; pune și un backup pe telefonul care urcă clipul pe scenă.

## Tips
- Fă 2–3 duble; păstrează varianta în care 00:07 e cel mai clar.
- Dacă timingul scapă, taie în editor ca intrarea doză să cadă la 00:07.
