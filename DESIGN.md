# DESIGN.md — Editorial Talent Studio Design System

> **Design Direction:** *Editorial Talent Studio* — a dual-register hybrid inspired by tactile minimalism (`urjasrivastava.com`), spatial architectural luxury (`solenne-tower-demo.vercel.app`), architectural grid craft (`codeofsagar.in`), and editorial metric callouts (`about.senbuzy.com`).
> Designed specifically for bright venue projectors (`HALO Glow LED 360`) and mobile QR scanning (`390×844`) with zero heavy 3D/WebGL bottlenecks.

---

## 1. Visual Philosophy & Dual Register

The app deliberately separates **operational speed** from **client wow-factor** while sharing one unified typographic and grid grammar:

| Register | Where Applied | Visual Vibe |
| :--- | :--- | :--- |
| **Register 1 · Crisp Operational Workspace** | Agency (`P4`: `/agency/*`) & Creator Mobile Portal (`P4`: `/creator/*`) | High-clarity daylight canvas (`#FFFFFF` / `#F8F7F4`), faint architectural grid lines, warm paper shadows, hairline `1px` borders, zero visual noise, instant thumb-friendly controls on mobile. |
| **Register 2 · Editorial Luxury Showpiece** | Public Showcase (`P5`: `/`), Unified Private Brand Portal (`P5`: `/pitch/[slug]` with `01 · Proposal` + `02 · Delivery Room`) | High-contrast dark obsidian hero (`#070B14` + `#F4EFE6` + `#C6A87D` gold) with 2.5D layered visuals (`Nano Banana 3` cutouts + `GSAP ScrollTrigger`, **zero Three.js**), flowing into crisp white 5-column proof sections and a dark architectural QR footer. On `/pitch/[slug]`, hide internal agency/creator topbar chrome completely so the Magic Link feels 100% client-bespoke. |

---

## 2. Color Tokens & Dynamic White-Label Theming

### Surfaces & Ink
- **Workspace Page Canvas:** `#F8F7F4` (Warm Alabaster) or `#FFFFFF` (Paper White)
- **Workspace Card Surface:** `#FFFFFF` with `1px solid #E4E4E7` hairline border
- **Subtle Architectural Grid Hairline:** `rgba(0, 0, 0, 0.045)` (5-column vertical guide lines on Pitch/Hero backdrop)
- **Pitch Hero & Footer Obsidian:** `#070B14` (Midnight Obsidian)
- **Pitch Hero Primary Ink / Solid CTA:** `#F4EFE6` (Warm Alabaster Ivory)
- **Pitch Structural Hairline Divider:** `rgba(244, 239, 230, 0.14)`
- **Primary Ink (Light surfaces):** `#09090B` (Deep Ink)
- **Secondary / Muted Ink:** `#52525B` (Body) · `#71717A` (Captions) · `#9BA3B4` (On Obsidian)
- **Warm Paper Shadow (Workspace cards — never harsh black):** `0 2px 4px rgba(43, 38, 32, 0.06), 0 14px 24px -10px rgba(43, 38, 32, 0.14)`

### Dynamic White-Label Brand Accent (`--agency-accent`)
The topbar Agency Tenant Switcher dynamically updates CSS variable `--agency-accent` so judges immediately see white-label customization:
- **Tenant 1 (Default — *Wave Talent Lab*):** **Electric Cobalt `#2563EB`** (hover `#1D4ED8`, soft tint `rgba(37, 99, 235, 0.08)`)
- **Tenant 2 (Demo Toggle — *Nova Records*):** **Signal Vermilion `#E11D48`** (hover `#BE123C`, soft tint `rgba(225, 29, 72, 0.08)`)
- **Editorial Highlight Accents (Pitch Only):**
  - Eyebrow / Architectural Trim: **Champagne Gold `#C6A87D`**
  - High-Impact KPI Callouts (e.g., *Unique Reach*, *+35% Efficiency*): **Warm Amber Gold `#D4A36A`**

### Semantic Status Colors (Strictly for Real States Only)
- **Verified / ANPC Pass / Brand Approved:** `#16A34A` (bg `#F0FDF4`, border `#BBF7D0`)
- **Critical Fail / Missing `#ad` / Rival Brand Detected:** `#DC2626` (bg `#FEF2F2`, border `#FECACA`)
- **Warning / Needs Revision / Medium Risk:** `#D97706` (bg `#FFFBEB`, border `#FDE68A`)

### Strictly Forbidden Colors
- **NO** generic purple-to-cyan AI gradients (`from-purple-500 to-cyan-400`), glowing neon borders, or dark rainbow blobs.

---

## 3. Typography (`next/font/google`)

