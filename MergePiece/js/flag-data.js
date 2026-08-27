/* ============================================================
   PIRATE FLAG EDITOR
   ------------------------------------------------------------
   A real in-browser pixel editor (not a loaded PNG) — the player
   paints state.flag directly, cell by cell, on the Ship tab's
   Flag sub-page. It's a flat array, row-major, FLAG_W*FLAG_H
   long; each entry is a hex color string or null (transparent).
   The finished design is drawn live in two places, both straight
   from the pixel data with fillRect, no art file involved:
     - onto the ship's sail on the Ship tab's dock scene, by
       drawFlagOnScene() in ship-data.js
     - as a small always-visible preview in the header next to the
       title/avatar, by drawFlagPreview() below
   ============================================================ */
const FLAG_W = 30;
const FLAG_H = 30;
const FLAG_PALETTE = [
  {key:'black', color:'#1A1512'},
  {key:'white', color:'#F2ECE0'},
  {key:'red', color:'#B0402C'},
  {key:'gold', color:'#C8963C'},
  {key:'teal', color:'#1F6F72'},
  {key:'purple', color:'#6F5AA8'},
  {key:'brown', color:'#5C3D22'},
];

function paintFlagCell(idx, cellEl){
  state.flag[idx] = state.flagCurrentColor;
  if(cellEl) cellEl.style.background = state.flagCurrentColor || 'transparent';
}

function clearFlag(){
  state.flag = Array(FLAG_W*FLAG_H).fill(null);
  renderAll();
}

// Small always-visible preview of the player's flag, shown in the header
// next to the title/avatar — over a solid black background (unlike the
// transparent editor grid) so an unpainted design still reads as a small
// black square rather than disappearing into the page. Called fresh from
// renderHeader() every render, same pattern as the header avatar canvas.
function drawFlagPreview(canvas){
  const size = 46;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  const px = size / FLAG_W; // FLAG_W === FLAG_H, so one scale covers both axes
  for(let r=0; r<FLAG_H; r++){
    for(let c=0; c<FLAG_W; c++){
      const color = state.flag[r*FLAG_W + c];
      if(color){
        ctx.fillStyle = color;
        ctx.fillRect(c*px, r*px, px, px);
      }
    }
  }
}

