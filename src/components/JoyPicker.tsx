"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import StoryPlayback from "@/components/StoryPlayback";
import { accordionJoys, LANDING, type JoyType } from "@/lib/landing";

const EMPHASIS = /(\*[^*]+\*)/g;

function Emphasized({ text }: { text: string }) {
  const parts = text.split(EMPHASIS);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith("*") && part.endsWith("*") && part.length > 1 ? (
          <em key={`${part}-${index}`}>{part.slice(1, -1)}</em>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  );
}

export type JoyTrailingChoice = {
  id: string;
  title: string;
  tagline?: string;
  onChoose: () => void;
};

type JoyPickerProps = {
  name?: string;
  idPrefix?: string;
  selectedId?: string | null;
  onSelect?: (joy: JoyType) => void;
  joys?: readonly JoyType[];
  /** Visible question. Null hides it and keeps a screen-reader name. */
  legend?: ReactNode | null;
  /** Extra radios after the catalog joys. Choosing one does not call onSelect. */
  trailingChoices?: readonly JoyTrailingChoice[];
  /** The choice the voice is on now, and the cue shown while it waits for an answer. */
  spotlight?: { id: string; cue: string | null } | null;
  /** Bump this when the page is shown again so a cached trailing radio closes. */
  resetSignal?: number;
  /** Example-box heading. Defaults to the shared landing title. */
  playbackTitle?: string;
  /** Intro above the example heading. Null removes it. */
  playbackEyebrow?: string | null;
  /** Line under the heading on the joy-page example card. */
  playbackLead?: string;
  /** Joy page uses the dark Nebius-style card. Landing stays plain. */
  playbackVariant?: "plain" | "weaved";
  /** Joy page only: mark every radio while nothing in this group is chosen. */
  promptWhenEmpty?: boolean;
  /** After Unlock/Capture with nothing chosen, the empty rings turn red. */
  emptyAlert?: boolean;
  /** Fires when the empty-prompt state changes. Joy page colours its helper from this. */
  onEmptyChange?: (empty: boolean) => void;
};

export default function JoyPicker({
  name = "quiet-joy",
  idPrefix = "joy",
  selectedId,
  onSelect,
  joys = accordionJoys(),
  legend = LANDING.moment.joyLegend,
  trailingChoices = [],
  spotlight = null,
  resetSignal = 0,
  playbackTitle = LANDING.moment.playbackTitle,
  playbackEyebrow = LANDING.moment.playbackExample,
  playbackLead,
  playbackVariant = "plain",
  promptWhenEmpty = false,
  emptyAlert = false,
  onEmptyChange,
}: JoyPickerProps) {
  const [internalId, setInternalId] = useState<string | null>(null);
  const [trailingId, setTrailingId] = useState<string | null>(null);
  const trailingOpen = trailingId !== null;
  const selected = selectedId === undefined ? internalId : selectedId;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const unset = promptWhenEmpty && !selected && !trailingOpen;

  useEffect(() => {
    setTrailingId(null);
  }, [resetSignal]);

  useEffect(() => {
    if (!promptWhenEmpty) return;
    onEmptyChange?.(unset);
  }, [promptWhenEmpty, unset, onEmptyChange]);

  useEffect(() => {
    if (!selected || !panelRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panelRef.current.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "nearest",
    });
  }, [selected]);

  function pick(joy: JoyType) {
    setTrailingId(null);
    if (selectedId === undefined) setInternalId(joy.id);
    onSelect?.(joy);
  }

  function chooseTrailing(choice: JoyTrailingChoice) {
    setTrailingId(choice.id);
    choice.onChoose();
  }

  const lit = (id: string) => (spotlight?.id === id ? " joy--lit" : "");
  const cue = (id: string) =>
    spotlight?.id === id && spotlight.cue ? <span className="joy__cue">{spotlight.cue}</span> : null;

  return (
    <fieldset
      className={
        promptWhenEmpty && !(unset && emptyAlert)
          ? "joy-fieldset joy-fieldset--lime"
          : unset && emptyAlert
            ? "joy-fieldset joy-fieldset--unset"
            : "joy-fieldset"
      }
    >
      <legend className={legend ? "joy-legend" : "visually-hidden"}>{legend || "Pick your joy"}</legend>
      <div className="joy-list">
        {joys.map((joy) => {
          const open = !trailingOpen && selected === joy.id;
          const panelId = `${idPrefix}-panel-${joy.id}`;
          return (
            <div key={joy.id} id={`${idPrefix}-choice-${joy.id}`} className={(open ? "joy is-open" : "joy") + lit(joy.id)}>
              <label className="joy__pick">
                <input
                  type="radio"
                  name={name}
                  value={joy.id}
                  checked={open}
                  aria-controls={panelId}
                  aria-expanded={open}
                  onClick={() => {
                    if (open) pick(joy);
                  }}
                  onChange={() => pick(joy)}
                />
                <span className="joy__copy">
                  <span className="joy__title">{joy.title}</span>
                  <span className="joy__tagline">{joy.tagline}</span>
                  {cue(joy.id)}
                </span>
              </label>
              {open ? (
                <div
                  id={panelId}
                  ref={panelRef}
                  className="joy__detail"
                  role="region"
                  aria-label={`${joy.title} detail`}
                >
                  <p className="joy__body">
                    <Emphasized text={joy.body} />
                  </p>
                  <p className="joy__capture">
                    <span>Capture it</span> {joy.capture}
                  </p>
                  <StoryPlayback
                    id={`${idPrefix}-playback-${joy.id}`}
                    title={playbackTitle}
                    eyebrow={playbackEyebrow ?? undefined}
                    lead={playbackLead}
                    variant={playbackVariant}
                  >
                    {joy.playbackTemplate}
                  </StoryPlayback>
                </div>
              ) : null}
            </div>
          );
        })}
        {trailingChoices.map((choice) => (
          <div
            key={choice.id}
            id={`${idPrefix}-choice-${choice.id}`}
            className={(trailingId === choice.id ? "joy is-open" : "joy") + lit(choice.id)}
          >
            <label className="joy__pick">
              <input
                type="radio"
                name={name}
                value={choice.id}
                checked={trailingId === choice.id}
                onChange={() => chooseTrailing(choice)}
              />
              <span className="joy__copy">
                <span className="joy__title">{choice.title}</span>
                {choice.tagline ? <span className="joy__tagline">{choice.tagline}</span> : null}
                {cue(choice.id)}
              </span>
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
