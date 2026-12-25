import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import logo from "../../assets/brand-icon.png";
import { WindowControls } from "../../app/WindowControls";
import type { SoundPack } from "../../types/pack";
import { Glyph } from "../glyphs";
import { Loading, PlayMark, SettingsBody, ToastBox, useBackupWords } from "../parts";
import { familyOf, useLook, type Look, type Pad } from "../useLook";
import { fill } from "../words";
import "../parts.css";
import "./showcase.css";

type Place = "packs" | "saved" | "settings";
const skinOf = (pack: SoundPack) => { const y = pack.releaseYear ?? 2015; return y < 2000 ? "bevel" : y < 2005 ? "round" : y < 2011 ? "glass" : "flat"; };

/** Look 2: one pack fills the window, and a small desktop lets you hear it doing what Windows does. */
export function ShowcaseLook() {
  const look = useLook();
  const { app, w, packs, applied, pack } = look;
  const [place, setPlace] = useState<Place>("packs");
  const [mixing, setMixing] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const { selectedPackId, selectPack } = app;

  // There is always a pack on show: the one in use, or the first.
  useEffect(() => {
    if (!selectedPackId && packs.length > 0) selectPack((applied ?? packs[0]).id);
  }, [applied, packs, selectPack, selectedPackId]);
  const show = (id: string) => { setTarget(null); setPlace("packs"); selectPack(id); };
  const step = (by: number) => { const at = packs.findIndex((p) => p.id === pack?.id); show(packs[(at + by + packs.length) % packs.length].id); };
  const pad = look.pads.find((p) => p.key === target) ?? null;

  return (
    <div className="k2" style={pack ? ({ "--a": pack.cover.gradientFrom, "--b": pack.cover.gradientTo } as CSSProperties) : undefined}>
      {pack?.cover.imageUrl && <img key={pack.id} className="k2-back" src={pack.cover.imageUrl} alt="" />}
      <header className="k2-bar" data-tauri-drag-region>
        <img src={logo} alt="" /><b>Chimer</b>
        <nav>{(["packs", "saved", "settings"] as const).map((id) => <button key={id} type="button" aria-current={place === id ? "page" : undefined} onClick={() => setPlace(id)}>{w[id]}</button>)}</nav>
        <WindowControls />
      </header>
      {place === "saved" ? <Saved look={look} /> : place === "settings" ? <section className="k2-page"><h1>{w.settings}</h1><SettingsBody look={look} /></section> : (
        <Loading look={look}>{pack && (
          <>
            <Words look={look} pack={pack} mixing={mixing} toggleMix={() => { setMixing(!mixing); setTarget(null); }} />
            <Desk key={pack.id} look={look} pack={pack} mixing={mixing} target={target} aim={setTarget} />
            {pad && mixing && <Picker look={look} pad={pad} close={() => setTarget(null)} />}
            <Ribbon look={look} pack={pack} show={show} step={step} />
          </>
        )}</Loading>
      )}
      <ToastBox look={look} toast={look.toast} />
    </div>
  );
}

function Words({ look, pack, mixing, toggleMix }: { look: Look; pack: SoundPack; mixing: boolean; toggleMix: () => void }) {
  const { w, app, apply, applying, applied, progress, pads, playPack, playing, own, goBack, restoring } = look;
  const inUse = applied?.id === pack.id && !app.editor.dirty;
  const on = playing === `pack:${pack.id}`;
  return (
    <section className="k2-words" key={pack.id}>
      <h1>{pack.name}</h1>
      <p>{pads.filter((p) => p.state === "pack").length} {w.sounds}{pack.releaseYear ? `, ${pack.releaseYear}` : ""}</p>
      <button type="button" className={`k2-use ${applying ? "is-busy" : ""}`} style={{ "--k": progress } as CSSProperties} disabled={inUse || applying !== null} onClick={() => apply(pack)}><span>{applying ? w.putting : inUse ? w.inUse : w.use}</span></button>
      <div className="k2-side">
        <button type="button" aria-pressed={on} onClick={() => playPack(pack)}><PlayMark on={on} /> {w.listen}</button>
        <button type="button" aria-pressed={mixing} onClick={toggleMix}>{mixing ? w.mixDone : w.mix}</button>
        {app.editor.dirty && <button type="button" onClick={app.editor.reset}>{w.reset}</button>}
      </div>
      {applied && own && <button type="button" className="k2-give" disabled={restoring !== null} onClick={() => void goBack(own)}>{restoring ? w.restoring : w.giveBack}</button>}
    </section>
  );
}

