import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from "react";
import { logSound } from "../audio/soundLog";
import type { Ladder as LadderModel, VoiceReading } from "../core/practice/PracticeSession";
import { degreeLabel, t } from "../i18n/translations";
import { intervalSide, placeKeys, type KeyPlace, type LadderSides } from "./ladderPlacement";
import { fthoraGlyph, martyriaGlyphs } from "./martyriaGlyphs";

/** How long a Degree must be held to count as a long press instead of a tap; the hold ring in styles.css matches it. */
const LONG_PRESS_MS = 500;
/** How long after a long press ends its late click is still known as its own and ignored. */
const LATE_CLICK_MS = 1000;
/** A finger that slides further than this is not holding the Degree. */
const MOVE_TOLERANCE_PX = 10;
/**
 * The horizontal keyboard is never narrower than this many pixels per moria, so that Degrees on the same side
 * (at least 16 moria apart in the current tables) leave room for a key with its "Dominant" mark. Where the
 * screen is narrower, the keyboard scrolls inside its own strip.
 */
const MIN_PX_PER_MORIA = 4.6;
/** The upright ladder's keys are never shorter than a thumb's tap; where the screen is shorter, the ladder scrolls. */
const MIN_KEY_PX = 44;
/** One side: each step is a key and its 6px gap, so never under this (the same 50px is in styles.css). */
const ONE_SIDE_STEP_PX = MIN_KEY_PX + 6;
/** Keys on one side stand at equal steps; the keyboard is never narrower than this many pixels a step. */
const MIN_PX_PER_STEP = 54;
/** Room at both ends of the keyboard for half a key. */
const KEYBOARD_PAD_PX = 40;
/** A key that stands off its Degree's place on the rail, moved to clear a neighbour. */
const isMoved = (place: KeyPlace) => Math.abs(place.key - place.rail) > 1e-6;
/** The ring that answers a tap; it fades on its own, so it never stays on the last Degree like a state. */
const STRIKE_MS = 650;

