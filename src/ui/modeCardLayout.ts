import type { Intonation, MelosId, ModeVariant } from "../core/theory/modeVariants";
import type { DegreePosition } from "../core/theory/scale";

/** One block of a Mode's card: the Melos it stands for (one, or several that are the same) and what it shows. */
export interface MelosBlock<V extends ModeVariant> {
  melos: MelosId[];
  variant: V;
  /** False where the Intonation is shown once for the whole Mode instead. */
  showsIntonation: boolean;
}

export interface ModeCardLayout<V extends ModeVariant> {
  /** The Intonation every Melos of the Mode shares, shown once above the blocks; null where they differ. */
  sharedIntonation: { melos: MelosId[]; intonation: Intonation } | null;
  blocks: MelosBlock<V>[];
}

/**
 * How a Mode's card lays out its Melos, so nothing the student reads is said twice. Melos whose Mode Variants are the
 * same in everything (Genus, Base, Dominant Degrees and Intonation) share one block. Where they differ but sing the
 * same Intonation, as the 1st Mode does, the Intonation is shown once and each block keeps only its own theory.
 */
export function modeCardLayout<V extends ModeVariant>(variants: readonly { melos: MelosId; variant: V }[]): ModeCardLayout<V> {
  const blocks: MelosBlock<V>[] = [];
  for (const { melos, variant } of variants) {
    const same = blocks.find((block) => sameVariant(block.variant, variant));
    if (same) same.melos.push(melos);
    else blocks.push({ melos: [melos], variant, showsIntonation: true });
  }

  const first = blocks[0]?.variant.intonation;
  const shared =
    blocks.length > 1 && first && blocks.every((block) => block.variant.intonation && sameIntonation(block.variant.intonation, first));
  if (!shared) return { sharedIntonation: null, blocks };
  return {
    sharedIntonation: { melos: variants.map((v) => v.melos), intonation: first },
    blocks: blocks.map((block) => ({ ...block, showsIntonation: false })),
  };
}

const samePosition = (a: DegreePosition, b: DegreePosition) => a.name === b.name && a.octave === b.octave;

function sameVariant(a: ModeVariant, b: ModeVariant): boolean {
  return (
    a.genus === b.genus &&
    samePosition(a.base, b.base) &&
    a.dominants.length === b.dominants.length &&
    a.dominants.every((d, i) => samePosition(d, b.dominants[i]!)) &&
    (a.intonation === null ? b.intonation === null : b.intonation !== null && sameIntonation(a.intonation, b.intonation))
  );
}

function sameIntonation(a: Intonation, b: Intonation): boolean {
  return (
    a.text === b.text &&
    a.greekText === b.greekText &&
    a.steps.length === b.steps.length &&
    a.steps.every((step, i) => samePosition(step.degree, b.steps[i]!.degree) && step.chronoi === b.steps[i]!.chronoi)
  );
}
