function renderCrewVisual(){
  const { tier, total, max, next } = currentCrewRoomTier();
  const outer = document.createElement('div');
  outer.className = 'crew-room-outer';

  const room = document.createElement('div');
  room.className = 'crew-room';
  room.innerHTML = `<div class="crew-room-fallback">🚪<br>${tier.label}<br><span class="crew-room-fallback-note">Art not drawn yet</span></div>
    <img class="crew-room-bg" src="${CREW_ROOM.assetBase}${tier.file}" alt="" onerror="this.remove()">`;

  // Only crew already found stand in the room; an empty berth stays empty.
  CREW_ROOM_POSITIONS.forEach(pos=>{
    const c = TRACKS.crew.classes.find(cl=>cl.key===pos.key);
    const best = bestEverTier('crew', c.key);
    const recruited = !!state.crewRecruited[c.key];
    if(!recruited) return;
    const portrait = document.createElement('div');
    portrait.className = 'crew-room-portrait' + (recruited ? ' recruited':'') + (pos.key==='captain' ? ' captain-portrait' : '');
    portrait.style.left = pos.x+'%';
    portrait.style.top = pos.y+'%';
    portrait.style.setProperty('--portrait-scale', pos.scale || 1);
    if(recruited){
      // Show the actual character each role was built with (the captain's
      // own created look, or a recruited crew member's role-derived one —
      // see choicesForCustomize()) standing in the room.
      const canvas = document.createElement('canvas');
      canvas.className = 'crew-room-avatar';
      portrait.appendChild(canvas);
      drawAvatarOnCanvas(canvas, choicesForCustomize(c.key));
    }
    portrait.title = `${c.label} — ${best ? TRACKS.crew.rankPrefixes[best-1] : 'Recruited, awaiting first merge'}`;
    if(recruited){
      portrait.tabIndex = 0;
      portrait.setAttribute('role', 'button');
      portrait.setAttribute('aria-label', `${c.label}${c.key==='captain' ? ' (you)' : ''}`);
      portrait.onclick = ()=> openCrewMember(c.key);
      portrait.onkeydown = (e)=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); openCrewMember(c.key); } };
    }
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
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';
  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🧭 Crew</div>`;
  wrap.appendChild(head);
  wrap.appendChild(renderNameField('Crew Name', state.crewName, 'Name your crew', (val)=>{ state.crewName = val; }));
  wrap.appendChild(renderRecruitCandidates());
  wrap.appendChild(renderUnclaimedFruits());
  wrap.appendChild(renderCrewVisual());

  main.appendChild(wrap);
}

// Crew member sheet: opened by tapping someone in the bunk room. Rank,
// bounty and fruit, plus a door to their Wardrobe. The captain opens the
// Captain sheet instead (see openCrewMember).
function openCrewMember(roleKey){
  if(roleKey==='captain'){ openSheet('captain'); return; }
  state.crewCustomizeKey = roleKey;
  openSheet('crewcard');
}

function renderCrewCardSheet(){
  const main = screenRoot();
  main.innerHTML = '';
  const c = TRACKS.crew.classes.find(cl=>cl.key===state.crewCustomizeKey);
  if(!c || !state.crewRecruited[c.key]) return;
  const best = bestEverTier('crew', c.key);
  const bounty = state.crewBounty[c.key] || 0;
  const fruitKey = state.crewFruit[c.key];
  const wardrobe = crewWardrobeFor(c.key);
  const weapon = wardrobe.weapon && WEAPON_POOL.find(w=>w.key===wardrobe.weapon);

  const wrap = document.createElement('div');
  wrap.className = 'crew-card-sheet';
  const frame = document.createElement('div');
  frame.className = 'avatar-canvas-frame crew-card-frame';
  const canvas = document.createElement('canvas');
  canvas.className = 'avatar-canvas';
  frame.appendChild(canvas);
  wrap.appendChild(frame);
  drawAvatarOnCanvas(canvas, choicesForCustomize(c.key));

  const stats = document.createElement('div');
  stats.className = 'character-stat-list';
  stats.innerHTML = `
    <div class="character-stat-row"><span>Rank</span><span>${best ? `${TRACKS.crew.rankPrefixes[best-1]} (Tier ${best}/8)` : 'Recruited, not merged yet'}</span></div>
    <div class="character-stat-row"><span>Bounty</span><span>${fmt(bounty)}</span></div>
    <div class="character-stat-row"><span>Weapon</span><span>${weapon ? weapon.label : 'None'}</span></div>
    <div class="character-stat-row"><span>Magic Fruit</span><span>${fruitKey ? `🍈 ${fruitByKey(fruitKey).name}` : 'None'}</span></div>`;
  wrap.appendChild(stats);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'spawn-btn sb-crew';
  btn.style.marginTop = '12px';
  btn.textContent = '🎨 Wardrobe: hat, outfit, weapon';
  btn.onclick = ()=> openWardrobe(c.key);
  wrap.appendChild(btn);
  main.appendChild(wrap);
}

// Wardrobe sheet (docs/screen-flow.md section 3): live preview, a strip
// of slots, and the selected slot's picker on the same sheet, so there is
// never a popup on top of a popup. Opened with openWardrobe(roleKey) from a
// crew card or the Captain sheet's Character page.
function renderWardrobeSheet(){
  const main = screenRoot();
  main.innerHTML = '';
  const roleKey = state.crewCustomizeKey && state.crewRecruited[state.crewCustomizeKey] ? state.crewCustomizeKey : 'captain';
  const slots = wardrobeSlotsFor(roleKey, crewWardrobeFor(roleKey));
  if(!slots.some(sl=>sl.key===state.wardrobeSubcategory)) state.wardrobeSubcategory = slots[0].key;
  main.appendChild(renderCrewCustomizePanel(roleKey));
  const picker = renderWardrobeSlotPicker(roleKey);
  if(picker) main.appendChild(picker);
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
  const base = isCaptain ? { build: state.avatar.build, skin: state.avatar.skin } : crewAppearanceBase(roleKey);
  const wardrobe = crewWardrobeFor(roleKey);
  return { ...base, ...wardrobe, heightScale:1,
    hairColor: isCaptain ? state.avatar.hairColor : (base.hairColor ?? null) };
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
// shows just that slot's picker below it (renderWardrobeSlotPicker), on
// the same Wardrobe sheet.
function renderCrewCustomizePanel(roleKey){
  const cls = TRACKS.crew.classes.find(c=>c.key===roleKey);
  const wrap = document.createElement('div');
  wrap.className = 'character-frame changing-room';

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-sub">Pieces you buy or find are shared: every crew member, you included, can wear them.</div>`;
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
    if(state.wardrobeSubcategory===slot.key) btn.setAttribute('aria-pressed', 'true');
    btn.innerHTML = `<span class="wardrobe-icon-glyph">${slot.icon}</span><span class="wardrobe-icon-label">${slot.label}</span><span class="wardrobe-icon-current">${slot.current ? slot.current.label : 'None'}</span>`;
    btn.onclick = ()=>{ state.wardrobeSubcategory = slot.key; renderAll(); };
    iconRow.appendChild(btn);
  });
  wrap.appendChild(iconRow);

  if(isCaptain){
    const note = document.createElement('div');
    note.className = 'hint-chip';
    note.style.marginTop = '10px';
    note.textContent = 'Your weapon and hair colour are on the Character page of the Captain sheet.';
    wrap.appendChild(note);
  }

  return wrap;
}

