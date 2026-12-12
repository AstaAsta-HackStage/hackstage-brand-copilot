"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import {
  ACCOUNT_ROLES,
  ROLE_HOME,
  ROUTES,
  type AccountRole,
} from "@/lib/routes";

function resolveSafeNext(rawNext: string | null): string | null {
  if (!rawNext) return null;
  // "//host" and "/\host" both leave the site: browsers read a backslash as a slash.
  if (!rawNext.startsWith("/") || rawNext.startsWith("//") || rawNext.includes("\\")) return null;
  if (rawNext.startsWith(ROUTES.login)) return null;
  return rawNext;
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email sau parolă incorectă. Verifică datele și încearcă din nou.";
  }
  if (lower.includes("email not confirmed")) {
    return "Contul nu este confirmat încă.";
  }
  if (lower.includes("too many requests") || lower.includes("rate limit")) {
    return "Prea multe încercări. Așteaptă câteva secunde și reîncearcă.";
  }
  if (lower.includes("fetch") || lower.includes("network")) {
    return "Eroare de rețea. Verifică conexiunea și reîncearcă.";
  }
  return "Nu ne-am putut conecta acum. Încearcă din nou.";
}

export function LoginForm() {
  const params = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Introdu adresa de email.");
      return;
    }
    if (!password) {
      setErrorMsg("Introdu parola.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.session) {
        setErrorMsg(
          error ? translateAuthError(error.message) : "Nu am putut porni sesiunea.",
        );
        return;
      }

      const rawRole = (data.session.user.app_metadata ?? {}).role;
      const role: AccountRole | undefined = ACCOUNT_ROLES.find((r) => r === rawRole);
      const nextUrl = resolveSafeNext(params.get("next"));
      const target = nextUrl ?? (role ? ROLE_HOME[role] : ROUTES.home);

      // A full load, not router.replace: before sign-in the router prefetched /agency and /creator as redirects
      // to /login and would replay them; the server has to see the new session cookie.
      window.location.assign(target);
    } catch {
      setErrorMsg("Eroare de rețea. Verifică conexiunea și reîncearcă.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100svh-56px)] items-center justify-center overflow-hidden bg-black px-4 py-12 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 22%, rgba(37, 99, 235, 0.16), transparent 58%)",
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-7 shadow-2xl sm:p-10">
        <div className="flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.06em] text-white/55">
          <span>HackStage Brand Copilot</span>
          <span className="rounded-full border border-white/15 bg-black/60 px-3 py-0.5 text-xs text-white/75">
            Acces cont
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-medium leading-[1.02] tracking-[-0.04em] text-white sm:text-4xl">
          Intră în{" "}
          <span className="text-white/40">workspace.</span>
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-white/60">
          Autentificare pentru creatori, administratori de agenție și super-admin.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block font-mono text-xs uppercase tracking-[0.04em] text-white/65"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-white/40"
              />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nume@example.com"
                className="h-12 w-full rounded-2xl border border-white/12 bg-black/70 pr-4 pl-11 text-sm text-white placeholder:text-white/35 focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block font-mono text-xs uppercase tracking-[0.04em] text-white/65"
            >
              Parolă
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-white/40"
              />
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="h-12 w-full rounded-2xl border border-white/12 bg-black/70 pr-4 pl-11 text-sm text-white placeholder:text-white/35 focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/15 px-4 py-3 text-xs leading-relaxed text-[#FCA5A5]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span>{submitting ? "Se verifică datele..." : "Intră în cont"}</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-5 text-xs text-white/50">
          <span>Portalul brandurilor rămâne public</span>
          <Link
            href={ROUTES.brand}
            className="inline-flex min-h-[40px] items-center font-mono text-xs text-white/80 underline-offset-4 hover:text-white hover:underline"
          >
            Deschide Portal Brand →
          </Link>
        </div>
      </div>
    </div>
  );
}
