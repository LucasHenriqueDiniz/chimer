import type { ReactNode } from 'react';

/*
 * The big drawings of the page, made of the same things as the program: its
 * cartridges, the machine they go in, the yellow button. No words in them, so
 * one drawing serves every language.
 */
const INK = '#221436';
const CREAM = '#fff3dc';
const SUN = '#ffc94d';
const RED = '#c9301c';
const VIOLET = '#6a35e0';

/** A cartridge of the program, 180 × 160, with a drawing of 148 × 92 on its label. */
function Cartridge({ color, paper = CREAM, children }: { color: string; paper?: string; children: ReactNode }) {
  return (
    <g>
      <path d="M34 154h112" stroke="#9a6a10" strokeWidth="12" /><path d="M34 154h112" stroke={SUN} strokeWidth="12" strokeDasharray="9 4" />
      <rect width="180" height="150" rx="22" fill={color} />
      <path d="M0 120h180v8a22 22 0 0 1-22 22H22a22 22 0 0 1-22-22z" opacity=".28" />
      <path d="M4 22A20 20 0 0 1 24 4h132a20 20 0 0 1 20 18" fill="none" stroke="#fff" strokeWidth="6" opacity=".4" />
      <path d="M44 20h92" stroke="#000" strokeWidth="9" strokeDasharray="9 9" opacity=".34" />
      <rect x="11" y="33" width="158" height="96" rx="14" opacity=".3" />
      <svg x="16" y="38" width="148" height="86" viewBox="0 0 148 86"><rect width="148" height="86" rx="9" fill={paper} />{children}</svg>
    </g>
  );
}

const Hill = () => (
  <><rect width="148" height="86" rx="9" fill="#5fb4ff" /><path d="M0 60q46-34 90-10t58 2v25a9 9 0 0 1-9 9H9a9 9 0 0 1-9-9z" fill="#5cb83a" /><path d="M70 60q40-26 78-12v29a9 9 0 0 1-9 9H60z" fill="#3f9328" /><path d="M22 28a9 9 0 0 1 9-9 13 13 0 0 1 24-2 10 10 0 0 1 9 11z" fill="#fff" /></>
);
const Floppy = () => (
  <g transform="translate(43 12)"><path d="M0 6a6 6 0 0 1 6-6h42l14 14v42a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" fill="#1f63cf" /><rect x="14" width="30" height="20" rx="2" fill="#cfd6dc" /><rect x="33" y="4" width="7" height="12" fill="#1f63cf" /><rect x="10" y="30" width="42" height="32" rx="3" fill="#fff" /><path d="M17 41h28M17 50h18" stroke="#b9b3c6" strokeWidth="4" /></g>
);
const Note = ({ color = INK }: { color?: string }) => (
  <path d="M0 40a11 9 0 1 0 14 8V16l26-7v24a11 9 0 1 0 8 8V-6L6 5v34z" fill={color} />
);

/** Three somebody made: a colour and a sticker each. The stickers are the program's own. */
export function CartridgePile() {
  return (
    <svg viewBox="0 0 520 300" className="drawing" aria-hidden="true">
      <g transform="translate(26 118) rotate(-12)"><Cartridge color="#c2570c" paper={SUN}><g transform="translate(43 12) scale(1.95)"><path d="M4 30V14a12 12 0 0 1 24 0v16l-4-3.5-4 3.5-4-3.5L12 30l-4-3.5z" fill="#4a3b66" /><path d="M12 13v2M20 13v2" stroke={CREAM} strokeWidth="4" strokeLinecap="round" /></g></Cartridge></g>
      <g transform="translate(328 82) rotate(11)"><Cartridge color="#1f6fe0" paper={SUN}><g transform="translate(43 12) scale(1.95)"><path d="M16 29C6 21 2 16 2 10.5 2 6 5.5 3 9.2 3 12 3 14.5 4.5 16 7c1.5-2.5 4-4 6.8-4C26.5 3 30 6 30 10.5 30 16 26 21 16 29z" fill="#d6331f" /></g></Cartridge></g>
      <g className="is-lifted"><g transform="translate(152 34) scale(1.2)"><Cartridge color="#cb3676" paper={SUN}><g transform="translate(41 10) scale(2.05)"><path d="M4 3l7 5h10l7-5v16a12 11 0 0 1-24 0z" fill={INK} /><path d="M11 15v2M21 15v2" stroke={SUN} strokeWidth="4" strokeLinecap="round" /><path d="M14 22l2 1.5 2-1.5" fill="none" stroke={CREAM} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></g></Cartridge></g></g>
    </svg>
  );
}

