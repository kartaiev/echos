import { useEffect, useRef, useState } from "react";
import { deckStanding, NEW_CARDS_PER_REVIEW, startReview, type CardProgressRecord, type CardReview, type Grade } from "../core/cards/cardReview";
import { DECK_IDS, DECKS, type AttractionCard, type Card, type DeckId } from "../core/cards/decks";
import { currentLanguage, degreeLabel, t } from "../i18n/translations";
import { fthoraGlyph, martyriaGlyphs, modeSignGlyphs, neumeGlyph } from "./martyriaGlyphs";
import { MelodyPath } from "./MelodyPath";

interface CardsPageProps {
  progress: CardProgressRecord;
  today: string;
  onProgress: (progress: CardProgressRecord) => void;
}

interface Running {
  deck: DeckId;
  review: CardReview;
  /** How each Card was first answered in this Review: a Card forgotten and then remembered counts as forgotten. */
  firsts: Map<string, Grade>;
}

const cardsOf = (deck: DeckId) => new Map(DECKS[deck].cards.map((card) => [card.id, card]));
const ids = (deck: DeckId) => DECKS[deck].cards.map((card) => card.id);

function dayLabel(day: string): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(currentLanguage(), { day: "numeric", month: "long" }).format(new Date(year, month - 1, date));
}

/** Where an Attraction rule holds: its Modes (and Melos), every Diatonic Mode, or after an Ajem. */
function scopeLabel({ where }: AttractionCard): string {
  if (where === "diatonic") return t("cards.everyDiatonic");
  if (where === "ajem") return t("cards.afterAjem");
  const modes = where.modes.map((mode) => t(`mode.${mode}`)).join(", ");
  return where.melos ? t("cards.modeInMelos", { mode: modes, melos: t(`melos.${where.melos}`) }) : modes;
}

/** The question line above the face: what to name. */
const questionOf = (card: Card) =>
  card.kind === "attraction" ? t("cards.question.attraction", { degree: degreeLabel(card.degree, 0) }) : t(`cards.question.${card.kind}`);

/** The sign on the face of a Card, in the Neanes font; it is the question, so it is not read out. An Attraction Card shows its situation in words instead. */
function CardFace({ card }: { card: Card }) {
  if (card.kind === "attraction") {
    return (
      <div className="flashcard__situation">
        <p className="flashcard__where">{scopeLabel(card)}</p>
        <p className="flashcard__text">{t(`attraction.${card.rule}`)}</p>
      </div>
    );
  }
  if (card.kind === "neume" || card.kind === "interval") {
    return (
      <span className="flashcard__sign flashcard__sign--neume" aria-hidden="true">
        <span className="flashcard__ink">{neumeGlyph(card.kind === "neume" ? card.neume : card.sign)}</span>
      </span>
    );
  }
  if (card.kind === "signature") {
    // Written as in a book: the word, the sign of the Mode, the Base by name (in the octave of the line), its Fthora.
    return (
      <span className="flashcard__signature" aria-hidden="true">
        <span className="flashcard__word">{t("cards.signatureWord")}</span>
        <span className={`flashcard__glyphs flashcard__glyphs--${card.mode}`}>{modeSignGlyphs(card.mode)}</span>
        <span className="flashcard__word">{t(`degree.${card.base.name}`)}</span>
        <span className="flashcard__glyphs flashcard__glyphs--fthora">{fthoraGlyph(card.fthora)}</span>
      </span>
    );
  }
  if (card.kind === "fthora") {
    return (
      <span className="flashcard__sign" aria-hidden="true">
        <span className="flashcard__ink">{fthoraGlyph(card.sign)}</span>
      </span>
    );
  }
  const { letterAndSign, fthora } = martyriaGlyphs(card.degree.name, card.martyria);
  return (
    <span className="flashcard__sign flashcard__sign--martyria" aria-hidden="true">
      {letterAndSign}
      {fthora && <span className="flashcard__fthora">{fthora}</span>}
    </span>
  );
}

/** One step of the melody in words: up or down so many Degrees, or the same Degree. */
const stepLabel = (step: number) => (step === 0 ? t("cards.same") : t(step > 0 ? "cards.up" : "cards.down", { n: Math.abs(step) }));

/** The sizes a source gives, as said aloud: "4", "2 or 4", "2, 4 or 6". */
function sizesLabel(sizes: readonly number[]): string {
  const last = sizes.at(-1)!;
  return sizes.length === 1 ? `${last}` : `${sizes.slice(0, -1).join(", ")} ${t("cards.or")} ${last}`;
}

