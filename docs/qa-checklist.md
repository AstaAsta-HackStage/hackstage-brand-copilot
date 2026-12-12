# QA Checklist — P6 (Chrome DevTools)

Rulează la **17:00** (după Checkpoint #1), la **01:00** și la **08:30**. Notează fiecare problemă ca: `Rută · viewport · ce · cine (P4/P5/P2/P3)`.

## Setup DevTools
- `F12` → Toggle device toolbar (`Ctrl+Shift+M`). Desktop: **1440×900**. Mobil: **390×844** (iPhone 14, DPR 3).
- Console: bifează *Preserve log*, filtrează `Errors`. Network: *Disable cache*.
- Test și pe telefon real prin QR (Wi-Fi/4G) — nu doar emulare.

## Rute
| Rută | Proprietar | 1440×900 | 390×844 |
|---|---|:-:|:-:|
| `/agency` (A1 Hero Input) | P4 | ☐ | ☐ |
| `/agency/campaigns/[id]` (A2 Overlap + A3 QA Gate) | P4 | ☐ | ☐ |
| `/creator` | P4 | ☐ | ☐ |
| `/creator/campaigns/[id]` (C1–C3) | P4 | ☐ | ☐ |
| `/pitch/[slug]` | P5 | ☐ | ☐ |
| Delivery Room (tab `Clipuri` din `/pitch/[slug]` + `/brand`) | P5 | ☐ | ☐ |
| `/brand/showcase` | P5 | ☐ | ☐ |
| `/` (landing) + topbar | P1 | ☐ | ☐ |

## Tehnic (per rută)
- [ ] Zero scroll orizontal (rulează în Console: `document.documentElement.scrollWidth > innerWidth` → trebuie `false`)
- [ ] Zero erori roșii în Console; zero **Hydration errors** (`nuqs`, `qrcode.react`, `useGSAP`)
- [ ] Zero 4xx/5xx în Network (în afară de cele intenționate)
- [ ] `@xyflow/react` și `Recharts` au înălțime > 0, sunt interactive (drag/hover) și se redimensionează
- [ ] Slider buget: `?budget=` se actualizează în URL și la refresh păstrează valoarea
- [ ] Realtime: clip urcat de pe telefon apare pe ecranul agenției în < 3 s
- [ ] Upload `.mp4` din galerie funcționează pe telefon real (iOS/Android)
- [ ] `demoSafe=1` rulează fără rețea externă (Network offline în DevTools) și fără erori
- [ ] Butonul `Reset Demo` readuce campania la starea inițială
- [ ] Lighthouse mobil: Performance ≥ 70, Accessibility ≥ 90 pe `/pitch/[slug]`
- [ ] 3D (DESIGN.md v2 §5): sfere pe `/agency`; pe `/creator` doar la ≥ 1024 px (0 `canvas` la 390 px); ~60 fps; fallback static fără WebGL / `prefers-reduced-motion`
- [ ] Pe `/brand` campania implicită e VOLTZ (nicio campanie de test rămasă pe Vercel); pe scenă se folosește `/brand?campaign=d0000000-0000-4000-8000-000000000001`
- [ ] Eticheta `AI-Assisted · EU AI Act` apare pe: constatările auditului (QA Gate + Delivery Room), cardurile de brief/risc, conceptele TikTok, player-ul audio (promisiunea din README)
- [ ] Reset demo rulat doar după ce `reset_demo v4` e aplicată (P1)

## Design (față de DESIGN.md)
- [ ] 1 singur CTA primar / ecran
- [ ] Niciun gradient / violet / card-în-card; max 2 badge-uri / card
- [ ] Topbar 56px negru (`bg-black/70`), fără sidebar; fundal negru peste tot (Studio Noir)
- [ ] Contrast text OK; ținte tactile ≥ 44px pe mobil
- [ ] Copy natural în română; zero `Lorem ipsum`, `TODO`, `undefined`, `NaN`, `[object Object]`
- [ ] Cifre cheie vizibile: `42% → 8%`, `15.000 €`, `00:07`

## Conformitate
- [ ] **Art. 9.2:** `AI-Assisted (EU AI Act)` vizibil pe cele 3 concepte TikTok, pe player-ul audio ElevenLabs (Creator **și** Pitch) și pe orice imagine generată AI
- [ ] **Art. 9.5:** creatori (12 în seed), tarife, brief-uri, agenții = fictive; zero fotografii reale; zero email/telefon real în seed
- [ ] **Art. 9.1:** zero imagini/fonturi/muzică cu copyright terț (fonturi: Manrope, IBM Plex Mono = OFL)
- [ ] **Art. 5.2:** `README.md` listează toate bibliotecile OSS și tool-urile AI
- [ ] **Art. 5.5:** URL Vercel public; juriul are acces de citire pe repo
- [ ] Clipul `voltz-fail.mp4` generează exact 2 alerte: lipsă `#ad` + concurent **RedPeak** la `00:07`; `voltz-pass.mp4` 0 alerte
- [ ] `RedPeak` e în `competitorBrands` (brief extras din `VOLTZ_Energy_Brief.pdf`)
- [ ] Rulează `docs/qa-console.js` în Console pe fiecare rută (vezi mai jos)

## Raport rapid (șablon)
```
[SEV1 blochează demo | SEV2 vizibil | SEV3 cosmetic]
Rută · viewport · pas de reproducere · așteptat vs. actual · responsabil
```
SEV1 se anunță imediat pe grup; SEV2/3 se grupează la 17:00, 01:00, 08:30.
