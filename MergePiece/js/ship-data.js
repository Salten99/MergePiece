/* ============================================================
   SHIP DOCK SCENE
   ------------------------------------------------------------
   Same layered-PNG pattern as the avatar: a dock background
   drawn first, then one full-canvas transparent overlay per ship
   part, each drawn only once that part is installed (Ship tab).
   Unlike the avatar there's no combinatorial explosion here —
   just 11 files total (1 dock + 10 parts) — since there's only
   ever one ship being built. See assets/ship/README.txt.
   ============================================================ */
const SHIP_SCENE = {
  assetBase: 'assets/ship/',
  fallbackW: 320, fallbackH: 180,
  dockFile: 'dock_background.png',
};

// Purely cosmetic hull trim colors, bought from the Shop and picked on the
// Ship tab — an accent glow around the dock scene frame, since there's no
// hull art to recolor yet. Same "buy past no normal unlock" pattern as
// Wardrobe pieces.
const SHIP_TRIM = [
  {key:'gilded', label:'Gilded Trim', color:'#E8C77E', price:70},
  {key:'crimson', label:'Crimson Trim', color:'#B0402C', price:70},
  {key:'seaglass', label:'Sea-Glass Trim', color:'#1F6F72', price:70},
  {key:'royal', label:'Royal Violet Trim', color:'#6F5AA8', price:70},
];

const shipAssetCache = {};
function getShipAsset(filename){
  if(!filename) return null;
  if(shipAssetCache[filename]) return shipAssetCache[filename];
  const entry = { img: new Image(), status: 'loading' };
  entry.img.onload = ()=>{ entry.status = 'loaded'; renderAll(); };
  entry.img.onerror = ()=>{ entry.status = 'missing'; renderAll(); };
  entry.img.src = SHIP_SCENE.assetBase + filename;
  shipAssetCache[filename] = entry;
  return entry;
}

function shipPartFilename(classKey){
  return `part_${classKey}.png`;
}

function allShipSceneFiles(){
  return [SHIP_SCENE.dockFile, ...TRACKS.ship.classes.map(c=>shipPartFilename(c.key))];
}

function drawShipScene(canvas){
  const dock = getShipAsset(SHIP_SCENE.dockFile);
  let w = SHIP_SCENE.fallbackW, h = SHIP_SCENE.fallbackH;
  if(dock.status==='loaded'){ w = dock.img.naturalWidth; h = dock.img.naturalHeight; }

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  if(dock.status==='loaded') ctx.drawImage(dock.img, 0, 0, w, h);

  TRACKS.ship.classes.forEach(c=>{
    if(!state.shipBuild[c.key]) return;
    const asset = getShipAsset(shipPartFilename(c.key));
    if(asset.status==='loaded') ctx.drawImage(asset.img, 0, 0, w, h);
  });

  drawFlagOnScene(ctx, w, h);
}

// Draws the player-painted flag (Ship tab -> Flag) directly from pixel
// data — no art file, since this one's generated in-browser. Sits in the
// top-right corner standing in for a flag on the mast; if you draw the
// dock/mast art with that in mind it'll line up better.
function drawFlagOnScene(ctx, sceneW, sceneH){
  const px = 2;
  const originX = sceneW - (FLAG_W*px) - 14;
  const originY = 10;
  for(let r=0; r<FLAG_H; r++){
    for(let c=0; c<FLAG_W; c++){
      const color = state.flag[r*FLAG_W + c];
      if(color){
        ctx.fillStyle = color;
        ctx.fillRect(originX + c*px, originY + r*px, px, px);
      }
    }
  }
}

