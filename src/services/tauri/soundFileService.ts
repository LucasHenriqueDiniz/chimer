import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { TranslationKey } from "../../i18n";
import { describeAppError } from "./appError";
import { isRunningInTauri } from "./windowsSoundService";

/** A .wav of the person's own. In the browser build `path` is a blob address. */
export interface OwnSound {
  path: string;
  fileName: string;
}

export type PickSoundResult =
  | { status: "picked"; sound: OwnSound }
  | { status: "cancelled" }
  | { status: "invalid"; reason: TranslationKey };

const nameOf = (path: string) => path.split(/[\\/]/).pop() ?? path;

/**
 * The extension says nothing: a renamed .mp3 would be accepted and then simply
 * never play. Rust reads what is inside.
 */
export async function checkSound(path: string): Promise<PickSoundResult> {
  try {
    await invoke("check_sound", { path });
    return { status: "picked", sound: { path, fileName: nameOf(path) } };
  } catch (error) {
    return { status: "invalid", reason: describeAppError(error).message as TranslationKey };
  }
}

export async function pickSound(): Promise<PickSoundResult> {
  if (!isRunningInTauri()) return pickInBrowser();
  const path = await open({ multiple: false, filters: [{ name: "WAV", extensions: ["wav"] }] });
  return typeof path === "string" ? checkSound(path) : { status: "cancelled" };
}

/**
 * An address the webview can play. It has no access to the disk, so Rust hands
 * over the bytes, and only of something that really is a .wav. Whoever asks has
 * to give the address back with `URL.revokeObjectURL`.
 */
export async function openOwnSound(path: string): Promise<string> {
  const bytes = await invoke<ArrayBuffer>("read_sound", { path });
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}

/**
 * Copies it into the app's folder, which also happens when a pack goes into
 * Windows. A pack can be made today and used next month, though, and by then
 * the Downloads folder has been tidied up.
 */
export async function keepOwnSound(path: string): Promise<void> {
  if (!isRunningInTauri()) return;
  // Applying it says what went wrong, if it still does by then.
  await invoke("import_sound", { path }).catch(() => {});
}

function pickInBrowser(): Promise<PickSoundResult> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".wav";
    input.addEventListener("cancel", () => resolve({ status: "cancelled" }));
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      resolve(
        file
          ? { status: "picked", sound: { path: URL.createObjectURL(file), fileName: file.name } }
          : { status: "cancelled" },
      );
    });
    input.click();
  });
}
