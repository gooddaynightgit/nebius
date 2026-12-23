import { FEEL_GOOD_HEADLINE, FEEL_GOOD_LEAD, GOOD_NEWS_FAQ } from "./home-doors";

export const STUDY_HEADING = "Letting the habit of looking rewire how I feel";
export const STUDY_TEXT =
  "In a well-known study, people who wrote down three good things each night for one week felt happier, and the effect lasted up to six months. GoodDayNight builds on that same simple habit: notice what went well today, save it, and get it reflected back to you in a few warm words.";

export const GOOD_NEWS_CLOSE = "Ready for your feel good moment? Say start. Or say, flip it.";
export const GOOD_NEWS_TAP = "Tap the one that feels right for you.";

/** The Good news page as Arthur reads it. `at` is the id of the words on screen. */
export const GOOD_NEWS_READING: readonly { at: string; lines: readonly string[] }[] = [
  { at: "good-news-heading", lines: [FEEL_GOOD_HEADLINE] },
  { at: "good-news-lead", lines: [FEEL_GOOD_LEAD] },
  { at: "study-heading", lines: [STUDY_HEADING, STUDY_TEXT] },
  ...GOOD_NEWS_FAQ.map((item, index) => ({ at: `question-${index}`, lines: [item.q, item.a] })),
];

const FIXED = new Set<string>([...GOOD_NEWS_READING.flatMap((part) => part.lines), GOOD_NEWS_CLOSE, GOOD_NEWS_TAP]);
export const isGoodNewsLine = (text: string): boolean => FIXED.has(text.trim());

/** Which way they want to go from the last card. Null leaves it to a tap. */
export function heardNextStep(said: string): "start" | "flip" | null {
  if (/\bflip/i.test(said)) return "flip";
  if (/\b(start|yes|yeah|ready|begin)\b/i.test(said)) return "start";
  return null;
}
