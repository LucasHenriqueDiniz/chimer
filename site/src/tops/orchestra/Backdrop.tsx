import type { EraId } from '../sounds.generated.ts';

const wave = (y: number, a: number, w = 800, n = 4) => {
  const step = w / n;
  let d = `M0 ${y}`;
  for (let i = 0; i < n; i += 1) d += `q${step / 2} ${i % 2 ? a : -a} ${step} 0`;
  return d;
};
const dots = (n: number, w: number, h: number) =>
  Array.from({ length: n }, (_, i) => [((i * 137.5) % w) + 6, ((i * 71.3) % h) + 14, 3 + (i % 4) * 2.5] as const);

/** The painted cloth behind the players: one per year, all of our own making. */
export function Backdrop({ era }: { era: EraId }) {
  return <svg className="backdrop" viewBox="0 0 800 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true">{SCENES[era]}</svg>;
}

const SCENES: Record<EraId, JSX.Element> = {
  // teal, cut-paper clouds and a half sun
  95: (
    <>
      <path fill="#12a594" d="M0 0h800v420H0z" />
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M400 380L${i * 100 - 60} -20h50z`} fill="#22b8a4" />)}
      <circle cx="400" cy="380" r="150" fill="#ffd25e" /><circle cx="400" cy="380" r="112" fill="#ffb81c" />
      <path d="M40 150h170a26 26 0 0 0 0-52 44 44 0 0 0-84-14 34 34 0 0 0-60 20 24 24 0 0 0-26 46zM560 190h180a28 28 0 0 0-6-56 46 46 0 0 0-86-10 34 34 0 0 0-58 22 24 24 0 0 0-30 44z" fill="#fff3dc" />
    </>
  ),
  // purple with the shapes of a lunch box from 1998
  98: (
    <>
      <path fill="#5a2bb8" d="M0 0h800v420H0z" />
      <path d={`${wave(270, 60)}V420H0z`} fill="#7a3ff2" /><path d={`${wave(340, 46)}V420H0z`} fill="#ff7bac" />
      <circle cx="120" cy="120" r="46" fill="none" stroke="#ffb81c" strokeWidth="16" /><path d="M300 60l44 76h-88z" fill="#23d5ff" /><path d="M640 60l22 22-22 22 22 22-22 22" fill="none" stroke="#ffb81c" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="486" y="74" width="60" height="60" rx="8" transform="rotate(18 516 104)" fill="#f0452f" /><path d="M190 200q16-22 32 0t32 0 32 0" fill="none" stroke="#9be8c8" strokeWidth="11" strokeLinecap="round" />
      {dots(16, 780, 230).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="#fff3dc" />)}
    </>
  ),
  // a bright morning over a village
  xp: (
    <>
      <path fill="#2f9bff" d="M0 0h800v420H0z" /><circle cx="640" cy="110" r="56" fill="#ffe08a" /><circle cx="640" cy="110" r="78" fill="#ffe08a" opacity=".35" />
      <path d="M90 130h150a24 24 0 0 0 0-48 40 40 0 0 0-76-10 30 30 0 0 0-52 18 20 20 0 0 0-22 40zM380 90h110a18 18 0 0 0 0-36 30 30 0 0 0-56-8 22 22 0 0 0-38 14 16 16 0 0 0-16 30z" fill="#fff" />
      <path d="M0 300q120-70 260 0t280-20 260 30v120H0z" fill="#8ee04e" /><path d="M0 350q200-60 420 0t380-10v90H0z" fill="#4fb52a" />
      {[70, 128, 700].map((x, i) => <g key={x} transform={`translate(${x} ${262 + (i % 2) * 8})`}><path d="M0 0h44v40H0z" fill="#fff3dc" /><path d="M-7 2l29-26L51 2z" fill="#f0452f" /><path d="M16 16h13v24H16z" fill="#1d5be0" /></g>)}
    </>
  ),
  // northern lights
  vista: (
    <>
      <path fill="#06252f" d="M0 0h800v420H0z" />
      {dots(26, 790, 300).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r / 3} fill="#dffff2" />)}
      <path d="M0 210C160 60 260 280 420 150S680 40 800 170V60C660-30 560 90 420 60S160-40 0 90z" fill="#0f7a6b" /><path d="M0 250C160 120 280 300 440 190s220-90 360 10v-60C660 40 580 190 440 130S160 40 0 170z" fill="#2fd3a0" opacity=".85" /><path d="M0 290c180-90 300 40 460-50s220-60 340 10v-46c-120-70-200 20-340 30S180 120 0 240z" fill="#c8f26a" opacity=".9" />
      <path d="M0 350l90-70 70 50 110-90 130 110 100-70 90 60 110-90 100 80v90H0z" fill="#0a3b45" />
    </>
  ),
  // a garden with too many colours
  7: (
    <>
      <path fill="#7fd6ff" d="M0 0h800v420H0z" /><path d={`${wave(250, 70, 800, 2)}V420H0z`} fill="#46b4f5" />
      {[[110, 130, 58, '#ff7bac', '#ffb81c'], [330, 90, 42, '#fff', '#f0452f'], [560, 140, 64, '#ffb81c', '#7a3ff2'], [735, 80, 40, '#ff8a5c', '#fff3dc'], [230, 230, 34, '#7a3ff2', '#ffe08a'], [690, 240, 38, '#fff', '#ff7bac']].map(([x, y, r, c, m], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><path d="M0 0q14 110 0 260" stroke="#1c8f5a" strokeWidth="9" fill="none" />{[0, 1, 2, 3, 4, 5].map((k) => <ellipse key={k} rx={(r as number) * 0.34} ry={(r as number) * 0.62} cy={-(r as number) * 0.52} transform={`rotate(${k * 60})`} fill={c as string} />)}<circle r={(r as number) * 0.32} fill={m as string} /></g>
      ))}
      <path d="M0 360q100-40 200 0t200 0 200 0 200 0v70H0z" fill="#2fb36b" />
    </>
  ),
  // a night city made of squares
  10: (
    <>
      <path fill="#10132b" d="M0 0h800v420H0z" /><path d="M400 420L120 0h120zM400 420L560 0h130z" fill="#1c2150" /><circle cx="150" cy="100" r="44" fill="#f4efdf" /><circle cx="134" cy="90" r="38" fill="#10132b" />
      {[[0, 200, 90], [96, 140, 70], [172, 230, 110], [288, 170, 64], [358, 250, 96], [460, 130, 80], [546, 210, 100], [652, 160, 66], [724, 220, 90]].map(([x, y, w], i) => (
        <g key={x}><path d={`M${x} ${y}h${w}v240h-${w}z`} fill={i % 2 ? '#27306f' : '#323c8a'} />{[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M${x + 12 + ((k * 23 + i * 7) % (w - 26))} ${y + 18 + k * 24}h13v11h-13z`} fill={(k + i) % 3 ? '#23d5ff' : '#ff7bac'} />)}</g>
      ))}
    </>
  ),
};
