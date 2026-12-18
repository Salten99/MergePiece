/* ---------------- Init ---------------- */

loadGame(); // pulls in the autosave, if one exists
applyNavHash(); // a deep link like #sea/homeisland wins over the saved place
autosaveEnabled = true;
fitFrame();
renderAll();
if(loadFailed) toast('Your save could not be loaded, so a new game started. A copy of the old save was kept.', 5000);
