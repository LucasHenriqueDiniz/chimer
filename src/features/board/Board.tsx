import { useEffect, useRef, useState } from "react";
import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { Cartridge } from "../../components/Cartridge";
import { BackIcon, InfoIcon, PlusIcon, TrashIcon, UndoIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import { deleteCustomPack } from "../../services/tauri/customPackService";
import type { SoundPack } from "../../types/pack";
import { borrow } from "../maker/borrowing";
import { readDraft } from "../maker/useMaker";
import { AboutPack } from "./AboutPack";
import { Pads } from "./Pads";
import { SoundDrawer } from "./SoundDrawer";
import { SquareBar } from "./SquareBar";
import { useSquares } from "./squares";
import { useSquareFiles } from "./useSquareFiles";
import styles from "./Board.module.css";

/** A pack open: its 28 squares to press, to swap, and to put in Windows. */
export function Board({ pack }: { pack: SoundPack }) {
  const t = useT();
  const { editor, openPack, openMaker, reloadPacks, say, apply, applying, restoringId, isInWindows } = useAppState();
  const [chosen, setChosen] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [about, setAbout] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  const squares = useSquares(pack);
  const square = squares.find((s) => s.key === chosen) ?? null;
  const under = useSquareFiles(squares, editor, setChosen);
  const soundCount = pack.assignments.filter((a) => a.state === "pack").length;
  const inWindows = isInWindows(pack);
  const changesNothing = pack.assignments.every((a) => a.state === "default");
  // A file of the person's own can have been edited since, under the same name.
  const canPutAgain = inWindows && pack.assignments.some((a) => a.filePath);
  const mine = pack.origin === "custom";

  // So that a screen reader says where it landed, and Tab goes on from here.
  useEffect(() => title.current?.focus(), []);

  function remove() {
    const putBack = deleteCustomPack(pack.id);
    openPack(null);
    reloadPacks();
    say({
      title: t("board.deleted", { name: pack.name }),
      action: {
        label: t("common.undo"),
        run: () => {
          putBack();
          reloadPacks();
        },
      },
    });
  }

  function keepAsMine() {
    openMaker({
      key: "mix",
      from: {
        name: "",
        cover: { gradientFrom: pack.cover.gradientFrom, gradientTo: pack.cover.gradientTo, glyph: "", sticker: "star" },
        assignments: pack.assignments.map((a) => borrow(pack, a)),
      },
    });
  }

  return (
    <>
      <main className={styles.board} onKeyDown={(event) => event.key === "Escape" && openPack(null)}>
        <header className={styles.header}>
          <Button icon={<BackIcon />} aria-label={t("common.back")} onClick={() => openPack(null)} />
          <Cartridge cover={pack.cover} className={styles.cartridge} />
          <div className={styles.name}>
            <h1 ref={title} tabIndex={-1}>
              {pack.name}
            </h1>
            <p>{[t("board.sounds", { count: soundCount }), pack.releaseYear].filter(Boolean).join(" · ")}</p>
          </div>
          {editor.dirty && (
            <>
              <Button icon={<UndoIcon />} onClick={editor.reset}>
                {t("board.reset")}
              </Button>
              {!mine && (
                <Button icon={<PlusIcon />} onClick={keepAsMine}>
                  {t("board.keepAsMine")}
                </Button>
              )}
            </>
          )}
          {mine ? (
            <>
              <Button icon={<TrashIcon />} aria-label={t("board.delete")} title={t("board.delete")} onClick={remove} />
              <Button onClick={() => openMaker({ key: pack.id, from: pack })}>{t(readDraft(pack.id) ? "board.goOn" : "board.change")}</Button>
            </>
          ) : (
            <Button icon={<InfoIcon />} aria-label={t("board.about")} title={t("board.about")} onClick={() => setAbout(true)} />
          )}
          <Button
            look="go"
            className={inWindows ? styles.inWindows : ""}
            disabled={(inWindows && !canPutAgain) || applying !== null || restoringId !== null || changesNothing}
            title={canPutAgain ? t("deck.putAgain") : undefined}
            onClick={() => void apply(pack)}
          >
            {t(applying ? "board.putting" : inWindows ? "board.inWindows" : "board.put")}
          </Button>
        </header>

        <Pads squares={squares} chosen={chosen} onChoose={setChosen} under={under} showSwapped={!mine} />

        <SquareBar square={square} idle={<p className={styles.idle}>{t(soundCount ? "board.press" : "board.noSounds")}</p>}>
          {square && (
            <>
              <Button look="strong" aria-expanded={swapping} onClick={() => setSwapping(!swapping)}>
                {t("square.swap")}
              </Button>
              <Button disabled={square.assignment.state === "disabled"} onClick={() => editor.disable(square.meta.id)}>
                {t("square.mute")}
              </Button>
              <Button disabled={square.assignment.state === "default"} onClick={() => editor.useDefault(square.meta.id)}>
                {t("square.useWindows")}
              </Button>
            </>
          )}
        </SquareBar>
      </main>
      {swapping && square && (
        <SoundDrawer square={square} packId={pack.id} edits={editor} onClose={() => setSwapping(false)} />
      )}
      {about && <AboutPack pack={pack} squares={squares} onClose={() => setAbout(false)} />}
    </>
  );
}
