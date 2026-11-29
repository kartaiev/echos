import { useId, useState } from "react";
import type { AttractionState, Ladder, PitchState } from "../core/practice/PracticeSession";
import type { ModeVariantKey } from "../core/theory/modeVariants";
import { GENUS_IDS, type AttractionId, type GenusId } from "../core/theory/tuningSystems";
import { currentLanguage, noteLabel, t } from "../i18n/translations";
import { ModePicker } from "./ModePicker";
import { Segmented } from "./Segmented";

interface PracticeSetupProps {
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

/**
 * What the signs on the Ladder mean, for the Scale on screen: its Base, its Dominant Degrees and the moria numbers
 * between the keys. The marks are drawn as on the keys, so each line reads against what the student sees there.
 */
function LadderTerms({ ladder }: { ladder: Ladder }) {
  // A Degree is marked in every octave; it is named once.
  const names = (pick: (d: Ladder["degrees"][number]) => boolean) => [
    ...new Set(ladder.degrees.filter(pick).map((d) => t(`degree.${d.name}`))),
  ];
  const base = names((d) => d.isBase);
  // The Base can be a Dominant Degree too; the keys mark it Base, and so does this list.
  const dominants = names((d) => d.isDominant && !d.isBase);
  const list = new Intl.ListFormat(currentLanguage(), { type: "conjunction" });

  return (
    <dl className="setup__terms" aria-label={t("terms.label")}>
      {base.length > 0 && (
        <div className="setup__term">
          <dt className="setup__term-mark">{t("ladder.baseMark")}</dt>
          <dd>{t("terms.base", { degree: list.format(base) })}</dd>
        </div>
      )}
      {dominants.length > 0 && (
        <div className="setup__term">
          <dt className="setup__term-mark">{t("ladder.dominantMark")}</dt>
          <dd>{t("terms.dominant", { degrees: list.format(dominants) })}</dd>
        </div>
      )}
      <div className="setup__term">
        <dt className="setup__term-mark">{t("terms.moria")}</dt>
        <dd>{t("terms.moriaAbout")}</dd>
      </div>
    </dl>
  );
}

export function PracticeSetup(props: PracticeSetupProps) {
  const { modeVariant, ladder, pitch } = props;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const activeAttractions = ladder.attractions.filter((a) => a.active).map(attractionLabel);
  const title = modeVariant
    ? `${t(`mode.${modeVariant.mode}`)} · ${t(`melos.${modeVariant.melos}`)}`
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
          onClick={() => setOpen(!open)}
        >
          <span className="setup__text">
            <span className="setup__title">{title}</span>
            <span className="setup__details">{details.join(" · ")}</span>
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
        <LadderTerms ladder={ladder} />
        {ladder.attractions.length > 0 && (
          <div className="setup__attractions" role="group" aria-label={t("attractions.title")}>
            <span className="setup__label">{t("attractions.title")}</span>
            <p className="setup__about">{t("attractions.about")}</p>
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
