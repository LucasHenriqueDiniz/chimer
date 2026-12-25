import type { ReactNode } from 'react';
import type { EraId, SoundId } from '../sounds.generated.ts';

/*
 * The players. Each one is drawn on a 200 × 240 sheet with its feet at 232.
 * Nothing here knows about sound: whoever is playing gets --loud (0 to 1) and
 * --shake (-1 to 1) from the stage on every frame, and orchestra.css turns the
 * two into lids that jump and cymbals that meet.
 */
export type PlayerId = Exclude<SoundId, 'battery' | 'start'>;

const INK = '#221436';
const CREAM = '#fff3dc';
const GOLD = '#ffb81c';
const GOLD_DARK = '#db8500';

function Eyes({ x = 100, y, gap = 40, r = 13 }: { x?: number; y: number; gap?: number; r?: number }) {
  return (
    <g className="eyes">
      <g className="eyes-open">
        {[-1, 1].map((side) => (
          <g key={side}>
            <circle cx={x + (side * gap) / 2} cy={y} r={r} fill="#fff" />
            <circle className="pupil" cx={x + (side * gap) / 2} cy={y} r={r * 0.52} fill={INK} />
          </g>
        ))}
      </g>
      <g className="eyes-shut" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
        {[-1, 1].map((side) => {
          const cx = x + (side * gap) / 2;
          return <path key={side} d={`M${cx - r} ${y} q${r} ${r * 0.9} ${r * 2} 0`} />;
        })}
      </g>
    </g>
  );
}

function Legs({ x1 = 80, x2 = 120, top = 200, color = INK }: { x1?: number; x2?: number; top?: number; color?: string }) {
  return (
    <g>
      <path d={`M${x1} ${top}V226M${x2} ${top}V226`} stroke={color} strokeWidth="10" strokeLinecap="round" />
      <g className="foot"><path d={`M${x1 + 6} 233h-22a9 9 0 0 1 9-11h8a6 6 0 0 1 5 6z`} fill={INK} /></g>
      <path d={`M${x2 - 6} 233h22a9 9 0 0 0-9-11h-8a6 6 0 0 0-5 6z`} fill={INK} />
    </g>
  );
}

