import { accordionJoys } from "./landing";

export const FLIP_ID = "flip-it";
export const FLIP_TITLE = "Not feeling it? Flip it";
export const FLIP_TAGLINE = "A gentle voice guides you to something good.";

/** One warm question after each choice. */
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
  joyAsk: "Let's find your good feeling. When you hear yours, tap it.",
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

/** Their spoken words for the box: tidy, and cut at a whole word when long. */
export function heardCaption(said: string, max: number): string {
  const text = said.replace(/\s+/g, " ").trim();
  const cut = text.length <= max ? text : text.slice(0, max + 1).replace(/\s+\S*$/, "").slice(0, max);
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}
