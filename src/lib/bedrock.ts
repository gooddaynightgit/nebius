import { BedrockRuntimeClient, ConverseCommand, type ContentBlock, type ImageFormat, type Message } from "@aws-sdk/client-bedrock-runtime";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";
import type { ChatMessage } from "./nebius";

/** Amazon Nova on Bedrock. The main writer first, then a second model if it is unavailable. */
export const BEDROCK_MODELS = ["us.amazon.nova-2-lite-v1:0", "us.amazon.nova-pro-v1:0"];
const BEDROCK_REGION = "us-east-1";

/** Set in Vercel. Remove it to go back to Token Factory. */
export function bedrockRoleArn(): string {
  return process.env.BEDROCK_ROLE_ARN?.trim() ?? "";
}

export function hasBedrock(): boolean {
  return Boolean(bedrockRoleArn());
}

let client: BedrockRuntimeClient | null = null;

/** Vercel proves who it is with a short-lived token, so no AWS key is stored for this. */
function bedrock(): BedrockRuntimeClient {
  client ??= new BedrockRuntimeClient({
    region: BEDROCK_REGION,
    credentials: awsCredentialsProvider({
      roleArn: bedrockRoleArn(),
      clientConfig: { region: BEDROCK_REGION },
    }),
  });
  return client;
}

const IMAGE_FORMATS: Record<string, ImageFormat> = {
  "image/jpeg": "jpeg",
  "image/jpg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function toBlocks(content: ChatMessage["content"]): ContentBlock[] {
  if (typeof content === "string") return [{ text: content }];
  const blocks: ContentBlock[] = [];
  for (const part of content) {
    if (part.type === "text" && typeof part.text === "string") {
      if (part.text.trim()) blocks.push({ text: part.text });
      continue;
    }
    const url = (part.image_url as { url?: string } | undefined)?.url ?? "";
    const match = /^data:([^;,]+);base64,([\s\S]+)$/i.exec(url);
    const format = match ? IMAGE_FORMATS[match[1].toLowerCase()] : undefined;
    if (!match || !format) throw new Error("Bedrock needs a jpeg, png, webp or gif picture");
    blocks.push({ image: { format, source: { bytes: Buffer.from(match[2], "base64") } } });
  }
  return blocks;
}

/** OpenAI-style messages to Converse: system apart, neighbours with the same role joined. */
export function toConverse(messages: ChatMessage[]): { system: { text: string }[]; messages: Message[] } {
  const system: { text: string }[] = [];
  const turns: Message[] = [];
  for (const message of messages) {
    const blocks = toBlocks(message.content);
    if (message.role === "system") {
      for (const block of blocks) if (block.text) system.push({ text: block.text });
      continue;
    }
    const last = turns[turns.length - 1];
    if (last?.role === message.role) last.content = [...(last.content ?? []), ...blocks];
    else turns.push({ role: message.role, content: blocks });
  }
  return { system, messages: turns };
}

export async function bedrockComplete(options: {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const { system, messages } = toConverse(options.messages);
  const out = await bedrock().send(
    new ConverseCommand({
      modelId: options.model,
      ...(system.length ? { system } : {}),
      messages,
      inferenceConfig: {
        temperature: options.temperature ?? 0.6,
        maxTokens: options.maxTokens ?? 900,
      },
    }),
  );
  return (out.output?.message?.content ?? []).map((block) => block.text ?? "").join("").trim();
}
