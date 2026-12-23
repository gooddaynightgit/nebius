import { SG_SPEAK_MAX, SG_SPEAK_RATE, isWelcomeLine, speakAsArthur } from "@/lib/arthur";
import { isGuideLine } from "@/lib/guide-lines";
import { isGoodNewsLine } from "@/lib/good-news-voice";
import { hasBedrock } from "@/lib/bedrock";
import { badRequest, json } from "@/lib/http";
import { readOtpSession } from "@/lib/session";
import type { SgRate } from "@/lib/something-good-mcp";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 20;

/** One spoken line as mp3. Signed-in people only, except the fixed welcome and guide lines. Nothing is stored. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: unknown; rate?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const rate: SgRate = typeof body?.rate === "string" && Object.hasOwn(SG_SPEAK_RATE, body.rate) ? (body.rate as SgRate) : "slow";
  if (!text || text.length > SG_SPEAK_MAX) return badRequest("Nothing to say.");
  if (!isWelcomeLine(text) && !isGuideLine(text) && !isGoodNewsLine(text) && !(await readOtpSession())?.email) return json({ ok: false }, 401);
  if (!hasBedrock()) return json({ ok: false }, 503);
  try {
    const audio = await speakAsArthur(text, rate);
    return new Response(Buffer.from(audio), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.warn(`[voice] ${error instanceof Error ? error.message.slice(0, 200) : "failed"}`);
    return json({ ok: false }, 503);
  }
}
