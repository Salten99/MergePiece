# Merge Piece — Godot 4.3 port

> **FROZEN (2026-12-18): reference only, do not patch.** This port is a
> snapshot from 2026-12-10. The web build (`MergePiece/`) has moved on: new
> screen flow, autosave, 8x10 board, new avatar data. Known problems here
> (from the 2026-12-17 audit) are left as they are on purpose: the save is
> not written safely, there is no autosave, a save missing newer fields can
> crash it, and there are no tests. When the web loop is proven, port again
> from `docs/screen-flow.md` and the web data; use this folder only to look
> up how something was done in Godot.

This is a full conversion of the `mergepiece_prototype.html` browser prototype
into a real Godot 4.3 project, built for a portrait phone target (1080x1920
design canvas). Every piece of game logic, data, and real art from the
original has been ported; nothing was left as a stub except where the
original itself had no content to port (see "Known gaps" below).

## Opening it

1. Install Godot **4.3** (the version this was built/validated against —
   later 4.x versions should also work, but 4.3 is confirmed).
2. Open Godot, "Import", point it at this folder's `project.godot`.
3. First open will take a few seconds to import the ~30 PNG assets (this
   project intentionally doesn't ship the `.godot/` cache — Godot rebuilds
   it automatically on first open, which is normal for any Godot project).
4. Press Play. It boots straight into the Character screen, same as the
   HTML prototype's fresh-start default.

To export to a phone, install the Android/iOS export templates via Godot's
Editor > Manage Export Templates, then Project > Export. iOS export still
requires a Mac with Xcode to produce the final build, same as any Godot (or
any native) iOS app.

## Architecture

Every original `js/*.js` file maps to one GDScript autoload (singleton),
registered in `project.godot`'s `[autoload]` section in dependency order.
The full original-file-to-Godot-file mapping, naming conventions, and the
touch-input adaptation (HTML drag-and-drop → tap-to-select/tap-to-target on
the Merge Deck) are documented in the code comments of the relevant files —
`scripts/ui/merge_board.gd`'s header comment explains the input change,
`scripts/core/game_state.gd` documents the save-data shape, etc.

In short:
- `scripts/core/` — `GameState` (the save-data dictionary + helpers),
  `Actions` (every merge/spawn/ship/unlock/fruit game action), `ThemeData`
  (the track/class/tier config), `Toast` (the notification popup).
- `scripts/data/` — one autoload per game system: avatar, combat, crew,
  flag, fruit, items, ship, shop, world map.
- `scripts/ui/` + `scenes/` — one scene per screen (Merge Deck, Crew, Ship,
  Shop, Fleet, Home Island, Galley, Logbook, World Map, Character, Info),
  plus `Main.tscn` as the root shell (header, tab bar, navigation).
- `theme/` — `Palette` (every color from the original CSS, as GDScript
  `Color` constants) and a base `Theme` resource.
- `assets/` — every real PNG from the original project, same folder
  structure (avatar/, character/, crew_room/, environment/, items/, ship/,
  worldmap/).

Every screen adds itself to a `"refreshable"` group; any state-changing
Action calls `get_tree().call_group("refreshable", "refresh")` instead of
the original's single global `renderAll()` — this is the one structural
change from a literal line-by-line port, needed because Godot has no DOM to
blindly re-render.

## Known gaps (inherited from the source project, not introduced here)

- **`assets/islands/` has no art yet** — same as the live HTML prototype;
  island scenes fall back to a plain placeholder panel until that art
  exists. Drop in PNGs matching `WorldmapData.island_scene_filename()`'s
  naming and they'll start rendering automatically.
- **Fleet, Home Island, and Galley tabs are built but locked** in the tab
  bar, exactly matching the source's current design (they're meant to
  unlock later in development). All three screens work correctly if you
  temporarily flip their `locked` flag in `scripts/ui/main.gd`'s tab list.
- **No bundled custom fonts.** The original uses Google Fonts (Fraunces,
  Inter, JetBrains Mono) which couldn't be downloaded in the sandbox this
  was built in. The project currently uses Godot's built-in default font.
  To restore the original typography: download those three font families,
  drop the `.ttf` files in a new `theme/fonts/` folder, and point
  `theme/main_theme.tres`'s font properties at them.
- A few currently-inert features from the source (the eye-color recolor
  path, hair unlock gates that are commented-out rather than real in the
  original data, the hat/outfit art layers hidden behind
  `WARDROBE_LAYERS_ENABLED = false`) were carried over in the same inert
  state, per instructions, rather than "fixed" during the port.

## Validation performed

This was built file-by-file by a team of specialized passes, then assembled
and checked against a real Godot 4.3 headless binary: the project boots
cleanly with zero script errors, and a scripted smoke test exercised every
screen plus deeper flows (merging a tile to max tier and cashing it in, the
treasure/ledger-pages special case, installing all 10 ship parts and
launching a ship, painting the flag and recompositing the ship scene texture,
opening the wardrobe popup, shop purchases, world-map island generation and
travel, a full island boss fight, offering a Magic Fruit to a crew member,
and a save/load round trip) with no runtime errors. It has not been tested
inside the actual Godot editor GUI or on a real phone — that's the natural
next step now that it's in your hands.
