import { describe, expect, it } from "vitest";
import { FLIP_ID, GUIDE, GUIDE_CHOICES, heardCaption, heardChoice, heardFlip, heardJoyId, heardYesNo, isGuideLine } from "./guide-lines";
import { accordionJoys } from "./landing";

describe("the voice guide", () => {
  it("knows each good feeling when its name is said", () => {
    for (const joy of accordionJoys()) expect(heardJoyId(joy.title)).toBe(joy.id);
    expect(heardJoyId("um the sunlight please")).toBe("morning-sunlight");
    expect(heardFlip("flip it")).toBe(true);
    for (const joy of accordionJoys()) expect(heardFlip(joy.title)).toBe(false);
    expect(heardJoyId("bananas")).toBeNull();
    expect(heardJoyId("")).toBeNull();
  });

  it("offers every choice with a question, Flip it last, and takes a yes for the one on offer", () => {
    expect(GUIDE_CHOICES.map((choice) => choice.id)).toEqual([...accordionJoys().map((joy) => joy.id), FLIP_ID]);
    for (const choice of GUIDE_CHOICES) {
      expect(choice.ask.endsWith("?")).toBe(true);
      expect(isGuideLine(choice.say) && isGuideLine(choice.ask)).toBe(true);
      expect(heardChoice("yes", choice.id)).toBe(choice.id);
    }
    expect(heardChoice("no", "just-this")).toBeNull();
    expect(heardChoice("", "just-this")).toBeNull();
    expect(heardChoice("flip it", "just-this")).toBe(FLIP_ID);
    expect(heardChoice("the sunlight", "just-this")).toBe("morning-sunlight");
  });

  it("hears yes and no, and leaves anything else to a tap", () => {
    expect(heardYesNo("Yes you did")).toBe("yes");
    expect(heardYesNo("it does")).toBe("yes");
    expect(heardYesNo("no not really")).toBe("no");
    expect(heardYesNo("not right")).toBe("no");
    expect(heardYesNo("maybe grapes")).toBeNull();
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
