import { isCardProgressRecord, type CardProgressRecord } from "../core/cards/cardReview";
import { isIsonVoice, type IsonVoice } from "../core/practice/isonVoice";
import { isModeVariantKey, type ModeVariantKey } from "../core/theory/modeVariants";
import { isPitchSettings, type PitchSettings } from "../core/practice/pitchSettings";
import { isLanguage, type Language } from "../i18n/translations";
import { isLadderState, type LadderState } from "../core/practice/PracticeSession";
import { isTheme, type Theme } from "./theme";
import { isLadderSides, type LadderSides } from "./ladderPlacement";
import { isStoredMetronomeSettings, restoreMetronomeSettings, type MetronomeSettings } from "../core/practice/metronomeSettings";

const PITCH_KEY = "echos.pitchSettings.v1";
const ISON_VOICE_KEY = "echos.isonVoice.v1";
const MODE_VARIANT_KEY = "echos.modeVariant.v1";
const METRONOME_KEY = "echos.metronome.v1";
const LANGUAGE_KEY = "echos.language.v1";
const THEME_KEY = "echos.theme.v1";
const LADDER_SIDES_KEY = "echos.ladderSides.v1";
const CARD_PROGRESS_KEY = "echos.cardProgress.v1";
const ISON_HELD_KEY = "echos.isonHeld.v1";
const LADDER_KEY = "echos.ladder.v1";

/** A value saved on this device, or undefined when there is none, it is invalid, or storage is unavailable. */
function load<T>(key: string, isValid: (value: unknown) => value is T): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or blocked storage: the setting simply isn't remembered.
  }
}

export const loadPitchSettings = () => load(PITCH_KEY, isPitchSettings);
export const savePitchSettings = (settings: PitchSettings) => save(PITCH_KEY, settings);
export const loadIsonVoice = () => load(ISON_VOICE_KEY, isIsonVoice);
export const saveIsonVoice = (voice: IsonVoice) => save(ISON_VOICE_KEY, voice);
/** null is saved when the student leaves the Mode Variant; it loads as no Mode Variant. */
export const loadModeVariant = () => load(MODE_VARIANT_KEY, isModeVariantKey);
export const saveModeVariant = (key: ModeVariantKey | null) => save(MODE_VARIANT_KEY, key);
/** Whether a Mode (or "No Mode") was ever chosen on this device; where storage is unavailable, assume it was. */
export const modeVariantWasChosen = () => {
  try {
    return localStorage.getItem(MODE_VARIANT_KEY) !== null;
  } catch {
    return true;
  }
};
/** The Genus, Attractions and Fthores on the Ladder, kept with the Mode Variant so a reload finds them as they were. */
export const loadLadderState = () => load(LADDER_KEY, isLadderState);
export const saveLadderState = (state: LadderState) => save(LADDER_KEY, state);
export const loadMetronomeSettings = (): MetronomeSettings | undefined => {
  const stored = load(METRONOME_KEY, isStoredMetronomeSettings);
  return stored && restoreMetronomeSettings(stored);
};
export const saveMetronomeSettings = (settings: MetronomeSettings) => save(METRONOME_KEY, settings);
export const loadLanguage = () => load(LANGUAGE_KEY, isLanguage);
export const saveLanguage = (language: Language) => save(LANGUAGE_KEY, language);
export const loadTheme = () => load(THEME_KEY, isTheme);
export const saveTheme = (theme: Theme) => save(THEME_KEY, theme);
export const loadLadderSides = () => load(LADDER_SIDES_KEY, isLadderSides);
export const saveLadderSides = (sides: LadderSides) => save(LADDER_SIDES_KEY, sides);
/** One record for every Deck: Card ids do not repeat across Decks. */
export const loadCardProgress = () => load(CARD_PROGRESS_KEY, isCardProgressRecord);
export const saveCardProgress = (progress: CardProgressRecord) => save(CARD_PROGRESS_KEY, progress);
/** Once a Degree has been held for the Ison, the student knows the gesture and the hint above the Ladder goes. */
export const loadIsonHeld = () => load(ISON_HELD_KEY, (value): value is true => value === true) ?? false;
export const saveIsonHeld = () => save(ISON_HELD_KEY, true);
