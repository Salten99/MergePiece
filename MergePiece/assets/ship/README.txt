MERGE PIECE — SHIP DOCK SCENE ART
====================================

Drop PNG files here with the exact names below to build the "your ship
at a dock" visual on the Ship tab. It's the same layered-PNG idea as
the avatar: one background, plus one full-canvas overlay per part,
each drawn only once you've installed that part (Ship tab). Refresh
the browser after adding a file — there's a live "X of 11 found"
counter under the scene so you can track progress.

THE ONE RULE THAT MATTERS
--------------------------
Every file must be the EXACT same canvas size, in pixels, with
everything drawn in its correct final position on that full canvas —
not cropped to just the part. A "part_sails.png" file is the whole
scene-sized canvas with ONLY the sails drawn (everything else
transparent), positioned exactly where the sails belong on the ship.
Pick one size in your art app (320x180 is a good default — a wide
dock scene, not a portrait) and never change it.

Keep dock_background.png open as a reference/onion-skin layer while
drawing every part file, so they all land in the same spot. A useful
trick: bake a faint, translucent outline of the full ship into the
dock background itself, so even with zero parts installed the dock
doesn't look empty — each part then "fills in" that outline as it's
installed instead of parts looking like they're floating in place.

Parts can be installed in any order in-game, so each part's art
should look reasonable on its own against the dock background even
if other parts aren't installed yet.

FILES NEEDED
------------
Background (always drawn first):
  dock_background.png

Ship parts (drawn on top, only once installed — filenames match the
Ship tab's part names):
  part_hull.png
  part_sails.png
  part_cannons.png
  part_wheel.png
  part_anchor.png
  part_figurehead.png
  part_crowsnest.png
  part_cargohold.png
  part_rigging.png
  part_ensign.png

THE FLAG (no file needed)
---------------------------
Ship tab also has a "Flag" sub-tab where the player paints their own
pirate flag pixel-by-pixel, in-browser — that one's rendered live from
the pixel data, not a file you draw. It's a 30x30 pixel design, drawn
straight onto the blank stretch of the ship's main sail (nudged a bit
down-right of that patch's plain center point — see ship-data.js).
Hand-picked for the current dock_background.png (1407x768, open sail
canvas roughly x=860-1080, y=15-230). See drawFlagOnScene() in
ship-data.js. If dock_background.png ever gets redrawn at a different
size or the sail moves, those numbers need to move with it, or the
flag will land somewhere else on the scene. The same design also shows
up in the header (top-left, next to the title) — see
drawFlagPreview() in flag-data.js.

GETTING STARTED
----------------
Draw dock_background.png first and refresh — you'll see the dock even
with zero parts installed. Then draw part_hull.png; install a Hull on
the Ship tab (merge one to Legendary on the Merge Deck first) and
refresh to see it appear. Add the rest whenever.
