import { Space_Grotesk } from "next/font/google";

/** P4 · Creator portal shell: mobile-first column (390px target), warm canvas, Space Grotesk display font. */
const display = Space_Grotesk({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-display" });

export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} flex flex-1 flex-col bg-[#F8F7F4] text-[#09090B]`}>
      <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col">{children}</div>
    </div>
  );
}
