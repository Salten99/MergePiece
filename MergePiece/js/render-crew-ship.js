function renderCrewVisual(){
  const { tier, total, max, next } = currentCrewRoomTier();
  const outer = document.createElement('div');
  outer.className = 'crew-room-outer';

  const room = document.createElement('div');
  room.className = 'crew-room';
  room.innerHTML = `<div class="crew-room-fallback">🚪<br>${tier.label}<br><span class="crew-room-fallback-note">Art not drawn yet</span></div>
    <img class="crew-room-bg" src="${CREW_ROOM.assetBase}${tier.file}" alt="" onerror="this.remove()">`;

  CREW_ROOM_POSITIONS.forEach(pos=>{
    const c = TRACKS.crew.classes.find(cl=>cl.key===pos.key);
    const best = bestEverTier('crew', c.key);
    const recruited = !!state.crewRecruited[c.key];
    const portrait = document.createElement('div');
    portrait.className = 'crew-room-portrait' + (recruited ? ' recruited':'') + (pos.key==='captain' ? ' captain-portrait' : '');
    portrait.style.left = pos.x+'%';
    portrait.style.top = pos.y+'%';
    portrait.style.setProperty('--portrait-scale', pos.scale || 1);
    if(recruited){
      // Show the actual character each role was built with (the captain's
      // own created look, or a recruited crew member's role-derived one —
      // see choicesForCustomize()) standing in the room, instead of the
      // flat class-icon badge unrecruited berths still use below.
      const canvas = document.createElement('canvas');
      canvas.className = 'crew-room-avatar';
      portrait.appendChild(canvas);
      drawAvatarOnCanvas(canvas, choicesForCustomize(c.key));
    } else {
      portrait.innerHTML = classIconHtml('crew', c.key, c.letter, 'portrait');
    }
    portrait.title = `${c.label}${recruited ? ' — '+(best ? TRACKS.crew.rankPrefixes[best-1] : 'Recruited, awaiting first merge') : ' (not recruited)'}`;
    room.appendChild(portrait);
  });
  outer.appendChild(room);

  const note = document.createElement('div');
  note.className = 'hb-sub';
  note.style.marginTop = '8px';
  note.textContent = next
    ? `${tier.label} — ${total}/${max} crew ranks earned. ${next.threshold-total} more to reach ${next.label}.`
    : `${tier.label} — ${total}/${max} crew ranks earned. Fully upgraded.`;
  outer.appendChild(note);

  return outer;
}