// The selected slot's picker on the Wardrobe sheet (buildSwatchRow() or
// the crew weapon section). Returns null when the slot has no picker for
// this role, so renderWardrobeSheet() shows nothing below the strip.
function renderWardrobeSlotPicker(roleKey){
  const sub = state.wardrobeSubcategory;
  if(!sub) return null;
  const isCaptain = roleKey==='captain';
  const wardrobe = crewWardrobeFor(roleKey);
  const choices = choicesForCustomize(roleKey);

  const wrap = document.createElement('div');
  wrap.className = 'character-frame';

  if(sub==='hair' && isCaptain){
    wrap.appendChild(buildSwatchRow('Hair', AVATAR.hair, wardrobe.hair, 'hair', (key)=>{
      setCrewWardrobe(roleKey, 'hair', key); renderAll();
    }, choices, {preview:true}));
  } else if(sub==='hat'){
    wrap.appendChild(buildSwatchRow('Hat', AVATAR.hats, wardrobe.hat, 'hat', (key)=>{
      setCrewWardrobe(roleKey, 'hat', key); renderAll();
    }, choices, {preview:true}));
  } else if(sub==='outfit'){
    wrap.appendChild(buildSwatchRow('Outfit', AVATAR.outfits, wardrobe.outfit, 'outfit', (key)=>{
      setCrewWardrobe(roleKey, 'outfit', key); renderAll();
    }, choices, {preview:true}));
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

  const items = [{key:null, label:'None'}, ...Array.from(ownedKeys).map(key=>{
    const w = WEAPON_POOL.find(wp=>wp.key===key);
    const foundTier = foundWeapons[key] || 0;
    return w && {key, label: w.label + (foundTier>0 ? ` +${foundTier}` : '')};
  }).filter(Boolean)];
  const picker = buildArrowPicker('Weapon', items, wardrobe.weapon || null, (key)=>{ equipCrewWeapon(roleKey, key); renderAll(); });
  picker.querySelector('.avatar-section-title').remove(); // this section already has its title
  section.appendChild(picker);
  return section;
}

function renderShip(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🔨 Your Ship</div>`;
  wrap.appendChild(head);
  wrap.appendChild(renderNameField('Ship Name', state.shipName, 'Name your ship', (val)=>{ state.shipName = val; }));

  // Fleet joins the sections once the first ship has launched.
  const sections = [['parts','Parts'],['flag','Flag'],['hold','Hold']];
  if(state.fleet.length>0) sections.push(['fleet',`Fleet (${state.fleet.length})`]);
  if(!sections.some(([k])=>k===state.shipSubTab)) state.shipSubTab = 'parts';
  wrap.appendChild(renderSubtabToggle(
    sections,
    state.shipSubTab,
    (key)=>{ state.shipSubTab = key; renderAll(); }
  ));

  const divider = document.createElement('div');
  divider.className = 'rope-divider';
  divider.style.margin = '0 0 18px';
  wrap.appendChild(divider);

  const pages = { parts: renderShipPartsPage, flag: renderFlagEditor, hold: renderShipSuppliesPage, fleet: renderFleetPage };
  wrap.appendChild((pages[state.shipSubTab] || renderShipPartsPage)());

  main.appendChild(wrap);
}

function renderShipSuppliesPage(){
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="hb-sub">Supplies in the hold fill island Orders. Stow them from the Deck: tap a Supplies piece, then Stow in hold.</div>`;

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
  head.innerHTML = `<div class="hb-sub">${installedCount} of 10 parts installed. Merge a part to Legendary on the Deck, then install it from there or here.</div>`;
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
    launchBtn.textContent = 'Launch ship into the Fleet';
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
    cell.dataset.i = i;
    grid.appendChild(cell);
  }
  // Pointer events, so dragging paints with a finger as well as a mouse.
  // The grid captures the pointer, so lifting it anywhere ends the stroke;
  // then the HUD flag is refreshed and the change is saved.
  let painting = false;
  const paintAt = (x, y)=>{
    const cell = document.elementFromPoint(x, y);
    if(cell && cell.parentNode===grid) paintFlagCell(Number(cell.dataset.i), cell);
  };
  grid.addEventListener('pointerdown', (e)=>{
    e.preventDefault();
    painting = true;
    grid.setPointerCapture(e.pointerId);
    paintAt(e.clientX, e.clientY);
  });
  grid.addEventListener('pointermove', (e)=>{ if(painting) paintAt(e.clientX, e.clientY); });
  const endStroke = ()=>{ if(!painting) return; painting = false; renderHeader(); scheduleSave(); };
  grid.addEventListener('pointerup', endStroke);
  grid.addEventListener('pointercancel', endStroke);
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
  // renderAll() on every input would replace the open picker; commit on change.
  customColor.oninput = (e)=>{ state.flagCurrentColor = e.target.value; };
  customColor.onchange = ()=> renderAll();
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

