import type { AudioOutput, PlayingClickTrack, PlayingSound } from "../../audio/AudioOutput";
import { MARTYRIA, martyriaAnywhere, martyriaOf, type Martyria } from "../theory/martyria";
import { cadencesOf, MODE_VARIANTS, type Cadence, type ModeVariant, type ModeVariantKey } from "../theory/modeVariants";
import { FTHORA_GENERA, FTHORES, fthoraSign, type FthoraGenus, type FthoraSign } from "../theory/fthora";
import { buildScale, degreeId, degreeIndex, nearestPosition, positionAt, type DegreePosition, type ScaleDegree } from "../theory/scale";
import {
  DEGREE_NAMES,
  GENUS_IDS,
  PMC_1881,
  type Attraction,
  type AttractionId,
  type DegreeName,
  type GenusId,
  type IntervalCycle,
  type ReviewStatus,
  type SourcedValue,
  type TuningSystemId,
} from "../theory/tuningSystems";
import { DEFAULT_PITCH_SETTINGS, niFrequency, soundingNote, type PitchSettings } from "./pitchSettings";
import type { NoteName } from "../theory/westernPitch";
import { DEFAULT_ISON_VOICE, type IsonVoice } from "./isonVoice";
import { readVoice, type VoiceReading } from "./voiceCheck";
import { TEMPO_PRESETS, tempoPreset, tempoPresetOf, type TempoPreset, type TempoPresetId } from "../theory/tempoPresets";
import { chronosMs, clampTempo, DEFAULT_METRONOME_SETTINGS, type MetronomeSettings } from "./metronomeSettings";

export type { PitchSettings, ReferencePitch, Register } from "./pitchSettings";
export type { IsonVoice } from "./isonVoice";
export type { VoiceReading } from "./voiceCheck";
export type { Grouping, MetronomeSettings } from "./metronomeSettings";
export type { TempoPreset, TempoPresetId } from "../theory/tempoPresets";
export type { Martyria, MartyriaFthora, RootSign } from "../theory/martyria";
export type { AttractionId } from "../theory/tuningSystems";
export type { Cadence, CadenceKind } from "../theory/modeVariants";
export type { FthoraGenus, FthoraSign } from "../theory/fthora";
export { FTHORA_GENERA } from "../theory/fthora";

const DEGREE_DURATION_MS = 1200;
/** One Chronos of an Intonation or a sung Scale: 100 chronoi a minute, in Boyer's standard Medium-Moderate range. */
const INTONATION_CHRONOS_MS = chronosMs(100);
/** Degrees and Intonations always sing "a" at full volume; only the Ison voice is adjustable. */
const SUNG_VOWEL = "a";
const SUNG_VOLUME = 1;
/** The breath between a Degree and the same Degree sung again, as a duduk player tongues a repeated note. */
const REPEAT_GAP_MS = 70;

/** The ladder covers the range most Modes use: low Ke to high Ga'. */
const LADDER_LOWEST: DegreePosition = { name: "Ke", octave: -1 };
const LADDER_HIGHEST: DegreePosition = { name: "Ga", octave: 1 };
const LOWEST_INDEX = degreeIndex(LADDER_LOWEST);
const HIGHEST_INDEX = degreeIndex(LADDER_HIGHEST);
/**
 * Keys the Ladder keeps on each side of a pivot: a fifth. A melody often goes on a fifth from the Degree a Fthora
 * renamed (the 1st Eothinon Doxasticon goes from the new low Ke down to the new low Pa), so where the Ladder ends
 * closer than that, it gets more keys.
 */
const ROOM_AROUND_PIVOT = 4;

/**
 * A Fthora in the chain. It stands on a key of the Ladder, named by its place in the plain Scale (Degrees from Ni,
 * as `degreeIndex` counts them), which becomes `position` of `genus`; `placedOn` is the name the key had then.
 */
interface PlacedFthora {
  key: number;
  position: DegreePosition;
  placedOn: string;
  genus: FthoraGenus;
  sign: FthoraSign;
}

/** A Scale on the Ladder's keys and the Genus it sounds in; `lowestKey` is the place of the first key. */
interface LadderScale {
  degrees: ScaleDegree[];
  genus: GenusId;
  lowestKey: number;
}

/** Pitch settings plus what they mean in sound, for display. */
export interface PitchState extends PitchSettings {
  /** The note Ni sounds at in the current Register, before fine adjustment. */
  niNote: NoteName;
  niHz: number;
}

