import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Suspense } from "react";
import { ShellTopbar } from "@/components/shell/shell-topbar";
import "./globals.css";

// DESIGN.md v2 §3 — Manrope (display + UI) · IBM Plex Mono (micro-labels, data).
// Same variable names as P4's route layouts (--font-ls / --font-ls-mono), so they now resolve app-wide.
const manrope = Manrope({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-ls", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--font-ls-mono", display: "swap" });

export const metadata: Metadata = {
  title: "HackStage Brand Copilot",
  description: "Platformă white-label pentru parteneriatele dintre branduri și creatori, pentru agenții de talente.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Brand Copilot", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${manrope.variable} ${plexMono.variable} h-full bg-black antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <NuqsAdapter>
          <Suspense fallback={<div className="h-topbar border-b border-hairline bg-black" />}>
            <ShellTopbar />
          </Suspense>
          <main className="flex flex-1 flex-col">{children}</main>
        </NuqsAdapter>
      </body>
    </html>
  );
}
