import { Cormorant_Garamond, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-p5-serif",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-p5-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-p5-mono",
});

export function PitchFontScope({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${cormorant.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} w-full max-w-[100vw] min-w-0 flex-1 overflow-x-clip font-sans`}
      style={
        {
          "--font-serif": "var(--font-p5-serif), Georgia, serif",
          "--font-sans": "var(--font-p5-sans), system-ui, sans-serif",
          "--font-mono": "var(--font-p5-mono), monospace",
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}