function CardAnswer({ card }: { card: Card }) {
  if (card.kind === "attraction") {
    const turn = card.slightly && card.turn !== "natural" ? (`slightly-${card.turn}` as const) : card.turn;
    return (
      <>
        <div className="flashcard__paths">
          {card.paths.map((path, i) => (
            <div key={i} className="flashcard__path">
              {i > 0 && <span className="flashcard__or">{t("cards.or")}</span>}
              <MelodyPath path={path} turn={card.turn} />
            </div>
          ))}
        </div>
        <p className="flashcard__answer">{t(`cards.turn.${turn}`)}</p>
        {card.moria && <p className="flashcard__also">{t("cards.byMoria", { sizes: sizesLabel(card.moria) })}</p>}
        {card.aboveKe !== undefined && <p className="flashcard__also">{t("cards.aboveKe", { n: card.aboveKe })}</p>}
        {card.disputed && <p className="flashcard__also">{t("cards.disputed")}</p>}
      </>
    );
  }
  if (card.kind === "neume") return <p className="flashcard__answer">{t(`neume.${card.neume}`)}</p>;
  if (card.kind === "signature") {
    const fthora = t("cards.fthoraAnswer", {
      genus: t(`genus.${card.fthoraGenus}`),
      degree: degreeLabel(card.fthoraDegree.name, card.fthoraDegree.octave),
    });
    return (
      <>
        <p className="flashcard__answer">{t(`mode.${card.mode}`)}</p>
        <p className="flashcard__also">{t("cards.signatureBase", { degree: degreeLabel(card.base.name, card.base.octave), fthora })}</p>
      </>
    );
  }
  if (card.kind === "interval") {
    const [first, ...rest] = card.steps.map(stepLabel);
    return (
      <>
        <p className="flashcard__answer">{rest.reduce((said, next) => t("cards.then", { first: said, next: next.toLowerCase() }), first!)}</p>
        {card.ornament && <p className="flashcard__also">{t("cards.withPetasti")}</p>}
      </>
    );
  }
  if (card.kind === "fthora") {
    const [named, ...others] = card.degrees;
    return (
      <>
        <p className="flashcard__answer">{t("cards.fthoraAnswer", { genus: t(`genus.${card.genus}`), degree: degreeLabel(named!.name, named!.octave) })}</p>
        {others.length > 0 && (
          <p className="flashcard__also">{t("cards.alsoOn", { degrees: others.map((d) => degreeLabel(d.name, d.octave)).join(" · ") })}</p>
        )}
      </>
    );
  }
  return (
    <p className="flashcard__answer">
      {t("cards.martyriaAnswer", { degree: degreeLabel(card.degree.name, card.degree.octave), genus: t(`genus.${card.genus}`) })}
    </p>
  );
}

/**
 * The other Deck to go on with after a Review: the first with Cards waiting, or, when this Deck has no new Cards
 * left either, the first with new ones.
 */
function nextDeck(current: DeckId, progress: CardProgressRecord, today: string, freshHere: boolean) {
  const others = DECK_IDS.filter((deck) => deck !== current).map((deck) => ({ deck, standing: deckStanding(ids(deck), progress, today) }));
  const waiting = others.find(({ standing }) => standing.due > 0);
  if (waiting) return { deck: waiting.deck, due: waiting.standing.due, fresh: 0 };
  const fresh = freshHere ? undefined : others.find(({ standing }) => standing.fresh > 0);
  return fresh ? { deck: fresh.deck, due: 0, fresh: Math.min(fresh.standing.fresh, NEW_CARDS_PER_REVIEW) } : null;
}

