"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { GUIDE } from "@/lib/guide-lines";
import { say, startGuide, stopGuide, takeTurn, useVoiceGuide } from "@/lib/voice-guide";

/** The first tap on the home page: it opens the next page and starts Arthur. */
export function GuideStart({ children, welcome = true }: { children: ReactNode; welcome?: boolean }) {
  return (
    <span style={{ display: "contents" }} onClickCapture={() => startGuide(welcome)}>
      {children}
    </span>
  );
}

const JOURNEY = ["/app/joy", "/app", "/app/yours", "/signin", "/moments", "/paid", "/good-news"];

/** Speaks on the pages that only need one line, and goes quiet away from the journey. */
export function GuideOnPages() {
  const pathname = usePathname() ?? "/";
  const { on, round } = useVoiceGuide();
  useEffect(() => {
    if (!on) return;
    if (!JOURNEY.includes(pathname)) {
      if (pathname !== "/") stopGuide();
      return;
    }
    const line = pathname === "/signin" ? GUIDE.signIn : pathname === "/moments" ? GUIDE.pack : null;
    if (!line) return;
    const mine = takeTurn();
    void say(line, mine);
    return () => {
      takeTurn();
    };
  }, [on, pathname, round]);
  return null;
}

/** Always in the bar at the top of the journey: start the voice, or stop it. */
export function GuideButton({ idle = "Guide me by voice" }: { idle?: string }) {
  const { on, status } = useVoiceGuide();
  const blocked = on && status === "blocked";
  const label = !on ? idle : blocked ? "Tap for voice" : status === "listening" ? "Listening… tap to stop" : "Stop voice";
  return (
    <button
      type="button"
      className={`guide-button${on && !blocked ? " guide-button--on" : ""}${status === "listening" ? " guide-button--listening" : ""}`}
      onClick={() => (on && !blocked ? stopGuide() : startGuide())}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {on && !blocked ? (
          <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
        ) : (
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Zm11.5-1a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
      {label}
    </button>
  );
}
