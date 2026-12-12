import { Space_Grotesk } from "next/font/google";

/** P4 · Agency workspace shell: warm alabaster canvas + Space Grotesk display font (DESIGN.md §3). */
const display = Space_Grotesk({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-display" });

export default function AgencyLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${display.variable} flex flex-1 flex-col bg-[#F8F7F4] text-[#09090B]`}>{children}</div>;
}
