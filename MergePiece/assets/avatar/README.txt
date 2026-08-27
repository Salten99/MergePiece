MERGE PIECE — AVATAR ART FILES
================================

Drop PNG files in this folder with the exact names below. The game checks
for them automatically — refresh the browser tab after adding/replacing a
file and it'll show up (or disappear from the "missing" list on the
Avatar tab, which lists every filename it's looking for).

THE ONE RULE THAT MATTERS
--------------------------
Every file must be the same canvas size, in pixels, with the character
drawn in the same position every time — same head position, same
shoulder width, same everything. That's what lets a Hat file drawn by
itself line up perfectly on top of a Body file drawn separately. Pick
one canvas size in your art app (e.g. 64x96) and never change it. Keep
a body sketch as a reference/onion-skin layer while drawing hair and
hats so they land in the same place every time.

All files need a transparent background (export as PNG, not JPG).

CURRENT STATE (2026-07-23)
----------------------------
All 8 Body Type files are true bald base models now (second art drop —
the first shipped with hair baked in, and a scripted attempt to paint
that out didn't hold up visually; both were replaced/reverted). Each
one carried a magenta head-alignment marker (see "HEAD ALIGNMENT
MARKER" below), which was used to precisely measure and record every
body's real crown position in HEAD_ALIGN_OFFSET_BY_BUILD
(avatar-data.js), then stripped back out before the file went into the
game — so what's in this folder now has no visible marker.

Hair: 2 of 5 options have real art now — Braids and Mohawk, the first
hairstyles processed through the full 3-marker system (crown + both
ears). Verified working by compositing both onto Body Types 1, 2, 7,
and 8 (a spread of narrow/wide, standard/tall heads) — position and
scale both land correctly on every one, confirming the marker
approach holds up in practice, not just in theory. Short Crop, Long
Waves, and Messy Black still show as "missing" on the Avatar tab's Art
Files panel; whatever gets drawn next (any canvas size, 3 markers —
see "HEAD ALIGNMENT MARKER") will show up and line up on all 8 bodies
automatically, recoloring correctly via the Hair Color slider — no
code changes needed for that to start working.

Hat/Outfit/Weapon are still the old 64x64 Mana Seed placeholder crops
(described further down) — a different canvas size/style than the
Body Type art, so they stay hidden (WARDROBE_LAYERS_ENABLED in
avatar-data.js) rather than rendering stretched on top of the new
bodies, until they get redrawn to match. Selection still works in the
UI, it just won't visibly draw yet.

Body Types 7 and 8 ("Huge") stand taller than Types 1-6 on purpose
(content fills ~245px of the canvas height instead of ~235px) so the
build actually reads as bigger, not just bulkier at the same height.
Keep that in mind if either ever gets redrawn — match the ~245px scale
(and re-measure/update HEAD_ALIGN_OFFSET_BY_BUILD if the head position
shifts) rather than falling back to the ~235px the other 6 use.

HEAD ALIGNMENT MARKER (optional, but recommended for new bald bases
and any new hair file)
-------------------------------------------------------------------
Hitting an exact pixel coordinate by hand in an art tool is easy to
get slightly wrong, and eyeballing/pixel-probing a finished file to
verify it (what happens on this end without one) is slow and error
prone — that's what went wrong with the last hair-removal attempt.
A one-pixel marker fixes both sides of that:

On EACH file (bald base body AND hair), paint exactly one pixel of
pure magenta, RGB(255,0,255) — a color nothing else in this art should
ever use — at the exact point where the head's top-center/crown should
sit. That's it, one pixel, anywhere it's convenient to place precisely
in your tool (a dedicated top layer works well).

Send files with that marker still in them. From here, a script finds
it automatically (exact color match, trivial to locate), uses it to
verify or auto-correct alignment against the 240x280/y=28/x=120
reference instead of guessing from a zoomed crop, then patches that one
pixel over with a nearby skin tone (not left transparent, so no hole)
before the file goes into the game. No need to strip it yourself first.

This is how the current 8 Body Type files were processed, and it
worked well — worth doing the same for hair files going forward.

HAIR FILES GET TWO MORE MARKERS, FOR WIDTH
------------------------------------------
Hair also needs to come out the right SIZE per body, not just the
right position — a "Slight" build's head is noticeably narrower than
a "Huge" build's, so one hairstyle drawn at a single fixed size would
look right on one and oversized/undersized on the others. Body files
only carry the one crown marker above; for hair, add two more magenta
pixels, one just above each ear, at the point where the hair should
meet the widest part of the head. Three magenta pixels total per hair
file: crown (top-center) + left ear + right ear.

The distance between the two ear markers becomes that hairstyle's
reference width (AVATAR.hair[].earWidth in avatar-data.js). Each body's
own real head width at that same point was pixel-measured by hand (no
ear markers on the body files) and is recorded in HEAD_WIDTH_BY_BUILD
(avatar-data.js) — the game divides one by the other to get a per-body
scale factor, and scales the hairstyle around its crown point (so it
grows/shrinks in place instead of drifting off-center) when drawing it
on that particular body. All three markers get patched out the same
way as the body files' single marker, and none of this needs doing
more than once per hairstyle — every body it might be drawn on reads
from the same earWidth measurement.

BODY FILES (Body Type — one complete image per option, no separate
skin tone axis)
-------------------------------------------------------------
Each Body Type is a single, fully-drawn, self-contained image — build,
presentation, and skin tone are all baked into that one file, unlike
Hair/Hat/Outfit which layer on top separately:

  body_type<N>.png, N = 1-8

  body_type1.png
  body_type2.png
  body_type3.png
  body_type4.png
  body_type5.png
  body_type6.png
  body_type7.png
  body_type8.png

There's no Skin Tone picker anymore — whatever tone a body type's art
was drawn with is what that type always shows. Outfit files still
layer on top and cover torso/hips/legs/feet as before; anywhere an
outfit leaves skin bare (open collar, bare arms), the Body layer's own
color shows through underneath.

HAIR — drawn on top of Body, hidden under Hat wherever they overlap.
"Bald" needs no file (it's just an empty layer). Raw canvas size
doesn't matter — draw at whatever resolution/canvas your tool likes,
transparent background, with the three magenta markers (crown + both
ears, see "HEAD ALIGNMENT MARKER" above). Position and per-body scale
are both derived from those markers during processing, not from the
file's own dimensions. Keep hair pixels themselves light/desaturated-
ish (not jet black or a fully saturated color) — the Hair Color slider
recolors via a hue-rotate filter (see recolorFilter() in
avatar-data.js), which reads better on art that isn't already heavily
saturated to begin with.
  hair_crop.png
  hair_braids.png  (done — first real Body Type-era hair art, confirmed
                     working across builds via the marker system)
  hair_waves.png
  hair_mohawk.png  (done — see hair_braids.png note)
  hair_messy.png

HAT — drawn on top of Hair. "No Hat" needs no file.
  hat_bandana.png
  hat_cap.png
  hat_tricorn.png
  hat_straw.png

OUTFIT — drawn on top of Body, covers torso/hips/legs/feet. Leave any
skin-baring areas (open collar, bare arms, bare lower legs) transparent
so the Body layer's skin tone shows through in the right color
automatically, instead of drawing skin color yourself.
  outfit_vest.png
  outfit_sailor.png
  outfit_corsair.png
  outfit_redvest.png

WEAPON — drawn on top of everything (over Hat), held in hand. Equipped
from the Character tab once bought in the Shop; no weapon equipped means
no file is drawn at all.
  weapon_rusty_cutlass.png
  weapon_flintlock.png
  weapon_boarding_axe.png
  weapon_marlinspike.png
  weapon_belaying_pin.png
  weapon_dueling_rapier.png

HEIGHT NEEDS NO ART
---------------------
Height is a slider in the game (80%-120%) that just stretches whichever
composited character is on screen vertically at draw time. You never
need to draw a "short" or "tall" version of anything.

GETTING STARTED
----------------
Draw body_type1.png first — that alone plus the built-in "Bald" +
"No Hat" starters will already render your character on Body Type 1.
Add the rest as you make them; the game only draws whatever it
actually finds, and the Avatar tab's "Art Files" panel tracks exactly
what's still missing.

CURRENT ART SOURCE (2026-07-17)
--------------------------------
The files currently in this folder were auto-cropped from the free
"Mana Seed Character Base" demo pack (Seliel the Shaper), originally
at C:\Users\samue\Desktop\MergePiece\sprites — a 512x512, 8x8-frame
walk/run animation sheet per piece. Only the single frontal idle frame
(row 1, column 1 — top-left 64x64 tile) was cropped out of each sheet,
since the game only draws one static pose. All cropped files are
64x64.

That demo pack only has ONE body shape (no build variation) and a
small handful of hair/hat/outfit pieces, so the mapping into this
game's option list is a best-effort approximation:

  (the body_<build>_<skintone>.png files this pack originally supplied
  are gone now — see "BODY FILES" above, replaced entirely by the 8
  Body Type files from a different source)
  hair_crop.png, hair_messy.png, hair_waves.png, hair_mohawk.png
    -> NOT in the pack (or since deleted); all of Hair is missing —
       see "CURRENT STATE" above
  hat_bandana.png -> pnty (pointy soft cap — closest stand-in, not
                     an actual bandana shape)
  hat_straw.png   -> pfht (farmer's brim hat)
  hat_cap.png, hat_tricorn.png -> NOT in the pack, still missing
  outfit_vest.png   -> fstr (forester tunic/hood)
  outfit_sailor.png -> pfpn (farmer pants, blue/yellow stripes)
  outfit_corsair.png, outfit_redvest.png -> NOT in the pack, still missing
  weapon_*.png -> NOT wired up; the pack's sword/shield sprites use a
                  different frame grid than the paper-doll layers and
                  weren't compatible with a simple crop.

This is a free DEMO pack (see sprites/this is only a demo.txt) meant
only as a placeholder — the pack's own readme says as much. Replace
any of these files with real art anytime; the game just needs the
same filename and the same 64x64 canvas size to stay aligned.
