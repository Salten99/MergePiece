/* ============================================================
   AVATAR CONFIG
   ------------------------------------------------------------
   Every avatar option points at a real PNG file instead of a
   generated pixel grid — see assets/avatar/README.txt for exact
   file names and drawing rules. `file: null` means the option
   needs no art (e.g. Bald, No Hat — just an empty layer).
   Layers draw in order Body -> Outfit -> Hair -> Hat.

   Body Type is one complete, self-contained image per option — each
   file already carries its own build and skin tone baked in (no
   separate Skin Tone axis to combine it with, unlike Hair/Hat/Outfit
   which are separate stacked pieces): body_type<N>.png, N 1-8.

   Height needs no art at all, and is fully independent of Body Type
   — it's a pure vertical scale applied to the finished composite at
   draw time (see heightScale below), same multiplier regardless of
   which body type is selected.
   ============================================================ */
const AVATAR = {
  assetBase: 'assets/avatar/',
  fallbackW: 64, fallbackH: 64, // canvas size used only before any file has loaded
  builds: [
    {key:'type1', label:'Type 1', file:'body_type1.png'}, // starter
    {key:'type2', label:'Type 2', file:'body_type2.png'},
    {key:'type3', label:'Type 3', file:'body_type3.png'},
    {key:'type4', label:'Type 4', file:'body_type4.png'},
    {key:'type5', label:'Type 5', file:'body_type5.png'},
    {key:'type6', label:'Type 6', file:'body_type6.png'},
    {key:'type7', label:'Type 7', file:'body_type7.png'},
    {key:'type8', label:'Type 8', file:'body_type8.png'},
  ],
  // Every piece below except "bald"/"none" and the marked starters carries
  // an `unlock` gate: {hint, check(state)}. Locked pieces still render a
  // dimmed preview in the swatch row so players can see what's coming.
  // `earWidth` (hair only) is the pixel distance between a hairstyle's own
  // two ear-marker pixels (see README "HEAD ALIGNMENT MARKER"), measured
  // once when the file is processed — see HEAD_WIDTH_BY_BUILD above for
  // how it's used to scale that hairstyle per body. Absent/undefined means
  // no measurement yet (or no file), so it draws unscaled (factor 1).
  // TEMPORARY: every hairstyle's `unlock` gate is disabled below (all
  // commented out, not deleted) so all of them are pickable from the
  // start while art gets tested — restore each commented `unlock:` line
  // to put its real progression gate back once testing's done.
  hair: [
    {key:'bald', label:'Bald', file:null}, // starter
    {key:'crop', label:'Short Crop', file:'hair_crop.png'}, // starter
    {key:'braids', label:'Braids', file:'hair_braids.png', earWidth:52}, // starter — first real Body Type-era hair art, added to test the head-alignment marker system
    {key:'waves', label:'Long Waves', file:'hair_waves.png'}, // unlock:{hint:'Reach Veteran on any Crew role', check:()=>bestEverAnyTier('crew')>=4}
    {key:'mohawk', label:'Mohawk', file:'hair_mohawk.png', earWidth:52}, // unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}
    {key:'messy', label:'Messy Black', file:'hair_messy.png'}, // unlock:{hint:'Reach Master on any Crew role', check:()=>bestEverAnyTier('crew')>=8}
  ],
  hats: [
    {key:'none', label:'No Hat', file:null}, // starter
    {key:'bandana', label:'Bandana', file:'hat_bandana.png'}, // starter
    {key:'cap', label:'Flat Cap', file:'hat_cap.png', unlock:{hint:'Recover 3 Ledger Pages', check:()=>state.ledger>=3}},
    {key:'tricorn', label:'Tricorn Hat', file:'hat_tricorn.png', unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'straw', label:'Straw Hat', file:'hat_straw.png', unlock:{hint:'Merge any Ship part to Legendary', check:()=>bestEverAnyTier('ship')>=8}},
  ],
  outfits: [
    {key:'vest', label:'Deckhand Vest', file:'outfit_vest.png'}, // starter
    {key:'sailor', label:'Sailor Stripes', file:'outfit_sailor.png', unlock:{hint:'Reach Veteran on any Crew role', check:()=>bestEverAnyTier('crew')>=4}},
    {key:'corsair', label:'Corsair Coat', file:'outfit_corsair.png', unlock:{hint:'Reach Master on any Crew role', check:()=>bestEverAnyTier('crew')>=8}},
    {key:'redvest', label:'Red Vest & Shorts', file:'outfit_redvest.png', unlock:{hint:'Merge any Ship part to Legendary', check:()=>bestEverAnyTier('ship')>=8}},
  ],
};

