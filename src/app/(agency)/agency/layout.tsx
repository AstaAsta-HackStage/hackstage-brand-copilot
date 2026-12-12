/**
 * P4 · Agency shell, DESIGN.md v2 "Studio Noir": black stage. Manrope (--font-ls) and IBM Plex Mono (--font-ls-mono)
 * now come from the root layout (P1); --font-display points at Manrope so the shared `display` class follows.
 * <ScrollLine /> draws a thin brand thread behind every agency page as you scroll (CSS only).
 */
import { ScrollLine } from "@/components/agency/lusion-fx";

export default function AgencyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="isolate flex flex-1 flex-col bg-black font-[family-name:var(--font-ls)] text-white [--font-display:var(--font-ls)]">
      <ScrollLine />
      {children}
    </div>
  );
}
