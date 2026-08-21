import { SOUND_EVENT_CATALOG } from "../mocks/soundEventCatalog";
import type { WindowsEventId } from "../types/soundEvent";
import { eventKey } from "../types/soundEvent";

/**
 * Repairs event ids saved before the Explorer events were spelled correctly.
 *
 * Navigating, EmptyRecycleBin and BlockedPopup were catalogued under
 * `.Default` when they actually live under `Explorer` in the registry. Two
 * kinds of user data captured that mistake: per-pack overrides (keyed by
 * `eventKey`) and custom packs (which store the whole `WindowsEventId`).
 *
 * Both are looked up by `eventKey`, so a stale id doesn't fail loudly — it
 * simply never matches the catalog again. An override would stop layering and
 * a custom pack's sound would vanish from the editor while still being written
 * to a dead `.Default\<event>` key on apply. Rewriting the app on read costs
 * one map lookup and makes the mistake disappear with the data that carries it.
 */
const APP_BY_EVENT = new Map(SOUND_EVENT_CATALOG.map((meta) => [meta.id.event, meta.id.app]));

/** Returns the id the catalog uses today, or the input when nothing moved. */
export function migrateEventId(id: WindowsEventId): WindowsEventId {
  const app = APP_BY_EVENT.get(id.event);
  return app && app !== id.app ? { app, event: id.event } : id;
}

/** Same, for a stored `eventKey` string. Unknown keys are passed through. */
export function migrateEventKey(key: string): string {
  const separator = key.indexOf("\\");
  if (separator < 0) return key;
  const id = { app: key.slice(0, separator), event: key.slice(separator + 1) };
  const migrated = migrateEventId(id);
  return migrated === id ? key : eventKey(migrated);
}
