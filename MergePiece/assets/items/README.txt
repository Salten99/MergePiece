MERGE PIECE — MERGE ITEM ICONS
================================

Drop PNG files in this folder with the exact names below. Each icon
covers ONE class across all 8 tiers — tier progress is already shown
by the tile's glow ring and pip count, so you don't need a separate
icon per rank, just 40 files total.

Refresh the browser tab after adding a file. There's no in-game
checklist for these (unlike the avatar art) — a missing icon just
quietly falls back to the existing 2-letter monogram, so nothing
breaks while you work through the list.

SIZE
-----
Square canvas, any size (64x64 is a good default), transparent
background, PNG. The art gets cropped into a circle by the game (via
CSS), so keep the subject centered and don't rely on the corners —
anything near the edges of a square image gets clipped off.

These appear small (merge tiles are roughly 50-60px on screen, card
icons ~38px), so keep the design bold and simple — a single clear
silhouette/object reads better at this size than something detailed.

WHERE ICONS SHOW UP
---------------------
Once a file exists it's used everywhere that class appears: merge
tiles on the Merge Deck, the Crew tab, the Ship tab (including its
Supplies sub-page), and the Logbook tab.

CREW (icon_crew_<key>.png)
-----------------------------
  icon_crew_captain.png
  icon_crew_first_mate.png
  icon_crew_navigator.png
  icon_crew_sniper.png
  icon_crew_chef.png
  icon_crew_doctor.png
  icon_crew_archaeologist.png
  icon_crew_shipwright.png
  icon_crew_musician.png
  icon_crew_helmsman.png

TREASURE (icon_treasure_<key>.png)
-------------------------------------
  icon_treasure_coinage.png
  icon_treasure_gemstones.png
  icon_treasure_silks.png
  icon_treasure_spice.png
  icon_treasure_weapons.png
  icon_treasure_idols.png
  icon_treasure_musicboxes.png
  icon_treasure_trinkets.png
  icon_treasure_charts.png
  icon_treasure_ledger_pages.png

SHIP (icon_ship_<key>.png)
-----------------------------
  icon_ship_hull.png
  icon_ship_sails.png
  icon_ship_cannons.png
  icon_ship_wheel.png
  icon_ship_anchor.png
  icon_ship_figurehead.png
  icon_ship_crowsnest.png
  icon_ship_cargohold.png
  icon_ship_rigging.png
  icon_ship_ensign.png

SUPPLIES (icon_supplies_<key>.png)
-------------------------------------
Collected to fulfill Orders on the World Map's islands (Ship tab ->
Supplies sub-page, then the island's own Orders panel).
  icon_supplies_rations.png
  icon_supplies_medical.png
  icon_supplies_armaments.png
  icon_supplies_repair.png
  icon_supplies_freshwater.png
  icon_supplies_gunpowder.png
  icon_supplies_rigging_stock.png
  icon_supplies_tools.png
  icon_supplies_canvas.png
  icon_supplies_spirits.png

TIER-SPECIFIC ART (optional, merge tiles only)
-------------------------------------------------
Merge-tile icons (only — Crew/Ship/Logbook cards always use the plain
per-class file above) will use icon_<track>_<key>_<tier>.png instead,
if present, tier being 1-8. Fresh Water is the first to actually use
this — icon_supplies_freshwater_1.png (Cracked Waterskin) through
icon_supplies_freshwater_8.png (The Last Well) — so a tile's icon now
grows with its rank instead of staying static. Any other class can opt
into the same treatment by just adding its own 8 files; nothing needs
to change in code.

GETTING STARTED
----------------
Draw icon_crew_captain.png first and refresh — you'll see it appear
on any Captain tiles currently on the Merge Deck (spawn one if the
board doesn't have one), plus on the Crew tab and Logbook. Add the
rest whenever.
