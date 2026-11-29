import { Fragment, useId } from "react";
import type { AttractionState, Ladder, PitchState } from "../core/practice/PracticeSession";
import type { ModeVariantKey } from "../core/theory/modeVariants";
import { GENUS_IDS, type AttractionId, type GenusId } from "../core/theory/tuningSystems";
import { noteLabel, t } from "../i18n/translations";
import { ModePicker } from "./ModePicker";
import { Segmented } from "./Segmented";

interface PracticeSetupProps {
  /** Whether the choices are unfolded; the practice screen keeps one panel open at a time. */
  open: boolean;
  onToggle: () => void;
  modeVariant: ModeVariantKey | null;
  ladder: Ladder;
  pitch: PitchState;
  settingsHref: string;
  onChooseModeVariant: (key: ModeVariantKey | null) => void;
  onChangeGenus: (genus: GenusId) => void;
  onToggleAttraction: (id: AttractionId) => void;
  /** A Fthora is being placed or is on the Ladder. */
  fthoraActive: boolean;
  onFthora: () => void;
  /** Voice Check: the microphone listens and the Ladder shows where the voice is. */
  listening: boolean;
  onListen: () => void;
}

/**
 * What is being practised, read in one line above the Ladder; tapping it opens the choices. Setup is chosen once
 * per practice, so it stays folded and leaves the screen to the Ladder.
 */
/** An Attraction as the summary line names it: the Degree and which way it moves. */
const attractionLabel = ({ id }: AttractionState) => t(`attraction.${id}`);

export function PracticeSetup(props: PracticeSetupProps) {
  const { modeVariant, ladder, pitch } = props;
  const { open } = props;
  const panelId = useId();
  const activeAttractions = ladder.attractions.filter((a) => a.active).map(attractionLabel);
  const title = modeVariant
    ? // A comma, not a dot: where the title wraps, a dot left at the line's end reads as a stray mark.
      `${t(`mode.${modeVariant.mode}`)}, ${t(`melos.${modeVariant.melos}`)}`
    : t("setup.noMode");
  const details = [t(`genus.${ladder.genus}`), t("setup.ni", { note: noteLabel(pitch.niNote) }), ...activeAttractions];

  return (
    <section className={"setup" + (open ? " is-open" : "")}>
      <div className="setup__top">
        <button
          type="button"
          className="setup__summary"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={props.onToggle}
        >
          <span className="setup__text">
            <span className="setup__title">{title}</span>
            <span className="setup__details">
              {/*
               * Each detail keeps to one line ("Ni C3" never splits) and the line breaks only between them; the dot
               * goes with the detail after it, so a wrapped line starts with it rather than ending on it.
               */}
              {details.map((detail, i) => (
                <Fragment key={detail}>
                  {i > 0 && " "}
                  <span className="setup__detail">{i > 0 ? `·\u00a0${detail}` : detail}</span>
                </Fragment>
              ))}
            </span>
          </span>
          <span className="setup__action">{open ? t("setup.close") : t("setup.change")}</span>
          {/* On a phone the word gives way to a chevron, so the box still reads as something to open. */}
          <span className="setup__chevron" aria-hidden="true" />
        </button>
        {/* Placing a Fthora starts here: then a Degree on the Ladder, then the Genus. */}
        <button type="button" className="setup__fthora" aria-pressed={props.fthoraActive} onClick={props.onFthora}>
          {t("fthora.button")}
        </button>
        {/* Voice Check is a microphone: the word took room the summary needs, and the sign says it plainly. */}
        <button
          type="button"
          className="setup__fthora setup__voice"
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
      </div>

      <div id={panelId} className="setup__panel" hidden={!open}>
        <ModePicker choice={modeVariant} onChoose={props.onChooseModeVariant} onLeave={() => props.onChooseModeVariant(null)} />
        {!modeVariant && (
          // The Mode Variant sets the Genus; "No Mode" brings back the Genus buttons.
          <Segmented
            className="segmented segmented--genus"
            options={GENUS_IDS}
            value={ladder.genus}
            label={t("ladder.genus")}
            render={(id) => t(`genus.${id}`)}
            onChange={props.onChangeGenus}
          />
        )}
        {ladder.attractions.length > 0 && (
          <div className="setup__attractions" role="group" aria-label={t("attractions.title")}>
            <span className="setup__label">{t("attractions.title")}</span>
            <div className="setup__toggles">
              {ladder.attractions.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="setup__toggle setup__toggle--attraction"
                  aria-pressed={a.active}
                  onClick={() => props.onToggleAttraction(a.id)}
                >
                  <span className="setup__toggle-name">{attractionLabel(a)}</span>
                  <span className="setup__toggle-size">{t("attractions.moria", { n: Math.abs(a.moria) })}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <a className="setup__row setup__link" href={props.settingsHref}>
          <span className="setup__label">{t("settings.referencePitch")}</span>
          <span className="setup__value">{t("ladder.niPitch", { note: noteLabel(pitch.niNote), hz: pitch.niHz.toFixed(2) })}</span>
          <span className="setup__more">{t("nav.settings")} ›</span>
        </a>
      </div>
    </section>
  );
}
