// Shared across files (see worldmap-data.js's loot-unlock toasts) —
// looks up an option pool's label back from just its key.
function findLabel(list, key){
  return (list.find(o=>o.key===key)||{}).label || '—';
}

function renderAvatarTab(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'avatar-wrap character-frame custom-background';
  wrap.appendChild(backToMainButton());

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🏴‍☠️ Your Character</div>
    <div class="hb-sub">Outfit your captain here. New weapons and wardrobe pieces show up as soon as you buy or unlock them, and you can come back and re-edit anytime.</div>`;
  wrap.appendChild(head);

  const divider = document.createElement('div');
  divider.className = 'rope-divider';
  divider.style.margin = '0 0 18px';
  wrap.appendChild(divider);

  wrap.appendChild(renderCharacterEdit());

  main.appendChild(wrap);
}

function renderCharacterEdit(){
  const wrap = document.createElement('div');

  wrap.appendChild(renderNameField("Captain's Name", state.playerName, 'Name your captain', (val)=>{ state.playerName = val; }));

  const frame = document.createElement('div');
  frame.className = 'avatar-canvas-frame';
  const previewCanvas = document.createElement('canvas');
  previewCanvas.className = 'avatar-canvas';
  frame.appendChild(previewCanvas);
  wrap.appendChild(frame);
  drawAvatarOnCanvas(previewCanvas, captainAvatarChoices());

  wrap.appendChild(buildSwatchRow('Body Type', AVATAR.builds, state.avatar.build, 'build', (key)=>{
    state.avatar.build = key; renderAll();
  }, captainAvatarChoices(), 'one-line'));
  wrap.appendChild(renderHeightSlider(previewCanvas));
  wrap.appendChild(buildSpectrumSliderRow('Hair Color', state.avatar.hairColor, (val)=>{
    state.avatar.hairColor = val; renderAll();
  }));
  wrap.appendChild(renderWeaponSection());

  const customizeBtn = document.createElement('button');
  customizeBtn.type = 'button';
  customizeBtn.className = 'spawn-btn sb-crew';
  customizeBtn.style.marginTop = '4px';
  customizeBtn.textContent = '🎨 Customize Wardrobe (Hair, Hat, Outfit)';
  customizeBtn.onclick = ()=> { state.crewCustomizeKey = 'captain'; renderAll(); };
  wrap.appendChild(customizeBtn);

  wrap.appendChild(renderCaptainStatsSection());
  wrap.appendChild(renderAvatarAssetStatus());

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
      <div class="character-stat-row"><span>Magic Fruit</span><span>${captainFruit ? `🍈 ${captainFruit.name} — ${fruitSubtitle(captainFruit)}` : 'None yet — offer a found fruit to yourself from the Crew tab'}</span></div>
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
    hint.textContent = 'No weapons yet — the Shop tab restocks daily.';
    section.appendChild(hint);
    return section;
  }

  const row = document.createElement('div');
  row.className = 'avatar-swatch-row';
  owned.forEach(w=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'avatar-swatch' + (state.avatar.weapon===w.key ? ' selected':'');
    btn.innerHTML = `<span class="class-icon card">⚔</span><span class="avatar-swatch-label">${w.label}</span>`;
    btn.onclick = ()=>{ state.avatar.weapon = w.key; renderAll(); };
    row.appendChild(btn);
  });
  section.appendChild(row);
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

function renderAvatarAssetStatus(){
  const files = allAvatarFiles();
  const loaded = files.filter(f=> getAvatarAsset(f).status==='loaded').length;
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="hb-title">Art Files</div>
    <div class="hb-sub">${loaded} of ${files.length} found in assets/avatar/. Drop PNGs in that folder (see README.txt there) and refresh this page.</div>`;
  const list = document.createElement('div');
  list.className = 'avatar-asset-list';
  files.forEach(f=>{
    const status = getAvatarAsset(f).status;
    const chip = document.createElement('span');
    chip.className = 'avatar-asset-chip ' + status;
    chip.textContent = (status==='loaded' ? '✓ ' : status==='missing' ? '✗ ' : '… ') + f;
    list.appendChild(chip);
  });
  wrap.appendChild(list);
  return wrap;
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
  slider.oninput = (e)=> onChange(Number(e.target.value));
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

// `baseChoices` is whichever full avatar-choices object the swatch
// thumbnails should composite over — defaults to the player's own avatar,
// but the Crew tab's per-member customizer (see render-crew-ship.js)
// passes that crew member's own build/skin/hair/hat/outfit instead, so
// the same unlocked-only picker works for anyone, not just the player.
// `rowClass` is an optional extra class on the row itself — see
// '.avatar-swatch-row.one-line' (styles.css), used for Body Type so all 8
// options stay on one line instead of wrapping.
function buildSwatchRow(title, options, selectedKey, category, onSelect, baseChoices, rowClass){
  const base = baseChoices || state.avatar;
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = title;
  section.appendChild(label);

  const row = document.createElement('div');
  row.className = 'avatar-swatch-row' + (rowClass ? ' '+rowClass : '');
  options.forEach(opt=>{
    const unlocked = isAvatarOptionUnlocked(opt, category);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'avatar-swatch' + (opt.key===selectedKey ? ' selected':'') + (unlocked ? '' : ' locked');

    const thumb = document.createElement('canvas');
    thumb.className = 'avatar-thumb';
    btn.appendChild(thumb);
    const choices = { ...base, [category]: opt.key };
    drawAvatarOnCanvas(thumb, choices);

    const lbl = document.createElement('span');
    lbl.className = 'avatar-swatch-label';
    lbl.textContent = unlocked ? opt.label : `🔒 ${opt.unlock.hint}`;
    btn.appendChild(lbl);

    btn.onclick = unlocked
      ? (()=> onSelect(opt.key))
      : (()=> toast(`Locked — ${opt.unlock.hint}`));
    row.appendChild(btn);
  });
  section.appendChild(row);
  return section;
}

