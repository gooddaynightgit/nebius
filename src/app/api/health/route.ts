import { BEDROCK_MODELS, hasBedrock } from "@/lib/bedrock";
import { MODELS, blobAccess, hasNebiusObjectStorage, hasTokenFactoryKey, hasVercelBlob } from "@/lib/config";
import { json } from "@/lib/http";
import { appStoryModels, chatComplete } from "@/lib/nebius";
import { probeVercelBlob, storageBackend } from "@/lib/storage";

export const dynamic = "force-dynamic";

let aiProbe: { at: number; ok: boolean } | null = null;

/** One tiny model call, reused for five minutes, so a broken writer is easy to see. */
async function probeAi(): Promise<boolean> {
  if (aiProbe && Date.now() - aiProbe.at < 300_000) return aiProbe.ok;
  let ok = false;
  try {
    const model = hasBedrock() ? BEDROCK_MODELS[0] : MODELS.super;
    const result = await chatComplete({ model, messages: [{ role: "user", content: "Reply with: ok" }], maxTokens: 20 });
    ok = Boolean(result.text);
  } catch (error) {
    console.warn(`[health] model probe failed: ${error instanceof Error ? error.message.slice(0, 240) : "unknown"}`);
  }
  aiProbe = { at: Date.now(), ok };
  return ok;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const probeStorage = url.searchParams.get("probe") === "storage";
  const wantsAi = url.searchParams.get("probe") === "ai";
  return json({
    ok: true,
    writer: hasBedrock() ? "bedrock" : "token-factory",
    ...(wantsAi ? { aiProbe: await probeAi() } : {}),
    tokenFactory: hasTokenFactoryKey(),
    storage: storageBackend(),
    vercelBlob: hasVercelBlob(),
    blobAccess: hasVercelBlob() ? blobAccess() : null,
    objectStorage: hasNebiusObjectStorage(),
    ...(probeStorage ? { blobProbe: await probeVercelBlob() } : {}),
    models: {
      nano: MODELS.nano,
      nanoOmni: MODELS.nanoOmni,
      vision: MODELS.vision,
      story: MODELS.story,
      storyText: MODELS.storyText,
      excavateText: MODELS.excavateText,
      super: MODELS.super,
      ultra: MODELS.ultra,
      sonic: MODELS.sonic || null,
    },
    closerChain: appStoryModels(),
    sonicListable: Boolean(MODELS.sonic),
    funnel: {
      landingEmail: false,
      emailAfterFirstCapture: true,
    },
  });
}
