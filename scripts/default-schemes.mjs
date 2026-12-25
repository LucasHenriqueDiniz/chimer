#!/usr/bin/env node
/**
 * What each Windows really played, event by event, and the tool that brings the
 * published catalog in line with it.
 *
 * build-catalog.mjs guesses the event from the file name, which can't tell a
 * scheme from a theme: in August the "Windows 98" pack was filled with the
 * desktop *theme* of that name, whose sounds were recorded in 1995 for Plus!,
 * and for four months "Windows 98" played thirteen sounds that Windows 98 never
 * played by itself. The tables below are read from Microsoft's own setup files:
 *
 *   Windows 95  WIN95/PRECOPY2.CAB → mmopt.inf, motown.inf, msmail.inf
 *   Windows 98  WIN98/PRECOPY2.CAB → mmopt.inf, motown.inf
 *   Windows XP  I386/HIVEDEF.INF
 *   Windows 10  HKCU\AppEvents on a clean Windows Server 2022 (same sounds)
 *
 * Vista and 7 keep their defaults inside the installed image; their table is the
 * documented one. None of them had toast notifications: those take the sound
 * that Windows used for new mail.
 *
 *   node scripts/default-schemes.mjs <folder with the new .wav files> <staging folder>
 *   node scripts/upload-catalog.mjs <staging folder>
 *
 * A published file is never replaced: the app keeps what it downloaded, so new
 * bytes under an old name would never reach anyone who has the pack.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://pub-a7bb18fa003c4b529e764f1c308a7146.r2.dev";
const EXPLORER = new Set(["EmptyRecycleBin", "Navigating", "BlockedPopup"]);

/** `only`: the pack is exactly this. Otherwise these events are set and the rest of the pack stays. */
export const DEFAULT_SCHEMES = {
  win95: {
    only: true,
    events: {
      WindowsLogon: "The Microsoft Sound.wav",
      WindowsLogoff: "Tada.wav",
      ".Default": "Ding.wav",
      SystemAsterisk: "Chord.wav",
      SystemExclamation: "Chord.wav",
      SystemHand: "Chord.wav",
      SystemQuestion: "Chord.wav",
      "Notification.Default": "Ding.wav",
      "Notification.Mail": "Ding.wav",
      EmptyRecycleBin: "Ding.wav",
    },
  },
  win98: {
    only: true,
    events: {
      WindowsLogon: "start.wav",
      WindowsLogoff: "Windows 98 Logoff.wav",
      ".Default": "Windows 98 Ding.wav",
      SystemAsterisk: "Windows 98 Chord.wav",
      SystemExclamation: "Windows 98 Chord.wav",
      SystemHand: "Windows 98 Chord.wav",
      SystemQuestion: "Windows 98 Chord.wav",
      "Notification.Default": "notify.wav",
      "Notification.Mail": "notify.wav",
      EmptyRecycleBin: "Windows 98 Recycle.wav",
      Navigating: "Windows 98 Navigation Start.wav",
    },
  },
  // The sounds the pack above had by mistake: the desktop theme that came with
  // Windows 98. People have been using them since August, so they keep a home.
  "win98-plus": {
    only: true,
    events: {
      WindowsLogon: "start.wav",
      WindowsLogoff: "exit.wav",
      ".Default": "ding.wav",
      SystemAsterisk: "chimes.wav",
      SystemExclamation: "exclamation.wav",
      SystemHand: "chord.wav",
      SystemQuestion: "question.wav",
      AppGPFault: "error.wav",
      MenuCommand: "menu.wav",
      MenuPopup: "popup.wav",
      Maximize: "maximize.wav",
      Minimize: "minimize.wav",
      RestoreDown: "restore-down.wav",
      RestoreUp: "restore-up.wav",
      EmptyRecycleBin: "recycle.wav",
      "Notification.Default": "notify.wav",
    },
  },
  "xp-real": {
    events: {
      ".Default": "Windows XP Ding.wav",
      SystemAsterisk: "Windows XP Error.wav",
      "Notification.Mail": "Windows XP Notify.wav",
      Navigating: "Windows XP Start.wav",
    },
  },
  vista: {
    events: {
      ".Default": "Windows Ding.wav",
      SystemAsterisk: "Windows Error.wav",
      "Notification.Mail": "Windows Notify.wav",
    },
  },
  win7: {
    events: {
      ".Default": "Windows Ding.wav",
      SystemAsterisk: "Windows Error.wav",
      "Notification.Mail": "Windows Notify.wav",
    },
  },
  win8: {
    only: true,
    events: {
      ".Default": "Windows Background.wav",
      SystemAsterisk: "Windows Background.wav",
      SystemExclamation: "Windows Background.wav",
      SystemHand: "Windows Foreground.wav",
      LowBatteryAlarm: "Windows Background.wav",
      CriticalBatteryAlarm: "Windows Foreground.wav",
      "Notification.Default": "Windows Notify System Generic.wav",
      "Notification.IM": "Windows Notify Messaging.wav",
      "Notification.SMS": "Windows Notify Messaging.wav",
      "Notification.Mail": "Windows Notify Email.wav",
      "Notification.Reminder": "Windows Notify Calendar.wav",
      WindowsUAC: "Windows User Account Control.wav",
    },
  },
  win10: {
    only: true,
    events: {
      ".Default": "Windows Background.wav",
      SystemAsterisk: "Windows Background.wav",
      SystemExclamation: "Windows Background.wav",
      SystemHand: "Windows Foreground.wav",
      LowBatteryAlarm: "Windows Background.wav",
      CriticalBatteryAlarm: "Windows Foreground.wav",
      DeviceConnect: "Windows Hardware Insert.wav",
      DeviceDisconnect: "Windows Hardware Remove.wav",
      DeviceFail: "Windows Hardware Fail.wav",
      "Notification.Default": "Windows Notify System Generic.wav",
      "Notification.IM": "Windows Notify Messaging.wav",
      "Notification.SMS": "Windows Notify Messaging.wav",
      "Notification.Mail": "Windows Notify Email.wav",
      "Notification.Reminder": "Windows Notify Calendar.wav",
      WindowsLogon: "Windows Logon.wav",
      WindowsUAC: "Windows User Account Control.wav",
    },
  },
};

