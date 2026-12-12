# DESIGN.md — Studio Noir Design System (v2)

> **Design Direction:** *Studio Noir* — an immersive, physical, black-stage look inspired by the craft of 3D web studios such as `lusion.co`
> (we borrow the *feel* — glossy physical objects, rolling counters, masked type reveals, soft pill UI — never their logo, copy, assets or the licensed Aeonik font).
> **v2 replaces v1 "Editorial Talent Studio"** (light alabaster workspace). Changed on Dec 12 by P4 + P6; see `SYNC_LOG.md`.
> Must still work on a bright venue projector (`HALO Glow LED 360`) and on a phone scanned from a QR (`390×844`).

---

## 1. Philosophy

One register for the whole product: **a black stage where the data are physical objects.**

- **Audiences are spheres.** Every creator's audience is a glossy sphere. Overlapping audiences *melt together*; an optimised mix *springs apart* into separate drops. This is the product's one idea (pay once per fan), so it is the hero visual everywhere it fits.
- **Calm UI, loud objects.** Interface chrome stays quiet (dark cards, hairlines, small mono labels); motion and colour live in the 3D objects and in big type.
- **Big type, small labels.** Huge tight headlines, tiny uppercase mono captions with `(01)` counters.
- **Max 1 primary CTA per screen**, zero box-in-box nesting, zero left sidebar (56 px topbar only).

| Area | Owner | Notes |
| :--- | :--- | :--- |
| Agency `/agency/*` | P4 | Hero spheres on `/agency`; campaign page keeps the React Flow graph (dark theme) + KPI strip. |
| Creator `/creator/*` | P4 | Mobile-first 390 px, two columns from `lg`. Hero with line reveal + rolling fee; on desktop the creator's own ideas as an animated 9:16 card stack (`<ClipStack>`, CSS 3D) — its own visual, not the agency spheres. **No WebGL** on this route. Opens the active agency's campaign. |
| Brand `/brand`, Pitch `/pitch/[slug]` | P5 | Adopt tokens + components below; pitch hero may use the same `<AudienceScene>`. |
| Shell, `/`, `globals.css` | P1 | Topbar goes dark (see §2 Topbar). |

---

## 2. Colour Tokens

### Stage & surfaces (dark only)
| Token | Value | Use |
| :--- | :--- | :--- |
| `--stage` | `#000000` | Page background everywhere |
| `--surface` | `#0B0C10` | Cards, panels |
| `--surface-2` | `#15161C` | Raised/hover surfaces, inputs, dropzones |
| `--hairline` | `rgb(255 255 255 / 0.08)` | 1 px card borders, dividers |
| `--hairline-strong` | `rgb(255 255 255 / 0.15)` | Inputs, focus-less outlines |
| `--ink` | `#FFFFFF` | Primary text |
| `--ink-2` | `rgb(255 255 255 / 0.70)` | Body |
| `--ink-3` | `rgb(255 255 255 / 0.50)` | Captions, mono labels |
| `--ink-4` | `rgb(255 255 255 / 0.35)` | Disabled, second headline line |

### Material palette (3D + accents)
- **Agency accent `--brand`** (white-label, runtime): Wave `#2563EB`, Nova `#E11D48`. Used for the hero sphere, active states, focus rings, the primary CTA. Never hard-code the hex: `bg-brand`, `text-brand`, `var(--brand)`.
- **Chrome** `#E9EBF3 → #2A2C36` (high metalness), **Ink** `#121319` (glossy black). Spheres are only ever brand / chrome / ink.

### Status (real states only, dark-tuned)
| State | Text | Fill | Line |
| :--- | :--- | :--- | :--- |
| Pass / approved | `#4ADE80` | `#16A34A` @ 15% | `#16A34A` @ 30% |
| Fail / missing #ad / rival | `#F87171` | `#DC2626` @ 15% | `#DC2626` @ 30% |
| Warning / revision | `#FBBF24` | `#D97706` @ 15% | `#D97706` @ 30% |

### Forbidden
- No purple-to-cyan AI gradients, no neon glow borders, no rainbow blobs, no light/white page backgrounds.

