/* ============================================================
   AVATAR CONFIG — GandalfHardcore layered sheets
   ------------------------------------------------------------
   The avatar is composited from GandalfHardcore layer sheets in
   assets/gh/ (copied in by tools/sprites/game_assets.py; that folder
   is git-ignored because the licence forbids redistributing the art).
   Every sheet is 800x448 = 10 frames x 7 rows of 80x64; the game
   draws the first idle frame.

   Layer order: body -> bottom -> top -> feet -> hair -> hat -> hand item.
   Per layer, in this order:
     1. Body type: a remap sheet (types/<sex>_<type>.png; R = source x,
        G = source y, A = filled) moves every layer's pixels the same
        way, so clothes and hats fit every build. Standard has no map.
     2. Body only: the touch-up layer (types/<sex>_<type>_touchup.png)
        is painted on top; magenta #ff00ff erases the body pixel.
     3. Palette swap: the body's master skin ramp -> the chosen tone;
        recolourable hair's black ramp -> the chosen hair colour.
   Same pipeline as the art lab (tools/sprites/customizer.html).
   ============================================================ */
const GH_BASE = 'assets/gh/';
const GH_FRAME_W = 80, GH_FRAME_H = 64;
// The part of the idle frame that's drawn: the union of every layer on
// every body type, both sexes (measured from the sheets), so nothing is
// clipped and every character stands on the same baseline.
const AVATAR_CROP = { x:20, y:6, w:40, h:58 };

const SKIN_RAMPS = [
  ['#fef0e4','#f3d0c4','#dea99f','#b86a6a'],
  ['#f4cfa9','#e9b5a3','#cc8b7e','#8e5252'],
  ['#cc8d67','#b97b67','#a2675a','#6a413d'],
  ['#af6a49','#9a5c49','#875548','#533833'],
  ['#824a4d','#713d45','#5b3138','#422433'],
];
const HAIR_BLACK_RAMP = ['#0a0b08','#171514','#232220','#383633']; // every recolourable hair is drawn in this ramp

// The player sees the sex as 'Body Type' and the build as 'Body Shape'.
const AVATAR_SEXES = [{id:'male', name:'Body Type 1'}, {id:'female', name:'Body Type 2'}];
const AVATAR_BODY_TYPES = [
  {id:'standard', name:'Standard'}, {id:'short', name:'Short'}, {id:'slim', name:'Slim'},
  {id:'broad', name:'Broad'}, {id:'heavy', name:'Heavy'}, {id:'muscular', name:'Muscular'},
];
const both = (m, f)=>({male: m, female: f ?? m});