/**
 * Moments these two went through in silence, so that the app can say it instead
 * of looking like a pack with holes. Applying leaves them as Windows has them.
 */
const SILENT_THEN = [
  "Minimize", "Maximize", "RestoreUp", "RestoreDown", "Open", "Close", "MenuPopup", "MenuCommand", "AppGPFault",
];
const SILENT = { win95: SILENT_THEN, win98: SILENT_THEN };

/** Files that came from the original CD, with where, so the credit says so. */
const FROM_THE_CD = {
  win95: "win-95-osr-2",
  win98: "microsoft-windows-98-second-edition-oem-x05-29232",
  "win98-plus": "Microsoft_Windows-98-System-Sounds",
};

const NEW_PACKS = {
  "win98-plus": {
    after: "win98",
    pack: {
      id: "win98-plus",
      name: "Windows 98 Plus!",
      author: "Microsoft",
      origin: "microsoft",
      releaseYear: 1998,
      description: 'Esquema oficial "Windows 98", um dos temas de som incluídos no Windows 98.',
      descriptionKey: "packDesc.bundledTheme",
      descriptionVars: { theme: "Windows 98", system: "Windows 98" },
      cover: { gradientFrom: "#6a2f86", gradientTo: "#3a1f63", glyph: "9+", imageUrl: "cover.jpg" },
      files: [],
    },
  },
  win95: {
    after: "win98-plus",
    pack: {
      id: "win95",
      name: "Windows 95",
      author: "Microsoft",
      origin: "microsoft",
      releaseYear: 1995,
      description: "Esquema de sons original do Windows 95.",
      descriptionKey: "packDesc.systemDefault",
      descriptionVars: { system: "Windows 95" },
      cover: { gradientFrom: "#2f8f8a", gradientTo: "#12403e", glyph: "W9", imageUrl: "cover.jpg" },
      files: [],
    },
  },
};

export function applyScheme(pack, scheme) {
  const wanted = new Map(Object.entries(scheme.events));
  const kept = pack.files
    .filter((file) => !scheme.only || wanted.has(file.eventId.event))
    .map((file) => {
      const fileName = wanted.get(file.eventId.event) ?? file.fileName;
      wanted.delete(file.eventId.event);
      // The length was measured from the old file.
      return fileName === file.fileName ? file : { eventId: file.eventId, fileName };
    });
  for (const [event, fileName] of wanted) {
    kept.push({ eventId: { app: EXPLORER.has(event) ? "Explorer" : ".Default", event }, fileName });
  }
  return { ...pack, files: kept };
}

async function published(packId, fileName) {
  const url = `${BASE}/packs/${packId}/${encodeURIComponent(fileName)}`;
  return (await fetch(url, { method: "HEAD", cache: "no-store" })).ok;
}

async function main() {
  const [sources, staging] = process.argv.slice(2);
  if (!sources || !staging) throw new Error("usage: default-schemes.mjs <new files> <staging>");
  const response = await fetch(`${BASE}/catalog.json`, { cache: "no-store" });
  const catalog = await response.json();

  for (const { after, pack } of Object.values(NEW_PACKS)) {
    if (catalog.packs.some((p) => p.id === pack.id)) continue;
    catalog.packs.splice(catalog.packs.findIndex((p) => p.id === after) + 1, 0, pack);
  }

  for (const [id, scheme] of Object.entries(DEFAULT_SCHEMES)) {
    const at = catalog.packs.findIndex((p) => p.id === id);
    const pack = applyScheme(catalog.packs[at], scheme);
    if (FROM_THE_CD[id]) {
      pack.audioCreditKey = "credit.audio.realInstall";
      const system = pack.descriptionVars.system;
      pack.audioCreditVars = { system, item: FROM_THE_CD[id] };
      const image = pack.sourceCredit?.split(" · ")[1];
      pack.sourceCredit = [
        `Arquivos de som reais extraídos de uma instalação do ${system}, via archive.org (item "${FROM_THE_CD[id]}")`,
        image,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    if (SILENT[id]) pack.silent = SILENT[id];
    catalog.packs[at] = pack;

    const names = new Set(pack.files.map((file) => file.fileName));
    if (id in NEW_PACKS) names.add("cover.jpg");
    for (const name of names) {
      const source = join(sources, id, name);
      const isPublished = await published(id, name);
      if (isPublished) continue;
      if (!existsSync(source)) throw new Error(`${id}/${name} is neither published nor in ${sources}`);
      const out = join(staging, "packs", id, name);
      mkdirSync(dirname(out), { recursive: true });
      // No browser decodes ADPCM, so the preview of such a file would be silent.
      const isAdpcm = name.endsWith(".wav") && readFileSync(source).readUInt16LE(20) === 2;
      if (isAdpcm) execFileSync("ffmpeg", ["-v", "error", "-y", "-i", source, "-c:a", "pcm_s16le", out]);
      else writeFileSync(out, readFileSync(source));
      console.log(`new  ${id}/${name}${isAdpcm ? " (now PCM)" : ""}`);
    }
    console.log(`${id}: ${pack.files.length} sounds`);
  }

  catalog.generatedAt = new Date().toISOString();
  mkdirSync(staging, { recursive: true });
  writeFileSync(join(staging, "catalog.json"), JSON.stringify(catalog, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
