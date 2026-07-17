MERGE PIECE — ISLAND SCENE ART
================================

Clicking any reachable island on the World Map opens a detail view
with a scene image. There are ~70 islands total across 3 areas —
drawing a fully unique painting for every single one isn't a
reasonable art budget, so the game reuses a small pool of GENERIC
scenes across ordinary islands, and reserves real unique art for the
handful of islands that actually matter: each area's boss, and the
shared shop/trading-post scene.

Which generic scene a given island gets is picked deterministically
from its position in that area's path (not random), so the same
island always shows the same scene across reloads — you don't need
to know or care which specific islands get which number, just draw
all 6 generics and they'll get spread across every area automatically.

Refresh the browser after adding a file. Missing files fall back to a
plain "🏝️ [island name] — Art not drawn yet" placeholder, so nothing
looks broken while you work through the list.

SIZE
-----
Any consistent size works — these aren't layered/stacked like the
avatar or ship art, just one flat image each. Something landscape
(e.g. 280x160) fits the detail panel best. Transparent background not
required (these can be fully painted scenes, unlike the layered PNGs
elsewhere) — PNG or JPG both work here since there's no compositing.

FILES NEEDED
------------
Generic island scenes (reused across all 3 areas):
  island_scene_1.png
  island_scene_2.png
  island_scene_3.png
  island_scene_4.png
  island_scene_5.png
  island_scene_6.png

Boss scenes (one per area — these are the payoff moment at the end
of each branching path, worth making distinct):
  island_scene_boss_shattered_reef.png
  island_scene_boss_ashfall_strait.png
  island_scene_boss_drowned_expanse.png

Shop scene (shared by the one trading-post island in each area):
  island_scene_shop.png

GETTING STARTED
----------------
Draw island_scene_1.png and refresh — open the World Map, click any
available (non-locked) island, and you should see it show up in the
detail panel (roughly 1 in 6 islands will happen to use scene 1;
click around if the first one you try doesn't). Add the rest whenever.