function bodyFilename(choices){
  const bodyType = AVATAR.builds.find(b=>b.key===choices.build) || AVATAR.builds[0];
  return bodyType.file;
}

// Height is stored as a pure vertical stretch factor (heightScale) applied
// to the art at draw time, but players think in feet — 5ft (a short human)
// to 20ft (giant territory), with 6ft (an average adult) as the scale=1
// baseline the unscaled art was drawn at.
const HEIGHT_MIN_FT = 5;
const HEIGHT_MAX_FT = 20;
const HEIGHT_BASELINE_FT = 6;
function feetToHeightScale(feet){ return feet / HEIGHT_BASELINE_FT; }
function heightScaleToFeet(scale){ return (scale || 1) * HEIGHT_BASELINE_FT; }

// Fixed content-box size of .avatar-canvas-frame (see styles.css) — kept as
// constants here (instead of measured via getBoundingClientRect) because
// drawAvatarOnCanvas often runs on a canvas that's still detached from the
// document while its parent tree is being built, when layout metrics like
// clientWidth read back as 0.
const AVATAR_FRAME_W = 240;
const AVATAR_FRAME_H = 320;

// The changing-room popup's preview frame (see .changing-room-canvas-frame
// in styles.css) is deliberately bigger than the Character tab's own
// frames above, so the character reads as filling the enlarged
// changing_room.png backdrop rather than looking small inside it.
const CHANGING_ROOM_FRAME_W = 340;
const CHANGING_ROOM_FRAME_H = 460;

// Height is meant to matter in combat, not as a wardrobe preview — so the
// Character/Crew screens (anywhere using .avatar-canvas-frame) only hint at
// growth with a muted version of the real heightScale rather than the full
// 5ft-20ft swing; the stored state.avatar.heightScale is untouched for
// whatever reads the real value later (e.g. combat sizing). This also
// controls how much headroom the frame reserves for a maxed-out (20ft)
// character, which sets the baseline (6ft) character's own on-screen size
// — a smaller damping value reserves less headroom, so the default
// character renders bigger, at the cost of a maxed-out character looking
// less dramatically taller by comparison (that tradeoff is the whole
// reason this is a tunable constant instead of a fixed frame fit). 0.25
// means a maxed-out (20ft) character comes out about 58% taller than the
// baseline (6ft) one — a clearly visible "giant" effect when dragging the
// slider to the top — while the baseline still renders reasonably large.
const EDIT_PREVIEW_HEIGHT_DAMPING = 0.25;

// All 8 Body Type files were normalized onto a shared 240x280 canvas
// (cropped to content, rescaled, then placed with a fixed 6%-of-height
// margin below the feet) so they share one foot-margin fraction just like
// the old per-build sprite sheets did. Used to keep feet planted at a
// consistent level instead of the whole canvas (feet + that empty margin)
// just being bottom-aligned, which would let the margin grow/shrink with
// scale and drag the feet along with it. Re-measure this if the art's crop
// convention ever changes.
const AVATAR_FOOT_MARGIN_FRACTION = 0.06;

// filename -> {img, status: 'loading'|'loaded'|'missing'}. Fetched lazily
// and cached, so re-requesting the same file is free.
const avatarAssetCache = {};
function getAvatarAsset(filename){
  if(!filename) return null;
  if(avatarAssetCache[filename]) return avatarAssetCache[filename];
  const entry = { img: new Image(), status: 'loading' };
  entry.img.onload = ()=>{ entry.status = 'loaded'; renderAll(); };
  entry.img.onerror = ()=>{ entry.status = 'missing'; renderAll(); };
  entry.img.src = AVATAR.assetBase + filename;
  avatarAssetCache[filename] = entry;
  return entry;
}