function renderShipVisual(){
  const wrap = document.createElement('div');
  wrap.className = 'ship-scene-wrap';

  const frame = document.createElement('div');
  frame.className = 'ship-scene-frame';
  const trim = state.shipTrim && SHIP_TRIM.find(t=>t.key===state.shipTrim);
  if(trim){
    frame.style.borderColor = trim.color;
    frame.style.boxShadow = `0 0 14px ${trim.color}`;
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'ship-scene-canvas';
  frame.appendChild(canvas);
  wrap.appendChild(frame);
  drawShipScene(canvas);

  const files = allShipSceneFiles();
  const loaded = files.filter(f=> getShipAsset(f).status==='loaded').length;
  const status = document.createElement('div');
  status.className = 'hb-sub';
  status.style.marginTop = '8px';
  status.textContent = `Dock scene art: ${loaded} of ${files.length} found in assets/ship/ (see README.txt there).`;
  wrap.appendChild(status);

  const ownedTrims = SHIP_TRIM.filter(t=>state.ownedShipTrim[t.key]);
  if(ownedTrims.length>0){
    wrap.appendChild(renderShipTrimPicker(ownedTrims));
  }

  return wrap;
}

function renderShipTrimPicker(ownedTrims){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  section.style.marginTop = '8px';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = 'Hull Trim';
  section.appendChild(label);

  const row = document.createElement('div');
  row.className = 'flag-palette';

  const none = document.createElement('button');
  none.type = 'button';
  none.className = 'flag-swatch flag-eraser' + (state.shipTrim===null ? ' active':'');
  none.textContent = '✕';
  none.title = 'No trim';
  none.onclick = ()=>{ state.shipTrim = null; renderAll(); };
  row.appendChild(none);

  ownedTrims.forEach(t=>{
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'flag-swatch' + (state.shipTrim===t.key ? ' active':'');
    sw.style.background = t.color;
    sw.title = t.label;
    sw.onclick = ()=>{ state.shipTrim = t.key; renderAll(); };
    row.appendChild(sw);
  });
  section.appendChild(row);
  return section;
}

function renderCrew(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';
  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🧭 Crew Roster</div>
    <div class="hb-sub">Step through the door and take a look at your crew — recruited roles stand at their spot in the room, closer roles up front, the rest further back. Captain is you — merge Captain tiles on the Merge Deck to raise your own rank. Everyone else has to be met on the World Map first: only after you recruit them there do their tiles start turning up on the Merge Deck, where merging raises their rank. Once recruited, name any of them captain of a ship on the Fleet tab.</div>`;
  wrap.appendChild(head);
  wrap.appendChild(renderNameField('Crew Name', state.crewName, 'Name your crew', (val)=>{ state.crewName = val; }));
  wrap.appendChild(renderRecruitCandidates());
  wrap.appendChild(renderUnclaimedFruits());
  wrap.appendChild(renderCrewVisual());
  const grid = document.createElement('div');
  grid.className = 'hb-grid';
  TRACKS.crew.classes.forEach(c=>{
    const best = bestEverTier('crew', c.key);
    const recruited = !!state.crewRecruited[c.key];
    const isCaptain = c.key==='captain';
    const bounty = state.crewBounty[c.key] || 0;
    const fruitKey = state.crewFruit[c.key];
    const card = document.createElement('div');
    card.className = 'hb-card' + (recruited ? ' filled':'') + (state.crewCustomizeKey===c.key ? ' selected':'');
    const rankText = !recruited ? 'Unrecruited — meet them on the World Map' : (best ? TRACKS.crew.rankPrefixes[best-1] : 'Recruited — awaiting first merge');
    card.innerHTML = `${classIconHtml('crew', c.key, c.letter, 'card')}
      <div class="hb-card-label">${c.label}${isCaptain ? ' (You)' : ''}</div>
      <div class="hb-card-rank">${rankText}</div>
      ${recruited && bounty>0 ? `<div class="hb-card-rank">💰 ${fmt(bounty)} Bounty</div>` : ''}
      ${fruitKey ? `<div class="hb-card-rank">🍈 ${fruitByKey(fruitKey).name}</div>` : ''}
      ${recruited && !isCaptain ? `<div class="hb-card-rank">🎨 Customize</div>` : ''}
      ${isCaptain ? `<div class="hb-card-rank">Edit from the Character tab</div>` : ''}`;
    if(recruited && !isCaptain){
      card.style.cursor = 'pointer';
      card.onclick = ()=>{ state.crewCustomizeKey = c.key; renderAll(); };
    }
    grid.appendChild(card);
  });
  wrap.appendChild(grid);

  main.appendChild(wrap);
}

// Wardrobe customize popup — pulled out of the normal tab flow into
// #modalRoot (see mergepiece_prototype.html), so it overlays whichever tab
// is actually active instead of only ever showing inline on the Crew tab.
// Reachable from the Crew tab (click any recruited card, Captain
// included) and from the Character tab's "Customize Wardrobe" button.
function renderCustomizeModal(){
  const root = document.getElementById('modalRoot');
  if(!root) return;
  root.innerHTML = '';
  if(!state.crewCustomizeKey || !state.crewRecruited[state.crewCustomizeKey]) return;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.onclick = (e)=> { if(e.target===overlay){ state.crewCustomizeKey = null; state.wardrobeSubcategory = null; renderAll(); } };

  const panel = document.createElement('div');
  panel.className = 'modal-panel';
  panel.appendChild(renderCrewCustomizePanel(state.crewCustomizeKey));
  overlay.appendChild(panel);

  root.appendChild(overlay);

  // The per-slot picker (see renderWardrobeSlotPopup()) stacks as a
  // second overlay on top of the one above, rather than replacing it —
  // later in the DOM paints on top at the same z-index, so this just
  // works without needing a separate stacking layer.
  const subContent = renderWardrobeSlotPopup(state.crewCustomizeKey);
  if(subContent){
    const subOverlay = document.createElement('div');
    subOverlay.className = 'modal-overlay';
    subOverlay.onclick = (e)=> { if(e.target===subOverlay){ state.wardrobeSubcategory = null; renderAll(); } };
    const subPanel = document.createElement('div');
    subPanel.className = 'modal-panel';
    subPanel.appendChild(subContent);
    subOverlay.appendChild(subPanel);
    root.appendChild(subOverlay);
  }
}

function renderUnclaimedFruits(){
  if(state.unclaimedFruitIds.length===0) return document.createDocumentFragment();

  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = '🍈 Unclaimed Magic Fruits';
  section.appendChild(label);

  const note = document.createElement('div');
  note.className = 'hint-chip';
  note.style.marginBottom = '8px';
  note.textContent = 'Still uneaten. Offer one to a crew member who has none yet — they might refuse.';
  section.appendChild(note);

  const eligible = TRACKS.crew.classes.filter(c=>state.crewRecruited[c.key] && !state.crewFruit[c.key]);

  const list = document.createElement('div');
  list.className = 'shop-list';
  state.unclaimedFruitIds.forEach(fruitKey=>{
    const fruit = fruitByKey(fruitKey);
    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML = `<span class="shop-item-name">${fruit.name}</span><span class="shop-item-source">${fruitSubtitle(fruit)} — ${fruit.power}</span>`;

    if(eligible.length===0){
      const hint = document.createElement('span');
      hint.className = 'hint-chip';
      hint.textContent = 'No one free to offer it to';
      row.appendChild(hint);
    } else {
      const select = document.createElement('select');
      select.className = 'fleet-captain-select';
      eligible.forEach(c=>{
        const opt = document.createElement('option');
        opt.value = c.key; opt.textContent = c.label;
        select.appendChild(opt);
      });
      row.appendChild(select);

      const offerBtn = document.createElement('button');
      offerBtn.className = 'install-btn';
      offerBtn.style.marginLeft = '6px';
      offerBtn.textContent = 'Offer';
      offerBtn.onclick = ()=> offerFruitToCrew(fruitKey, select.value);
      row.appendChild(offerBtn);
    }
    list.appendChild(row);
  });
  section.appendChild(list);
  return section;
}

// choicesFor()/wardrobeSlots() are shared by both the main changing-room
// panel and its per-slot sub-popup below, so the two stay in sync about
// what "this role's current appearance/slots" even means.
function choicesForCustomize(roleKey){
  // Captain is you — use your own real build/color choices from the
  // Character tab, not the hashed placeholder every other role gets (see
  // crewAppearanceBase()), so the preview actually matches how you look
  // everywhere else instead of showing a stranger.
  const isCaptain = roleKey==='captain';
  const base = isCaptain ? { build: state.avatar.build } : crewAppearanceBase(roleKey);
  const wardrobe = crewWardrobeFor(roleKey);
  return { ...base, ...wardrobe, heightScale:1,
    hairColor: isCaptain ? state.avatar.hairColor : null,
    eyeColor: isCaptain ? state.avatar.eyeColor : null };
}

// Body Type, Height, and Hair Color are already captain-only (no crew UI
// ever touches state.avatar.build/heightScale/hairColor — crew get a
// fixed hashed build from crewAppearanceBase() instead). Hair STYLE is
// the one body-cosmetic option that used to be crew-editable too; it's
// captain-only here now so crew can only ever change what they're
// wearing (Hat, Outfit) — plus Weapon, which is a combat loadout choice
// rather than a cosmetic one, so it stays crew-editable.
function wardrobeSlotsFor(roleKey, wardrobe){
  const slots = [];
  if(roleKey==='captain'){
    slots.push({ key:'hair', icon:'💇', label:'Hair', current: AVATAR.hair.find(o=>o.key===wardrobe.hair) });
  }
  slots.push({ key:'hat', icon:'👒', label:'Hat', current: AVATAR.hats.find(o=>o.key===wardrobe.hat) });
  slots.push({ key:'outfit', icon:'👕', label:'Outfit', current: AVATAR.outfits.find(o=>o.key===wardrobe.outfit) });
  if(roleKey!=='captain'){
    slots.push({ key:'weapon', icon:'🗡️', label:'Weapon', current: wardrobe.weapon && WEAPON_POOL.find(w=>w.key===wardrobe.weapon) });
  }
  return slots;
}

// The "changing room" — character centered over the changing_room.png
// backdrop (assets/character/), with one icon button per customizable
// slot instead of every option's full swatch row inline. Clicking a slot
// opens renderWardrobeSlotPopup() as a second, stacked popup (see
// renderCustomizeModal() in render-worldmap.js) rather than expanding in
// place — closer to actually opening a wardrobe/drawer for one thing at a
// time than scrolling a long page of every option at once.
function renderCrewCustomizePanel(roleKey){
  const cls = TRACKS.crew.classes.find(c=>c.key===roleKey);
  const wrap = document.createElement('div');
  wrap.className = 'character-frame changing-room';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'install-btn back-to-main-btn';
  closeBtn.textContent = '← Close';
  closeBtn.onclick = ()=>{ state.crewCustomizeKey = null; state.wardrobeSubcategory = null; renderAll(); };
  wrap.appendChild(closeBtn);

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🎨 Customize ${cls.label}</div>
    <div class="hb-sub">Click a piece to see what's available. Anything worn by a crew member, bought from the Shop, or found in a haul is shared — every crew member (and you) can wear it, no limit.</div>`;
  wrap.appendChild(head);

  const isCaptain = roleKey==='captain';
  const wardrobe = crewWardrobeFor(roleKey);
  const choices = choicesForCustomize(roleKey);

  const frame = document.createElement('div');
  frame.className = 'avatar-canvas-frame changing-room-canvas-frame';
  const previewCanvas = document.createElement('canvas');
  previewCanvas.className = 'avatar-canvas';
  frame.appendChild(previewCanvas);
  wrap.appendChild(frame);
  drawAvatarOnCanvas(previewCanvas, choices);

  const iconRow = document.createElement('div');
  iconRow.className = 'wardrobe-icon-row';
  wardrobeSlotsFor(roleKey, wardrobe).forEach(slot=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wardrobe-icon-btn' + (state.wardrobeSubcategory===slot.key ? ' active' : '');
    btn.innerHTML = `<span class="wardrobe-icon-glyph">${slot.icon}</span><span class="wardrobe-icon-label">${slot.label}</span><span class="wardrobe-icon-current">${slot.current ? slot.current.label : 'None'}</span>`;
    btn.onclick = ()=>{ state.wardrobeSubcategory = state.wardrobeSubcategory===slot.key ? null : slot.key; renderAll(); };
    iconRow.appendChild(btn);
  });
  wrap.appendChild(iconRow);

  if(isCaptain){
    const note = document.createElement('div');
    note.className = 'hint-chip';
    note.style.marginTop = '10px';
    note.textContent = 'Your own weapon and hair color are managed from the Character tab, not here.';
    wrap.appendChild(note);
  }

  return wrap;
}