const Hand = ({ x, y, r = 10 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill={CREAM} />;

/** What everybody wears that year, sitting on 0,0. */
export function Hat({ era }: { era: EraId }) {
  switch (era) {
    case '95':
      return (
        <g>
          <path d="M-26-46h52l-4 44h-44z" fill={INK} /><path d="M-23-16h46l-1.400 14h-43z" fill="#f0452f" /><rect x="-42" y="-6" width="84" height="9" rx="4.500" fill={INK} /><path d="M-18-42h8l2 24h-8z" fill="#5a4580" />
        </g>
      );
    case '98':
      return (
        <g>
          <path d="M-36 2a36 32 0 0 1 72 0z" fill="#f0452f" /><path d="M-12 2a12 32 0 0 1 12-32a12 32 0 0 1 12 32z" fill={GOLD} /><path d="M12 2a12 32 0 0 0-12-32a36 32 0 0 1 36 32z" fill="#1d8bff" />
          <path d="M0-30v-10" stroke={INK} strokeWidth="4" /><g className="propeller"><path d="M0-40c-8-9-26-9-30-2c5 6 22 6 30 2c8 9 26 9 30 2c-5-6-22-6-30-2z" fill={INK} /></g><rect x="-40" y="-2" width="80" height="8" rx="4" fill={INK} />
        </g>
      );
    case 'xp':
      return (
        <g>
          <path d="M-44 26v-14a44 42 0 0 1 88 0v14" fill="none" stroke={INK} strokeWidth="9" /><rect x="-56" y="12" width="20" height="34" rx="9" fill="#58c322" /><rect x="36" y="12" width="20" height="34" rx="9" fill="#58c322" /><rect x="-52" y="16" width="5" height="14" rx="2.500" fill="#c9f59b" /><rect x="40" y="16" width="5" height="14" rx="2.500" fill="#c9f59b" />
        </g>
      );
    case 'vista':
      return (
        <g>
          <path d="M-32 0c0-30 14-52 32-52s32 22 32 52z" fill="#0d3b45" /><path d="M-32 0c0-30 14-52 32-52c-10 8-16 28-16 52z" fill="#35c9a5" /><path d="M-30-12h60" stroke="#a7ffd8" strokeWidth="5" /><circle cx="0" cy="-54" r="9" fill="#a7ffd8" /><rect x="-38" y="-5" width="76" height="11" rx="5.500" fill="#e9fff6" />
        </g>
      );
    case '7':
      return (
        <g>
          <path d="M-26-2c0-26 8-34 26-34s26 8 26 34z" fill="#f6cf6a" /><path d="M-26-10h52v10h-52z" fill="#1d8bff" /><ellipse cx="0" cy="1" rx="50" ry="8" fill="#ffe08a" /><g transform="translate(20 -12)"><circle cx="0" cy="-7" r="6" fill="#fff" /><circle cx="7" cy="-2" r="6" fill="#fff" /><circle cx="4" cy="6" r="6" fill="#fff" /><circle cx="-4" cy="6" r="6" fill="#fff" /><circle cx="-7" cy="-2" r="6" fill="#fff" /><circle r="4.500" fill="#f0452f" /></g>
        </g>
      );
    default:
      return (
        <g>
          <path d="M-40 2c-4-22 18-30 40-30s46 6 38 24c-3 7-14 6-24 6z" fill={INK} /><path d="M4-27l4-9" stroke={INK} strokeWidth="5" strokeLinecap="round" /><rect x="-32" y="-3" width="62" height="8" rx="4" fill="#23d5ff" />
        </g>
      );
  }
}

const At = ({ x, y, s = 1, r = 0, children }: { x: number; y: number; s?: number; r?: number; children: ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>{children}</g>
);

function Bin({ era }: { era: EraId }) {
  return (
    <>
      <Legs x1={82} x2={118} top={206} />
      {[[78, '#fff'], [102, '#ffe08a'], [124, '#fff']].map(([x, c], i) => (
        <path key={i} className={`paper paper-${i}`} d={`M${x} 78l12-7 13 5 3 13-9 10-15-1-7-9z`} fill={c as string} />
      ))}
      <path d="M46 92h108l-13 110a10 10 0 0 1-10 9H69a10 10 0 0 1-10-9z" fill="#13a89a" />
      <path d="M128 92h26l-13 110a10 10 0 0 1-10 9h-16z" fill="#0b7f78" />
      <path d="M66 172l3 30M89 176v28M112 176v28M134 172l-3 30" stroke="#0b7f78" strokeWidth="6" strokeLinecap="round" />
      <rect x="40" y="84" width="120" height="17" rx="8.500" fill="#5fdccb" />
      <Eyes y={128} gap={44} r={14} />
      <path className="mouth" d="M84 151q16 15 32 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <g className="bin-lid">
        <path d="M36 82c4-24 30-32 64-32s60 8 64 32z" fill="#5fdccb" /><path d="M120 51c25 4 41 12 44 31h-34c0-14-3-24-10-31z" fill="#13a89a" /><rect x="86" y="38" width="28" height="15" rx="7" fill="#0b7f78" />
        <At x={100} y={42} s={0.92}><Hat era={era} /></At>
      </g>
      <g className="bin-left"><path d="M50 128C24 124 16 104 18 84" fill="none" stroke="#0b7f78" strokeWidth="11" strokeLinecap="round" /><path d="M12 88L52 58" stroke="#f6cf6a" strokeWidth="7" strokeLinecap="round" /><Hand x={18} y={82} /></g>
      <g className="bin-right"><path d="M150 128c26-4 34-24 32-44" fill="none" stroke="#0b7f78" strokeWidth="11" strokeLinecap="round" /><path d="M188 88L148 58" stroke="#f6cf6a" strokeWidth="7" strokeLinecap="round" /><Hand x={182} y={82} /></g>
    </>
  );
}

function Fault({ era }: { era: EraId }) {
  const cymbal = (
    <g><ellipse rx="13" ry="42" fill={GOLD_DARK} /><ellipse cx="-3" rx="11" ry="42" fill={GOLD} /><ellipse cx="-4" rx="4" ry="13" fill="#ffe08a" /></g>
  );
  return (
    <>
      <Legs x1={80} x2={120} top={186} />
      <path d="M72 62h56l40 40v56l-40 40H72l-40-40v-56z" fill="#f0452f" stroke="#f0452f" strokeWidth="14" strokeLinejoin="round" />
      <path d="M128 62l40 40v56l-40 40h-24c36-28 44-90 24-136z" fill="#c22b1e" stroke="#c22b1e" strokeWidth="14" strokeLinejoin="round" />
      <g className="calm"><Eyes y={116} gap={50} r={16} /><path d="M58 92l28 10M142 92l-28 10" stroke={INK} strokeWidth="8" strokeLinecap="round" /></g>
      <path className="crossed" d="M62 102l26 26m0-26l-26 26M112 102l26 26m0-26l-26 26" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
      <path className="mouth" d="M80 160q20-16 40 0" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <At x={100} y={56}><Hat era={era} /></At>
      <g className="cymbal-left"><path d="M38 148C10 150 4 132 14 118" fill="none" stroke="#c22b1e" strokeWidth="12" strokeLinecap="round" /><At x={24} y={112} r={14}>{cymbal}</At><Hand x={14} y={114} r={11} /></g>
      <g className="cymbal-right"><path d="M162 148c28 2 34-16 24-30" fill="none" stroke="#c22b1e" strokeWidth="12" strokeLinecap="round" /><At x={176} y={112} r={-14}><g transform="scale(-1 1)">{cymbal}</g></At><Hand x={186} y={114} r={11} /></g>
    </>
  );
}

function Warning({ era }: { era: EraId }) {
  return (
    <>
      <Legs x1={76} x2={118} top={200} />
      <path d="M96 62l62 128H34z" fill={GOLD} stroke={GOLD} strokeWidth="28" strokeLinejoin="round" />
      <path d="M96 62l62 128h-44c14-44 6-92-18-128z" fill={GOLD_DARK} stroke={GOLD_DARK} strokeWidth="28" strokeLinejoin="round" />
      <path d="M96 62l62 128H34z" fill="none" />
      <path d="M96 112v34" stroke={INK} strokeWidth="15" strokeLinecap="round" /><ellipse className="mouth-round" cx="96" cy="172" rx="10" ry="9" fill={INK} />
      <Eyes x={96} y={130} gap={58} r={14} />
      <At x={96} y={56} s={0.86}><Hat era={era} /></At>
      <path d="M40 166C18 166 10 150 14 134" fill="none" stroke={GOLD_DARK} strokeWidth="11" strokeLinecap="round" />
      <g className="beater"><path d="M12 136l38-34" stroke="#cfd6e6" strokeWidth="6" strokeLinecap="round" /><Hand x={14} y={134} /></g>
      <path d="M152 160c22-4 26-24 22-44" fill="none" stroke={GOLD_DARK} strokeWidth="11" strokeLinecap="round" />
      <g className="tri"><path d="M172 112v12" stroke={INK} strokeWidth="3" /><path d="M150 168l22-42 22 42z" fill="none" stroke="#e8edf8" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" /></g><Hand x={172} y={112} />
    </>
  );
}

function Bell({ era, count }: { era: EraId; count: number }) {
  return (
    <>
      <Legs x1={82} x2={118} top={198} />
      <g className="bell-body">
        <circle className="clapper" cx="100" cy="200" r="15" fill={INK} />
        <path d="M100 48c36 0 52 26 54 62c2 34 8 48 22 62c8 8 3 20-8 20H32c-11 0-16-12-8-20c14-14 20-28 22-62c2-36 18-62 54-62z" fill="#ff7bac" />
        <path d="M122 52c22 9 31 31 32 58c2 34 8 48 22 62c8 8 3 20-8 20h-38c16-40 16-100-8-140z" fill="#dd4a86" />
        <rect x="26" y="172" width="148" height="12" rx="6" fill="#ffb8d2" />
        <Eyes y={118} gap={46} r={14} />
        <path className="mouth-open" d="M80 142h40a20 18 0 0 1-40 0z" fill={INK} />
        <At x={98} y={54} s={0.94}><Hat era={era} /></At>
        <g className="badge"><circle cx="154" cy="62" r="21" fill="#f0452f" stroke={CREAM} strokeWidth="5" /><text x="154" y="70" textAnchor="middle" fontSize={count > 9 ? 19 : 24} fontWeight="700" fill="#fff" fontFamily="'DM Sans',sans-serif">{count > 99 ? '99+' : count}</text></g>
      </g>
    </>
  );
}

function Stick({ era }: { era: EraId }) {
  return (
    <>
      <Legs x1={74} x2={104} top={206} />
      <g className="stick-head">
        <rect x="52" y="44" width="74" height="64" rx="6" fill="#dfe6f3" /><path d="M104 44h16a6 6 0 0 1 6 6v58h-22z" fill="#aab6cf" />
        <Eyes x={89} y={76} gap={36} r={12} />
        <At x={89} y={46} s={0.88}><Hat era={era} /></At>
      </g>
      <rect x="40" y="96" width="98" height="116" rx="22" fill="#1d8bff" /><path d="M112 96h4a22 22 0 0 1 22 22v72a22 22 0 0 1-22 22h-20c16-30 22-80 16-116z" fill="#0f5fd0" />
      <rect x="58" y="172" width="44" height="22" rx="6" fill={CREAM} /><path d="M66 183h28" stroke="#0f5fd0" strokeWidth="4" strokeLinecap="round" />
      <g className="horn">
        <path d="M92 134h52" stroke={GOLD} strokeWidth="10" strokeLinecap="round" /><path d="M104 134c-10 0-10 22 2 22h26c12 0 12-22 2-22" fill="none" stroke={GOLD_DARK} strokeWidth="7" />
        <path d="M140 126c18 0 30-6 44-22c8 18 8 42 0 60c-14-16-26-22-44-22z" fill={GOLD} /><ellipse cx="184" cy="134" rx="8" ry="30" fill={GOLD_DARK} /><path d="M112 122v12M122 122v12M132 122v12" stroke={CREAM} strokeWidth="6" strokeLinecap="round" />
      </g>
      <circle className="cheek" cx="88" cy="134" r="11" fill="#7fc0ff" />
      <path d="M48 128c-18 18-8 38 26 32l34-6" fill="none" stroke="#0f5fd0" strokeWidth="11" strokeLinecap="round" /><Hand x={112} y={153} />
      <g className="waves" fill="none" stroke={CREAM} strokeWidth="5" strokeLinecap="round"><path d="M196 116q8 18 0 36" /></g>
    </>
  );
}

function Shield({ era }: { era: EraId }) {
  return (
    <>
      <path d="M40 196c-28-40-20-120 30-142" fill="none" stroke={GOLD_DARK} strokeWidth="15" strokeLinecap="round" />
      <g className="tuba"><circle cx="56" cy="50" r="46" fill={GOLD} /><circle cx="56" cy="50" r="33" fill={GOLD_DARK} /><circle cx="56" cy="50" r="17" fill={INK} /></g>
      <Legs x1={90} x2={132} top={196} />
      <path d="M112 62c20 14 38 18 58 18c2 60-14 104-58 130C68 184 52 140 54 80c20 0 38-4 58-18z" fill="#7a3ff2" />
      <path d="M112 62c20 14 38 18 58 18c2 60-14 104-58 130z" fill="#5522c4" />
      <path d="M112 80c14 8 26 12 40 13c0 44-12 74-40 96c-28-22-40-52-40-96c14-1 26-5 40-13z" fill="none" stroke={GOLD} strokeWidth="5" />
      <g className="shades"><path d="M72 108h80" stroke={INK} strokeWidth="6" /><rect x="76" y="104" width="33" height="21" rx="8" fill={INK} /><rect x="115" y="104" width="33" height="21" rx="8" fill={INK} /><path d="M83 110l8 0M122 110l8 0" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></g>
      <path className="mouth" d="M97 146h30" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <At x={112} y={68} s={0.92}><Hat era={era} /></At>
      <path d="M160 132c18 18 6 40-20 40H96" fill="none" stroke="#5522c4" strokeWidth="12" strokeLinecap="round" /><path d="M64 140c-10 16-2 30 18 32" fill="none" stroke="#7a3ff2" strokeWidth="12" strokeLinecap="round" />
      <path d="M40 196c16 24 60 10 58-22" fill="none" stroke={GOLD} strokeWidth="13" strokeLinecap="round" /><Hand x={96} y={171} /><Hand x={78} y={170} />
      <g className="palm"><path d="M168 134l14-20" stroke="#5522c4" strokeWidth="12" strokeLinecap="round" /><path d="M172 116v-24M181 114V86M190 116V92" stroke={CREAM} strokeWidth="9" strokeLinecap="round" /><circle cx="181" cy="116" r="14" fill={CREAM} /></g>
    </>
  );
}

function Pane({ era }: { era: EraId }) {
  return (
    <>
      <Legs x1={74} x2={126} top={204} />
      <g className="bellows">{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M36 ${142 + i * 13}h128l8 6.500-8 6.500H36l-8-6.500z`} fill={i % 2 ? '#f0452f' : '#ff8a5c'} />)}</g>
      <rect x="28" y="198" width="144" height="18" rx="7" fill="#0f5fd0" />
      <g className="pane-top">
        <rect x="28" y="50" width="144" height="98" rx="12" fill="#1d5be0" /><path d="M28 78h144v58a12 12 0 0 1-12 12H40a12 12 0 0 1-12-12z" fill="#dff1ff" /><path d="M140 78h32v58a12 12 0 0 1-12 12h-34c10-20 14-46 14-70z" fill="#b5d9f7" />
        <circle cx="128" cy="64" r="5.500" fill="#9bd0ff" /><circle cx="143" cy="64" r="5.500" fill={GOLD} /><circle cx="158" cy="64" r="5.500" fill="#ff7bac" /><path d="M42 64h34" stroke="#9bd0ff" strokeWidth="6" strokeLinecap="round" />
        <Eyes y={106} gap={52} r={14} /><path className="mouth" d="M88 128q12 10 24 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <At x={78} y={54} s={0.92} r={-6}><Hat era={era} /></At>
        <path d="M30 116C2 116 0 140 22 146" fill="none" stroke="#1d5be0" strokeWidth="11" strokeLinecap="round" /><path d="M170 116c28 0 30 24 8 30" fill="none" stroke="#1d5be0" strokeWidth="11" strokeLinecap="round" /><Hand x={24} y={145} /><Hand x={176} y={145} />
      </g>
    </>
  );
}

/** The one with the baton. Its sound is the opening, and everybody plays it. */
export function Conductor({ era }: { era: EraId }) {
  return (
    <svg viewBox="0 0 200 240" aria-hidden="true">
      <path d="M36 200h128a8 8 0 0 1 8 8v28H28v-28a8 8 0 0 1 8-8z" fill={INK} /><rect x="64" y="200" width="60" height="18" rx="3" fill="#aab6cf" /><rect x="104" y="203" width="11" height="12" rx="2" fill={INK} /><path d="M48 236v-10a5 5 0 0 1 5-5h94a5 5 0 0 1 5 5v10z" fill={CREAM} />
      <path d="M84 186v10M116 186v10" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <path d="M62 70h76c0 34-22 44-30 54c8 10 30 20 30 54H62c0-34 22-44 30-54c-8-10-30-20-30-54z" fill="#cdeffd" /><path d="M118 70h20c0 34-22 44-30 54c8 10 30 20 30 54h-20c4-26-14-40-20-54c6-14 24-28 20-54z" fill="#97d3ee" />
      <path d="M70 92h60c-4 16-16 22-24 30h-12c-8-8-20-14-24-30z" fill={GOLD} className="sand-top" /><path d="M66 178c0-20 20-26 34-34c14 8 34 14 34 34z" fill={GOLD} /><path className="sand-line" d="M100 120v36" stroke={GOLD} strokeWidth="4" />
      <rect x="50" y="58" width="100" height="16" rx="8" fill="#b4572a" /><rect x="50" y="174" width="100" height="16" rx="8" fill="#8c3d1b" /><path d="M58 74v100M142 74v100" stroke="#b4572a" strokeWidth="7" />
      <Eyes y={92} gap={34} r={12} />
      <path d="M86 146l14 8 14-8v18l-14-8-14 8z" fill="#f0452f" />
      <At x={100} y={62} s={0.9}><Hat era={era} /></At>
      <g className="arm-left"><path d="M58 126C30 130 22 112 26 94" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" /><Hand x={26} y={92} /></g>
      <g className="arm-baton"><path d="M142 126c24 2 34-12 32-32" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" /><path d="M172 96l22-46" stroke="#fff" strokeWidth="5" strokeLinecap="round" /><Hand x={173} y={92} /></g>
    </svg>
  );
}

const CAST: Record<PlayerId, (props: { era: EraId; count: number }) => ReactNode> = {
  bin: Bin, error: Fault, warn: Warning, notify: Bell, usb: Stick, permission: Shield, minimize: Pane,
};

export function Player({ id, era, count }: { id: PlayerId; era: EraId; count: number }) {
  const Body = CAST[id];
  return <svg viewBox="0 0 200 240" aria-hidden="true"><Body era={era} count={count} /></svg>;
}