### Topbar (P1)
`bg-black/70 backdrop-blur-xl`, bottom hairline `--hairline`, white text, role switcher as a `--surface-2` pill group with the active pill `bg-white text-black`.

---

## 3. Typography (`next/font/google`)

| Role | Font | Rules |
| :--- | :--- | :--- |
| Display + UI | **Manrope** 400/500/600 (free stand-in for Aeonik) | Headlines `font-medium`, `tracking-[-0.04em]`, `leading-[0.95]`, sizes `clamp(44px,6.4vw,96px)` (hero) / `clamp(30px,3.6vw,48px)` (section). Body 15–17 px, `leading-relaxed`, `--ink-2`. |
| Micro-labels & data | **IBM Plex Mono** 400/500 | 11 px, `uppercase`, `tracking-[0.04em]`, `--ink-3`. Counters `(01)`, separators `•`. **Always `tabular-nums`** on numbers (slider, timestamps `00:07`, `42% → 08%`). |

CSS vars: `--font-display` → Manrope, `--font-ls-mono` → IBM Plex Mono (set in the route-group layouts until P1 moves them to the root layout).

---

## 4. Layout & Components

- **Radii:** cards / panels `28px` (`rounded-[28px]`), inner tiles `20px`, buttons + chips **pills** (`rounded-full`), inputs as underline (`border-b`) or pill.
- **Card:** `rounded-[28px] border border-white/[0.07] bg-[#0B0C10]`. Hover on clickable cards **inverts** to `bg-white text-black` (300 ms).
- **Primary button:** `rounded-full bg-white text-black min-h-[44px] px-5`, trailing `ArrowUpRight` that rotates 45° on hover. Brand-coloured variant `bg-brand text-brand-foreground` only for the one decisive CTA (e.g. "Trimite brandului").
- **Secondary / chip:** `rounded-full bg-[#15161C] hover:bg-white hover:text-black`.
- **Section header:** big title left, mono counter right: `Campanii recente ……… (02)`.
- **Spacing:** sections `gap-20` desktop / `gap-14` mobile, card padding `p-7`.
- **Mobile (390×844):** 0 px horizontal overflow, `min-h-[44px]` targets, sticky bottom action bar `bg-black/80 backdrop-blur`.

---

## 5. Motion & 3D

Library: **three.js + @react-three/fiber + @react-three/drei** (allowed from v2). Always loaded with `next/dynamic({ ssr: false })`, never on `/creator/*` (it uses the CSS 3D `<ClipStack>` instead).

1. **`<AudienceScene>`** in `src/components/agency/three/audience-scene.tsx` (P4; P5 can import it, or ask P4 to move it to a shared folder), wrapped by `<HeroSpheres>` — glossy **metaballs** (three `MarchingCubes` + `MeshPhysicalMaterial` with clearcoat, studio `Lightformer` environment, no remote HDRs), simple spring physics, the pointer pushes them, click toggles *naive ↔ optimised*. Naive = huddled, melting into one blob (shared fans); optimised = separate drops. Caps: DPR ≤ 1.5, ≤ 12 balls, pauses when off-screen.
2. **Intro curtain** — black screen, rolling `000 → 100` odometer bottom-left + thin bar, slides up (900 ms, `cubic-bezier(.16,1,.3,1)`), once per session.
3. **Masked line reveal** — headline lines rise from `translateY(110%) rotate(3deg)` with 110 ms stagger.
4. **Scroll reveal** — sections fade-up 48 px on first intersection.
5. **Odometer numbers** for KPI figures.
6. **Fallbacks:** no WebGL → CSS spheres; `prefers-reduced-motion` → static layout, no intro, no physics.
7. **EU AI Act:** every AI-generated concept / voice / visual keeps the pill `AI-Assisted · EU AI Act`.

---

## 6. Stability Guards

- `390×844`: `scrollWidth <= innerWidth` on `/creator/*` and `/pitch/[slug]`.
- React Flow wrapper explicit height (`h-[420px] w-full`), `colorMode="dark"`.
- Canvas containers have explicit aspect/height so layout never jumps.
- Wrap `nuqs` / `useSearchParams()` in `<Suspense>`.
- Target ≥ 30 fps on an integrated laptop GPU at 1440×900; otherwise lower DPR.
