import { describe, expect, it } from "vitest";
import { FLIP_ID, GUIDE, GUIDE_CHOICES, heardCaption, isGuideLine } from "./guide-lines";
import { accordionJoys } from "./landing";

describe("the voice guide", () => {
  it("offers every choice with a question, Flip it last", () => {
    expect(GUIDE_CHOICES.map((choice) => choice.id)).toEqual([...accordionJoys().map((joy) => joy.id), FLIP_ID]);
    for (const choice of GUIDE_CHOICES) {
      expect(choice.ask.endsWith("?")).toBe(true);
      expect(isGuideLine(choice.say) && isGuideLine(choice.ask)).toBe(true);
    }
  });

  it("asks for a tap, never a spoken yes, on the good-feelings page", () => {
    expect(GUIDE.joyAsk).toContain("tap it");
    expect(Object.values(GUIDE).join(" ")).not.toMatch(/say yes|say its name/i);
  });

  it("fits spoken words into the box at a whole word", () => {
    expect(heardCaption("cotton candy  grapes", 80)).toBe("Cotton candy grapes");
    const long = heardCaption("the light through my window made the whole kitchen feel like a warm golden summer afternoon", 80);
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long.endsWith("golden") || long.endsWith("warm") || long.endsWith("summer")).toBe(true);
  });

  it("speaks only its own fixed lines before sign-in", () => {
    expect(isGuideLine(GUIDE_CHOICES[0].say)).toBe(true);
    expect(isGuideLine("Read this for me")).toBe(false);
  });
});
