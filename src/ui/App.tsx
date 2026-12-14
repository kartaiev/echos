import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Wordmark } from "./Wordmark";
import { createWebAudioOutput, soundStarted } from "../audio/webAudioOutput";
import {
  createPracticeSession,
  type IsonVoice,
  type MetronomeSettings,
  type PitchSettings,
  type TempoPresetId,
} from "../core/practice/PracticeSession";
import type { ModeVariantKey } from "../core/theory/modeVariants";
import type { AttractionId, GenusId } from "../core/theory/tuningSystems";
import { chronosMs } from "../core/practice/metronomeSettings";
import { degreeLabel, setLanguage, t, type Language } from "../i18n/translations";
import { Ladder, useLadderLayout } from "./Ladder";
import type { LadderSides } from "./ladderPlacement";
import { useMetronomeCount } from "./MetronomePanel";
import { ModesPage } from "./ModesPage";
import { CardsPage } from "./CardsPage";
import { localToday, type CardProgressRecord } from "../core/cards/cardReview";
import { FthoraBar, type FthoraPlacing } from "./FthoraBar";
import { PracticeSetup } from "./PracticeSetup";
import { SettingsPage } from "./SettingsPage";
import { applyTheme, type Theme } from "./theme";
import { TransportBar, type Sheet } from "./TransportBar";
import { useSoundHeld, useWakeLock } from "./whileSinging";
import { onAppleTouchDevice, useSpokenReading, useVoiceCheck } from "./voiceCheck";
import {
  loadCardProgress,
  loadIsonVoice,
  loadLanguage,
  loadTheme,
  loadLadderSides,
  loadLadderState,
  loadIsonHeld,
  loadMetronomeSettings,
  loadModeVariant,
  loadPitchSettings,
  modeVariantWasChosen,
  saveCardProgress,
  saveIsonVoice,
  saveLanguage,
  saveTheme,
  saveLadderSides,
  saveLadderState,
  saveIsonHeld,
  saveMetronomeSettings,
  saveModeVariant,
  savePitchSettings,
} from "./storedSettings";

/** Plain "#name" hashes only: they survive being opened inside claude.ai and other embeds. */
const VIEW_HASHES = { practice: "#practice", modes: "#modes", cards: "#cards", settings: "#settings" } as const;
/** Settings was once at #pitch; a saved link to it still opens Settings. */
const FORMER_HASHES: Record<string, View> = { "#pitch": "settings" };
type View = keyof typeof VIEW_HASHES;
const VIEWS = Object.keys(VIEW_HASHES) as View[];

/** Until the sound has started, a touch on a Degree is kept whole for the page (Ladder). */
const soundLocked = () => !soundStarted();

function viewFromHash(): View {
  return VIEWS.find((view) => VIEW_HASHES[view] === location.hash) ?? FORMER_HASHES[location.hash] ?? "practice";
}

/** The saved choice, else Greek for a Greek-speaking device, else English. */
function startLanguage(): Language {
  const language = loadLanguage() ?? (navigator.language.toLowerCase().startsWith("el") ? "el" : "en");
  setLanguage(language);
  document.documentElement.lang = language;
  return language;
}