function allAvatarFiles(){
  const bodyFiles = AVATAR.builds.map(bu=>bu.file);
  const layerFiles = [...AVATAR.hair, ...AVATAR.hats, ...AVATAR.outfits, ...WEAPON_POOL].map(o=>o.file).filter(Boolean);
  return [...bodyFiles, ...layerFiles];
}

// Hat/Outfit/Weapon art is still the old 64x64 Mana Seed placeholder set
// (see assets/avatar/README.txt) — a different canvas size and style than
// the new Body Type art, so layering it on top renders stretched and
// misplaced instead of lining up. Hidden everywhere (Character tab, Crew
// tab, changing room, wardrobe swatch previews) until matching art
// exists — flip back to true once it does. Selection/state is untouched,
// this only controls what actually gets drawn. Hair is exempt (see
// bodyFilename/hair handling below) — its old placeholder files were
// deleted outright rather than just hidden, so there's currently no hair
// art to mis-line-up at all; whatever hair file gets dropped in later
// (matching the new Body Type canvas) shows up — and recolors via the
// Hair Color slider — immediately, no code changes needed.
const WARDROBE_LAYERS_ENABLED = false;

// Every hair file should be drawn on the shared 240x280 canvas with its
// own crown/head-top reference point at (120, 28) — see assets/avatar/
// README.txt "HEAD ALIGNMENT MARKER". Each Body Type file's actual crown
// position was measured precisely from its own magenta marker pixel
// (same convention, stripped out during art processing) and recorded
// here as an (dx, dy) offset from that (120, 28) reference, so the hair
// layer gets nudged to land exactly on every body's real head instead of
// assuming they're all identical. Most are within a few px (natural
// per-pose variation); Body Types 7/8 ("Huge") differ the most since
// they're scaled up taller than the rest, pushing their heads higher.
// Re-measure (find the marker, or re-add one) and update this table if
// any body file ever gets redrawn.
// The fixed reference crown position every hair file is drawn against
// (see assets/avatar/README.txt "HEAD ALIGNMENT MARKER") — a hair file's
// own marker should sit here before it's stripped out during processing.
const HAIR_ANCHOR_X = 120;
const HAIR_ANCHOR_Y = 28;

const HEAD_ALIGN_OFFSET_BY_BUILD = {
  type1: { dx: 4,  dy: 0 },
  type2: { dx: -3, dy: 3 },
  type3: { dx: 2,  dy: 0 },
  type4: { dx: -1, dy: 0 },
  type5: { dx: 2,  dy: 0 },
  type6: { dx: 0,  dy: 0 },
  type7: { dx: 6,  dy: -10 },
  type8: { dx: 6,  dy: -10 },
};

// Head width in pixels at "ear level" (roughly 20px below the crown, the
// widest the head gets before the silhouette flares out into shoulders)
// on the shared 240x280 canvas — pixel-measured by hand from each body's
// own bald silhouette, since the body files only carry a crown marker,
// not the two ear markers hair files get. A hairstyle's own two ear
// markers (see assets/avatar/README.txt "HEAD ALIGNMENT MARKER") give
// its width at the same reference point; dividing this by that gives the
// scale factor to draw that hairstyle at on this particular body, so a
// "Slight" build's hair doesn't come out sized for a "Huge" head or vice
// versa. Re-measure/update if a body file ever gets redrawn.
const HEAD_WIDTH_BY_BUILD = {
  type1: 35, type2: 42, type3: 38, type4: 36,
  type5: 43, type6: 45, type7: 45, type8: 53,
};

