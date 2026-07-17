/* ============================================================
   PIRATE FLAG EDITOR
   ------------------------------------------------------------
   A real in-browser pixel editor (not a loaded PNG) — the player
   paints state.flag directly, cell by cell, on the Ship tab's
   Flag sub-page. It's a flat array, row-major, FLAG_W*FLAG_H
   long; each entry is a hex color string or null (transparent).
   The finished design is drawn live onto the Ship dock scene
   (top-right corner, standing in for a flag on the mast) by
   drawShipScene() — no art file needed for that, it's rendered
   straight from the pixel data with fillRect.
   ============================================================ */
const FLAG_W = 30;
const FLAG_H = 20;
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

