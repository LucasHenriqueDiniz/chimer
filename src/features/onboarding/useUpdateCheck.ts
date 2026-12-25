import { useEffect, useState, useSyncExternalStore } from "react";
import { checkForUpdate, type ReleaseInfo } from "../../services/releases/releaseService";
import {
  closeNotice,
  getClosedVersion,
  isUpdateCheckOn,
  subscribeToUpdatePreference,
} from "../../services/releases/updatePreference";

/**
 * Whether a newer release exists, asked once per launch and again when the
 * check is turned back on. Failures are swallowed: not knowing about an update
 * is a non-event, and an error banner for it would be noise.
 */
export function useUpdateCheck() {
  const [found, setFound] = useState<ReleaseInfo | null>(null);
  const on = useSyncExternalStore(subscribeToUpdatePreference, isUpdateCheckOn);
  const closed = useSyncExternalStore(subscribeToUpdatePreference, getClosedVersion);

  useEffect(() => {
    if (!on) return;
    let active = true;
    checkForUpdate()
      .then((info) => active && setFound(info))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [on]);

  const update = on ? found : null;
  return {
    update,
    noticeOpen: update !== null && update.version !== closed,
    closeNotice: () => update && closeNotice(update.version),
  };
}
