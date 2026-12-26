<img src="brand/chimer.svg" alt="" width="96" height="96">

# Chimer

Windows 10/11 sound scheme manager. Pick a pack, preview it, apply it —
no need to touch Control Panel — with an automatic backup of the current
scheme before any change.

Built with Tauri 2, React 19 and TypeScript.

**[chimer.lucashdo.com](https://chimer.lucashdo.com)** · [Download](https://chimer.lucashdo.com/download) · [Changelog](https://chimer.lucashdo.com/changelog)

<img src=".github/readme/library.png" alt="Chimer open on its library: rows of sound packs drawn as cartridges, from Windows 95 to Windows 10, with Windows XP in use" width="100%">

## What it does

- **Sound packs** — browse a catalog of sound schemes and apply one with a click.
- **Preview before applying** — listen to each event (startup, recycle bin, error, notification) before committing.
- **Backup and restore** — the current scheme is saved before every apply; go back to it whenever you want.
- **Swap any sound** — take one from another pack, use a `.wav` of yours, or silence it.
- **Make your own pack** — mix sounds of any Windows with your files, give it a cover; nothing is uploaded.
- **100% local** — files live on your machine; no account, no telemetry, no upload.

<img src=".github/readme/swap.gif" alt="Putting the Windows XP sounds in Windows with one click, and going back to the sounds from before with another" width="100%">

The catalog has 32 packs: the default sounds of Windows 95, 98, XP, Vista, 7, 8
and 10, the thirteen Windows 7 bonus themes, the Vista Glass, Pearl and Tinker
themes, and the Microsoft Plus! packs. All of it is audio from the original
schemes.

## Installation

Requires Windows 10 version 1809 or later, or Windows 11. No administrator
privileges needed, no extra runtime: the app uses the WebView2 already
present on the system.

[Download the installer](https://github.com/LucasHenriqueDiniz/chimer/releases/latest/download/Chimer-setup.exe),
or choose one on the [releases page](https://github.com/LucasHenriqueDiniz/chimer/releases/latest).
It isn't signed yet, so Windows may show a blue warning: choose **More info**,
then **Run anyway**.

## How it works

The app writes directly to the Windows registry's sound-scheme keys
(`src-tauri/src/windows_sound.rs`), under `HKCU\AppEvents\Schemes\Apps`, and
keeps the `.wav` files in a per-pack managed folder. The backup
(`src-tauri/src/backups.rs`) serializes the current scheme before any write, so
applying a pack is always reversible.

No system file is modified, no DLL is replaced, and nothing is written
outside the user's own registry hive — the same place the official Control
Panel uses.

## Network and privacy

The app connects to two places, and only to fetch:

- its own catalog, for the list of packs, their covers and their sounds;
- `api.github.com`, once a day at most, to ask which version is the latest. If
  there is a newer one it shows a notice with a link to the download page. It
  never downloads or installs an update by itself, and the check can be turned
  off in Settings.

There is no account, no telemetry and no identifier. The content security
policy in `src-tauri/tauri.conf.json` allows no other address.

## Development

```bash
npm install
npm run tauri dev
```

Production build:

```bash
npm run tauri build
```

See [AGENTS.md](AGENTS.md) for the detailed architecture and [DESIGN.md](DESIGN.md)
for the design contract. (`CLAUDE.md` exists only as a one-line import, so
Claude Code reads the same file too.)

## Structure

```txt
src/
  features/
    shelves/       # the library of packs
    board/         # a pack open: hearing and swapping its sounds
    maker/         # making a pack
    saved/         # the schemes saved before each change
    apply-pack/    # putting a pack in Windows
  services/tauri/  # bridge to the Rust backend
src-tauri/src/
  windows_sound.rs # sound registry read/write
  pack_download.rs # pack download and extraction
site/              # the website: React, prerendered per language (Cloudflare)
winget/            # per-version winget manifests
scripts/
  build-catalog.mjs # catalog authoring tool (not shipped in the app)
```

## Credits

Classic scheme audio files come from public fan archives, such as
[lelegofrog.github.io/wav.html](https://lelegofrog.github.io/wav.html), plus
a couple of items on [archive.org](https://archive.org) preserving real
Windows installs (see [AGENTS.md](AGENTS.md) for details). Chimer is not
affiliated with Microsoft. Windows is a trademark of Microsoft.

## License

[MIT](LICENSE).

## Status

Active development. See the [releases](https://github.com/LucasHenriqueDiniz/chimer/releases)
for what changed in each version.

The app is called Chimer as of v0.4.0; it shipped as SoundDeck up to v0.3.1.
The domain, the bundle identifier and the localStorage keys deliberately still
carry the old name — see AGENTS.md for why.
