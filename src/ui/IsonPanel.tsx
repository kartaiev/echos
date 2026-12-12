import type { IsonState, IsonVoice, LadderDegree } from "../core/practice/PracticeSession";
import { degreeLabel, t } from "../i18n/translations";
import { SelectField } from "./SelectField";

interface IsonLaneProps {
  ison: IsonState;
  degrees: readonly LadderDegree[];
  voiceOpen: boolean;
  voicePanelId: string;
  onSetIson: (degreeId: string) => void;
  onStop: () => void;
  onToggleVoice: () => void;
}

/** The Ison in the transport bar; the Degree menu is also the way to set it without a long press. */
export function IsonLane({ ison, degrees, voiceOpen, voicePanelId, onSetIson, onStop, onToggleVoice }: IsonLaneProps) {
  const sounding = ison.degreeId !== null;
  return (
    <div className={"transport__lane" + (sounding ? " is-active" : "")}>
      <span className="transport__name">{t("ison.title")}</span>
      <SelectField
        fieldClassName="transport__select-field"
        className="transport__select"
        value={ison.degreeId ?? ""}
        aria-label={t("ison.degree")}
        onChange={(e) => (e.target.value ? onSetIson(e.target.value) : onStop())}
      >
        <option value="">{t("ison.off")}</option>
        {[...degrees].reverse().map((d) => (
          <option key={d.id} value={d.id}>
            {degreeLabel(d.name, d.octave)}
          </option>
        ))}
      </SelectField>
      <button
        type="button"
        className="transport__more"
        aria-expanded={voiceOpen}
        aria-controls={voicePanelId}
        aria-label={t("ison.volumeLabel")}
        onClick={onToggleVoice}
      >
        {t("ison.volume")}
      </button>
      {/* Only while the Ison sounds: an inert Stop would sit right above the metronome's button. */}
      {sounding && (
        <button type="button" className="transport__stop" aria-label={t("ison.stopLabel")} onClick={onStop}>
          {t("ison.stop")}
        </button>
      )}
    </div>
  );
}

interface IsonVoicePanelProps {
  ison: IsonState;
  onChangeVoice: (change: Partial<IsonVoice>) => void;
}

/**
 * The Ison's loudness. The vowel it sings is kept but not offered: the Ison's vox sings one vowel, "a", for now.
 */
export function IsonVoicePanel({ ison, onChangeVoice }: IsonVoicePanelProps) {
  return (
    <>
      <label className="transport__row">
        <span className="transport__label">{t("ison.volume")}</span>
        <input
          className="transport__range"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={ison.volume}
          onChange={(e) => onChangeVoice({ volume: Number(e.target.value) })}
        />
      </label>
    </>
  );
}
