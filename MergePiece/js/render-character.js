// Shared across files (see worldmap-data.js's loot-unlock toasts) —
// looks up an option pool's label back from just its key.
function findLabel(list, key){
  return (list.find(o=>o.key===key)||{}).label || '—';
}

// Captain sheet › Character page.
function renderAvatarTab(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'avatar-wrap character-frame custom-background';
  wrap.appendChild(renderCharacterEdit());

  main.appendChild(wrap);
}

function renderCharacterEdit(){
  const wrap = document.createElement('div');

  wrap.appendChild(renderNameField("Captain's Name", state.playerName, 'Name your captain', (val)=>{ state.playerName = val; }));

  const frame = document.createElement('div');
  frame.className = 'avatar-canvas-frame editor-canvas-frame';
  const previewCanvas = document.createElement('canvas');
  previewCanvas.className = 'avatar-canvas face-right';
  frame.appendChild(previewCanvas);
  wrap.appendChild(frame);
  drawAvatarOnCanvas(previewCanvas, captainAvatarChoices());

  // state.avatar.build is `${sex}_${shape}`: Body Type picks the sex, Body Shape the shape.
  const build = avatarBuild(state.avatar);
  wrap.appendChild(buildArrowPicker('Body Type', AVATAR_SEXES.map(s=>({key:s.id, label:s.name})), build.sex, (sex)=>{
    state.avatar.build = `${sex}_${build.type}`; renderAll();
  }));
  wrap.appendChild(buildArrowPicker('Body Shape', AVATAR_BODY_TYPES.map(t=>({key:t.id, label:t.name})), build.type, (type)=>{
    state.avatar.build = `${build.sex}_${type}`; renderAll();
  }));
  wrap.appendChild(buildSwatchRow('Skin Tone', AVATAR.skins, state.avatar.skin, 'skin', (key)=>{
    state.avatar.skin = key; renderAll();
  }, captainAvatarChoices()));
  wrap.appendChild(renderHeightSlider(previewCanvas));
  // While dragging, redraw only the preview: a full renderAll() would
  // replace the slider under the finger and end the drag.
  wrap.appendChild(buildSpectrumSliderRow('Hair Color', state.avatar.hairColor, (val, live)=>{
    state.avatar.hairColor = val;
    if(live) drawAvatarOnCanvas(previewCanvas, captainAvatarChoices()); else renderAll();
  }));
  wrap.appendChild(renderWeaponSection());

  const customizeBtn = document.createElement('button');
  customizeBtn.type = 'button';
  customizeBtn.className = 'spawn-btn sb-crew';
  customizeBtn.style.marginTop = '4px';
  customizeBtn.textContent = '🎨 Wardrobe: hair, hat, outfit';
  customizeBtn.onclick = ()=> openWardrobe('captain');
  wrap.appendChild(customizeBtn);

  wrap.appendChild(renderCaptainStatsSection());

  return wrap;
}

// Read-only captain stats that used to live on the separate "View
// Character" tab (removed — Character is a single edit screen now).
// Only the stuff not already visible/editable above: rank, bounty, combat
// power, magic fruit. Body Type/Height/Hair/Hat/Outfit/Weapon are left out
// since those are already right there in the controls above this.
function renderCaptainStatsSection(){
  const captainTier = bestEverTier('crew', 'captain');
  const captainRank = TRACKS.crew.rankPrefixes[captainTier-1] || 'Novice';
  const level = (state.bounty||0)>0 ? bountyLevel() : '';
  const captainFruitKey = state.crewFruit.captain;
  const captainFruit = captainFruitKey ? fruitByKey(captainFruitKey) : null;

  const statsSection = document.createElement('div');
  statsSection.className = 'avatar-section';
  statsSection.innerHTML = `<div class="avatar-section-title">⚓ Captain's Record</div>
    <div class="character-stat-list">
      <div class="character-stat-row"><span>Captain</span><span class="captain-name"></span></div>
      <div class="character-stat-row"><span>Rank</span><span>${captainRank} Captain (Tier ${captainTier}/8) — merge Captain tiles to climb</span></div>
      <div class="character-stat-row"><span>Bounty</span><span>${fmt(state.bounty||0)}g — claim islands and win their boss fights to raise it</span></div>
      <div class="character-stat-row"><span>Combat Power</span><span>${state.combatPower||0} — cash in Legendary tiles on the Merge Deck; boosts fight damage</span></div>
      <div class="character-stat-row"><span>Magic Fruit</span><span>${captainFruit ? `🍈 ${captainFruit.name} — ${fruitSubtitle(captainFruit)}` : 'None yet — offer a found fruit to yourself from Crew'}</span></div>
      ${captainFruit ? `<div class="character-stat-row"><span>Fruit Combat Bonus</span><span>+${fruitCombatStats(captainFruit).atk} ATK / +${fruitCombatStats(captainFruit).def} DEF / +${fruitCombatStats(captainFruit).hp} HP — ${fruitEffects(captainFruit).map(e=>e.label).join(', ')}</span></div>` : ''}
    </div>`;
  // Typed by the player, so set as plain text — never parsed as HTML.
  statsSection.querySelector('.captain-name').textContent = `${state.playerName || 'Unnamed'}${level ? ` (${level})` : ''}`;
  return statsSection;
}

