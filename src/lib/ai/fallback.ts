import {
  MOCK_AUDIT_LUMINA_PASS,
  MOCK_BRIEF_LUMINA,
  MOCK_BRIEF_TROTIX,
  MOCK_BRIEF_VOLTZ,
  MOCK_CONCEPTS_LUMINA,
  MOCK_CONCEPTS_TROTIX,
  MOCK_CONCEPTS_VOLTZ,
} from "@/lib/mock-data";
import {
  AI_LABEL,
  TikTokConceptSchema,
  VideoAuditReportSchema,
  type BriefExtracted,
  type CreatorProfile,
  type Niche,
  type TikTokConcept,
  type VideoAuditReport,
} from "@/types/schema";

const NICHE_ANGLES: Record<
  Niche,
  readonly {
    titleSuffix: string;
    hookTpl: string;
    startVoiceover: string;
    midAction: string;
    endAction: string;
  }[]
> = {
  music: [
    {
      titleSuffix: "Beat din sunetul produsului",
      hookTpl: "Pot să construiesc un refren întreg doar din sunetul ăsta? Ascultă până la drop.",
      startVoiceover: "Am tras două sample-uri pe microfon și le pun acum pe tobe.",
      midAction: "În studio, creatorul înregistrează sunetul produsului și îl pune pe beat.",
      endAction: "Cadru clar cu produsul spre cameră, minimum 2 secunde.",
    },
    {
      titleSuffix: "Sesiune de studio pe deadline",
      hookTpl: "Mai am cincisprezece minute să termin un mix și abia intră vocea în cabină.",
      startVoiceover: "Scot rapid produsul din frigider ca să rămân concentrat până la final.",
      midAction: "Montaj rapid cu sintetizatorul și reacție autentică pe cameră.",
      endAction: "Outro cu mențiunea campaniei și îndemn la duet.",
    },
    {
      titleSuffix: "Challenge cu fani pe sound",
      hookTpl: "Vă las primele patru măsuri, iar cel mai tare vers intră la mine pe pagină.",
      startVoiceover: "Am lăsat un spațiu curat pe loop ca să intrați voi pe el.",
      midAction: "Waveforms pe ecran și produsul integrat natural pe consolă.",
      endAction: "Call-to-action curat pentru comunitate.",
    },
  ],
  comedy: [
    {
      titleSuffix: "Prietenul care exagerează totul",
      hookTpl: "Toți avem un prieten care face din orice chestie mică o dramă uriașă.",
      startVoiceover: "Abia a început ziua și deja are un discurs pregătit pentru orice.",
      midAction: "Dialog rapid split-screen cu replici ironice pe stilul creatorului.",
      endAction: "Punchline final cu produsul clar în mână.",
    },
    {
      titleSuffix: "Adevăr față de așteptări",
      hookTpl: "Cum credeam că o să fie săptămâna asta față de cum a ieșit de fapt.",
      startVoiceover: "Luni eram convins că termin tot din timp, miercuri am schimbat planul.",
      midAction: "Tranziție bruscă la situația reală, ton sarcastic și relaxat.",
      endAction: "Recomandare sinceră și etichetă comercială vizibilă.",
    },
    {
      titleSuffix: "Scuze din viața de student",
      hookTpl: "Trei scuze pe care le-am auzit azi și nu le mai crede nimeni în cămin.",
      startVoiceover: "Prima o știi deja: am pus alarma, dar n-a sunat deloc.",
      midAction: "Listă rapidă cu timing comic și text mare pe ecran.",
      endAction: "Închidere cu produsul și întrebare în comentarii.",
    },
  ],
  gaming_tech: [
    {
      titleSuffix: "Clutch în ultima rundă",
      hookTpl: "Ultima rundă, unu contra trei, scorul e egal și mai am douăzeci de secunde.",
      startVoiceover: "Iau o gură rapid, îmi reglez poziția și intru pe site.",
      midAction: "Gameplay alert plus facecam, produsul pe birou cu logo-ul spre cameră.",
      endAction: "Verdict scurt de setup și întrebare pentru gameri.",
    },
    {
      titleSuffix: "Upgrade rapid de birou",
      hookTpl: "Detaliul ăsta mic mi-a făcut serile la calculator mult mai comode.",
      startVoiceover: "Am mutat lucrurile inutile de pe masă și am păstrat doar ce folosesc zilnic.",
      midAction: "Pan rapid pe periferice și demonstrație practică fără exagerări.",
      endAction: "Cadru final curat cu produsul și hashtag-urile campaniei.",
    },
    {
      titleSuffix: "Test de șapte zile pe bune",
      hookTpl: "Am testat produsul ăsta șapte zile la rând ca să văd dacă merită banii.",
      startVoiceover: "În primele două zile n-am simțit mare lucru, dar până vineri s-a văzut diferența.",
      midAction: "Comparație sinceră pe înțelesul comunității tech.",
      endAction: "Concluzie directă și CTA în comentarii.",
    },
  ],
  fitness_sports: [
    {
      titleSuffix: "Rutina de dimineață înainte de sală",
      hookTpl: "Ora șapte dimineața, antrenament greu la picioare, uite ce iau cu mine în geantă.",
      startVoiceover: "În afară de centură și apă, am mereu același lucru pregătit lângă prosop.",
      midAction: "Cadre din vestiar și exerciții, produsul așezat vizibil pe bancă.",
      endAction: "Mesaj responsabil și încurajare pentru comunitate.",
    },
    {
      titleSuffix: "Mit față de realitate în antrenament",
      hookTpl: "Mitul pe care îl aud zilnic în sală și ce funcționează de fapt pe termen lung.",
      startVoiceover: "Oamenii caută trucuri rapide, dar tot consecvența de la o săptămână la alta contează.",
      midAction: "Explicație clară bazată pe experiența de antrenor.",
      endAction: "Prezentare curată a produsului și întrebare pentru urmăritori.",
    },
    {
      titleSuffix: "Alergare în aer liber cu grupul",
      hookTpl: "Ne-am strâns la șapte seara pentru cinci kilometri pe malul apei, nimeni nu rămâne în urmă.",
      startVoiceover: "La kilometrul trei facem o scurtă oprire la hidratare și apoi ținem ritmul constant.",
      midAction: "Cadre dinamice de alergare și pauză de rutină.",
      endAction: "Finish line cu produsul în cadru și CTA.",
    },
  ],
  beauty_lifestyle: [
    {
      titleSuffix: "Rutină reală la lumină naturală",
      hookTpl: "Ten sensibil, lumină de la geam și niciun filtru pe cameră, uite cum arată dimineața.",
      startVoiceover: "Aplic produsul pe pielea curată, fără mișcări grăbite.",
      midAction: "Aplicare pas cu pas și citirea etichetei fără afirmații medicale.",
      endAction: "Cadru clar cu ambalajul și întrebare pentru comentarii.",
    },
    {
      titleSuffix: "Ce păstrez și ce scot din rutină",
      hookTpl: "Două lucruri pe care le-am păstrat în baia mea și unul la care am renunțat complet.",
      startVoiceover: "Nu mai încarc tenul cu zece sticluțe, am rămas doar la formulele blânde.",
      midAction: "Textură close-up și explicație calmă pentru începători.",
      endAction: "Concluzie transparentă cu marcaj #ad vizibil.",
    },
    {
      titleSuffix: "Test pe patru săptămâni",
      hookTpl: "Ziua unu față de săptămâna patru, în aceeași lumină de dimineață.",
      startVoiceover: "Am făcut poză în fiecare duminică să văd dacă textura chiar se schimbă.",
      midAction: "Clipuri comparative în aceeași lumină naturală.",
      endAction: "Îndemn la întrebări în comentarii.",
    },
  ],
  food_street: [
    {
      titleSuffix: "Tur pe buget în oraș",
      hookTpl: "Am cincizeci de lei pentru o seară în centru, hai să vedem cât de bine mănânc.",
      startVoiceover: "Începem cu ceva cald de la colț și păstrăm jumătate din bani pentru desert.",
      midAction: "Cadre apetisante, contor pe ecran și integrare naturală a produsului.",
      endAction: "Verdict sincer și recomandare pentru urmăritori.",
    },
    {
      titleSuffix: "Combo cerut în comentarii",
      hookTpl: "Voi ați cerut combinația asta toată săptămâna, azi vedem dacă chiar merge.",
      startVoiceover: "Recunosc că eram sceptic când am citit comentariul, dar hai să gustăm.",
      midAction: "Reacție spontană, umor și produsul cu logo spre cameră.",
      endAction: "Întrebare deschisă pentru următorul episod.",
    },
    {
      titleSuffix: "Test la coada de seară",
      hookTpl: "Locul ăsta are coadă în fiecare seară de la opt, hai să vedem dacă merită așteptarea.",
      startVoiceover: "Am stat treizeci de minute la rând și în sfârșit avem pachetul cald în mână.",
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
          voiceover: angle.startVoiceover,
        },
        {
          sec: "3-10",
          action: angle.midAction,
          voiceover: `${brief.brandName} intră natural aici, mai ales pe partea cu ${keyMessage}.`,
        },
        {
          sec: "10-18",
          action: angle.endAction,
          voiceover: `Spune-mi părerea ta în comentarii dacă ai încercat ${brief.brandName}.`,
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
      : brandLower.includes("trotix")
        ? MOCK_CONCEPTS_TROTIX
        : [];

  return creators.flatMap((creator) => {
    const seeded = pool.filter((c) => c.creatorId === creator.id);
    return buildDeterministicConceptsForCreator(creator, brief, seeded);
  });
}

export const CALIBRATED_AUDIT_CLIP_A: VideoAuditReport = VideoAuditReportSchema.parse({
  overallStatus: "fail",
  anpcCompliant: false,
  competitorsDetected: ["RedPeak"],
  briefScore: 35,
  markers: [
    {
      timestampSec: 0,
      category: "anpc",
      severity: "fail",
      label: "Lipsește marcajul obligatoriu #ad / #parteneriat (ANPC)",
      fixSuggestion:
        "Adaugă vizibil pe ecran, din prima secundă, marcajul #ad sau #parteneriat și menționează verbal parteneriatul plătit.",
    },
    {
      timestampSec: 7,
      category: "competitor",
      severity: "fail",
      label: "Produs concurent detectat în cadru: RedPeak",
      fixSuggestion:
        "Elimină complet doza RedPeak din cadru și refilmează secvența de la secunda 7 păstrând doar produsul oficial VOLTZ Zero.",
    },
  ],
});

export const CALIBRATED_AUDIT_CLIP_B: VideoAuditReport = VideoAuditReportSchema.parse({
  overallStatus: "pass",
  anpcCompliant: true,
  competitorsDetected: [],
  briefScore: 95,
  markers: [
    {
      timestampSec: 0,
      category: "competitor",
      severity: "pass",
      label: "Niciun concurent detectat",
      fixSuggestion:
        "Nu necesită modificări; în cadru și audio apare exclusiv produsul oficial VOLTZ Zero.",
    },
    {
      timestampSec: 1,
      category: "anpc",
      severity: "pass",
      label: "Marcaj ANPC vizual și verbal prezent (#ad · Parteneriat Plătit)",
      fixSuggestion:
        "Eticheta #ad și mențiunea de parteneriat plătit sunt clare încă din prima secundă.",
    },
    {
      timestampSec: 2,
      category: "brief",
      severity: "pass",
      label: "Prezentare conformă a produsului VOLTZ Zero și a mesajelor cheie",
      fixSuggestion:
        "Verifică doar includerea hashtagului #VOLTZZero și a mențiunii 18+ în caption-ul postării.",
    },
  ],
});

export function getFallbackAudit(videoHint?: string): VideoAuditReport {
  const hint = (videoHint ?? "").toLowerCase();
  if ((hint.includes("lumina") || hint.includes("eliza")) && !hint.includes("fail")) {
    return MOCK_AUDIT_LUMINA_PASS;
  }
  if (
    hint.includes("pass") ||
    hint.includes("clip_b") ||
    hint.includes("clean") ||
    hint.includes("ok")
  ) {
    return CALIBRATED_AUDIT_CLIP_B;
  }
  return CALIBRATED_AUDIT_CLIP_A;
}

export function getFallbackBrief(campaignIdOrBrand?: string): BriefExtracted {
  const hint = (campaignIdOrBrand ?? "").toLowerCase();
  if (hint.includes("lumina") || hint.endsWith("0002")) {
    return MOCK_BRIEF_LUMINA;
  }
  if (hint.includes("trotix") || hint.endsWith("0003")) {
    return MOCK_BRIEF_TROTIX;
  }
  return MOCK_BRIEF_VOLTZ;
}
