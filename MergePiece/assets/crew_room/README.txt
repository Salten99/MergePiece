MERGE PIECE — CREW QUARTERS ROOM ART
======================================

The Crew tab shows a ship-interior scene that upgrades through 4
background tiers as your crew's total rank sum grows (every role's
best-ever tier added together, out of 10 roles x 8 tiers = 80 max).
Refresh the browser to see the current tier — there's a live count
under the scene ("34/80 crew ranks earned, 11 more to reach Fine
Cabin").

Recruited crew show up as portraits standing/sitting in the room —
that reuses the icon_crew_*.png files from assets/items/ (the merge
tile icons), not new art, so you don't need to draw people here at
all, just the room itself.

THE ONE RULE THAT MATTERS
--------------------------
All 4 files should be the same aspect ratio (16:9) and roughly the
same room layout/composition — the 10 crew portraits are placed at
FIXED positions (a percentage-based seating chart hard-coded in the
game) regardless of which tier is showing, so if room_2.png moves the
bunks to a totally different spot than room_1.png, portraits will
look like they're floating in the wrong place once the room upgrades.
Keep furniture/floor roughly where it was in the previous tier, just
nicer — think "same room, renovated" rather than "different room."

Background doesn't need to be transparent (it's a flat scene, not a
stacked layer) — PNG or JPG both work.

FILES NEEDED (in upgrade order)
---------------------------------
  room_1.png   "Cramped Bunks"     — starting room, 0 ranks earned
  room_2.png   "Modest Quarters"   — unlocks at 20/80 ranks earned
  room_3.png   "Fine Cabin"        — unlocks at 45/80 ranks earned
  room_4.png   "Captain's Hall"    — unlocks at 70/80 ranks earned

GETTING STARTED
----------------
Draw room_1.png first and refresh — that's the room every player sees
at the very start, so it's the highest-value one to get right first.