function drawAvatarOnCanvas(canvas, choices){
  const hair = AVATAR.hair.find(h=>h.key===choices.hair) || AVATAR.hair[0];
  const hat = AVATAR.hats.find(h=>h.key===choices.hat) || AVATAR.hats[0];
  const outfit = AVATAR.outfits.find(o=>o.key===choices.outfit) || AVATAR.outfits[0];
  const weapon = choices.weapon && WEAPON_POOL.find(w=>w.key===choices.weapon);
  // Weapon draws last, on top of everything — held in hand.
  const layers = [
    bodyFilename(choices),
    WARDROBE_LAYERS_ENABLED && outfit.file,
    hair.file,
    WARDROBE_LAYERS_ENABLED && hat.file,
    WARDROBE_LAYERS_ENABLED && weapon && weapon.file,
  ];

  // All art files are required to share one canvas size (see README) —
  // use whichever one has actually loaded to size the canvas.
  let w = AVATAR.fallbackW, h = AVATAR.fallbackH;
  for(const filename of layers){
    const asset = filename && getAvatarAsset(filename);
    if(asset && asset.status==='loaded'){ w = asset.img.naturalWidth; h = asset.img.naturalHeight; break; }
  }

  // Scale width and height together so taller characters (up to the 20ft
  // giant end of the slider) grow proportionally instead of stretching
  // vertically like a funhouse mirror.
  const heightScale = choices.heightScale || 1;
  const dw = Math.max(1, Math.round(w * heightScale));
  const dh = Math.max(1, Math.round(h * heightScale));

  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, dw, dh);

  // The big preview canvases sit inside a fixed-size .avatar-canvas-frame —
  // scale the canvas's on-screen (CSS) size so it hints at the chosen
  // height without resizing the frame itself. Height is meant to actually
  // matter in combat, not on the wardrobe screens, so only a damped
  // fraction of the real height difference shows up here (see
  // EDIT_PREVIEW_HEIGHT_DAMPING). Swatch thumbnails aren't wrapped in that
  // frame, so they fall through to their own CSS sizing untouched.
  if(canvas.parentElement && canvas.parentElement.classList.contains('avatar-canvas-frame')){
    const isChangingRoom = canvas.parentElement.classList.contains('changing-room-canvas-frame');
    const frameW = isChangingRoom ? CHANGING_ROOM_FRAME_W : AVATAR_FRAME_W;
    const frameH = isChangingRoom ? CHANGING_ROOM_FRAME_H : AVATAR_FRAME_H;
    const maxScale = HEIGHT_MAX_FT / HEIGHT_BASELINE_FT;
    const dampedScale = 1 + (heightScale - 1) * EDIT_PREVIEW_HEIGHT_DAMPING;
    const dampedMaxScale = 1 + (maxScale - 1) * EDIT_PREVIEW_HEIGHT_DAMPING;
    const pxPerUnit = Math.min(frameW / (w * dampedMaxScale), frameH / (h * dampedMaxScale));
    const displayW = w * dampedScale * pxPerUnit;
    const displayH = h * dampedScale * pxPerUnit;
    canvas.style.width = Math.round(displayW) + 'px';
    canvas.style.height = Math.round(displayH) + 'px';

    // Anchor the character's actual feet to the frame's ground line, not
    // just the canvas's bottom edge — the empty margin below the feet
    // scales along with everything else, so bottom-aligning the raw canvas
    // would make feet drift up and down as height changes.
    const pxPerSourcePixel = displayH / h;
    const footGapCss = AVATAR_FOOT_MARGIN_FRACTION * h * pxPerSourcePixel;
    canvas.style.bottom = Math.round(-footGapCss) + 'px';
  }

  layers.forEach((filename, idx)=>{
    const asset = filename && getAvatarAsset(filename);
    if(!asset || asset.status!=='loaded') return;
    const isHairLayer = idx===2;
    // Position (and, for hair, scale) this layer to match this particular
    // body's own head — see HEAD_ALIGN_OFFSET_BY_BUILD/HEAD_WIDTH_BY_BUILD
    // above. Every other layer draws at (0,0), full size, since body/
    // outfit/hat/weapon are all expected to already share the body's own
    // coordinates exactly.
    let drawW = dw, drawH = dh, destX = 0, destY = 0;
    if(isHairLayer){
      const headOffset = HEAD_ALIGN_OFFSET_BY_BUILD[choices.build] || {dx:0,dy:0};
      const bodyHeadWidth = HEAD_WIDTH_BY_BUILD[choices.build];
      const hairScale = (bodyHeadWidth && hair.earWidth) ? (bodyHeadWidth / hair.earWidth) : 1;
      drawW = dw * hairScale;
      drawH = dh * hairScale;
      // Keep the hair's own crown reference point (HAIR_ANCHOR_X/Y) fixed
      // at the body's real crown (reference point + this build's offset)
      // regardless of hairScale, so scaling grows/shrinks the hairstyle
      // around the head instead of sliding it off to one side.
      destX = (dw/w) * ((HAIR_ANCHOR_X + headOffset.dx) - HAIR_ANCHOR_X*hairScale);
      destY = (dh/h) * ((HAIR_ANCHOR_Y + headOffset.dy) - HAIR_ANCHOR_Y*hairScale);
    }
    if(isHairLayer && choices.hairColor!=null){
      ctx.save();
      ctx.filter = hairSpectrumFilter(choices.hairColor);
      ctx.drawImage(asset.img, 0, 0, w, h, destX, destY, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(asset.img, 0, 0, w, h, destX, destY, drawW, drawH);
    }

    // Eyes are baked into the body art (not a separate layer), so
    // recoloring them means re-drawing just that one small region, clipped,
    // with a color filter — everything else on the body layer (skin tone
    // etc.) is untouched since the clip keeps the filtered redraw confined
    // to the eye pixels. See EYE_REGION below for where that region is and
    // why sepia() has to come before hue-rotate().
    const isBodyLayer = idx===0;
    if(isBodyLayer && choices.eyeColor!=null){
      ctx.save();
      ctx.beginPath();
      ctx.rect(EYE_REGION.x*(dw/w), EYE_REGION.y*(dh/h), EYE_REGION.w*(dw/w), EYE_REGION.h*(dh/h));
      ctx.clip();
      ctx.filter = recolorFilter(choices.eyeColor);
      ctx.drawImage(asset.img, 0, 0, w, h, 0, 0, dw, dh);
      ctx.restore();
    }
  });
}

