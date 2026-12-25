import { useEffect, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { TranslationKey } from "../../i18n";
import { checkSound, type OwnSound } from "../../services/tauri/soundFileService";
import { isRunningInTauri } from "../../services/tauri/windowsSoundService";

interface Handlers {
  onDrop: (square: string, sounds: OwnSound[]) => void;
  onRefused: (reason: TranslationKey) => void;
}

const squareAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-pad]")?.dataset.pad ?? null;

/** Files dragged in from a Windows folder and let go over a square. Returns the one they are over. */
export function useFileDrop(handlers: Handlers): string | null {
  const [under, setUnder] = useState<string | null>(null);
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    if (!isRunningInTauri()) return listenInBrowser(setUnder, (square, sounds) => latest.current.onDrop(square, sounds));

    // The window takes the files before the page can see them, and says where
    // in the pixels of the screen, not of the page.
    const place = ({ x, y }: { x: number; y: number }) => squareAt(x / devicePixelRatio, y / devicePixelRatio);
    const listening = getCurrentWebview().onDragDropEvent(async ({ payload }) => {
      if (payload.type === "leave") return setUnder(null);
      if (payload.type !== "drop") return setUnder(place(payload.position));
      setUnder(null);
      const square = place(payload.position);
      if (!square) return;
      const results = await Promise.all(payload.paths.map(checkSound));
      const sounds = results.flatMap((r) => (r.status === "picked" ? [r.sound] : []));
      const refused = results.find((r) => r.status === "invalid");
      if (sounds.length > 0) latest.current.onDrop(square, sounds);
      if (refused?.status === "invalid") latest.current.onRefused(refused.reason);
    });
    return () => void listening.then((stop) => stop());
  }, []);

  return under;
}

function listenInBrowser(setUnder: (key: string | null) => void, onDrop: Handlers["onDrop"]): () => void {
  const over = (event: DragEvent) => {
    event.preventDefault();
    setUnder(squareAt(event.clientX, event.clientY));
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setUnder(null);
    const square = squareAt(event.clientX, event.clientY);
    const files = [...(event.dataTransfer?.files ?? [])].filter((file) => /\.wav$/i.test(file.name));
    if (square && files.length > 0) {
      onDrop(square, files.map((file) => ({ path: URL.createObjectURL(file), fileName: file.name })));
    }
  };
  window.addEventListener("dragover", over);
  window.addEventListener("drop", drop);
  return () => {
    window.removeEventListener("dragover", over);
    window.removeEventListener("drop", drop);
  };
}
