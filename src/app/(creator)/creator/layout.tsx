import { IBM_Plex_Mono, Manrope } from "next/font/google";

/** P4 · Creator portal shell, DESIGN.md v2 "Studio Noir": black stage, mobile-first column (390px target), two columns from lg. No WebGL here. */
const sans = Manrope({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-ls" });
const mono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--font-ls-mono" });

export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${sans.variable} ${mono.variable} [--font-display:var(--font-ls)] flex flex-1 flex-col bg-black font-[family-name:var(--font-ls)] text-white`}
    >
      <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col lg:max-w-[1200px]">{children}</div>
    </div>
  );
}
