import { NextResponse } from "next/server";
import { synthesizeAndCacheVoiceover } from "@/lib/ai/cache";
import {
  VoiceoverRouteInputSchema,
  allowLiveAiCall,
  isP3DemoSafe,
  logP3,
} from "@/lib/ai/schemas";
import { AI_LABEL, type VoiceoverResponse } from "@/types/schema";

export const maxDuration = 60;

type VoiceoverRouteResult = VoiceoverResponse & { aiLabel: typeof AI_LABEL };

export async function POST(req: Request) {
  const startedAt = Date.now();
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = VoiceoverRouteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid voiceover payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const demoSafe = isP3DemoSafe(req);
  const allowLive = !demoSafe && allowLiveAiCall(req, "voiceover", 40);

  const result = await synthesizeAndCacheVoiceover({
    conceptId: input.conceptId,
    text: input.text,
    campaignId: input.campaignId,
    creatorId: input.creatorId,
    voiceId: input.voiceId,
    voiceStyle: input.voiceStyle,
    allowLive,
  });

  const ms = Date.now() - startedAt;
  logP3("voiceover", {
    conceptId: input.conceptId,
    voiceId: result.voiceId,
    cached: result.cached,
    durationMs: ms,
    mode: result.source,
    status: 200,
  });

  const payload: VoiceoverRouteResult = {
    audioUrl: result.audioUrl,
    cached: result.cached,
    aiLabel: AI_LABEL,
    meta: { source: result.source, ms },
  };
  return NextResponse.json(payload, { status: 200 });
}
