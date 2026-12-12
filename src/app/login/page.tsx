import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/shell/login-form";

export const metadata: Metadata = {
  title: "Autentificare · HackStage Brand Copilot",
  description: "Autentificare pentru creatori, administratori de agenție și super-admin.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100svh-56px)] items-center justify-center bg-black font-mono text-xs text-white/60">
          Se încarcă autentificarea...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
