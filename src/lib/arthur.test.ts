import { describe, expect, it } from "vitest";
import { isWelcomeLine, speechSsml } from "./arthur";

describe("the Something Good voice", () => {
  it("slows each line a little and keeps their words safe inside the markup", () => {
    expect(speechSsml("I have love & <joy>", "slow")).toBe(
      '<speak><prosody rate="88%">I have love &amp; &lt;joy&gt;</prosody></speak>',
    );
    expect(speechSsml("Let it go.", "x-slow")).toContain('rate="75%"');
  });

  it("speaks only the welcome before sign-in", () => {
    expect(isWelcomeLine("Then flip it.")).toBe(true);
    expect(isWelcomeLine("Read my essay aloud")).toBe(false);
  });
});