const AVATAR = {
  builds: AVATAR_SEXES.flatMap(s=>AVATAR_BODY_TYPES.map(t=>(
    {key:`${s.id}_${t.id}`, label:`${s.name} · ${t.name}`, sex:s.id, type:t.id}))),
  skins: SKIN_RAMPS.map((ramp, i)=>({key:`tone${i+1}`, label:`Tone ${i+1}`, ramp})),
  // Hair 3, 9 and 10 have fixed colours; the rest take the Hair Color slider.
  hair: [
    {key:'bald', label:'Bald', files:null},
    ...Array.from({length:16}, (_, i)=>({
      key:`hair_${i+1}`, label:`Hair ${i+1}`,
      files: both(`hair/male/hair_${i+1}.png`, `hair/female/hair_${i+1}.png`),
      recolor: ![3, 9, 10].includes(i+1),
    })),
  ],
  // Only hats the pack has for both bodies. Every piece except the starters
  // carries an `unlock` gate: {hint, check(state)}.
  hats: [
    {key:'none', label:'No Hat', files:null},
    {key:'cap_red', label:'Red Cap', files: both('hats/male/male_red_cap.png', 'hats/female/female_red_cap.png')},
    {key:'cap_blue', label:'Blue Cap', files: both('hats/male/male_blue_cap.png', 'hats/female/female_blue_cap.png'), unlock:{hint:'Recover 3 Ledger Pages', check:()=>state.ledger>=3}},
    {key:'cap_green', label:'Green Cap', files: both('hats/male/male_green_cap.png', 'hats/female/female_green_cap.png'), unlock:{hint:'Recover 3 Ledger Pages', check:()=>state.ledger>=3}},
    {key:'cap_orange', label:'Orange Cap', files: both('hats/male/male_orange_cap.png', 'hats/female/female_orange_cap.png'), unlock:{hint:'Recover 3 Ledger Pages', check:()=>state.ledger>=3}},
    {key:'cap_purple', label:'Purple Cap', files: both('hats/male/male_purple_cap.png', 'hats/female/female_purple_cap.png'), unlock:{hint:'Recover 3 Ledger Pages', check:()=>state.ledger>=3}},
    {key:'feather_red', label:'Red Feathered Hat', files: both('hats/male/male_hat2.png', 'hats/female/female_hat1.png'), unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'feather_blue', label:'Blue Feathered Hat', files: both('hats/male/male_hat3.png', 'hats/female/female_hat2.png'), unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'feather_green', label:'Green Feathered Hat', files: both('hats/male/male_hat1.png', 'hats/female/female_hat3.png'), unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'feather_purple', label:'Purple Feathered Hat', files: both('hats/male/male_hat4.png', 'hats/female/female_hat4.png'), unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'feather_orange', label:'Orange Feathered Hat', files: both('hats/male/male_hat5.png', 'hats/female/female_hat5.png'), unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'straw', label:'Straw Hat', files: both('hats/male/farming_hat_m.png', 'hats/female/farming_hat_f.png'), unlock:{hint:'Merge any Ship part to Legendary', check:()=>bestEverAnyTier('ship')>=8}},
    {key:'mining', label:'Mining Helmet', files: both('hats/male/male_mining_helmet.png', 'hats/female/female_mining_helmet.png'), unlock:{hint:'Merge any Ship part to Legendary', check:()=>bestEverAnyTier('ship')>=8}},
    {key:'santa', label:'Santa Hat', files: both('hats/male/male_santa_hat.png', 'hats/female/female_santa_hat.png'), unlock:{hint:'Reach Master on any Crew role', check:()=>bestEverAnyTier('crew')>=8}},
  ],
  // An outfit is a set of clothing layers per body (bottom, top, feet order).
  // The first four keep their old keys so saves and unlocks carry over.
  outfits: [
    {key:'vest', label:'Deckhand', files: both(
      ['clothing/male/pants.png', 'clothing/male/shirt.png', 'clothing/male/boots.png'],
      ['clothing/female/skirt.png', 'clothing/female/red_bodice_long_sleeves.png', 'clothing/female/boots.png'])},
    {key:'sailor', label:'Sailor Blues', files: both(
      ['clothing/male/blue_pants.png', 'clothing/male/blue_shirt_v2.png', 'clothing/male/shoes.png'],
      ['clothing/female/short_skirt.png', 'clothing/female/blue_corset_long_sleeves.png', 'clothing/female/boots.png']),
      unlock:{hint:'Reach Veteran on any Crew role', check:()=>bestEverAnyTier('crew')>=4}},
    {key:'corsair', label:'Corsair Purple', files: both(
      ['clothing/male/purple_pants.png', 'clothing/male/purple_shirt_v2.png', 'clothing/male/boots.png'],
      ['clothing/female/skirt.png', 'clothing/female/purple_corset_v2_long_sleeves.png', 'clothing/female/black_thigh_high_boots.png']),
      unlock:{hint:'Reach Master on any Crew role', check:()=>bestEverAnyTier('crew')>=8}},
    {key:'redvest', label:'Beachcomber', files: both(
      ['clothing/male/red_swim_trunks.png'],
      ['clothing/female/red_bikini.png']),
      unlock:{hint:'Merge any Ship part to Legendary', check:()=>bestEverAnyTier('ship')>=8}},
    {key:'greenwood', label:'Greenwood', files: both(
      ['clothing/male/green_pants.png', 'clothing/male/green_shirt_v2.png', 'clothing/male/boots.png'],
      ['clothing/female/long_dress_green.png']),
      unlock:{hint:'Recover 3 Ledger Pages', check:()=>state.ledger>=3}},
    {key:'sunset', label:'Sunset Orange', files: both(
      ['clothing/male/orange_pants.png', 'clothing/male/orange_shirt_v2.png', 'clothing/male/shoes.png'],
      ['clothing/female/short_skirt.png', 'clothing/female/orange_corset_long_sleeves.png', 'clothing/female/brown_thigh_high_boots.png']),
      unlock:{hint:'Launch your first Fleet ship', check:()=>state.fleet.length>=1}},
    {key:'armoured', label:'Armoured', files: both(
      ['clothing/male/split_hose.png', 'clothing/male/chainmail.png', 'clothing/male/boots.png'],
      ['clothing/female/skirt.png', 'clothing/female/armored_corset.png', 'clothing/female/black_thigh_high_boots.png']),
      unlock:{hint:'Merge any Ship part to Legendary', check:()=>bestEverAnyTier('ship')>=8}},
  ],
};

