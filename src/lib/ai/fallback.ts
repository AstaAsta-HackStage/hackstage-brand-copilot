import {
  MOCK_AUDIT_FAIL,
  MOCK_AUDIT_PASS,
  MOCK_BRIEF_LUMINA,
  MOCK_BRIEF_VOLTZ,
  MOCK_CONCEPTS_LUMINA,
  MOCK_CONCEPTS_VOLTZ,
} from "@/lib/mock-data";
import {
  AI_LABEL,
  TikTokConceptSchema,
  type BriefExtracted,
  type CreatorProfile,
  type Niche,
  type TikTokConcept,
  type VideoAuditReport,
} from "@/types/schema";

const NICHE_ANGLES: Record<
  Niche,
  readonly { titleSuffix: string; hookTpl: string; midAction: string; endAction: string }[]
> = {
  music: [
    {
      titleSuffix: "Beat din sunetul produsului",
      hookTpl: "Pot să fac un refren doar din sunetul ăsta? Ascultă până la drop.",
      midAction: "În studio, creatorul înregistrează sunetul produsului și îl pune pe beat.",
      endAction: "Cadru clar cu produsul spre cameră, minimum 2 secunde.",
    },
    {
      titleSuffix: "POV în studio înainte de sesiune",
      hookTpl: "POV: ai 15 minute să termini un mix și nu mai ai energie.",
      midAction: "Montaj rapid cu sintetizatorul și reacție autentică pe cameră.",
      endAction: "Outro cu mențiunea campaniei și îndemn la duet.",
    },
    {
      titleSuffix: "Challenge cu fani pe sound",
      hookTpl: "Vă las primele 4 bare — cine continuă cel mai tare apare în duet.",
      midAction: "Waveforms pe ecran și produsul integrat natural pe consolă.",
      endAction: "Call-to-action curat pentru comunitate.",
    },
  ],
  comedy: [
    {
      titleSuffix: "Skit: prietenul care exagerează",
      hookTpl: "Toți avem un prieten care face din orice chestie mică o dramă.",
      midAction: "Dialog rapid split-screen cu replici ironice pe stilul creatorului.",
      endAction: "Punchline final cu produsul clar în mână.",
    },
    {
      titleSuffix: "Adevăr vs. așteptări",
      hookTpl: "Cum credeam că o să fie săptămâna asta vs. cum a fost de fapt.",
      midAction: "Tranziție bruscă la situația reală, ton sarcastic și relatable.",
      endAction: "Recomandare relaxată și etichetă comercială vizibilă.",
    },
    {
      titleSuffix: "Top 3 scuze din viața de student",
      hookTpl: "Trei scuze pe care le-am auzit azi și nu le mai crede nimeni.",
      midAction: "Listă rapidă cu timing comic și text mare pe ecran.",
      endAction: "Închidere cu produsul și întrebare în comentarii.",
    },
  ],
  gaming_tech: [
    {
      titleSuffix: "Clutch sau eșec în ultima rundă",
      hookTpl: "Ultima rundă, 1v3, pulsul la maxim — uite ce a ieșit.",
      midAction: "Gameplay alert + facecam, produsul pe birou cu logo-ul spre cameră.",
      endAction: "Verdict scurt de setup și întrebare pentru gameri.",
    },
    {
      titleSuffix: "Upgrade rapid de birou",
      hookTpl: "Piesa asta mică mi-a salvat sesiunile de seară la PC.",
      midAction: "Pan rapid pe periferice și demonstrație practică fără exagerări.",
      endAction: "Cadru final curat cu produsul și hashtag-urile campaniei.",
    },
    {
      titleSuffix: "Test pe bune, fără hype fals",
      hookTpl: "Am testat asta 7 zile la rând să văd dacă chiar merită.",
      midAction: "Comparație sinceră pe înțelesul comunității tech.",
      endAction: "Concluzie directă și CTA în comentarii.",
    },
  ],
  fitness_sports: [
    {
      titleSuffix: "Rutina de dimineață înainte de sală",
      hookTpl: "Ora 7:00, antrenament greu — ce iau cu mine în geantă.",
      midAction: "Cadre din vestiar și exerciții, produsul așezat vizibil pe bancă.",
      endAction: "Mesaj responsabil și încurajare pentru comunitate.",
    },
    {
      titleSuffix: "Mit vs. realitate în antrenament",
      hookTpl: "Mitul pe care îl văd zilnic în sală și cum stau lucrurile de fapt.",
      midAction: "Explicație clară bazată pe experiența de antrenor.",
      endAction: "Prezentare curată a produsului și întrebare pentru urmăritori.",
    },
    {
      titleSuffix: "Provocare în aer liber",
      hookTpl: "Am strâns grupul pentru 5 km — cine cedează primul?",
      midAction: "Cadre dinamice de alergare și pauză de hidratare/rutină.",
      endAction: "Finish line cu produsul în cadru și CTA.",
    },
  ],
  beauty_lifestyle: [
    {
      titleSuffix: "Rutină reală, fără filtre",
      hookTpl: "Piele sensibilă, lumină naturală și zero filtre — uite cum arată.",
      midAction: "Aplicare pas cu pas și citirea etichetei fără afirmații medicale.",
      endAction: "Cadru clar cu ambalajul și întrebare pentru comentarii.",
    },
    {
      titleSuffix: "Ce păstrez și ce scot din rutină",
      hookTpl: "Trei lucruri care au rămas în rutina mea de dimineață.",
      midAction: "Textură close-up și explicație calmă pentru începători.",
      endAction: "Concluzie transparentă cu marcaj #ad vizibil.",
    },
    {
      titleSuffix: "Test pe 4 săptămâni",
      hookTpl: "Ziua 1 vs. săptămâna 4 — diferența pe care chiar am observat-o.",
      midAction: "Clipuri comparative în aceeași lumină naturală.",
      endAction: "Îndemn la întrebări în comentarii.",
    },
  ],
  food_street: [
    {
      titleSuffix: "Tur pe buget în oraș",
      hookTpl: "Am un buget fix și o seară prin oraș — ce merită cu adevărat?",
      midAction: "Cadre apetisante, contor pe ecran și integrare naturală a produsului.",
      endAction: "Verdict sincer și recomandare pentru urmăritori.",
    },
    {
      titleSuffix: "Combo-ul cerut în comentarii",
      hookTpl: "Voi ați cerut combinația asta — haideți să vedem dacă merge.",
      midAction: "Reacție spontană, umor și produsul cu logo spre cameră.",
      endAction: "Întrebare deschisă pentru următorul episod.",
    },
    {
      titleSuffix: "Spot check la coada de seară",
      hookTpl: "Locul ăsta are coadă mereu — testăm dacă așteptarea are sens.",
      midAction: "Timelapse la coadă și degustare rapidă.",
      endAction: "Nota finală și CTA cu tag-ul brandului.",
    },
  ],
};