// The "open one drawer" popup a wardrobe-icon click opens — just that
// slot's picker (same buildSwatchRow()/weapon section/hue slider content
// that used to sit inline in the panel above, unchanged otherwise). Returns
// null when nothing should be showing, so the caller (renderCustomizeModal
// in render-worldmap.js) knows not to render a second overlay at all.
function renderWardrobeSlotPopup(roleKey){
  const sub = state.wardrobeSubcategory;
  if(!sub) return null;
  const isCaptain = roleKey==='captain';
  const wardrobe = crewWardrobeFor(roleKey);
  const choices = choicesForCustomize(roleKey);

  const wrap = document.createElement('div');
  wrap.className = 'character-frame';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'install-btn back-to-main-btn';
  closeBtn.textContent = '← Back';
  closeBtn.onclick = ()=>{ state.wardrobeSubcategory = null; renderAll(); };
  wrap.appendChild(closeBtn);

  if(sub==='hair' && isCaptain){
    wrap.appendChild(buildSwatchRow('Hair', AVATAR.hair, wardrobe.hair, 'hair', (key)=>{
      setCrewWardrobe(roleKey, 'hair', key); renderAll();
    }, choices));
  } else if(sub==='hat'){
    wrap.appendChild(buildSwatchRow('Hat', AVATAR.hats, wardrobe.hat, 'hat', (key)=>{
      setCrewWardrobe(roleKey, 'hat', key); renderAll();
    }, choices));
  } else if(sub==='outfit'){
    wrap.appendChild(buildSwatchRow('Outfit', AVATAR.outfits, wardrobe.outfit, 'outfit', (key)=>{
      setCrewWardrobe(roleKey, 'outfit', key); renderAll();
    }, choices));
  } else if(sub==='weapon' && !isCaptain){
    wrap.appendChild(renderCrewWeaponSection(roleKey, wardrobe));
  } else {
    return null;
  }

  return wrap;
}

