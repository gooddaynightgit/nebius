import { afterEach, describe, expect, it, vi } from "vitest";
import { hasBedrock, toConverse } from "./bedrock";

describe("bedrock", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off until the role is set", () => {
    vi.stubEnv("BEDROCK_ROLE_ARN", "");
    expect(hasBedrock()).toBe(false);
    vi.stubEnv("BEDROCK_ROLE_ARN", "arn:aws:iam::1:role/x");
    expect(hasBedrock()).toBe(true);
  });

  it("moves the system text apart, sends the picture as bytes, and joins neighbours", () => {
    const out = toConverse([
      { role: "system", content: "Be warm" },
      { role: "user", content: [{ type: "text", text: "Look" }, { type: "image_url", image_url: { url: "data:image/jpeg;base64,aGk=" } }] },
      { role: "user", content: "Again" },
    ]);
    expect(out.system).toEqual([{ text: "Be warm" }]);
    expect(out.messages).toHaveLength(1);
    const blocks = out.messages[0].content ?? [];
    expect(blocks[0]).toEqual({ text: "Look" });
    expect(blocks[1].image?.format).toBe("jpeg");
    expect(Buffer.from(blocks[1].image?.source?.bytes ?? []).toString()).toBe("hi");
    expect(blocks[2]).toEqual({ text: "Again" });
  });
});
