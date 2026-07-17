function tierName(track, classKey, tier){
  const cls = TRACKS[track].classes.find(c=>c.key===classKey);
  if(cls.items) return cls.items[tier-1];
  return `${TRACKS[track].rankPrefixes[tier-1]} ${cls.label}`;
}

// For contexts that show a class's rank/name WITHOUT repeating its label
// alongside (cards where the label's already a separate heading). Classes
// with their own `items` (currently just Supplies) return the item name
// directly; everything else falls back to the shared rank prefix.
function classRankLabel(track, classKey, tier){
  const cls = TRACKS[track].classes.find(c=>c.key===classKey);
  return cls.items ? cls.items[tier-1] : TRACKS[track].rankPrefixes[tier-1];
}

/* ============================================================
   MERGE ITEM ICONS
   ------------------------------------------------------------
   Same pattern as the avatar art: real PNG files, not generated
   pixel grids. See assets/items/README.txt for exact file names.
   One icon per class (not per tier) — tier is still communicated
   by the existing ring glow + pip count, so this is 30 files
   total (10 Crew + 10 Treasure + 10 Ship), not 240.

   classIconHtml() renders an <img> plus a fallback letter
   monogram in the same spot; if the file is missing, onerror
   removes the <img> and the fallback letter shows through — so
   nothing looks broken while art is still being made.
   ============================================================ */
const ITEM_ICON_BASE = 'assets/items/';
function classIconHtml(track, classKey, letter, sizeClass){
  const src = `${ITEM_ICON_BASE}icon_${track}_${classKey}.png`;
  return `<span class="class-icon ${sizeClass}">
    <img src="${src}" alt="" onerror="this.remove()">
    <span class="class-icon-fallback">${letter}</span>
  </span>`;
}

