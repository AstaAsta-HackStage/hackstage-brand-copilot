import { IBM_Plex_Mono, Manrope, Space_Grotesk } from "next/font/google";

/**
 * MOCKUP (branch p4-lusion-mockup): soft studio look inspired by lusion.co, no WebGL.
 * Lavender-grey canvas, Manrope as a free stand-in for the licensed Aeonik, mono micro-labels, slate pill buttons.
 */
const display = Space_Grotesk({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-display" });
const sans = Manrope({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font-ls" });
const mono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--font-ls-mono" });

export default function AgencyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${display.variable} ${sans.variable} ${mono.variable} flex flex-1 flex-col bg-[#F0F1FA] font-[family-name:var(--font-ls)] text-[#0F1016]`}
    >
      {children}
    </div>
  );
}
