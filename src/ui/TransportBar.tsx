import { useEffect, useId, useRef } from "react";
import type {
  IsonState,
  IsonVoice,
  LadderDegree,
  MetronomeSettings,
  MetronomeState,
  TempoPreset,
  TempoPresetId,
} from "../core/practice/PracticeSession";
import { t } from "../i18n/translations";
import { IsonLane, IsonVoicePanel } from "./IsonPanel";
import { MetronomeLane, TempoPanel } from "./MetronomePanel";

interface TransportBarProps {
  ison: IsonState;
  degrees: readonly LadderDegree[];
  metronome: MetronomeState;
  count: number | null;
  presets: readonly TempoPreset[];
  /** The device holds the sound back: say so, and offer the tap that brings it back. */
  soundHeld: boolean;
  onResumeSound: () => void;
  onSetIson: (degreeId: string) => void;
  onStopIson: () => void;
  onChangeVoice: (change: Partial<IsonVoice>) => void;
  onStartMetronome: () => void;
  onStopMetronome: () => void;
  onChangeMetronome: (change: Partial<MetronomeSettings>) => void;
  onChoosePreset: (id: TempoPresetId) => void;
  /** Voice Check: the microphone listens and the Ladder shows where the voice is. */
  listening: boolean;
  onListen: () => void;
  /** The sheet that is open, if any; the practice screen keeps one panel open at a time. */
  sheet: Sheet | null;
  onSheet: (sheet: Sheet | null) => void;
}

export type Sheet = "voice" | "tempo";

/** The phone held sideways, as styles.css says it. */
const LANDSCAPE_PHONE = "(orientation: landscape) and (max-height: 520px)";

/**
 * What sounds while the singer sings, kept at the bottom of the screen under the thumb: the Ison and the
 * metronome, each on one line, with their less used choices folded above them. An open sheet gives the screen back
 * at the first touch anywhere else, so it never stands between the singer and the Ladder.
 */
export function TransportBar(props: TransportBarProps) {
  const { sheet, onSheet: setSheet } = props;
  const bar = useRef<HTMLElement>(null);
  const voiceId = useId();
  const tempoId = useId();
  const toggle = (next: Sheet) => setSheet(sheet === next ? null : next);

  // A phone held sideways has little room under the Ladder: an opening sheet moves the screen up so the keys stay
  // above it, never further than the Ladder's own top.
  useEffect(() => {
    if (!sheet || !window.matchMedia(LANDSCAPE_PHONE).matches) return;
    const ladder = document.querySelector(".ladder-strip")?.getBoundingClientRect();
    const barTop = bar.current?.getBoundingClientRect().top;
    if (!ladder || barTop === undefined) return;
    const by = Math.min(ladder.bottom + 8 - barTop, ladder.top - 2);
    if (by <= 0) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
  }, [sheet]);

  useEffect(() => {
    if (!sheet) return;
    // Escape gives the focus back to the button that opened the sheet; a touch elsewhere keeps it where it lands.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const opener = bar.current?.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(sheet === "voice" ? voiceId : tempoId)}"]`);
      setSheet(null);
      opener?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setSheet(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer, { capture: true });
    };
  }, [sheet, setSheet, voiceId, tempoId]);

  return (
    <section ref={bar} className="transport" aria-label={t("transport.label")}>
      {props.soundHeld && (
        <p className="transport__notice" role="status">
          <span>{t("sound.held")}</span>
          <button type="button" className="transport__resume" onClick={props.onResumeSound}>
            {t("sound.resume")}
          </button>
        </p>
      )}
      <div id={voiceId} className="transport__sheet" role="group" aria-label={t("ison.volumeLabel")} hidden={sheet !== "voice"}>
        <IsonVoicePanel ison={props.ison} onChangeVoice={props.onChangeVoice} />
      </div>
      <div id={tempoId} className="transport__sheet" role="group" aria-label={t("metronome.tempo")} hidden={sheet !== "tempo"}>
        <TempoPanel
          metronome={props.metronome}
          presets={props.presets}
          onChange={props.onChangeMetronome}
          onChoosePreset={props.onChoosePreset}
        />
      </div>
      <IsonLane
        ison={props.ison}
        degrees={props.degrees}
        voiceOpen={sheet === "voice"}
        voicePanelId={voiceId}
        onSetIson={props.onSetIson}
        onStop={props.onStopIson}
        onToggleVoice={() => toggle("voice")}
      />
      <MetronomeLane
        metronome={props.metronome}
        count={props.count}
        tempoOpen={sheet === "tempo"}
        tempoPanelId={tempoId}
        onStart={props.onStartMetronome}
        onStop={props.onStopMetronome}
        onToggleTempo={() => toggle("tempo")}
        beside={
          // Voice Check is used while singing, so it sits under the thumb with the Ison and the metronome, ahead of
          // the metronome's own two buttons so they stay side by side. It is a drawn microphone: the word would take
          // room the tempo needs, and the sign says it plainly.
          <button
            type="button"
            className="transport__voice"
            aria-label={t("voice.listen")}
            title={t("voice.listen")}
            aria-pressed={props.listening}
            onClick={props.onListen}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
            </svg>
          </button>
        }
      />
    </section>
  );
}