// Shop weapons drawn with the pack's hand items. Weapons without an entry
// here (Flintlock Pistol, Marlinspike) have no art in the pack, so nothing
// is drawn in the hand for them.
const WEAPON_HAND_ITEM = {
  rusty_cutlass: 'bronze_sword',
  dueling_rapier: 'iron_sword',
  boarding_axe: 'iron_axe',
  belaying_pin: 'stick',
};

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
// The changing-room popup's preview frame (see .changing-room-canvas-frame).
const CHANGING_ROOM_FRAME_W = 300;
const CHANGING_ROOM_FRAME_H = 400;
// The Character tab's preview frame (.editor-canvas-frame): 30% bigger than the base one.
const EDITOR_FRAME_W = 288;
const EDITOR_FRAME_H = 384;

// Height is meant to matter in combat, not as a wardrobe preview — so the
// Character/Crew screens only hint at growth with a muted version of the
// real heightScale. 0.25 means a maxed-out (20ft) character comes out about
// 58% taller than the baseline (6ft) one.
const EDIT_PREVIEW_HEIGHT_DAMPING = 0.25;

/* ---------------- loading ---------------- */
// path -> {img, status:'loading'|'loaded'|'missing', px}. px is the first
// idle frame's RGBA pixels, read once.
const ghSheetCache = {};
let avatarRenderQueued = false;
function queueAvatarRender(){
  if(avatarRenderQueued) return;
  avatarRenderQueued = true;
  requestAnimationFrame(()=>{ avatarRenderQueued = false; renderAll(); });
}
function getAvatarAsset(path){
  if(!path) return null;
  if(ghSheetCache[path]) return ghSheetCache[path];
  const entry = { img: new Image(), status: 'loading', px: null };
  entry.img.onload = ()=>{ entry.status = 'loaded'; queueAvatarRender(); };
  entry.img.onerror = ()=>{ entry.status = 'missing'; queueAvatarRender(); };
  entry.img.src = GH_BASE + path;
  ghSheetCache[path] = entry;
  return entry;
}
// First idle frame's pixels; null while loading, 'missing' if the file isn't there.
function idleFramePixels(path){
  const e = getAvatarAsset(path);
  if(e.status==='missing') return 'missing';
  if(e.status!=='loaded') return null;
  if(!e.px){
    const c = document.createElement('canvas');
    c.width = GH_FRAME_W; c.height = GH_FRAME_H;
    const x = c.getContext('2d');
    x.drawImage(e.img, 0, 0, GH_FRAME_W, GH_FRAME_H, 0, 0, GH_FRAME_W, GH_FRAME_H);
    e.px = x.getImageData(0, 0, GH_FRAME_W, GH_FRAME_H).data;
  }
  return e.px;
}

/* ---------------- choices -> layers ---------------- */
function avatarBuild(choices){ return AVATAR.builds.find(b=>b.key===choices.build) || AVATAR.builds[0]; }
function avatarSkin(choices){ return AVATAR.skins.find(s=>s.key===choices.skin) || AVATAR.skins[0]; }
function weaponHandFile(weaponKey, sex){
  const item = WEAPON_HAND_ITEM[weaponKey];
  return item ? `hand/${sex}/${item}.png` : null;
}

// Every file a set of choices draws, in layer order, tagged with what it is.
function avatarLayers(choices){
  const b = avatarBuild(choices), sex = b.sex;
  const hair = AVATAR.hair.find(h=>h.key===choices.hair) || AVATAR.hair[0];
  const hat = AVATAR.hats.find(h=>h.key===choices.hat) || AVATAR.hats[0];
  const outfit = AVATAR.outfits.find(o=>o.key===choices.outfit) || AVATAR.outfits[0];
  const layers = [{path:`body_${sex}.png`, kind:'body'}];
  (outfit.files ? outfit.files[sex] : []).forEach(p=>layers.push({path:p, kind:'item'}));
  if(hair.files) layers.push({path:hair.files[sex], kind: hair.recolor ? 'hair' : 'item'});
  if(hat.files) layers.push({path:hat.files[sex], kind:'item'});
  const hand = choices.weapon && weaponHandFile(choices.weapon, sex);
  if(hand) layers.push({path:hand, kind:'item'});
  return layers;
}