function renderCrewWeaponSection(roleKey, wardrobe){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = 'Weapon';
  section.appendChild(label);

  const foundWeapons = wardrobe.foundWeapons || {};
  const ownedKeys = new Set(Object.keys(state.ownedWeapons).filter(k=>state.ownedWeapons[k]));
  Object.keys(foundWeapons).forEach(k=>ownedKeys.add(k));

  if(ownedKeys.size===0){
    const hint = document.createElement('div');
    hint.className = 'hint-chip';
    hint.textContent = 'No weapons available yet — buy one from the Shop, or wait for a recruit to bring their own.';
    section.appendChild(hint);
    return section;
  }

  const row = document.createElement('div');
  row.className = 'avatar-swatch-row';

  const noneBtn = document.createElement('button');
  noneBtn.type = 'button';
  noneBtn.className = 'avatar-swatch' + (!wardrobe.weapon ? ' selected':'');
  noneBtn.innerHTML = `<span class="class-icon card">✕</span><span class="avatar-swatch-label">None</span>`;
  noneBtn.onclick = ()=>{ equipCrewWeapon(roleKey, null); renderAll(); };
  row.appendChild(noneBtn);

  Array.from(ownedKeys).forEach(key=>{
    const w = WEAPON_POOL.find(wp=>wp.key===key);
    if(!w) return;
    const foundTier = foundWeapons[key] || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'avatar-swatch' + (wardrobe.weapon===key ? ' selected':'');
    btn.innerHTML = `<span class="class-icon card">⚔</span><span class="avatar-swatch-label">${w.label}${foundTier>0 ? ` +${foundTier}` : ''}</span>`;
    btn.onclick = ()=>{ equipCrewWeapon(roleKey, key); renderAll(); };
    row.appendChild(btn);
  });
  section.appendChild(row);
  return section;
}

