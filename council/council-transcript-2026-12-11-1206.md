# LLM Council transcript, 11 December 2026, 12:06

## Original question (verbatim)
> run the current game through a council using all of these skills and propose better layouts and page connections

"These skills" are the 9 design skills listed earlier in the session: design:design-critique, web-design-guidelines, design:accessibility-review, impeccable, frontend-design, emil-design-eng, game-ui-ux, design:design-system, design:ux-copy.

## Framed question (given to 4 advisors)
The user wants the current Merge Piece web game reviewed through design skills, with proposals for better page layouts and better page connections (navigation and information architecture), so the app looks and feels cleaner.

Merge Piece is a pirate-themed merge game prototype (HTML/CSS/JS, no framework). Background is in `council_brief.md`: the navigation map, the core loop, the 360×640 ×3 portrait direction, the Godot port, and 13 screenshots, one per screen.

Key facts:
- The game is one ~640 px centred card.
- The header holds a flag, the captain portrait (which opens the Character editor), 5 currency chips, and Logbook / World Map / How to Play / Save buttons.
- The tab bar holds Merge Deck, Crew, Ship, Shop, and three locked tabs: Fleet, Home Island and Galley.
- The screens opened from the header start with a "Back to Merge Deck" bar.
- Ship has sub-tabs.
- The wardrobe is a popup with a nested popup per slot.
- Saving is manual.

What's at stake: the layouts must be reworked anyway for the 360×640 portrait grid and the Godot port, so the structure chosen now will be built twice. The user wants concrete proposals.

## Outsider version
The user's words, plus the list of design skills ("to make the app look cleaner") and the 13 screenshots. No background.

## Skill lenses
| Advisor | Skills |
|---|---|
| Contrarian | design:design-critique, design:accessibility-review |
| First Principles | game-ui-ux, design:ux-copy |
| Expansionist | frontend-design, emil-design-eng |
| Outsider | web-design-guidelines |
| Executor | impeccable, design:design-system |

---

## Advisor responses

### The Contrarian
**The main flaw: the World Map is in the wrong place.** The Map drives everything. It unlocks crew roles, posts Orders and drops loot. Yet it sits in the header as a utility button, between Logbook and How to Play, right next to Save. Open it and no tab in the tab bar is highlighted (see the World Map screenshot), so the player is left on a screen the navigation doesn't know about. The core loop is Deck ↔ Map, and today one half of it is a side door with a "Back to Merge Deck" bar. If you build that structure in 360×640, it gets built a second time in Godot.

**Seven tabs will not fit in 360px.** That's about 51px per label, and three of them are padlocks. Fleet looks locked, but you can click it and get an empty "No ships yet" screen. Galley is a stub. So 43% of the nav is dead weight, and the greyed locked labels on dark brown fail AA contrast anyway.