/** One: a pack comes off the shelf and plays. */
export function PickDrawing() {
  return (
    <svg viewBox="0 0 600 420" className="drawing" aria-hidden="true">
      <circle cx="300" cy="200" r="196" fill="#ffd97f" />
      <g transform="translate(24 190)"><Cartridge color="#2f8f8a"><Floppy /></Cartridge></g>
      <g transform="translate(396 190)"><Cartridge color="#3f7fd0"><Hill /></Cartridge></g>
      <rect x="8" y="350" width="584" height="26" rx="8" fill="#d9941a" /><rect x="8" y="350" width="584" height="8" rx="4" fill="#f2b440" />
      <path d="M210 352h180" stroke="#a8720c" strokeWidth="10" strokeLinecap="round" opacity=".6" />
      <g className="is-lifted">
        <g transform="translate(180 78) rotate(-6) scale(1.35)"><Cartridge color={VIOLET} paper={SUN}><g transform="translate(52 24)"><Note /></g></Cartridge></g>
        <circle cx="426" cy="92" r="42" fill={CREAM} /><path d="M413 70l34 22-34 22z" fill={INK} />
      </g>
      <g className="drawing-notes">
        <g transform="translate(92 92) rotate(-14) scale(1.1)"><Note color={RED} /></g><g transform="translate(496 60) rotate(12)"><Note color={VIOLET} /></g><g transform="translate(150 20) scale(.7)"><Note color="#0b7a70" /></g>
      </g>
    </svg>
  );
}

/** Two: it goes into the machine, whole. */
export function PutDrawing() {
  const pads = ['#d6331f', '#cb3676', '#1f6fe0', '#1b8039', '#0b7a70', VIOLET];
  return (
    <svg viewBox="0 0 600 420" className="drawing" aria-hidden="true">
      <circle cx="300" cy="200" r="196" fill="#c9b5ff" />
      <path d="M96 60v70m-26-26l26 28 26-28M504 60v70m-26-26l26 28 26-28" fill="none" stroke={VIOLET} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" className="drawing-down" />
      <g className="is-going-in"><g transform="translate(192 10) scale(1.2)"><Cartridge color="#3f7fd0"><Hill /></Cartridge></g></g>
      <path d="M44 236a34 34 0 0 1 34-34h444a34 34 0 0 1 34 34v136a34 34 0 0 1-34 34H78a34 34 0 0 1-34-34z" fill={INK} /><path d="M44 366v6a34 34 0 0 0 34 34h444a34 34 0 0 0 34-34v-6a34 34 0 0 1-34 26H78a34 34 0 0 1-34-26z" fill="#0f0820" />
      <rect x="164" y="194" width="272" height="34" rx="12" fill="#0f0820" /><rect x="176" y="216" width="248" height="9" rx="4" fill="#7dff8f" className="drawing-light" />
      {pads.map((color, i) => <g key={color} transform={`translate(${84 + i * 73} 268)`}><rect width="62" height="68" rx="15" fill="#000" opacity=".5" /><rect width="62" height="60" rx="15" fill={color} className="drawing-pad" style={{ animationDelay: `${i * 0.12}s` }} /></g>)}
    </svg>
  );
}

