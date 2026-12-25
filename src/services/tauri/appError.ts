import type { TranslationKey } from "../../i18n";
import type { ApplyOutcome } from "../../types/applyPack";

/** What the sound-file and apply commands reject with (src-tauri/src/sound_file.rs). */
interface AppError {
  code: string;
  detail: string;
}

const MESSAGE_BY_CODE: Record<string, TranslationKey> = {
  "file-missing": "error.fileMissing",
  "not-wav": "error.notWav",
  "too-big": "error.tooBig",
  download: "error.download",
  disk: "error.disk",
  backup: "error.backup",
};

function isAppError(error: unknown): error is AppError {
  return typeof error === "object" && error !== null && "code" in error && "detail" in error;
}

/**
 * Everything but a registry failure happens before the first write, so those
 * are "nothing changed, try again" and only the registry one is not.
 */
export function describeAppError(error: unknown): Exclude<ApplyOutcome, { status: "success" }> {
  if (isAppError(error)) {
    const message = MESSAGE_BY_CODE[error.code];
    if (message) return { status: "recoverable-error", message, detail: error.detail };
    return { status: "unrecoverable-error", message: "error.registryWrite", detail: error.detail };
  }
  return { status: "unrecoverable-error", message: "error.registryWrite", detail: String(error) };
}