**Remove them, don't just reshuffle:**
- **Bottom nav with 4 slots:** Deck, Map, Crew, Ship.
- **Fleet:** a sub-tab of Ship, shown only after the first launch.
- **Home Island:** a node on the Map (it's an island). The Galley lives inside it.
- **Shop:** a button on the Deck next to the gold chip. Shopping is something you do with currency, not a destination.
- **Logbook, How to Play, Settings:** a menu behind the captain portrait.

**Five currency chips is too many.** Combat power and bounty are stats, not currencies, so move them to Crew. The HUD keeps gold plus one more. The black flag thumbnail looks like a broken image.

**Each screen shows the same thing twice.** Crew has the bunk room with circles and a card grid under it. Ship Parts has a large empty dock box ("Dock scene art: 0 of 11 found... see README.txt" is developer text showing to players) and then cards. At 640 tall you get one view per screen: the scene, with tap-to-inspect.

**The board math is tight.** 12 tiles × 28px = 336 of the 360 width, so the board fills the screen edge to edge. Under the board there's room for a HUD strip, the spawn row and the bottom nav, but not for the Orders panel plus a header row of buttons. Orders should collapse to a badge. Also, 28px tiles are under the 44pt touch-target minimum. Drag-to-merge survives that, but small tap targets will cause mis-taps.

**Manual save will lose players' progress on mobile.** Phones kill backgrounded tabs and apps. Autosave on every merge or state change, and drop the Save button.

**The wardrobe opens a popup inside a popup.** That's a focus-trap and back-button problem on a phone. Make it one full-screen sheet with slot tabs.

Finally, write the screen-flow spec first, engine-neutral, and build it in both the web version and Godot. Don't let the web pixels be the spec.

POSITION: Make the Map primary, cut the nav to four tabs, autosave, then port.

### The First Principles Thinker
The question is framed wrong. "Better layout for each page" assumes the 11 screens are real places. Most of them aren't. Merge Piece has a loop with two poles: the Board, where you make things, and the Sea, where you spend them (explore, fill Orders, fight bosses, recruit). Everything else either feeds one of those two or is the captain's profile. Today's structure hides that. World Map, which is half the loop and the source of every Order and every new crew role, sits as a header button next to How to Play and opens behind a "Back to Merge Deck" bar, as if it were a side trip. Meanwhile three dead tabs (Fleet, Home Island, Galley) take up prime nav space so the player can look at padlocks.

The 360×640 grid settles this for you. A 12×12 board at 28px is 336px square, which is more than half the screen. Seven tabs, four header buttons and five currency chips will not fit around it. Don't shrink them. Remove the reasons they exist.

**Rebuild from the loop:**
- **Bottom nav, 4 items: Deck · Sea · Crew · Ship.** Sea becomes a peer of Deck. With Deck and Sea both in the nav, the "Back to..." bars go away because every screen is a place, not a detour.
- **Home Island is an island.** Put it on the Sea map as a node. Galley is a building on it, and its landmarks are spots you tap there. That leaves no locked tabs.
- **Fleet goes inside Ship.** The empty state already says "finish all 10 parts on the Ship tab", so put the launch counter and the launched ships right there.
- **Shop is a port, not a tab.** It opens from a Deck button with a restock badge, or from Home Port on the map.
- **Tapping the captain portrait opens a Captain sheet** holding Character/Wardrobe, Logbook, How to Play and Settings. The wardrobe becomes one sheet with a slot strip, not a popup inside a popup.
- **Delete the Save button and autosave.** Manual save in a mobile-shaped game is a data-loss trap, not a feature.

**Deck screen, top to bottom:** a slim HUD (portrait, gold, plus whichever currency matters on this screen; the other chips go into the Captain sheet), an Orders ribbon showing the active island's requests, the 336px board, 4 spawn buttons, then the nav. Drop the "Everything merges here..." paragraph. That belongs in onboarding, not on permanent screen space.

**Copy:** the HUD's job is to be glanceable, so five unlabeled chips showing "0" break it. Show a currency only once it has been earned.

The structure you're about to build twice should have 4 places and 1 sheet, not 11 screens.

POSITION: Two poles, Deck and Sea, four nav places, everything else folded in. Then lay out.

### The Expansionist
The best idea is already in the game, and it's hidden. On the Crew screen there's the "Cramped Bunks" room: a diegetic space where your crew stands in the room and the room grows as you earn ranks. That's the whole app's information architecture in miniature. Stop thinking of "tabs on a card" and make the ship itself the navigation.

**Proposal: the ship as the hub, the sea as the second hub.**
- **360×640 frame = a ship cross-section you scroll or pan through.** Deck (Merge board), Bunks (Crew), Hold (Supplies, now pulled out of the Ship sub-tabs), Captain's Cabin (Character, wardrobe, Logbook), Crow's Nest (World Map). Every screen becomes a room, and each transition is a camera pan rather than a page swap. In Godot that's one Camera2D tween, built once. In web it's one transform. You build it twice, but the second build is cheaper, because both builds use one spatial model and not 13 bespoke pages.
- **Locked tabs (Fleet, Home Island, Galley) become visible, boarded-up rooms or a silhouette ship on the horizon.** Right now they're greyed text with padlocks, which wastes your best retention hooks. Show the Galley door chained shut, with "Needs 1 unrevealed Island" on the lock. Players want what they can see.
- **Bottom bar: 4 thumb slots.** Ship, Sea, Port (Shop, plus Home Island once it unlocks), Captain. Kill the "Back to Merge Deck" bars and the header button row.
- **HUD: 2 chips (gold and the current goal currency), tap to expand the other 3.** Five chips at 24px-icon scale on a 360-wide screen is noise.
- **The Orders strip on the Merge Deck becomes a live "sea ticker" that deep-links into the map node posting it.** The loop is merge, fill order, sail, recruit, merge, so the UI should be a loop too, not a hub with spokes.
- **Home Island's empty green oval is a second canvas waiting to happen.** Make it the persistent "base" view where landmarks visibly build. Put that next to the ship and you have two living places the player owns. That's the emotional core a merge game monetises and retains on.
- **Autosave plus a tiny quill flourish on each save.** A manual Save button is a trust leak.

Motion: one ease-out pan curve (about 280ms) and a squash on tile spawn. That's enough for every room change to feel crafted, and it's cheap to port.

The upside: these screens are getting rebuilt for the 360×640 grid anyway. Rebuild them as places rather than pages and you get distinctive identity, built-in unlock teasers, and a Godot scene tree that maps 1:1 to rooms.

POSITION: Make the ship and sea the navigation; every screen a room, every lock a teaser.

### The Outsider
I opened this cold. Here's what tripped me up.

**First screen: I didn't know what to do.** I got a huge empty 12×12 grid and an Orders box that says Home Port's orders are "all filled" before I'd done anything. Four colored buttons sit above the grid, but nothing points me to one. The header has a black square with no label and five pills that all read "0". Their icons are unlabeled, so I can't tell what any of the currencies are.

**There are two navigation systems and I couldn't tell which one I was in.** Seven tabs run along the bottom. Logbook, World Map and How to Play sit as small grey buttons top right. Those three open pages with a "Back to Merge Deck" bar, yet the tab strip stays visible and no tab is highlighted. How to Play says the World Map is the core of the loop, but it's the smallest button on screen.

**Some pages are dead ends.**
- The Crew card says "Edit from the Character tab", but there is no Character tab. I only reached the captain screen by guessing that the tiny avatar was clickable.
- Fleet, Home Island and Galley look disabled (greyed, with a lock icon) but they open anyway. Home Island even shows things I can act on.

**Developer text shows through.** The Ship tab says "Dock scene art: 0 of 11 found in assets/ship/ (see README.txt there)". The Galley page says "this prototype stops at...". To a player that reads as broken.

**Readability:**
- On the Shop page, item names and Buy buttons sit as low-contrast text on top of a busy painting, and I couldn't read them.
- The Crew page opens with a long block of explanation before showing anything.
- Logbook repeats the Crew grid I'd already seen.

**Layout I'd use instead:**
1. **Four destinations only, in one bottom bar:**
   - **Deck** (home)
   - **Map**: Shop becomes the trading-post island and Home Island becomes your island on the map
   - **Crew**: captain editor plus roster, with Logbook ranks shown inline on each card
   - **Ship**: parts, flag, supplies, and Fleet as a section that appears once a ship launches
2. **Hide Galley entirely** until it's real.
3. **Header:** label every currency (icon plus word, or a tooltip). Make the avatar an obvious button to Crew/Captain. Remove the black square or explain it. Replace Save with an "autosaved" indicator if it already saves on its own.
4. **First run:** start with a few tiles already on the board, an order that names one button ("Tap Recruit Crew"), and step-by-step tips instead of the How to Play essay. Keep How to Play behind a "?" icon.
5. **Locked items** should look locked and say how to unlock in one line, not open half-working pages.
6. **Shop:** put stock on solid cards and move the painting to a header strip.

POSITION: Collapse two nav systems into four destinations, fix dead-end links, and remove developer text.

### The Executor
The fastest path is cheaper than it looks. Navigation is already a single string. Both `renderHeaderNav()` and `renderTabs()` in js/render-shell.js only set `state.activeTab` and call `renderAll()`. Restructuring the information architecture means editing two `defs` arrays (about 60 lines), not rewriting screens. Do that first, before any visual polish.

**Monday morning, in order:**

1. **Lock the frame.** Put `#app` in styles.css at a fixed 360×640 with `transform: scale(3)` and `image-rendering: pixelated`, then see what breaks. The 12×12 board at 28px is 336px, which fits with 12px margins. Everything else in the current 640px card won't fit, and that tells you exactly what to cut.
2. **One bottom nav, 5 slots:** Deck, Map, Crew, Ship, Shop. World Map is a core-loop screen (recruits, Orders, bosses), not a header button, so it moves into the nav.
   - Remove Fleet, Home Island and Galley from the nav. Three locked tabs on a phone-width bar are dead pixels.
   - Fleet becomes a panel on Ship that unlocks after 10 installed parts.
   - Home Island becomes a pin on Map, and Galley sits inside Home Island.
3. **Delete the "← Back to Merge Deck" bar.** Remove `backToMainButton()` and its call sites. A persistent bottom nav makes it redundant.
4. **Captain portrait becomes the menu.** Tapping it opens one sheet: Character, Logbook, How to Play, settings. Drop the Save button and autosave on a debounce inside `renderAll()`. Manual save is a prototype habit, and it would be built twice (web and Godot).
5. **Header HUD shows 2–3 chips:** gold and renown, plus combat power. Ledger pages go to the Logbook and bounty goes to the Map. Five chips at 360px means unreadable 8px text.
6. **Deck screen:**
   - Make the 4 spawn buttons one row of icon buttons above the board.
   - Make Orders a one-line strip.
   - Cut the description paragraph.
7. **Ship screen:** remove the debug text ("Dock scene art: 0 of 11 found… README.txt") and the huge empty dock box. Show a parts grid of 10 slots, with Flag and Supplies as sub-tabs.
8. **Wardrobe:** replace the popup-inside-popup with one sheet that has slot tabs.

**Token cleanup is real but second.** styles.css has 18 distinct font sizes (8, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5…), and raw hex literals (87 lines) outnumber `var(--…)` uses (74). On a ×3 pixel grid, half-pixel sizes are meaningless anyway. Collapse to 3 type sizes on the pixel font grid and a 4px spacing scale, and do it during step 1, not as a separate pass.

**Godot:** write the nav map as one data file (screen key, label, unlock condition, parent) and port that file. Don't port the DOM.

POSITION: Edit two nav arrays to a 5-slot bottom bar plus portrait menu; autosave; then size.

---

## Peer reviews
Each reviewer saw the five responses anonymized and shuffled: A = Executor, B = Outsider, C = Contrarian, D = Expansionist, E = First Principles.

**Reviewer 1.** Strongest: E. Blind spot: D.
- E names the real structure (Board makes, Sea spends), and every cut follows from that. It is the only response that stacks the Deck screen top to bottom inside 640 px, and it drops chips the player hasn't earned. C reaches the same 4-slot nav with good evidence. A is the most actionable on the code side.
- D's panning navigation would collide with tile drags. It also adds art and scope while 0 of the 11 dock-scene images exist, and it never checks the vertical space or the gesture model. B is a close second for ignoring the 360×640 and Godot constraints.
- All five missed: the Back model (Android Back, browser history, Godot `ui_cancel`), and how unlocks and new Orders reach the player across tabs (badges and events). Both need to be in the shared spec.

**Reviewer 2.** Strongest: E. Blind spot: D.
- E builds the structure from the core loop, and it is the only response with a Deck stack inside the 336 px board budget. Its "show a currency only once earned" rule fixes the five chips reading "0".
- D never accounts for the 336 px board, adds a bespoke camera system to build twice, and makes rooms harder to find than tabs. It skips the developer text leaks, the first-run confusion and the dead "Character tab" link.
- All five missed: aspect ratio and scaling. 1080×1920 is 9:16, while most phones are about 20:9 and have notches. The 752 px-tall desktop window can't fit ×3, so the web version needs an ×1/×2 fallback.

**Reviewer 3.** Strongest: C. Blind spot: D.
- C backs its claims with things you can check: the World Map tab isn't highlighted, three tabs are padlocks, the labels fail AA, the tiles are under 44 pt, and phones kill tabs. Its advice to write an engine-neutral spec first is the best answer to the double build.
- D adds a new system before the loop is proven, makes every trip to the board slower, and hides destinations behind a metaphor players must learn. "Built once" is wrong: it still gets built twice.
- All five missed: 360×640 ×3 overflows the desktop window, so A's `scale(3)` breaks there. They also missed taller phones, notches, Godot's stretch mode, and what Android or browser Back does.

**Reviewer 4.** Strongest: C. Blind spot: B.
- C shows the Map problem from the screenshot, works out the cost of seven tabs, and cuts instead of reshuffling. It is the only response to raise touch-target size and AA contrast, and it says to write the spec before building either version.
- B is a good cold-player pass but reviews today's 640 px desktop card. It never mentions 360×640, ×3, the 336 px board or Godot.
- All five missed:
  - The vertical budget: about 300 px are left after the board, and nobody allotted them.
  - How items flow from the board to Orders and Ship (a collect tray, a drag target or auto-send).
  - Desktop letterboxing and Back behaviour.
  - Paper-testing the flow before building it twice.

**Reviewer 5.** Strongest: C. Blind spot: D.
- C works out the board math, the 44 pt touch minimum and the AA contrast failures, and it puts the spec first. E reaches the same structure with tidier reasoning. A's tip to edit the two nav arrays is the best practical one.
- D adds panning, room art and boarded-up teasers. It ignores the board taking over half the screen and the leaked developer text, and showing locked rooms brings back dead weight.
- All five missed:
  - Screen shape: 9:16 against 19.5:9 phones, notches, and letterboxing versus extra safe margins.
  - Tile inspection: a tap-to-inspect panel, which an 8-tier merge game needs.
  - How often filling Orders forces a trip from the Deck to the Map.

### Vote tally
- **Strongest:** C (Contrarian) 3, E (First Principles) 2.
- **Biggest blind spot:** D (Expansionist) 4, B (Outsider) 1.

---

## Chairman's synthesis

### Where the council agrees
- **The World Map is in the wrong place.** The loop is Deck (make) ↔ Map (spend), but the Map is a header button. When it's open, no tab is highlighted.
- **The three locked tabs move out of the nav.** Fleet goes inside Ship after the first launch. Home Island becomes a node on the Map. The Galley moves onto Home Island.
- **One navigation system.** A single bottom bar, with no "Back to Merge Deck" bars.
- **The captain portrait opens a Captain sheet** with Character and Wardrobe, Logbook, How to Play and Settings. This also fixes the dead link to a "Character tab".
- **Autosave**, and remove the Save button.
- **The HUD shows gold plus one context chip**, and a currency appears only once it has been earned.
- **The wardrobe is one sheet with slot tabs.**
- **Remove developer text and the explanation paragraphs.**

### Where the council clashes
- **Ship as navigation (Expansionist) versus tabs (everyone else).** Four of five reviewers named the Expansionist's plan the biggest blind spot: panning gestures conflict with dragging tiles, and it adds systems to build twice. The idea behind it is still sound. Places beat pages, and the Crew bunk room proves it.
- **Where the Shop goes.** It could be a nav slot (Executor), a Deck button (Contrarian, First Principles), the trading-post island on the Map (Outsider), or a "Port" slot (Expansionist).
- **Which chips stay.** The options were gold, renown and combat power (Executor), gold plus one (Contrarian), and gold plus a context chip (First Principles). Combat power and bounty are stats, not currencies.

### Blind spots the council caught
- **Screen shape.** 9:16 against 20:9 phones and notches, and the desktop window can't show ×3, so the web version needs an ×1/×2 fallback.
- **The Back stack** across Android, the browser and Godot `ui_cancel`.
- **How items leave the board** to reach Orders and Ship parts.
- **The vertical budget after the board**, and a tile-inspection panel.
- **Badges** for new Orders, unlocks and the shop restock.
- **Paper-test before building twice.**

### The recommendation
Adopt four places, **Deck · Sea · Crew · Ship**, plus a **Captain sheet** opened from the portrait. Write them once as an engine-neutral spec that both builds follow.
- **The Shop is a port.** The gold chip (on every screen) opens it, and so does Home Port on the Sea. A restock badge goes on the gold chip.
- **Home Island is a Sea node.** The Galley stays hidden until it's real.
- **Fleet is a section of Ship.**
- **Keep the Expansionist's spirit inside the places, not as navigation:** the bunk room, the island visibly building, and locked teasers in their parent place with a one-line hint.
- **Autosave** with a small "saved" cue.

Deck budget (640 px):

| Part | Height |
|---|---|
| HUD | 32 |
| Orders ribbon | 28 |
| Board | 336 |
| Tile info strip | 48 |
| Spawn row | 56 |
| Nav | 56 |
| Margins and safe area | 84 |

### The one thing to do first
Write a one-page screen-flow spec. It should cover the 4 places and the Captain sheet, the Back stack, which badges go where, how items leave the board, and the Deck pixel budget. Then make the web nav match it; today that's mostly the two nav lists in `js/render-shell.js`.
