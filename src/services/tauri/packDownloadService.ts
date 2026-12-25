import { invoke } from "@tauri-apps/api/core";

/**
 * Wrapper around the `download_pack_asset` Tauri command
 * (src-tauri/src/pack_download.rs), used by the apply flow to pull a catalog
 * pack's audio down before writing it into the registry. Previews stream
 * straight from the remote URL instead, so this is the only path that puts
 * catalog audio on disk.
 *
 * The Rust side enforces the real safety boundary (https-only, the catalog's
 * host, no path traversal, content that really is a .wav) — this wrapper
 * doesn't duplicate that logic. It rejects with an AppError (see appError.ts).
 */
export async function downloadPackAsset(
  url: string,
  packId: string,
  fileName: string,
): Promise<string> {
  return invoke<string>("download_pack_asset", { url, packId, fileName });
}
