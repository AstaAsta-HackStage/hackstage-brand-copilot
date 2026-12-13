import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });

import {
  detectVideoMimeType,
  enforceAuditRules,
  isAllowedVideoFile,
  parseTimestampSec,
  validateAllowedVideoUrl,
} from "../audit";
import {
  PRESET_VOICES,
  VOICEOVER_LANGUAGE_CODE,
  VOICEOVER_MODEL_ID,
  VOICEOVER_OUTPUT_FORMAT,
  VOICE_GENDER_BY_KEY,
  buildVoiceoverStoragePath,
  getVoiceFallbackChain,
  inferRomanianGender,
  resolvePresetVoiceId,
  resolveVoiceForCreator,
  truncateVoiceoverText,
} from "../cache";
import {
  getAuditModelChain,
  getConceptsModelChain,
  getSupabaseWriteClient,
} from "../client";
import { buildConceptImagePrompt } from "../concept-image";
import {
  HUMANIZED_CONCEPT_SCRIPTS,
  cleanSpokenRomanian,
  prepareTextForSpeech,
} from "../speech";
import {
  CALIBRATED_AUDIT_CLIP_A,
  CALIBRATED_AUDIT_CLIP_B,
  getFallbackAudit,
} from "../fallback";
import {
  AuditVideoRouteInputSchema,
  MatchRouteInputSchema,
  acquireLiveAiSlot,
  allowLiveAiCall,
  toGeminiJsonSchema,
} from "../schemas";
import { POST as conceptImagePost } from "../../../app/api/concept-image/route";
import { POST as voiceoverPost } from "../../../app/api/voiceover/route";
import {
  MOCK_AUDIT_LUMINA_PASS,
  MOCK_BRIEF_VOLTZ,
  MOCK_CAMPAIGN_IDS,
  MOCK_CONCEPTS_VOLTZ,
  MOCK_CREATOR_IDS,
} from "../../mock-data";
import {
  AI_LABEL,
  BUCKETS,
  VideoAuditReportSchema,
} from "../../../types/schema";

async function collectTsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectTsFiles(full)));
    } else if (entry.name.endsWith(".ts")) {
      files.push(full);
    }
  }
  return files;
}

function findCommentLines(source: string): number[] {
  const blockStart = "/" + "*";
  const blockEnd = "*" + "/";
  const badLines: number[] = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(blockStart) || line.includes(blockEnd)) {
      badLines.push(i + 1);
      continue;
    }
    const trimmed = line.trim();
    if (trimmed.startsWith("//")) {
      badLines.push(i + 1);
      continue;
    }
    const withoutUrls = line.replace(/https?:\/\//g, "");
    if (/\s\/\/\s/.test(withoutUrls) || /;\s*\/\//.test(withoutUrls)) {
      badLines.push(i + 1);
    }
  }
  return badLines;
}