function renderShip(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🔨 Your Ship</div>
    <div class="hb-sub">Build the ship from merged parts, design its flag, or manage the hold.</div>`;
  wrap.appendChild(head);
  wrap.appendChild(renderNameField('Ship Name', state.shipName, 'Name your ship', (val)=>{ state.shipName = val; }));

  wrap.appendChild(renderSubtabToggle(
    [['parts','Ship Parts'],['flag','Flag'],['supplies','Supplies']],
    state.shipSubTab,
    (key)=>{ state.shipSubTab = key; renderAll(); }
  ));

  const divider = document.createElement('div');
  divider.className = 'rope-divider';
  divider.style.margin = '0 0 18px';
  wrap.appendChild(divider);

  const pages = { parts: renderShipPartsPage, flag: renderFlagEditor, supplies: renderShipSuppliesPage };
  wrap.appendChild((pages[state.shipSubTab] || renderShipPartsPage)());

  main.appendChild(wrap);
}

function renderShipSuppliesPage(){
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="hb-sub">Merge Supplies on the Merge Deck, then store them here — stored Supplies are what fulfill Orders out on the World Map's islands.</div>`;

  const grid = document.createElement('div');
  grid.className = 'hb-grid';
  TRACKS.supplies.classes.forEach(c=>{
    const stored = [];
    const onBoard = [];
    for(let t=1; t<=8; t++){
      const storedCount = state.shipStorage[`${c.key}_${t}`] || 0;
      if(storedCount>0) stored.push(`${classRankLabel('supplies', c.key, t)}×${storedCount}`);
      const boardCount = countClassTierOnBoard('supplies', c.key, t);
      if(boardCount>0) onBoard.push({t, count:boardCount});
    }
    const card = document.createElement('div');
    card.className = 'hb-card' + (stored.length ? ' filled':'');
    card.innerHTML = `${classIconHtml('supplies', c.key, c.letter, 'card')}
      <div class="hb-card-label">${c.label}</div>
      <div class="hb-card-rank">Stored: ${stored.length ? stored.join(', ') : 'none'}</div>`;
    if(onBoard.length){
      const btnRow = document.createElement('div');
      btnRow.className = 'hint-row';
      btnRow.style.marginTop = '6px';
      onBoard.forEach(({t,count})=>{
        const btn = document.createElement('button');
        btn.className = 'install-btn';
        btn.style.width = 'auto';
        btn.textContent = `Store ${classRankLabel('supplies', c.key, t)} (${count})`;
        btn.onclick = ()=> storeSupply(c.key, t);
        btnRow.appendChild(btn);
      });
      card.appendChild(btnRow);
    }
    grid.appendChild(card);
  });
  wrap.appendChild(grid);
  return wrap;
}

