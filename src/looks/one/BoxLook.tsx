import { useState } from "react";
import logo from "../../assets/brand-icon.png";
import { WindowControls } from "../../app/WindowControls";
import type { SoundPack } from "../../types/pack";
import { Glyph } from "../glyphs";
import { Loading, PlayMark, SettingsBody, ToastBox, useBackupWords } from "../parts";
import { familyOf, useLook, type FamilyId, type Look } from "../useLook";
import { fill } from "../words";
import "../parts.css";
import "./box.css";

type Place = "packs" | "saved" | "settings";
const SHELVES: FamilyId[] = ["mine", "system", "plus", "win7", "vista"];

/** Look 1: a sound box. Packs are cartridges, Windows is the slot, and every sound of a pack is a square to press. */
export function BoxLook() {
  const look = useLook();
  const { app, w, pack } = look;
  const [place, setPlace] = useState<Place>("packs");
  const go = (to: Place) => { app.selectPack(null); app.setView("library"); setPlace(to); };
  const making = app.view === "createCustomPack";

  return (
    <div className="k1">
      <header className="k1-bar" data-tauri-drag-region>
        <img src={logo} alt="" /><b>Chimer</b><span data-tauri-drag-region /><WindowControls />
      </header>
      <Deck look={look} place={place} go={go} />
      <main className="k1-main">
        {place === "saved" ? <Saved look={look} /> : place === "settings" ? <section className="k1-page"><h1>{w.settings}</h1><SettingsBody look={look} /></section> : (
          <Loading look={look}>{making ? <Maker look={look} /> : pack ? <Board key={pack.id} look={look} pack={pack} /> : <Shelves look={look} />}</Loading>
        )}
      </main>
      <ToastBox look={look} toast={look.toast} />
    </div>
  );
}

function Cartridge({ pack, blank }: { pack?: SoundPack | null; blank?: string }) {
  return (
    <span className="k1-cart" style={pack ? { background: pack.cover.gradientFrom } : undefined}>
      <span className="k1-ribs" />
      {pack?.cover.imageUrl ? <img src={pack.cover.imageUrl} alt="" loading="lazy" decoding="async" /> : <span className="k1-blank">{pack ? pack.cover.glyph : blank}</span>}
      <span className="k1-pins" />
    </span>
  );
}