function renderWeaponSection(){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = 'Weapon';
  section.appendChild(label);

  const owned = WEAPON_POOL.filter(w=>state.ownedWeapons[w.key]);
  if(owned.length===0){
    const hint = document.createElement('div');
    hint.className = 'hint-chip';
    hint.textContent = 'No weapons yet — the Port restocks daily (tap your gold).';
    section.appendChild(hint);
    return section;
  }

  const picker = buildArrowPicker('Weapon', owned, state.avatar.weapon, (key)=>{ state.avatar.weapon = key; renderAll(); });
  picker.querySelector('.avatar-section-title').remove(); // this section already has its title
  section.appendChild(picker);
  return section;
}

function renderHeightSlider(previewCanvas){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = 'Height';
  section.appendChild(label);

  const row = document.createElement('div');
  row.className = 'avatar-height-row';
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = String(HEIGHT_MIN_FT); slider.max = String(HEIGHT_MAX_FT); slider.step = '1';
  slider.value = String(Math.round(heightScaleToFeet(state.avatar.heightScale)));
  slider.className = 'avatar-height-slider';

  // Live-update just the preview canvas while dragging (smooth, no full
  // re-render), then commit with a full renderAll() on release so the
  // swatch thumbnails and header icon pick up the new height too.
  slider.oninput = (e)=>{
    state.avatar.heightScale = feetToHeightScale(Number(e.target.value));
    drawAvatarOnCanvas(previewCanvas, captainAvatarChoices());
  };
  slider.onchange = ()=> renderAll();

  row.appendChild(slider);
  section.appendChild(row);
  return section;
}

// Hair Color's slider — one 0-100 control sweeping white -> the full
// rainbow -> black (see hairSpectrumFilter() in avatar-data.js), instead
// of just a hue wheel. A null value means "no tint, use the art's
// original color" (the starting state), represented here as the slider
// not being dragged yet rather than forcing an arbitrary starting color.
// Captain-only — crew members' base look is fixed per role, not
// player-tinted, so this never appears on the Crew tab's customizer.
function buildSpectrumSliderRow(title, value, onChange){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = title;
  section.appendChild(label);

  const row = document.createElement('div');
  row.className = 'hue-slider-row';
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.className = 'hue-slider';
  slider.min = 0;
  slider.max = 100;
  slider.value = value==null ? 0 : value;
  slider.oninput = (e)=> onChange(Number(e.target.value), true);
  slider.onchange = (e)=> onChange(Number(e.target.value), false);
  row.appendChild(slider);

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'install-btn';
  resetBtn.style.width = 'auto';
  resetBtn.style.marginTop = '0';
  resetBtn.textContent = 'Original';
  resetBtn.disabled = value==null;
  resetBtn.onclick = ()=> onChange(null);
  row.appendChild(resetBtn);

  section.appendChild(row);
  return section;
}

// One option at a time, with ◀ ▶ arrows to step through the choices
// (wrapping at the ends). `items` are {key, label}; picking calls
// onSelect(key). `preview(item)`, if given, draws that item into a small
// canvas inside the picker (used where the big preview isn't visible).
// `lockedHints` lists what the options not offered yet need, so the
// player can see more is coming.
function buildArrowPicker(title, items, selectedKey, onSelect, {preview=null, lockedHints=[]}={}){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = title;
  section.appendChild(label);

  const n = items.length;
  let idx = items.findIndex(o=>o.key===selectedKey);
  if(idx<0) idx = 0;
  const row = document.createElement('div');
  row.className = 'avatar-picker';
  const arrow = (glyph, dir)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'avatar-picker-arrow';
    b.textContent = glyph;
    b.setAttribute('aria-label', `${dir<0 ? 'Previous' : 'Next'} ${title}`);
    b.disabled = n<2;
    b.onclick = ()=> onSelect(items[(idx + dir + n) % n].key);
    return b;
  };
  const center = document.createElement('div');
  center.className = 'avatar-picker-center';
  if(preview && n){
    const thumb = document.createElement('canvas');
    thumb.className = 'avatar-thumb';
    preview(items[idx], thumb);
    center.appendChild(thumb);
  }
  const name = document.createElement('span');
  name.className = 'avatar-picker-label';
  name.textContent = n ? items[idx].label : 'None available';
  center.appendChild(name);
  const count = document.createElement('span');
  count.className = 'avatar-picker-count';
  count.textContent = n ? `${idx+1} of ${n}` : '';
  center.appendChild(count);
  row.append(arrow('◀', -1), center, arrow('▶', 1));
  section.appendChild(row);

  const hints = [...new Set(lockedHints)];
  if(lockedHints.length){
    const lock = document.createElement('div');
    lock.className = 'avatar-picker-locked';
    lock.textContent = `🔒 ${lockedHints.length} more to unlock`;
    lock.title = hints.join('\n');
    section.appendChild(lock);
  }
  return section;
}

// The avatar option pickers (Body Type, Skin Tone, Hair, Hat, Outfit).
// Only unlocked options are offered; locked ones are counted with their
// hints. `baseChoices` is the full avatar-choices object to preview over —
// the player's own by default, or a crew member's (see
// render-crew-ship.js). With {preview:true} the picker shows a small
// preview of the current choice.
function buildSwatchRow(title, options, selectedKey, category, onSelect, baseChoices, {preview=false}={}){
  const base = baseChoices || state.avatar;
  const unlocked = options.filter(o=>isAvatarOptionUnlocked(o, category));
  const locked = options.filter(o=>!isAvatarOptionUnlocked(o, category));
  return buildArrowPicker(title, unlocked, selectedKey, onSelect, {
    lockedHints: locked.map(o=>o.unlock.hint),
    preview: preview ? (opt, canvas)=> drawAvatarOnCanvas(canvas, { ...base, [category]: opt.key }) : null,
  });
}
