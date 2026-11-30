import { useEffect, useRef, useState } from "react";
import type { CadenceKind, ModeVariantDescription, PlayedIntonation } from "../core/practice/PracticeSession";
import { MELOS_IDS, MODE_IDS, type ModeId, type ModeVariantKey } from "../core/theory/modeVariants";
import type { DegreePosition } from "../core/theory/scale";
import { degreeLabel, t } from "../i18n/translations";
import { ModeJump, modeAnchor } from "./ModeJump";
import { ModeName } from "./ModeName";
import { intonationText } from "./intonationText";
import { modeSignGlyphs } from "./martyriaGlyphs";

interface ModesPageProps {
  describe: (key: ModeVariantKey) => ModeVariantDescription;
  onPlayIntonation: (key: ModeVariantKey) => PlayedIntonation | null;
  onPractise: (key: ModeVariantKey) => void;
}

const label = ({ name, octave }: DegreePosition) => degreeLabel(name, octave);

/*
 * Where each Mode's sign puts its ink, in Neanes at 100 units from the baseline origin: x, y (the top, negative is up),
 * width and height. The signs differ widely (the 1st and 4th tall and narrow, the 3rd long and flat), so each is
 * drawn into the same box by its own ink, centred, rather than at one font size.
 */
const MODE_SIGN_INK: Record<ModeId, readonly [number, number, number, number]> = {
  first: [42, -126, 51, 147],
  second: [36, -97, 134, 61],
  third: [36, -78, 189, 78],
  fourth: [31, -126, 62, 144],
  "plagal-first": [36, -97, 121, 90],
  "plagal-second": [36, -97, 159, 88],
  grave: [34, -57, 107, 56],
  "plagal-fourth": [36, -97, 130, 89],
};

/** A Mode's sign, fitted to the head of its card. */
function ModeSign({ mode }: { mode: ModeId }) {
  const [x, y, width, height] = MODE_SIGN_INK[mode];
  const pad = 4;
  return (
    <svg
      className="mode-card__sign"
      viewBox={`${x - pad} ${y - pad} ${width + 2 * pad} ${height + 2 * pad}`}
      aria-hidden="true"
      focusable="false"
    >
      <text x="0" y="0" fontSize="100">
        {modeSignGlyphs(mode)}
      </text>
    </svg>
  );
}
const keyOf = ({ mode, melos }: ModeVariantKey) => `${mode}/${melos}`;

/** A card for every Mode Variant: its theory, its Intonation, and the way to practise it. */
export function ModesPage({ describe, onPlayIntonation, onPractise }: ModesPageProps) {
  // The card whose Intonation is sounding; its text is highlighted until the Intonation ends.
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function playIntonation(key: ModeVariantKey) {
    const played = onPlayIntonation(key);
    if (!played) return;
    window.clearTimeout(timer.current);
    setPlayingKey(keyOf(key));
    timer.current = window.setTimeout(() => setPlayingKey(null), played.durationMs);
  }

  return (
    <section className="modes">
      <h2>{t("modes.title")}</h2>
      <ModeJump />
      {MODE_IDS.map((mode) => (
        <article key={mode} id={modeAnchor(mode)} className="mode-card">
          {/* The Mode's own sign heads its card, in cinnabar, as the sign of a Mode opens a piece in a chant book. */}
          <h3 tabIndex={-1} className="mode-card__title">
            <ModeSign mode={mode} />
            <span>
              <ModeName mode={mode} />
            </span>
          </h3>
          {MELOS_IDS.map((melos) => {
            const key = { mode, melos };
            const variant = describe(key);
            const cadencesOf = (kind: CadenceKind) =>
              variant.cadences.value.filter((c) => c.kind === kind).map((c) => label(c.degree));
            const isPlaying = playingKey === keyOf(key);
            // Sixteen cards carry the same two buttons; each is read with its own Mode Variant.
            const variantName = `${t(`mode.${mode}`)}, ${t(`melos.${melos}`)}`;
            return (
              <div key={melos} className="mode-card__variant">
                <h4>{t(`melos.${melos}`)}</h4>
                <dl>
                  <dt>{t("modes.genus")}</dt>
                  <dd>{t(`genus.${variant.genus}`)}</dd>
                  <dt>{t("modes.base")}</dt>
                  <dd>{label(variant.base)}</dd>
                  <dt>{t("modes.dominants")}</dt>
                  <dd>{variant.dominants.map(label).join(" · ")}</dd>
                  <dt>{t("modes.cadences")}</dt>
                  <dd>
                    {(["complete", "incomplete"] as const).map((kind) =>
                      cadencesOf(kind).length > 0 ? (
                        <span key={kind} className="mode-card__cadence">
                          {t(`modes.cadence.${kind}`, { degrees: cadencesOf(kind).join(" · ") })}
                        </span>
                      ) : null,
                    )}
                  </dd>
                  {/* No row at all where the Intonation is not known yet. */}
                  {variant.intonation && (
                    <>
                      <dt>{t("modes.intonation")}</dt>
                      <dd>
                        <span className={"mode-card__intonation" + (isPlaying ? " is-playing" : "")}>
                          {intonationText(variant.intonation)}
                        </span>
                      </dd>
                    </>
                  )}
                </dl>
                <div className="mode-card__actions">
                  {variant.intonation && (
                    <button
                      type="button"
                      className="secondary-button"
                      aria-label={`${t("modes.playIntonation")}: ${variantName}`}
                      onClick={() => playIntonation(key)}
                    >
                      {t("modes.playIntonation")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary-button"
                    aria-label={`${t("modes.practise")}: ${variantName}`}
                    onClick={() => onPractise(key)}
                  >
                    {t("modes.practise")}
                  </button>
                </div>
              </div>
            );
          })}
        </article>
      ))}
    </section>
  );
}
