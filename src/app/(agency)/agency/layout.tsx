/**
 * P4 · Agency shell, DESIGN.md v2 "Studio Noir": black stage. Manrope (--font-ls) and IBM Plex Mono (--font-ls-mono)
 * now come from the root layout (P1); --font-display points at Manrope so the shared `display` class follows.
 */
export default function AgencyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-black font-[family-name:var(--font-ls)] text-white [--font-display:var(--font-ls)]">
      {children}
    </div>
  );
}
