# Handoff: pixel-art pass and character customizer (2026-12-10)

## Where things stand
- **One pixel grid for the whole game:** 360×640 base screen, scaled ×3 to 1080×1920, crisp pixels. The rules are in `art/ART_BIBLE.md`.
- **Characters use realistic proportions.** The base model is the **GandalfHardcore** pack in `pixel ref/`. It replaces the earlier chibi 48×72 prototype (its generator `tools/sprites/avatar.py` was deleted 2026-12-17).
- **Merge icons:** all 39 redrawn at 24×24 in `art/generated/items/` (made by `tools/sprites/icons.py`). They are **not yet copied into the game.**
- **Nothing is wired into the game yet.** The web prototype and the Godot port still use the old art and resolution.
- **Git:** branch `main`. Nothing from this session is committed; `.gitignore` is modified and `tools/` is untracked.

## Licence: important
The GandalfHardcore licence allows commercial games and edits. It forbids redistribution, repackaging, AI training, game tools, NFTs and print.
- `pixel ref/` is git-ignored. `art/` was already git-ignored, so `art/vendor/` (the extracted copy) is too.
- Never commit, publish or share vendor art: no public repo, no published artifact.
- Shipping it inside the game build is fine.

## Base model facts
| Item | Detail |
|---|---|
| Sheets | 800×448 per layer = 10 frames × 7 rows of 80×64 frames. Rows: idle, walk, run, jump, fall, use, death |
| Figure | About 44px tall, about 6.5 heads, 3/4 view facing right. Head occupies rows 21–31 of the idle frame |
| Skin | 4-shade ramp, palette-swapped from tone 1 `#fef0e4 #f3d0c4 #dea99f #b86a6a`. The 5 stock tones are clean 1:1 swaps |
| Hair | 4-shade ramp keyed to black `#0a0b08 #171514 #232220 #383633`. Any ramp recolours it |
| Layer order | body → bottom → top → feet → hair → hat |

## Tools (`tools/sprites/`)
- **`vendor_gandalf.py`:** rebuilds `art/vendor/gh/` from the zips: bodies, hair, hats, clothing, `manifest.json`, and the lab page. Rerun it after changing `customizer.html`, or copy that file to `art/vendor/gh/index.html`.
  - **Hair** is one shared list, **Hair 1–16**, on both bodies. The female head sits 1–2px off the male head, and the offset changes per frame. `head_offsets()` measures that shift for every frame (heads overlap about 98%), and each style is saved shifted to fit the other body. Hair 4 and Hair 6 include beards. Three styles have fixed colours: the original Fancy, Queen and Shield Maiden hair.
  - **Hats and clothing** are still per sex: 23 male and 20 female hats; 26 male and 68 female clothing pieces.
- **`customizer.html`:** the lab page.
  - Options: Male/Female, 6 body types, 5 skins, Hair 1–16, 10 hair colours (5 stock plus white, blue, green, pink, orange), and hat, top, bottom and feet slots.
  - It plays every animation row and shows a ×2 customizer view and a ×1 in-game view.
  - Run it with the `customizer-lab` entry in `.claude/launch.json`. That now starts `tools/sprites/lab_server.py`, a local Python server: port 8139, or the `PORT` the launcher gives. It serves `art/vendor/gh` and accepts saves only for touch-up files.
- **`editor.html`:** the sprite touch-up editor, at `/editor.html` on the lab server (linked from the lab).
  - Pick a sex, body type, animation row and frame, and paint the body's touch-up layer at 10×.
  - Tools: Pencil (B); Undo pixel (E), which removes your edit; Erase body (X), which paints magenta and turns the body pixel transparent; Pick (I, or right-click).
  - Palette: the skin ramp, ink, and every colour in the current frame.
  - Also: grid, onion skin, zoom up to 800% (+ / − / 0, Ctrl+scroll at the cursor, middle-drag to pan), marks on edited pixels, hold Space to see the frame without edits, copy/paste/clear a frame, undo/redo (Ctrl+Z / Ctrl+Y), and Save (Ctrl+S) straight to `types/*_touchup.png`.
  - A live preview plays the row in any skin tone, optionally with a sample outfit.