/** The end of a Review: how it went, that it is kept, and one clear way on. */
function DoneScreen({ running, progress, today, onStart }: { running: Running; progress: CardProgressRecord; today: string; onStart: (deck: DeckId) => void }) {
  const standing = deckStanding(ids(running.deck), progress, today);
  const answers = [...running.firsts.values()];
  const remembered = answers.filter((grade) => grade === "remembered").length;
  const forgot = answers.length - remembered;
  const next = nextDeck(running.deck, progress, today, standing.fresh > 0);
  const more = Math.min(standing.fresh, NEW_CARDS_PER_REVIEW);
  return (
    <div className="flashcard flashcard--done" role="status">
      <p className="flashcard__answer">{t("cards.done")}</p>
      {answers.length > 0 && (
        <p className="flashcard__tally">
          <span>{t("cards.tallyRemembered", { n: remembered })}</span>
          <span>{t("cards.tallyForgot", { n: forgot })}</span>
        </p>
      )}
      <p className="flashcard__also">
        {t("cards.saved")}
        {standing.nextDue && <> {t("cards.next", { date: dayLabel(standing.nextDue) })}.</>}
      </p>
      <div className="flashcard__next">
        {next && (
          <button type="button" className="primary-button" onClick={() => onStart(next.deck)}>
            {next.due > 0
              ? t("cards.nextDue", { deck: t(`deck.${next.deck}`), n: next.due })
              : t("cards.nextNew", { deck: t(`deck.${next.deck}`), n: next.fresh })}
          </button>
        )}
        {/* No limit on a day: the student who wants more takes the next new Cards. */}
        {more > 0 && (
          <button type="button" className={next ? "secondary-button" : "primary-button"} onClick={() => onStart(running.deck)}>
            {t("cards.more", { n: more })}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Cards on the signs of the notation, each coming back after a longer wait while it is remembered (ADR-0013). The
 * student answers in mind, turns the Card, and says whether they knew it.
 */
export function CardsPage({ progress, today, onProgress }: CardsPageProps) {
  const [running, setRunning] = useState<Running | null>(null);
  const [revealed, setRevealed] = useState(false);
  // The Review keeps its own queue; this redraws after each answer.
  const [, setAnswers] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  const rememberedButton = useRef<HTMLButtonElement>(null);
  // The Card whose first answer in this Review was the last one, so taking it back forgets that too.
  const firstSetBy = useRef<string | null>(null);

  const cardId = running?.review.current() ?? null;

  // The focus follows the one thing to do next, so the whole Review runs from the keyboard.
  useEffect(() => {
    if (!running) return;
    if (cardId === null) heading.current?.focus();
    else if (revealed) rememberedButton.current?.focus();
    else showButton.current?.focus();
  }, [running, cardId, revealed]);

  function start(deck: DeckId) {
    setRunning({ deck, review: startReview({ cards: ids(deck), progress, today }), firsts: new Map() });
    setRevealed(false);
  }

  function answer(grade: Grade) {
    if (!running) return;
    firstSetBy.current = null;
    if (cardId !== null && !running.firsts.has(cardId)) {
      running.firsts.set(cardId, grade);
      firstSetBy.current = cardId;
    }
    running.review.answer(grade);
    onProgress(running.review.progress());
    setRevealed(false);
    setAnswers((n) => n + 1);
  }

  /** A mis-tapped grade taken back: the Card comes back turned over, to be graded again. */
  function undo() {
    if (!running) return;
    if (firstSetBy.current) running.firsts.delete(firstSetBy.current);
    firstSetBy.current = null;
    running.review.undo();
    onProgress(running.review.progress());
    setRevealed(true);
    setAnswers((n) => n + 1);
  }

  if (running) {
    const card = cardId ? cardsOf(running.deck).get(cardId) : undefined;
    // Offered until the next Card is turned over; after that the answer stands.
    const last = revealed ? null : running.review.lastAnswer();
    return (
      <section className="cards">
        <div className="cards__bar">
          <h2 ref={heading} tabIndex={-1}>
            {t(`deck.${running.deck}`)}
          </h2>
          {card && <span className="cards__left">{t("cards.left", { n: running.review.left() })}</span>}
          <button type="button" className="secondary-button" onClick={() => setRunning(null)}>
            {card ? t("cards.end") : t("cards.back")}
          </button>
        </div>
        {card ? (
          <article className="flashcard" aria-live="polite">
            <p className="flashcard__question">{questionOf(card)}</p>
            <CardFace card={card} />
            {revealed ? (
              <>
                <div className="flashcard__reveal">
                  <CardAnswer card={card} />
                </div>
                <div className="flashcard__grades">
                  <button type="button" className="secondary-button" onClick={() => answer("forgot")}>
                    {t("cards.forgot")}
                  </button>
                  <button ref={rememberedButton} type="button" className="primary-button" onClick={() => answer("remembered")}>
                    {t("cards.remembered")}
                  </button>
                </div>
              </>
            ) : (
              <button ref={showButton} type="button" className="primary-button flashcard__show" onClick={() => setRevealed(true)}>
                {t("cards.show")}
              </button>
            )}
          </article>
        ) : (
          <DoneScreen running={running} progress={progress} today={today} onStart={start} />
        )}
        {/* Under the Card, so the Card does not move when it comes and goes. */}
        {last && (
          <div className="cards__undo">
            <button type="button" className="secondary-button" onClick={undo}>
              {t("cards.undo", { grade: t(`cards.${last.grade}`) })}
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="cards">
      <h2>{t("cards.title")}</h2>
      <p className="cards__intro">{t("cards.intro")}</p>
      {DECK_IDS.map((deck) => {
        const standing = deckStanding(ids(deck), progress, today);
        const ready = standing.due + standing.fresh > 0;
        // Cards waiting to be reviewed are the day's work; new Cards only are an offer; nothing waiting, no button.
        const due = standing.due > 0;
        return (
          <article key={deck} className="deck">
            <div className="deck__text">
              <h3>{t(`deck.${deck}`)}</h3>
              <p className="deck__standing">
                {t("cards.standing", { due: standing.due, fresh: standing.fresh, learned: standing.learned, total: standing.total })}
              </p>
              {!ready && standing.nextDue && <p className="deck__standing">{t("cards.next", { date: dayLabel(standing.nextDue) })}</p>}
              {/* The Deck as a rope of knots, one a Card; the learned ones are lit. */}
              <span
                className="deck__rope"
                style={{ ["--cards" as string]: standing.total, ["--learned" as string]: standing.learned }}
                aria-hidden="true"
              />
            </div>
            {ready && (
              <button
                type="button"
                className={due ? "primary-button" : "secondary-button"}
                aria-label={`${t(due ? "cards.start" : "cards.learn")}: ${t(`deck.${deck}`)}`}
                onClick={() => start(deck)}
              >
                {t(due ? "cards.start" : "cards.learn")}
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