// Source-canvas (64x64) bounding box around both eyes on the body art —
// hand-measured by sampling body_lean_fair.png and body_broad_fair.png
// pixel-by-pixel (both matched, consistent with the avatar README's "same
// head position every time" rule). A little padding beyond the exact dark
// pixels (x:26-35, y:23-26) so antialiased edge pixels get caught too.
const EYE_REGION = { x:24, y:21, w:14, h:8 };

// A hue-rotate alone does nothing to the near-black/near-white pixels this
// art actually uses for hair shading and eye pixels, since hue-rotate can
// only shift a color's EXISTING hue — it can't invent one for an
// achromatic (zero-saturation) pixel. sepia(1) first pushes everything
// toward a fixed warm brown regardless of input saturation (the standard
// trick for recoloring black/gray art with CSS filters), which hue-rotate
// can then actually spin to the chosen hue; saturate() punches the result
// back up to a vivid color instead of a muddy sepia-brown.
function recolorFilter(hueDeg){
  return `sepia(1) saturate(6) hue-rotate(${hueDeg}deg)`;
}

// Hair Color's own filter — a single 0-100 slider that sweeps white (0)
// through the full rainbow (middle) to black (100), instead of just
// hue-rotating through saturated colors like recolorFilter() above.
// brightness() is what reaches the achromatic ends: cranked up with
// saturation zeroed out approximates white, cranked down to 0 crushes
// everything to black regardless of hue. See HAIR_SPECTRUM_WHITE_END/
// BLACK_START below for the three zones' exact boundaries — keep in
// sync with the gradient stops on .hue-slider in styles.css so the
// slider's own track visually matches what it does.
const HAIR_SPECTRUM_WHITE_END = 15;
const HAIR_SPECTRUM_BLACK_START = 85;
function hairSpectrumFilter(t){
  if(t <= HAIR_SPECTRUM_WHITE_END){
    const p = t / HAIR_SPECTRUM_WHITE_END; // 0 (white) -> 1 (first hue)
    return `sepia(1) saturate(${p*6}) hue-rotate(0deg) brightness(${3.2 - p*2.2})`;
  }
  if(t >= HAIR_SPECTRUM_BLACK_START){
    const p = (t - HAIR_SPECTRUM_BLACK_START) / (100 - HAIR_SPECTRUM_BLACK_START); // 0 (last hue) -> 1 (black)
    return `sepia(1) saturate(6) hue-rotate(360deg) brightness(${1 - p})`;
  }
  const hueDeg = (t - HAIR_SPECTRUM_WHITE_END) / (HAIR_SPECTRUM_BLACK_START - HAIR_SPECTRUM_WHITE_END) * 360;
  return `sepia(1) saturate(6) hue-rotate(${hueDeg}deg)`;
}

