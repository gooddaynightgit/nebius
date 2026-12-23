"use client";

import { useSyncExternalStore } from "react";
import type { SgRate } from "./something-good-mcp";

/**
 * Arthur's guide through the photo journey: one voice, one player, one microphone.
 * Each page takes a turn; taking a new one silences whatever came before it.
 */

const STORAGE_KEY = "gooddaynight.voiceGuide";
const SILENCE_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const VOICE_WAIT_MS = 7000;
const LISTEN_MS = 12000;

export type GuideStatus = "quiet" | "speaking" | "listening" | "blocked";
export type GuideState = { on: boolean; status: GuideStatus; round: number };

const OFF: GuideState = { on: false, status: "quiet", round: 0 };
let state: GuideState = OFF;
let loaded = false;
let turn = 0;
let welcome = false;
let player: HTMLAudioElement | null = null;
let recognizer: { abort: () => void } | null = null;
const spoken = new Map<string, Promise<string | null>>();
const listeners = new Set<() => void>();

function update(next: Partial<GuideState>) {
  state = { ...state, ...next };
  listeners.forEach((notify) => notify());
}

function remember(on: boolean) {
  try {
    if (on) window.sessionStorage.setItem(STORAGE_KEY, "on");
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode: the guide still works on this page */
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (!loaded) {
    loaded = true;
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "on") update({ on: true });
    } catch {
      /* stays off */
    }
  }
  return () => {
    listeners.delete(notify);
  };
}

export function useVoiceGuide(): GuideState {
  return useSyncExternalStore(subscribe, () => state, () => OFF);
}

function hush() {
  player?.pause();
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  recognizer?.abort();
  recognizer = null;
}

/** Phones only allow sound that follows a tap, so this runs inside one. */
function unlock() {
  loaded = true;
  player ??= new Audio();
  player.src = SILENCE_WAV;
  void player.play().catch(() => {});
}

/** The first tap. Arthur greets them on the page it opens. */
export function startGuide(withWelcome = false) {
  unlock();
  welcome = withWelcome;
  turn += 1;
  remember(true);
  update({ on: true, status: "quiet", round: state.round + 1 });
}

export function stopGuide() {
  turn += 1;
  hush();
  welcome = false;
  remember(false);
  if (state.on || state.status !== "quiet") update({ on: false, status: "quiet" });
}

/** Due once, right after the first tap. */
export const welcomeDue = (): boolean => welcome;
export function welcomeSaid() {
  welcome = false;
}

/** A page's turn to speak. The number stays good until another turn starts. */
export function takeTurn(): number {
  turn += 1;
  hush();
  if (state.status === "speaking" || state.status === "listening") update({ status: "quiet" });
  return turn;
}

export const myTurn = (mine: number): boolean => mine === turn;

function voiceUrl(text: string, rate: SgRate): Promise<string | null> {
  const key = `${rate}|${text}`;
  const kept = spoken.get(key);
  if (kept) return kept;
  const made = fetch("/api/something-good/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ text, rate }),
  })
    .then(async (res) => (res.ok ? URL.createObjectURL(await res.blob()) : null))
    .catch(() => null);
  spoken.set(key, made);
  void made.then((url) => {
    if (!url) spoken.delete(key);
  });
  return made;
}

/** Fetch lines ahead of time so there is no gap between them. */
export function prepare(lines: readonly string[], rate: SgRate = "slow") {
  for (const line of lines) void voiceUrl(line, rate);
}

function playUrl(url: string, limitMs: number): Promise<"done" | "failed" | "blocked"> {
  const audio = (player ??= new Audio());
  return new Promise((resolve) => {
    let limit = 0;
    const finish = (result: "done" | "failed" | "blocked") => {
      window.clearTimeout(limit);
      audio.onended = audio.onpause = audio.onerror = null;
      resolve(result);
    };
    audio.onended = () => finish("done");
    audio.onpause = () => finish("done");
    audio.onerror = () => finish("failed");
    limit = window.setTimeout(() => finish("done"), limitMs);
    audio.src = url;
    audio.play().catch((error: unknown) => {
      finish(error instanceof DOMException && error.name === "NotAllowedError" ? "blocked" : "failed");
    });
  });
}

/** Backup when Arthur cannot load: the phone's own voice, British when it has one. */
function phoneSays(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = "en-GB";
    line.rate = 0.85;
    const limit = window.setTimeout(resolve, Math.max(4000, text.length * 130));
    line.onend = line.onerror = () => {
      window.clearTimeout(limit);
      resolve();
    };
    window.speechSynthesis.speak(line);
  });
}

/** Say one line. True while it is still this page's turn, so the caller knows to carry on. */
export async function say(text: string, mine: number, rate: SgRate = "slow"): Promise<boolean> {
  if (!myTurn(mine) || !text.trim()) return myTurn(mine);
  update({ status: "speaking" });
  const url = await Promise.race([
    voiceUrl(text, rate),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), VOICE_WAIT_MS)),
  ]);
  if (!myTurn(mine)) return false;
  const result = url ? await playUrl(url, Math.max(9000, text.length * 200)) : "failed";
  if (!myTurn(mine)) return false;
  if (result === "blocked") {
    update({ status: "blocked" });
    return false;
  }
  if (result === "failed") await phoneSays(text);
  if (!myTurn(mine)) return false;
  update({ status: "quiet" });
  return true;
}

/** A quiet moment to choose in. True while it is still this page's turn. */
export function pause(mine: number, ms: number): Promise<boolean> {
  return new Promise((resolve) => window.setTimeout(() => resolve(myTurn(mine)), ms));
}

type SpeechResult = { 0: { transcript: string }; isFinal: boolean };
type Recognizer = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function canHear(): boolean {
  if (typeof window === "undefined") return false;
  return "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
}

/** Listen for one answer. Null when nothing was heard, listening is unavailable, or the turn has passed. */
export function listen(mine: number, onWords?: (text: string) => void, waitMs = LISTEN_MS): Promise<string | null> {
  if (!myTurn(mine) || !canHear()) return Promise.resolve(null);
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return Promise.resolve(null);
  return new Promise((resolve) => {
    const ear = new Ctor();
    let heard = "";
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      window.clearTimeout(limit);
      if (recognizer === ear) recognizer = null;
      if (!myTurn(mine)) return resolve(null);
      update({ status: "quiet" });
      resolve(heard.trim() || null);
    };
    let limit = window.setTimeout(() => ear.stop(), waitMs);
    ear.lang = navigator.language || "en-GB";
    ear.interimResults = true;
    ear.continuous = false;
    ear.onresult = (event) => {
      if (!myTurn(mine)) return;
      // Android repeats the whole sentence in each result, so the last one is the full answer.
      heard = event.results[event.results.length - 1]?.[0]?.transcript ?? heard;
      // They have started, so give them room to finish.
      window.clearTimeout(limit);
      limit = window.setTimeout(() => ear.stop(), LISTEN_MS);
      onWords?.(heard);
    };
    ear.onend = finish;
    ear.onerror = finish;
    recognizer = ear;
    update({ status: "listening" });
    try {
      ear.start();
    } catch {
      finish();
    }
  });
}
