function renderAvatarTab(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'avatar-wrap character-frame' + (state.characterSubTab==='view' ? ' captains-quarters' : '');
  wrap.appendChild(backToMainButton());

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🏴‍☠️ Your Character</div>
    <div class="hb-sub">View how your character is currently outfitted, or switch to Edit to change any of it. New weapons and wardrobe pieces show up here as soon as you buy or unlock them, and you can come back and re-edit anytime.</div>`;
  wrap.appendChild(head);

  const toggle = renderSubtabToggle(
    [['view','View Character'],['edit','Edit Character']],
    state.characterSubTab,
    (key)=>{ state.characterSubTab = key; renderAll(); }
  );
  wrap.appendChild(toggle);

  const divider = document.createElement('div');
  divider.className = 'rope-divider';
  divider.style.margin = '0 0 18px';
  wrap.appendChild(divider);

  wrap.appendChild(state.characterSubTab==='view' ? renderCharacterView() : renderCharacterEdit());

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
  drawAvatarOnCanvas(previewCanvas, state.avatar);

  wrap.appendChild(buildSwatchRow('Build', AVATAR.builds, state.avatar.build, 'build', (key)=>{
    state.avatar.build = key; renderAll();
  }));
  wrap.appendChild(renderHeightSlider(previewCanvas));
  wrap.appendChild(buildSwatchRow('Skin Tone', AVATAR.skinTones, state.avatar.skin, 'skin', (key)=>{
    state.avatar.skin = key; renderAll();
  }));
  wrap.appendChild(buildSwatchRow('Hair', AVATAR.hair, state.avatar.hair, 'hair', (key)=>{
    state.avatar.hair = key; renderAll();
  }));
  wrap.appendChild(buildSwatchRow('Hat', AVATAR.hats, state.avatar.hat, 'hat', (key)=>{
    state.avatar.hat = key; renderAll();
  }));
  wrap.appendChild(buildSwatchRow('Outfit', AVATAR.outfits, state.avatar.outfit, 'outfit', (key)=>{
    state.avatar.outfit = key; renderAll();
  }));
  wrap.appendChild(renderWeaponSection());
  wrap.appendChild(renderAvatarAssetStatus());

  return wrap;
}

function renderCharacterView(){
  const wrap = document.createElement('div');

  const frame = document.createElement('div');
  frame.className = 'avatar-canvas-frame';
  const previewCanvas = document.createElement('canvas');
  previewCanvas.className = 'avatar-canvas';
  frame.appendChild(previewCanvas);
  wrap.appendChild(frame);
  drawAvatarOnCanvas(previewCanvas, state.avatar);

  const findLabel = (list, key)=> (list.find(o=>o.key===key)||{}).label || '—';
  const heightFt = Math.round(heightScaleToFeet(state.avatar.heightScale));
  const captainTier = bestEverTier('crew', 'captain');
  const captainRank = TRACKS.crew.rankPrefixes[captainTier-1] || 'Novice';
  const level = (state.bounty||0)>0 ? bountyLevel() : '';
  const captainFruitKey = state.crewFruit.captain;
  const captainFruit = captainFruitKey ? fruitByKey(captainFruitKey) : null;

  const statsSection = document.createElement('div');
  statsSection.className = 'avatar-section';
  statsSection.innerHTML = `<div class="avatar-section-title">⚓ Outfitted As</div>
    <div class="character-stat-list">
      <div class="character-stat-row"><span>Captain</span><span>${state.playerName || 'Unnamed'}${level ? ` (${level})` : ''}</span></div>
      <div class="character-stat-row"><span>Rank</span><span>${captainRank} Captain (Tier ${captainTier}/8) — merge Captain tiles to climb</span></div>
      <div class="character-stat-row"><span>Bounty</span><span>${fmt(state.bounty||0)}g — claim islands and win their boss fights to raise it</span></div>
      <div class="character-stat-row"><span>Personal Bounty</span><span>${fmt(state.crewBounty.captain||0)}g — your own feats: ranking up and your share of every fight won</span></div>
      <div class="character-stat-row"><span>Combat Power</span><span>${state.combatPower||0} — cash in Legendary tiles on the Merge Deck; boosts fight damage</span></div>
      <div class="character-stat-row"><span>Magic Fruit</span><span>${captainFruit ? `🍈 ${captainFruit.name} — ${fruitSubtitle(captainFruit)}` : 'None yet — offer a found fruit to yourself from the Crew tab'}</span></div>
      ${captainFruit ? `<div class="character-stat-row"><span>Fruit Combat Bonus</span><span>+${fruitCombatStats(captainFruit).atk} ATK / +${fruitCombatStats(captainFruit).def} DEF / +${fruitCombatStats(captainFruit).hp} HP — ${fruitEffects(captainFruit).map(e=>e.label).join(', ')}</span></div>` : ''}
      <div class="character-stat-row"><span>Build</span><span>${findLabel(AVATAR.builds, state.avatar.build)}</span></div>
      <div class="character-stat-row"><span>Height</span><span>${heightFt} ft</span></div>
      <div class="character-stat-row"><span>Skin Tone</span><span>${findLabel(AVATAR.skinTones, state.avatar.skin)}</span></div>
      <div class="character-stat-row"><span>Hair</span><span>${findLabel(AVATAR.hair, state.avatar.hair)}</span></div>
      <div class="character-stat-row"><span>Hat</span><span>${findLabel(AVATAR.hats, state.avatar.hat)}</span></div>
      <div class="character-stat-row"><span>Outfit</span><span>${findLabel(AVATAR.outfits, state.avatar.outfit)}</span></div>
      <div class="character-stat-row"><span>Weapon</span><span>${state.avatar.weapon ? findLabel(WEAPON_POOL, state.avatar.weapon) : 'None equipped'}</span></div>
    </div>`;
  wrap.appendChild(statsSection);

  const powersSection = document.createElement('div');
  powersSection.className = 'avatar-section';
  powersSection.innerHTML = `<div class="avatar-section-title">✨ Powers & Upgrades</div>
    <div class="hint-chip">Magic Fruit and Power systems haven't been built yet — this is where they'll show up once they exist.</div>`;
  wrap.appendChild(powersSection);

  return wrap;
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
  const readout = document.createElement('span');
  readout.className = 'avatar-height-readout';
  readout.textContent = `${slider.value} ft`;

  // Live-update just the preview canvas while dragging (smooth, no full
  // re-render), then commit with a full renderAll() on release so the
  // swatch thumbnails and header icon pick up the new height too.
  slider.oninput = (e)=>{
    state.avatar.heightScale = feetToHeightScale(Number(e.target.value));
    readout.textContent = `${e.target.value} ft`;
    drawAvatarOnCanvas(previewCanvas, state.avatar);
  };
  slider.onchange = ()=> renderAll();

  row.appendChild(slider);
  row.appendChild(readout);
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

// `baseChoices` is whichever full avatar-choices object the swatch
// thumbnails should composite over — defaults to the player's own avatar,
// but the Crew tab's per-member customizer (see render-crew-ship.js)
// passes that crew member's own build/skin/hair/hat/outfit instead, so
// the same unlocked-only picker works for anyone, not just the player.
function buildSwatchRow(title, options, selectedKey, category, onSelect, baseChoices){
  const base = baseChoices || state.avatar;
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = title;
  section.appendChild(label);

  const row = document.createElement('div');
  row.className = 'avatar-swatch-row';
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

