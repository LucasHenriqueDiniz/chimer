/**
 * One sound at a time on the whole page. The orchestra, the building and the
 * packs each play on their own, and whoever starts makes the others stop.
 */
let current: (() => void) | null = null;

export function takeTurn(stop: () => void): void {
  if (current !== stop) current?.();
  current = stop;
}
