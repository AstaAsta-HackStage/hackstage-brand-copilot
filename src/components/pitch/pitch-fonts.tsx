import { Cormorant_Garamond } from "next/font/google";
import type { ReactNode } from "react";

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-p5-serif",
});

export function PitchFontScope({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${cormorant.variable} w-full max-w-[100vw] min-w-0 flex-1 overflow-x-clip font-sans`}
      style={
        {
          "--font-serif": "var(--font-p5-serif), Georgia, serif",
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}