async function runTests() {
  {
    assert.deepEqual(getAuditModelChain(), ["gemini-4-hydrogen"]);
    assert.deepEqual(getConceptsModelChain(), ["gemini-4-hydrogen"]);

    const prevOverride = process.env.GEMINI_AUDIT_MODEL;
    process.env.GEMINI_AUDIT_MODEL = "gemini-3.8-flash";
    assert.deepEqual(getAuditModelChain(), [
      "gemini-3.8-flash",
      "gemini-4-hydrogen",
    ]);
    if (prevOverride === undefined) {
      delete process.env.GEMINI_AUDIT_MODEL;
    } else {
      process.env.GEMINI_AUDIT_MODEL = prevOverride;
    }

    const writeDb = getSupabaseWriteClient();
    assert.ok(writeDb !== null, "Expected SUPABASE_SERVICE_ROLE_KEY to initialize write client");
    const { data: buckets, error: bucketError } = await writeDb.storage.listBuckets();
    assert.equal(bucketError, null);
    const bucketNames = new Set((buckets ?? []).map((b) => b.name));
    assert.ok(bucketNames.has(BUCKETS.voiceovers));
    assert.ok(bucketNames.has(BUCKETS.deliverables));

    const { count: campaignCount, error: campError } = await writeDb
      .from("campaigns")
      .select("*", { count: "exact", head: true });
    assert.equal(campError, null);
    assert.ok((campaignCount ?? 0) >= 2);
    console.log("[PASS] Model cascade + Supabase service_role storage & DB read-only check");
  }

  {
    assert.equal(parseTimestampSec(7.5), 7.5);
    assert.equal(parseTimestampSec("00:07"), 7);
    assert.equal(parseTimestampSec("01:05"), 65);
    assert.equal(parseTimestampSec("00:01:05"), 65);
    assert.equal(parseTimestampSec("12.3s"), 12.3);
    assert.equal(parseTimestampSec(-3), 0);
    assert.equal(parseTimestampSec(42, 20), 20);

    assert.equal(detectVideoMimeType(undefined, "clip.mov"), "video/quicktime");
    assert.equal(detectVideoMimeType("video/quicktime", "video.mp4"), "video/quicktime");
    assert.equal(detectVideoMimeType("video/mp4", "clip.mp4"), "video/mp4");

    const forcedFail = enforceAuditRules(
      {
        overallStatus: "warning",
        anpcCompliant: false,
        competitorsDetected: ["Thunder Rush", "thunder rush"],
        briefScore: 95,
        markers: [
          {
            timestampSec: "00:07",
            category: "brief",
            severity: "warning",
            label: "Missing slogan",
            fixSuggestion: "Say the slogan",
          },
        ],
      },
      18,
    );
    assert.equal(forcedFail.overallStatus, "fail");
    assert.equal(forcedFail.competitorsDetected.length, 1);
    assert.ok(forcedFail.briefScore <= 70);
    assert.ok(forcedFail.markers.some((m) => m.category === "anpc" && m.severity === "fail"));
    assert.ok(forcedFail.markers.some((m) => m.category === "competitor" && m.severity === "fail"));

    const cleanPass = enforceAuditRules(
      {
        overallStatus: "pass",
        anpcCompliant: true,
        competitorsDetected: [],
        briefScore: 96,
        markers: [
          {
            timestampSec: 0,
            category: "anpc",
            severity: "pass",
            label: "#ad visible",
            fixSuggestion: "No change needed",
          },
        ],
      },
      20,
    );
    assert.equal(cleanPass.overallStatus, "pass");
    assert.ok(cleanPass.briefScore >= 80);
    console.log("[PASS] Audit unit tests (timestamps, MIME, deterministic rules)");
  }

  {
    assert.equal(
      AuditVideoRouteInputSchema.safeParse({}).success,
      false,
    );
    assert.equal(
      AuditVideoRouteInputSchema.safeParse({
        deliverableId: "demo-fail",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        videoUrl: "/demo-samples/voltz-fail.mp4",
        brief: MOCK_BRIEF_VOLTZ,
      }).success,
      true,
    );

    VideoAuditReportSchema.parse(CALIBRATED_AUDIT_CLIP_A);
    VideoAuditReportSchema.parse(CALIBRATED_AUDIT_CLIP_B);
    assert.equal(CALIBRATED_AUDIT_CLIP_A.overallStatus, "fail");
    assert.equal(CALIBRATED_AUDIT_CLIP_A.anpcCompliant, false);
    assert.ok(CALIBRATED_AUDIT_CLIP_A.competitorsDetected.includes("RedPeak"));
    assert.equal(CALIBRATED_AUDIT_CLIP_A.markers.length, 2);
    assert.equal(
      CALIBRATED_AUDIT_CLIP_A.markers.every((m) => m.severity === "fail" && m.timestampSec < 10),
      true,
    );
    assert.equal(CALIBRATED_AUDIT_CLIP_A.markers[0].timestampSec, 0);
    assert.equal(CALIBRATED_AUDIT_CLIP_A.markers[1].timestampSec, 7);
    assert.equal(CALIBRATED_AUDIT_CLIP_B.overallStatus, "pass");
    assert.equal(CALIBRATED_AUDIT_CLIP_B.anpcCompliant, true);
    assert.equal(CALIBRATED_AUDIT_CLIP_B.competitorsDetected.length, 0);
    assert.equal(
      CALIBRATED_AUDIT_CLIP_B.markers.every((m) => m.timestampSec < 10),
      true,
    );
    assert.equal(getFallbackAudit("/demo-samples/voltz-fail.mp4").overallStatus, "fail");
    assert.equal(getFallbackAudit("/demo-samples/voltz-pass.mp4").overallStatus, "pass");
    assert.equal(getFallbackAudit("/demo-samples/clip_b_pass_test.mp4").overallStatus, "pass");

    const luminaAudit = getFallbackAudit("/demo-samples/lumina-pass-eliza.mp4");
    VideoAuditReportSchema.parse(luminaAudit);
    assert.deepEqual(luminaAudit, MOCK_AUDIT_LUMINA_PASS);
    assert.equal(luminaAudit.overallStatus, "pass");
    assert.equal(luminaAudit.briefScore, 90);
    assert.ok(luminaAudit.markers.some((m) => m.label.includes("Lumina")));

    const validatedLuminaDemo = validateAllowedVideoUrl("/demo-samples/lumina-pass-eliza.mp4");
    assert.ok(validatedLuminaDemo && validatedLuminaDemo.kind === "demo");

    const supaBase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
    assert.ok(supaBase.startsWith("https://"), "Expected NEXT_PUBLIC_SUPABASE_URL for SSRF tests");

    const attackVectors = [
      "http://169.254.169.254/latest/meta-data/",
      "http://127.0.0.1:3000/api/demo/reset",
      "http://localhost:8080/video.mp4",
      "http://[::1]/video.mp4",
      "http://10.0.0.1/internal.mp4",
      "http://192.168.1.1/cam.mp4",
      "https://evil.com/clip.mp4",
      `${supaBase}.evil.com/storage/v1/object/public/${BUCKETS.deliverables}/clip.mp4`,
      `https://gugadbmwqxuiwumbzrxu.supabase.co@evil.com/storage/v1/object/public/${BUCKETS.deliverables}/clip.mp4`,
      `${supaBase}/storage/v1/object/public/${BUCKETS.voiceovers}/concept-1/a.mp3`,
      `${supaBase}/storage/v1/object/public/${BUCKETS.deliverables}/../voiceovers/a.mp4`,
      `${supaBase}/storage/v1/object/public/${BUCKETS.deliverables}/%2e%2e/voiceovers/a.mp4`,
      `${supaBase}/storage/v1/object/public/${BUCKETS.deliverables}/`,
      "//evil.com/demo-samples/voltz-fail.mp4",
      "/demo-samples/../../.env.local",
      "/demo-samples/..%2f..%2f.env.local",
      "/assets/voltz-hero.jpg",
      "/demo-samples/VOLTZ_Energy_Brief.pdf",
      "file:///etc/passwd",
      `${supaBase}/storage/v1/object/public/${BUCKETS.deliverables}/d0000000-0000-4000-8000-000000000001/clip.mp4?x=1`,
      `${supaBase}/storage/v1/object/public/${BUCKETS.deliverables}/d0000000-0000-4000-8000-000000000001/clip.mp4#frag`,
    ];

    const strippedSchema = toGeminiJsonSchema(MatchRouteInputSchema);
    assert.equal("$schema" in strippedSchema, false);

    for (const badUrl of attackVectors) {
      assert.equal(
        validateAllowedVideoUrl(badUrl),
        null,
        `validateAllowedVideoUrl should reject ${badUrl}`,
      );
    }

    const validStorageUrl = `${supaBase}/storage/v1/object/public/${BUCKETS.deliverables}/d0000000-0000-4000-8000-000000000001/c0000000-0000-4000-8000-000000000005/clip.mp4`;
    const validatedStorage = validateAllowedVideoUrl(validStorageUrl);
    assert.ok(validatedStorage && validatedStorage.kind === "storage");

    const validatedDemo = validateAllowedVideoUrl("/demo-samples/voltz-fail.mp4");
    assert.ok(validatedDemo && validatedDemo.kind === "demo");

    assert.equal(isAllowedVideoFile("text/html", "evil.html"), false);
    assert.equal(isAllowedVideoFile("application/pdf", "brief.pdf"), false);
    assert.equal(isAllowedVideoFile("video/mp4", "clip.mp4"), true);
    assert.equal(isAllowedVideoFile("video/quicktime", "iphone.mov"), true);
    assert.equal(isAllowedVideoFile("", "iphone.mov"), true);

    const rlReq = new Request("http://localhost:3000/api/audit-video", {
      headers: { "x-forwarded-for": "203.0.113.42" },
    });
    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000), true);
    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000), true);
    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000), false);

    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000, "user-alpha"), true);
    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000, "user-alpha"), true);
    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000, "user-alpha"), false);
    assert.equal(allowLiveAiCall(rlReq, "audit-video", 2, 60_000, "user-beta"), true);

    const spoofReq1 = new Request("http://localhost:3000/api/voiceover", {
      headers: {
        "x-real-ip": "198.51.100.10",
        "x-forwarded-for": "10.0.0.1",
      },
    });
    const spoofReq2 = new Request("http://localhost:3000/api/voiceover", {
      headers: {
        "x-real-ip": "198.51.100.10",
        "x-forwarded-for": "10.0.0.99",
      },
    });
    assert.equal(allowLiveAiCall(spoofReq1, "voiceover", 1, 60_000), true);
    assert.equal(allowLiveAiCall(spoofReq2, "voiceover", 1, 60_000), false);

    assert.equal(
      allowLiveAiCall(rlReq, "concept-image", 10, 60_000, "user-cooldown-1", {
        cooldownMs: 5_000,
      }),
      true,
    );
    assert.equal(
      allowLiveAiCall(rlReq, "concept-image", 10, 60_000, "user-cooldown-1", {
        cooldownMs: 5_000,
      }),
      false,
    );

    assert.equal(
      allowLiveAiCall(rlReq, "match", 10, 60_000, "user-g1", { globalMax: 2 }),
      true,
    );
    assert.equal(
      allowLiveAiCall(rlReq, "match", 10, 60_000, "user-g2", { globalMax: 2 }),
      true,
    );
    assert.equal(
      allowLiveAiCall(rlReq, "match", 10, 60_000, "user-g3", { globalMax: 2 }),
      false,
    );

    const slot1 = acquireLiveAiSlot("match", 1);
    assert.ok(slot1 !== null);
    const slot2 = acquireLiveAiSlot("match", 1);
    assert.equal(slot2, null);
    slot1();
    const slot3 = acquireLiveAiSlot("match", 1);
    assert.ok(slot3 !== null);
    slot3();

    console.log("[PASS] Audit fallback, SSRF/LFI allowlist, file MIME, cooldown/global/slot & userId/IP rate-limit security tests");
  }

  {
    const p1 = buildVoiceoverStoragePath("concept-1", PRESET_VOICES.energetic, "Salut   lume!");
    const p2 = buildVoiceoverStoragePath("concept-1", PRESET_VOICES.energetic, "Salut lume!");
    assert.equal(p1, p2);
    assert.ok(p1.startsWith("concept-1/") && p1.endsWith(".mp3"));

    const longText = "Prima propoziție clară. ".repeat(30);
    const truncated = truncateVoiceoverText(longText, 450);
    assert.ok(truncated.length <= 450);
    assert.ok(truncated.endsWith("."));

    const deduped = cleanSpokenRomanian(
      "Pot face un beat doar din sunetul unei doze? Pot face un beat doar din sunetul ăsta? Hai să auzim VOLTZ Zero — 1v4.",
    );
    assert.equal(deduped.startsWith("Pot face un beat doar din sunetul unei doze? Hai să auzim Volț Zero, unu contra patru."), true);

    for (let i = 1; i <= 19; i++) {
      const key = `concept-${i}`;
      const script = HUMANIZED_CONCEPT_SCRIPTS[key];
      assert.ok(script && script.length >= 120, `Missing humanized script for ${key}`);
      assert.equal(/[—–#]/.test(script), false, `Disallowed symbol in ${key}`);
      assert.equal(/\b(POV:|Watch this|Gg)\b/i.test(script), false, `Disallowed TTS token in ${key}`);
    }
    assert.equal(
      prepareTextForSpeech(
        `${MOCK_CONCEPTS_VOLTZ[0].hook0to3s} ${MOCK_CONCEPTS_VOLTZ[0].scriptBeats.map((b) => b.voiceover).join(" ")}`,
        "concept-1",
      ),
      HUMANIZED_CONCEPT_SCRIPTS["concept-1"],
    );

    assert.equal(VOICEOVER_MODEL_ID, "eleven_v3");
    assert.equal(VOICEOVER_LANGUAGE_CODE, "ro");
    assert.equal(VOICEOVER_OUTPUT_FORMAT, "mp3_44100_192");
    assert.equal(resolvePresetVoiceId("custom-non-preset", "calm"), PRESET_VOICES.calm);
    assert.equal(resolvePresetVoiceId(PRESET_VOICES.hype), PRESET_VOICES.hype);

    const creatorVoices = new Set([
      resolveVoiceForCreator({ creatorId: MOCK_CREATOR_IDS.maraBeats }),
      resolveVoiceForCreator({ creatorId: MOCK_CREATOR_IDS.raduRespawn }),
      resolveVoiceForCreator({ creatorId: MOCK_CREATOR_IDS.elizaGlowup }),
      resolveVoiceForCreator({ creatorId: MOCK_CREATOR_IDS.miciCovrigi }),
    ]);
    assert.equal(creatorVoices.size, 4);

    const presetSet = new Set<string>(Object.values(PRESET_VOICES));
    const femalePresetSet = new Set<string>(
      Object.entries(VOICE_GENDER_BY_KEY)
        .filter(([, g]) => g === "female")
        .map(([k]) => PRESET_VOICES[k as keyof typeof PRESET_VOICES]),
    );
    const malePresetSet = new Set<string>(
      Object.entries(VOICE_GENDER_BY_KEY)
        .filter(([, g]) => g === "male")
        .map(([k]) => PRESET_VOICES[k as keyof typeof PRESET_VOICES]),
    );
    const expectedFemaleIds = new Set([
      1, 3, 6, 7, 9, 10, 14, 15, 19, 21, 24, 27, 28, 30, 32, 33, 34, 35, 38, 40,
    ]);
    for (let i = 1; i <= 40; i++) {
      const id = `c0000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
      const voice = resolveVoiceForCreator({ creatorId: id });
      assert.ok(presetSet.has(voice));
      assert.equal(voice, resolveVoiceForCreator({ creatorId: id }));
      const isFemale = expectedFemaleIds.has(i);
      const allowedSet = isFemale ? femalePresetSet : malePresetSet;
      assert.ok(
        allowedSet.has(voice),
        `Creator #${i} (${isFemale ? "female" : "male"}) received wrong gender voice ${voice}`,
      );
      const chain = getVoiceFallbackChain(voice, isFemale ? "female" : "male");
      for (const fallbackId of chain) {
        assert.ok(allowedSet.has(fallbackId));
      }
    }

    assert.equal(inferRomanianGender("Mara Constantinescu"), "female");
    assert.equal(inferRomanianGender("Luca Pavel"), "male");
    assert.equal(inferRomanianGender("Mihnea Oprea"), "male");
    assert.equal(inferRomanianGender("Toma Gheorghiu"), "male");
    assert.equal(inferRomanianGender("Horia Stanciu"), "male");
    assert.equal(inferRomanianGender("Iris Bejan"), "female");

    assert.equal(
      MatchRouteInputSchema.safeParse({
        agencyId: "wave-talent-lab",
        brief: MOCK_BRIEF_VOLTZ,
        budgetEur: 0,
      }).success,
      true,
    );

    const badVoiceRes = await voiceoverPost(
      new Request("http://localhost:3000/api/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conceptId: "", text: "" }),
      }),
    );
    assert.equal(badVoiceRes.status, 400);

    const okVoiceRes = await voiceoverPost(
      new Request("http://localhost:3000/api/voiceover", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-safe": "1",
        },
        body: JSON.stringify({
          conceptId: "concept-1",
          text: "VOLTZ Zero — zero zahăr, energie full!",
          voiceStyle: "energetic",
        }),
      }),
    );
    assert.equal(okVoiceRes.status, 200);
    const voiceJson = (await okVoiceRes.json()) as {
      audioUrl: string;
      cached: boolean;
      aiLabel: string;
      meta: { source: string };
    };
    assert.equal(voiceJson.aiLabel, AI_LABEL);
    assert.equal(voiceJson.meta.source, "cache");
    assert.equal(voiceJson.cached, true);
    assert.ok(voiceJson.audioUrl.startsWith("https://"));

    const seededConcept = MOCK_CONCEPTS_VOLTZ[0];
    const seededText = `${seededConcept.hook0to3s} ${seededConcept.scriptBeats.map((b) => b.voiceover).join(" ")}`;
    const cacheHitRes = await voiceoverPost(
      new Request("http://localhost:3000/api/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conceptId: seededConcept.id,
          creatorId: seededConcept.creatorId,
          text: seededText,
        }),
      }),
    );
    assert.equal(cacheHitRes.status, 200);
    const cacheHitJson = (await cacheHitRes.json()) as {
      audioUrl: string;
      cached: boolean;
      aiLabel: string;
      meta: { source: string };
    };
    assert.equal(cacheHitJson.cached, true);
    assert.ok(cacheHitJson.audioUrl.startsWith("https://"));
    assert.equal(cacheHitJson.aiLabel, AI_LABEL);

    const headRes = await fetch(cacheHitJson.audioUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(5_000),
    });
    assert.equal(headRes.ok, true);
    assert.ok((headRes.headers.get("content-type") ?? "").toLowerCase().includes("audio/mpeg"));
    assert.ok((headRes.headers.get("accept-ranges") ?? "").toLowerCase().includes("bytes"));

    const nonSeedVoiceRes = await voiceoverPost(
      new Request("http://localhost:3000/api/voiceover", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-safe": "1",
        },
        body: JSON.stringify({
          conceptId: "ai-fresh-brand-1",
          creatorId: MOCK_CREATOR_IDS.maraBeats,
          text: "Text nou de campanie care nu trebuie sa foloseasca audio de la alt brand.",
        }),
      }),
    );
    assert.equal(nonSeedVoiceRes.status, 200);
    const nonSeedVoiceJson = (await nonSeedVoiceRes.json()) as {
      audioUrl: string;
      cached: boolean;
      meta: { source: string };
    };
    assert.equal(nonSeedVoiceJson.audioUrl, "");
    assert.equal(nonSeedVoiceJson.cached, false);
    assert.equal(nonSeedVoiceJson.meta.source, "cache");

    const imgPrompt = buildConceptImagePrompt({
      brief: MOCK_BRIEF_VOLTZ,
      conceptId: MOCK_CONCEPTS_VOLTZ[0].id,
      concept: MOCK_CONCEPTS_VOLTZ[0],
      creator: {
        id: MOCK_CREATOR_IDS.maraBeats,
        fullName: "Mara Constantinescu",
        niche: "music",
      },
    });
    assert.ok(imgPrompt.includes("VOLTZ Zero"));
    assert.ok(imgPrompt.includes("Spoken voiceover script to visualize:"));
    assert.ok(imgPrompt.includes("studio"));
    assert.ok(imgPrompt.includes("ZERO text anywhere"));
    assert.ok(imgPrompt.includes("FICTIONAL"));
    assert.ok(imgPrompt.includes("RedPeak"));

    const customSpeechPrompt = buildConceptImagePrompt({
      brandName: "BrandNou",
      speechText: "Alergăm pe pistă la apus cu trotineta electrică.",
      concept: { title: "Apus pe pistă" },
    });
    assert.ok(customSpeechPrompt.includes("BrandNou"));
    assert.ok(customSpeechPrompt.includes("Alergăm pe pistă la apus"));

    const badImgRes = await conceptImagePost(
      new Request("http://localhost:3000/api/concept-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conceptId: "" }),
      }),
    );
    assert.equal(badImgRes.status, 400);

    const nonSeedImgRes = await conceptImagePost(
      new Request("http://localhost:3000/api/concept-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-safe": "1",
        },
        body: JSON.stringify({
          campaignId: "00000000-0000-4000-8000-000000000099",
          creatorId: MOCK_CREATOR_IDS.maraBeats,
          conceptId: "ai-fresh-brand-1",
          brandName: "BrandNou",
          title: "Concept nou",
          hook: "Hook nou",
          action: "Actiune noua",
          niche: "music",
        }),
      }),
    );
    assert.equal(nonSeedImgRes.status, 200);
    const nonSeedImgJson = (await nonSeedImgRes.json()) as {
      imageUrl: string;
      cached: boolean;
      meta: { source: string };
    };
    assert.equal(nonSeedImgJson.imageUrl, "");
    assert.equal(nonSeedImgJson.cached, false);
    assert.equal(nonSeedImgJson.meta.source, "cache");

    const p5FlatVoltzRes = await conceptImagePost(
      new Request("http://localhost:3000/api/concept-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-safe": "1",
        },
        body: JSON.stringify({
          conceptId: "concept-1",
          campaignId: MOCK_CAMPAIGN_IDS.voltz,
          creatorId: MOCK_CREATOR_IDS.maraBeats,
          brandName: "VOLTZ Zero",
          title: MOCK_CONCEPTS_VOLTZ[0].title,
          hook: MOCK_CONCEPTS_VOLTZ[0].hook0to3s,
          action: MOCK_CONCEPTS_VOLTZ[0].scriptBeats[0].action,
          niche: "music",
        }),
      }),
    );
    assert.equal(p5FlatVoltzRes.status, 200);
    const p5FlatVoltzJson = (await p5FlatVoltzRes.json()) as {
      imageUrl: string;
      cached: boolean;
      meta: { source: string };
    };
    assert.equal(p5FlatVoltzJson.cached, true);
    assert.ok(p5FlatVoltzJson.imageUrl.includes(`/concept-images/${MOCK_CAMPAIGN_IDS.voltz}/concept-1-`));

    const anonVoiceDrainRes = await voiceoverPost(
      new Request("http://localhost:3000/api/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conceptId: "attacker-concept-drain",
          text: "Text arbitrar care nu are voie sa consume credite ElevenLabs.",
        }),
      }),
    );
    assert.equal(anonVoiceDrainRes.status, 200);
    const anonVoiceDrainJson = (await anonVoiceDrainRes.json()) as {
      audioUrl: string;
      cached: boolean;
      meta: { source: string };
    };
    assert.equal(anonVoiceDrainJson.audioUrl, "");
    assert.equal(anonVoiceDrainJson.cached, false);
    assert.equal(anonVoiceDrainJson.meta.source, "cache");

    const anonVoicePoisonRes = await voiceoverPost(
      new Request("http://localhost:3000/api/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: MOCK_CAMPAIGN_IDS.voltz,
          conceptId: "concept-1",
          text: "HACKED POISON TEXT SHOULD BE IGNORED",
        }),
      }),
    );
    assert.equal(anonVoicePoisonRes.status, 200);
    const anonVoicePoisonJson = (await anonVoicePoisonRes.json()) as {
      audioUrl: string;
      cached: boolean;
      meta: { source: string };
    };
    assert.equal(anonVoicePoisonJson.cached, true);
    assert.equal(anonVoicePoisonJson.meta.source, "cache");
    assert.ok(anonVoicePoisonJson.audioUrl.includes("/voiceovers/concept-1/"));

    const anonImgDrainRes = await conceptImagePost(
      new Request("http://localhost:3000/api/concept-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: "00000000-0000-4000-8000-000000000099",
          conceptId: "attacker-concept-img",
          prompt: "Malicious prompt injection attempt",
        }),
      }),
    );
    assert.equal(anonImgDrainRes.status, 200);
    const anonImgDrainJson = (await anonImgDrainRes.json()) as {
      imageUrl: string;
      cached: boolean;
      meta: { source: string };
    };
    assert.equal(anonImgDrainJson.imageUrl, "");
    assert.equal(anonImgDrainJson.cached, false);
    assert.equal(anonImgDrainJson.meta.source, "cache");

    const crossBrandSeedImgRes = await conceptImagePost(
      new Request("http://localhost:3000/api/concept-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-safe": "1",
        },
        body: JSON.stringify({
          campaignId: MOCK_CAMPAIGN_IDS.lumina,
          conceptId: "concept-1",
        }),
      }),
    );
    assert.equal(crossBrandSeedImgRes.status, 200);
    const crossBrandSeedImgJson = (await crossBrandSeedImgRes.json()) as {
      imageUrl: string;
    };
    assert.equal(crossBrandSeedImgJson.imageUrl, "");

    const seedImgRes = await conceptImagePost(
      new Request("http://localhost:3000/api/concept-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-safe": "1",
        },
        body: JSON.stringify({
          campaignId: MOCK_CAMPAIGN_IDS.voltz,
          creatorId: MOCK_CREATOR_IDS.maraBeats,
          conceptId: "concept-1",
        }),
      }),
    );
    assert.equal(seedImgRes.status, 200);
    const seedImgJson = (await seedImgRes.json()) as {
      imageUrl: string;
      cached: boolean;
      aiLabel: string;
      meta: { source: string };
    };
    assert.equal(seedImgJson.aiLabel, AI_LABEL);
    assert.equal(seedImgJson.cached, true);
    assert.equal(seedImgJson.meta.source, "cache");
    assert.ok(seedImgJson.imageUrl.includes(`/concept-images/${MOCK_CAMPAIGN_IDS.voltz}/concept-1-`));

    const headImgRes = await fetch(seedImgJson.imageUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(5_000),
    });
    assert.equal(headImgRes.ok, true);
    assert.ok((headImgRes.headers.get("content-type") ?? "").toLowerCase().startsWith("image/"));

    for (let i = 0; i < 25; i++) {
      const hitVo = await voiceoverPost(
        new Request("http://localhost:3000/api/voiceover", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-real-ip": "198.51.100.77",
          },
          body: JSON.stringify({
            conceptId: seededConcept.id,
            creatorId: seededConcept.creatorId,
            text: seededText,
          }),
        }),
      );
      assert.equal(hitVo.status, 200);
      const hitImg = await conceptImagePost(
        new Request("http://localhost:3000/api/concept-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-real-ip": "198.51.100.77",
          },
          body: JSON.stringify({
            campaignId: MOCK_CAMPAIGN_IDS.voltz,
            conceptId: "concept-1",
          }),
        }),
      );
      assert.equal(hitImg.status, 200);
    }
    assert.equal(
      allowLiveAiCall(
        new Request("http://localhost:3000/api/voiceover", {
          headers: { "x-real-ip": "198.51.100.77" },
        }),
        "voiceover",
        1,
        60_000,
      ),
      true,
    );

    console.log("[PASS] cache.ts, voiceover & concept-image tests (gender accuracy + anti-cross-brand + cache-before-limit + live Storage cache hits)");
  }

  {
    const root = process.cwd();
    const targets = [
      ...(await collectTsFiles(path.join(root, "src", "lib", "ai"))),
      path.join(root, "src", "app", "api", "match", "route.ts"),
      path.join(root, "src", "app", "api", "audit-video", "route.ts"),
      path.join(root, "src", "app", "api", "voiceover", "route.ts"),
      path.join(root, "src", "app", "api", "concept-image", "route.ts"),
    ];
    for (const filePath of targets) {
      const content = await readFile(filePath, "utf8");
      const commentLines = findCommentLines(content);
      assert.deepEqual(
        commentLines,
        [],
        `Found comments in ${path.relative(root, filePath)} at lines: ${commentLines.join(", ")}`,
      );
    }
    console.log(`[PASS] Zero-comment check across all ${targets.length} P3 TypeScript files`);
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
