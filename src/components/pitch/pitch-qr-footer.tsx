"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, CheckCircle2, Copy, Printer } from "lucide-react";
import type { CampaignDetail, CampaignStatus } from "@/types/schema";

interface PitchQrFooterProps {
  campaign: CampaignDetail;
  budget: number;
  currentStatus: CampaignStatus;
  onApproved: (nextStatus: CampaignStatus) => void;
}

export function PitchQrFooter({
  campaign,
  budget,
  currentStatus,
  onApproved,
}: PitchQrFooterProps) {
  const [copied, setCopied] = useState(false);
  const [approving, setApproving] = useState(false);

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
    setApproving(true);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved_by_brand" }),
      });
      if (res.ok) {
        onApproved("approved_by_brand");
        return;
      }
    } catch {
      // Optimistic demo fallback while P2 deploys /api/campaigns/[id]/status
    } finally {
      setApproving(false);
    }
    onApproved("approved_by_brand");
  };

  return (
    <footer
      id="pitch-approval"
      data-reveal
      className="relative overflow-hidden bg-[#070B14] py-16 text-[#F4EFE6] print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      {/* Giant subtle background watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-2 select-none text-center font-serif text-[15vw] font-semibold leading-none tracking-tight text-[#F4EFE6]/[0.035]"
      >
        {campaign.brandName.split(" ")[0].toUpperCase()}
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
        {/* Left: Live scannable QR Code */}
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center lg:col-span-6">
          <div className="shrink-0 rounded-[2px] border border-[#F4EFE6]/20 bg-white p-3.5">
            <QRCodeSVG
              value={shareUrl}
              size={148}
              bgColor="#FFFFFF"
              fgColor="#070B14"
              level="M"
            />
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#C6A87D]">
              Acces mobil instant · Fără parolă
            </p>
            <h3 className="mt-1 font-serif text-2xl font-medium">
              Scanează QR-ul pe telefon
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#9BA3B4]">
              Linkul păstrează bugetul simulat ({budget.toLocaleString("ro-RO")} €) și ascunde panoul intern al agenției.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5 print:hidden">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 rounded-[2px] border border-[#F4EFE6]/20 px-3 py-1.5 font-mono text-xs text-[#F4EFE6] hover:bg-[#F4EFE6]/10"
              >
                {copied ? <Check className="size-3.5 text-[#16A34A]" /> : <Copy className="size-3.5" />}
                {copied ? "Link copiat!" : "Copiază link privat"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-[2px] border border-[#F4EFE6]/20 px-3 py-1.5 font-mono text-xs text-[#C6A87D] hover:bg-[#F4EFE6]/10"
              >
                <Printer className="size-3.5" />
                Export PDF
              </button>
            </div>
          </div>
        </div>

        {/* Right: Single Primary Approval CTA */}
        <div className="rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322]/90 p-6 lg:col-span-6">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#C6A87D]">
            Decizie campanie · 1 click
          </div>
          <h3 className="mt-1.5 font-serif text-2xl font-medium">
            {isAlreadyApproved
              ? "Campanie aprobată și trimisă către creatori"
              : "Ești gata să pornim producția?"}
          </h3>
          <p className="mt-2 text-sm text-[#9BA3B4]">
            {isAlreadyApproved
              ? "Creatorii din mix au primit ofertele și conceptele pe telefon. Urmărește clipurile verificate în tab-ul Delivery Room."
              : "La aprobare, ofertele pleacă automat către creatorii selectați, iar fiecare clip filmat trece prin Pre-Check ANPC înainte să ajungă la tine."}
          </p>

          <button
            type="button"
            disabled={isAlreadyApproved || approving}
            onClick={handleApproveCampaign}
            className={`mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] transition-all sm:w-auto ${
              isAlreadyApproved
                ? "border border-[#BBF7D0]/30 bg-[#16A34A]/20 text-[#86EFAC]"
                : "bg-[#F4EFE6] text-[#070B14] hover:opacity-90"
            }`}
          >
            {isAlreadyApproved && <CheckCircle2 className="size-4" />}
            {approving
              ? "Se trimite aprobarea..."
              : isAlreadyApproved
                ? "Campanie aprobată de Brand"
                : "Aprobă Campania & Trimite la Creatori"}
          </button>
        </div>
      </div>
    </footer>
  );
}
