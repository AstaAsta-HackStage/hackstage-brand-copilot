# Ghid de asseturi (P6) — în `public/assets/`

> **Actualizat după DESIGN.md v2 (Studio Noir).** Ce folosește aplicația acum:
>
> | Fișier | Unde apare |
> |---|---|
> | `voltz-hero.jpg`, `lumina-hero.jpg` | vitrina `/brand/showcase`, Delivery Room, fallback static pentru 3D |
> | `pitch-media/creator-*.jpg`, `pitch-media/story-*.jpg` | portrete creatori și story-uri în pitch / vitrină (P5) |
> | `public/demo-samples/*.mp4` | QA Gate, Delivery Room: `voltz-fail` / `voltz-pass` (demo live, @radu.respawn), `voltz-pass-alexandra` (@alex.lifts.cluj), `lumina-pass-eliza` (@eliza.glowup), `voltz-pass-mara` / `-anca`, `voltz-fail-tudor` (fallback pitch). Toate generate cu AI → etichetă EU AI Act. |
>
> SVG-urile de mai jos sunt din v1 (obsidian + Cormorant + GSAP 2.5D) și **nu mai sunt folosite** în `src/`. Logo-urile se leagă prin `agency.logoUrl` (P1): pe fundalul negru folosiți variantele `*-on-dark.svg`.

Toate sunt desenate manual (SVG), originale, fără material terț (Art. 9.1). Nu sunt generate AI, deci nu au nevoie de eticheta EU AI Act; dacă le înlocuiești cu imagini Nano Banana 3 / Ideogram, adaugă eticheta în UI și listează tool-ul în README.

| Fișier | Folosire | Notă |
|---|---|---|
| `logo-wave-talent-lab.svg` | `agency.logoUrl`, topbar (tenant 1) | fundal transparent, albastru cobalt `#2563EB` |
| `logo-nova-records.svg` | `agency.logoUrl`, topbar (tenant 2) | fundal transparent, vermilion `#E11D48` |
| `logo-wave-talent-lab-on-dark.svg` | **pentru Studio Noir (fundal negru)**: `agency.logoUrl` Wave | text alb, val `#3B82F6`, Manrope + IBM Plex Mono. Afișează la înălțime ≥ 32 px (sub asta „TALENT LAB” devine ilizibil) |
| `logo-nova-records-on-dark.svg` | **pentru Studio Noir (fundal negru)**: `agency.logoUrl` Nova | inele albe, stea `#F43F5E`, Manrope + IBM Plex Mono. Înălțime ≥ 32 px |
| `hero-voltz.svg` | hero `/pitch/[slug]` (VOLTZ Zero), 1600×900 | compus: grilă + inele aurii + doză + titlu |
| `hero-voltz-bg.svg` | strat 1 GSAP (fundal, parallax lent) | obsidian + grilă 5 coloane + inele |
| `hero-voltz-can.svg` | strat 2 GSAP (doza, parallax mediu) | transparent, 400×640 |
| `hero-lumina.svg` | hero pitch Lumina Skin, 1600×900 | |
| `grain.svg` | overlay film-grain (`opacity-[0.03–0.04]`, `pointer-events-none`) | `background-image: url(/assets/grain.svg)` |

## Utilizare GSAP 2.5D (P5)
Stivuiește `hero-voltz-bg.svg` (jos), `hero-voltz-can.svg` (poziționat peste, ~40% din lățime, dreapta), titlul HTML (Cormorant), apoi `grain.svg`. Parallax `y` diferit per strat cu `ScrollTrigger` în `useGSAP()`.

## Fonturi (doar pentru SVG-urile v1)
Aplicația folosește acum Manrope + IBM Plex Mono. SVG-urile vechi cer `Cormorant Garamond`, `Space Grotesk`, `Space Mono`; dacă nu sunt încărcate, fac fallback la Georgia/Helvetica/Courier. Pentru randare exactă, folosește-le inline în pagină (nu prin `<img>`), sau exportă PNG.

## Poze creatori, Trotix și postere (12 dec, seara)

Toate sunt generate cu AI (Gemini / Nano Banana) sau decupate din clipurile AI. Persoanele nu există, deci afișați eticheta `AI-Assisted · EU AI Act`.

| Fișier | Folosire |
|---|---|
| `assets/creators/<handle>.jpg` (512×512) | avatar per creator, numit după handle fără `@`: `mara.beats`, `vlad.nocturn`, `ioana.zice`, `tudor.glumeste`, `radu.respawn`, `bianca.bytes`, `alex.lifts.cluj`, `sorin.sprint`, `eliza.glowup`, `daria.skinnotes`, `mici.si.covrigi`, `iasi.food.hunter`, `nadia.vocals`, `edi.drillro`, `toma.vinyl` + `anca.runs` (fallback pitch). Mara, Radu, Alexandra, Eliza sunt decupate din clipurile lor, ca să semene cu persoana din video. → `creator.avatarUrl = "/assets/creators/<handle>.jpg"` (P1, mock-data + DB) |
| `assets/trotix-hero.jpg` (1920×1080) | hero pitch Trotix: student cu cască pe trotinetă verde, spațiu liber în stânga pentru titlu |
| `assets/pitch-media/story-trotix-1..4.jpg` (720×1280) | storyboard Trotix: 1 deblocare cu QR · 2 casca pe cap · 3 pe pista de biciclete, telefonul în buzunar · 4 parcare în zona marcată |
| `demo-samples/<clip>.jpg` (720×1280) | poster 9:16 pentru fiecare clip, același nume ca `.mp4` (ex. `voltz-pass-mara.jpg`) → `<video poster="/demo-samples/voltz-pass-mara.jpg">` |
