# Merge Piece screen flow (v1, 2026-12-11)

**Status:** built in the web prototype on 2026-12-11. The Godot port has not started.

This is the engine-neutral source of truth for which screens exist, what is on them and how they connect. **The web prototype and the Godot port both build from this file.** If they disagree with it, the file wins. Change the file first, then both builds.

It comes from the layout council of 2026-12-11 (`council/council-report-2026-12-11-1206.html`).

---

## 1. Model in one line
The game has **4 places, 1 Captain sheet, and popups**. A place fills the screen and sits in the bottom nav. A sheet slides up over a place. A popup is a small centred card for one decision.

```
            ┌─────────── bottom nav (always visible on places) ───────────┐
            │   Deck         Sea          Crew          Ship              │
            └─────────────────────────────────────────────────────────────┘
 Deck ──Orders ribbon──▶ Sea (island that posted the order)
 Deck ──tile info: Stow / Install──▶ (stays on Deck; item moves to hold / ship)
 Sea  ──Home Port node──▶ Port sheet (Shop) · Home Island base ──▶ Galley (hidden until real)
 Ship ──Fleet section (after 1st launch)
 Any place ──portrait──▶ Captain sheet ──▶ Character · Wardrobe · Logbook · How to Play · Settings
 Any place ──gold chip──▶ Port sheet (Shop)
```

## 2. Places

| Key | Nav label | Holds | Replaces today's |
|---|---|---|---|
| `deck` | Deck | Merge board, spawn row, Orders ribbon, tile info strip | Merge Deck tab |
| `sea` | Sea | Section map, island detail (orders, boss or claim), Home Port node, Home Island base | World Map header button, Home Island tab, Galley tab |
| `crew` | Crew | Bunk room scene; tap a crew member for their card and wardrobe | Crew tab |
| `ship` | Ship | Ship scene with 10 part slots; sections Parts, Flag, Hold, Fleet | Ship tab (+ sub-tabs), Fleet tab |

Rules:
- **Deck is home.** The game opens on Deck, and Back from any other place goes to Deck.
- **No locked items in the nav.** Every nav item works from the first minute.
- **One view per place.** Show the scene, and tap a thing to inspect it. Don't put a card grid under a scene that already shows the same things.
- **No explanation paragraphs on places.** Teaching belongs to first-run tips (section 8) and How to Play.
- **No developer text** (asset counts, file paths, "this prototype stops at…") on any screen. Put it in the console or the dev overlay.

### 2.1 Deck
| Band | Height (px, base grid) | Content |
|---|---|---|
| HUD | 56 | Portrait (opens Captain sheet) · gold chip (opens Port) · one context chip · "saved" cue. The 44 px touch targets need more than the 32 first planned |
| Orders ribbon | 44 | Current island's top open order, e.g. "3× Rum II · 12pt · Fill". Tapping the text opens that island on Sea. "Fill" appears only when the hold has enough |
| Board | 336 | 12 × 12 tiles of 28 px, 12 px side margins |
| Tile info | 48 | Selected tile: icon, name, tier, "merges into …", and its action, if it has one (section 5). Empty state: "Tap a piece to see what it becomes." |
| Spawn row | 56 | The 4 spawn buttons as icons with short labels: Recruit Crew, Scavenge Treasure, Refit Ship, Stockpile Supplies |
| Nav | 56 | Bottom nav |
| Slack | 44 | Margins, a first-run tip when one shows, and room for safe areas (section 7) |
| **Total** | **640** | |

### 2.2 Sea
- Full-screen section map; the current island is centred on open.
- Tapping an island opens its **island sheet** with: name, rumoured loot, Orders and their progress bar, then the boss fight or the reward claim.
- **Home Port** (layer 0 island) is always the first node. Its sheet has two buttons: **Port** (the shop) and **Home Island** (the base).
- **Home Island base**: a full-screen view of your island with its landmarks, opened from Home Port and closed with Back. The Galley is a building on it, and isn't shown until the Galley has real gameplay.
- Waypoint choice and the arrival notice stay popups (section 3).

### 2.3 Crew
- The bunk room scene shows every recruited member, and the room grows with rank as it does today.
- Tapping a member opens their **crew card sheet**: role, rank and progress (this absorbs what the Logbook duplicates), weapon, and **Wardrobe**.
- Roles you haven't recruited yet show as one silhouette with a one-line hint, e.g. "Recruit on an island with a Navigator rumour".

