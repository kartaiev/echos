import { useEffect, useId, useRef, useState } from "react";
import type { AttractionState, Ladder, PitchState, PlayedIntonation } from "../core/practice/PracticeSession";
import type { Intonation, ModeVariantKey } from "../core/theory/modeVariants";
import { GENUS_IDS, type AttractionId, type GenusId } from "../core/theory/tuningSystems";
import { degreeLabel, noteLabel, t } from "../i18n/translations";
import { intonationText } from "./intonationText";
import { ModePicker } from "./ModePicker";
import { Segmented } from "./Segmented";

interface PracticeSetupProps {
  /** Whether the choices are unfolded; the practice screen keeps one panel open at a time. */
  open: boolean;
  onToggle: () => void;
  modeVariant: ModeVariantKey | null;
  /** No Mode has been chosen on this device yet: the line under the Genus invites the choice. */
  inviteMode: boolean;
  ladder: Ladder;
  pitch: PitchState;
  settingsHref: string;
  onChooseModeVariant: (key: ModeVariantKey | null) => void;
  /** The chosen Mode Variant's Intonation, sung before practice; null with no Mode, or where the source gives none. */
  intonation: Intonation | null;
  onPlayIntonation: () => PlayedIntonation | null;
  /** The Degree the Ison sounds on, or null when it is silent. */
  isonDegreeId: string | null;
  /** Start the Ison on the Mode's Base, or stop it there. */
  onToggleIsonOnBase: () => void;
  onChangeGenus: (genus: GenusId) => void;
  /** Switch an Attraction on at one of its sizes, or off with null. */
  onSetAttraction: (id: AttractionId, moria: number | null) => void;
  /** A Fthora is being placed: the button is pressed until it is placed or the placing is cancelled. */
  placingFthora: boolean;
  onFthora: () => void;
}

/**
 * What is being practised, read in one line above the Ladder; tapping it opens the choices. Setup is chosen once
 * per practice, so it stays folded and leaves the screen to the Ladder.
 */
/** An Attraction as its group names it: the Degree and which way it moves. */
const attractionLabel = ({ id }: AttractionState) => t(`attraction.${id}`);

export function PracticeSetup(props: PracticeSetupProps) {
  const { modeVariant, ladder, pitch } = props;
  const { open } = props;
  const panelId = useId();
  // The Intonation's text is highlighted while it sounds, as on its Mode's card.
  const [intonationPlaying, setIntonationPlaying] = useState(false);
  const intonationTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(intonationTimer.current), []);
  function playIntonation() {
    const played = props.onPlayIntonation();
    if (!played) return;
    window.clearTimeout(intonationTimer.current);
    setIntonationPlaying(true);
    intonationTimer.current = window.setTimeout(() => setIntonationPlaying(false), played.durationMs);
  }
  // Only the Mode and its Melos: its Genus and the pitch of Ni are theory the singer knows, and the line is kept
  // short for the Ladder. With no Mode, the Genus chosen is all there is to name.
  const title = modeVariant
    ? // A comma, not a dot: where the title wraps, a dot left at the line's end reads as a stray mark.
      `${t(`mode.${modeVariant.mode}`)}, ${t(`melos.${modeVariant.melos}`)}`
    : t(`genus.${ladder.genus}`);
  // With a Mode the warm-up is its Intonation, then the Ison on its Base: offered here, beside the choice.
  const base = modeVariant ? ladder.degrees.find((d) => d.isBase) : undefined;
  const isonOnBase = base !== undefined && props.isonDegreeId === base.id;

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
            {props.inviteMode && !open && <span className="setup__invite">{t("setup.chooseMode")}</span>}
          </span>
          <span className="setup__action">{open ? t("setup.close") : t("setup.change")}</span>
          {/* On a phone the word gives way to a chevron, so the box still reads as something to open. */}
          <span className="setup__chevron" aria-hidden="true" />
        </button>
        {/* Placing a Fthora starts here: then a Degree on the Ladder, then the Genus. */}
        <button type="button" className="setup__fthora" aria-pressed={props.placingFthora} onClick={props.onFthora}>
          {t("fthora.button")}
        </button>
      </div>

      <div id={panelId} className="setup__panel" hidden={!open}>
        <ModePicker choice={modeVariant} onChoose={props.onChooseModeVariant} onLeave={() => props.onChooseModeVariant(null)} />
        {props.intonation && (
          // The warm-up before practice: the Mode is just chosen, so its Intonation is sung here, not on the Modes page.
          <div className="setup__row setup__intonation">
            <span className="setup__text">
              <span className="setup__label">{t("modes.intonation")}</span>
              <span className={"setup__intonation-text" + (intonationPlaying ? " is-playing" : "")}>
                {intonationText(props.intonation)}
              </span>
            </span>
            {/* "Play" beside the word "Intonation": the long label wrapped the syllables on a small phone. */}
            <button type="button" className="secondary-button" aria-label={t("modes.playIntonation")} onClick={playIntonation}>
              {t("setup.playIntonation")}
            </button>
          </div>
        )}
        {base && (
          <div className="setup__row setup__ison">
            <span className="setup__text">
              <span className="setup__label">{t("ison.title")}</span>
              <span className="setup__value">{t("setup.isonOnBase", { degree: degreeLabel(base.name, base.octave) })}</span>
            </span>
            <button
              type="button"
              className="secondary-button"
              aria-label={t(isonOnBase ? "ison.stopLabel" : "setup.startIsonLabel", { degree: degreeLabel(base.name, base.octave) })}
              onClick={props.onToggleIsonOnBase}
            >
              {t(isonOnBase ? "ison.stop" : "setup.startIson")}
            </button>
          </div>
        )}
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
            <div className="setup__attractions-head">
              <span className="setup__label">{t("attractions.title")}</span>
              <span className="setup__unit">{t("attractions.unit")}</span>
            </div>
            <div className="setup__toggles">
              {/* Each move with every size its source gives: a size switches it on, the same size again off. */}
              {ladder.attractions.map((a) => (
                <div key={a.id} className={"setup__attraction" + (a.moria !== null ? " is-on" : "")} role="group" aria-label={attractionLabel(a)}>
                  <span className="setup__toggle-name">{attractionLabel(a)}</span>
                  <div className="setup__sizes">
                    {a.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className="setup__size"
                        aria-pressed={a.moria === size}
                        aria-label={t("attractions.size", { move: attractionLabel(a), n: Math.abs(size) })}
                        onClick={() => props.onSetAttraction(a.id, a.moria === size ? null : size)}
                      >
                        {Math.abs(size)}
                      </button>
                    ))}
                  </div>
                </div>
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
