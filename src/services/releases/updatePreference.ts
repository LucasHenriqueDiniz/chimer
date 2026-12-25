/**
 * Whether Chimer may ask GitHub about new versions, and which version's notice
 * was closed. On unless turned off: someone on an old build is exactly who
 * would never go looking.
 */

const CHECK_KEY = "sounddeck.updateCheck";
const CLOSED_KEY = "sounddeck.updateNoticeClosed";

const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered, but it still holds until the window closes.
  }
  listeners.forEach((listener) => listener());
}

let checkOn = read(CHECK_KEY) !== "off";
let closedVersion = read(CLOSED_KEY);

export const isUpdateCheckOn = () => checkOn;
export const getClosedVersion = () => closedVersion;

export function setUpdateCheck(on: boolean) {
  checkOn = on;
  write(CHECK_KEY, on ? "on" : "off");
}

export function closeNotice(version: string) {
  closedVersion = version;
  write(CLOSED_KEY, version);
}

export function subscribeToUpdatePreference(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
