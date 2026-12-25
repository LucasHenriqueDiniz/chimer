import { useState } from "react";
import type { SoundPack } from "../types/pack";
import { isSticker, Sticker } from "./Sticker";
import styles from "./Cartridge.module.css";

interface CartridgeProps {
  /** Without one it is the person's own sounds, which have no cover. */
  cover?: SoundPack["cover"];
  className?: string;
}

/** A pack, as something you could hold: the cover is the label. */
export function Cartridge({ cover, className }: CartridgeProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const image = cover?.imageUrl && cover.imageUrl !== broken ? cover.imageUrl : null;

  return (
    <span
      className={[styles.cartridge, className].filter(Boolean).join(" ")}
      style={cover && { backgroundColor: cover.gradientFrom }}
      aria-hidden="true"
    >
      <span className={styles.ribs} />
      {image ? (
        // A cover further down the shelves is only downloaded when someone
        // scrolls to it.
        <img src={image} alt="" loading="lazy" decoding="async" onError={() => setBroken(image)} />
      ) : (
        <span className={styles.label}>
          {isSticker(cover?.sticker) ? <Sticker id={cover.sticker} /> : cover ? cover.glyph : <Sticker id="note" />}
        </span>
      )}
      <span className={styles.pins} />
    </span>
  );
}
