import { useEffect, useRef, useState } from "react";
import { startPreview, type PreviewState } from "../services/audio/previewPlayer";
import { useT } from "../i18n";
import { IconButton } from "./IconButton";
import { AlertCircleIcon, PauseIcon, PlayIcon } from "./icons/icons";

interface AudioPreviewButtonProps {
  /** Distinguishes the synthesized tone fallback — same seed, same pitch. */
  seed: string;
  durationMs?: number;
  label: string;
  disabled?: boolean;
  size?: "sm" | "md";
  /** When set, streams this real file instead of the synthesized tone. */
  audioUrl?: string;
}

/**
 * Plays the pack's real audio file when `audioUrl` is known (remote-catalog
 * packs). Otherwise falls back to a short synthesized tone standing in for
 * the sound (see services/audio/tonePreview.ts — demo packs only, since
 * their file names don't correspond to any real audio).
 */
export function AudioPreviewButton({
  seed,
  durationMs = 650,
  label,
  disabled,
  size = "md",
  audioUrl,
}: AudioPreviewButtonProps) {
  const t = useT();
  const [state, setState] = useState<PreviewState>("idle");
  const stopRef = useRef<() => void>(() => {});

  // The list of sounds keeps its buttons when another pack is selected, so a
  // button can start standing for another file while the old one still plays.
  useEffect(() => {
    setState("idle");
    return () => stopRef.current();
  }, [seed, audioUrl]);

  function toggle() {
    if (state === "playing") stopRef.current();
    else stopRef.current = startPreview({ seed, durationMs, audioUrl }, setState);
  }

  const accessibleLabel =
    state === "failed"
      ? t("preview.failed", { label })
      : state === "playing"
        ? t("preview.stop", { label })
        : audioUrl
          ? t("preview.play", { label })
          : t("preview.playDemo", { label });

  return (
    <IconButton
      label={accessibleLabel}
      icon={state === "failed" ? <AlertCircleIcon /> : state === "playing" ? <PauseIcon /> : <PlayIcon />}
      variant={state === "playing" ? "accent" : "default"}
      size={size}
      disabled={disabled}
      onClick={toggle}
    />
  );
}
