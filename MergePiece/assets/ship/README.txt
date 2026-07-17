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
the pixel data, not a file you draw. It's a 30x20 pixel design, shown
in the TOP-RIGHT corner of this scene (roughly a 60x40px area, from
246 to 306 horizontally and 10 to 50 vertically, at the default
320x180 canvas size), standing in for a flag on the mast. If you want
it to line up with an actual mast/flagpole in your art, draw that
mast reaching into the top-right corner of dock_background.png.

GETTING STARTED
----------------
Draw dock_background.png first and refresh — you'll see the dock even
with zero parts installed. Then draw part_hull.png; install a Hull on
the Ship tab (merge one to Legendary on the Merge Deck first) and
refresh to see it appear. Add the rest whenever.
