import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, Space_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Suspense } from "react";
import { ShellTopbar } from "@/components/shell/shell-topbar";
import "./globals.css";

// DESIGN.md §3 — Inter (UI/body) · Space Grotesk (product display) · Space Mono (micro-labels, data)
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-space-grotesk", display: "swap" });
const spaceMono = Space_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], variable: "--font-space-mono", display: "swap" });

export const metadata: Metadata = {
  title: "HackStage Brand Copilot",
  description: "White-label brand partnership platform for talent agencies",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Brand Copilot", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A0A0A",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${inter.variable} ${spaceGrotesk.variable} ${spaceMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <NuqsAdapter>
          <Suspense fallback={<div className="h-topbar border-b" />}>
            <ShellTopbar />
          </Suspense>
          <main className="flex flex-1 flex-col">{children}</main>
        </NuqsAdapter>
      </body>
    </html>
  );
}
