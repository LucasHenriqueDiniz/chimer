import { useCallback, useRef, useState } from "react";
import type { TranslationKey } from "../../i18n";
import { playPackConfirmation } from "../../services/audio/packSounds";
import { stopSound } from "../../services/audio/player";
import { runApplyPack, type ApplyPackHandle } from "../../services/tauri/applyPackService";
import type { ApplyPhase } from "../../types/applyPack";
import type { SoundPack } from "../../types/pack";

export interface Applying {
  pack: SoundPack;
  phase: ApplyPhase;
  /** 0–1 over the whole thing. */
  progress: number;
  /** Not once Windows is being written: stopping halfway is not an option there. */
  canCancel: boolean;
}

export interface ApplyFailure {
  pack: SoundPack;
  message: TranslationKey;
  detail?: string;
  /** The sounds were written, so "nothing changed" would be a lie. */
  changed: boolean;
}

/** Where each step starts. Downloading is the only one that takes any time. */
const STARTS: Record<ApplyPhase, number> = {
  validating: 0,
  "copying-files": 0.05,
  "processing-audio": 0.8,
  "creating-backup": 0.8,
  "writing-registry": 0.85,
  verifying: 0.95,
  complete: 1,
};
const ORDER = Object.entries(STARTS).sort((a, b) => a[1] - b[1]).map(([phase]) => phase as ApplyPhase);

function overall(phase: ApplyPhase, within: number): number {
  const start = STARTS[phase];
  const next = ORDER.map((p) => STARTS[p]).find((value) => value > start) ?? 1;
  return start + (next - start) * within;
}

interface Outcomes {
  onStart: () => void;
  onSuccess: (pack: SoundPack, backupId: string) => void;
  onCancelled: () => void;
  /** Failed or not, a backup may have been saved. */
  onEnd: () => void;
}

export function useApplyPack({ onStart, onSuccess, onCancelled, onEnd }: Outcomes) {
  const [applying, setApplying] = useState<Applying | null>(null);
  const [failure, setFailure] = useState<ApplyFailure | null>(null);
  const running = useRef<ApplyPackHandle | null>(null);

  const apply = useCallback(
    async (pack: SoundPack) => {
      if (running.current) return;
      stopSound();
      onStart();
      setFailure(null);
      setApplying({ pack, phase: "validating", progress: 0, canCancel: true });

      const { promise, handle } = runApplyPack(pack, ({ phase, phaseProgress }) => {
        const canCancel = STARTS[phase] < STARTS["writing-registry"];
        setApplying({ pack, phase, progress: overall(phase, phaseProgress), canCancel });
      });
      running.current = handle;
      const outcome = await promise;
      running.current = null;
      setApplying(null);
      onEnd();

      if (outcome.status === "success") {
        playPackConfirmation(pack);
        onSuccess(pack, outcome.backupId);
      } else if (outcome.message === "error.applyCancelled") {
        onCancelled();
      } else {
        setFailure({
          pack,
          message: outcome.message as TranslationKey,
          detail: outcome.detail,
          changed: outcome.status === "unrecoverable-error" && Boolean(outcome.changed),
        });
      }
    },
    [onStart, onSuccess, onCancelled, onEnd],
  );

  return {
    apply,
    applying,
    cancelApply: () => running.current?.cancel(),
    failure,
    closeFailure: () => setFailure(null),
  };
}
