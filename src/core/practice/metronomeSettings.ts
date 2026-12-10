/**
 * Chronoi are counted in twos, threes or fours, with an accent on the first of each group; or not grouped (1), every
 * chronos alike with no accent, for a melody whose groups change as it goes (two, then three, then two again).
 */
export const GROUPINGS = [1, 2, 3, 4] as const;
export type Grouping = (typeof GROUPINGS)[number];

export const MIN_CHRONOI_PER_MINUTE = 40;
/** Boyer's Very Quick tempo reaches 320. */
export const MAX_CHRONOI_PER_MINUTE = 320;

/** The metronome's tempo, grouping and loudness (0 to 1), as remembered on the device. */
export interface MetronomeSettings {
  chronoiPerMinute: number;
  grouping: Grouping;
  volume: number;
}

/**
 * 100 chronoi a minute, in Boyer's standard range (72-108) and the tempo Intonations are sung at, in twos. The
 * volume starts where the click sounded before it had a volume of its own.
 */
export const DEFAULT_METRONOME_SETTINGS: MetronomeSettings = { chronoiPerMinute: 100, grouping: 2, volume: 0.75 };

/** A whole number of chronoi a minute within the range the metronome offers. */
export function clampTempo(chronoiPerMinute: number): number {
  return Math.min(MAX_CHRONOI_PER_MINUTE, Math.max(MIN_CHRONOI_PER_MINUTE, Math.round(chronoiPerMinute)));
}

/** How long one Chronos lasts at this tempo. */
export const chronosMs = (chronoiPerMinute: number) => 60_000 / chronoiPerMinute;

/** Settings as a device may have kept them: saved before the metronome had a volume, they have none. */
export type StoredMetronomeSettings = Omit<MetronomeSettings, "volume"> & { volume?: number };

/** Guards settings restored from the device, which may be stale or hand-edited. */
export function isStoredMetronomeSettings(value: unknown): value is StoredMetronomeSettings {
  if (typeof value !== "object" || value === null) return false;
  const { chronoiPerMinute, grouping, volume } = value as Record<string, unknown>;
  return (
    typeof chronoiPerMinute === "number" &&
    clampTempo(chronoiPerMinute) === chronoiPerMinute &&
    GROUPINGS.includes(grouping as Grouping) &&
    (volume === undefined || (typeof volume === "number" && volume >= 0 && volume <= 1))
  );
}

/** Settings restored from the device, with the default volume where they kept none. */
export const restoreMetronomeSettings = (stored: StoredMetronomeSettings): MetronomeSettings => ({
  volume: DEFAULT_METRONOME_SETTINGS.volume,
  ...stored,
});
