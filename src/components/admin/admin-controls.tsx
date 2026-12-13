"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, RotateCcw, Users, X } from "lucide-react";
import type { AdminAccount, AdminAccountsResponse } from "@/types/schema";

const ROLE_LABELS: Record<AdminAccount["role"], string> = {
  super_admin: "Super Admin",
  agency_admin: "Admin Agenție",
  brand: "Brand",
  creator: "Creator",
};

export function AdminControls() {
  const router = useRouter();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const [accountsOpen, setAccountsOpen] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<"all" | AdminAccount["role"]>("all");

  const handleReset = async () => {
    setResetting(true);
    setResetMsg(null);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setResetMsg(err?.error || "Nu am putut reseta demo-ul.");
        return;
      }
      setConfirmReset(false);
      setResetMsg("Demo-ul și ofertele au fost resetate la starea din seed.");
      router.refresh();
    } catch {
      setResetMsg("Eroare de rețea la resetarea demo-ului.");
    } finally {
      setResetting(false);
    }
  };

  const toggleAccounts = async () => {
    if (accountsOpen) {
      setAccountsOpen(false);
      return;
    }
    setAccountsOpen(true);
    if (accounts !== null) return;

    setLoadingAccounts(true);
    setAccountsError(null);
    try {
      const res = await fetch("/api/admin/accounts");
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setAccountsError(err?.error || "Nu am putut încărca lista de conturi.");
        return;
      }
      const data = (await res.json()) as AdminAccountsResponse;
      setAccounts(data.accounts ?? []);
    } catch {
      setAccountsError("Eroare de rețea la încărcarea conturilor.");
    } finally {
      setLoadingAccounts(false);
    }
  };

  const filteredAccounts = (accounts ?? []).filter(
    (a) => roleFilter === "all" || a.role === roleFilter,
  );

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={toggleAccounts}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
        >
          <Users aria-hidden="true" className="size-4" />
          <span>{accountsOpen ? "Ascunde conturile" : "Vezi conturile (43)"}</span>
        </button>

        {confirmReset ? (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-black/70 px-4 py-1.5">
            <span className="font-mono text-xs text-white/75">Resetezi baza de demo?</span>
            <button
              type="button"
              disabled={resetting}
              onClick={handleReset}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-mono text-xs font-medium text-black transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Check aria-hidden="true" className="size-3.5" />
              <span>{resetting ? "Se resetează..." : "Confirmă"}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#15161C] px-3 py-1.5 font-mono text-xs text-white/75 hover:text-white"
            >
              <X aria-hidden="true" className="size-3.5" />
              <span>Anulează</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/12 bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>Resetează demo-ul</span>
          </button>
        )}
      </div>

      {resetMsg && (
        <p className="font-mono text-xs text-[#4ADE80]" role="status">
          {resetMsg}
        </p>
      )}

      {accountsOpen && (
        <div className="rounded-[24px] border border-white/[0.08] bg-black/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <span className="font-mono text-xs uppercase tracking-[0.06em] text-white/60">
              Conturi demo Supabase Auth ({filteredAccounts.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "Toate"],
                  ["super_admin", "Super Admin"],
                  ["agency_admin", "Agenție"],
                  ["creator", "Creator"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoleFilter(key)}
                  className={`min-h-[40px] rounded-full px-3.5 py-1.5 font-mono text-xs transition-colors ${
                    roleFilter === key
                      ? "bg-white font-medium text-black"
                      : "bg-[#15161C] text-white/65 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loadingAccounts ? (
            <p className="py-6 font-mono text-xs text-white/55">Se încarcă conturile...</p>
          ) : accountsError ? (
            <p className="py-4 font-mono text-xs text-[#FCA5A5]">{accountsError}</p>
          ) : (
            <div className="mt-4 max-h-[340px] overflow-x-auto overflow-y-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] font-mono uppercase tracking-[0.04em] text-white/45">
                    <th className="py-2.5 pr-4 font-normal">Email</th>
                    <th className="py-2.5 pr-4 font-normal">Rol</th>
                    <th className="py-2.5 pr-4 font-normal">Agenție / Handle</th>
                    <th className="py-2.5 font-normal">Ultima autentificare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredAccounts.map((acc) => (
                    <tr key={acc.id} className="text-white/80">
                      <td className="py-2.5 pr-4 font-mono">{acc.email}</td>
                      <td className="py-2.5 pr-4">
                        <span className="rounded-full border border-white/12 bg-[#15161C] px-2.5 py-0.5 font-mono text-xs text-white/80">
                          {ROLE_LABELS[acc.role]}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-white/65">
                        {acc.creatorHandle
                          ? `${acc.creatorHandle} · ${acc.agencyName ?? ""}`
                          : (acc.agencyName ?? "Platformă")}
                      </td>
                      <td className="py-2.5 font-mono tabular-nums text-white/45">
                        {acc.lastSignInAt
                          ? new Date(acc.lastSignInAt).toLocaleString("ro-RO")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
