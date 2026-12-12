# Ghid de asseturi (P6) — în `public/assets/`

Toate sunt desenate manual (SVG), originale, fără material terț (Art. 9.1). Nu sunt generate AI, deci nu au nevoie de eticheta EU AI Act; dacă le înlocuiești cu imagini Nano Banana 3 / Ideogram, adaugă eticheta în UI și listează tool-ul în README.

| Fișier | Folosire | Notă |
|---|---|---|
| `logo-wave-talent-lab.svg` | `agency.logoUrl`, topbar (tenant 1) | fundal transparent, albastru cobalt `#2563EB` |
| `logo-nova-records.svg` | `agency.logoUrl`, topbar (tenant 2) | fundal transparent, vermilion `#E11D48` |
| `hero-voltpulse.svg` | hero `/pitch/[slug]` (VoltPulse Zero), 1600×900 | compus: grilă + inele aurii + doză + titlu |
| `hero-voltpulse-bg.svg` | strat 1 GSAP (fundal, parallax lent) | obsidian + grilă 5 coloane + inele |
| `hero-voltpulse-can.svg` | strat 2 GSAP (doza, parallax mediu) | transparent, 400×640 |
| `hero-lumina.svg` | hero pitch Lumina Skin, 1600×900 | |
| `grain.svg` | overlay film-grain (`opacity-[0.03–0.04]`, `pointer-events-none`) | `background-image: url(/assets/grain.svg)` |

## Utilizare GSAP 2.5D (P5)
Stivuiește `hero-voltpulse-bg.svg` (jos), `hero-voltpulse-can.svg` (poziționat peste, ~40% din lățime, dreapta), titlul HTML (Cormorant), apoi `grain.svg`. Parallax `y` diferit per strat cu `ScrollTrigger` în `useGSAP()`.

## Fonturi
SVG-urile cer `Cormorant Garamond`, `Space Grotesk`, `Space Mono`; dacă nu sunt încărcate, fac fallback la Georgia/Helvetica/Courier. Pentru randare exactă, folosește-le inline în pagină (nu prin `<img>`), sau exportă PNG.