export interface PracticeSessionOptions {
  audio: AudioOutput;
  /** Settings restored from the device; defaults to Ni = C3, male register. */
  pitchSettings?: PitchSettings;
  /** Ison vowel and volume restored from the device. */
  isonVoice?: IsonVoice;
  /** The Mode Variant last chosen on this device; restoring it makes no sound. */
  modeVariant?: ModeVariantKey;
  /** Tempo and grouping restored from the device; restoring them makes no sound. */
  metronome?: MetronomeSettings;
  /** The Genus, Attractions and Fthores restored from the device; whatever no longer fits is left off. */
  ladder?: LadderState;
}

/**
 * What the student set on the Ladder beyond the Mode Variant, as kept on the device: the Genus chosen by hand, the
 * Attractions switched on, and the Fthores in the order placed, each by the key it stands on and its sign.
 */
export interface LadderState {
  genus: GenusId;
  attractions: Partial<Record<AttractionId, number>>;
  fthores: { key: number; sign: FthoraSign }[];
  /** False while the last Fthora is set aside, to hear the Scale before it. */
  lastShown: boolean;
}

/** A Ladder state in the right shape; the session itself checks that its Attractions and Fthores still fit. */
export function isLadderState(value: unknown): value is LadderState {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (GENUS_IDS as readonly unknown[]).includes(v.genus) &&
    typeof v.attractions === "object" &&
    v.attractions !== null &&
    !Array.isArray(v.attractions) &&
    Object.values(v.attractions).every((m) => typeof m === "number") &&
    Array.isArray(v.fthores) &&
    v.fthores.every(
      (f: unknown) =>
        typeof f === "object" && f !== null && Number.isInteger((f as { key: unknown }).key) && typeof (f as { sign: unknown }).sign === "string",
    ) &&
    typeof v.lastShown === "boolean"
  );
}

export interface LadderDegree extends Omit<ScaleDegree, "frequency"> {
  /** Size of the interval to the Degree above, or null for the top Degree. */
  moriaToNext: number | null;
  /** The home Degree of the chosen Mode Variant. */
  isBase: boolean;
  /** A Degree of structural weight in the chosen Mode Variant. */
  isDominant: boolean;
  /** How the Degree is marked in the score in this Genus. */
  martyria: Martyria;
  /** Moria an active Attraction moves this Degree by, or null. */
  attraction: number | null;
  /** Where the Degree was before the Fthora moved it, in moria; null when it did not move or no Fthora shows. */
  before: number | null;
  /** The name this key has in the Scale before any Fthora, when a Fthora has given it another; else null. */
  formerName: DegreePosition | null;
}

/**
 * The last Fthora of the chain: the key it stands on (by its name now), the name that key had when the Fthora was
 * placed, the Genus it brings in, the sign drawn there, and whether its Scale shows.
 */
export interface FthoraState {
  degreeId: string;
  placedOn: string;
  genus: FthoraGenus;
  sign: FthoraSign;
  /** False while the student listens to the Scale before the Fthora; the Fthora stays placed. */
  shown: boolean;
}

/**
 * An Attraction the student can switch on: the chosen Mode Variant's, or with no Mode Variant (or under a Fthora
 * of another Genus) every one of the sounding Genus, with all the sizes its Mode Variants give.
 */
export interface AttractionState {
  id: AttractionId;
  /** The Degree it moves: in `octave` only where given, else in every octave. */
  degree: DegreeName;
  octave?: number;
  /** The sizes in moria the source gives, smallest first; negative lowers. */
  sizes: readonly number[];
  /** The size it moves the Degree by now, or null while it is off. */
  moria: number | null;
  /** The size is the project's assumption, not a source's (ADR-0016). */
  assumed: boolean;
  source: string;
  reviewStatus: ReviewStatus;
}

/** Positions in moria from Ni that the ladder is drawn between. */
export interface DrawingRange {
  lowestMoria: number;
  highestMoria: number;
}

export interface Ladder {
  degrees: LadderDegree[];
  genus: GenusId;
  /** Moria from the lowest to the highest Degree on the ladder in this Genus. */
  totalMoria: number;
  /**
   * The same for every Genus of the Tuning System, so that switching Genus moves only the Degrees that
   * change; a Fthora widens it only as far as it moves Degrees beyond. The UI draws the ladder between these.
   */
  drawingRange: DrawingRange;
  tuningSystemId: TuningSystemId;
  moriaPerOctave: number;
  /** Bibliographic citation of the interval values; shown as written, not translated. */
  source: string;
  /** Bibliographic citation of the Martyria. */
  martyriaSource: string;
  attractions: AttractionState[];
  fthora: FthoraState | null;
  /** Every Fthora that shapes the Scale now, in the order placed, with the key it stands on. */
  fthores: { degreeId: string; sign: FthoraSign }[];
  /** Bibliographic citation of the Fthores. */
  fthoraSource: string;
}

