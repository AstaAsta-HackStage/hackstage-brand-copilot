import type { ReactNode } from "react";
import { PitchFontScope } from "@/components/pitch/pitch-fonts";

export default function BrandLayout({ children }: { children: ReactNode }) {
  return <PitchFontScope>{children}</PitchFontScope>;
}
