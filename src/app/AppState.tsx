import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useApplyPack } from "../features/apply-pack/useApplyPack";
import { usePackEditor } from "../features/board/usePackEditor";
import type { MakerStart } from "../features/maker/useMaker";
import { useFirstRun } from "../features/onboarding/useFirstRun";
import { useBackups } from "../features/saved/useBackups";
import { useTheme } from "../hooks/useTheme";
import { useT, type TranslationKey } from "../i18n";
import { sortPacks } from "../lib/packFamilies";
import { isPlaying } from "../lib/schemeMatch";
import { applyOverrides, listOverrides } from "../services/tauri/eventOverrideService";
import { listPacks, readWindows, type WindowsNow } from "../services/tauri/packService";
import type { AsyncState } from "../types/async";
import type { SoundPack } from "../types/pack";
import { useToast } from "./useToast";

export type ViewId = "packs" | "saved" | "settings" | "maker";

/**
 * Everything more than one screen needs. The parts live in hooks of their own;
 * this is where one thing happening somewhere (a pack going into Windows)
 * reaches the others (the list of saved sounds, the message at the bottom).
 */
function useAppValue() {
  const t = useT();
  const { theme, setTheme } = useTheme();
  const { toast, say, closeToast } = useToast();
  const { kind: onboarding, dismiss: dismissOnboarding, showTour } = useFirstRun();

  // ---- the library
  const [packsState, setPacksState] = useState<AsyncState<SoundPack[]>>({ status: "loading" });
  const reloadPacks = useCallback(() => {
    // The shelves stay up while a new pack is being added to them.
    setPacksState((prev) => (prev.status === "success" ? prev : { status: "loading" }));
    listPacks()
      .then((packs) => setPacksState({ status: "success", data: sortPacks(packs) }))
      .catch((error: unknown) => setPacksState({ status: "error", message: String(error) }));
  }, []);
  const packs = useMemo(() => (packsState.status === "success" ? packsState.data : []), [packsState]);

  // ---- where the person is
  const [view, setView] = useState<ViewId>("packs");
  const [openId, setOpenId] = useState<string | null>(null);
  const [makerStart, setMakerStart] = useState<MakerStart>({ key: "new" });
  const openPack = useCallback((id: string | null) => {
    setOpenId(id);
    setView("packs");
  }, []);
  const openMaker = useCallback((start: MakerStart = { key: "new" }) => {
    setMakerStart(start);
    setView("maker");
  }, []);
  const go = useCallback((to: ViewId) => {
    setOpenId(null);
    setView(to);
  }, []);

  // One editor for the open pack, shared by whatever shows it.
  const published = packs.find((p) => p.id === openId) ?? null;
  const editor = usePackEditor(published);
  const pack: SoundPack | null = published && { ...published, assignments: editor.assignments };

  // ---- Windows
  const [windows, setWindows] = useState<WindowsNow | null>(null);
  const refreshWindows = useCallback(() => void readWindows().then(setWindows), []);

  const { backups, reload: reloadBackups, restore, restoringId } = useBackups(refreshWindows);
  const ownBackup = backups.status === "success" ? backups.data.find((b) => b.ownSounds) : undefined;

  const goBack = useCallback(
    async (backupId: string) => {
      const result = await restore(backupId);
      if (result.ok) say({ title: t("restore.done"), text: t("restore.done.text") });
      else say({ title: t("restore.failed"), text: t(result.message as TranslationKey), bad: true });
    },
    [restore, say, t],
  );

  const onApplied = useCallback(
    (applied: SoundPack, backupId: string) =>
      say({
        title: t("apply.done", { name: applied.name }),
        text: t("apply.done.text"),
        action: { label: t("common.undo"), run: () => void goBack(backupId) },
      }),
    [say, t, goBack],
  );
  const onApplyCancelled = useCallback(() => say({ title: t("apply.cancelled") }), [say, t]);
  const onApplyEnd = useCallback(() => {
    refreshWindows();
    reloadBackups();
  }, [refreshWindows, reloadBackups]);
  const applyFlow = useApplyPack({
    // What it offers to undo is no longer the last thing that happened.
    onStart: closeToast,
    onSuccess: onApplied,
    onCancelled: onApplyCancelled,
    onEnd: onApplyEnd,
  });

  const appliedId = windows?.appliedId ?? null;
  const live = windows?.live ?? null;
  const applied = useMemo<SoundPack | null>(() => {
    const found = packs.find((p) => p.id === appliedId);
    if (!found) return null;
    const assignments =
      found.id === openId ? editor.assignments : applyOverrides(found.assignments, listOverrides(found.id));
    return { ...found, assignments };
  }, [packs, appliedId, openId, editor.assignments]);

  /** Whether Windows plays exactly this, square by square. */
  const isInWindows = (candidate: SoundPack) =>
    candidate.id === appliedId && (!live || isPlaying(candidate.id, candidate.assignments, live));

  useEffect(() => {
    reloadPacks();
    refreshWindows();
  }, [reloadPacks, refreshWindows]);

  // The sounds can also be changed in the Windows Sound panel. Coming back to
  // this window is the moment to notice.
  useEffect(() => {
    window.addEventListener("focus", refreshWindows);
    return () => window.removeEventListener("focus", refreshWindows);
  }, [refreshWindows]);

  const failedToLoad = packsState.status === "error";
  useEffect(() => {
    if (!failedToLoad) return;
    window.addEventListener("online", reloadPacks);
    return () => window.removeEventListener("online", reloadPacks);
  }, [failedToLoad, reloadPacks]);

  return {
    theme,
    setTheme,
    toast,
    say,
    closeToast,
    onboarding,
    dismissOnboarding,
    showTour,

    packsState,
    packs,
    reloadPacks,

    view,
    go,
    pack,
    openPack,
    editor,
    makerStart,
    openMaker,

    /** Null until Windows has answered for the first time. */
    windows,
    /** Something of ours is there, even when it isn't on the shelves any more. */
    appliedId,
    applied,
    changedSince: applied !== null && !isInWindows(applied),
    isInWindows,
    refreshWindows,
    ...applyFlow,

    backups,
    reloadBackups,
    ownBackup,
    goBack,
    restoringId,
  };
}

export type AppStateValue = ReturnType<typeof useAppValue>;

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  return <AppStateContext.Provider value={useAppValue()}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (!value) throw new Error("useAppState must be used within AppStateProvider");
  return value;
}
