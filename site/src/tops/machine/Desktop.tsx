import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as Pointer, type ReactNode } from 'react';
import type { Era, EraId, SoundId } from '../sounds.generated.ts';
import type { Playing } from '../useTopSound.ts';
import type { MachineWords } from './words';

interface DesktopProps {
  era: Era;
  words: MachineWords;
  play: (id: SoundId) => void;
  warm: (era: EraId, id: SoundId) => void;
  playing: Playing | null;
}

interface Spot {
  x: number;
  y: number;
}

const ERRORS = 7;
const TRAIL = 60;

/** A small computer that works as much as it did back then. Drawn from scratch: no icon or wallpaper here is Microsoft's. */
export function Desktop({ era, words, play, warm, playing }: DesktopProps) {
  const say = words.eras[era.id];
  const screen = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<Spot & { small: boolean }>({ x: 30, y: 13, small: false });
  const [errors, setErrors] = useState<Array<Spot & { id: number }>>([]);
  const [trail, setTrail] = useState<Spot[]>([]);
  const [asking, setAsking] = useState(false);
  const [bubble, setBubble] = useState(false);
  const [emptied, setEmptied] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const later = (run: () => void, ms: number) => { timers.current.push(window.setTimeout(run, ms)); };

  /** Positions are in hundredths of the screen, so a phone and a desk see the same mess. */
  const drag = (from: Spot, move: (to: Spot) => void, done?: () => void) => (event: Pointer<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const bar = event.currentTarget;
    const box = screen.current!.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY };
    bar.setPointerCapture(event.pointerId);
    const onMove = (e: globalThis.PointerEvent) => move({
      x: Math.max(-12, Math.min(78, from.x + ((e.clientX - start.x) / box.width) * 100)),
      y: Math.max(0, Math.min(76, from.y + ((e.clientY - start.y) / box.height) * 100)),
    });
    const onUp = () => { bar.removeEventListener('pointermove', onMove); done?.(); };
    bar.addEventListener('pointermove', onMove);
    bar.addEventListener('pointerup', onUp, { once: true });
    bar.addEventListener('pointercancel', onUp, { once: true });
  };

  const crash = () => {
    setAsking(false);
    play('error');
    setErrors([]);
    for (let i = 0; i < ERRORS; i += 1) later(() => setErrors((old) => (old.some((e) => e.id === i) ? old : [...old, { id: i, x: 14 + i * 5.5, y: 6 + i * 6.5 }])), i * 95);
  };
  const open = () => {
    if (!era.sounds.permission) { crash(); return; }
    play('permission');
    setAsking(true);
  };
  /** A frozen window paints itself wherever it goes. */
  const smear = (id: number) => (to: Spot) => {
    setErrors((old) => old.map((e) => (e.id === id ? { ...e, ...to } : e)));
    setTrail((old) => [...old.slice(1 - TRAIL), to]);
  };
  const booting = playing?.sound === 'start';

  const Bar = ({ title, children, onDown }: { title: string; children?: ReactNode; onDown?: (e: Pointer<HTMLElement>) => void }) => (
    <div className="bar" onPointerDown={onDown}><span>{title}</span>{children}</div>
  );
  const errorBody = <><Bar title={words.errorTitle} /><div className="say"><b className="cross" /><p>{say.error}</p></div></>;

  return (
    <div className="desktop" ref={screen}>
      <Paper era={era.id} />
      <div className="icons">
        <button type="button" className="icon" aria-label={words.bin} onPointerEnter={() => warm(era.id, 'bin')} onClick={() => { play('bin'); setEmptied((n) => n + 1); }}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><g key={emptied} className={emptied ? 'scraps is-gone' : 'scraps'}><path d="M12 14l8-7 8 5-2 9H13z" fill="#fff" stroke="#221436" strokeWidth="2" /><path d="M24 14l5-9 9 5-2 10H25z" fill="#ffe08a" stroke="#221436" strokeWidth="2" /></g><path d="M9 16h30l-4 27H13z" fill="var(--bin)" stroke="#221436" strokeWidth="2.500" strokeLinejoin="round" /><path d="M18 22l1 15M24 22v15M30 22l-1 15" stroke="#221436" strokeWidth="2" strokeLinecap="round" /></svg>
          <span>{words.bin}</span>
        </button>
        <button type="button" className="icon" aria-label={words.file} onPointerEnter={() => { warm(era.id, 'error'); warm(era.id, 'permission'); }} onClick={open}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="27" r="16" fill="#221436" /><path d="M31 14l5-6" stroke="#221436" strokeWidth="4" /><path className="fuse" d="M36 2l2 5 5 1-4 3 1 5-4-3-5 2 2-5-3-4 5 0z" fill="#ffb81c" /><path d="M16 24a9 9 0 0 1 7-7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>
          <span>{words.file}</span>
        </button>
      </div>

      <div className={`win note ${note.small ? 'is-small' : ''}`} style={{ '--x': note.x, '--y': note.y } as CSSProperties}>
        <Bar title={words.notepad} onDown={drag(note, (to) => setNote((old) => ({ ...old, ...to })))}>
          <button type="button" className="mini" aria-label={words.minimize} onPointerEnter={() => warm(era.id, 'minimize')} onClick={() => { if (era.sounds.minimize) play('minimize'); setNote((old) => ({ ...old, small: true })); }}><i /></button>
        </Bar>
        <p className="scrawl">{say.note}</p>
      </div>

      {trail.map((spot, i) => <div key={i} className="win error is-ghost" style={{ '--x': spot.x, '--y': spot.y } as CSSProperties} aria-hidden="true">{errorBody}</div>)}
      {errors.map((e) => (
        <div key={e.id} className="win error" role="group" aria-label={words.errorTitle} style={{ '--x': e.x, '--y': e.y } as CSSProperties}>
          <Bar title={words.errorTitle} onDown={drag(e, smear(e.id), () => later(() => setTrail([]), 700))} />
          <div className="say"><b className="cross" aria-hidden="true" /><p>{say.error}</p></div>
          <button type="button" className="ok" onClick={() => setErrors((old) => old.filter((x) => x.id !== e.id))}>{words.ok}</button>
        </div>
      ))}

      {asking && (
        <div className="ask" role="alertdialog" aria-label={words.ask}>
          <div className="win"><p>{words.ask}</p><div><button type="button" className="ok" onClick={crash}>{words.yes}</button><button type="button" className="ok" onClick={() => setAsking(false)}>{words.no}</button></div></div>
        </div>
      )}
      {bubble && <button type="button" className="bubble" onClick={() => setBubble(false)}>{say.bubble}</button>}

      <div className="task">
        <button type="button" className="start" onPointerEnter={() => warm(era.id, 'start')} onClick={() => play('start')}><i aria-hidden="true" />{words.start}</button>
        <button type="button" className="tab" aria-label={note.small ? words.open : words.minimize} onClick={() => { if (era.sounds.minimize) play('minimize'); setNote((old) => ({ ...old, small: !old.small })); }}>{words.notepad}</button>
        <button type="button" className="tray" aria-label={words.news} onPointerEnter={() => warm(era.id, 'notify')} onClick={() => { play('notify'); setBubble(true); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 1 6 6c0 5 2 6 3 8H3c1-2 3-3 3-8a6 6 0 0 1 6-6zM9 19h6a3 3 0 0 1-6 0z" fill="currentColor" /></svg>{!bubble && <b>1</b>}</button>
      </div>
      {booting && <div className="boot" role="status"><strong>{era.year}</strong><span>{words.booting}</span><i /></div>}
    </div>
  );
}

/** Our own wallpapers, one idea per year. */
function Paper({ era }: { era: EraId }) {
  const art: Record<EraId, ReactNode> = {
    95: <><path fill="#0f8f86" d="M0 0h400v260H0z" /><path d="M0 0h400L0 260z" fill="#12a094" /><circle cx="300" cy="170" r="54" fill="#ffd25e" /><path d="M0 214q50-24 100 0t100 0 100 0 100 0v46H0z" fill="#0b6f69" /></>,
    98: <><path fill="#3d2a9c" d="M0 0h400v260H0z" /><path d="M0 170q100-80 200 0t200 0v90H0z" fill="#5a43cf" /><path d="M0 210q100-60 200 0t200 0v50H0z" fill="#ff7bac" /><circle cx="310" cy="66" r="30" fill="none" stroke="#ffb81c" strokeWidth="10" /></>,
    xp: <><path fill="#56b4ff" d="M0 0h400v260H0z" /><path d="M0 200L90 90l60 70 60-90 100 120 40-44 50 54v60H0z" fill="#2f7fe0" /><path d="M210 70l24 29-14 12-12-8-16 10z" fill="#fff" /><path d="M0 216q200-40 400 0v44H0z" fill="#ff9f45" /></>,
    vista: <><path fill="#04252b" d="M0 0h400v260H0z" /><path d="M0 180C100 60 180 230 400 40v60C240 250 140 120 0 240z" fill="#18a58a" /><path d="M0 220C120 120 200 260 400 100v40C260 270 140 180 0 260z" fill="#b8f26a" opacity=".8" /></>,
    7: <><path fill="#1f8fe5" d="M0 0h400v260H0z" /><circle cx="250" cy="110" r="150" fill="#3ea6f2" /><circle cx="250" cy="110" r="96" fill="#6cc3fb" /><path d="M250 210q-14-60 0-104" stroke="#1c8f5a" strokeWidth="6" fill="none" />{[0, 1, 2, 3, 4].map((k) => <ellipse key={k} cx="250" cy="78" rx="13" ry="25" transform={`rotate(${k * 72} 250 100)`} fill="#ff7bac" />)}<circle cx="250" cy="100" r="11" fill="#ffe08a" /></>,
    10: <><path fill="#0d1230" d="M0 0h400v260H0z" /><path d="M160 260L300 0h60l-90 260z" fill="#1b2a6b" /><path d="M60 260L330 0h30L150 260z" fill="#2f55d4" opacity=".7" /><circle cx="90" cy="70" r="22" fill="#f4efdf" /></>,
  };
  return <svg className="paper" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{art[era]}</svg>;
}
