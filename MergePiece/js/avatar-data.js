/* ============================================================
   AVATAR CONFIG
   ------------------------------------------------------------
   Every avatar option points at a real PNG file instead of a
   generated pixel grid — see assets/avatar/README.txt for exact
   file names and drawing rules. `file: null` means the option
   needs no art (e.g. Bald, No Hat — just an empty layer).
   Layers draw in order Body -> Outfit -> Hair -> Hat.

   Body art has to encode Build + Skin Tone together in one image
   (they reshape the same silhouette, unlike Hair/Hat/Outfit which
   are separate stacked pieces) — its filename is built from both:
   body_<build>_<skin>.png. Build intentionally combines physical
   trait + muscle size into one axis (a handful of presets) rather
   than two independent sliders, to keep the body art list from
   multiplying out of control; the preset labels are deliberately
   non-gendered so the art itself carries whatever presentation a
   player picks.

   Height needs no art at all — it's a pure vertical scale applied
   to the finished composite at draw time (see heightScale below).
   ============================================================ */
const AVATAR = {
  assetBase: 'assets/avatar/',
  fallbackW: 64, fallbackH: 64, // canvas size used only before any file has loaded
  builds: [
    {key:'slight', label:'Slight'}, // starter
    {key:'lean', label:'Lean'}, // starter
    {key:'sturdy', label:'Sturdy'}, // starter
    {key:'broad', label:'Broad'}, // starter
  ],
  skinTones: [
    {key:'fair', label:'Fair'},
    {key:'tan', label:'Tan'},
    {key:'bronze', label:'Bronze'},
    {key:'deep', label:'Deep Brown'},
    {key:'olive', label:'Olive'},
  ],
  // Every piece below except "bald"/"none" and the marked starters carries
  // an `unlock` gate: {hint, check(state)}. Locked pieces still render a
  // dimmed preview in the swatch row so players can see what's coming.
  hair: [
    {key:'bald', label:'Bald', file:null}, // starter
    {key:'crop', label:'Short Crop', file:'hair_crop.png'}, // starter
    {key:'waves', label:'Long Waves', file:'hair_waves.png', unlock:{hint:'Reach Veteran on any Crew role', check:()=>bestEverAnyTier('crew')>=4}},
    {key:'mohawk', label:'Mohawk', file:'hair_mohawk.png', unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'messy', label:'Messy Black', file:'hair_messy.png', unlock:{hint:'Reach Master on any Crew role', check:()=>bestEverAnyTier('crew')>=8}},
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
  return `body_${choices.build}_${choices.skin}.png`;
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

// Height is meant to matter in combat, not as a wardrobe preview — so the
// Character/Crew screens (anywhere using .avatar-canvas-frame) only hint at
// growth with a muted version of the real heightScale rather than the full
// 5ft-20ft swing. 0.2 means only 20% of the true size difference shows up
// here; the stored state.avatar.heightScale is untouched for whatever reads
// the real value later (e.g. combat sizing).
const EDIT_PREVIEW_HEIGHT_DAMPING = 0.2;

// Every avatar layer is cropped from the same pose/grid cell of the source
// sprite sheet (see assets/avatar/README.txt), so the empty transparent gap
// between the character's feet and the bottom of the canvas is the same
// fraction of image height across all of them: 20px of empty space under
// the feet out of a 64px-tall file. Used to keep feet planted at a
// consistent level instead of the whole canvas (feet + that empty margin)
// just being bottom-aligned, which would let the margin grow/shrink with
// scale and drag the feet along with it. Re-measure this if the art's crop
// convention ever changes.
const AVATAR_FOOT_MARGIN_FRACTION = 20 / 64;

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
  const bodyFiles = [];
  AVATAR.builds.forEach(bu=> AVATAR.skinTones.forEach(sk=>{
    bodyFiles.push(bodyFilename({build:bu.key, skin:sk.key}));
  }));
  const layerFiles = [...AVATAR.hair, ...AVATAR.hats, ...AVATAR.outfits, ...WEAPON_POOL].map(o=>o.file).filter(Boolean);
  return [...bodyFiles, ...layerFiles];
}

function drawAvatarOnCanvas(canvas, choices){
  const hair = AVATAR.hair.find(h=>h.key===choices.hair) || AVATAR.hair[0];
  const hat = AVATAR.hats.find(h=>h.key===choices.hat) || AVATAR.hats[0];
  const outfit = AVATAR.outfits.find(o=>o.key===choices.outfit) || AVATAR.outfits[0];
  const weapon = choices.weapon && WEAPON_POOL.find(w=>w.key===choices.weapon);
  // Weapon draws last, on top of everything — held in hand.
  const layers = [bodyFilename(choices), outfit.file, hair.file, hat.file, weapon && weapon.file];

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
    const maxScale = HEIGHT_MAX_FT / HEIGHT_BASELINE_FT;
    const dampedScale = 1 + (heightScale - 1) * EDIT_PREVIEW_HEIGHT_DAMPING;
    const dampedMaxScale = 1 + (maxScale - 1) * EDIT_PREVIEW_HEIGHT_DAMPING;
    const pxPerUnit = Math.min(AVATAR_FRAME_W / (w * dampedMaxScale), AVATAR_FRAME_H / (h * dampedMaxScale));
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

  layers.forEach(filename=>{
    const asset = filename && getAvatarAsset(filename);
    if(asset && asset.status==='loaded') ctx.drawImage(asset.img, 0, 0, w, h, 0, 0, dw, dh);
  });
}

