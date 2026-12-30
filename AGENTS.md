# AGENTS.md

Repository guide for coding agents (Claude Code, opencode, and the like).
Read this before touching anything.

## What this is

A desktop app for **Windows 10/11** that swaps the system sound scheme.
The user picks a pack, previews it, applies it — and the previous scheme is
saved so it can be restored. Any sound can be swapped event by event, and people
can make packs of their own.

Tauri 2 (Rust) + React 19 + TypeScript + Vite. **Windows-only**: the entire
backend depends on the Windows registry. There is no code path for Linux or
macOS, and it doesn't make sense to build one.

## Commands

```bash
npm install
npm run tauri dev          # full app (Rust + webview) — the normal path
npm run dev                # frontend only, in the browser, no IPC (uses src/mocks)
npm run build               # tsc + vite build
npm test                    # frontend tests (Node 22.18+, no extra packages)
npm run tauri build         # installers under src-tauri/target/release/bundle
npm run build --prefix site  # builds the website into site/dist
```

The Rust side has round-trip tests for the registry write path. They're
`#[ignore]`d because they write to the **live** `HKCU` sound scheme — each
one restores what it touched, but a plain `cargo test` shouldn't mutate the
machine it runs on:

```bash
cd src-tauri && cargo test -- --ignored --test-threads=1
```

They cover apply/disable/Windows-default per event, the full
apply → backup → restore cycle, byte-and-type exactness on restore, what the
uninstaller puts back, and that a missing `.wav` aborts before anything is
written. CI runs all of them on every pull request, on a Windows runner that is
thrown away. Everything else is verified manually by running the app.

## Architecture

### The Rust ↔ TypeScript boundary

All communication goes through **8 Tauri commands**, declared in
[src-tauri/src/lib.rs](src-tauri/src/lib.rs):

| Command | Does |
|---|---|
| `scan_events` | reads every sound event from the registry |
| `download_pack_asset` | downloads a `.wav` from the remote catalog (skips if already cached) |
| `check_sound` | says whether a file the user picked is a `.wav` Windows can play |
| `import_sound` | copies that file into the app's folder, when its pack is saved or applied |
| `read_sound` | hands over the bytes of that file, so the person can hear it here |
| `apply_sound_pack` | backs up the whole scheme, then writes a pack in one pass |
| `list_backups` | lists saved backups |
| `restore_backup` | backs up the current scheme, then writes a backup's snapshots back |

`apply_sound_pack` is the only write path. It snapshots every affected event
*before* the first write and rolls back everything it already wrote if any
single event fails — a pack is never half-applied. Per-event write commands
existed once (`apply_test_sound`/`restore_sound`) and were removed: they
made it possible to mutate the live scheme outside the backup-then-verify
flow, which is exactly what this command exists to prevent.

On the TS side, each command has a wrapper under `src/services/tauri/`.
**Components never call `invoke` directly** — always through those services.
`isRunningInTauri()` says whether there is a Windows underneath; without one the
services answer from memory, which is what makes `npm run dev` work in a
browser, applying and going back included.

`read_sound` only opens what passes `sound_file::check`: the webview gets sounds,
never files. The page plays them from a `blob:` address, which is why the CSP
allows that for media and nothing else.

### The way back

The one promise that matters most: **the person can always return to the
sounds they had.** What keeps it true:

- **A backup is the whole scheme**, not the events a pack happens to touch.
  Versions up to 0.5.0 saved only those, and each version touched a few more,
  so restoring a 0.4.0 backup left three events on the last pack.
  `complete_snapshots` in `backups.rs` still repairs those old files.
- **There is no way to write without one.** The dialog used to have a switch
  to turn the backup off; one use of it lost the original sounds for good.
  Restoring saves the current scheme first, too.
- **`own_sounds`** marks the newest backup in which nothing had been put there
  by Chimer. The Backups screen pins it on top, and the uninstallers restore
  it. "None of our files in it" is not the test: a pack also silences events
  and sets some to the Windows sound, and custom packs up to 0.5.0 pointed at
  files anywhere. Each backup records what was written right after it
  (`wrote`, `restores`), and `put_by_chimer` follows an event through them.
