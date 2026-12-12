import type { ReactNode } from "react";
import { PitchFontScope } from "@/components/pitch/pitch-fonts";

export default function PitchLayout({ children }: { children: ReactNode }) {
  return <PitchFontScope>{children}</PitchFontScope>;
}
