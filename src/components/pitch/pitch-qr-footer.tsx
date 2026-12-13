"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { ArrowUpRight, Check, CheckCircle2, Copy, Printer } from "lucide-react";
import { ROUTES } from "@/lib/routes";
import type { CampaignDetail, CampaignStatus } from "@/types/schema";

interface PitchQrFooterProps {
  campaign: CampaignDetail;
  budget: number;
  currentStatus: CampaignStatus;
  accentColor?: string;
  onApproved: (nextStatus: CampaignStatus) => void;
}

export function PitchQrFooter({
  campaign,
  budget,
  currentStatus,
  accentColor = "#2563EB",
  onApproved,
}: PitchQrFooterProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  const isAlreadyApproved =
    currentStatus === "approved_by_brand" ||
    currentStatus === "sent_to_creators" ||
    currentStatus === "completed";

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const slug = campaign.pitchSlug ?? campaign.id;
  const shareUrl = `${origin.replace(/\/$/, "")}/pitch/${slug}?budget=${budget}&view=client`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApproveCampaign = async () => {
    if (isAlreadyApproved || approving) return;
    setApproveError(null);
    setApproving(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved_by_brand" }),
      });
      if (res.status === 401) {
        router.push(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.pitch(slug))}`);
        return;
      }

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        setApproveError(
          errJson?.error || "Aprobarea nu a putut fi procesată de server.",
        );
        return;
      }

      const res2 = await fetch(`/api/campaigns/${campaign.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "sent_to_creators" }),
      });
      if (res2.ok) {
        onApproved("sent_to_creators");
      } else {
        onApproved("approved_by_brand");
      }
    } catch {
      setApproveError("Eroare de rețea. Încearcă din nou.");
    } finally {
      setApproving(false);
    }
  };

  return (
    <footer
      id="pitch-approval"
      data-reveal
      className="relative overflow-hidden bg-black py-20 text-white print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      {/* Giant subtle background watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-2 select-none text-center text-[15vw] font-medium leading-none tracking-[-0.04em] text-white/[0.03]"
      >
        {campaign.brandName.split(" ")[0].toUpperCase()}
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
            Aprobare &amp; Distribuție
          </h2>
          <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
            Undă verde ……… (06)
          </span>
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-12">
          {/* Left: Live scannable QR Code Card */}
          <div className="flex flex-col items-start gap-6 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 sm:flex-row sm:items-center lg:col-span-6">
            <div className="shrink-0 rounded-[20px] bg-white p-3.5">
              <QRCodeSVG
                value={shareUrl}
                size={136}
                bgColor="#FFFFFF"
                fgColor="#000000"
                level="M"
              />
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                Vizualizare mobilă instant • Aprobare cu cont de brand
              </p>
              <h3 className="mt-1.5 text-2xl font-medium tracking-[-0.03em]">
                Scanează QR-ul pe telefon
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-white/65">
                Păstrează bugetul de {budget.toLocaleString("ro-RO")} € în format curat pentru client.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#15161C] px-4 py-1.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
                >
                  {copied ? <Check className="size-3.5 text-[#4ADE80]" /> : <Copy className="size-3.5" />}
                  {copied ? "Link copiat!" : "Copiază link"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#15161C] px-4 py-1.5 font-mono text-xs text-white/75 transition-colors hover:bg-white hover:text-black"
                >
                  <Printer className="size-3.5" />
                  Export PDF
                </button>
              </div>
            </div>
          </div>

          {/* Right: Single Decisive Approval CTA (--brand pill) */}
          <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 lg:col-span-6">
            <div>
              <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                Decizie campanie • 1 click
              </div>
              <h3 className="mt-1.5 text-2xl font-medium tracking-[-0.03em]">
                {isAlreadyApproved
                  ? "Campanie aprobată și trimisă către creatori"
                  : "Trimite undă verde echipei"}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">
                {isAlreadyApproved
                  ? "Creatorii din mix au primit ofertele pe telefon. Urmărește clipurile în tab-ul Clipuri."
                  : "Creatorii primesc instant briefing-ul, iar tu vezi aici doar clipurile verificate ANPC."}
              </p>
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled={isAlreadyApproved || approving}
                onClick={handleApproveCampaign}
                style={
                  !isAlreadyApproved
                    ? { backgroundColor: accentColor, color: "#FFFFFF" }
                    : undefined
                }
                className={`group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-opacity sm:w-auto ${
                  isAlreadyApproved
                    ? "border border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]"
                    : "hover:opacity-90"
                }`}
              >
                {isAlreadyApproved && <CheckCircle2 className="size-4" />}
                <span>
                  {approving
                    ? "Se trimite aprobarea..."
                    : isAlreadyApproved
                      ? "Campanie aprobată de Brand"
                      : "Aprobă Campania & Trimite la Creatori"}
                </span>
                {!isAlreadyApproved && (
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
                )}
              </button>
              {approveError && (
                <div className="mt-3 rounded-[16px] border border-[#DC2626]/30 bg-[#DC2626]/15 px-4 py-2.5 text-xs text-[#F87171]">
                  {approveError}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
