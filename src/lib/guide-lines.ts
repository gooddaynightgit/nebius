import { accordionJoys } from "./landing";

export const FLIP_ID = "flip-it";
export const FLIP_TITLE = "Not feeling it? Flip it";
export const FLIP_TAGLINE = "A gentle voice guides you to something good.";

/** One warm question after each choice, easy to answer with a yes. */
const ASK: Record<string, string> = {
  "morning-sunlight": "Did the light find you today?",
  "a-small-hello": "Did someone make you smile today?",
  "one-thing-done-slowly": "Did you savour something today?",
  "a-little-movement": "Did your body enjoy a move today?",
  "one-corner-clear": "Did you make a little space today?",
  "just-this": "Is there a moment you simply loved?",
};

export type GuideChoice = { id: string; say: string; ask: string };

/** The good feelings one at a time, Flip it last: what it is, then a question and a pause. */
export const GUIDE_CHOICES: readonly GuideChoice[] = [
  ...accordionJoys().map((joy) => ({
    id: joy.id,
    say: `${joy.title.replace(/,/g, "")}. ${joy.tagline}`,
    ask: ASK[joy.id] ?? "Is this one yours today?",
  })),
  { id: FLIP_ID, say: `Flip it. ${FLIP_TAGLINE}`, ask: "Would you love a lift today?" },
];

/** What Arthur says on the way from the first page to the finished moment. */
export const GUIDE = {
  welcome: "Welcome to GoodDayNight. Let's find one good moment from today.",
  joyAsk: "Let's find your good feeling. When you hear yours, say yes, or tap it.",
  joyAskTap: "Let's find your good feeling. When you hear yours, tap it.",
  joyAgain: "Which one is yours today? Say its name, or tap it.",
  joyTap: "Take your time. Tap the one that feels like yours.",
  photo: "Show me your good moment. Take a photo, or choose one.",
  good: "What is the good in this moment?",
  glow: "Wonderful. Let's make it glow.",
  ready: "Here is your feel good moment.",
  signIn: "Pop in your email, and your code is on its way.",
  pack: "Your pack of good moments is waiting for you here.",
} as const;

const FIXED = new Set<string>([
  ...Object.values(GUIDE),
  ...GUIDE_CHOICES.flatMap((choice) => [choice.say, choice.ask]),
]);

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

/** Their answer after one choice: the id they want, or null to carry on to the next. */
export function heardChoice(said: string, offered: string | null): string | null {
  if (heardFlip(said)) return FLIP_ID;
  const answer = heardYesNo(said);
  if (answer === "no") return null;
  if (answer === "yes" && offered) return offered;
  return heardJoyId(said);
}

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