function Desk({ look, pack, mixing, target, aim }: { look: Look; pack: SoundPack; mixing: boolean; target: string | null; aim: (key: string) => void }) {
  const { w, pads, play, playing } = look;
  const [last, setLast] = useState<string | null>(null);
  const by = new Map(pads.map((p) => [p.id.event, p]));
  const shown = pads.find((p) => p.key === (target ?? last));
  const piece = (event: string, className: string, body: ReactNode) => {
    const p = by.get(event);
    if (!p) return null;
    return (
      <button
        key={event} type="button" className={`k2-p ${className} s-${p.state} ${playing === p.key ? "is-on" : ""} ${p.borrowed ? "is-mine" : ""} ${target === p.key ? "is-aim" : ""}`} aria-label={`${p.name}. ${p.source}`}
        onClick={() => { setLast(p.key); if (mixing) aim(p.key); if (p.state === "pack") play(p.key, p.url); }}
      >{body}</button>
    );
  };
  const dialog = (event: string, text: string) => piece(event, `k2-dialog d-${event}`, <><Glyph event={event} size={34} /><b>{text}</b></>);
  const toasts = ["Notification.Default", "Notification.IM", "Notification.Mail", "Notification.Reminder", "Notification.SMS"];
  return (
    <section className={`k2-desk skin-${skinOf(pack)} ${mixing ? "is-mixing" : ""}`} aria-label={w.playHint}>
      <div className="k2-paper" aria-hidden="true"><i /><i /><i /></div>
      <div className="k2-win">
        <div className="k2-title"><b>{pack.name}</b>{piece("Minimize", "k2-cap", <Glyph event="Minimize" size={24} />)}{piece("Maximize", "k2-cap", <Glyph event="Maximize" size={24} />)}{piece("Close", "k2-cap", <Glyph event="Close" size={24} />)}</div>
        <div className="k2-menu">{piece("MenuCommand", "k2-item", w.desk.file)}{piece("BlockedPopup", "k2-item", w.events.BlockedPopup)}</div>
        <div className="k2-files">{piece("Navigating", "k2-file", <><Glyph event="Navigating" size={54} />{w.desk.photos}</>)}{piece("Open", "k2-file", <><Glyph event="Open" size={54} />{w.desk.game}</>)}{piece("EmptyRecycleBin", "k2-file", <><Glyph event="EmptyRecycleBin" size={54} />{w.events.EmptyRecycleBin}</>)}</div>
      </div>
      <div className="k2-toasts">{toasts.map((event, i) => piece(event, "k2-note", <><Glyph event={event} size={28} /><span><b>{w.events[event]}</b>{w.desk.toast[i]}</span></>))}</div>
      <div className="k2-dialogs">{dialog("SystemHand", w.desk.error)}{dialog("SystemExclamation", w.desk.warn)}{dialog("SystemAsterisk", w.desk.info)}{dialog("SystemQuestion", w.desk.ask)}{dialog("WindowsUAC", w.events.WindowsUAC)}</div>
      <div className="k2-task">
        {piece("WindowsLogon", "k2-start", <><Glyph event="WindowsLogon" size={24} />{w.events.WindowsLogon}</>)}
        {["RestoreDown", "RestoreUp", ".Default"].map((e) => piece(e, "k2-tab", <Glyph event={e} size={24} />))}<span />
        {["DeviceConnect", "DeviceDisconnect", "DeviceFail", "LowBatteryAlarm", "CriticalBatteryAlarm", "WindowsLogoff"].map((e) => piece(e, "k2-tab", <Glyph event={e} size={24} />))}
      </div>
      <p className="k2-say" role="status">{shown ? <><b>{shown.name}</b> {shown.source}{shown.note ? `. ${shown.note}` : ""}</> : mixing ? w.mixHint : w.playHint}</p>
    </section>
  );
}

