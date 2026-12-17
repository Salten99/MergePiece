/* Sprite list: every piece of art the web game uses, or shows a placeholder for.

   Built live from the game's own data files (served by server.py under /game/), so new crew roles,
   merge classes, outfits, seas or fruits show up here without editing this file. The screen chrome
   (tabs, HUD glyphs, buttons) has no data table in the game, so that part is listed by hand in UI_ITEMS.

   Each entry: {id, group, sub, label, path (repo-relative), fw, fh (frame size), size (canvas for a new file),
   kind: 'slot' (the game loads this file) or 'idea' (the game shows an emoji or text there now), ph (that placeholder)}.
   Done marks live in sprite_checklist.json (through /api/checklist), keyed by id. */

const GAME_DATA = ['theme', 'fruit-data', 'worldmap-data', 'combat-data', 'items-data', 'avatar-data', 'shop-data', 'crew-data', 'ship-data'];

// Runs inside the iframe that loaded the game's data files, so it sees their top-level consts.
function collectFromGame() {
  const A = 'MergePiece/assets/', out = [];
  const add = e => out.push({ kind: 'slot', ...e, id: e.id || e.path });
  const SEX = { male: 'Body 1', female: 'Body 2' };

  // ---- Characters ----
  for (const s of AVATAR_SEXES) {
    const sx = SEX[s.id];
    add({ group: 'Characters', sub: 'Bodies', label: `${sx} base body`, path: `${A}gh/body_${s.id}.png`, fw: 80, fh: 64 });
    for (const t of AVATAR_BODY_TYPES) {
      if (t.id != 'standard') add({ group: 'Characters', sub: 'Body shape maps (data, not drawn)', label: `${sx} · ${t.name} remap`, path: `${A}gh/types/${s.id}_${t.id}.png`, fw: 80, fh: 64 });
      add({ group: 'Characters', sub: 'Body shape touch-ups', label: `${sx} · ${t.name} touch-up`, path: `${A}gh/types/${s.id}_${t.id}_touchup.png`, fw: 80, fh: 64 });
    }
  }
  for (const s of AVATAR_SEXES) for (const h of AVATAR.hair) if (h.files)
    add({ group: 'Characters', sub: 'Hair', label: `${h.label} · ${SEX[s.id]}`, path: `${A}gh/${h.files[s.id]}`, fw: 80, fh: 64 });
  for (const s of AVATAR_SEXES) for (const h of AVATAR.hats) if (h.files)
    add({ group: 'Clothes', sub: 'Hats', label: `${h.label} · ${SEX[s.id]}`, path: `${A}gh/${h.files[s.id]}`, fw: 80, fh: 64 });
  const seen = new Set();
  for (const s of AVATAR_SEXES) for (const o of AVATAR.outfits) for (const f of o.files[s.id]) {
    const path = `${A}gh/${f}`;
    if (seen.has(path)) { out.find(e => e.path == path).label += `, ${o.label}`; continue }
    seen.add(path);
    add({ group: 'Clothes', sub: `Outfit pieces · ${SEX[s.id]}`, label: `${f.split('/').pop().replace('.png', '').replace(/_/g, ' ')} — ${o.label}`, path, fw: 80, fh: 64 });
  }
  for (const sec of WORLD_MAP.sections)
    add({ group: 'Characters', sub: 'Section bosses', kind: 'idea', ph: '⚔', label: `${sec.bossEnemy} (${sec.label})`, path: `${A}enemies/boss_${sec.key}.png`, size: [80, 64] });

  // ---- Weapons ----
  for (const w of WEAPON_POOL) for (const s of AVATAR_SEXES) {
    const item = WEAPON_HAND_ITEM[w.key];
    if (item) add({ group: 'Weapons', sub: 'In hand', label: `${w.label} · ${SEX[s.id]}`, path: `${A}gh/${weaponHandFile(w.key, s.id)}`, fw: 80, fh: 64 });
    else add({ group: 'Weapons', sub: 'In hand', kind: 'idea', ph: '🗡', label: `${w.label} · ${SEX[s.id]} (no art; nothing drawn in the hand)`, path: `${A}gh/hand/${s.id}/${w.key}.png`, size: [800, 448], fw: 80, fh: 64 });
  }
  for (const w of WEAPON_POOL)
    add({ group: 'Weapons', sub: 'Shop icons', kind: 'idea', ph: '🗡', label: w.label, path: `${A}ui/weapon_${w.key}.png`, size: [24, 24] });

  // ---- Merge chips ----
  // Crew chips and portraits are cropped from each character (drawPortraitOnCanvas), so they have no files of their own.
  for (const [tk, tr] of Object.entries(TRACKS)) if (tk != 'crew') for (const c of tr.classes) {
    const sub = `${tr.label} · ${c.label}`;
    add({ group: 'Merge chips', sub, label: `${c.label} (class icon, all tiers)`, path: `${A}items/icon_${tk}_${c.key}.png`, size: [48, 48] });
    for (let t = 1; t <= 8; t++)
      add({ group: 'Merge chips', sub, label: `T${t} ${tierName(tk, c.key, t)}`, path: `${A}items/icon_${tk}_${c.key}_${t}.png`, size: [200, 200] });
  }

  // ---- Ship ----
  add({ group: 'Ship', sub: 'Dock scene', label: 'Dock background', path: `${A}ship/${SHIP_SCENE.dockFile}`, size: [SHIP_SCENE.fallbackW, SHIP_SCENE.fallbackH] });
  for (const c of TRACKS.ship.classes)
    add({ group: 'Ship', sub: 'Dock scene parts (full-canvas overlays)', label: c.label, path: `${A}ship/${shipPartFilename(c.key)}`, size: [1407, 768] });
  add({ group: 'Ship', sub: 'World map', label: 'Ship marker on the map', path: `${A}worldmap/shipsmall.png`, size: [64, 64] });
  for (const t of SHIP_TRIM)
    add({ group: 'Ship', sub: 'Hull trims (a colour glow now)', kind: 'idea', ph: '■', label: t.label, path: `${A}ship/trim_${t.key}.png`, size: [1407, 768] });

  // ---- Places ----
  for (const t of CREW_ROOM.tiers)
    add({ group: 'Places', sub: 'Crew quarters', label: `${t.label} (${t.threshold}+ ranks)`, path: `${A}crew_room/${t.file}`, size: [1408, 768] });
  for (let i = 1; i <= ISLAND_SCENE.genericCount; i++)
    add({ group: 'Places', sub: 'Island scenes', label: `Generic island ${i}`, path: `${A}islands/island_scene_${i}.png`, size: [280, 160] });
  for (const sec of WORLD_MAP.sections)
    add({ group: 'Places', sub: 'Island scenes', label: `Boss island · ${sec.label} (${sec.key.replace(/_/g, ' ')})`, path: `${A}islands/island_scene_boss_${sec.key}.png`, size: [280, 160] });
  add({ group: 'Places', sub: 'Island scenes', label: 'Trading post island', path: `${A}islands/${ISLAND_SCENE.shopFile}`, size: [280, 160] });
  add({ group: 'Places', sub: 'Backgrounds', label: 'World map', path: `${A}worldmap/map_background.png`, size: [572, 1024] });
  add({ group: 'Places', sub: 'Backgrounds', label: 'Ocean monsters mosaic (map edge)', path: `${A}worldmap/ocean_monsters_mosaic.png`, size: [572, 1024] });
  add({ group: 'Places', sub: 'Backgrounds', label: 'Shop / Port', path: `${A}environment/shop.png`, size: [848, 1264] });
  add({ group: 'Places', sub: 'Backgrounds', label: 'Changing room (Wardrobe)', path: `${A}character/changing_room.png`, size: [848, 1264] });
  add({ group: 'Places', sub: 'Backgrounds', label: 'Character customise background', path: `${A}character/custom_background.png`, size: [848, 1264] });

  // ---- Magic fruits ----
  for (const f of FRUIT_POOL) {
    const cat = FRUIT_CATEGORY_LABELS[f.category] || f.category, sub2 = f.subcategory ? ` · ${FRUIT_SUBCATEGORY_LABELS[f.subcategory] || f.subcategory}` : '';
    add({ group: 'Magic fruits', sub: cat + sub2, kind: 'idea', ph: '🍈', label: f.name, path: `${A}fruits/fruit_${f.key}.png`, size: [32, 32] });
  }

  // ---- Waypoint events (icons on the map legs) ----
  WAYPOINT_EVENTS.forEach((w, i) => add({ group: 'UI', sub: 'Waypoint markers', kind: 'idea', ph: w.icon, label: w.text, path: `${A}ui/waypoint_${i + 1}.png`, size: [24, 24] }));
  WAYPOINT_CHOICES.forEach(w => add({ group: 'UI', sub: 'Waypoint choices', kind: 'idea', ph: '?', label: w.label, path: `${A}ui/choice_${w.key}.png`, size: [24, 24] }));
  POWERUP_SHOP.forEach(p => add({ group: 'UI', sub: 'Power-ups', kind: 'idea', ph: p.key == 'autoMerge' ? '⚡' : '✨', label: p.label, path: `${A}ui/powerup_${p.key}.png`, size: [24, 24] }));
  for (const [tk, tr] of Object.entries(TRACKS))
    add({ group: 'UI', sub: 'Merge Deck spawn buttons', kind: 'idea', ph: tr.label[0], label: `${tr.spawnLabel} (${tr.label})`, path: `${A}ui/spawn_${tk}.png`, size: [48, 24] });
  return out;
}

