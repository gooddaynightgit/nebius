import { accordionJoys } from "./landing";

/** What Arthur says on the way from the first page to the finished moment. */
export const GUIDE = {
  welcome: "Welcome to GoodDayNight. Let's find one good moment from today.",
  joyAsk: "Which good feeling is yours today?",
  joyList: `${accordionJoys().map((joy) => joy.title.replace(/,/g, "")).join(". ")}.`,
  joyFlip: "Or, for a day that needs a lift, there is, flip it. I'll guide you to something good.",
  joyHow: "Say the one you'd love, or tap it.",
  joyTap: "Take your time. Tap the good feeling that's yours, or tap, flip it.",
  photo: "Show me your good moment. Take a photo, or choose one.",
  good: "What is the good in this moment?",
  glow: "Wonderful. Let's make it glow.",
  ready: "Here is your feel good moment.",
  signIn: "Pop in your email, and your code is on its way.",
  pack: "Your pack of good moments is waiting for you here.",
} as const;

const FIXED = new Set<string>(Object.values(GUIDE));

/** The guide's own lines may be spoken before sign-in. Anything personal needs a signed-in person. */
export const isGuideLine = (text: string): boolean => FIXED.has(text.trim());

const words = (value: string) =>
  value
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

const JOY_HINTS: Record<string, string[]> = {
  "morning-sunlight": ["morning", "sunlight", "sun", "sunshine", "light"],
  "a-small-hello": ["hello", "hallo", "hi", "greeting"],
  "one-thing-done-slowly": ["slowly", "slow", "thing"],
  "a-little-movement": ["movement", "move", "moving", "walk", "little"],
  "one-corner-clear": ["corner", "clear", "tidy"],
  "just-this": ["just", "this"],
};

/** Which good feeling they said. Null when it is unclear, so the page never guesses for them. */
export function heardJoyId(said: string): string | null {
  const heard = new Set(words(said));
  if (!heard.size) return null;
  let best: string | null = null;
  let top = 0;
  let tie = false;
  for (const joy of accordionJoys()) {
    const hits = (JOY_HINTS[joy.id] ?? words(joy.title)).filter((word) => heard.has(word)).length;
    if (hits > top) {
      top = hits;
      best = joy.id;
      tie = false;
    } else if (hits === top && hits > 0) tie = true;
  }
  return tie ? null : best;
}

/** They chose the voice option at the bottom of the page. */
export const heardFlip = (said: string): boolean => /\b(flip|lift|not feeling)/i.test(said);

/** Yes, no, or null when it is neither. */
export function heardYesNo(said: string): "yes" | "no" | null {
  const text = ` ${words(said).join(" ")} `;
  if (/ (no|nope|nah|not|didn't|isn't|doesn't) /.test(text)) return "no";
  if (/ (yes|yeah|yep|yup|ja|sure|absolutely|exactly|perfect|perfectly|beautiful|lovely|correct|right|it is|it does|you did) /.test(text)) {
    return "yes";
  }
  return null;
}

/** Their spoken words for the box: tidy, and cut at a whole word when long. */
export function heardCaption(said: string, max: number): string {
  const text = said.replace(/\s+/g, " ").trim();
  const cut = text.length <= max ? text : text.slice(0, max + 1).replace(/\s+\S*$/, "").slice(0, max);
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}