function Picker({ look, pad, close }: { look: Look; pad: Pad; close: () => void }) {
  const { w, others, app, play, playing } = look;
  const list = others(pad.id);
  return (
    <aside className="k2-pick" role="dialog" aria-label={fill(w.pick, { event: pad.name })}>
      <header><Glyph event={pad.id.event} size={40} /><h2>{pad.name}</h2><button type="button" aria-label={w.close} onClick={close}>×</button></header>
      <div className="k2-ways"><button type="button" aria-pressed={pad.state === "disabled"} onClick={() => app.editor.disable(pad.id)}>{w.mute}</button><button type="button" aria-pressed={pad.state === "default"} onClick={() => app.editor.useDefault(pad.id)}>{w.system}</button><button type="button" onClick={() => void app.editor.replaceFile(pad.id)}>{w.file}</button></div>
      <ul>
        {list.length === 0 && <li>{w.pickEmpty}</li>}
        {list.map((o) => (
          <li key={o.pack.id}><button type="button" aria-pressed={playing === `try:${o.pack.id}`} onClick={() => { app.editor.useLibrarySound(pad.id, { packId: o.pack.id, packName: o.pack.name, fileName: o.fileName, durationMs: o.durationMs }); play(`try:${o.pack.id}`, o.url); }}><img src={o.pack.cover.imageUrl} alt="" loading="lazy" /><b>{o.pack.name}</b>{pad.source.includes(o.pack.name) && <i>✓</i>}</button></li>
        ))}
      </ul>
    </aside>
  );
}

function Ribbon({ look, pack, show, step }: { look: Look; pack: SoundPack; show: (id: string) => void; step: (by: number) => void }) {
  const { w, packs, applied } = look;
  const row = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const found = packs.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(() => { 
    // Not scrollIntoView: that also moves the window behind the row.
    const list = row.current;
    const item = list?.querySelector('[aria-current="true"]')?.parentElement;
    if (list && item) list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: "smooth" });
  }, [pack.id]);
  return (
    <section className="k2-ribbon">
      <div className="k2-tools"><button type="button" aria-label={w.previous} onClick={() => step(-1)}>‹</button><button type="button" aria-label={w.next} onClick={() => step(1)}>›</button><input type="search" value={query} placeholder={w.search} aria-label={w.search} onChange={(e) => setQuery(e.target.value)} /><button type="button" onClick={look.app.goToCreateCustomPack}>+ {w.make}</button></div>
      <ul ref={row} onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current?.scrollBy({ left: e.deltaY }); }}>
        {found.map((p, i) => (
          <li key={p.id} data-start={i === 0 || familyOf(found[i - 1]) !== familyOf(p) ? w.families[familyOf(p)] : undefined}>
            <button type="button" aria-current={p.id === pack.id} onClick={() => show(p.id)}>{p.cover.imageUrl ? <img src={p.cover.imageUrl} alt="" loading="lazy" decoding="async" /> : <i style={{ background: p.cover.gradientFrom }}>{p.cover.glyph}</i>}<span>{p.name}{applied?.id === p.id ? " ✓" : ""}</span></button>
          </li>
        ))}
        {found.length === 0 && <li className="k2-none">{w.none}</li>}
      </ul>
    </section>
  );
}

function Saved({ look }: { look: Look }) {
  const { w, backups, goBack, restoring } = look;
  const words = useBackupWords(look);
  const sorted = [...backups].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return (
    <section className="k2-page"><h1>{w.savedTitle}</h1><p>{w.savedText}</p>
      <ol className="k2-line">{sorted.map((b) => { const { title, when } = words(b); return <li key={b.id} className={b.ownSounds ? "is-first" : ""}><span>{when}</span><b>{title}</b><button type="button" disabled={restoring !== null} onClick={() => void goBack(b)}>{restoring === b.id ? w.restoring : w.bring}</button></li>; })}</ol>
    </section>
  );
}
