"use client";

import Link from "next/link";
import HappyBubble from "@/components/HappyBubble";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import JoyPicker from "@/components/JoyPicker";
import SiteFooter from "@/components/SiteFooter";
import { readCaptureStash } from "@/lib/capture-stash";
import { withClientClock, useLocalDay } from "@/lib/client-day";
import { readJson } from "@/lib/client-fetch";
import { readChosenJoy, writeChosenJoy } from "@/lib/chosen-joy";
import { localDay } from "@/lib/day";
import { FLIP_ID, FLIP_TAGLINE, FLIP_TITLE, GUIDE, GUIDE_CHOICES, heardChoice } from "@/lib/guide-lines";
import { canHear, listen, myTurn, pause, prepare, say, takeTurn, useVoiceGuide, welcomeDue, welcomeSaid } from "@/lib/voice-guide";
import { restoredJoyId } from "@/lib/journey";
import { useRegisterStepForward } from "@/components/step-forward";
import { LANDING, accordionJoys, getJoyById, type JoyType } from "@/lib/landing";
import { latestMoments, momentListLabel } from "@/lib/latest-moments";
import { keptSavedMoments } from "@/lib/moment-expiry";
import { uploadPhotoDestination } from "@/lib/photo-entry";
import {
  SAVED_JOY_MOMENTS_ID,
  SAVED_JOY_MOMENTS_LABEL,
  chooseStoryJoy,
  openSavedJoyMoments,
} from "@/lib/saved-joy-moments";

export const FEEL_GOOD_VISUAL = "Feel good visual";

/** How long each choice waits for a yes or a tap. */
const CHOICE_WAIT_MS = 4000;

type SavedMoment = { id: string; day: string; createdAt: string };

function savedDay(story: { day?: string; createdAt: string }): string {
  if (story.day) return story.day;
  const ms = Date.parse(story.createdAt);
  if (Number.isNaN(ms)) return "";
  return localDay(new Date(ms));
}

