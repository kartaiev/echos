import type { SourcedValue } from "./tuningSystems";

export const TEMPO_PRESET_IDS = ["bradeia", "mesi", "metria", "tacheia", "tachytati"] as const;
export type TempoPresetId = (typeof TEMPO_PRESET_IDS)[number];

/**
 * A tempo range in chronoi per minute: from the minimum, up to but not including the maximum (the fastest range
 * includes its maximum, where the metronome stops).
 */
export interface TempoRange {
  minChronoiPerMinute: number;
  /** null where the source gives no upper limit. */
  maxChronoiPerMinute: number | null;
}

export interface TempoPreset extends SourcedValue<TempoRange> {
  id: TempoPresetId;
}

const BOYER_TEMPO =
  'John Michael Boyer, "Byzantine Chant: The Received Tradition. A Lesson Book", Lesson IX, Tempo Signature, p. 88';

const range = (minChronoiPerMinute: number, maxChronoiPerMinute: number | null): TempoRange => ({
  minChronoiPerMinute,
  maxChronoiPerMinute,
});

/**
 * Boyer's tempo signs (ADR-0022): Slow 54-68, Medium and Moderate together 72-108, Quick 120-200, Very Quick
 * 208-320 beats a minute. Each range here runs on to where the next begins, so every tempo has a preset, and
 * Medium and Moderate share Boyer's range at its middle, 90. Unreviewed until the project's reviewer checks them.
 */
export const TEMPO_PRESETS: readonly TempoPreset[] = [
  // Boyer: 54-68.
  { id: "bradeia", value: range(54, 72), source: BOYER_TEMPO, reviewStatus: "unreviewed" },
  // Boyer: 72-108 for Mesi and Metria together.
  { id: "mesi", value: range(72, 90), source: BOYER_TEMPO, reviewStatus: "unreviewed" },
  { id: "metria", value: range(90, 120), source: BOYER_TEMPO, reviewStatus: "unreviewed" },
  // Boyer: 120-200.
  { id: "tacheia", value: range(120, 208), source: BOYER_TEMPO, reviewStatus: "unreviewed" },
  // Boyer: 208-320.
  { id: "tachytati", value: range(208, 320), source: BOYER_TEMPO, reviewStatus: "unreviewed" },
];

/** The preset whose range holds this tempo, or null below the slowest. */
export function tempoPresetOf(chronoiPerMinute: number): TempoPresetId | null {
  const fastest = TEMPO_PRESETS[TEMPO_PRESETS.length - 1];
  const preset = TEMPO_PRESETS.find(
    (p) =>
      chronoiPerMinute >= p.value.minChronoiPerMinute &&
      (p.value.maxChronoiPerMinute === null ||
        chronoiPerMinute < p.value.maxChronoiPerMinute ||
        (p === fastest && chronoiPerMinute === p.value.maxChronoiPerMinute)),
  );
  return preset?.id ?? null;
}

export function tempoPreset(id: TempoPresetId): TempoPreset {
  return TEMPO_PRESETS.find((p) => p.id === id)!;
}