- **`body_types.py`:** body types, **wired into the build and the lab**: Standard, Short, Slim, Broad, Heavy and Muscular.
  - Method: a per-pixel remap measured from the body sheet, frame by frame, and applied identically to every layer (body, clothes, hair, hats), so every item fits with no per-item work. Only outline-free columns are copied, so no lines get thicker; width added behind the body's centre grows left and width in front grows right, so edges stay smooth.
    - Short / Slim: 6 of the 43 rows (about 15%) removed / added, spread evenly over torso, arms and legs (rows 14, 20, 25, 29, 32, 39 below the head top), so the proportions stay the same. Both also have a chest 2 of about 13 columns narrower (~15%, `SLIM_CHEST`), easing back in at the shoulders and waist. Slim is the old Tall; Small was removed.
    - Broad: +2 torso, thicker neck, arms and legs (+1 each).
    - Heavy: a torso 1 row shorter than Standard (row 20 removed), a rounded belly and back, a thicker neck and chin, arms +2 at the upper arm tapering to +1, legs +2 at the thigh tapering to +1.
    - Muscular: a torso 1 row shorter than Standard (row 20 removed), a V-shaped chest and shoulders, with neck, biceps, forearms, thighs and calves each grown in proportion to the chest. Lying death frames thicken upward off the floor instead.
  - Output: `art/vendor/gh/types/<sex>_<type>.png`, one 800×448 map per sex and type (R = source x, G = source y, A = filled; about 50 KB for all of them), plus a `body_types` list in `manifest.json`. `warp()` in `customizer.html` applies a map in a few lines; Godot can do the same.
  - **Touch-ups:** every type, Standard included, has `types/<sex>_<type>_touchup.png`. It is drawn over the warped body, before the skin swap, in the master skin ramp. Magenta `#ff00ff` pixels erase the body pixel under them; `apply_touchup()` in Python and the lab both handle this, and the game must too. The build writes a generated first pass (belly fold, chest line) **only when the file is missing**, so hand edits survive rebuilds. The first pass is subtle. If a type's spec changes, its touch-ups no longer line up: delete them and rebuild (hand edits then have to be redone).
  - Run `py body_types.py --build` (`vendor_gandalf.py` also calls it). `py body_types.py <out.png> "r,c;r,c" Heavy,Muscular` writes a study sheet.
  - Checked: every frame of all 7 rows for every type, both sexes, dressed. Standard is pixel-identical to the source, and the lab output matches Python pixel for pixel.
  - Known rough spots: a flat shadow patch on Heavy male's belly; long forearm outlines across the belly in the run row; a few stray dark pixels on Heavy female's run frames. These are jobs for the hand touch-up layer.
- **`pixelkit.py`, `icons.py`, `preview.py`, `build_gallery.py`, `gallery_template.html`:** the icon kit and the review gallery.
- **`mannequin.py`:** a rough height study (`art/studies/height_study.png`).

## General pixel editor (`tools/pixel_editor/`)
- For any pixel art and animation, not just body touch-ups. Run the `pixel-editor` entry in `.claude/launch.json` (`py tools/pixel_editor/server.py [port] [folder]`, port 8141). It opens and saves any PNG inside the project folder (or the folder given), on 127.0.0.1 only; writes are PNG-only and can't leave that folder.
- Sheets are grids of frames: each row is one animation, and a row's frame count is its last non-empty frame. New (frame size, frames, rows), Open (server file list with a filter, a file from your computer, or drag and drop; you set the frame size), Save, Save as (new folders are created), Download PNG. It reopens the last file on start.
- Tools: Pencil B (Shift+click for a line), Eraser E, Fill F, Line L, Rectangle R, Pick I or right-click, Mirror M. A palette is saved in the browser, and the sheet's own colours are listed.
- Frames: add, duplicate, delete, move, copy/paste (Ctrl+C / Ctrl+V), clear, flip. Rows: add, duplicate, delete, move. Undo/redo covers all of it.
- View: zoom 100–6400% (+ − 0, Ctrl+scroll, middle-drag pan), grid with an 8 px guide, onion skin (previous, or previous and next), and an animated preview with fps and size settings.
- Save new art under `art/work/` (git-ignored) or a game folder. Vendor sheets can be opened locally, but the licence rules above still apply to anything made from them.

## Review gallery
- Published artifact "Merge Piece art review": https://claude.ai/artifact/Jf2gxZQiUSboAbkPtG9Gtq (slug `8efaa94c-3d81-4d0a-825b-e52d6eef05ea`, private).
- Notes are stored in its db collection `notes`, which was empty at last check.
- It shows the 24px icons and the **old chibi prototype** (now outdated). It must not get vendor art.

