import { useEffect, useMemo, useRef, useState } from "react";
import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { Cartridge } from "../../components/Cartridge";
import { CloseIcon, PauseIcon, PlayIcon, PlusIcon, SearchIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import { FAMILY_ORDER, familyOf, type FamilyId } from "../../lib/packFamilies";
import { eraOf } from "../../lib/packTags";
import { signatureSound } from "../../services/audio/packSounds";
import { toggleSound, usePlayer } from "../../services/audio/player";
import type { SoundPack } from "../../types/pack";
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
    if (!hidden) lastOpened.current?.focus({ preventScroll: true });
  }, [hidden]);

  const families = useMemo(() => FAMILY_ORDER.filter((family) => packs.some((p) => familyOf(p) === family)), [packs]);
  // The last pack of that shelf may have been deleted.
  const onlyShelf = shelf && families.includes(shelf) ? shelf : null;
  const needle = query.trim().toLowerCase();
  const found = packs.filter(
    (pack) =>
      (!onlyShelf || familyOf(pack) === onlyShelf) &&
      [pack.name, pack.author, eraOf(pack) ?? ""].some((text) => text.toLowerCase().includes(needle)),
  );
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
            {t("shelves.make")}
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
      ) : found.length === 0 ? (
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
          return (
            list.length > 0 && (
              <section key={family}>
                <h2>{t(`shelf.${family}`)}</h2>
                <ul>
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
