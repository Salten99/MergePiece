/* ---------------- Init ---------------- */
// Tracks click-and-drag painting on the Flag editor. Registered once here
// (not inside a render function) so it isn't re-attached on every re-render,
// and window-level so releasing the mouse outside the grid still stops it.
let isFlagPainting = false;
window.addEventListener('mouseup', ()=>{ isFlagPainting = false; });

loadGame(); // pulls in a prior Save (header button), if one exists
renderAll();