- **Uninstalling gives the sounds back.** The registry points at files in our
  data folder, so the uninstallers run `chimer.exe --put-back-sounds` first
  (`src-tauri/installer/`: an NSIS hook and a WiX fragment). An upgrade must
  not do that — the NSIS hook asks, because "uninstall before installing" is
  how a manual update works, and the MSI checks `UPGRADINGPRODUCTCODE`. A
  sound the person chose after the pack stays. If anything can't be put back,
  the NSIS uninstaller keeps the data folder even if asked to delete it.

### Where user data lives

Everything the user creates is keyed to the bundle identifier, never to the
install path, so an upgrade or reinstall keeps it:

- **Backups** — one JSON file per backup under the app data dir
  (`%APPDATA%\com.sounddeck.app\backups\`), holding the raw registry bytes
  and type of every sound event on the PC.
- **Pack audio** — `%APPDATA%\com.sounddeck.app\packs\<id>\`, and
  `packs\custom\` for files the user picked.
- **Custom packs, theme, language, applied-pack id** — `localStorage`, which
  WebView2 stores under `%LOCALAPPDATA%\com.sounddeck.app`.

The MSI/NSIS installers only replace program files, so none of the above is
touched on upgrade. Don't move any of it into the install directory.

### The registry model (the non-obvious part)

[src-tauri/src/windows_sound.rs](src-tauri/src/windows_sound.rs) writes to
`HKCU\AppEvents\Schemes\Apps\<app>\<event>\.Current`.

Two things here are non-obvious and already solved — don't regress on them:

1. **`.Current` is what actually plays.** The named subkeys (`.Default` and
   custom schemes) are just templates that Control Panel copies into
   `.Current` when the user switches schemes. Writing `.Current` directly
   changes the sound immediately, with no restart needed.

2. **The value's type must be preserved.** `RawValue` stores the raw bytes
   *and* the original `reg_type`. Many values are `REG_EXPAND_SZ`
   (e.g. `%SystemRoot%\Media\...`); always restoring as `REG_SZ` would
   silently corrupt the value. If you touch the restore path, keep this.

3. **A silenced event is a *zero-length* value, and they're everywhere.**
   About a third of the events on a stock install (22 of 71 on the dev
   machine) have an empty `.Current` and an empty `.Default` — that's how
   Windows spells "(None)". `windows-registry`'s `set_value` can't be handed
   those bytes directly: its debug-only null-termination check reads
   `value[len - 2]`, which underflows and **aborts the process**. It's
   compiled out of release builds, so it only ever killed `tauri dev` — but
   it killed it dead, mid-apply. All raw writes go through `write_raw_value`,
   which substitutes the canonical empty string (one UTF-16 NUL) for string
   types. Don't reintroduce a bare `set_value` on the write path.

   The reason this survived five passing registry tests: every one of them
   picked its target with `some_event_with_sound()`, so none ever wrote an
   empty value. `some_silent_event()` is the counterpart — use it when you
   add write-path coverage.

4. **`<app>` is not always `.Default`.** Three of the catalogued events —
   `Navigating`, `EmptyRecycleBin` and `BlockedPopup` — live under
   `Explorer`, and `.Default` has no key for them at all. `apply_sound` uses
   `create()`, so pointing one of them at `.Default` doesn't fail: it makes
   the missing key, writes into it, reports success, and the sound the user
   hears never changes. The app id is spelled in two places that must agree —
   `src/mocks/soundEventCatalog.ts` and the `KEYWORD_TABLE` in
   `scripts/build-catalog.mjs` — because assignments are matched to events by
   the full `<app>\<event>` key, and a mismatch silently drops the file to
   "Windows default". `src/services/eventIdCompat.ts` repairs ids already
   saved under the old spelling; leave it in place while old profiles exist.

5. **Three catalogued events make no sound on Windows 10 or 11.** Windows 8
   stopped playing `WindowsLogon` and `WindowsLogoff`, and a clean Windows 11
   marks both `ExcludeFromCPL` to hide them from its own Sounds window;
   `BlockedPopup` belonged to Internet Explorer. Packs carry sounds for them, so
   they stay in the catalog with `unheard` set, and the square says so when it is
   pressed. Don't promise them anywhere.

6. **A notification can't read a file in the user's folder.** Windows plays
   notifications from inside an app container, which needs the file to allow
   "All application packages". Without that the registry is right, the file is
   fine and nothing is heard. `file_access.rs` adds that read permission to the
   `packs` folder at every launch, and files created there inherit it. A sound
   Windows should play has to live in that folder, never be moved into it: a
   moved file keeps the permissions it had.

### In the background

Nothing of the app runs when its window is closed, and nothing starts with
Windows. Keep it that way: there is no tray icon and no updater. While it is
minimized, `rest.rs` stops the drawing and asks WebView2 to give memory back; it
deliberately doesn't suspend the page, since a pack may be halfway applied.

Security boundaries the app promises on the landing page and in the
README — **don't break any of them**: nothing outside `HKCU`, no system
file touched, no privilege elevation, and a backup before every write.

### Frontend

```
src/
  app/          AppShell, AppState (what more than one screen needs), Deck, notices
  features/
    shelves/      the library
    board/        a pack open: its 28 squares, and swapping their sounds
    maker/        making a pack
    saved/        backups
    settings/  apply-pack/  onboarding/
  components/   Button, Cartridge, Dialog, Scene… + icons/
  services/
    tauri/      wrappers around the commands (the only door into Rust)
    audio/      player.ts — the one place a sound is played from
  lib/          rules with no React in them; the ones that matter are tested
  i18n/         useT() + locales/*.json — 5 languages (en/pt/es/de/fr), see below
  hooks/ types/ mocks/ styles/
```

**The machine on the left (`Deck`) is Windows.** Which pack is in it can't be read
from the registry, which holds paths, so its id is remembered; whether it is still
all there is asked every time the window gets focus. `isPlaying`
([schemeMatch.ts](src/lib/schemeMatch.ts)) compares the paths square by square,
and that one answer covers a sound changed in the Windows Sound panel, a square
swapped here and not put in Windows yet, and a pack corrected in the catalog.

**One sound at a time.** Every play button goes through `playSound`, which stops
whatever was playing. Never create an `Audio` anywhere else.

**The icon** is drawn by `scripts/build-icon.mjs`, which writes every file that
carries it ([DESIGN.md](DESIGN.md), "The mark"). At 100% the taskbar takes the 32
pixel drawing of the program's file and shrinks it to 24, whatever icon the window
is given, so don't add code to hand it another. Windows also remembers the icon a
file had until it is told to look again. The installer can't say it, being a 32-bit
program, so it runs `chimer.exe --show-new-icon`.

A new host the app talks to has to be added to the CSP in `tauri.conf.json`,
and a new link to the web to the `opener:allow-open-url` list in
`src-tauri/capabilities/default.json`; anything else is blocked. Links must be
real anchors (`IconButton href`, `ButtonLink`) — `window.open` does nothing in
the app.

CSS Modules per component (`Foo.module.css`). [DESIGN.md](DESIGN.md) is the
design contract. Read it before creating a component or a screen; it exists so
the app doesn't turn into a patchwork.

### App i18n

The UI has real i18n: `src/i18n/index.tsx` (the `useT()` hook + `TranslationKey`)
and `src/i18n/locales/{en,pt,es,de,fr}.json` — English is the source of
truth (`TranslationKey = keyof typeof en`), the others translate the same
keys. "system" follows the OS/webview language; any other value pins one
language.

**Pack descriptions and credits are translated too.** The catalog stores
translation keys + variables rather than prose, so the same catalog reads
correctly in every UI language:

| Field | Keys |
|---|---|
| `descriptionKey`/`descriptionVars` | `packDesc.systemDefault`, `packDesc.bundledTheme`, `packDesc.plusTheme` |
| `audioCreditKey`/`audioCreditVars` | `credit.audio.*` (2) |
| `imageCreditKey`/`imageCreditVars` | `credit.image.*` (10) |

Render with `resolvePackDescription(pack, t)` and `resolvePackCredit(pack, t)`,
never `pack.description`/`pack.sourceCredit` directly — those are only the
fallback for packs with no key (custom packs, or a catalog published before
this change). `build-catalog.mjs` emits both the keys and the Portuguese
prose.

Credits carry attribution and trademark notices, so the key set is
deliberately fine-grained: an official Microsoft logo screen, a brand
graphic and packaging art each have their own key rather than sharing a
vague "official artwork" one. Adding a cover means picking the key that
actually describes the asset — don't reach for the closest existing one.

## Pack catalog

The `.wav` files don't live in the repo. They're in the **`sounddeck-packs`**
R2 bucket, and the app reads the base URL from `VITE_PACKS_BASE_URL` (the
committed `.env` only has this public URL — it's not a secret; `VITE_`
variables ship in the client bundle).

Authoring pipeline, run by hand and **outside the app**:

```
classic-scheme zips
  → scripts/build-catalog.mjs    # extracts, normalizes, generates catalog.json
  → scripts/upload-catalog.mjs   # uploads to R2 via wrangler
```

**None of this publishes on its own.** Changing `scripts/cover-images/`, the
`COVER_IMAGE_OVERRIDES`/`COVER_PHOTO_CREDITS` tables, or anything that
affects the catalog only takes effect after both commands above run —
whenever you touch something here, run both before considering the change
done. `build-catalog.mjs` only works with the local folder of original
`.zip` archives (`SOURCE_DIR`, currently `C:\Users\Lucas Diniz\Downloads\Nova pasta (2)`)
— if that folder doesn't exist in the current environment, **the full
pipeline can't run**, since it reprocesses the audio too.

Bucket layout, for anyone who needs to touch it directly:
`catalog.json` at the root; each pack under `packs/<id>/`, with the `.wav`
files and (if present) a `cover.jpg` inside. `packService`/`remoteCatalogService.ts`
resolve everything from those two conventions — no per-pack special-casing.

**Covers are published at the size they are shown.** `scripts/shrink-covers.mjs`
writes `cover-800.webp` next to each `cover.jpg` and points the catalog at it.
Run it last: `build-catalog.mjs` writes the large names back. The originals stay
in the bucket, because catalogs people have cached still name them.

If only a pack's **cover** changes (not the audio) and the local folder
isn't available, there's an equivalent shortcut without running the full
pipeline: download the published `catalog.json`, set `cover.imageUrl = "cover.jpg"`
and update `sourceCredit` only for the affected packs (same format
`build-catalog.mjs` would generate), upload the `cover.jpg`(s) to
`packs/<id>/cover.jpg` and the updated `catalog.json` via
`wrangler r2 object put ... --remote`. This is a shortcut, not the normal
path — it only covers cover/metadata, never swapping audio, and only
because the end result is identical to what the full pipeline would produce
(the override tables in `build-catalog.mjs` already get updated either way,
so running the full pipeline afterward doesn't undo anything). The same
isolation logic (diff packs before/after, make sure only the intended one
changed) applies to **adding** a whole new pack outside the pipeline — that's
how `win7` and `vista` (see below) were published.

The public bucket doesn't send `Cache-Control` on `catalog.json` or the
`.wav`/`.jpg` files — browsers apply heuristic caching based on
`Last-Modified`. After publishing something new, a `curl` always shows
fresh data; an already-open browser tab can keep showing the old version
until the cache expires or a forced reload (`cache: 'no-store'`) happens.
Not a bug — that's just how the bucket was already configured.

**The packs named after a Windows play what that Windows played**, event by
event. `scripts/default-schemes.mjs` holds those tables, read from Microsoft's
own setup files, and rewrites the published catalog from them; run it instead of
trusting `build-catalog.mjs` for those packs, which only guesses from file names.
Between August and December 2026 "Windows 98" carried the sounds of the desktop
*theme* of that name (now `win98-plus`), because the two were taken for the same
thing. `silent` lists the moments a Windows went through without a sound. A
published file is never replaced by another under the same name: the app keeps
what it downloaded.

On audio licensing: the classic schemes come from public fan archives
(`lelegofrog.github.io`). The site is explicit that audio files are not
redistributed by Microsoft (`packs.note` on the site) — that remains true,
keep that line. `win95`, `win98` and `win98-plus` come from
Windows 95 and 98 discs on archive.org. Two more deviate: `win7` and `vista`
(plain, theme-less schemes — something `lelegofrog` didn't have) come from
archive.org items that preserve the `Media` folder of real Windows 7 and
Vista installs. Published as a one-off exception straight to R2, outside
the normal pipeline — see the note in `scripts/build-catalog.mjs` about the
risk of a full rerun silently overwriting `catalog.json` and dropping both.

On covers, the **default** rule is: free-licensed or original images only,
never a trademarked logo or wallpaper — that's what `scripts/build-catalog.mjs`
does for the Plus! packs (95 and XP) and the named Vista themes
(Glass/Pearl/Tinker), 11 in total. There is a **deliberate exception**, by
the author's explicit decision, that today covers the whole Windows
7/8/10/98/XP/Vista set (18 packs): `xp-real`, `win10`, `win98`, `win8`,
`win7-delta` and `vista` use Microsoft's official logo/splash art directly;
every other `win7-*` — including `win7-heritage`, the author's own personal
photo — has the Windows 7 logo composited on top. All of this is documented
in `COVER_PHOTO_CREDITS` in the script itself, without hiding that it's
Microsoft material. Don't generalize this exception to the named Vista
themes, to Plus!, or to new packs without confirming again — there's no
logo asset for those sub-brands today.

## Making a pack (local-only)

`src/features/maker/` is the same board as an open pack, starting empty, with the
cartridge being made in the place of the machine: a name, a colour and a sticker
(`cover.sticker`). A square takes a sound from any pack, or a `.wav` from the PC,
picked or dropped on it. Saved to `localStorage` (`customPackService.ts`), nothing
is uploaded. `packService.listPacks()` puts these packs before the catalog.

- **Everything is a draft until it is saved.** `useMaker` writes each change to
  `sounddeck.makerDrafts`, so closing the window loses nothing, and the shelves
  show the pack left halfway.
- **A sound borrowed from another pack** keeps `sourcePackId`, and is downloaded
  from that pack's folder when the new one is applied.
- **The dice and "fill with a pack" never touch a square the person chose.**
- Packs saved by versions up to 0.6.1 have no sticker and may lack squares; both
  have to keep working.

An assignment keeps **both** `fileName` (for display) and `filePath` (the
absolute path the native dialog returned). `filePath` is what makes a custom
pack appliable at all: saving and applying copy that file to `packs\custom\` and point
Windows at the copy, so tidying up the Downloads folder doesn't silence an event
weeks later. Every sound we write living under `packs\` is also what lets
backups and the uninstallers tell our sounds from the person's own. Catalog
packs have no `filePath` and resolve their audio by downloading at apply time
instead.

Windows says nothing when it can't play a file, so `sound_file.rs` checks the
content, not the extension, when a file is picked and again before anything is
written. Errors cross the boundary as `{ code, detail }`; `appError.ts` turns
the code into a translated sentence.

## Onboarding and update check

`src/features/onboarding/` covers three launch-time behaviours, all keyed off
`localStorage`:

- **First run** — `useFirstRun` shows a 4-step tour when no version marker
  exists. The decision is made **once, at module load**, not in an effect:
  making it writes the marker, so a second invocation (StrictMode, or any
  remount) would read back what the first wrote and conclude there's nothing
  to show.
- **After an upgrade** — the same hook shows "what's new" when the marker is
  older than the running build.
- **New version** — `useUpdateCheck` compares the running version against the
  newest GitHub release and shows a banner (`UpdateNotice`) with what changed
  and a link to the site's download page. Closing it is remembered for that
  version and leaves a small icon in the header. Settings can turn the check
  off, and then the app never talks to GitHub at all.

**The app never downloads or installs an update**, and there is no update
signing key. That is a decision waiting for the author, not an oversight.

GitHub is asked **at most once a day** (`releaseService.ts`), whatever it
answers; only a failure to reach it is forgotten, so the next launch tries
again. An upgraded app asks once more, because the list it had can't include
its own notes. What an answer means — drafts, pre-releases, garbage, versions
out of order — is decided in `releases.ts`, which imports nothing and is
covered by `npm test`.

Release notes are **not** duplicated in the app. The banner, the dialog and the
landing page read the GitHub release body, so the notes are written once,
when publishing the release. They're English-only for that reason, even
though the rest of the UI is translated.

## Site (`site/`)

The Chimer site: Vite + React + Tailwind, **prerendered to static HTML** — one
file per language per page. It replaced the old static generator, which has been removed.

```bash
npm run dev --prefix site          # local, port 5173
npm run build --prefix site        # client -> SSR -> prerender, into site/dist
npm run build:packs --prefix site  # refresh the catalog data
cd site && npx wrangler deploy     # publishes; see the warning below
```

`npm run build` is three passes: a normal client build, an SSR build of
`src/entry-server.tsx`, then `scripts/prerender.mjs`, which renders every
(language, page) pair with `renderToString` and writes it into the client's
`index.html` shell. The client hydrates that markup instead of replacing it.

**Why prerendered and not a plain SPA.** The site must serve translated HTML at
a real URL per language. A JavaScript switcher got only the default language
indexed once already; rendering the content client-side would repeat that,
because the served file would be an empty `<div id="root">`. If you change the
routing or the entry points, verify the built HTML still contains the copy —
`grep` the headline out of `dist/pt/index.html`.

- **Languages:** English at the root, the rest under `/pt/`, `/es/`, `/de/`,
  `/fr/`. Add one by dropping a `src/i18n/<code>.json` with the same keys and
  adding the code to `LANGS` in `src/i18n.ts`.
- **The guides** (`src/pages/Guides.tsx`) answer what people type into a search box,
  so their address changes with the language (`path` in `routes.ts`; build links with
  `hrefTo`). Each one shows the way without Chimer and says what can't be done: the
  startup sound of Windows 11 is a resource inside `imageres.dll`, not an event, and
  Chimer doesn't change it. They never tell anyone to skip a security warning.
- **The home page opens with a building** (`src/scenes/tower/`), drawn in pixels
  on a canvas. Every floor has the same person, the same PC and **today's
  Windows** on its screen; what changes is the sound, and what is lying around
  from that year. Never draw an old Windows on those screens: people read it as
  a program that installs one. The words, the lift buttons and the floors are
  real elements in the served HTML; the canvas is only the drawing.
- **The band** (`src/band/`) are the alerts of Windows as people. They answer the
  questions and close the page.
- **The film** in "Make your own pack" is the program itself, one per language:
  `public/img/build-<lang>.webm` (AV1), `.mp4` and the photo that holds its place.
  It is fetched whole when it is about to be seen (Workers' static assets don't
  answer range requests, and Safari won't play without them). Record it again
  when the maker changes.
- **One sound at a time**: anything that plays calls `takeTurn` (`oneSound.ts`).
  Which file each floor plays comes from `npm run build:sounds`, which reads the
  published catalog; run it after changing the sounds of a Windows.
- **Colours, letter, cartridges and icon are the program's** (`DESIGN.md`). The photos
  of it in `public/img/program-<lang>.*` change together with a release, and so
  do the cards a pasted link shows, `public/img/card-<lang>.jpg`. Just replace the file:
  the page asks for it by a name with its hash, which `public/_redirects` answers.
  The README shows it too: `.github/readme/library.png` and `swap.gif`.
- **Strings** live in `site/src/i18n/*.json`. English is the source of truth —
  `TranslationKey` derives from it, so an unknown key is a type error. The
  privacy, download, changelog and 404 copy was reused verbatim from
  the old static generator before it was removed; don't re-author it.
- **Pack data** is generated into `src/packs.generated.ts` at build time from
  the published catalog, never fetched at runtime: the pack list belongs in the
  served HTML, and the bucket sends no `Cache-Control`. Re-run `build:packs`
  after publishing catalog changes.
  It also writes the covers the page serves, small, into `public/img/covers/`.
- **The download button** is a plain link to a file name that never changes
  (see "Release"), so it works without JavaScript and without the GitHub API.
- **Release data** (version, date, notes, the `.msi`, and the download count: the
  `.exe` and `.msi` of every published release) is fetched client-side, because it
  changes without a rebuild, and is left out when GitHub doesn't answer. No version
  number or count is hardcoded. The count's line keeps its height while empty.
- **The installer isn't signed**, and every download button says so, along with
  what to do about the warning Windows shows. Remove `dl.unsigned` only when it is.
- **Cloudflare adds a visit counter to every page** on the live domain (Web
  Analytics, switched on in its dashboard). It is in no file here and doesn't
  show up locally. The privacy page says what it keeps, from Cloudflare's own
  documentation: change both together.
- **`sounddeck.lucashdo.com`** was the site's address. `worker.js` sends each of its pages to
  the same page of `chimer.lucashdo.com`; keep the domain attached: old links and
  the installers up to v0.4.0 have it.
- `prerender.mjs` also emits `sitemap.xml`, `robots.txt` and a root `404.html`,
  plus the per-page `<title>`, description, canonical, hreflang, Open Graph and
  Twitter tags, and a `SoftwareApplication` JSON-LD block on each language's
  home page. **Social tags belong there, not in `index.html`** — hardcoding
  them shipped the English home page's card on all 25 pages, with an `og:image`
  relative URL that no crawler resolves.
- **`public/img/` and `dist/assets/` are separate on purpose.** `assets/` holds
  only Vite's content-hashed output, so `public/_headers` can mark it
  `immutable` for a year without ever pinning stale bytes; hand-authored images
  live under `img/` with stable names and a one-week TTL. Putting an
  unhashed file back into `assets/` would make it uncacheable-forever by
  mistake.
- `prerender.mjs` puts the stylesheet inside each page: a phone had to ask the
  server once more before it could paint anything.

`wrangler deploy` publishes straight to the live domain — there is no staging
environment, so build and check `dist/` first.

## Release

Pushing a `v*.*.*` tag triggers [.github/workflows/release.yml](.github/workflows/release.yml):
GitHub Actions builds on `windows-latest` and creates a **draft** release — you
need to publish it by hand on GitHub. It stops right away if the tag and the
version numbers below disagree, and before anything is uploaded if Microsoft
Defender reports an installer ([defender.ps1](.github/scripts/defender.ps1)).
That scan passing isn't a promise: Defender's guesses about unsigned files
change by the hour and from PC to PC. Never change the program only to make a
report go away, and never tell anyone to turn their antivirus off.

Every release also carries **`Chimer-setup.exe`**, the same bytes as the
numbered installer. The site's download button is a plain link to
`releases/latest/download/Chimer-setup.exe`, so a release without that file
breaks the button the moment it is published. The workflow uploads it, compares
both by size and SHA-256, and fails if either is missing. Never publish a
release made by hand without it.

The version lives in **three places** and they must match:
`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`.
`src-tauri/Cargo.lock` carries it too and won't update itself — patch its
`[[package]] name = "chimer"` entry, or the next build silently rewrites
the lockfile.

**Write the release notes before publishing the draft.** The workflow only
fills in a placeholder. Those notes are the changelog: the landing page and
the app's "what's new" dialog both render the release body, one bullet per
line, straight from the GitHub API. Plain lines only — a `##` heading would
render as a literal bullet.

After publishing, the site's download and changelog pages pull the release
from the GitHub API at runtime — nothing to rebuild or redeploy.

### winget

Manifests under `winget/<version>/`, identifier `LucasHenriqueDiniz.Chimer`.
It isn't on winget yet: 0.7.1 was sent as microsoft/winget-pkgs#517735. The ones
before it passed validation and were closed because Microsoft's contributor agreement
hadn't been accepted. Only the author can accept it, and a request is only opened when
they ask. `winget install --manifest` stops at SmartScreen while the installer isn't
signed; that is Windows doing its job, so don't work around it.
Only the **current** release's folder is kept — winget doesn't need every
past version tracked, just the one that should install today. For every new
release: delete the previous version's folder, copy the manifest as a new
`winget/<version>/`, update the version, URLs, `ReleaseDate` and the
installers' **SHA256**, validate, and open a PR against
`microsoft/winget-pkgs` — closing the previous version's PR first if it's
still open (one active submission at a time, not one per release).

```bash
winget validate --manifest winget/<version>
```

## Conventions

- **Commits in English**, imperative, explaining why and not just what.
- **Docs prose is in English too** (`README.md`, `DESIGN.md`, this file) —
  code comments are also English. Keep both English; there's no PT/EN split
  anymore.
- Comments explain **why**, not what. The comments in `windows_sound.rs` are
  the standard to follow.
- Default branch: `master`.

## Current state

Active development.

The app UI **has real i18n** (5 languages — see "App i18n" above).

The MSI's `UpgradeCode` is **pinned** in `tauri.conf.json`
(`bundle.windows.wix.upgradeCode`). Don't change this GUID: it's what makes
Windows recognize a new version as an upgrade of the previous one instead of
installing both side by side. It was read from the already-distributed
0.1.0 MSI.
