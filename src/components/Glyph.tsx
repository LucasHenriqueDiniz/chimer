import type { ReactNode } from "react";

/** One picture per Windows event, on 32 × 32: the colour of the text, cut through with the colour behind it (`--hole`). */
const HOLE = "var(--hole, #221436)";
const cut = { stroke: HOLE, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const line = { stroke: "currentColor", strokeWidth: 3.5, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const pane = <path d="M4 5h24a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="currentColor" />;
const chat = <path d="M5 4h22a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H15l-7 6v-6H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" fill="currentColor" />;
const plug = <path d="M9 13h14v12a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4zM11 5h10v8H11z" fill="currentColor" />;
const cell = <path d="M4 9h21a2 2 0 0 1 2 2v2h3v6h-3v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z" fill="currentColor" />;

const ART: Record<string, ReactNode> = {
  SystemAsterisk: <><circle cx="16" cy="16" r="14" fill="currentColor" /><path d="M16 15v8M16 9.500v.1" {...cut} strokeWidth={4} /></>,
  SystemExclamation: <><path d="M16 3.500L30 28H2z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><path d="M16 12v7M16 24v.1" {...cut} strokeWidth={4} /></>,
  SystemHand: <><path d="M10 2h12l8 8v12l-8 8H10l-8-8V10z" fill="currentColor" /><path d="M11 11l10 10M21 11L11 21" {...cut} strokeWidth={4} /></>,
  SystemQuestion: <><circle cx="16" cy="16" r="14" fill="currentColor" /><path d="M11.500 12.500a4.500 4.500 0 1 1 6 4.200c-1 .5-1.500 1.200-1.500 2.300M16 23.500v.1" {...cut} strokeWidth={3.5} /></>,
  ".Default": <><path d="M4 11h6l8-7v24l-8-7H4z" fill="currentColor" /><path d="M23 11a7 7 0 0 1 0 10" {...line} /></>,
  MenuCommand: <><path d="M5 3h22v26H5z" fill="currentColor" /><path d="M10 10h12M10 16h8M10 22h10" {...cut} /></>,
  "Notification.Default": <><path d="M16 2a10 10 0 0 1 10 10c0 7 2 9 4 12H2c2-3 4-5 4-12A10 10 0 0 1 16 2z" fill="currentColor" /><path d="M12 28h8" {...line} /></>,
  "Notification.IM": <>{chat}<path d="M10 13.500v.1M16 13.500v.1M22 13.500v.1" {...cut} strokeWidth={4} /></>,
  "Notification.Mail": <><path d="M4 6h24a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="currentColor" /><path d="M4 9l12 9 12-9" {...cut} /></>,
  "Notification.Reminder": <><circle cx="16" cy="17" r="13" fill="currentColor" /><path d="M16 10v7l5 4" {...cut} /><path d="M4 6l4-3M28 6l-4-3" {...line} /></>,
  "Notification.SMS": <>{chat}<path d="M9 11h14M9 16h9" {...cut} /></>,
  DeviceConnect: <>{plug}<path d="M16 17v7M12.500 20.500h7" {...cut} /></>,
  DeviceDisconnect: <>{plug}<path d="M12.500 20.500h7" {...cut} /></>,
  DeviceFail: <>{plug}<path d="M13 18l6 6M19 18l-6 6" {...cut} /></>,
  LowBatteryAlarm: <>{cell}<path d="M7 14v4M12 14v4" {...cut} strokeWidth={3.5} /></>,
  CriticalBatteryAlarm: <>{cell}<path d="M14 11.500v5M14 20.300v.1" {...cut} strokeWidth={3.5} /></>,
  Navigating: <><path d="M4 6h8l3 4h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="currentColor" /><path d="M10 18.500h11M17 14l5 4.500-5 4.500" {...cut} /></>,
  EmptyRecycleBin: <><path d="M5 9h22l-3 20H8z" fill="currentColor" /><path d="M3 7h26M13 3h6" {...line} /><path d="M12.500 14l1 10M19.500 14l-1 10" {...cut} /></>,
  BlockedPopup: <>{pane}<path d="M9 21L23 11" {...cut} strokeWidth={4} /></>,
  Open: <>{pane}<path d="M16 22v-9M11 16l5-5 5 5" {...cut} /></>,
  Close: <>{pane}<path d="M11.500 11.500l9 9M20.500 11.500l-9 9" {...cut} /></>,
  Minimize: <>{pane}<path d="M10 21.500h12" {...cut} strokeWidth={4} /></>,
  Maximize: <>{pane}<path d="M9.500 11.500h13v9h-13z" {...cut} /></>,
  RestoreUp: <>{pane}<path d="M16 19v-9M11 14.500l5-5 5 5M9 23.500h14" {...cut} /></>,
  RestoreDown: <>{pane}<path d="M8.500 15h9v7h-9zM13 11h10v8" {...cut} strokeWidth={2.6} /></>,
  WindowsLogon: <><path d="M12 3h15a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H12z" fill="currentColor" /><path d="M2 16h16M13 10.500l6 5.500-6 5.500" {...line} stroke={HOLE} strokeWidth={7} /><path d="M2 16h16M13 10.500l6 5.500-6 5.500" {...line} /></>,
  WindowsLogoff: <><path d="M20 3H5a2 2 0 0 0-2 2v22a2 2 0 0 0 2 2h15z" fill="currentColor" /><path d="M14 16h15M24 10.500l6 5.500-6 5.500" {...line} stroke={HOLE} strokeWidth={7} /><path d="M14 16h15M24 10.500l6 5.500-6 5.500" {...line} /></>,
  WindowsUAC: <><path d="M16 2c4 3 8 4 12 4 0 12-3 19-12 24C7 25 4 18 4 6c4 0 8-1 12-4z" fill="currentColor" /><path d="M10.500 15.500l4 4 7.500-8" {...cut} strokeWidth={3.5} /></>,
};

export function Glyph({ event, size }: { event: string; size?: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">{ART[event] ?? ART[".Default"]}</svg>;
}
