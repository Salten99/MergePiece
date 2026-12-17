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
// Crew have no icon files: their portrait is drawn from the character itself
// (drawPortraitOnCanvas in avatar-data.js), filled in after each render by
// drawCrewFaces().
function crewFaceHtml(roleKey, cls, candidateId){
  const who = candidateId!=null ? `data-candidate="${candidateId}"` : `data-role="${roleKey}"`;
  return `<canvas class="${cls} crew-face" ${who} width="46" height="46" aria-hidden="true"></canvas>`;
}
function classIconHtml(track, classKey, letter, sizeClass){
  if(track==='crew') return `<span class="class-icon ${sizeClass}">${crewFaceHtml(classKey, 'class-icon-face')}</span>`;
  const src = `${ITEM_ICON_BASE}icon_${track}_${classKey}.png`;
  return `<span class="class-icon ${sizeClass}">
    <img src="${src}" alt="" onerror="this.remove()">
    <span class="class-icon-fallback">${letter}</span>
  </span>`;
}

// Merge-tile icons: try a tier-specific file first (icon_<track>_<classKey>_
// <tier>.png — currently only Supplies > Fresh Water ships with real art per
// tier, tier 1 through the Legendary tier 8), falling back to the single
// per-class file any other class may have, then disappearing quietly like
// classIconHtml() above if neither exists.
function tieredItemIconHtml(track, classKey, tier){
  if(track==='crew') return crewFaceHtml(classKey, 'item-icon');
  const tierSrc = `${ITEM_ICON_BASE}icon_${track}_${classKey}_${tier}.png`;
  const classSrc = `${ITEM_ICON_BASE}icon_${track}_${classKey}.png`;
  // The per-class fallbacks are the 24x24 pixel icons (art/generated/items,
  // made by tools/sprites/icons.py): the `px` class draws them at their own
  // size, uncropped, so they stay on the pixel grid.
  return `<img class="item-icon" src="${tierSrc}" data-fallback="${classSrc}" alt="" onerror="if(this.dataset.fallback){const f=this.dataset.fallback; this.removeAttribute('data-fallback'); this.classList.add('px'); this.src=f;} else { this.remove(); }">`;
}