function Deck({ look, place, go }: { look: Look; place: Place; go: (to: Place) => void }) {
  const { w, applied, applying, progress, own, goBack, restoring, playing, app } = look;
  const inside = applying ?? applied;
  return (
    <aside className={`k1-deck ${applying ? "is-loading" : ""} ${playing ? "is-loud" : ""}`}>
      <p className="k1-tag">{applying ? w.putting : w.now}</p>
      <div className="k1-slot">
        <div className="k1-in" key={inside?.id ?? "own"}><Cartridge pack={inside} blank="♪" /></div>
        <div className="k1-lip"><i style={{ width: `${applying ? progress * 100 : 100}%` }} /></div>
      </div>
      <h2>{inside?.name ?? w.own}</h2>
      <p className="k1-sub">{inside ? (app.externallyChanged ? w.changed : inside.releaseYear ?? "") : w.ownHint}</p>
      <div className="k1-meter" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
      <button type="button" className="k1-give" disabled={!own || !applied || Boolean(applying) || restoring !== null} onClick={() => own && void goBack(own)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4l9 10H3zM3 17h18v4H3z" fill="currentColor" /></svg>{restoring ? w.restoring : w.giveBack}
      </button>
      <nav>
        {(["packs", "saved", "settings"] as const).map((id) => <button key={id} type="button" aria-current={place === id ? "page" : undefined} onClick={() => go(id)}>{w[id]}</button>)}
      </nav>
    </aside>
  );
}

function Shelves({ look }: { look: Look }) {
  const { w, packs, app, applied, playPack, playing } = look;
  const [query, setQuery] = useState("");
  const found = packs.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="k1-shelves">
      <div className="k1-find">
        <input type="search" placeholder={w.search} aria-label={w.search} value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" onClick={app.goToCreateCustomPack}>+ {w.make}</button>
      </div>
      {found.length === 0 && <p className="k1-none">{w.none}</p>}
      {SHELVES.map((family) => {
        const list = found.filter((p) => familyOf(p) === family);
        return list.length > 0 && (
          <section key={family}>
            <h2>{w.families[family]}</h2>
            <ul>
              {list.map((p) => (
                <li key={p.id} className={applied?.id === p.id ? "is-in" : ""}>
                  <button type="button" className="k1-open" onClick={() => app.selectPack(p.id)}><Cartridge pack={p} /><span className="k1-name">{p.name}</span></button>
                  <button type="button" className="k1-hear" aria-pressed={playing === `pack:${p.id}`} aria-label={`${w.listen}: ${p.name}`} onClick={() => playPack(p)}><PlayMark on={playing === `pack:${p.id}`} /></button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Board({ look, pack }: { look: Look; pack: SoundPack }) {
  const { w, pads, play, playing, app, apply, applying, applied, others } = look;
  const [chosen, setChosen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const pad = pads.find((p) => p.key === chosen) ?? null;
  const inUse = applied?.id === pack.id && !app.editor.dirty;
  return (
    <div className={`k1-board ${picking ? "is-picking" : ""}`}>
      <header>
        <button type="button" className="k1-back" aria-label={w.back} onClick={() => app.selectPack(null)}>←</button>
        <Cartridge pack={pack} />
        <div><h1>{pack.name}</h1><p>{pads.filter((p) => p.state === "pack").length} {w.sounds}{pack.releaseYear ? ` · ${pack.releaseYear}` : ""}</p></div>
        {app.editor.dirty && <button type="button" className="k1-soft" onClick={app.editor.reset}>{w.reset}</button>}
        <button type="button" className="k1-put" disabled={inUse || applying !== null} onClick={() => apply(pack)}>{applying ? w.putting : inUse ? w.inUse : w.put}</button>
      </header>
      <div className="k1-pads">
        {pads.map((p) => (
          <button
            key={p.key} type="button" className={`k1-pad c-${p.category} s-${p.state} ${playing === p.key ? "is-on" : ""} ${p.borrowed ? "is-mine" : ""}`} aria-pressed={chosen === p.key}
            aria-label={`${p.name}. ${p.source}`} onClick={() => { setChosen(p.key); setPicking(false); if (p.state === "pack") play(p.key, p.url); }}
          ><Glyph event={p.id.event} size={38} /><span>{p.name}</span></button>
        ))}
      </div>
      <footer>
        {pad ? (
          <>
            <span className={`k1-chip c-${pad.category}`}><Glyph event={pad.id.event} size={30} /></span>
            <p><b>{pad.name}</b><span>{pad.source}{pad.note ? `. ${pad.note}` : ""}</span></p>
            <button type="button" className="k1-main-act" onClick={() => setPicking(true)}>{w.change}</button>
            <button type="button" disabled={pad.state === "disabled"} onClick={() => app.editor.disable(pad.id)}>{w.mute}</button>
            <button type="button" disabled={pad.state === "default"} onClick={() => app.editor.useDefault(pad.id)}>{w.system}</button>
          </>
        ) : <p className="k1-press">{w.press}</p>}
      </footer>
      {picking && pad && (
        <div className="k1-pick" role="dialog" aria-label={fill(w.pick, { event: pad.name })}>
          <header><h2>{fill(w.pick, { event: pad.name })}</h2><button type="button" aria-label={w.close} onClick={() => setPicking(false)}>×</button></header>
          <ul>
            {others(pad.id).map((o) => (
              <li key={o.pack.id}>
                <button type="button" className="k1-try" aria-pressed={playing === `try:${o.pack.id}`} aria-label={`${w.listen}: ${o.pack.name}`} onClick={() => play(`try:${o.pack.id}`, o.url)}><img src={o.pack.cover.imageUrl} alt="" loading="lazy" /><PlayMark on={playing === `try:${o.pack.id}`} /></button>
                <button type="button" className="k1-take" onClick={() => { app.editor.useLibrarySound(pad.id, { packId: o.pack.id, packName: o.pack.name, fileName: o.fileName, durationMs: o.durationMs }); play(pad.key, o.url); setPicking(false); }}>{o.pack.name}</button>
              </li>
            ))}
          </ul>
          <button type="button" className="k1-file" onClick={() => void app.editor.replaceFile(pad.id)}>{w.file}</button>
        </div>
      )}
    </div>
  );
}

function Saved({ look }: { look: Look }) {
  const { w, backups, goBack, restoring } = look;
  const words = useBackupWords(look);
  const sorted = [...backups].sort((a, b) => Number(b.ownSounds) - Number(a.ownSounds));
  return (
    <section className="k1-page">
      <h1>{w.savedTitle}</h1><p className="k1-lead">{w.savedText}</p>
      <ol className="k1-tapes">
        {sorted.map((b) => { const { title, when } = words(b); return (
          <li key={b.id} className={b.ownSounds ? "is-first" : ""}><span className="k1-reels" aria-hidden="true"><i /><i /></span><p><b>{title}</b><span>{when}</span></p><button type="button" disabled={restoring !== null} onClick={() => void goBack(b)}>{restoring === b.id ? w.restoring : w.bring}</button></li>
        ); })}
      </ol>
    </section>
  );
}

/** Making a pack starts from any pack's board: pick one, change squares, keep it. Here only the first step is drawn. */
function Maker({ look }: { look: Look }) {
  const { w, app, packs } = look;
  return (
    <section className="k1-page"><h1>{w.make}</h1>
      <ul className="k1-start">{packs.filter((p) => familyOf(p) === "system").map((p) => <li key={p.id}><button type="button" onClick={() => { app.setView("library"); app.selectPack(p.id); }}><Cartridge pack={p} /><span className="k1-name">{p.name}</span></button></li>)}</ul>
      <button type="button" className="k1-soft" onClick={() => app.setView("library")}>{w.back}</button>
    </section>
  );
}
