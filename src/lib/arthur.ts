import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";
import { bedrockRoleArn } from "./bedrock";
import type { SgRate } from "./something-good-mcp";

/** The Something Good voice: Arthur, British English, Amazon Polly's generative engine. */
export const SG_VOICE_ID = "Arthur";
export const SG_SPEAK_MAX = 900;
/** Slightly slower than his natural pace; the breath lines slower still. */
export const SG_SPEAK_RATE: Record<SgRate, string> = { medium: "92%", slow: "88%", "x-slow": "75%" };

/** The welcome is heard before sign-in, so these are the only lines spoken without one. */
const WELCOME = new Set([
  "Welcome to Something Good.",
  "This is the place to name what you're not feeling good about.",
  "Then flip it.",
]);

export const isWelcomeLine = (text: string): boolean => WELCOME.has(text.trim());

export function speechSsml(text: string, rate: SgRate): string {
  const safe = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<speak><prosody rate="${SG_SPEAK_RATE[rate]}">${safe}</prosody></speak>`;
}

let client: PollyClient | null = null;

export async function speakAsArthur(text: string, rate: SgRate): Promise<Uint8Array> {
  client ??= new PollyClient({
    region: "us-east-1",
    credentials: awsCredentialsProvider({ roleArn: bedrockRoleArn(), clientConfig: { region: "us-east-1" } }),
  });
  const out = await client.send(
    new SynthesizeSpeechCommand({
      Engine: "generative",
      LanguageCode: "en-GB",
      VoiceId: SG_VOICE_ID,
      OutputFormat: "mp3",
      SampleRate: "24000",
      TextType: "ssml",
      Text: speechSsml(text, rate),
    }),
  );
  if (!out.AudioStream) throw new Error("Polly returned no audio");
  return out.AudioStream.transformToByteArray();
}
