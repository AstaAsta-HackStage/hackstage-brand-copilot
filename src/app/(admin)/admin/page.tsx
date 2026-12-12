import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Building2, FolderKanban, Shield, Users } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { ROUTES } from "@/lib/routes";
import { formatCampaignStatusRo } from "@/components/pitch/pitch-fallback-data";
import { AdminControls } from "@/components/admin/admin-controls";
import type { CampaignStatus } from "@/types/schema";

export const metadata: Metadata = {
  title: "Super Admin · HackStage Brand Copilot",
  description: "Panou multi-tenant pentru gestionarea agențiilor și campaniilor.",
};

interface AdminAgencyRow {
  id: string;
  slug: string;
  name: string;
  primary_color: string;
}

interface AdminCampaignRow {
  id: string;
  agency_id: string;
  brand_name: string;
  status: CampaignStatus;
  budget_eur: number | string;
  pitch_slug: string | null;
}

interface AdminCreatorRow {
  id: string;
  agency_id: string;
}

async function AdminDashboardLoader() {
  const user = await getSessionUser();
  if (!user || user.role !== "super_admin") {
    redirect("/login?next=/admin");
  }

  const supabase = await createServerSupabase();
  const [agenciesRes, creatorsRes, campaignsRes] = await Promise.all([
    supabase.from("agencies").select("id, slug, name, primary_color").order("created_at"),
    supabase.from("creators").select("id, agency_id"),
    supabase
      .from("campaigns")
      .select("id, agency_id, brand_name, status, budget_eur, pitch_slug")
      .order("created_at", { ascending: false }),
  ]);

  const agencies = (agenciesRes.data ?? []) as AdminAgencyRow[];
  const creators = (creatorsRes.data ?? []) as AdminCreatorRow[];
  const campaigns = (campaignsRes.data ?? []) as AdminCampaignRow[];

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-clip bg-black px-4 py-8 text-white sm:px-8 sm:py-12">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header Card */}
        <section className="rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.06em] text-white/55">
            <span className="inline-flex items-center gap-1.5 text-white">
              <Shield aria-hidden="true" className="size-3.5 text-[#4ADE80]" />
              Super Admin
            </span>
            <span>·</span>
            <span>{user.email}</span>
          </div>

          <h1 className="mt-3 text-[clamp(32px,4.5vw,56px)] font-medium leading-[0.98] tracking-[-0.04em] text-white">
            Control{" "}
            <span className="text-white/40">multi-tenant.</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-white/65">
            Vizibilitate completă peste agenții, creatori, campanii și link-urile interactive de pitch.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[20px] border border-white/[0.07] bg-black/50 p-4">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                <Building2 aria-hidden="true" className="size-3.5" />
                Agenții
              </div>
              <div className="mt-1.5 text-3xl font-medium tabular-nums">{agencies.length}</div>
            </div>
            <div className="rounded-[20px] border border-white/[0.07] bg-black/50 p-4">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                <Users aria-hidden="true" className="size-3.5" />
                Creatori în DB
              </div>
              <div className="mt-1.5 text-3xl font-medium tabular-nums">{creators.length}</div>
            </div>
            <div className="rounded-[20px] border border-white/[0.07] bg-black/50 p-4">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                <FolderKanban aria-hidden="true" className="size-3.5" />
                Campanii
              </div>
              <div className="mt-1.5 text-3xl font-medium tabular-nums">{campaigns.length}</div>
            </div>
          </div>

          <AdminControls />
        </section>

        {/* Agencies + Campaigns Grid */}
        <section className="grid gap-6 lg:grid-cols-2">
          {agencies.map((ag) => {
            const agCreatorsCount = creators.filter((c) => c.agency_id === ag.id).length;
            const agCampaigns = campaigns.filter((c) => c.agency_id === ag.id);
            const accent = ag.primary_color || "#2563EB";

            return (
              <div
                key={ag.id}
                className="flex flex-col justify-between rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                      <div>
                        <h2 className="text-xl font-medium tracking-[-0.02em] text-white">
                          {ag.name}
                        </h2>
                        <div className="font-mono text-xs text-white/50">{ag.slug}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 font-mono text-xs text-white/75">
                      <span className="rounded-full border border-white/12 bg-black/60 px-3 py-1 tabular-nums">
                        {agCreatorsCount} creatori
                      </span>
                      <span className="rounded-full border border-white/12 bg-black/60 px-3 py-1 tabular-nums">
                        {agCampaigns.length} campanii
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    {agCampaigns.length === 0 ? (
                      <p className="rounded-2xl border border-white/[0.06] bg-black/40 p-4 text-xs text-white/55">
                        Nicio campanie înregistrată încă pentru această agenție.
                      </p>
                    ) : (
                      agCampaigns.map((camp) => {
                        const slug = camp.pitch_slug || camp.id;
                        const budget = Number(camp.budget_eur) || 0;
                        return (
                          <div
                            key={camp.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-black/50 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-white">
                                {camp.brand_name}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-white/55">
                                <span className="rounded-full border border-white/12 bg-[#15161C] px-2.5 py-0.5 text-white/75">
                                  {formatCampaignStatusRo(camp.status)}
                                </span>
                                <span className="tabular-nums">
                                  {budget.toLocaleString("ro-RO")} €
                                </span>
                              </div>
                            </div>

                            <Link
                              href={ROUTES.pitch(slug)}
                              className="group inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 font-mono text-xs font-medium text-black transition-opacity hover:opacity-90"
                            >
                              <span>Pitch</span>
                              <ArrowUpRight
                                aria-hidden="true"
                                className="size-3.5 transition-transform duration-300 group-hover:rotate-45"
                              />
                            </Link>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-white/[0.08] pt-4">
                  <Link
                    href={`${ROUTES.agency}?agency=${encodeURIComponent(ag.slug)}`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#15161C] px-4 py-2 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
                  >
                    <span>Workspace Agenție</span>
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </Link>
                  <Link
                    href={`${ROUTES.brand}?agency=${encodeURIComponent(ag.slug)}`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-4 py-2 font-mono text-xs text-white/80 transition-colors hover:text-white"
                  >
                    <span>Portal Brand</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100svh-56px)] items-center justify-center bg-black font-mono text-xs text-white/60">
          Se încarcă panoul Super Admin...
        </div>
      }
    >
      <AdminDashboardLoader />
    </Suspense>
  );
}