export function App() {
  const [language, setLanguageState] = useState<Language>(startLanguage);
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = loadTheme() ?? "system";
    applyTheme(saved);
    return saved;
  });
  const session = useMemo(
    () =>
      createPracticeSession({
        audio: createWebAudioOutput(),
        pitchSettings: loadPitchSettings(),
        isonVoice: loadIsonVoice(),
        modeVariant: loadModeVariant(),
        metronome: loadMetronomeSettings(),
        ladder: loadLadderState(),
      }),
    [],
  );
  // The Practice Session holds the state; the UI re-reads it after every command.
  const [, setVersion] = useState(0);
  const [view, setView] = useState<View>(viewFromHash);
  // After "Practise" on a Mode card the focus goes to the setup line, which reads out the Mode just chosen.
  const focusSetup = useRef(false);
  useEffect(() => {
    if (view !== "practice" || !focusSetup.current) return;
    focusSetup.current = false;
    document.querySelector<HTMLElement>(".setup__summary")?.focus({ preventScroll: true });
  }, [view]);
  const [cardProgress, setCardProgress] = useState<CardProgressRecord>(() => loadCardProgress() ?? {});
  // How the ladder is drawn is a matter of the screen, not of practice, so it lives in the UI.
  const layout = useLadderLayout();
  const [ladderSides, setLadderSides] = useState<LadderSides>(() => loadLadderSides() ?? "both");
  // The hold is the one gesture the Ladder cannot show, so it is written above it until the student has used it.
  const [isonHeld, setIsonHeld] = useState(loadIsonHeld);
  // Once the hold is used the words fade, but their line stays while the Ladder is under the thumb, so it does not
  // jump; it goes when the student leaves the practice view, where nothing on the Ladder is being touched.
  const [hintLine, setHintLine] = useState(() => !isonHeld);
  const pitch = session.pitchSettings();
  const ison = session.ison();
  const ladder = session.ladder();
  const modeVariant = session.modeVariant();
  const metronome = session.metronome();
  const readCount = useCallback(() => session.metronome().count, [session]);
  // Read aloud by screen readers: the Ison can start and stop from a long press, away from its menu.
  const [announcement, setAnnouncement] = useState("");
  const count = useMetronomeCount(metronome.running, readCount);
  // Placing a Fthora: first the Degree, then the Genus. Null when not placing.
  const [placing, setPlacing] = useState<FthoraPlacing | null>(null);
  const somethingSounds = ison.degreeId !== null || metronome.running;
  // Voice Check listens only on the practice view; it stops when the student leaves it.
  const [listening, setListening] = useState(false);
  // One panel at a time: the setup choices or a transport sheet, so two never stack over the Ladder.
  const [panel, setPanel] = useState<"setup" | Sheet | null>(null);
  useEffect(() => setPanel(null), [view]);
  useEffect(() => {
    if (view !== "practice" && isonHeld) setHintLine(false);
  }, [view, isonHeld]);
  const voice = useVoiceCheck(listening && view === "practice", (hz) => session.readVoice(hz));
  // The Ladder's voice marks are drawn only; a screen reader hears where the voice is, now and then, instead.
  const spokenVoice = useSpokenReading(voice.reading, (reading) => {
    const degree = session.ladder().degrees.find((d) => d.id === reading.degreeId);
    const name = degree ? degreeLabel(degree.name, degree.octave) : reading.degreeId;
    const off = Math.round(reading.offMoria);
    if (off === 0) return t("voice.spokenOn", { degree: name });
    const n = Math.abs(off);
    return t(`voice.spoken${off > 0 ? "Above" : "Below"}${n === 1 ? "One" : ""}`, { degree: name, n });
  });
  useWakeLock(somethingSounds || (listening && view === "practice"));
  const sound = useSoundHeld(somethingSounds, () => session.soundIsHeld());

  useEffect(() => {
    // Each view opens at its top, not at the scroll position the last one was left at.
    const onHashChange = () => {
      setView(viewFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  /** Runs a command on the session, then redraws; the Ladder's Genus, Attractions and Fthores are kept as they now are. */
  function act(command: () => void) {
    command();
    saveLadderState(session.ladderState());
    setVersion((v) => v + 1);
  }

  const changePitch = (change: Partial<PitchSettings>) =>
    act(() => {
      session.setPitchSettings(change);
      const { referencePitch, register } = session.pitchSettings();
      savePitchSettings({ referencePitch, register });
    });

  // Until a Mode (or "No Mode") is first chosen on this device, the setup line invites the choice.
  const [modeWasChosen, setModeWasChosen] = useState(modeVariantWasChosen);

  /** Runs a command that may change the Mode Variant, then remembers whatever the session now has. */
  const actOnModeVariant = (command: () => void) =>
    act(() => {
      command();
      saveModeVariant(session.modeVariant());
      setModeWasChosen(true);
    });

  const chooseModeVariant = (key: ModeVariantKey | null) =>
    actOnModeVariant(() => (key ? session.setModeVariant(key) : session.leaveModeVariant()));

  const changeGenus = (genus: GenusId) => actOnModeVariant(() => session.setGenus(genus));

  /*
   * The setup panel stands over the Ladder, so the keys an Attraction moved are not seen as it changes: they flash
   * once when the panel closes, so the student sees what moved.
   */
  const movedInSetup = useRef(new Set<string>());
  const [strikes, setStrikes] = useState<{ degreeIds: string[]; n: number } | null>(null);
  const setAttraction = (id: AttractionId, moria: number | null) =>
    act(() => {
      session.setAttraction(id, moria);
      const { attractions, degrees } = session.ladder();
      const attraction = attractions.find((a) => a.id === id)!;
      for (const d of degrees)
        if (d.name === attraction.degree && (attraction.octave === undefined || d.octave === attraction.octave))
          movedInSetup.current.add(d.id);
    });
  const lastPanel = useRef(panel);
  useEffect(() => {
    if (lastPanel.current === "setup" && panel !== "setup" && movedInSetup.current.size > 0) {
      const degreeIds = [...movedInSetup.current];
      setStrikes((last) => ({ degreeIds, n: (last?.n ?? 0) + 1 }));
    }
    if (panel !== "setup") movedInSetup.current.clear();
    lastPanel.current = panel;
  }, [panel]);

  const changeIsonVoice = (change: Partial<IsonVoice>) =>
    act(() => {
      session.setIsonVoice(change);
      const { vowel, volume } = session.ison();
      saveIsonVoice({ vowel, volume });
    });

  /** Runs a command that may change tempo, grouping or volume, then remembers them. */
  const actOnMetronome = (command: () => void) =>
    act(() => {
      command();
      const { chronoiPerMinute, grouping, volume } = session.metronome();
      saveMetronomeSettings({ chronoiPerMinute, grouping, volume });
    });

  const changeMetronome = (change: Partial<MetronomeSettings>) => actOnMetronome(() => session.setMetronome(change));
  const chooseTempoPreset = (id: TempoPresetId) => actOnMetronome(() => session.chooseTempoPreset(id));

  /** Every string is read through t(), so switching the language and redrawing is enough. */
  const changeLanguage = (next: Language) => {
    setLanguage(next);
    document.documentElement.lang = next;
    saveLanguage(next);
    setLanguageState(next);
  };

  const changeTheme = (next: Theme) => {
    applyTheme(next);
    saveTheme(next);
    setTheme(next);
  };

  /** Runs an Ison command, then says where the Ison now is. */
  const actOnIson = (command: () => void) =>
    act(() => {
      command();
      const id = session.ison().degreeId;
      const degree = session.ladder().degrees.find((d) => d.id === id);
      setAnnouncement(degree ? t("ison.announceOn", { degree: degreeLabel(degree.name, degree.octave) }) : t("ison.announceOff"));
    });

  const toggleMetronome = () => act(() => (session.metronome().running ? session.stopMetronome() : session.startMetronome()));

  // Space starts and stops the metronome on the practice view, unless a control has the focus and wants the key.
  useEffect(() => {
    if (view !== "practice") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest("button, input, select, textarea, a, summary")) return;
      e.preventDefault();
      toggleMetronome();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const resumeSound = () =>
    act(() => {
      session.restartSound();
      sound.clear();
    });

  return (
    <main className="practice">
      <header className="practice__header">
        <h1>
          <span className="visually-hidden">{t("app.title")}</span>
          <Wordmark />
        </h1>
        <nav className="header-nav">
          {VIEWS.map((v) => (
            <a key={v} className="header-link" href={VIEW_HASHES[v]} aria-current={view === v ? "page" : undefined}>
              {t(`nav.${v}`)}
            </a>
          ))}
        </nav>
      </header>

      {view === "settings" ? (
        <SettingsPage
          pitch={pitch}
          onChange={changePitch}
          onPlayNi={() => session.playDegree("Ni")}
          language={language}
          onChangeLanguage={changeLanguage}
          theme={theme}
          onChangeTheme={changeTheme}
          ladderSides={ladderSides}
          onChangeLadderSides={(sides) => {
            setLadderSides(sides);
            saveLadderSides(sides);
          }}
        />
      ) : view === "cards" ? (
        <CardsPage
          progress={cardProgress}
          today={localToday()}
          onProgress={(progress) => {
            setCardProgress(progress);
            saveCardProgress(progress);
          }}
        />
      ) : view === "modes" ? (
        <ModesPage
          describe={(key) => session.describeModeVariant(key)}
          onPlayIntonation={(key) => session.playIntonation(key)}
          onPractise={(key) => {
            focusSetup.current = true;
            chooseModeVariant(key);
            location.hash = VIEW_HASHES.practice;
          }}
        />
      ) : (
        <section className="practice__body">
          <PracticeSetup
            open={panel === "setup"}
            onToggle={() => setPanel(panel === "setup" ? null : "setup")}
            modeVariant={modeVariant}
            inviteMode={!modeWasChosen && modeVariant === null}
            ladder={ladder}
            pitch={pitch}
            settingsHref={VIEW_HASHES.settings}
            onChooseModeVariant={chooseModeVariant}
            intonation={modeVariant && session.describeModeVariant(modeVariant).intonation}
            onPlayIntonation={() => (modeVariant ? session.playIntonation(modeVariant) : null)}
            isonDegreeId={ison.degreeId}
            onToggleIsonOnBase={() => {
              const base = ladder.degrees.find((d) => d.isBase);
              if (base) actOnIson(() => session.toggleIson(base.id));
            }}
            onChangeGenus={changeGenus}
            onSetAttraction={setAttraction}
            // Pressed only while placing, so a tap on it always undoes what it shows; a placed Fthora is shown by its bar.
            placingFthora={placing !== null}
            onFthora={() => {
              // Placing a Fthora needs the Ladder in view.
              setPanel(null);
              setPlacing(placing ? null : { step: "degree" });
            }}
          />
          {listening && voice.problem && (
            <p className="voice-notice" role="status">
              {t(voice.problem === "unavailable" ? "voice.unavailable" : onAppleTouchDevice() ? "voice.refusedIos" : "voice.refused")}
            </p>
          )}
          <FthoraBar
            placing={placing}
            fthora={ladder.fthora}
            degrees={ladder.degrees}
            choices={placing?.step === "genus" ? session.fthoraChoices(placing.degreeId) : []}
            onChoose={(sign) => {
              if (placing?.step !== "genus") return;
              act(() => session.placeFthora(placing.degreeId, sign));
              setPlacing(null);
            }}
            onCancel={() => setPlacing(null)}
            onShow={(shown) => act(() => session.showFthora(shown))}
            onRemove={() => act(() => session.clearFthora())}
          />
          {/*
           * While Voice Check is on, the hint's line says where it stands, so a silent microphone is never mistaken
           * for a broken one; only its words change, so the Ladder below does not move as the voice comes and goes.
           */}
          {placing === null && listening && voice.problem === null ? (
            <p className={`ladder-hint voice-status is-${voice.state}`} role="status">
              {t(`voice.status.${voice.state}`)}
            </p>
          ) : (
            hintLine &&
            placing === null && (
              // Screen readers have the full hint on the Ladder itself.
              <p className={"ladder-hint" + (isonHeld ? " is-done" : "")} aria-hidden="true">
                {t("ladder.holdHint")}
              </p>
            )
          )}
          <Ladder
            ladder={ladder}
            layout={layout}
            sides={ladderSides}
            isonDegreeId={ison.degreeId}
            beat={count}
            grouped={metronome.grouping > 1}
            chronosMs={chronosMs(metronome.chronoiPerMinute)}
            onPlayDegree={(id) => {
              session.playDegree(id);
              sound.checkSoon();
            }}
            onLongPress={(id) => {
              actOnIson(() => session.toggleIson(id));
              if (!isonHeld) {
                setIsonHeld(true);
                saveIsonHeld();
              }
            }}
            soundLocked={soundLocked}
            strikes={strikes}
            onSpace={toggleMetronome}
            choosing={placing !== null}
            onChoose={(id) => setPlacing({ step: "genus", degreeId: id })}
            voice={voice.reading}
          />
          <TransportBar
            ison={ison}
            degrees={ladder.degrees}
            metronome={metronome}
            count={count}
            presets={session.tempoPresets()}
            soundHeld={sound.held}
            onResumeSound={resumeSound}
            onSetIson={(id) => actOnIson(() => session.setIson(id))}
            onStopIson={() => actOnIson(() => session.stopIson())}
            onChangeVoice={changeIsonVoice}
            onStartMetronome={() => act(() => session.startMetronome())}
            onStopMetronome={() => act(() => session.stopMetronome())}
            onChangeMetronome={changeMetronome}
            onChoosePreset={chooseTempoPreset}
            listening={listening && voice.problem === null}
            onListen={() => setListening(!(listening && voice.problem === null))}
            sheet={panel === "voice" || panel === "tempo" ? panel : null}
            onSheet={setPanel}
          />
          <p className="visually-hidden" aria-live="polite">
            {announcement}
          </p>
          <p className="visually-hidden" aria-live="polite">
            {listening ? spokenVoice : ""}
          </p>
        </section>
      )}
    </main>
  );
}