/* ---------------- hair colour ---------------- */
// Hair Color is one 0-100 slider: white (0) -> the full rainbow -> black
// (100); null means the hair's own colour. Each position becomes a
// 4-shade ramp (dark -> light) that replaces the black master ramp.
const HAIR_SPECTRUM_WHITE_END = 15;
const HAIR_SPECTRUM_BLACK_START = 85;
const HAIR_L_COLOR = [14, 27, 40, 55], HAIR_L_WHITE = [42, 62, 80, 93], HAIR_L_BLACK = [4, 8, 13, 19];
function hslHex(h, s, l){
  s /= 100; l /= 100;
  const k = n=>(n + h/30) % 12, a = s * Math.min(l, 1-l);
  const f = n=>Math.round(255 * (l - a * Math.max(-1, Math.min(k(n)-3, 9-k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
function hairRamp(t){
  if(t==null) return null;
  const mix = (a, b, p)=>a.map((v,i)=>v + (b[i]-v)*p);
  if(t <= HAIR_SPECTRUM_WHITE_END){
    const p = t / HAIR_SPECTRUM_WHITE_END;
    return mix(HAIR_L_WHITE, HAIR_L_COLOR, p).map(l=>hslHex(0, 70*p, l));
  }
  if(t >= HAIR_SPECTRUM_BLACK_START){
    const p = (t - HAIR_SPECTRUM_BLACK_START) / (100 - HAIR_SPECTRUM_BLACK_START);
    return mix(HAIR_L_COLOR, HAIR_L_BLACK, p).map(l=>hslHex(359, 70*(1-p), l));
  }
  const hue = (t - HAIR_SPECTRUM_WHITE_END) / (HAIR_SPECTRUM_BLACK_START - HAIR_SPECTRUM_WHITE_END) * 360;
  return HAIR_L_COLOR.map(l=>hslHex(hue, 70, l));
}

/* ---------------- compositing ---------------- */
const hexRgb = h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function rampSwap(from, to){
  const m = new Map();
  from.forEach((c,i)=>m.set(hexRgb(c).join(), hexRgb(to[i])));
  return m;
}
const avatarCompositeCache = new Map();

// The composited, cropped idle frame as a canvas, or null while sheets load.
function avatarComposite(choices){
  const b = avatarBuild(choices);
  const layers = avatarLayers(choices);
  const ramp = hairRamp(choices.hairColor);
  const key = [b.key, avatarSkin(choices).key, ramp && ramp.join(), ...layers.map(l=>l.path)].join('|');
  if(avatarCompositeCache.has(key)) return avatarCompositeCache.get(key);

  const typed = b.type!=='standard';
  const mapPath = typed ? `types/${b.sex}_${b.type}.png` : null;
  const touchPath = `types/${b.sex}_${b.type}_touchup.png`;
  const sources = [...layers.map(l=>l.path), mapPath, touchPath].filter(Boolean);
  const px = {};
  for(const p of sources){
    const d = idleFramePixels(p);
    if(d===null) return null; // still loading; queueAvatarRender() redraws once it lands
    px[p] = d==='missing' ? null : d;
  }

  const W = GH_FRAME_W, H = GH_FRAME_H, n = W*H*4;
  const map = mapPath && px[mapPath];
  const touch = px[touchPath];
  const skinSwap = rampSwap(SKIN_RAMPS[0], avatarSkin(choices).ramp);
  const hairSwap = ramp && rampSwap(HAIR_BLACK_RAMP, ramp);
  const out = new ImageData(W, H), o = out.data;
  for(const layer of layers){
    const src = px[layer.path];
    if(!src) continue;
    let d = src;
    if(map){ // body type: every output pixel names its source pixel in the same frame
      d = new Uint8ClampedArray(n);
      for(let k=0;k<n;k+=4){
        if(!map[k+3]) continue;
        const j = (map[k+1]*W + map[k])*4;
        d[k]=src[j]; d[k+1]=src[j+1]; d[k+2]=src[j+2]; d[k+3]=src[j+3];
      }
    }
    if(layer.kind==='body' && touch){
      if(d===src) d = new Uint8ClampedArray(src);
      for(let k=0;k<n;k+=4){
        if(!touch[k+3]) continue;
        if(touch[k]===255 && touch[k+1]===0 && touch[k+2]===255){ d[k+3]=0; continue; } // magenta erases
        d[k]=touch[k]; d[k+1]=touch[k+1]; d[k+2]=touch[k+2]; d[k+3]=touch[k+3];
      }
    }
    const swap = layer.kind==='body' ? skinSwap : layer.kind==='hair' ? hairSwap : null;
    for(let k=0;k<n;k+=4){
      if(!d[k+3]) continue;
      const to = swap && swap.get(d[k]+','+d[k+1]+','+d[k+2]);
      o[k] = to ? to[0] : d[k]; o[k+1] = to ? to[1] : d[k+1]; o[k+2] = to ? to[2] : d[k+2]; o[k+3] = 255;
    }
  }
  const crop = document.createElement('canvas');
  crop.width = AVATAR_CROP.w; crop.height = AVATAR_CROP.h;
  const cctx = crop.getContext('2d');
  cctx.putImageData(out, -AVATAR_CROP.x, -AVATAR_CROP.y);
  const c = splitSlimOutline(cctx.getImageData(0, 0, AVATAR_CROP.w, AVATAR_CROP.h));
  if(avatarCompositeCache.size > 400) avatarCompositeCache.clear();
  avatarCompositeCache.set(key, c);
  return c;
}

// The composite is drawn at AVATAR_RES x the art grid: each pixel is split
// into 4 (Scale2x, which also smooths diagonal steps), then the vendor's
// 1-pixel outline, now 2 sub-pixels thick, is cut to 1 sub-pixel. Only the
// near-black outline colour is touched; wider dark areas (boots, hair) stay.
const AVATAR_RES = 2;
const OUTLINE_MAX_LUM = 35; // the vendor outline is #13131c
function splitSlimOutline(img){
  const w = img.width, h = img.height, p = img.data;
  const W = w*2, H = h*2;
  const big = new Uint32Array(W*H), src = new Uint32Array(p.buffer.slice(0));
  const at = (x,y)=>src[Math.min(Math.max(y,0),h-1)*w + Math.min(Math.max(x,0),w-1)];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const E = src[y*w+x], B = at(x,y-1), D = at(x-1,y), F = at(x+1,y), Hh = at(x,y+1);
    let e0=E, e1=E, e2=E, e3=E;
    if(B!==Hh && D!==F){
      if(D===B) e0 = D;
      if(B===F) e1 = F;
      if(D===Hh) e2 = D;
      if(Hh===F) e3 = F;
    }
    const k = 2*y*W + 2*x;
    big[k]=e0; big[k+1]=e1; big[k+W]=e2; big[k+W+1]=e3;
  }
  const bytes = new Uint8ClampedArray(big.buffer);
  const isInk = i=>{
    const j = i*4;
    return bytes[j+3]>0 && 0.3*bytes[j] + 0.59*bytes[j+1] + 0.11*bytes[j+2] < OUTLINE_MAX_LUM;
  };
  const ink = new Uint8Array(W*H);
  for(let i=0;i<W*H;i++) ink[i] = isInk(i) ? 1 : 0;
  const slim = big.slice();
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const i = y*W + x;
    if(!ink[i]) continue;
    // A run of ink exactly 2 sub-pixels wide (across x, then y): its left/top
    // sub-pixel takes the colour before it (transparent at the sprite's edge).
    if(x>=1 && x+2<=W && !ink[i-1] && ink[i+1] && (x+2===W || !ink[i+2])){ slim[i] = big[i-1]; continue; }
    if(x===0 && ink[i+1] && !ink[i+2]){ slim[i] = 0; continue; }
    if(y>=1 && y+2<=H && !ink[i-W] && ink[i+W] && (y+2===H || !ink[i+2*W])){ slim[i] = big[i-W]; continue; }
    if(y===0 && ink[i+W] && !ink[i+2*W]) slim[i] = 0;
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(slim.buffer), W, H), 0, 0);
  return c;
}

/* ---------------- crew portraits ---------------- */
// Crew portraits (merge chips, Logbook cards) are a head-and-shoulders crop
// of the character itself, not separate art. The crop's top follows the
// bare head (no hat, no weapon), so every body shape frames the same way
// and a tall hat just rises into the margin above.
const PORTRAIT_SIDE = 46;       // composite pixels (2 per art pixel), so about 23 art pixels square
const PORTRAIT_HEADROOM = 7;    // composite pixels of room above the bare head, for hats
const portraitTopCache = new WeakMap();
function opaqueTop(c){
  if(portraitTopCache.has(c)) return portraitTopCache.get(c);
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let top = 0;
  for(let k=3; k<d.length; k+=4) if(d[k]){ top = Math.floor((k>>2) / c.width); break; }
  portraitTopCache.set(c, top);
  return top;
}
function drawPortraitOnCanvas(canvas, choices){
  const S = PORTRAIT_SIDE;
  canvas.width = S; canvas.height = S;
  const comp = avatarComposite(choices);
  const bare = avatarComposite({ ...choices, hat:'none', weapon:null });
  if(!comp || !bare) return false; // sheets still loading; queueAvatarRender() redraws
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const sy = Math.max(0, opaqueTop(bare) - PORTRAIT_HEADROOM);
  ctx.drawImage(comp, Math.round((comp.width - S)/2), sy, S, S, 0, 0, S, S);
  return true;
}
// Fill every crew portrait canvas the last render left (see crewFaceHtml in items-data.js).
function drawCrewFaces(root=document){
  root.querySelectorAll('canvas.crew-face[data-role]').forEach(c=>drawPortraitOnCanvas(c, choicesForCustomize(c.dataset.role)));
  root.querySelectorAll('canvas.crew-face[data-candidate]').forEach(c=>{
    const cand = state.recruitCandidates.find(x=>String(x.id)===c.dataset.candidate);
    if(cand) drawPortraitOnCanvas(c, candidateChoices(cand));
  });
}

// Every file the avatar can draw, for the Character tab's art status list.
function allAvatarFiles(){
  const files = new Set();
  for(const s of AVATAR_SEXES){
    files.add(`body_${s.id}.png`);
    for(const t of AVATAR_BODY_TYPES){
      if(t.id!=='standard') files.add(`types/${s.id}_${t.id}.png`);
      files.add(`types/${s.id}_${t.id}_touchup.png`);
    }
    [...AVATAR.hair, ...AVATAR.hats].forEach(o=>o.files && files.add(o.files[s.id]));
    AVATAR.outfits.forEach(o=>o.files[s.id].forEach(p=>files.add(p)));
    Object.keys(WEAPON_HAND_ITEM).forEach(w=>files.add(weaponHandFile(w, s.id)));
  }
  return [...files];
}

function drawAvatarOnCanvas(canvas, choices){
  const w = AVATAR_CROP.w, h = AVATAR_CROP.h;
  const heightScale = choices.heightScale || 1;
  const dw = Math.max(1, Math.round(w * heightScale));
  const dh = Math.max(1, Math.round(h * heightScale));
  canvas.width = dw * AVATAR_RES;
  canvas.height = dh * AVATAR_RES;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // The big preview canvases sit inside a fixed-size .avatar-canvas-frame —
  // scale the canvas's on-screen (CSS) size so it hints at the chosen
  // height without resizing the frame (damped, see
  // EDIT_PREVIEW_HEIGHT_DAMPING). Feet sit on the crop's bottom edge, so
  // bottom-aligning the canvas keeps them on the frame's ground line.
  if(canvas.parentElement && canvas.parentElement.classList.contains('avatar-canvas-frame')){
    const cls = canvas.parentElement.classList;
    const frameW = cls.contains('changing-room-canvas-frame') ? CHANGING_ROOM_FRAME_W : cls.contains('editor-canvas-frame') ? EDITOR_FRAME_W : AVATAR_FRAME_W;
    const frameH = cls.contains('changing-room-canvas-frame') ? CHANGING_ROOM_FRAME_H : cls.contains('editor-canvas-frame') ? EDITOR_FRAME_H : AVATAR_FRAME_H;
    const maxScale = HEIGHT_MAX_FT / HEIGHT_BASELINE_FT;
    const dampedScale = 1 + (heightScale - 1) * EDIT_PREVIEW_HEIGHT_DAMPING;
    const dampedMaxScale = 1 + (maxScale - 1) * EDIT_PREVIEW_HEIGHT_DAMPING;
    const pxPerUnit = Math.min(frameW / (w * dampedMaxScale), frameH / (h * dampedMaxScale));
    canvas.style.width = Math.round(w * dampedScale * pxPerUnit) + 'px';
    canvas.style.height = Math.round(h * dampedScale * pxPerUnit) + 'px';
    canvas.style.bottom = '0px';
  }

  const comp = avatarComposite(choices);
  if(comp) ctx.drawImage(comp, 0, 0, w*AVATAR_RES, h*AVATAR_RES, 0, 0, canvas.width, canvas.height);
}
