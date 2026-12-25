import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { describeAppError } from "./appError";
import { isRunningInTauri } from "./windowsSoundService";

/**
 * Real integration: uses the already-installed `@tauri-apps/plugin-dialog`
 * to open the native file picker. This only returns a path the user
 * explicitly chose. The webview has no filesystem capability; Rust reads the
 * header to confirm it is a .wav, and copies the file when a pack is applied.
 */

const AUDIO_EXTENSIONS = ["wav"];

export type PickWavResult =
  | { status: "picked"; path: string; fileName: string }
  | { status: "cancelled" }
  | { status: "invalid"; reason: string }
  | { status: "unavailable" };

export async function pickReplacementWav(): Promise<PickWavResult> {
  if (!isRunningInTauri()) {
    return { status: "unavailable" };
  }

  const selection = await open({
    multiple: false,
    filters: [{ name: "Audio (WAV)", extensions: AUDIO_EXTENSIONS }],
  });

  if (!selection || Array.isArray(selection)) {
    return { status: "cancelled" };
  }

  const fileName = selection.split(/[\\/]/).pop() ?? selection;
  const extension = fileName.split(".").pop()?.toLowerCase();
  if (!extension || !AUDIO_EXTENSIONS.includes(extension)) {
    return { status: "invalid", reason: "error.invalidWav" };
  }

  // The extension says nothing: a renamed .mp3 would be accepted and then
  // simply never play.
  try {
    await invoke("check_sound", { path: selection });
  } catch (error) {
    return { status: "invalid", reason: describeAppError(error).message };
  }

  return { status: "picked", path: selection, fileName };
}
