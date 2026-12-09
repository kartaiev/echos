import { ATTRACTION_RULES, ATTRACTION_RULES_SOURCE, type AttractionRule, type AttractionRuleId, type AttractionScope, type PathNote } from "../theory/attractionRules";
import { FTHORA_GENERA, FTHORES, type FthoraGenus, type FthoraSign } from "../theory/fthora";
import { MARTYRIA, martyriaOf, type Martyria } from "../theory/martyria";
import { MODAL_SIGNATURES, type ModalSignature } from "../theory/modalSignatures";
import { MODE_VARIANTS } from "../theory/modeVariants";
import { INTERVAL_NEUMES, NEUME_NAMES, type IntervalNeume, type NeumeName, type NeumeSign } from "../theory/neumes";
import { buildScale, degreeId, positionAt, type DegreePosition } from "../theory/scale";
import { DEGREE_NAMES, GENUS_IDS, PMC_1881, type GenusId } from "../theory/tuningSystems";

/** A Fthora sign to name: its Genus and the Degree it makes of its pivot (with the others a chromatic sign stands for). */
export interface FthoraCard {
  kind: "fthora";
  id: string;
  sign: FthoraSign;
  genus: FthoraGenus;
  /** The Degree the sign is named after first, then the others it stands for in its Genus. */
  degrees: readonly DegreePosition[];
}

/** A Martyria to read: the Degree and the Genus it bears witness to. */
export interface MartyriaCard {
  kind: "martyria";
  id: string;
  genus: GenusId;
  degree: DegreePosition;
  martyria: Martyria;
}

/** A Modal Signature to read: the Mode it opens, with its Base and Fthora. */
export interface SignatureCard extends ModalSignature {
  kind: "signature";
  id: string;
  /** The Genus of the Fthora and the Degree it is named after, as the Fthora Cards name it. */
  fthoraGenus: FthoraGenus;
  fthoraDegree: DegreePosition;
}

/** A Neume to name. */
export interface NeumeCard {
  kind: "neume";
  id: string;
  neume: NeumeName;
}

/** A written interval to read: where the melody goes from the Degree before it. */
export interface IntervalCard {
  kind: "interval";
  id: string;
  sign: NeumeSign;
  steps: readonly number[];
  ornament: boolean;
}

/** A note of a Melody Path placed on the Scale of its Mode. */
export interface PathStep extends PathNote {
  /** Its place above Ni in the Genus of the Mode, before any Attraction moves it. */
  moria: number;
}

/** A situation in the melody: how the Degree in it is sung. */
export interface AttractionCard extends Omit<AttractionRule, "id" | "reviewStatus" | "paths"> {
  kind: "attraction";
  id: string;
  rule: AttractionRuleId;
  /** How the melody moves in the situation, each note at its place on the Scale. */
  paths: readonly (readonly PathStep[])[];
  /** For Zo in the courses' rules, which give no sizes: its place in moria above Ke, natural or lowered (ADR-0008). */
  aboveKe?: number;
}

export type Card = NeumeCard | IntervalCard | FthoraCard | MartyriaCard | SignatureCard | AttractionCard;

export const DECK_IDS = ["neumes", "intervals", "fthores", "martyries", "signatures", "attractions"] as const;
export type DeckId = (typeof DECK_IDS)[number];

export interface Deck {
  id: DeckId;
  cards: readonly Card[];
  /** Where the answers come from: the same tables the Ladder draws from. */
  source: string;
}

/** The name of each Neume; the intervals are a Deck of their own, so each Deck asks one thing. */
const neumeCards: NeumeCard[] = NEUME_NAMES.map((neume) => ({ kind: "neume" as const, id: `neume:${neume}`, neume }));

/**
 * The order new interval Cards come in, simplest first: one note written with one sign (the Oligon, the Apostrofos),
 * then one note written with several (the Kentima or Ypsili over the Oligon, the Chamili with the Elafron), then two
 * notes, then the Petasti forms, an ornament. Within each, a sign that has a name of its own comes first, then the
 * nearer intervals before the further, up before down.
 */
function learningOrder({ sign, steps, ornament }: IntervalNeume): number[] {
  const kind = ornament ? 3 : steps.length > 1 ? 2 : (NEUME_NAMES as readonly string[]).includes(sign) ? 0 : 1;
  const name = (NEUME_NAMES as readonly string[]).indexOf(sign);
  const total = steps.reduce((sum, step) => sum + step, 0);
  // Signs with a name of their own keep the order of the names: the Oligon before the Kentimata.
  return [kind, name < 0 ? 1 : 0, Math.abs(total), total < 0 ? 1 : 0, name];
}