## Screen flow
- **`docs/screen-flow.md` is the source of truth** for the screens and how they connect, and both the web version and Godot build from it. It defines 4 places (Deck, Sea, Crew, Ship), a Captain sheet, a single Back stack, badges, how items leave the board, the 360×640–800 scaling rules, autosave, and a file-by-file web migration checklist.
- It comes from the 2026-12-11 layout council: `council/council-report-2026-12-11-1206.html`.
- **Web: built (2026-12-11).** The game is a 360-wide portrait frame, 640–800 tall, at a whole-number zoom (`fitFrame()` in `js/render-shell.js`). Navigation lives in `NAV` and `renderAll()` (render-shell.js and render-worldmap.js), and the game autosaves (state.js). The board is 8 × 10 tiles of 44 px (council 2026-12-15).
  - Sheets: Captain, Wardrobe, Port, Island, Crew member.
  - New players start with two mergeable pairs on the board and three tips.
  - Item icons: 11 classes have per-tier art (`icon_<track>_<class>_<tier>.png`). Every class also has its 24×24 pixel icon (`icon_<track>_<class>.png`, copied from `art/generated/items/`) as the fallback, drawn at 24 px with the `px` class. The per-tier lookup still 404s first for the other 29 classes; that's expected.
- **Godot: not started.** Port the `NAV` table and the Back order, not the DOM. `MergePieceGodot/` is **frozen as a reference** (2026-12-18): don't patch it; port again from `docs/screen-flow.md` and the web data.

## Playtest mode (from the 2026-12-11 game-dev council)
- The council's verdict (`council/council-report-2026-12-11-1331.html`): before any more art or porting, prove the merge → order loop is fun on web, against a pass line written before playing. Then port to Godot once.
- Turn it on with `mergepiece_prototype.html?playtest` (it stays on until `?playtest=off`). Code: `js/playtest.js`, which wraps the game's actions and keeps its own log in `localStorage` (`mergepiece_playtest_log`), separate from the save.
- First it asks for the pass line (an order at least every N min, at most N board jams per 30 min) and optionally starts a new game, backing the save up to `mergepiece_save_v1_backup_<time>` first. A timer pill sits on the rope under the HUD with a 😴 Bored button. At 30:00 the report opens and asks whether you still want to play.
- The report gives pass/fail per line, orders with the wait before each, jams, bored taps and boss results, plus Copy log and Download (JSON).
- To play on a phone: run the `mergepiece` launch entry, then open `http://<this PC's LAN IP>:8137/mergepiece_prototype.html?playtest` on the same Wi-Fi.

## Decisions
1. Heavy and Muscular ship as generated sizes plus hand touch-ups (decided 2026-12-10). Tops need no per-item fixes, because the warp moves every layer the same way.

## Next steps
1. Hand touch-ups: in Aseprite, paint over the `types/*_touchup.png` files (master skin ramp only, light from the top-left), starting with the rough spots listed under `body_types.py`.
2. Draw pirate pieces on the base in its style: tricorn, bandana, coat, vest, sash, boots. Use the 80×64 frames, ink `#13131c`, 3–4 shade ramps and light from the top-left, and cover every animation row in use.
3. Optional: more skin tones (just new ramps); separate face layers (faces are drawn into the bodies today).
4. Move the game to the grid:
   - Godot: 360×640 viewport, `viewport` stretch, integer scale, Nearest filter.
   - Web: `image-rendering: pixelated` and whole-number scale.
   - Then rework the layouts.
5. **Web done (2026-12-11):** the web game's avatar now composites the GandalfHardcore sheets with our body types and touch-ups (`MergePiece/js/avatar-data.js`, same pipeline as the lab). The old painted 240×280 avatar art in `assets/avatar/` is deleted.
   - Run `py tools/sprites/game_assets.py` to copy the layers into `MergePiece/assets/gh/` (git-ignored: the licence forbids committing them). Rerun after editing touch-ups or body types.
   - Options: male/female × 6 body types, 5 skin tones, Hair 1–16 (Hair Color slider = generated 4-shade ramps; Hair 3, 9, 10 keep their own colours), 13 hats both bodies have, 7 outfit sets built from pack clothing, and hand items for 4 of the 6 shop weapons (Flintlock and Marlinspike have no pack art). The game draws the first idle frame, cropped to x 20–59, y 6–63.
   - Still to do: Godot (`avatar_rig.gd`), animation, and pirate-specific pieces.
6. Copy the 24px icons into the game assets, then redraw the scenes on the grid (sizes in the art bible).
7. Clean up: drop the old chibi prototype from the gallery.
