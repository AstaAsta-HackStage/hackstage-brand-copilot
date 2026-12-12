import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Suspense } from "react";
import { Topbar } from "@/components/shell/topbar";
import "./globals.css";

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
    <html lang="ro" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <NuqsAdapter>
          <Suspense fallback={<div className="h-topbar border-b" />}>
            <Topbar />
          </Suspense>
          <main className="flex flex-1 flex-col">{children}</main>
        </NuqsAdapter>
      </body>
    </html>
  );
}
