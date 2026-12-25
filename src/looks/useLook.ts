import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppState } from "../app/AppState";
import { useApplyPackFlow } from "../features/apply-pack/useApplyPackFlow";
import { useI18n } from "../i18n";
import { SOUND_EVENT_CATALOG } from "../mocks/soundEventCatalog";
import { startPreview, stopPreview } from "../services/audio/previewPlayer";
import { signatureSoundUrl } from "../services/audio/signatureSound";
import { listBackups, restoreBackup } from "../services/tauri/backupService";
import { resolvePackFileUrl } from "../services/tauri/remoteCatalogService";
import type { BackupEntry } from "../types/backup";
import type { SoundPack } from "../types/pack";
import { eventKey, type EventCategory, type PackEventAssignment, type WindowsEventId } from "../types/soundEvent";
import { fill, lookWords } from "./words";

export type FamilyId = "system" | "win7" | "vista" | "plus" | "mine";
const ORDER = ["win95", "win98", "xp-real", "vista", "win7", "win8", "win10"];

export function familyOf(pack: SoundPack): FamilyId {
  if (pack.origin === "custom") return "mine";
  if (pack.id.startsWith("win7-")) return "win7";
  if (pack.id.startsWith("vista-")) return "vista";
  if (pack.id.startsWith("plus") || pack.id === "win98-plus") return "plus";
  return "system";
}

export interface Pad {
  key: string;
  id: WindowsEventId;
  name: string;
  category: EventCategory;
  state: PackEventAssignment["state"];
  url?: string;
  /** What this square holds, in words. */
  source: string;
  borrowed: boolean;
  note?: string;
}

export interface Toast {
  id: number;
  title: string;
  text?: string;
  undo?: boolean;
}

/** What both looks need from the program: the same state and services as today, in the words of the new screens. */
export function useLook() {
  const app = useAppState();
  const { lang } = useI18n();
  const w = lookWords(lang);
  const packs = useMemo(() => {
    if (app.packsState.status !== "success") return [];
    const rank = (p: SoundPack) => (ORDER.indexOf(p.id) + 1 || 50) + (familyOf(p) === "system" ? 0 : 100);
    return [...app.packsState.data].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [app.packsState]);
  const applied = packs.find((p) => p.id === app.appliedPackId) ?? null;

  // ---- sound
  const [playing, setPlaying] = useState<string | null>(null);
  const play = useCallback((key: string, url?: string) => {
    startPreview({ audioUrl: url, seed: key }, (state) => setPlaying((now) => (state === "playing" ? key : now === key ? null : now)));
  }, []);
  const playPack = useCallback((pack: SoundPack) => play(`pack:${pack.id}`, signatureSoundUrl(pack) ?? undefined), [play]);

  // ---- the sounds of the open pack
  const pack = app.selectedPack;
  const pads = useMemo<Pad[]>(() => {
    if (!pack) return [];
    const byKey = new Map(app.editor.assignments.map((a) => [eventKey(a.eventId), a]));
    return SOUND_EVENT_CATALOG.map((meta) => {
      const key = eventKey(meta.id);
      const a = byKey.get(key);
      const state = a?.state ?? "default";
      const url = state === "pack" && a?.fileName && !a.filePath && pack.remoteBaseUrl ? resolvePackFileUrl(pack.remoteBaseUrl, a.sourcePackId ?? pack.id, a.fileName) : undefined;
      const silentThen = state === "default" && pack.silent?.includes(meta.id.event);
      return {
        key, id: meta.id, name: w.events[meta.id.event] ?? meta.friendlyName, category: meta.category, state, url,
        borrowed: Boolean(a?.sourcePackId || a?.filePath),
        source: state === "disabled" ? w.isMute : state === "default" ? (silentThen ? fill(w.silentThen, { name: pack.name }) : w.isSystem) : a?.filePath ? w.fromFile : a?.sourcePackName ? fill(w.fromOther, { name: a.sourcePackName }) : w.fromPack,
        note: meta.unheard ? w.unheard : undefined,
      };
    });
  }, [app.editor.assignments, pack, w]);

  /** The same event in every other pack that has it. */
  const others = useCallback((id: WindowsEventId) => packs.flatMap((p) => {
    const a = p.assignments.find((x) => eventKey(x.eventId) === eventKey(id));
    if (p.id === pack?.id || a?.state !== "pack" || !a.fileName || !p.remoteBaseUrl) return [];
    return [{ pack: p, fileName: a.fileName, durationMs: a.durationMs, url: resolvePackFileUrl(p.remoteBaseUrl, p.id, a.fileName) }];
  }), [packs, pack?.id]);

  // ---- putting it in Windows and going back
  const [toast, setToast] = useState<Toast | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [restoring, setRestoring] = useState<string | null>(null);
  const say = useCallback((t: Omit<Toast, "id">) => setToast({ ...t, id: Date.now() }), []);
  useEffect(() => { void listBackups().then(setBackups); }, [app.backupsVersion]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast((now) => (now === toast ? null : now)), 9000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const flow = useApplyPackFlow(app.onApplySuccess);
  const target = useRef<SoundPack | null>(null);
  const phase = flow.state.phase;
  const { reset } = flow;
  useEffect(() => {
    if (phase === "success") say({ title: fill(w.done, { name: target.current?.name ?? "" }), text: w.kept, undo: true });
    else if (phase === "recoverable-error" || phase === "unrecoverable-error") say({ title: w.failed });
    else return;
    reset();
  }, [phase, reset, say, w]);
  const apply = (which: SoundPack) => {
    if (phase === "running") return;
    stopPreview();
    target.current = which;
    flow.start(which);
  };
  const goBack = async (entry: BackupEntry) => {
    setRestoring(entry.id);
    const result = await restoreBackup(entry.id);
    setRestoring(null);
    if (!result.ok) { say({ title: w.failed }); return; }
    app.onRestoreSuccess();
    say({ title: w.undone });
  };
  const own = backups.find((b) => b.ownSounds) ?? null;
  const steps = ["validating", "copying-files", "creating-backup", "processing-audio", "writing-registry", "verifying", "complete"];
  const progress = phase === "running" ? Math.min(1, (steps.indexOf(flow.state.progressPhase) + flow.state.progressValue) / (steps.length - 1)) : 0;

  return { app, w, lang, packs, applied, pack, pads, others, playing, play, playPack, apply, applying: phase === "running" ? target.current : null, progress, backups, own, goBack, restoring, toast, closeToast: () => setToast(null) };
}
export type Look = ReturnType<typeof useLook>;
