"use client";
/** P4 · in-place text swap used by the creator hero and the idea stack. */
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Text that swaps in place when `k` changes (another creator picked): the new value rises in from below
 * with a short blur. No animation on first mount (LineReveal / the hero fade handle that).
 */
export function Swap({ k, children, className }: { k: string; children: React.ReactNode; className?: string }) {
  const [prev, setPrev] = useState(k);
  const [changed, setChanged] = useState(false);
  if (k !== prev) {
    setPrev(k);
    setChanged(true);
  }
  return (
    <span key={k} className={cn(className, changed && "animate-[hs-swap_650ms_cubic-bezier(.16,1,.3,1)_both] motion-reduce:animate-none")}>
      {children}
    </span>
  );
}
export const SWAP_CSS = "@keyframes hs-swap{from{opacity:0;transform:translateY(40%);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}";
