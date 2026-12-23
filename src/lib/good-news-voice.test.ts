import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SG_SPEAK_MAX } from "./arthur";
import { GOOD_NEWS_CLOSE, GOOD_NEWS_READING, heardNextStep, isGoodNewsLine } from "./good-news-voice";

describe("the Good news page read aloud", () => {
  it("speaks only the words on the page, each short enough for one breath of audio", () => {
    for (const part of GOOD_NEWS_READING) {
      for (const line of part.lines) {
        expect(isGoodNewsLine(line)).toBe(true);
        expect(line.length).toBeLessThanOrEqual(SG_SPEAK_MAX);
      }
    }
    expect(isGoodNewsLine("Say anything I like")).toBe(false);
    expect(readFileSync("src/app/good-news/page.tsx", "utf8")).toContain("id={`question-${index}`}");
  });

  it("knows where they want to go next", () => {
    expect(GOOD_NEWS_CLOSE).toContain("Say start");
    expect(heardNextStep("start please")).toBe("start");
    expect(heardNextStep("flip it")).toBe("flip");
    expect(heardNextStep("hmm")).toBeNull();
  });
});