function ensureCompliantCta(cta: string, brandTag: string): string {
  const hasAd = /#ad\b/i.test(cta);
  const hasPartner = /#parteneriat\b/i.test(cta);
  if (hasAd && hasPartner) return cta;
  const suffix = [brandTag, !hasAd ? "#ad" : "", !hasPartner ? "#parteneriat" : ""]
    .filter(Boolean)
    .join(" ");
  return `${cta.trim()} ${suffix}`.trim();
}

export function buildDeterministicConceptsForCreator(
  creator: CreatorProfile,
  brief: BriefExtracted,
  existing: TikTokConcept[] = [],
): TikTokConcept[] {
  const safeBrandSlug = brief.brandName.replace(/[^a-zA-Z0-9]/g, "");
  const brandTag = safeBrandSlug ? `#${safeBrandSlug}` : "#Brand";
  const keyMessage =
    brief.mandatoryMessages[0] ?? `${brief.brandName} — ${brief.objective.slice(0, 60)}`;
  const angles = NICHE_ANGLES[creator.niche];

  const out: TikTokConcept[] = existing.map((c) =>
    TikTokConceptSchema.parse({
      ...c,
      creatorId: creator.id,
      cta: ensureCompliantCta(c.cta, brandTag),
      aiLabel: AI_LABEL,
    }),
  );

  for (let i = out.length; i < 3; i++) {
    const angle = angles[i % angles.length];
    const concept = TikTokConceptSchema.parse({
      id: `fallback-${creator.id.slice(-4)}-${i + 1}`,
      creatorId: creator.id,
      title: `${brief.brandName}: ${angle.titleSuffix}`,
      hook0to3s: angle.hookTpl,
      scriptBeats: [
        {
          sec: "0-3",
          action: `Overlay vizibil „#ad #parteneriat” încă din prima secundă; stil ${creator.tone}.`,
          voiceover: angle.hookTpl,
        },
        {
          sec: "3-10",
          action: angle.midAction,
          voiceover: `${brief.brandName} intră natural aici: ${keyMessage}.`,
        },
        {
          sec: "10-18",
          action: angle.endAction,
          voiceover: `Spune-mi părerea ta în comentarii — ${brief.brandName}.`,
        },
      ],
      cta: ensureCompliantCta(`Scrie în comentarii ce vrei să testăm cu ${brief.brandName}`, brandTag),
      aiLabel: AI_LABEL,
    });
    out.push(concept);
  }

  return out.slice(0, 3);
}

export function getFallbackConcepts(
  creators: readonly CreatorProfile[],
  brief: BriefExtracted,
): TikTokConcept[] {
  const brandLower = brief.brandName.toLowerCase();
  const pool = brandLower.includes("voltz")
    ? MOCK_CONCEPTS_VOLTZ
    : brandLower.includes("lumina")
      ? MOCK_CONCEPTS_LUMINA
      : [];

  return creators.flatMap((creator) => {
    const seeded = pool.filter((c) => c.creatorId === creator.id);
    return buildDeterministicConceptsForCreator(creator, brief, seeded);
  });
}

export function getFallbackAudit(videoHint?: string): VideoAuditReport {
  const hint = (videoHint ?? "").toLowerCase();
  if (
    hint.includes("pass") ||
    hint.includes("clip_b") ||
    hint.includes("clean") ||
    hint.includes("ok")
  ) {
    return MOCK_AUDIT_PASS;
  }
  return MOCK_AUDIT_FAIL;
}

export function getFallbackBrief(campaignIdOrBrand?: string): BriefExtracted {
  const hint = (campaignIdOrBrand ?? "").toLowerCase();
  if (hint.includes("lumina") || hint.endsWith("0002")) {
    return MOCK_BRIEF_LUMINA;
  }
  return MOCK_BRIEF_VOLTZ;
}
