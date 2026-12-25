import { useEffect, useRef, useState } from "react";
import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { Cartridge } from "../../components/Cartridge";
import { CloseIcon, PauseIcon, PlayIcon, PlusIcon, SearchIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import { FAMILY_ORDER, familyOf, type FamilyId } from "../../lib/packFamilies";
import { eraOf } from "../../lib/packTags";
import { signatureSound } from "../../services/audio/packSounds";
import { toggleSound, usePlayer } from "../../services/audio/player";
import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import type { SoundPack } from "../../types/pack";
import { countSounds, readDraft, type Draft } from "../maker/useMaker";
import { NoPacks } from "./NoPacks";
import styles from "./Shelves.module.css";

export function Shelves({ hidden }: { hidden: boolean }) {
  const t = useT();
  const { packsState, packs, appliedId, openPack, openMaker } = useAppState();
  const [query, setQuery] = useState("");
  const [shelf, setShelf] = useState<FamilyId | null>(null);
  const lastOpened = useRef<HTMLButtonElement | null>(null);

  // Coming back from a pack: the keyboard goes on from the one that was open.
  useEffect(() => {
    if (hidden) return;
    lastOpened.current?.focus({ preventScroll: true });
    // Only once: coming from another screen, the keyboard stays on its button.
    lastOpened.current = null;
  }, [hidden]);

  // Read again on every way back here, which is when it can have changed.
  const unfinished = hidden ? null : readDraft("new");
  const families = FAMILY_ORDER.filter(
    (family) => (family === "mine" && unfinished !== null) || packs.some((p) => familyOf(p) === family),
  );
  // The last pack of that shelf may have been deleted.
  const onlyShelf = shelf && families.includes(shelf) ? shelf : null;
  const needle = query.trim().toLowerCase();
  const found = packs.filter(
    (pack) =>
      (!onlyShelf || familyOf(pack) === onlyShelf) &&
      [pack.name, pack.author, eraOf(pack) ?? ""].some((text) => text.toLowerCase().includes(needle)),
  );
  const showUnfinished =
    unfinished !== null && (!onlyShelf || onlyShelf === "mine") && unfinished.name.toLowerCase().includes(needle);
  const clear = () => {
    setQuery("");
    setShelf(null);
  };

  return (
    <main className={styles.shelves} hidden={hidden}>
      <div className={styles.top}>
        <div className={styles.find}>
          <label className={styles.search}>
            <SearchIcon />
            <input
              type="search"
              value={query}
              placeholder={t("shelves.search")}
              aria-label={t("shelves.search")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <Button look="strong" icon={<PlusIcon />} onClick={() => openMaker()}>
            {t(unfinished ? "shelves.goOn" : "shelves.make")}
          </Button>
        </div>
        {packs.length > 0 && (
          <div className={styles.jumps} role="group" aria-label={t("shelves.filter")}>
            <button type="button" aria-pressed={!onlyShelf} onClick={() => setShelf(null)}>
              {t("shelves.all")}
            </button>
            {families.map((family) => (
              <button key={family} type="button" aria-pressed={onlyShelf === family} onClick={() => setShelf(family)}>
                {t(`shelf.${family}`)}
              </button>
            ))}
            <p aria-live="polite">
              {t(found.length === packs.length ? "shelves.total" : "shelves.count", { shown: found.length, total: packs.length })}
            </p>
          </div>
        )}
      </div>

      {packsState.status !== "success" ? (
        <NoPacks />
      ) : found.length === 0 && !showUnfinished ? (
        <div className={styles.none}>
          <h2>{t(packs.length === 0 ? "shelves.empty" : "shelves.notFound")}</h2>
          {packs.length > 0 && (
            <Button look="strong" icon={<CloseIcon />} onClick={clear}>
              {t("shelves.clear")}
            </Button>
          )}
        </div>
      ) : (
        families.map((family) => {
          const list = found.filter((pack) => familyOf(pack) === family);
          const halfway = family === "mine" && showUnfinished;
          return (
            (halfway || list.length > 0) && (
              <section key={family}>
                <h2>{t(`shelf.${family}`)}</h2>
                <ul>
                  {halfway && <Unfinished draft={unfinished} onOpen={() => openMaker()} />}
                  {list.map((pack) => (
                    <OnShelf
                      key={pack.id}
                      pack={pack}
                      inWindows={pack.id === appliedId}
                      onOpen={(button) => {
                        lastOpened.current = button;
                        openPack(pack.id);
                      }}
                    />
                  ))}
                </ul>
              </section>
            )
          );
        })
      )}
    </main>
  );
}

/** The pack being made, as full as it is. Nothing else says it is still there. */
function Unfinished({ draft, onOpen }: { draft: Draft; onOpen: () => void }) {
  const t = useT();
  const name = draft.name.trim() || t("maker.namePlaceholder");
  const count = countSounds(draft);
  const total = SOUND_EVENT_CATALOG.length;
  return (
    <li>
      <button
        type="button"
        className={`${styles.open} ${styles.unfinished}`}
        aria-label={t("shelves.unfinished", { name, count, total })}
        onClick={onOpen}
      >
        <span>
          <Cartridge cover={draft.cover} />
          <span style={{ clipPath: `inset(${(1 - count / total) * 100}% -4px -8px)` }}>
            <Cartridge cover={draft.cover} />
          </span>
        </span>
        <span className={styles.name}>
          {name}
          <small>{t("maker.count", { count, total })}</small>
        </span>
      </button>
    </li>
  );
}

interface OnShelfProps {
  pack: SoundPack;
  inWindows: boolean;
  onOpen: (button: HTMLButtonElement) => void;
}

function OnShelf({ pack, inWindows, onOpen }: OnShelfProps) {
  const t = useT();
  const { playing } = usePlayer();
  const key = `pack:${pack.id}`;
  const sound = signatureSound(pack);
  const count = pack.assignments.filter((a) => a.state === "pack").length;

  return (
    <li className={inWindows ? styles.inWindows : ""}>
      <button
        type="button"
        className={styles.open}
        aria-label={t(inWindows ? "shelves.packInWindows" : "shelves.pack", { name: pack.name, count })}
        onClick={(event) => onOpen(event.currentTarget)}
      >
        <Cartridge cover={pack.cover} />
        <span className={styles.name}>{pack.name}</span>
      </button>
      {sound && (
        <button
          type="button"
          className={styles.hear}
          aria-pressed={playing === key}
          aria-label={t("common.listenTo", { name: pack.name })}
          onClick={() => toggleSound({ ...sound, key })}
        >
          {playing === key ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        </button>
      )}
    </li>
  );
}
