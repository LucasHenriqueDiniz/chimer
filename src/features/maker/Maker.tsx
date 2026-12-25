import { useEffect, useRef, useState } from "react";
import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { BackIcon, DiceIcon, PauseIcon, PlayIcon, PlusIcon, TrashIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import { playPackConfirmation } from "../../services/audio/packSounds";
import { playSound, stopSound } from "../../services/audio/player";
import { saveCustomPack } from "../../services/tauri/customPackService";
import { clearAllOverrides } from "../../services/tauri/eventOverrideService";
import { keepOwnSound } from "../../services/tauri/soundFileService";
import type { PackEventAssignment } from "../../types/soundEvent";
import { Pads } from "../board/Pads";
import { SoundDrawer } from "../board/SoundDrawer";
import { SquareBar } from "../board/SquareBar";
import { padSoundKey, useSquares } from "../board/squares";
import { useSquareFiles } from "../board/useSquareFiles";
import { PackDrawer } from "./PackDrawer";
import { borrow, isHeard, randomSound } from "./borrowing";
import { useMaker, type MakerStart } from "./useMaker";
import { Workbench } from "./Workbench";
import styles from "./Maker.module.css";

const isEmpty = (a: PackEventAssignment) => a.state === "default";

/** How long each square gets when the whole pack is played in a row. */
const TURN_MS = 1600;

/** Making a pack: an empty board, and the cartridge it is going into on the left. */
export function Maker({ start }: { start: MakerStart }) {
  const t = useT();
  const { packs, go, openPack, openMaker, reloadPacks, say, closeToast } = useAppState();
  const { draft, edits, soundCount, started, setName, setCover, setAssignments, forget } = useMaker(start);
  const [chosen, setChosen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<"sounds" | "packs" | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const row = useRef(false);
  const [rolled, setRolled] = useState<ReadonlySet<PackEventAssignment>>(new Set());
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
    return () => {
      if (row.current) stopSound();
    };
  }, []);

  const [holder] = useState({ id: start.key, origin: "custom" as const });
  const squares = useSquares({ ...holder, ...draft });
  const square = squares.find((s) => s.key === chosen) ?? null;
  const under = useSquareFiles(squares, edits, choose);
  const saved = packs.some((p) => p.id === start.key);

  function choose(key: string) {
    setChosen(key);
    setDrawer("sounds");
  }

  function leave() {
    // It may be offering to undo something on a board that is no longer there.
    closeToast();
    if (saved) openPack(start.key);
    else go("packs");
  }

  function discard() {
    const takeBack = forget();
    leave();
    say({
      title: saved ? t("maker.discardedChanges") : t("maker.discarded", { name: draft.name.trim() || t("maker.namePlaceholder") }),
      action: {
        label: t("common.undo"),
        run: () => {
          takeBack();
          openMaker(start.key === "mix" ? { key: "mix", from: draft } : start);
        },
      },
    });
  }

  /** Changes many squares at once, with the way back. */
  function changeAll(next: PackEventAssignment[], message: string) {
    const before = draft.assignments;
    setAssignments(next);
    say({ title: message, action: { label: t("common.undo"), run: () => setAssignments(before) } });
  }

  const forTheDice = (a: PackEventAssignment) => (isEmpty(a) && isHeard(a.eventId)) || rolled.has(a);

  /** Rolling again changes what the dice put, never what the person chose. */
  function roll() {
    const next = draft.assignments.map((a) => (forTheDice(a) ? (randomSound(a, packs) ?? a) : a));
    setRolled(new Set([...rolled, ...next.filter((a, i) => a !== draft.assignments[i])]));
    changeAll(next, t("maker.rolled"));
  }

  async function playAll() {
    if (playingAll) return stopSound();
    setPlayingAll(true);
    row.current = true;
    for (const { key, sound } of squares) {
      if (sound && (await playSound({ ...sound, key: padSoundKey(key) }, TURN_MS)) === "stopped") break;
    }
    row.current = false;
    setPlayingAll(false);
  }

  function save() {
    const name = draft.name.trim() || t("maker.namePlaceholder");
    const pack = saveCustomPack({ ...draft, name }, saved ? start.key : undefined);
    // Changes made on the board are part of the pack now.
    clearAllOverrides(pack.id);
    // Copied now, while the files are still where they were picked.
    draft.assignments.forEach((a) => a.filePath && void keepOwnSound(a.filePath));
    forget();
    reloadPacks();
    openPack(pack.id);
    row.current = false;
    playPackConfirmation(pack);
    say({ title: t("maker.saved", { name }), text: t("maker.saved.text") });
  }

  return (
    <>
      <Workbench
        draft={draft}
        soundCount={soundCount}
        onName={setName}
        onCover={setCover}
        onSave={save}
        onDiscard={started ? discard : null}
      />
      <main className={styles.maker} onKeyDown={(event) => event.key === "Escape" && leave()}>
        <header className={styles.header}>
          <Button icon={<BackIcon />} aria-label={t("common.back")} onClick={leave} />
          <h1 ref={title} tabIndex={-1}>
            {t(saved ? "maker.titleSaved" : "maker.title")}
          </h1>
          <Button icon={<PlusIcon />} onClick={() => setDrawer("packs")}>
            {t("maker.fill")}
          </Button>
          <Button icon={<DiceIcon />} onClick={roll} disabled={packs.length === 0 || !draft.assignments.some(forTheDice)}>
            {t("maker.roll")}
          </Button>
          <Button icon={playingAll ? <PauseIcon /> : <PlayIcon />} disabled={soundCount === 0} onClick={() => void playAll()}>
            {t(playingAll ? "maker.stop" : "maker.playAll")}
          </Button>
        </header>

        <Pads squares={squares} chosen={chosen} onChoose={choose} under={under} />

        <SquareBar
          square={square}
          idle={
            <p className={styles.idle}>
              <b>{t("maker.start")}</b>
              <span>{t("maker.start.text")}</span>
            </p>
          }
        >
          {square && (
            <>
              <Button look="strong" onClick={() => setDrawer("sounds")}>
                {t("square.swap")}
              </Button>
              <Button disabled={square.assignment.state === "disabled"} onClick={() => edits.disable(square.meta.id)}>
                {t("square.mute")}
              </Button>
              <Button
                icon={<TrashIcon />}
                disabled={square.assignment.state === "default"}
                onClick={() => edits.useDefault(square.meta.id)}
              >
                {t("maker.empty")}
              </Button>
            </>
          )}
        </SquareBar>
      </main>
      {drawer === "sounds" && square && (
        <SoundDrawer square={square} packId={start.key} edits={edits} onClose={() => setDrawer(null)} />
      )}
      {drawer === "packs" && (
        <PackDrawer
          onClose={() => setDrawer(null)}
          onPick={(pack) => {
            const byEvent = new Map(pack.assignments.map((a) => [`${a.eventId.app}\\${a.eventId.event}`, borrow(pack, a)]));
            changeAll(
              draft.assignments.map((a) => (isEmpty(a) ? (byEvent.get(`${a.eventId.app}\\${a.eventId.event}`) ?? a) : a)),
              t("maker.filled", { name: pack.name }),
            );
            setDrawer(null);
          }}
        />
      )}
    </>
  );
}
