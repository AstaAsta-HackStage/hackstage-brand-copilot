/** P4 · EU AI Act (Art. 50) label for anything the AI wrote: brief extraction, risk summary, video audit findings. */
import { AI_LABEL } from "@/types/schema";
import { cn } from "@/lib/utils";

export function AiBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex w-fit shrink-0 items-center rounded-full bg-[#15161C] px-2.5 py-1 text-[11px] font-medium text-white/60", className)}>
      {AI_LABEL}
    </span>
  );
}