/** A ring that grows out of the key and fades: the Degree was struck, nothing more. */
function strike(key: HTMLElement) {
  const style = getComputedStyle(key);
  const ink = style.getPropertyValue("--cinnabar").trim();
  const soft = style.getPropertyValue("--cinnabar-soft").trim();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    key.animate([{ backgroundColor: soft }, {}], { duration: STRIKE_MS / 2 });
    return;
  }
  key.animate(
    [
      { outline: `3px solid ${ink}`, outlineOffset: "0px", backgroundColor: soft },
      { outline: "3px solid transparent", outlineOffset: "10px" },
    ],
    { duration: STRIKE_MS, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
  // Its knot on the rope draws tight and lets go, as a knot does under the thumb.
  key.parentElement?.querySelector(".ladder__bead")?.animate(
    [{ scale: "1" }, { scale: "0.62", offset: 0.22 }, { scale: "1" }],
    { duration: 460, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
}

/** Vertical like a Parallage chart, or horizontal like a keyboard. */
export type LadderLayout = "vertical" | "horizontal";

const LANDSCAPE = "(orientation: landscape)";
const watchOrientation = (onChange: () => void) => {
  const query = matchMedia(LANDSCAPE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/**
 * The layout follows the screen: a phone or tablet held upright gets the vertical Ladder, turned sideways (and a
 * desktop window, wider than tall) the horizontal one.
 */
export function useLadderLayout(): LadderLayout {
  const landscape = useSyncExternalStore(watchOrientation, () => matchMedia(LANDSCAPE).matches);
  return landscape ? "horizontal" : "vertical";
}

interface LadderProps {
  ladder: LadderModel;
  layout: LadderLayout;
  /** Keys on both sides of the rail at their moria, or on one side at equal steps with lines to the rail. */
  sides: LadderSides;
  isonDegreeId: string | null;
  /** The chronos the metronome is on (1 is the accent), or null while it is stopped; the rail pulses with it. */
  beat: number | null;
  /** Whether the chronoi are grouped; if not, no chronos is accented. */
  grouped: boolean;
  /** Length of a chronos, so a pulse fades before the next one. */
  chronosMs: number;
  onPlayDegree: (degreeId: string) => void;
  onLongPress: (degreeId: string) => void;
  /** Space on a Degree: the metronome's key everywhere on the practice view, here too. */
  onSpace: () => void;
  /** While a Fthora is being placed, a tap picks its Degree instead of playing it. */
  choosing: boolean;
  onChoose: (degreeId: string) => void;
  /** Voice Check: where the student's voice is now, or null when not listening or between notes. */
  voice: VoiceReading | null;
  /** Whether the sound has not started yet, so a touch on a Degree is kept whole for the page (see below). */
  soundLocked: () => boolean;
  /** Keys to flash once, as a tap does, each time `n` grows: Degrees that moved while the Ladder was out of sight. */
  strikes?: { degreeIds: readonly string[]; n: number } | null;
}

/**
 * The Scale ladder, distances in proportion to moria: vertical with the lowest Degree at the bottom, or
 * horizontal with the lowest on the left. Degrees alternate on both sides of the rail so that small intervals
 * (4 moria) still leave room to tap; or, on one side, the keys stand at equal steps and a line joins each to its
 * place on the rail. A tap plays a Degree; a long press is reported separately (it sets or
 * stops the Ison).
 */
export function Ladder(props: LadderProps) {
  const { ladder, layout, sides, isonDegreeId, beat, grouped, chronosMs, onPlayDegree, onLongPress, onSpace, choosing, onChoose, voice, soundLocked } =
    props;
  // The Degree being held: a ring closes in on it while the long press counts down.
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const hintId = useId();
  // One Degree is in the Tab order; the arrow keys move between them.
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const press = useRef<{ degreeId: string; timer: number; x: number; y: number; longPressed: boolean } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLDivElement>(null);
  const { lowestMoria, highestMoria } = ladder.drawingRange;
  const horizontal = layout === "horizontal";
  const oneSide = sides === "one";
  const places = placeKeys(
    ladder.degrees.map((d) => d.moria),
    ladder.drawingRange,
    sides,
  );
  // A Fthora's stubs, so the moria numbers (right of the rail) can keep clear of them. On a keyboard the stubs stand
  // across the row of numbers rather than along it, and the room above the rail is the keys', so there they stay put.
  const stubs = horizontal
    ? []
    : ladder.degrees.flatMap((d, i) => (d.before === null ? [] : [{ moria: d.before, side: places[i]!.side }]));
  const usualIntervalSide = "second";
  const steps = Math.max(1, ladder.degrees.length - 1);
  // How far inside the ladder its top and bottom keys stand, as shares of its height.
  const topRoom = 1 - Math.max(...places.map((p) => p.key));
  const bottomRoom = Math.min(...places.map((p) => p.key));
  const span = highestMoria - lowestMoria;
  const box = useRef<HTMLDivElement>(null);
  const at = (share: number): CSSProperties =>
    horizontal
      ? { left: `calc(${KEYBOARD_PAD_PX}px + (100% - ${2 * KEYBOARD_PAD_PX}px) * ${share})` }
      : { bottom: `${share * 100}%` };
  const position = (moria: number) => at((moria - lowestMoria) / (highestMoria - lowestMoria));
  /** A stretch of the rail from one moria to another, as long as the moria between them. */
  const stretch = (from: number, to: number): CSSProperties => {
    const share = Math.abs(to - from) / (highestMoria - lowestMoria);
    return {
      ...position(Math.min(from, to)),
      ...(horizontal ? { width: `calc((100% - ${2 * KEYBOARD_PAD_PX}px) * ${share})` } : { height: `${share * 100}%` }),
    };
  };
  const keyboardWidth = oneSide
    ? steps * MIN_PX_PER_STEP + 2 * KEYBOARD_PAD_PX
    : (highestMoria - lowestMoria) * MIN_PX_PER_MORIA + 2 * KEYBOARD_PAD_PX;

  /* Keys asked to flash; only a request made after the Ladder appeared, so coming back to the view flashes nothing. */
  const { strikes } = props;
  const handledStrikes = useRef(strikes?.n);
  useEffect(() => {
    if (!strikes || strikes.n === handledStrikes.current) return;
    handledStrikes.current = strikes.n;
    for (const id of strikes.degreeIds) {
      const key = box.current?.querySelector<HTMLElement>(`.ladder__degree[data-degree="${CSS.escape(id)}"]`);
      if (key) strike(key);
    }
  }, [strikes]);

  /*
   * The metronome is seen where the eyes already are: with each chronos a wide band flashes along the rail and the
   * rail itself darkens, both fading before the next chronos. The accent is cinnabar and stronger, so the group
   * can be followed from the corner of the eye.
   */
  useEffect(() => {
    if (beat === null || !rail.current || !pulse.current) return;
    const accent = grouped && beat === 1;
    const style = getComputedStyle(rail.current);
    const color = style.getPropertyValue(accent ? "--cinnabar" : "--text").trim();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const narrow = horizontal ? "scaleY(0.3)" : "scaleX(0.3)";
    const timing = { duration: Math.min(chronosMs * 0.75, 550), easing: "cubic-bezier(0.16, 1, 0.3, 1)" };
    pulse.current.animate(
      [
        { backgroundColor: color, opacity: accent ? 0.45 : 0.22, transform: "none" },
        { backgroundColor: color, opacity: 0, transform: still ? "none" : narrow },
      ],
      timing,
    );
    rail.current.animate([{ backgroundColor: color }, {}], timing);
  }, [beat, grouped, chronosMs, horizontal]);

  /*
   * An iPhone lets sound start only on the lift of a tap, and a long press (the Ison) is not counted as one, so a
   * hold as the first touch after opening left the Ison silent. Until the sound has started, a touch on a Degree is
   * kept whole for the page: its start is not left to the iPhone (no scrolling or system gesture from it), in the
   * hope that the lift then counts. The click a kept touch no longer brings is made on the lift of a short one.
   */
  useEffect(() => {
    const scroller = strip.current;
    if (!scroller) return;
    let kept: { key: HTMLButtonElement; at: number; x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const key = (e.target as Element).closest<HTMLButtonElement>(".ladder__degree");
      const touch = e.touches[0];
      if (!key || !touch || e.touches.length > 1 || !soundLocked()) return;
      e.preventDefault();
      kept = { key, at: performance.now(), x: touch.clientX, y: touch.clientY };
      logSound("touch on a Degree kept for the page");
    };
    const onEnd = (e: TouchEvent) => {
      const was = kept;
      kept = null;
      const touch = e.changedTouches[0];
      if (!was || !touch) return;
      const short = performance.now() - was.at < LONG_PRESS_MS;
      const still = Math.hypot(touch.clientX - was.x, touch.clientY - was.y) <= MOVE_TOLERANCE_PX;
      if (short && still) was.key.click();
    };
    const onCancel = () => (kept = null);
    scroller.addEventListener("touchstart", onStart, { passive: false });
    scroller.addEventListener("touchend", onEnd);
    scroller.addEventListener("touchcancel", onCancel);
    return () => {
      scroller.removeEventListener("touchstart", onStart);
      scroller.removeEventListener("touchend", onEnd);
      scroller.removeEventListener("touchcancel", onCancel);
    };
  }, [soundLocked]);

  // A keyboard wider than the screen opens on the Ison, else the Base, else Ni.
  const focusId = isonDegreeId ?? ladder.degrees.find((d) => d.isBase)?.id ?? "Ni";
  const tabbableId = ladder.degrees.some((d) => d.id === focusedId) ? focusedId : focusId;
  useLayoutEffect(() => {
    const scroller = strip.current;
    if (!horizontal || !scroller) return;
    const key = scroller.querySelector<HTMLElement>(`[data-degree="${CSS.escape(focusId)}"]`);
    if (!key) return;
    // Keys are centred on their position by a transform, which offsetLeft leaves out.
    const keyCentre = key.offsetLeft;
    const visible = keyCentre - scroller.scrollLeft;
    if (visible < 60 || visible > scroller.clientWidth - 60) scroller.scrollLeft = keyCentre - scroller.clientWidth / 2;
  }, [horizontal, focusId]);

  function startPress(degreeId: string, x: number, y: number) {
    cancelPress();
    const current = {
      degreeId,
      x,
      y,
      longPressed: false,
      timer: window.setTimeout(() => {
        current.longPressed = true;
        setHoldingId(null);
        navigator.vibrate?.(15);
        onLongPress(degreeId);
      }, LONG_PRESS_MS),
    };
    press.current = current;
    setHoldingId(degreeId);
  }

  function cancelPress() {
    if (press.current) window.clearTimeout(press.current.timer);
    setHoldingId(null);
  }

  /**
   * The click that ends a press arrives after this; forget the press once it has been handled. An iPhone can send the
   * click that ends a long press well after the finger lifts, so a long press is remembered for a while longer:
   * forgotten at once, its late click played the Degree over the Ison that had just been set or moved.
   */
  function endPress() {
    cancelPress();
    const ended = press.current;
    window.setTimeout(
      () => {
        if (press.current === ended) press.current = null;
      },
      ended?.longPressed ? LATE_CLICK_MS : 0,
    );
  }

  function movePress(x: number, y: number) {
    if (press.current && Math.hypot(x - press.current.x, y - press.current.y) > MOVE_TOLERANCE_PX) cancelPress();
  }

  /**
   * Up and Right go to the next higher Degree, Down and Left to the next lower; Home and End to the ends. I sets or
   * stops the Ison on the Degree with the focus, as holding it does. Enter plays the Degree; Space is the
   * metronome's, as on the rest of the practice view.
   */
  function onKeys(e: KeyboardEvent) {
    const ids = ladder.degrees.map((d) => d.id);
    const from = ids.indexOf((e.target as HTMLElement).dataset.degree ?? "");
    if (from < 0) return;
    if (e.key === " ") {
      e.preventDefault();
      if (!e.repeat) onSpace();
      return;
    }
    if (e.code === "KeyI" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      onLongPress(ids[from]!);
      return;
    }
    const to = { ArrowUp: from + 1, ArrowRight: from + 1, ArrowDown: from - 1, ArrowLeft: from - 1, Home: 0, End: ids.length - 1 }[
      e.key
    ];
    if (to === undefined) return;
    e.preventDefault();
    const id = ids[Math.max(0, Math.min(ids.length - 1, to))];
    if (id === undefined) return;
    setFocusedId(id);
    strip.current?.querySelector<HTMLElement>(`[data-degree="${CSS.escape(id)}"]`)?.focus();
  }

  function click(degreeId: string, key: HTMLElement) {
    // The click that ends a long press must not also play the Degree.
    if (press.current?.longPressed && press.current.degreeId === degreeId) {
      press.current = null;
      return;
    }
    cancelPress();
    press.current = null;
    setFocusedId(degreeId);
    strike(key);
    if (choosing) onChoose(degreeId);
    else onPlayDegree(degreeId);
  }

  /*
   * The upright ladder fits the screen when it can: from 16px under the setup line (or the hint) to 24px above the
   * transport bar, whatever the Mode's range and the phone's safe areas. The height is solved for the keys' own size
   * (it follows the height) and where the end keys stand. Where that would make the keys too small to tap, the ladder
   * keeps keys of a thumb's size and scrolls in its own strip between the setup line and the bar, opened on the
   * Ison, else the Base. Run after every render, so a hint that comes or goes is followed; it sets a style, not
   * state, so it cannot loop. Open panels and sheets are left out, so opening one does not resize it.
   */
  const centredOn = useRef<string | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const scroller = strip.current;
    if (horizontal || !el || !scroller) return;
    const fit = () => {
      const top = document.querySelector(".setup__top");
      const hint = document.querySelector<HTMLElement>(".ladder-hint");
      const transport = document.querySelector<HTMLElement>(".transport");
      if (!top || !transport) return;
      // The setup line and the hint's own height: an open setup panel between them is left out too.
      const hintHeight = hint ? hint.offsetHeight + parseFloat(getComputedStyle(hint).marginTop) : 0;
      const above = top.getBoundingClientRect().bottom + window.scrollY + hintHeight;
      const sheets = [...transport.querySelectorAll<HTMLElement>(".transport__sheet:not([hidden])")];
      const bar = transport.getBoundingClientRect().height - sheets.reduce((sum, sheet) => sum + sheet.offsetHeight + 10, 0);
      const room = window.innerHeight - bar - above - 16 - 24;
      const keyHeight = (height: number) =>
        oneSide ? Math.min(48, Math.max(height, steps * ONE_SIDE_STEP_PX) / steps - 6) : Math.min(48, (height * 16) / span - 4);
      const boxHeight = (height: number) => (oneSide ? Math.max(height, steps * ONE_SIDE_STEP_PX) : height);
      const inner = 1 - topRoom - bottomRoom;
      let height = room;
      for (let i = 0; i < 6; i++) height = (room - keyHeight(height)) / inner / (boxHeight(height) / height);
      // Keys under 44px are hard to hit with a thumb: below that the ladder stops shrinking and scrolls in its strip.
      // One side keeps its steps by itself (boxHeight), both sides by a taller ladder.
      const smallest = oneSide ? 0 : ((MIN_KEY_PX + 4) * span) / 16;
      const ladderHeight = Math.round(Math.min(900, Math.max(smallest, 300, height)));
      el.style.setProperty("--ladder-height", `${ladderHeight}px`);
      // What the ladder takes on screen, its keys and the room left at its ends, against the room there is.
      const scrolls = boxHeight(ladderHeight) * inner + keyHeight(ladderHeight) > room + 1;
      // The strip holds the ladder's own margins too: it runs from the hint's line down to the bar.
      scroller.style.height = scrolls ? `${Math.max(200, Math.floor(room + 16 + 24))}px` : "";
      scroller.toggleAttribute("data-scrolls", scrolls);
      // A new Ison or Base out of view is scrolled to the middle; one already in view is left where the eye is.
      if (scrolls && centredOn.current !== focusId) {
        const key = scroller.querySelector<HTMLElement>(`[data-degree="${CSS.escape(focusId)}"]`);
        if (key) {
          const top = key.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
          if (top < 0 || top + key.offsetHeight > scroller.clientHeight)
            scroller.scrollTop += top - (scroller.clientHeight - key.offsetHeight) / 2;
          centredOn.current = focusId;
        }
      }
      if (!scrolls) centredOn.current = null;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });

  return (
    <div ref={strip} className={`ladder-strip ladder-strip--${layout}`}>
      <div
        ref={box}
        className={`ladder ladder--${layout}${oneSide ? " ladder--one-side" : ""}`}
        role="group"
        aria-label={t("ladder.label")}
        aria-describedby={hintId}
        onKeyDown={onKeys}
        // A button plays on the release of Space; the key belongs to the metronome here.
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        style={{
          ...(horizontal ? { minWidth: keyboardWidth } : {}),
          // The keys are sized to the closest pair on one side, which depends on how many moria the ladder spans.
          ["--moria-span" as string]: highestMoria - lowestMoria,
          ["--steps" as string]: steps,
          // So the page can keep the same gap to the end keys in every Mode.
          ["--top-room" as string]: topRoom,
          ["--bottom-room" as string]: bottomRoom,
        }}
      >
        {/* How to play it, for those who cannot see the rings: a tap plays, a hold sets the Ison. */}
        <p id={hintId} className="visually-hidden">
          {t("ladder.hint")} {t("ladder.keysHint")}
        </p>
        <div ref={pulse} className="ladder__pulse" aria-hidden="true" />
        <div ref={rail} className="ladder__rail" />
        {/* One side: a line from each key to its true place on the rail, a short run at each end and a slope between. */}
        {oneSide && (
          <svg className="ladder__leaders" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {places.map((place, index) => {
              const degree = ladder.degrees[index]!;
              const lit = degree.id === isonDegreeId || voice?.degreeId === degree.id;
              // In the box's own units, 0 to 100: across from the rail to the keys, and along the ladder.
              const rail = place.rail * 100;
              const key = place.key * 100;
              const points = horizontal
                ? [[rail, 100], [rail, 80], [key, 20], [key, 0]]
                : [[0, 100 - rail], [20, 100 - rail], [80, 100 - key], [100, 100 - key]];
              return (
                <polyline
                  key={index}
                  className={lit ? "is-lit" : undefined}
                  points={points.map(([x, y]) => `${x},${y}`).join(" ")}
                />
              );
            })}
          </svg>
        )}
        {/* Both sides: a key moved off its moria to clear its neighbour gets a slanted tick to its true place. */}
        {!oneSide &&
          (["first", "second"] as const).map((sideName) => {
            const moved = places.flatMap((place, index) => (place.side === sideName && isMoved(place) ? [{ place, index }] : []));
            if (moved.length === 0) return null;
            return (
              <svg
                key={sideName}
                className={`ladder__ticks is-${sideName}`}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {moved.map(({ place, index }) => {
                  const degree = ladder.degrees[index]!;
                  const rail = place.rail * 100;
                  const key = place.key * 100;
                  // In the tick box's own units: from the rail across to the key's edge, and along the ladder.
                  const points = horizontal
                    ? sideName === "first"
                      ? [[rail, 0], [rail, 25], [key, 75], [key, 100]]
                      : [[rail, 100], [rail, 75], [key, 25], [key, 0]]
                    : sideName === "first"
                      ? [[100, 100 - rail], [75, 100 - rail], [25, 100 - key], [0, 100 - key]]
                      : [[0, 100 - rail], [25, 100 - rail], [75, 100 - key], [100, 100 - key]];
                  return (
                    <polyline
                      key={index}
                      className={degree.id === isonDegreeId ? "is-ison" : undefined}
                      points={points.map(([x, y]) => `${x},${y}`).join(" ")}
                    />
                  );
                })}
              </svg>
            );
          })}
        {/* The voice on the rail, moving as the student sings; the knots between it and its Degree light up. */}
        {voice && (
          <span className="ladder__voice-knots" style={stretch(voice.moria - voice.offMoria, voice.moria)} aria-hidden="true" />
        )}
        {voice && <span className="ladder__voice" style={position(voice.moria)} aria-hidden="true" />}
        {ladder.degrees.map((degree, index) => {
          // Spoken with a word for the octave: screen readers say "͵" and "′" unpredictably.
          const spokenName =
            t(`degree.${degree.name}`) +
            (degree.octave < 0 ? ` ${t("degree.low")}` : degree.octave > 0 ? ` ${t("degree.high")}` : "");
          const martyria = martyriaGlyphs(degree.name, degree.martyria);
          const isIson = degree.id === isonDegreeId;
          // Voice Check: the Degree nearest the voice carries how many moria off it the voice is.
          const sungOff = voice?.degreeId === degree.id ? Math.round(voice.offMoria) : null;
          // Base outranks Dominant: the Base is often listed among the Dominant Degrees too.
          const roleMark = degree.isBase ? t("ladder.baseMark") : degree.isDominant ? t("ladder.dominantMark") : null;
          const attractionMark =
            degree.attraction === null ? null : degree.attraction < 0 ? t("ladder.loweredMark") : t("ladder.raisedMark");
          const marks = [roleMark, attractionMark].filter((m): m is string => m !== null);
          const pivotSign = ladder.fthores.find((f) => f.degreeId === degree.id)?.sign;
          const former = degree.formerName && degreeLabel(degree.formerName.name, degree.formerName.octave);
          /*
           * A key has room for its name and one line under it. The Attraction just switched on is written there, else
           * the name a Fthora took, else Base or Dominant; the key's fill or outline still shows those two, and every
           * mark is read aloud.
           */
          const shownLine: { text: string; former: boolean } | null = attractionMark
            ? { text: attractionMark, former: false }
            : former
              ? { text: former, former: true }
              : roleMark
                ? { text: roleMark, former: false }
                : null;
          // The Ison key is filled, so its mark is only read aloud; so is the Fthora, drawn as its sign.
          const spoken = [
            ...(former ? [t("ladder.formerName", { degree: former })] : []),
            ...marks,
            ...(isIson ? [t("ladder.isonMark")] : []),
            ...(pivotSign ? [t("fthora.mark")] : []),
          ];
          const place = places[index]!;
          const first = place.side === "first";
          const side = horizontal ? (first ? "is-below" : "is-above") : first ? "is-left" : "is-right";
          const classes = [
            "ladder__degree",
            side,
            degree.isDominant && "is-dominant",
            holdingId === degree.id && "is-holding",
            degree.isBase && "is-base",
            isIson && "is-ison",
            degree.attraction !== null && "is-attracted",
            sungOff !== null && "is-sung",
            !oneSide && isMoved(place) && "is-moved",
          ];
          return (
            // Keyed by place: a Fthora renames keys, and a key keeps its focus and its press through that.
            <div key={index}>
              <button
                type="button"
                className={classes.filter(Boolean).join(" ")}
                style={at(place.key)}
                data-degree={degree.id}
                tabIndex={degree.id === tabbableId ? 0 : -1}
                aria-label={[t("ladder.playDegree", { degree: spokenName }), ...spoken].join(", ")}
                aria-keyshortcuts="I"
                onPointerDown={(e) => e.button === 0 && !choosing && startPress(degree.id, e.clientX, e.clientY)}
                onPointerMove={(e) => movePress(e.clientX, e.clientY)}
                onPointerUp={endPress}
                onPointerLeave={endPress}
                onPointerCancel={endPress}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => click(degree.id, e.currentTarget)}
              >
                {sungOff !== null && (
                  <span className={"ladder__off" + (sungOff === 0 ? " is-on" : "")} aria-hidden="true">
                    {sungOff > 0 ? `+${sungOff}` : sungOff < 0 ? `\u2212${-sungOff}` : "0"}
                  </span>
                )}
                {pivotSign && (
                  <span className="ladder__fthora-sign fthora-sign" aria-hidden="true">
                    {fthoraGlyph(pivotSign)}
                  </span>
                )}
                <span className="ladder__martyria" aria-hidden="true">
                  {martyria.letterAndSign}
                  {martyria.fthora && <span className="ladder__fthora">{martyria.fthora}</span>}
                </span>
                <span className="ladder__text">
                  <span className="ladder__name">{degreeLabel(degree.name, degree.octave)}</span>
                  {shownLine && (
                    <span className={shownLine.former ? "ladder__former" : "ladder__marks"} aria-hidden="true">
                      {shownLine.text}
                    </span>
                  )}
                </span>
              </button>
              {/* The Degree's bead on the cord, at its true moria. */}
              <span
                className={["ladder__bead", degree.isBase && "is-base", isIson && "is-ison", degree.isDominant && "is-dominant"]
                  .filter(Boolean)
                  .join(" ")}
                style={position(degree.moria)}
                aria-hidden="true"
              />
              {/* Where the Degree was before the Fthora: a dashed stub on its side of the rail. */}
              {degree.before !== null && (
                <span className={`ladder__ghost ${side}`} style={position(degree.before)} aria-hidden="true" />
              )}
              {degree.moriaToNext !== null && (
                <span
                  className={
                    intervalSide(degree.moria + degree.moriaToNext / 2, stubs, usualIntervalSide) === usualIntervalSide
                      ? "ladder__interval"
                      : "ladder__interval is-across"
                  }
                  style={position(degree.moria + degree.moriaToNext / 2)}
                >
                  {degree.moriaToNext}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