### 2.4 Ship
- A ship scene with the 10 part slots drawn on it. An empty slot shows the part's silhouette, and tapping it says how to get it ("Merge a Legendary Hull on the Deck").
- Sections, as a segmented control under the scene: **Parts · Flag · Hold** (the Hold is today's Supplies sub-tab). **Fleet** is added as a fourth section after the first launch.
- When all 10 parts are installed, the Launch button sits on the scene itself.

## 3. Sheets and popups

| Key | Kind | Opened from | Contains |
|---|---|---|---|
| `captain` | Sheet | Portrait, on any place | Character (body, skin, height), Wardrobe, Logbook, How to Play, Settings |
| `wardrobe` | Sheet | Captain sheet, or a crew card | One sheet: a slot strip (Hair · Hat · Outfit · Weapon) above one arrow picker with a live preview. **No nested popup.** |
| `port` | Sheet | Gold chip, or Home Port | Shop stock on solid cards; the scene art is a header strip |
| `island` | Sheet | An island on Sea, or the Orders ribbon | See 2.2 |
| `crewcard` | Sheet | A member in the bunk room | See 2.3 |
| `waypoint` | Popup | Exploring | The choice of route |
| `arrival` | Popup | First visit to an island | Rumours; one button: "See orders" |
| `confirm` | Popup | Spending premium items, resetting | Yes / Cancel |

Rules:
- **At most one sheet open, plus at most one popup on top of it.** Opening a sheet from a sheet replaces it (Wardrobe replaces the Captain sheet), and Back returns to the previous one.
- A sheet covers the place below the HUD (the HUD and the nav stay visible). Tapping a nav item closes every sheet and goes to that place.

## 4. Back
One stack, the same in every build: **web** (browser Back and Esc), **Android** (system Back) and **Godot** (`ui_cancel`).

Back closes things in this order, one per press:
1. The popup, if one is open.
2. The sheet, if one is open; a replaced sheet returns to the one it replaced.
3. The Home Island base, back to Sea.
4. If not on Deck, go to Deck.
5. On Deck: nothing on web; Android asks "Leave the game?".

Web: each place and sheet change pushes a `#hash` (`#sea`, `#crew`, `#ship`, `#sea/island-12`), so browser Back follows the same stack.

## 5. How items leave the board
Today, Supplies go to the hold from Ship › Supplies, and Legendary parts are installed from the Ship tab. This adds two trips per order. New rule: **items leave the board from the Deck tile info strip.** The other screens keep their buttons as a backup.

| Selected tile | Action in the tile info strip | Effect |
|---|---|---|
| Supplies, any tier | **Stow** | Moves to the ship's hold (`storeSupply`) |
| Ship part, Legendary (tier 8) | **Install** | Installs on the ship (`installShipPart`) |
| Crew or Treasure, Legendary | **Cash in** | +1 combat power, +30 gold, +15 renown (`cashInTile`, as today) |
| Anything else | none | Shows only "merges into …" |

Orders are filled with **Fill**, either on the Orders ribbon or on the island sheet, and it takes from the hold. A player can make, stow and fill an order without leaving the Deck.

## 6. HUD and badges
- **HUD chips:** gold, plus one context chip:

  | Place | Context chip |
  |---|---|
  | Deck | Renown |
  | Sea | Bounty |
  | Crew | Combat power |
  | Ship | Parts installed, e.g. 6/10 |

- A currency chip appears only once its value has been above 0. Every chip has a text label for screen readers and a tooltip.
- The ledger pages count lives in the Logbook.

**Badges** are a dot or a number on the nav item or chip, and they clear when the player opens the thing:

| Badge on | When |
|---|---|
| Sea | An order you can fill now, or a boss or reward ready |
| Crew | A new recruit, or a promotion is ready |
| Ship | A Legendary part is on the board, or launch is ready |
| Gold chip | The shop has restocked |
| Portrait | A new wardrobe item is unlocked |

## 7. Screen size and scaling
- **Base grid:** 360 wide. The height is **640 minimum, up to 800**, which covers 9:16 to 20:9 phones. The extra height goes to the Slack band above the board, then to sheet height, and never stretches the board.
- **Safe areas:** the HUD sits below the top inset and the nav sits above the bottom inset. Nothing tappable goes in the insets.
- **Scale:** the largest **integer** scale that fits, ×1, ×2 or ×3, with letterbox bars in the HUD colour. A desktop browser window around 750 px tall gets ×1. Pixels stay crisp (`image-rendering: pixelated` on web, nearest filter in Godot).
- **Godot:** viewport 360×640, stretch mode `viewport`, aspect `expand`, integer scaling on.
- **Touch:** the 28 px board tiles are drag targets. Every other control is at least 44 px at ×1 on the base grid. Small icons get padding.
- **Type:** 3 text sizes, 11, 13 and 16 px, with no half-pixel sizes. 8 px was too small to read at ×1 on desktop. Icon and emoji glyphs keep their own sizes. The 4 px spacing scale is still to do.

## 8. Saving and first run
- **Autosave** after every state change, with a debounce of about 1 s, and on page hide or app pause. Remove the Save button; the HUD shows a small "saved" cue.
- **First run:**
  - The board starts with 4 tiles: two Captains and two Supplies, so the first move is a merge.
  - The Orders ribbon names one action ("Tap Supplies to spawn, then merge two").
  - One tip appears at a time, next to the thing it talks about: merge, then spawn, then open the Sea. Each one advances when the player does it, and "Skip tips" ends them. Saves from before the tips skip them.
  - How to Play is in the Captain sheet.

## 9. Nav map (data both builds load)
Keep this as data, not code: the web version renders from it, and Godot ports this table, not the DOM.

```json
[
  {"key":"deck", "kind":"place", "label":"Deck", "nav":1},
  {"key":"sea",  "kind":"place", "label":"Sea",  "nav":2},
  {"key":"crew", "kind":"place", "label":"Crew", "nav":3},
  {"key":"ship", "kind":"place", "label":"Ship", "nav":4},
  {"key":"homeisland", "kind":"view",  "parent":"sea",  "label":"Home Island"},
  {"key":"galley",     "kind":"view",  "parent":"homeisland", "label":"Galley", "hiddenUntil":"galleyPlayable"},
  {"key":"fleet",      "kind":"section","parent":"ship", "label":"Fleet", "hiddenUntil":"firstLaunch"},
  {"key":"captain",  "kind":"sheet", "label":"Captain"},
  {"key":"wardrobe", "kind":"sheet", "parent":"captain", "label":"Wardrobe"},
  {"key":"logbook",  "kind":"sheet", "parent":"captain", "label":"Logbook"},
  {"key":"info",     "kind":"sheet", "parent":"captain", "label":"How to Play"},
  {"key":"settings", "kind":"sheet", "parent":"captain", "label":"Settings"},
  {"key":"port",     "kind":"sheet", "label":"Port"},
  {"key":"island",   "kind":"sheet", "parent":"sea", "label":"Island"},
  {"key":"crewcard", "kind":"sheet", "parent":"crew", "label":"Crew member"}
]
```

## 10. Web migration checklist (done 2026-12-11)
Today's code, file by file:

1. **`js/render-shell.js`**
   - Replace the two nav lists, `renderHeaderNav()` (Logbook / World Map / How to Play) and `renderTabs()` (7 tabs), with one bottom nav built from the section 9 data.
   - Delete `backToMainButton()` and its call sites.
   - The portrait click opens the `captain` sheet, not the `avatar` tab.
   - Remove the Save button.
2. **`js/render-worldmap.js`: `renderAll()`**
   - Split `state.activeTab` into `state.place` (one of 4) and `state.sheet` (key or null).
   - Map the old keys to new ones in the save migration: `merge` → `deck`, `worldmap` → `sea`, `avatar` / `logbook` / `info` → `deck` with the `captain` sheet, `shop` → `deck` with the `port` sheet, `fleet` → `ship`, and `homeisland` / `galley` → `sea`.
3. **`js/state.js`**
   - Add autosave: a debounced `saveGame()` called from `renderAll()`, plus `visibilitychange`.
   - Merge `crewCustomizeKey` and `wardrobeSubcategory` into one `sheet` value.
4. **`js/render-merge.js`**
   - Make Orders a one-line ribbon.
   - Add the tile info strip with Stow, Install and Cash in.
   - Make the spawn buttons an icon row.
   - Drop the intro paragraph.
5. **`js/render-crew-ship.js`**
   - Change the wardrobe from a popup plus nested popup to one sheet.
   - Show crew cards on tap instead of a grid under the room.
   - Ship: remove the dock-art status text, the empty dock box, and the Supplies sub-tab label (it becomes Hold).
6. **`js/render-fleet-home.js`**
   - Fleet becomes a Ship section.
   - Home Island becomes a Sea view.
   - Hide the Galley.
7. **`css/styles.css`**
   - Add the 360 base frame, integer scaling, and safe-area padding.
   - Use 3 type sizes and a 4 px spacing scale.
   - Lift raw hex values into `var(--…)` tokens as you touch them.

Godot follows after the web version passes `tests.html`, with new tests for the Back stack, the save migration and autosave.

## 11. Open questions
- **Context chip on Deck:** is Renown the right currency? This depends on what the player spends most often.
- **Should the Shop stay a sheet or become a place?** If players open it more than about 3 times a session, promote it to a 5th nav item.
- **Paper-test sections 2 to 5** with wireframes before building them in both engines.
