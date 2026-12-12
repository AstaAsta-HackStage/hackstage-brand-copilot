import { IBM_Plex_Mono, Manrope } from "next/font/google";

/**
 * P4 · Agency shell, DESIGN.md v2 "Studio Noir": black stage, Manrope (free stand-in for Aeonik) for display + UI,
 * IBM Plex Mono for micro-labels. --font-display points at Manrope so the shared `display` class follows.
 */
const sans = Manrope({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-ls" });
const mono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--font-ls-mono" });

export default function AgencyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${sans.variable} ${mono.variable} [--font-display:var(--font-ls)] flex flex-1 flex-col bg-black font-[family-name:var(--font-ls)] text-white`}
    >
      {children}
    </div>
  );
}