function renderShipPartsPage(){
  const wrap = document.createElement('div');
  const installedCount = TRACKS.ship.classes.filter(c=>state.shipBuild[c.key]).length;

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-sub">Merge Ship parts to Legendary on the Merge Deck, then install them here. ${installedCount} of 10 parts installed.</div>`;
  wrap.appendChild(head);
  wrap.appendChild(renderShipVisual());

  const grid = document.createElement('div');
  grid.className = 'hb-grid';
  TRACKS.ship.classes.forEach(c=>{
    const installed = !!state.shipBuild[c.key];
    const available = countClassTierOnBoard('ship', c.key, 8);
    const best = bestEverTier('ship', c.key);
    const card = document.createElement('div');
    card.className = 'hb-card' + (installed ? ' filled':'');
    card.innerHTML = `${classIconHtml('ship', c.key, c.letter, 'card')}
      <div class="hb-card-label">${c.label}</div>
      <div class="hb-card-rank">${installed ? 'Installed ✓' : (best ? TRACKS.ship.rankPrefixes[best-1]+' (best so far)' : 'Not merged yet')}</div>`;
    if(!installed){
      const btn = document.createElement('button');
      btn.className = 'install-btn';
      btn.disabled = available===0;
      btn.textContent = available>0 ? `Install Legendary (${available} ready)` : 'Need a Legendary part';
      btn.onclick = ()=> installShipPart(c.key);
      card.appendChild(btn);
    }
    grid.appendChild(card);
  });
  wrap.appendChild(grid);

  if(installedCount===10){
    const launchBtn = document.createElement('button');
    launchBtn.className = 'spawn-btn sb-ship';
    launchBtn.style.marginTop = '18px';
    launchBtn.textContent = 'Launch Ship into the Fleet';
    launchBtn.onclick = launchShip;
    wrap.appendChild(launchBtn);
  }

  return wrap;
}

function renderFlagEditor(){
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="hb-sub">Paint your own pirate flag, pixel by pixel — click and drag to draw. It flies from your ship on the dock scene above.</div>`;

  const editorRow = document.createElement('div');
  editorRow.className = 'flag-editor-row';

  const gridFrame = document.createElement('div');
  gridFrame.className = 'flag-grid-frame';
  const grid = document.createElement('div');
  grid.className = 'flag-grid';
  grid.style.gridTemplateColumns = `repeat(${FLAG_W}, 1fr)`;
  for(let i=0; i<FLAG_W*FLAG_H; i++){
    const cell = document.createElement('div');
    cell.className = 'flag-cell';
    cell.style.background = state.flag[i] || 'transparent';
    cell.addEventListener('mousedown', (e)=>{ e.preventDefault(); isFlagPainting = true; paintFlagCell(i, cell); });
    cell.addEventListener('mouseenter', ()=>{ if(isFlagPainting) paintFlagCell(i, cell); });
    grid.appendChild(cell);
  }
  gridFrame.appendChild(grid);
  editorRow.appendChild(gridFrame);

  const controls = document.createElement('div');
  controls.className = 'flag-controls';

  const paletteLabel = document.createElement('div');
  paletteLabel.className = 'avatar-section-title';
  paletteLabel.textContent = 'Colors';
  controls.appendChild(paletteLabel);

  const palette = document.createElement('div');
  palette.className = 'flag-palette';
  FLAG_PALETTE.forEach(p=>{
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'flag-swatch' + (state.flagCurrentColor===p.color ? ' active':'');
    sw.style.background = p.color;
    sw.title = p.key;
    sw.onclick = ()=>{ state.flagCurrentColor = p.color; renderAll(); };
    palette.appendChild(sw);
  });
  const eraser = document.createElement('button');
  eraser.type = 'button';
  eraser.className = 'flag-swatch flag-eraser' + (state.flagCurrentColor===null ? ' active':'');
  eraser.textContent = '✕';
  eraser.title = 'Eraser';
  eraser.onclick = ()=>{ state.flagCurrentColor = null; renderAll(); };
  palette.appendChild(eraser);
  controls.appendChild(palette);

  const customColor = document.createElement('input');
  customColor.type = 'color';
  customColor.className = 'flag-custom-color';
  customColor.value = state.flagCurrentColor || '#1A1512';
  customColor.oninput = (e)=>{ state.flagCurrentColor = e.target.value; renderAll(); };
  controls.appendChild(customColor);

  const clearBtn = document.createElement('button');
  clearBtn.className = 'install-btn';
  clearBtn.style.marginTop = '10px';
  clearBtn.textContent = 'Clear Flag';
  clearBtn.onclick = clearFlag;
  controls.appendChild(clearBtn);

  editorRow.appendChild(controls);
  wrap.appendChild(editorRow);

  return wrap;
}