export default function JoyStudio() {
  const day = useLocalDay();
  const pathname = usePathname();
  const router = useRouter();
  const guide = useVoiceGuide();
  const [selectedJoyId, setSelectedJoyId] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [savedMoments, setSavedMoments] = useState<SavedMoment[]>([]);
  const [needsJoyPick, setNeedsJoyPick] = useState(true);
  const [joyMissed, setJoyMissed] = useState(false);
  // Every choice lives in this one list now, so it is open from the start.
  const [visualOpen, setVisualOpen] = useState(true);
  const [spotlight, setSpotlight] = useState<{ id: string; cue: string | null } | null>(null);
  useEffect(() => {
    if (joyMissed) setVisualOpen(true);
  }, [joyMissed]);
  const reportJoyEmpty = useCallback((empty: boolean) => {
    setNeedsJoyPick(empty);
    if (!empty) setJoyMissed(false);
  }, []);
  const selectedJoy = getJoyById(selectedJoyId) ?? getJoyById(readChosenJoy(day));
  const joys = useMemo(() => {
    const base = accordionJoys();
    if (selectedJoy && !base.some((joy) => joy.id === selectedJoy.id)) {
      return [...base, selectedJoy];
    }
    return base;
  }, [selectedJoy]);

  useLayoutEffect(() => {
    if (pathname && pathname !== "/app/joy") return;
    const stored = restoredJoyId(readChosenJoy(day), null, null);
    if (stored) setSelectedJoyId(stored);
  }, [day, pathname]);

  useEffect(() => {
    if (pathname && pathname !== "/app/joy") return;
    let cancel = false;
    function restoreCatalogJoy() {
      const stored = restoredJoyId(readChosenJoy(day), null, null);
      if (stored) setSelectedJoyId(stored);
      setResetSignal((current) => current + 1);
    }
    restoreCatalogJoy();
    (async () => {
      let stashJoy: string | null = null;
      let photoJoy: string | null = null;
      try {
        stashJoy = (await readCaptureStash(day))?.joyType ?? null;
      } catch {
        stashJoy = null;
      }
      try {
        const res = await fetch(withClientClock(`/api/session?day=${encodeURIComponent(day)}`), {
          credentials: "same-origin",
          cache: "no-store",
        });
        const session = await readJson<{ todayPhoto?: { joyType?: string } | null }>(res);
        photoJoy = session.todayPhoto?.joyType ?? null;
      } catch {
        photoJoy = null;
      }
      if (cancel) return;
      const id = restoredJoyId(readChosenJoy(day), stashJoy, photoJoy);
      if (!id) return;
      setSelectedJoyId(id);
      if (!readChosenJoy(day)) writeChosenJoy(day, id);
    })();
    const onPageShow = () => restoreCatalogJoy();
    window.addEventListener("pageshow", onPageShow);
    return () => {
      cancel = true;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [day, pathname]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(withClientClock(`/api/yours?day=${encodeURIComponent(day)}`), {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = await readJson<{
          story?: { id?: string; day?: string; createdAt?: string } | null;
          earlier?: SavedMoment[];
        }>(res);
        if (cancelled) return;
        const current = data.story?.id && data.story.createdAt
          ? [{ id: data.story.id, day: savedDay({ day: data.story.day, createdAt: data.story.createdAt }), createdAt: data.story.createdAt }]
          : [];
        setSavedMoments(latestMoments(keptSavedMoments([...current, ...(data.earlier ?? [])], day)));
      } catch {
        if (!cancelled) setSavedMoments([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day]);

  useEffect(() => {
    if (!joyMissed || !needsJoyPick || selectedJoy) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("joy-need")?.scrollIntoView?.({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
  }, [joyMissed, needsJoyPick, selectedJoy]);

  function pickJoy(joy: JoyType) {
    setJoyMissed(false);
    chooseStoryJoy(joy.id, (joyId) => {
      writeChosenJoy(day, joyId);
      setSelectedJoyId(joyId);
      // With the voice on, choosing is the whole step: the photo page opens by itself.
      if (guide.on) {
        takeTurn();
        void uploadPhoto(joy);
      }
    });
  }
  const pickJoyRef = useRef(pickJoy);
  pickJoyRef.current = pickJoy;

  useEffect(() => {
    if (!guide.on || (pathname && pathname !== "/app/joy")) return;
    const mine = takeTurn();
    setVisualOpen(true);
    const hearing = canHear();
    const opening = hearing ? GUIDE.joyAsk : GUIDE.joyAskTap;
    prepare([opening, GUIDE_CHOICES[0].say, GUIDE_CHOICES[0].ask]);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (id: string) =>
      document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    const go = (id: string) => {
      setSpotlight(null);
      const joy = getJoyById(id);
      if (joy) pickJoyRef.current(joy);
      else router.push("/something-good");
    };
    void (async () => {
      if (welcomeDue()) {
        if (!(await say(GUIDE.welcome, mine))) return;
        welcomeSaid();
      }
      if (!(await say(opening, mine))) return;
      for (const [index, choice] of GUIDE_CHOICES.entries()) {
        const next = GUIDE_CHOICES[index + 1];
        prepare(next ? [choice.ask, next.say, next.ask] : [choice.ask, GUIDE.joyAgain]);
        setSpotlight({ id: choice.id, cue: null });
        show(`app-joy-choice-${choice.id}`);
        if (!(await say(choice.say, mine)) || !(await say(choice.ask, mine))) return;
        // The pause is theirs: the card glows and says what to do.
        setSpotlight({ id: choice.id, cue: hearing ? "Yours? Say yes, or tap" : "Yours? Tap here" });
        const since = Date.now();
        const wanted = hearing ? heardChoice((await listen(mine, undefined, CHOICE_WAIT_MS)) ?? "", choice.id) : null;
        if (!myTurn(mine)) return;
        if (wanted) {
          go(wanted);
          return;
        }
        // If the microphone closes early, the time to tap stays the same.
        if (!(await pause(mine, Math.max(400, CHOICE_WAIT_MS - (Date.now() - since))))) return;
      }
      setSpotlight(null);
      show("joy-heading");
      if (hearing) {
        if (!(await say(GUIDE.joyAgain, mine))) return;
        const wanted = heardChoice((await listen(mine)) ?? "", null);
        if (!myTurn(mine)) return;
        if (wanted) {
          go(wanted);
          return;
        }
      }
      await say(GUIDE.joyTap, mine);
    })();
    return () => {
      setSpotlight(null);
      takeTurn();
    };
  }, [guide.on, guide.round, pathname, router]);

  async function uploadPhoto(chosen?: JoyType) {
    const selectedJoy = chosen ?? getJoyById(selectedJoyId) ?? getJoyById(readChosenJoy(day));
    if (!selectedJoy) {
      setJoyMissed(true);
      return;
    }
    setSelectedJoyId(selectedJoy.id);
    setResetSignal((current) => current + 1);
    let signedIn = false;
    let game: number | null = null;
    try {
      const sessionRes = await fetch(withClientClock(`/api/session?day=${encodeURIComponent(day)}`), {
        credentials: "same-origin",
        cache: "no-store",
      });
      const session = await readJson<{ otpVerified?: boolean; email?: string | null }>(sessionRes);
      if (session.otpVerified && session.email) {
        signedIn = true;
        const balanceRes = await fetch("/api/payfast/entitlement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ email: session.email }),
        });
        const balance = await readJson<{ remaining?: number }>(balanceRes);
        game = balanceRes.ok ? (balance.remaining ?? 0) : null;
      }
    } catch {
      signedIn = false;
    }
    const next = uploadPhotoDestination(signedIn, game);
    // Staying in the same page load keeps the sound allowed on phones.
    if (guide.on) router.push(next);
    else window.location.assign(next);
  }

  useRegisterStepForward(null);

  return (
    <div className="page">
      <header className="site-header">
        <Link className="badge" href="/">
          {LANDING.app.brand}
        </Link>
      </header>

      <main id="main">
        <section id="joy-pick" className="card card--cream card--moment" aria-labelledby="joy-heading">
          <h2 id="joy-heading" className="step-heading step-heading--navy feel-good-toggle__heading">
            <button
              type="button"
              className="feel-good-toggle"
              aria-expanded={visualOpen}
              aria-controls="feel-good-visual"
              onClick={() => setVisualOpen((open) => !open)}
            >
              <span>{FEEL_GOOD_VISUAL}</span>
            </button>
          </h2>
          <div id="feel-good-visual" hidden={!visualOpen}>
          {joyMissed && needsJoyPick && !selectedJoy ? (
            <p className="step-nudge step-nudge--block step-nudge--alert" id="joy-need" role="status">
              {LANDING.app.joyNudge}
            </p>
          ) : null}
          <JoyPicker
            name="quiet-joy-app"
            idPrefix="app-joy"
            selectedId={selectedJoyId}
            onSelect={pickJoy}
            joys={joys}
            legend={null}
            resetSignal={resetSignal}
            playbackTitle="Example: My feel good moment"
            playbackLead={LANDING.app.playbackLead}
            playbackVariant="weaved"
            promptWhenEmpty
            emptyAlert={joyMissed}
            onEmptyChange={reportJoyEmpty}
            spotlight={spotlight}
            trailingChoices={[
              {
                id: FLIP_ID,
                title: FLIP_TITLE,
                tagline: FLIP_TAGLINE,
                onChoose: () => router.push("/something-good"),
              },
              {
                id: SAVED_JOY_MOMENTS_ID,
                title: SAVED_JOY_MOMENTS_LABEL,
                onChoose: () => openSavedJoyMoments((href) => window.location.assign(href)),
              },
            ]}
          />
          {savedMoments.length ? (
            <nav
              id="saved-joy-moments-list"
              className="earlier-stories saved-joy-moments"
              aria-label={SAVED_JOY_MOMENTS_LABEL}
            >
              <h3>{SAVED_JOY_MOMENTS_LABEL}</h3>
              <ul>
                {savedMoments.map((item) => (
                  <li key={item.id}>
                    <Link href={`/app/yours?story=${item.id}`}>{momentListLabel(item)}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
            {selectedJoy ? (
              <div className="feel-good-capture">
                <button type="button" className="step-next" onClick={() => void uploadPhoto()}>
                  <span>Capture it</span>
                  <svg className="step-next__arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M5 12h13M13 6l6 6-6 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            ) : null}
          </div>
          <span className="card__wash card__wash--note" aria-hidden="true"></span>
        </section>

        <HappyBubble text={LANDING.footer.somethingGood} />
      </main>

      <SiteFooter />
    </div>
  );
}
