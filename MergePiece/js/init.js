/* ---------------- Init ---------------- */
// Tracks click-and-drag painting on the Flag editor. Registered once here
// (not inside a render function) so it isn't re-attached on every re-render,
// and window-level so releasing the mouse outside the grid still stops it.
let isFlagPainting = false;
window.addEventListener('mouseup', ()=>{ isFlagPainting = false; });

loadGame(); // pulls in the autosave, if one exists
applyNavHash(); // a deep link like #sea/homeisland wins over the saved place
autosaveEnabled = true;
fitFrame();
renderAll();
