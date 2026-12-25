import type { ReactNode } from "react";

const INK = "#221436";
const mark = { stroke: INK, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

/** What can go on the label of a cartridge somebody made. Drawn on 32 × 32. */
const DRAWINGS = {
  note: <><path d="M12 24V7l15-3v16" fill="none" stroke="#6a35e0" strokeWidth="4" strokeLinejoin="round" /><circle cx="8.500" cy="24" r="4.500" fill="#6a35e0" /><circle cx="23.500" cy="20.500" r="4.500" fill="#6a35e0" /></>,
  bolt: <path d="M19 2L5 18h9l-3 12 16-18h-9z" fill="#c2570c" />,
  heart: <path d="M16 29C6 21 2 16 2 10.500 2 6 5.500 3 9.200 3 12 3 14.500 4.500 16 7c1.500-2.500 4-4 6.800-4C26.500 3 30 6 30 10.500 30 16 26 21 16 29z" fill="#d6331f" />,
  star: <path d="M16 1.500l4.400 9.200 10.100 1.300-7.400 7 1.900 10L16 24.100 7 29l1.900-10-7.400-7 10.100-1.300z" fill="#1f6fe0" />,
  smile: <><circle cx="16" cy="16" r="14" fill="#1b8039" /><path d="M10.500 12v1M21.500 12v1M9 19c3 5 11 5 14 0" {...mark} stroke="#fff3dc" /></>,
  ghost: <><path d="M4 30V14a12 12 0 0 1 24 0v16l-4-3.500-4 3.500-4-3.500L12 30l-4-3.500z" fill="#4a3b66" /><path d="M12 13v2M20 13v2" {...mark} stroke="#fff3dc" strokeWidth={4} /></>,
  cat: <><path d="M4 3l7 5h10l7-5v16a12 11 0 0 1-24 0z" fill={INK} /><path d="M11 15v2M21 15v2" {...mark} stroke="#ffc94d" strokeWidth={4} /><path d="M14 22l2 1.500 2-1.500" {...mark} stroke="#fff3dc" strokeWidth={2.4} /></>,
  moon: <path d="M21 2.500A14 14 0 1 0 29.500 21 11.500 11.500 0 0 1 21 2.500z" fill="#0b7a70" stroke="#0b7a70" strokeWidth="2" strokeLinejoin="round" />,
} satisfies Record<string, ReactNode>;

export type StickerId = keyof typeof DRAWINGS;
export const STICKERS = Object.keys(DRAWINGS) as StickerId[];

export function isSticker(name: string | undefined): name is StickerId {
  return name !== undefined && name in DRAWINGS;
}

export function Sticker({ id, size }: { id: StickerId; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      {DRAWINGS[id]}
    </svg>
  );
}