/** A Degree as the Theory tables show it: position, sound and Martyria in one Genus. */
export interface TableDegree extends ScaleDegree {
  moriaToNext: number | null;
  martyria: Martyria;
}

/** Everything the Theory tables show for one Genus of the Tuning System, with sources. */
export interface ScaleDescription {
  genus: GenusId;
  tuningSystemId: TuningSystemId;
  moriaPerOctave: number;
  intervals: SourcedValue<IntervalCycle>;
  degrees: TableDegree[];
  martyriaSource: string;
  attractions: readonly SourcedValue<Attraction>[];
}

/** What an Intonation shows while it plays. */
export interface PlayedIntonation {
  text: string;
  greekText: string;
  durationMs: number;
}

export interface MetronomeState extends MetronomeSettings {
  running: boolean;
  /** The preset whose range holds the tempo, or null below the slowest. */
  tempoPreset: TempoPresetId | null;
  /**
   * Which Chronos of the group is sounding, from 1; not grouped, which chronos since the start. Null while stopped or
   * before the first click is heard.
   */
  count: number | null;
}

/** Everything a Mode Variant card shows. */
export interface ModeVariantDescription extends ModeVariant {
  cadences: SourcedValue<Cadence[]>;
  source: string;
  reviewStatus: ReviewStatus;
}

/** A Fthora the student can place on a Degree: the Degree it makes of it, its Genus and the sign drawn there. */
export interface FthoraChoice {
  genus: FthoraGenus;
  degree: DegreeName;
  sign: FthoraSign;
}

export interface IsonState extends IsonVoice {
  /** The Degree the Ison holds, or null when it is silent. */
  degreeId: string | null;
}

const variantOf = ({ mode, melos }: ModeVariantKey) => MODE_VARIANTS[mode][melos].value;

export type PracticeSession = ReturnType<typeof createPracticeSession>;

