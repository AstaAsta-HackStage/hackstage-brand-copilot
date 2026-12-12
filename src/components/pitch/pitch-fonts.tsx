import { IBM_Plex_Mono, Manrope } from "next/font/google";
import type { ReactNode } from "react";

const sans = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ls",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-ls-mono",
});

export function PitchFontScope({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${sans.variable} ${mono.variable} [--font-display:var(--font-ls)] [--font-mono:var(--font-ls-mono)] w-full max-w-[100vw] min-w-0 flex-1 overflow-x-clip bg-black font-[family-name:var(--font-ls)] text-white`}
      style={
        {
          "--font-serif": "var(--font-ls), sans-serif",
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}
