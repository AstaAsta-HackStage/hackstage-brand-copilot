/**
 * P4 · Creator portal shell, DESIGN.md v2 "Studio Noir": black stage, mobile-first column (390px target),
 * two columns from lg. Fonts come from the root layout (P1). No WebGL here.
 */
export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-black font-[family-name:var(--font-ls)] text-white [--font-display:var(--font-ls)]">
      <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col lg:max-w-[1200px]">{children}</div>
    </div>
  );
}