| Role | Font Family | Usage Rules |
| :--- | :--- | :--- |
| **Luxury Editorial Display** *(P5 Pitch)* | `Cormorant Garamond` (400, 500, 600) | Large Pitch Hero headlines, campaign title, oversized luxury KPI metrics (`15.000 €`, `1.42M`). |
| **Modern Product Display** *(P4 Workspace + Pitch Subheads)* | `Space Grotesk` (500, 600, 700) | Section headers, creator names, Agency workspace headings. Tight tracking (`-0.02em`). |
| **UI & Body Copy** | `Inter` (400, 500, 600) | Paragraphs, brief details, form controls, checklists (`line-height: 1.5`, clean contrast). |
| **Technical Micro-Labels & Data** | `Space Mono` / `JetBrains Mono` (400, 500) | Uppercase tracked eyebrows (`0.08em`), video timestamps (`00:07`), overlap percentages (`42% → 8%`), budget sliders. **MUST apply `font-variant-numeric: tabular-nums;`** so numbers never jitter during slider drag. |

---

## 4. Layout Rhythm, Surfaces & Anti-Clutter Rules

1. **Topbar Only (56px Height) — Zero Left Sidebar:**
   - Never build a 14-link SaaS sidebar. Use a clean 56px sticky topbar: *White-Label Agency Switcher (left)* · *1-Click Role Switcher (`Agency · Creator · Brand`) (center)* · *Campaign Context / Demo Safe Toggle (right)*.
2. **Zero Box-in-Box Nesting:**
   - Avoid cards nested inside bordered cards inside gray containers. Use crisp whitespace (`24px–32px` section gaps, `16px` card padding) and single `1px` borders or warm shadows.
3. **One Focal Point & Max 1 Primary CTA Per Screen:**
   - **Agency `/agency`:** Centered brief dropzone + 2 one-click demo preset pills + compact recent campaigns list.
   - **Agency `/agency/campaigns/[id]`:** 2-column split (`62%` Interactive React Flow Overlap Graph + KPI bar / `38%` Exa Brand Risk card + Selected Creators + single CTA `"Generate Pitch & Send to Brand"`).
   - **Creator `/creator/*` (`390×844` Mobile-First):** Full-width thumb-friendly cards (`min-h-[44px]` buttons), zero horizontal scroll, sticky primary upload/submit bar, clickable timeline audit markers below video.
4. **Radii Discipline:**
   - **Workspace (`P4`):** Cards `12px` (`rounded-xl`), buttons/inputs `8px` (`rounded-lg`), status badges `9999px` (`rounded-full`).
   - **Pitch Hero & KPI Hairline Grid (`P5`):** Sharp architectural `2px` (`rounded-[2px]`) on hairline KPI bars and primary editorial buttons (`Solenne` luxury discipline); `12px` on creator media cards.

---

## 5. Motion, 2.5D Craft & High-ROI Effects (Zero WebGL)

Use these lightweight techniques instead of heavy 3D/Blender pipelines:

1. **2.5D Layered Hero Depth (`P5` Pitch):**
   - Use **2–3 transparent cutout PNG/WebP layers** generated via `Nano Banana 3` (`public/assets/`) animated over the obsidian `#070B14` stage with **GSAP ScrollTrigger** (`@gsap/react` `useGSAP()`).
   - Add a **subtle SVG film-grain noise overlay** (`pointer-events-none`, opacity `0.03–0.04`) across the Pitch Hero to bind typography and imagery together.
2. **Interactive SVG Hotspot / Node Highlighting:**
   - Both React Flow (`P4`) and Pitch overlays (`P5`) should feature crisp pulsing indicator dots on active nodes/timestamps (`--agency-accent` or `#3B82F6` ring pulse), inspired by `solenne-tower-demo` and `codeofsagar.in`.
3. **Architectural KPI Hairline Strip (`Solenne` Pattern in `P5`):**
   - Display 3–4 hero campaign metrics in a single horizontal bar divided by `1px solid rgba(244, 239, 230, 0.14)` vertical rules, pairing uppercase `Space Mono` labels (`UNIQUE REACH`, `OVERLAP SAVED`, `ANPC SAFETY`) above large `Cormorant Garamond` figures.
4. **Editorial Footer (`codeofsagar.in` Pattern in `P5`):**
   - End `/pitch/[id]` on a `#070B14` band featuring a giant low-opacity (`opacity-[0.05]`) brand watermark behind a clean **2-column block**: scannable live **QR Code** (`qrcode.react`) on the left + `"Approve Campaign"` (`#F4EFE6` solid ivory CTA) on the right.
5. **EU AI Act Transparency (`Art. 9.2`):**
   - Every AI-generated TikTok concept, ElevenLabs audio player, and generated campaign visual includes a clean, unobtrusive pill: `AI-Assisted · EU AI Act`.

---

## 6. Mandatory Responsive & Stability Guards

- **Mobile QR & Creator Target (`390×844`):** Both `/creator/*` and `/pitch/[id]` MUST pass Chrome DevTools `390×844` inspection with `0px` horizontal overflow (`scrollWidth <= innerWidth`).
- **Explicit Container Heights:** Set explicit height classes on `<ReactFlow />` wrapper (`h-[420px] w-full`) and `<ResponsiveContainer>` for `Recharts` (`h-[280px] w-full`).
- **Next.js App Router Safety:** Wrap `nuqs` / `useSearchParams()` components in `<Suspense>` and clean up GSAP triggers automatically using `useGSAP()`.
