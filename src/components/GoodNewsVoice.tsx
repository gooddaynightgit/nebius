"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { GuideButton } from "@/components/VoiceGuide";
import { GOOD_NEWS_CLOSE, GOOD_NEWS_READING, GOOD_NEWS_TAP, heardNextStep } from "@/lib/good-news-voice";
import { WEAVE_HREF } from "@/lib/guide-pages";
import { canHear, listen, myTurn, prepare, say, takeTurn, useVoiceGuide } from "@/lib/voice-guide";

/** Arthur reads the page card by card, brings each one into view, then asks where to go next. */
export default function GoodNewsVoice() {
  const router = useRouter();
  const { on, round } = useVoiceGuide();
  useEffect(() => {
    if (!on) return;
    const mine = takeTurn();
    // Once they scroll for themselves, the page stays where they put it.
    let following = true;
    const letGo = () => {
      following = false;
    };
    window.addEventListener("touchmove", letGo, { passive: true });
    window.addEventListener("wheel", letGo, { passive: true });
    const show = (id: string) => {
      if (!following) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    };
    void (async () => {
      for (const [index, part] of GOOD_NEWS_READING.entries()) {
        prepare([...part.lines, ...(GOOD_NEWS_READING[index + 1]?.lines ?? [GOOD_NEWS_CLOSE])]);
        if (index > 0) show(part.at);
        for (const line of part.lines) if (!(await say(line, mine))) return;
      }
      show("closing-heading");
      if (!canHear()) {
        await say(GOOD_NEWS_TAP, mine);
        return;
      }
      if (!(await say(GOOD_NEWS_CLOSE, mine))) return;
      const next = heardNextStep((await listen(mine)) ?? "");
      if (!myTurn(mine)) return;
      if (next) router.push(next === "flip" ? "/something-good" : WEAVE_HREF);
      else await say(GOOD_NEWS_TAP, mine);
    })();
    return () => {
      window.removeEventListener("touchmove", letGo);
      window.removeEventListener("wheel", letGo);
      takeTurn();
    };
  }, [on, round, router]);
  return (
    <div className="guide-float">
      <GuideButton idle="Listen" />
    </div>
  );
}