function byLearningOrder(a: IntervalNeume, b: IntervalNeume) {
  const [x, y] = [learningOrder(a), learningOrder(b)];
  return x.reduce((found, value, i) => found || value - y[i]!, 0);
}

const intervalCards: IntervalCard[] = [...INTERVAL_NEUMES.value]
  .sort(byLearningOrder)
  .map(({ sign, steps, ornament }) => ({ kind: "interval" as const, id: `interval:${sign}`, sign, steps, ornament }));

const fthoraCards: FthoraCard[] = FTHORA_GENERA.flatMap((genus) =>
  (Object.entries(FTHORES.value[genus]) as [FthoraSign, readonly DegreePosition[]][]).map(([sign, degrees]) => ({
    kind: "fthora" as const,
    id: `fthora:${sign}`,
    sign,
    genus,
    degrees,
  })),
);

/** The octave from Ni to Ni', the one every Martyria table on the chart prints in full. */
const MIDDLE_OCTAVE = Array.from({ length: 8 }, (_, i) => positionAt(i));

const martyriaCards: MartyriaCard[] = GENUS_IDS.flatMap((genus) =>
  MIDDLE_OCTAVE.map((degree) => ({
    kind: "martyria" as const,
    id: `martyria:${genus}:${degreeId(degree)}`,
    genus,
    degree,
    martyria: martyriaOf(genus, degree)!,
  })),
);

const signatureCards: SignatureCard[] = MODAL_SIGNATURES.value.map((signature) => {
  const named = fthoraCards.find((card) => card.sign === signature.fthora)!;
  return {
    kind: "signature" as const,
    id: `signature:${signature.mode}`,
    ...signature,
    fthoraGenus: named.genus,
    fthoraDegree: named.degrees[0]!,
  };
});

/** Zo above Ke in the Diatonic, read off the Tuning System, and the Zo lowered by its Attraction. */
const DIATONIC = PMC_1881.genera.diatonic.value;
const NATURAL_ZO_ABOVE_KE = DIATONIC.intervals[DEGREE_NAMES.indexOf("Ke") - DEGREE_NAMES.indexOf(DIATONIC.from)]!;
const ZO_LOWERED_BY = PMC_1881.attractions.find(({ value }) => value.id === "zo-lowered")!.value.sizes[0]!;

/** The Genus a rule's Melody Paths are drawn in: that of its Modes, or the Diatonic. */
function genusOf(where: AttractionScope): GenusId {
  if (where === "diatonic" || where === "ajem") return "diatonic";
  return MODE_VARIANTS[where.modes[0]!][where.melos ?? "heirmologic"].value.genus;
}

/** The Degrees from Ni to Ni' of a Genus, in moria above Ni. */
const scaleOf = (genus: GenusId) =>
  buildScale({ tuningSystem: PMC_1881, genus, referencePitchHz: 1, lowest: { name: "Ni", octave: 0 }, highest: { name: "Ni", octave: 1 } });

const attractionCards: AttractionCard[] = ATTRACTION_RULES.map(({ id, reviewStatus: _, paths, ...rule }) => ({
  kind: "attraction" as const,
  id: `attraction:${id}`,
  rule: id,
  ...rule,
  paths: paths.map((path) => {
    const scale = scaleOf(genusOf(rule.where));
    return path.map((note) => ({ ...note, moria: scale.find((d) => d.name === note.name && d.octave === note.octave)!.moria }));
  }),
  // A rule that gives its own sizes says how far Zo moves instead.
  ...(rule.degree === "Zo" && !("moria" in rule) && { aboveKe: NATURAL_ZO_ABOVE_KE + (rule.turn === "lowered" ? ZO_LOWERED_BY : 0) }),
}));

export const DECKS: Record<DeckId, Deck> = {
  neumes: { id: "neumes", cards: neumeCards, source: INTERVAL_NEUMES.source },
  intervals: { id: "intervals", cards: intervalCards, source: INTERVAL_NEUMES.source },
  fthores: { id: "fthores", cards: fthoraCards, source: FTHORES.source },
  martyries: { id: "martyries", cards: martyriaCards, source: MARTYRIA.diatonic.source },
  signatures: { id: "signatures", cards: signatureCards, source: MODAL_SIGNATURES.source },
  attractions: { id: "attractions", cards: attractionCards, source: ATTRACTION_RULES_SOURCE },
};

export const cardsOf = (deck: DeckId): readonly Card[] => DECKS[deck].cards;
