import { useEffect, useRef, useState } from "react";
import { listenToVoice } from "../audio/microphone";
import { logSound } from "../audio/soundLog";
import type { VoiceReading } from "../core/practice/PracticeSession";

/** Readings the shown pitch is the median of: a steady hand on a voice that wavers and cracks. */
const SMOOTHING = 5;
/** Readings without a pitch in a row (at 20 a second) before the voice counts as stopped. */
const QUIET_READINGS = 4;

/** No voice for this long, from the start or since the last note, and Voice Check says it hears nothing. */
const SILENT_AFTER_MS = 6000;
/** How often the silence is checked. */
const SILENCE_CHECK_MS = 500;

export type VoiceCheckProblem = "refused" | "unavailable";

/** An iPhone or iPad, where the microphone is allowed in the phone's own Settings, not in a browser's site settings. */
export function onAppleTouchDevice(nav: Pick<Navigator, "userAgent" | "maxTouchPoints"> = navigator): boolean {
  // iPadOS calls itself a Mac; only its touch screen gives it away.
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

/**
 * Where Voice Check stands while it is on, so the student always sees that it works: waiting for the microphone,
 * listening for a first note, hearing the voice, or hearing nothing for a while.
 */
export type VoiceCheckState = "starting" | "listening" | "hearing" | "silent";

/** The state once the microphone is open, from the time since it opened and since the last note (null: none yet). */
export function listeningState(sinceOpenMs: number, sinceNoteMs: number | null): VoiceCheckState {
  if ((sinceNoteMs ?? sinceOpenMs) >= SILENT_AFTER_MS) return "silent";
  return sinceNoteMs === null ? "listening" : "hearing";
}

/**
 * Voice Check while `active`: listens to the microphone and reads the voice against the Ladder as it sounds now.
 * The reading is null between notes; a problem says why listening could not start.
 */
export function useVoiceCheck(active: boolean, read: (hz: number) => VoiceReading | null) {
  const [reading, setReading] = useState<VoiceReading | null>(null);
  const [problem, setProblem] = useState<VoiceCheckProblem | null>(null);
  const [state, setState] = useState<VoiceCheckState>("starting");
  const latestRead = useRef(read);
  latestRead.current = read;

  useEffect(() => {
    if (!active) return;
    setProblem(null);
    setState("starting");
    let stopped = false;
    let stop = () => {};
    let silenceTimer = 0;
    let openedAt: number | null = null;
    let lastNoteAt: number | null = null;
    const recent: number[] = [];
    let quiet = 0;
    const checkSilence = () => {
      if (openedAt === null) return;
      const now = performance.now();
      setState(listeningState(now - openedAt, lastNoteAt === null ? null : now - lastNoteAt));
    };
    listenToVoice((hz) => {
      if (hz !== null) {
        lastNoteAt = performance.now();
        setState("hearing");
      }
      if (hz === null) {
        if (++quiet >= QUIET_READINGS && recent.length > 0) {
          recent.length = 0;
          setReading(null);
        }
        return;
      }
      quiet = 0;
      recent.push(hz);
      if (recent.length > SMOOTHING) recent.shift();
      const sorted = [...recent].sort((a, b) => a - b);
      const next = latestRead.current(sorted[Math.floor(sorted.length / 2)]!);
      setReading((shown) => (shown && next && sameReading(shown, next) ? shown : next));
    }).then(
      (listening) => {
        if (stopped) return listening.stop();
        stop = () => listening.stop();
        openedAt = performance.now();
        checkSilence();
        silenceTimer = window.setInterval(checkSilence, SILENCE_CHECK_MS);
      },
      (error: unknown) => {
        if (stopped) return;
        const name = error instanceof Error ? error.name : String(error);
        const refused = name === "NotAllowedError" || name === "SecurityError";
        // The browser's own words go to the Sound log, where a report from a phone can quote them, not on screen.
        logSound(`microphone failed: ${name}${error instanceof Error && error.message ? `: ${error.message}` : ""}`);
        setProblem(refused ? "refused" : "unavailable");
      },
    );
    return () => {
      stopped = true;
      window.clearInterval(silenceTimer);
      stop();
      setReading(null);
    };
  }, [active]);

  return { reading, problem, state };
}

/** Close enough that redrawing would not move anything the eye can see. */
function sameReading(a: VoiceReading, b: VoiceReading) {
  return a.degreeId === b.degreeId && Math.round(a.offMoria) === Math.round(b.offMoria) && Math.abs(a.moria - b.moria) < 0.2;
}

/** A reading must hold this long before it is spoken: a voice sliding past a Degree is not news. */
const SPEAK_AFTER_HOLD_MS = 700;
/** At least this long between two spoken readings, so the screen reader is not talking over the singing all the time. */
const SPEAK_GAP_MS = 2000;

/** What a screen reader says of a reading, at the grain the Ladder shows it: the nearest Degree and whole moria off it. */
export function spokenKey(reading: VoiceReading): string {
  return `${reading.degreeId}:${Math.round(reading.offMoria)}`;
}

/**
 * Whether a reading should be spoken now: it differs from the last one spoken, has held for a moment, and the last
 * one was spoken long enough ago. `since` is when the reading started to hold; `lastAt` when the last was spoken.
 */
export function shouldSpeak(key: string, since: number, lastKey: string | null, lastAt: number, now: number): boolean {
  return key !== lastKey && now - since >= SPEAK_AFTER_HOLD_MS && now - lastAt >= SPEAK_GAP_MS;
}

/**
 * The Voice Check reading as a screen reader should hear it: the text changes only when `shouldSpeak` says so, for a
 * polite live region. Between notes nothing is said, and the next note is spoken even if it is the same as before.
 */
export function useSpokenReading(reading: VoiceReading | null, describe: (reading: VoiceReading) => string): string {
  const [spoken, setSpoken] = useState("");
  const latest = useRef({ reading, describe });
  latest.current = { reading, describe };
  const held = useRef<{ key: string; since: number } | null>(null);
  const last = useRef<{ key: string | null; at: number }>({ key: null, at: -Infinity });
  const active = reading !== null;

  useEffect(() => {
    if (!active) {
      held.current = null;
      last.current = { key: null, at: last.current.at };
      return;
    }
    const timer = window.setInterval(() => {
      const current = latest.current.reading;
      if (!current) return;
      const key = spokenKey(current);
      const now = performance.now();
      if (held.current?.key !== key) held.current = { key, since: now };
      if (!shouldSpeak(key, held.current.since, last.current.key, last.current.at, now)) return;
      last.current = { key, at: now };
      setSpoken(latest.current.describe(current));
    }, 250);
    return () => window.clearInterval(timer);
  }, [active]);

  return spoken;
}
