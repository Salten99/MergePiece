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

BODY FILES (Build + Skin Tone, both baked into one image)
-------------------------------------------------------------
Build and Skin Tone both reshape/recolor the SAME body silhouette, so
unlike Hair/Hat/Outfit they can't be separate stacked layers — each
combination needs its own fully-drawn file:

  body_<build>_<skintone>.png

Build — this is a combined "physical trait + muscle size" axis on
purpose, so the option labels are deliberately generic (not "male" or
"female") and the art itself carries whatever presentation you draw:
  slight
  lean
  sturdy
  broad

Skin tones:
  fair
  tan
  bronze
  deep
  olive

The full body file list is every build x every skin tone (20 files
total), e.g.:
  body_slight_fair.png
  body_slight_tan.png
  body_slight_bronze.png
  body_slight_deep.png
  body_slight_olive.png
  body_lean_fair.png
  ...and so on through lean / sturdy / broad. Head, neck, arms, and
  hands only — leave the torso and legs area BLANK/transparent, since
  the Outfit file draws those (and an outfit that bares skin, like an
  open vest, should show the Body layer's skin tone showing through
  underneath).

You don't need all 20 before anything renders — draw ONE combination
first (e.g. body_lean_fair.png) to prove the pipeline works, then fill
in the rest as you go.

HAIR — drawn on top of Body, hidden under Hat wherever they overlap.
"Bald" needs no file (it's just an empty layer).
  hair_crop.png
  hair_waves.png
  hair_mohawk.png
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
Draw body_lean_fair.png first — that alone plus the built-in "Bald" +
"No Hat" starters will already render your character on the Lean
build / Fair skin combination. Add the rest as you make them; the
game only draws whatever it actually finds, and the Avatar tab's "Art
Files" panel tracks exactly what's still missing.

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

  body_<build>_fair/tan/olive/bronze/deep.png
    -> all 4 builds reuse the same "humn" body art per skin tone
       (v00/v02/v03/v05/v08); the pack has no distinct body shapes.
  hair_crop.png   -> bob1 (short bob)
  hair_messy.png  -> dap1 (short tousled)
  hair_waves.png, hair_mohawk.png -> NOT in the pack, still missing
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