// The screen chrome: no data table in the game, so listed by hand. ph is what the game shows there today.
const UI_ITEMS = [
  ['Bottom tabs', [['⚓', 'Deck tab', 'tab_deck'], ['🧭', 'Sea tab', 'tab_sea'], ['👥', 'Crew tab', 'tab_crew'], ['⛵', 'Ship tab', 'tab_ship']]],
  ['HUD', [['🙂', 'Captain portrait frame', 'hud_portrait_frame', [32, 32]], ['G', 'Gold chip', 'hud_gold'], ['R', 'Renown chip', 'hud_renown'], ['$', 'Bounty chip', 'hud_bounty'],
    ['⚔', 'Combat power chip', 'hud_power'], ['⛵', 'Parts installed chip', 'hud_parts'], ['✓', '"Saved" cue', 'hud_saved'], ['•', 'Notification badge dot', 'hud_badge', [8, 8]], ['〰', 'Rope divider under the HUD', 'rope_divider', [360, 6]]]],
  ['Buttons', [['✕', 'Close sheet', 'btn_close'], ['←', 'Back', 'btn_back'], ['🎨', 'Wardrobe button', 'btn_wardrobe'], ['⚡', 'Use Auto-Merge', 'btn_automerge'],
    ['🔨', 'Install part', 'btn_install'], ['⛵', 'Launch ship', 'btn_launch'], ['💰', 'Sell / Cash in', 'btn_sell'], ['🛒', 'Port button (Sea)', 'btn_port'], ['🏝️', 'Home Island button (Sea)', 'btn_home_island'],
    ['✕', 'Flag eraser', 'btn_flag_eraser'], ['😴', 'Playtest "Bored" button', 'btn_bored']]],
  ['Wardrobe slots', [['💇', 'Hair slot', 'slot_hair'], ['👒', 'Hat slot', 'slot_hat'], ['👕', 'Outfit slot', 'slot_outfit'], ['🗡️', 'Weapon slot', 'slot_weapon'], ['✕', '"None" choice', 'slot_none']]],
  ['Map seals and markers', [['!', 'Island available', 'seal_available'], ['✓', 'Island visited', 'seal_visited'], ['🔒', 'Island locked', 'seal_locked'], ['$', 'Trading post island', 'seal_shop'],
    ['⚔', 'Boss island', 'seal_boss'], ['🏠', 'Home Port', 'seal_home'], ['🏝️', 'Unrevealed island earned', 'seal_unrevealed']]],
  ['Section headings', [['⚓', "Captain's Record", 'head_record'], ['🧭', 'Crew', 'head_crew'], ['🔨', 'Your Ship', 'head_ship'], ['🏝️', 'Home Island', 'head_home'], ['📖', 'How to Play', 'head_howto'],
    ['🛒', 'Shop', 'head_shop'], ['📜', 'Logbook', 'head_logbook'], ['🍈', 'Magic Fruits', 'head_fruits'], ['📋', 'Orders', 'head_orders'], ['🗂️', 'The Four Tracks', 'head_tracks'], ['🗺️', 'The Sea', 'head_sea'],
    ['💰', 'Currencies', 'head_currencies'], ['💡', 'Tips', 'head_tips']]],
  ['Status icons', [['🔒', 'Locked', 'icon_lock'], ['✓', 'Done / unlocked', 'icon_check'], ['⚠', 'Warning (enemy ate a fruit)', 'icon_warning'], ['📜', 'Ledger pages', 'icon_ledger'],
    ['🧑‍🤝‍🧑', 'Ally on this island', 'icon_ally'], ['🚪', 'Crew room not drawn yet', 'icon_room_missing']]],
];
const uiEntries = () => UI_ITEMS.flatMap(([sub, rows]) => rows.map(([ph, label, key, size]) =>
  ({ kind: 'idea', group: 'UI', sub, ph, label, path: `MergePiece/assets/ui/${key}.png`, id: `MergePiece/assets/ui/${key}.png`, size: size || [24, 24] })));
const GROUP_ORDER = ['Characters', 'Clothes', 'Weapons', 'Merge chips', 'Ship', 'Places', 'UI', 'Magic fruits'];

// Load the game's data files in a hidden iframe and run collectFromGame() there.
function loadGameSprites() {
  return new Promise((res, rej) => {
    const f = document.createElement('iframe');
    f.hidden = true;
    f.srcdoc = '<!DOCTYPE html><body>' + GAME_DATA.map(n => `<script src="/game/js/${n}.js"><\/script>`).join('') + '</body>';
    f.onload = () => {
      try { res([...f.contentWindow.eval('(' + collectFromGame + ')()'), ...uiEntries()].map(e => ({ ...e }))) }
      catch (e) { rej(e) } finally { f.remove() }
    };
    document.body.append(f);
  });
}