export function createPracticeSession({
  audio,
  pitchSettings = DEFAULT_PITCH_SETTINGS,
  isonVoice = DEFAULT_ISON_VOICE,
  modeVariant,
  metronome = DEFAULT_METRONOME_SETTINGS,
  ladder,
}: PracticeSessionOptions) {
  const tuningSystem = PMC_1881;
  let chosenVariant: ModeVariantKey | null = modeVariant ?? null;
  let genus: GenusId = chosenVariant ? variantOf(chosenVariant).genus : "diatonic";
  let settings = pitchSettings;
  let voice = isonVoice;
  let currentDegreeSound: PlayingSound | null = null;
  /** An Intonation or a Scale played as a sequence; starting another one stops it. */
  let phraseSounds: PlayingSound[] = [];
  let ison: { degreeId: string; frequency: number; sound: PlayingSound } | null = null;
  /** The Attractions switched on, each with the size it moves its Degree by. */
  let activeAttractions = new Map<AttractionId, number>();
  let tempo = metronome;
  let clicks: PlayingClickTrack | null = null;
  /** The Fthores on the Ladder, each placed on the Scale the ones before it made. */
  let fthores: PlacedFthora[] = [];
  /** False while the student listens to the Scale before the last Fthora; it stays placed. */
  let lastShown = true;
  const appliedCount = () => (lastShown ? fthores.length : fthores.length - 1);

  const buildScaleIn = (g: GenusId) =>
    buildScale({ tuningSystem, genus: g, referencePitchHz: niFrequency(settings), lowest: LADDER_LOWEST, highest: LADDER_HIGHEST });
  const attractionsIn = (g: GenusId) => tuningSystem.attractions.filter((a) => a.value.genus === g);
  /**
   * The Attractions offered in a Genus: the chosen Mode Variant's when it is in that Genus, else every one of the
   * Genus. One per move, its sizes merged, in the Ladder's order from Ni up.
   */
  const offeredIn = (g: GenusId) => {
    const variant = chosenVariant && variantOf(chosenVariant).genus === g ? chosenVariant : null;
    const merged = new Map<AttractionId, Omit<AttractionState, "moria">>();
    for (const { value, source, reviewStatus } of attractionsIn(g)) {
      if (variant && !value.modes.some((m) => m.mode === variant.mode && m.melos === variant.melos)) continue;
      const known = merged.get(value.id);
      if (!known) {
        const { id, degree, octave, sizes, assumed } = value;
        merged.set(id, { id, degree, ...(octave === undefined ? {} : { octave }), sizes, assumed, source, reviewStatus });
        continue;
      }
      merged.set(value.id, {
        ...known,
        sizes: [...new Set([...known.sizes, ...value.sizes])].sort((a, b) => Math.abs(a) - Math.abs(b)),
        assumed: known.assumed && value.assumed,
        source: known.source.includes(source) ? known.source : `${known.source}; ${source}`,
      });
    }
    return [...merged.values()].sort(
      (a, b) => DEGREE_NAMES.indexOf(a.degree) - DEGREE_NAMES.indexOf(b.degree) || a.sizes[0]! - b.sizes[0]!,
    );
  };
  /** The size an offered Attraction moves its Degree by now, or null while off. */
  const sizeOf = ({ id, sizes }: { id: AttractionId; sizes: readonly number[] }) => {
    const size = activeAttractions.get(id);
    return size !== undefined && sizes.includes(size) ? size : null;
  };
  const shiftsIn = (g: GenusId) =>
    offeredIn(g).flatMap((a) => {
      const moria = sizeOf(a);
      return moria === null ? [] : [{ name: a.degree, moria, ...(a.octave === undefined ? {} : { octave: a.octave }) }];
    });
  /**
   * The keys of the Ladder, as places in the plain Scale: low Ke to high Ga, and a fifth beyond every placed pivot.
   * A Fthora set aside with Before keeps its room, so Before and After have the same keys.
   */
  const keyRange = () => ({
    lowest: Math.min(LOWEST_INDEX, ...fthores.map((f) => f.key - ROOM_AROUND_PIVOT)),
    highest: Math.max(HIGHEST_INDEX, ...fthores.map((f) => f.key + ROOM_AROUND_PIVOT)),
  });
  /** The Scale before any Fthora: the Genus of the Mode Variant or the one chosen by hand. */
  const buildBaseScale = () => {
    const { lowest, highest } = keyRange();
    return buildScale({
      tuningSystem,
      genus,
      referencePitchHz: niFrequency(settings),
      lowest: positionAt(lowest),
      highest: positionAt(highest),
      shifts: shiftsIn(genus),
    });
  };
  /**
   * The Scale after the first `count` Fthores. Each lays its Genus around its pivot, which keeps the pitch it has
   * in the Scale before and takes the Fthora's name; the keys keep their places and take the names around it.
   */
  const scaleAfter = (count: number): LadderScale => {
    const { lowest, highest } = keyRange();
    let current: LadderScale = { degrees: buildBaseScale(), genus, lowestKey: lowest };
    for (const f of fthores.slice(0, count)) {
      const shift = degreeIndex(f.position) - f.key;
      current = {
        genus: f.genus,
        lowestKey: lowest,
        degrees: buildScale({
          tuningSystem,
          genus: f.genus,
          referencePitchHz: niFrequency(settings),
          lowest: positionAt(lowest + shift),
          highest: positionAt(highest + shift),
          shifts: shiftsIn(f.genus),
          pivot: { degree: f.position, moria: current.degrees[f.key - lowest]!.moria },
        }),
      };
    }
    return current;
  };
  let { degrees: scale, genus: sounding, lowestKey } = scaleAfter(appliedCount());

  /** The Fthores a key can take, on the Scale it would be placed on. */
  function choicesOn(on: LadderScale, key: number): (FthoraChoice & { position: DegreePosition })[] {
    const here = on.degrees[key - on.lowestKey]!;
    const diatonic = DEGREE_NAMES.filter((name) => on.genus !== "diatonic" || name !== here.name).map((name) => {
      const position = nearestPosition(name, degreeIndex(here));
      return { genus: "diatonic" as const, degree: name, sign: fthoraSign(tuningSystem, "diatonic", position), position };
    });
    const chromatic = FTHORA_GENERA.filter((g) => g !== "diatonic" && g !== on.genus).map((g) => ({
      genus: g,
      degree: here.name,
      sign: fthoraSign(tuningSystem, g, here),
      position: { name: here.name, octave: here.octave },
    }));
    return [...diatonic, ...chromatic];
  }

  /** The key a Degree of the current Scale is on. */
  function keyOf(id: string) {
    const index = scale.findIndex((d) => d.id === id);
    if (index < 0) throw new Error(`Unknown Degree: ${id}`);
    return lowestKey + index;
  }

  /** A Fthora on the key of the last one, or placed while the last is set aside, takes the last one's place. */
  const replacesLast = (key: number) => fthores.length > 0 && (!lastShown || fthores.at(-1)!.key === key);

  function findDegree(degreeId: string) {
    const degree = scale.find((d) => d.id === degreeId);
    if (!degree) throw new Error(`Unknown Degree: ${degreeId}`);
    return degree;
  }

  /** Sing one Degree, cutting off the previous one like a single voice. */
  function singDegree(frequency: number) {
    currentDegreeSound?.stop();
    currentDegreeSound = audio.playSound({ kind: "degree", frequency, durationMs: DEGREE_DURATION_MS, vowel: SUNG_VOWEL, volume: SUNG_VOLUME });
  }

  /** Sing Degrees one after another, stopping any phrase still sounding; returns the total length. */
  function singPhrase(kind: "intonation" | "degree", steps: { frequency: number; durationMs: number }[]): number {
    phraseSounds.forEach((sound) => sound.stop());
    let startMs = 0;
    phraseSounds = steps.map(({ frequency, durationMs }, i) => {
      // A Degree sung again right after itself is sung anew: the first stops a little sooner, so two are heard.
      const sungAgain = steps[i + 1]?.frequency === frequency;
      const sounding = sungAgain ? Math.max(durationMs / 2, durationMs - REPEAT_GAP_MS) : durationMs;
      const sound = audio.playSound({ kind, frequency, startMs, durationMs: sounding, vowel: SUNG_VOWEL, volume: SUNG_VOLUME });
      startMs += durationMs;
      return sound;
    });
    return startMs;
  }

  function findIn(g: GenusId, degreeId: string) {
    const degree = buildScaleIn(g).find((d) => d.id === degreeId);
    if (!degree) throw new Error(`Unknown Degree: ${degreeId}`);
    return degree;
  }

  function holdIson(degreeId: string) {
    const { frequency } = findDegree(degreeId);
    ison?.sound.stop();
    const sound = audio.playSound({ kind: "ison", frequency, durationMs: null, vowel: voice.vowel, volume: voice.volume });
    ison = { degreeId, frequency, sound };
  }

  function startClicks() {
    clicks?.stop();
    const accentEvery = tempo.grouping === 1 ? null : tempo.grouping;
    clicks = audio.playClickTrack({ intervalMs: chronosMs(tempo.chronoiPerMinute), accentEvery, volume: tempo.volume });
  }

  function stopClicks() {
    clicks?.stop();
    clicks = null;
  }

  /**
   * A running metronome starts again from the first of the group, so the count and the accent stay together. A new
   * volume alone only makes the clicks louder or softer: the beat goes on.
   */
  function changeTempo(change: Partial<MetronomeSettings>) {
    const next = { ...tempo, ...change };
    const previous = tempo;
    tempo = {
      chronoiPerMinute: clampTempo(next.chronoiPerMinute),
      grouping: next.grouping,
      volume: Math.min(1, Math.max(0, next.volume)),
    };
    if (!clicks) return;
    if (tempo.chronoiPerMinute !== previous.chronoiPerMinute || tempo.grouping !== previous.grouping) startClicks();
    else if (tempo.volume !== previous.volume) clicks.setVolume(tempo.volume);
  }

  function currentCount(): number | null {
    if (!clicks) return null;
    const elapsed = clicks.elapsedMs();
    if (elapsed < 0) return null;
    const chronos = Math.floor(elapsed / chronosMs(tempo.chronoiPerMinute));
    // Not grouped, the count runs on (1, 2, 3 and so on), so each chronos is still a new beat to show.
    return tempo.grouping === 1 ? chronos + 1 : (chronos % tempo.grouping) + 1;
  }

  function stopIson() {
    ison?.sound.stop();
    ison = null;
  }

  /** A new Genus or Mode Variant starts from the plain Scale: no Attraction, no Fthora. */
  function clearAttractions() {
    activeAttractions = new Map();
    fthores = [];
    lastShown = true;
  }

  /**
   * After the Scale changes, the Ison stays on its key, under the key's new name if a Fthora renamed it; it is
   * left alone if the key did not move.
   */
  function rebuildScale() {
    const isonKey = ison ? keyOf(ison.degreeId) : 0;
    ({ degrees: scale, genus: sounding, lowestKey } = scaleAfter(appliedCount()));
    if (!ison) return;
    const key = scale[isonKey - lowestKey]!;
    if (key.frequency !== ison.frequency) holdIson(key.id);
    else ison = { ...ison, degreeId: key.id };
  }

  /** Place a Fthora on a key of the Ladder, by its sign; throws where the key cannot take it. */
  function placeFthoraOn(key: number, sign: FthoraSign) {
    if (replacesLast(key)) fthores = fthores.slice(0, -1);
    lastShown = true;
    const on = scaleAfter(fthores.length);
    const here = on.degrees[key - on.lowestKey];
    const choice = here && choicesOn(on, key).find((c) => c.sign === sign);
    if (!here || !choice) throw new Error(`No Fthora ${sign} on key ${key}`);
    fthores = [...fthores, { key, position: choice.position, placedOn: here.id, genus: choice.genus, sign }];
  }

  /**
   * Set the Ladder as it was left: the Genus (unless a Mode Variant gives it), the Attractions whose size its
   * source still gives, and the Fthores in their order, up to the first that no longer fits.
   */
  function restoreLadder(state: LadderState) {
    if (!chosenVariant) genus = state.genus;
    const sizes = new Map<AttractionId, number[]>();
    for (const { value } of tuningSystem.attractions) sizes.set(value.id, [...(sizes.get(value.id) ?? []), ...value.sizes]);
    for (const [id, moria] of Object.entries(state.attractions) as [AttractionId, number][])
      if (sizes.get(id)?.includes(moria)) activeAttractions.set(id, moria);
    for (const { key, sign } of state.fthores) {
      try {
        placeFthoraOn(key, sign);
      } catch {
        break;
      }
    }
    lastShown = state.lastShown || fthores.length === 0;
    rebuildScale();
  }
  if (ladder) restoreLadder(ladder);

  const allPositions = GENUS_IDS.flatMap((g) => buildScaleIn(g).map((d) => d.moria));
  const genusRange: DrawingRange = { lowestMoria: Math.min(...allPositions), highestMoria: Math.max(...allPositions) };
  /** The range of every Genus, widened only as far as a shown Fthora moves the Scale (or its ghosts) beyond it. */
  const drawingRangeFor = (...scales: readonly ScaleDegree[][]): DrawingRange => {
    const moria = scales.flatMap((sc) => sc.map((d) => d.moria));
    return {
      lowestMoria: Math.min(genusRange.lowestMoria, ...moria),
      highestMoria: Math.max(genusRange.highestMoria, ...moria),
    };
  };

  return {
    ladder(): Ladder {
      const variant = chosenVariant && variantOf(chosenVariant);
      const baseId = variant ? degreeId(variant.base) : null;
      const dominantIds = new Set(variant?.dominants.map(degreeId));
      const shifts = shiftsIn(sounding);
      const plain = buildBaseScale();
      const before = lastShown && fthores.length > 0 ? scaleAfter(fthores.length - 1).degrees : null;
      // Base and Dominant belong to keys: a Fthora that renames a key leaves its mark where it was.
      const degrees = scale.map(({ frequency: _, ...d }, i) => {
        const next = scale[i + 1];
        const former = plain[i]!;
        const earlier = before?.[i]?.moria ?? null;
        return {
          ...d,
          moriaToNext: next ? next.moria - d.moria : null,
          isBase: former.id === baseId,
          isDominant: dominantIds.has(former.id),
          martyria: martyriaAnywhere(sounding, d),
          attraction: shifts.find(({ name, octave }) => name === d.name && (octave === undefined || octave === d.octave))?.moria ?? null,
          before: earlier !== null && earlier !== d.moria ? earlier : null,
          formerName: former.id === d.id ? null : { name: former.name, octave: former.octave },
        };
      });
      const last = fthores.at(-1);
      return {
        degrees,
        genus,
        totalMoria: scale[scale.length - 1]!.moria - scale[0]!.moria,
        drawingRange: drawingRangeFor(scale, before ?? []),
        tuningSystemId: tuningSystem.id,
        moriaPerOctave: tuningSystem.moriaPerOctave,
        source: tuningSystem.genera[genus].source,
        martyriaSource: MARTYRIA[sounding].source,
        fthora: last
          ? { degreeId: scale[last.key - lowestKey]!.id, placedOn: last.placedOn, genus: last.genus, sign: last.sign, shown: lastShown }
          : null,
        fthores: fthores.slice(0, appliedCount()).map((f) => ({ degreeId: scale[f.key - lowestKey]!.id, sign: f.sign })),
        fthoraSource: FTHORES.source,
        attractions: offeredIn(sounding).map((a) => ({ ...a, moria: sizeOf(a) })),
      };
    },
    pitchSettings(): PitchState {
      return { ...settings, niNote: soundingNote(settings.referencePitch.note, settings.register), niHz: niFrequency(settings) };
    },
    /** Change the Reference Pitch and/or Register; the next Degree played sounds at the new pitch. */
    setPitchSettings(change: Partial<PitchSettings>) {
      settings = { ...settings, ...change };
      rebuildScale();
    },
    /** Switch the Scale to another Genus by hand; this leaves the Mode Variant. */
    setGenus(next: GenusId) {
      chosenVariant = null;
      genus = next;
      clearAttractions();
      rebuildScale();
    },
    /**
     * Choose a Mode Variant: the Scale takes its Genus. A sounding Ison moves to the Base; a silent one stays
     * silent, so the student can look through Modes without sound.
     */
    setModeVariant(next: ModeVariantKey) {
      chosenVariant = next;
      const variant = variantOf(next);
      genus = variant.genus;
      clearAttractions();
      rebuildScale();
      const baseId = degreeId(variant.base);
      if (ison && ison.degreeId !== baseId) holdIson(baseId);
    },
    /**
     * Sing the Intonation of a Mode Variant in its Genus, without changing the practice screen. The Ison keeps
     * sounding; an Intonation still playing stops. Returns null where the source gives no Intonation.
     */
    playIntonation(key: ModeVariantKey): PlayedIntonation | null {
      const variant = variantOf(key);
      if (!variant.intonation) return null;
      // Built over the Intonation's own range: one may go below the Ladder (Boyer's 4th Mode reaches the low Di).
      const indices = variant.intonation.steps.map(({ degree }) => degreeIndex(degree));
      const variantScale = buildScale({
        tuningSystem,
        genus: variant.genus,
        referencePitchHz: niFrequency(settings),
        lowest: positionAt(Math.min(LOWEST_INDEX, ...indices)),
        highest: positionAt(Math.max(HIGHEST_INDEX, ...indices)),
      });
      const durationMs = singPhrase(
        "intonation",
        variant.intonation.steps.map(({ degree, chronoi }) => ({
          frequency: variantScale.find((d) => d.id === degreeId(degree))!.frequency,
          durationMs: chronoi * INTONATION_CHRONOS_MS,
        })),
      );
      return { text: variant.intonation.text, greekText: variant.intonation.greekText, durationMs };
    },
    /**
     * Place a Fthora on a Degree, by its sign. The Degree keeps its pitch and becomes the Fthora's Degree of its
     * Genus (a Chromatic Fthora keeps the name); the whole Scale follows, and every key takes its new name. It is
     * added to the Fthores already placed, unless it replaces the last (on the same key, or set aside). A
     * sounding Ison stays on its key.
     */
    placeFthora(id: string, sign: FthoraSign) {
      placeFthoraOn(keyOf(id), sign);
      rebuildScale();
    },
    /**
     * The Fthores a Degree can take, each with the sign it draws: every Diatonic one that changes it, then the
     * Chromatic ones of the other Genera. On the key of the last Fthora, they replace it.
     */
    fthoraChoices(id: string): FthoraChoice[] {
      const key = keyOf(id);
      const on = scaleAfter(replacesLast(key) ? fthores.length - 1 : fthores.length);
      return choicesOn(on, key).map(({ genus: g, degree, sign }) => ({ genus: g, degree, sign }));
    },
    /** Hear the Scale before the last Fthora (false) or with it (true); the Fthora stays where it is. */
    showFthora(shown: boolean) {
      if (fthores.length === 0 || lastShown === shown) return;
      lastShown = shown;
      rebuildScale();
    },
    /** Take the last Fthora off; the ones before it stay. */
    clearFthora() {
      if (fthores.length === 0) return;
      fthores = fthores.slice(0, -1);
      lastShown = true;
      rebuildScale();
    },
    /** Back to free practice: the Genus and the Ison stay as they are, nothing is marked, Attractions are off. */
    leaveModeVariant() {
      chosenVariant = null;
      clearAttractions();
      rebuildScale();
    },
    /**
     * Switch an offered Attraction on at one of the sizes its source gives, or off with null; a sounding Ison on that
     * Degree moves with it. A Degree moves one way at a time, so switching one on switches off any other on it.
     */
    setAttraction(id: AttractionId, moria: number | null) {
      const offered = offeredIn(sounding);
      const attraction = offered.find((a) => a.id === id);
      if (!attraction) throw new Error(`No Attraction ${id} in ${sounding}`);
      if (moria === null) activeAttractions.delete(id);
      else {
        if (!attraction.sizes.includes(moria)) throw new Error(`No size ${moria} for Attraction ${id}`);
        for (const other of offered) if (other.degree === attraction.degree && other.id !== id) activeAttractions.delete(other.id);
        activeAttractions.set(id, moria);
      }
      rebuildScale();
    },
    /** The theory of a Mode Variant for its card, without choosing it. */
    describeModeVariant({ mode, melos }: ModeVariantKey): ModeVariantDescription {
      const { value, source, reviewStatus } = MODE_VARIANTS[mode][melos];
      return { ...value, cadences: cadencesOf(value), source, reviewStatus };
    },
    modeVariant(): ModeVariantKey | null {
      return chosenVariant && { ...chosenVariant };
    },
    /** The Genus, Attractions and Fthores as set now, to keep on the device. */
    ladderState(): LadderState {
      return {
        genus,
        attractions: Object.fromEntries(activeAttractions),
        fthores: fthores.map(({ key, sign }) => ({ key, sign })),
        lastShown,
      };
    },
    playDegree(degreeId: string) {
      singDegree(findDegree(degreeId).frequency);
    },
    /** For the Theory tables: a Genus with every Degree, its sound, Martyria and sources, as the source gives it. */
    describeScale(g: GenusId): ScaleDescription {
      const degrees = buildScaleIn(g);
      return {
        genus: g,
        tuningSystemId: tuningSystem.id,
        moriaPerOctave: tuningSystem.moriaPerOctave,
        intervals: tuningSystem.genera[g],
        degrees: degrees.map((d, i) => {
          const next = degrees[i + 1];
          return { ...d, moriaToNext: next ? next.moria - d.moria : null, martyria: martyriaOf(g, d)! };
        }),
        martyriaSource: MARTYRIA[g].source,
        attractions: attractionsIn(g),
      };
    },
    /** Play a Degree of any Genus, leaving the practice screen as it is. */
    playDegreeIn(g: GenusId, degreeId: string) {
      singDegree(findIn(g, degreeId).frequency);
    },
    /** Sing a Genus from Ni up to Ni', one Chronos at the Medium tempo per Degree. */
    playScale(g: GenusId): { durationMs: number } {
      const octave = buildScaleIn(g).filter((d) => d.octave === 0 || d.id === "Ni'");
      return { durationMs: singPhrase("degree", octave.map(({ frequency }) => ({ frequency, durationMs: INTONATION_CHRONOS_MS }))) };
    },
    /** Hold the Ison on a Degree; it keeps sounding while Degrees are played, until moved or stopped. */
    setIson: holdIson,
    stopIson,
    /** Stop the Ison if it already holds this Degree, otherwise hold it there (the long press on the ladder). */
    toggleIson(degreeId: string) {
      if (ison?.degreeId === degreeId) stopIson();
      else holdIson(degreeId);
    },
    ison(): IsonState {
      return { degreeId: ison?.degreeId ?? null, ...voice };
    },
    metronome(): MetronomeState {
      return {
        ...tempo,
        running: clicks !== null,
        tempoPreset: tempoPresetOf(tempo.chronoiPerMinute),
        count: currentCount(),
      };
    },
    /** Change tempo, grouping and/or volume; the tempo is kept to a whole number of chronoi a minute from 40 to 320. */
    setMetronome: changeTempo,
    /** Set the tempo to the slowest of the preset's range; the grouping stays. */
    chooseTempoPreset(id: TempoPresetId) {
      changeTempo({ chronoiPerMinute: tempoPreset(id).value.minChronoiPerMinute });
    },
    tempoPresets(): readonly TempoPreset[] {
      return TEMPO_PRESETS;
    },
    /** Start the clicks; the Ison and any sung sound go on as they are. Starting it again changes nothing. */
    startMetronome() {
      if (!clicks) startClicks();
    },
    stopMetronome: stopClicks,
    /**
     * Start the Ison and the metronome again where they are, after the device has held the sound back: what was
     * requested before may be lost with it.
     */
    restartSound() {
      if (ison) holdIson(ison.degreeId);
      if (clicks) startClicks();
    },
    /** Voice Check: where a sung frequency falls on the Ladder as it sounds now. */
    readVoice(frequency: number): VoiceReading | null {
      return readVoice(frequency, scale, niFrequency(settings), tuningSystem.moriaPerOctave);
    },
    /** True when the device keeps the sound stopped, so what the session plays is not heard. */
    soundIsHeld(): boolean {
      return !audio.isRunning();
    },
    /** Change the Ison vowel and/or volume; a sounding Ison changes with it. */
    setIsonVoice(change: Partial<IsonVoice>) {
      const previous = voice;
      voice = { ...voice, ...change };
      if (!ison) return;
      if (voice.vowel !== previous.vowel) holdIson(ison.degreeId);
      else if (voice.volume !== previous.volume) ison.sound.setVolume(voice.volume);
    },
  };
}