/** Three: the yellow button gives the old sounds back. */
export function BackDrawing() {
  return (
    <svg viewBox="0 0 600 420" className="drawing" aria-hidden="true">
      <circle cx="300" cy="200" r="196" fill="#f7a99a" />
      <g transform="translate(176 14)" className="is-back">
        <rect width="248" height="156" rx="22" fill={INK} /><path d="M0 130h248v4a22 22 0 0 1-22 22H22a22 22 0 0 1-22-22z" fill="#0f0820" /><rect x="20" y="18" width="208" height="96" rx="13" fill={RED} /><path d="M20 31a13 13 0 0 1 13-13h182a13 13 0 0 1 13 13v13H20z" fill={CREAM} />
        <rect x="50" y="54" width="148" height="48" rx="24" fill={INK} />
        {[78, 170].map((x) => <g key={x} className="reel"><circle cx={x} cy="78" r="18" fill={VIOLET} /><circle cx={x} cy="78" r="13" fill="none" stroke={CREAM} strokeWidth="7" strokeDasharray="6.807 6.807" /></g>)}
      </g>
      <path d="M118 210C40 160 50 70 132 62m-24-26l28 25-26 28" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="84" y="236" width="432" height="156" rx="46" fill="#a8720c" />
      <g className="is-pressed"><rect x="84" y="214" width="432" height="150" rx="46" fill={SUN} /><path d="M118 238q14-12 36-12h292q22 0 36 12" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".6" /><path d="M300 238l58 58H242z" fill={INK} stroke={INK} strokeWidth="10" strokeLinejoin="round" /><rect x="238" y="312" width="124" height="20" rx="8" fill={INK} /></g>
      <path d="M432 268l8 116 28-26 20 42 28-13-20-42 38-4z" fill="#fff" stroke={INK} strokeWidth="10" strokeLinejoin="round" className="drawing-pointer" />
    </svg>
  );
}

/** The window Windows has for this: a long list, one sound at a time. */
export function ManualDrawing() {
  return (
    <svg viewBox="0 0 460 440" className="drawing" aria-hidden="true">
      <rect x="14" y="18" width="440" height="420" rx="18" fill="#170c2b" opacity=".45" />
      <rect width="440" height="420" rx="18" fill="#f4f1fa" /><path d="M0 18A18 18 0 0 1 18 0h404a18 18 0 0 1 18 18v36H0z" fill="#fff" />
      <path d="M22 22h10l12-10v32L32 34H22z" fill={INK} /><path d="M52 20q8 8 0 16" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M402 18l18 18m0-18l-18 18" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M22 96V76a6 6 0 0 1 6-6h78a6 6 0 0 1 6 6v20" fill="#e2dcf0" /><path d="M112 96V76a6 6 0 0 1 6-6h78a6 6 0 0 1 6 6v20" fill="#e2dcf0" /><path d="M202 96V70a6 6 0 0 1 6-6h90a6 6 0 0 1 6 6v26" fill="#fff" />
      <rect x="22" y="96" width="396" height="302" fill="#fff" /><rect x="42" y="118" width="356" height="196" rx="4" fill="#fff" stroke="#b9b3c6" strokeWidth="3" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`translate(44 ${122 + i * 32})`}>
          {i === 2 && <rect width="340" height="30" fill="#1f6fe0" />}
          <path d="M12 11h6l8-7v22l-8-7h-6z" fill={i === 2 ? '#fff' : SUN} stroke={i === 2 ? '#fff' : '#a8720c'} strokeWidth="2" />
          <rect x="40" y="10" width={[150, 200, 120, 176, 224, 140][i]} height="10" rx="5" fill={i === 2 ? '#fff' : '#8a8398'} />
        </g>
      ))}
      <rect x="382" y="121" width="14" height="190" fill="#e2dcf0" /><rect x="382" y="121" width="14" height="34" rx="5" fill="#8a8398" />
      <rect x="42" y="334" width="212" height="36" rx="5" fill="#fff" stroke="#b9b3c6" strokeWidth="3" /><rect x="56" y="347" width="120" height="10" rx="5" fill="#8a8398" /><rect x="268" y="334" width="130" height="36" rx="5" fill="#e2dcf0" stroke="#b9b3c6" strokeWidth="3" /><rect x="298" y="347" width="70" height="10" rx="5" fill={INK} />
    </svg>
  );
}
