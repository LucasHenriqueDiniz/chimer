# Chimer — Design

A box of sounds. Every pack is a **cartridge** on a shelf. Your Windows is the
**machine** on the left that takes one cartridge at a time. A cartridge opened is
a **board of 28 squares**, one per sound, and pressing a square plays it.

Everything on screen comes from that picture. Before adding something, ask what
it would be in the box: a saved scheme is a tape, the way back is the eject
button, no internet is a pulled plug. If it has no place in the picture, it
probably belongs in Settings.

Colours, sizes and radii are tokens in [src/styles/tokens.css](src/styles/tokens.css).
Components use the tokens. If a value isn't there, add it there.

## The rules

1. **Colour means something.** A coloured square has a sound of the pack in it. A
   square left to Windows is a dent in the background. Don't colour for decoration.
2. **What is in Windows, and the way back, never leave the screen.** The machine
   (`Deck`) stays while you look around. Only the pack being made, or the list of
   sounds for a square, takes its place.
3. **One red button per screen.** It is what the screen is for ("Put it in
   Windows"). Yellow is the way back or the next step on something dark.
4. **Undo instead of "are you sure?".** Putting, going back, deleting, rolling the
   dice: all happen at once and offer the way back in the notice.
5. **Words are few and common.** Say what happened, in the order the person cares.
   No jargon, no "please", no exclamation. A technical detail goes behind "Details".
6. **Nothing is blank.** Loading has skeletons in the shape of what is coming. A
   screen with nothing to list has a drawing and says why (`Scene`).

## Colour

| Token | Value | For |
|---|---|---|
| `--ink` | `#221436` | text, the machine, dialogs |
| `--cream` | `#fff3dc` | panels, text on ink |
| `--sun` | `#ffc94d` | the room in light mode, the yellow buttons |
| `--red` | `#c9301c` | the one red button, errors |
| `--green` | `#1f7a38` | it is in Windows |
| `--violet` | `#6a35e0` | the person's own sounds |

Squares take the colour of their kind: `--system` red, `--notifications` pink,
`--devices` blue, `--power` green, `--explorer` teal, `--session` violet. Each has
a `-deep` partner for the edge underneath.

In dark mode only the room changes (`--bg`, `--panel`, `--hollow`, `--deck`). The
squares and the cartridges keep their colours.

Text needs **4.5:1**. White on the squares measures between 4.7 and 6.6, ink on
`--sun` 11, cream on ink 15. There is no room to lighten a square.

## Type

**Rubik**, bundled in `src/assets/fonts` (nothing is fetched). 800 for names and
titles, 700 for buttons, 400 to 600 for the rest. Nothing below 13px, but for the names on the squares of the smallest window (12.5px). Titles are
set tight.

## Shape

- Things you press are **solid**: a flat face over a darker edge 5 to 8px tall, and
  they go down when pressed. No thin outlines, no blurred shadows on buttons.
- Corners are round: 10 to 14px on controls, 18 to 28px on panels.
- At least 46px to press (`--touch`), 40px in the window bar.
- Focus is a thick outline in the text colour. Never remove it.

## Size of the window

1000 × 640 is the smallest and has to work in German and French, the longest of
the five languages. Below 1150px the cartridge beside a title and the icons in
the maker's header go away; words stay. From 1700 × 940 the whole interface is
drawn bigger (`zoom` in `AppShell.module.css`), so a big screen gets bigger
things instead of the same ones further apart.

## Motion

Things move because something happened: a cartridge drops into the machine, a
square jumps while it plays, the plug tries to reach the socket. `--bounce` is for
things that land. `prefers-reduced-motion` turns it all off, in `base.css`.

## Drawings

Icons and scenes are SVG in the code, in flat colours from the tokens, with thick
strokes. A square's drawing is chosen by its event in `Glyph.tsx`. The stickers a
person can put on a cartridge are in `Sticker.tsx`.

## The mark

A note whose head is a lit window: four panes in one warm yellow, on the violet
of the tokens. Never four colours, and never the panes without the note: that is
Microsoft's flag.

[scripts/build-icon.mjs](scripts/build-icon.mjs) draws it and writes every file
that carries it, so change it there and run it. It draws each size again instead
of shrinking one: at 16 pixels a bar of the window that falls between two pixels
turns the head into a smudge. `brand/` has the drawings to use elsewhere, and one
of a single colour for light and for dark backgrounds. The photographs, the film
and the link cards of the site show the mark too, and are made again by hand.
