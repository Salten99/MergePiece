// The Port sheet (opened from the gold chip or Home Port).
function renderShopTab(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap shop-tab-wrap';

  const seed = dailySeed();
  const weapons = seededPick(WEAPON_POOL, seed, 1, 2);
  // Picked from every buyable piece, then owned ones hidden: buying one
  // empties its spot instead of rerolling the whole shelf.
  const wardrobeItems = seededPick(buildWardrobeShopPool(), seed, 3, 2)
    .filter(e=> !isAvatarOptionUnlocked(e.opt, e.category));

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🛒 Parrot's Plunder Trading Post</div>
    <div class="hb-sub">Fresh stock every day — today's date sets what's on the shelf, so check back tomorrow for something new (${new Date().toDateString()}).</div>`;
  wrap.appendChild(head);

  // The shelf-lined trading-post scene (assets/environment/shop.png) —
  // each section below is pinned to one of its shelves/counters (top
  // shelf, lower shelf, bench, floor counter, top to bottom) instead of
  // just stacking under a flat backdrop.
  const artLayer = document.createElement('div');
  artLayer.className = 'shop-art-layer';
  wrap.appendChild(artLayer);

  const weaponSection = document.createElement('div');
  weaponSection.className = 'avatar-section shop-shelf-section shop-shelf-weapons';
  weaponSection.innerHTML = `<div class="avatar-section-title">Weapons</div>`;
  const weaponGrid = document.createElement('div');
  weaponGrid.className = 'hb-grid';
  weapons.forEach(w=>{
    const owned = !!state.ownedWeapons[w.key];
    const card = document.createElement('div');
    card.className = 'hb-card' + (owned ? ' filled':'');
    card.innerHTML = `<div class="hb-card-label">${w.label}</div><div class="hb-card-rank">${w.flavor}</div>`;
    const btn = document.createElement('button');
    btn.className = 'install-btn';
    if(owned){ btn.textContent = 'Owned'; btn.disabled = true; }
    else {
      btn.textContent = `Buy (${w.price}g)`;
      btn.disabled = state.gold < w.price;
      btn.onclick = ()=> buyWeapon(w.key);
    }
    card.appendChild(btn);
    weaponGrid.appendChild(card);
  });
  weaponSection.appendChild(weaponGrid);
  artLayer.appendChild(weaponSection);

  const powerupSection = document.createElement('div');
  powerupSection.className = 'avatar-section shop-shelf-section shop-shelf-powerups';
  powerupSection.innerHTML = `<div class="avatar-section-title">Power-Ups</div>
    <div class="hb-sub">Charges for the Merge Deck — stack up, spend anytime.</div>`;
  const powerupGrid = document.createElement('div');
  powerupGrid.className = 'hb-grid';
  POWERUP_SHOP.forEach(p=>{
    const owned = state.powerUps[p.key] || 0;
    const card = document.createElement('div');
    card.className = 'hb-card' + (owned>0 ? ' filled':'');
    card.innerHTML = `<div class="hb-card-label">${p.label}</div>
      <div class="hb-card-rank">${p.flavor}${owned>0 ? ` · Owned: ${owned}` : ''}</div>`;
    const btn = document.createElement('button');
    btn.className = 'install-btn';
    btn.textContent = `Buy (${p.price}g)`;
    btn.disabled = state.gold < p.price;
    btn.onclick = ()=> buyPowerUp(p.key, p.price);
    card.appendChild(btn);
    powerupGrid.appendChild(card);
  });
  powerupSection.appendChild(powerupGrid);
  artLayer.appendChild(powerupSection);

  const shipTrimSection = document.createElement('div');
  shipTrimSection.className = 'avatar-section shop-shelf-section shop-shelf-trim';
  shipTrimSection.innerHTML = `<div class="avatar-section-title">Ship Cosmetics</div>
    <div class="hb-sub">Hull trim colors — pick one on Ship once bought.</div>`;
  const shipTrimGrid = document.createElement('div');
  shipTrimGrid.className = 'hb-grid';
  SHIP_TRIM.forEach(t=>{
    const owned = !!state.ownedShipTrim[t.key];
    const card = document.createElement('div');
    card.className = 'hb-card' + (owned ? ' filled':'');
    card.innerHTML = `<span class="class-icon card" style="background:${t.color};"></span>
      <div class="hb-card-label">${t.label}</div>`;
    const btn = document.createElement('button');
    btn.className = 'install-btn';
    if(owned){ btn.textContent = 'Owned'; btn.disabled = true; }
    else {
      btn.textContent = `Buy (${t.price}g)`;
      btn.disabled = state.gold < t.price;
      btn.onclick = ()=> buyShipTrim(t.key);
    }
    card.appendChild(btn);
    shipTrimGrid.appendChild(card);
  });
  shipTrimSection.appendChild(shipTrimGrid);
  artLayer.appendChild(shipTrimSection);

  const wardrobeSection = document.createElement('div');
  wardrobeSection.className = 'avatar-section shop-shelf-section shop-shelf-wardrobe';
  wardrobeSection.innerHTML = `<div class="avatar-section-title">Wardrobe</div>
    <div class="hb-sub">Buy your way past the usual unlock condition.</div>`;
  if(wardrobeItems.length===0){
    const none = document.createElement('div');
    none.className = 'hint-chip';
    none.textContent = "Nothing here today — every wardrobe piece is already unlocked.";
    wardrobeSection.appendChild(none);
  } else {
    const wardrobeGrid = document.createElement('div');
    wardrobeGrid.className = 'hb-grid';
    wardrobeItems.forEach(entry=>{
      const price = 100;
      const card = document.createElement('div');
      card.className = 'hb-card filled';
      card.innerHTML = `<div class="hb-card-label">${entry.opt.label}</div>
        <div class="hb-card-rank">${entry.category} · normally: ${entry.opt.unlock.hint}</div>`;
      const btn = document.createElement('button');
      btn.className = 'install-btn';
      btn.textContent = `Buy (${price}g)`;
      btn.disabled = state.gold < price;
      btn.onclick = ()=> buyWardrobeItem(entry.category, entry.opt.key, price);
      card.appendChild(btn);
      wardrobeGrid.appendChild(card);
    });
    wardrobeSection.appendChild(wardrobeGrid);
  }
  artLayer.appendChild(wardrobeSection);

  main.appendChild(wrap);
}

// Captain sheet › Logbook page.
function renderLogbookTab(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';
  const ledger = document.createElement('div');
  ledger.className = 'hint-row';
  ledger.innerHTML = `<span class="hint-chip">📜 Ledger pages recovered: ${fmt(state.ledger)}</span>
    <span class="hint-chip">⚔ Combat power: ${fmt(state.combatPower||0)}</span>
    <span class="hint-chip">💰 Bounty: ${fmt(state.bounty||0)}${(state.bounty||0)>0 ? ` (${bountyLevel()})` : ''}</span>`;
  wrap.appendChild(ledger);

  const progressTracks = ['crew','treasure','ship','supplies'];
  let totalReached = 0, totalMax = 0;
  progressTracks.forEach(t=>{
    TRACKS[t].classes.forEach(c=>{
      totalReached += bestEverTier(t, c.key);
      totalMax += 8;
    });
  });
  const pct = totalMax ? Math.round((totalReached/totalMax)*100) : 0;

  const wardrobeOptions = [
    ...AVATAR.hair.map(o=>({o, cat:'hair'})),
    ...AVATAR.hats.map(o=>({o, cat:'hat'})),
    ...AVATAR.outfits.map(o=>({o, cat:'outfit'})),
  ];
  const wardrobeUnlocked = wardrobeOptions.filter(e=>isAvatarOptionUnlocked(e.o, e.cat)).length;

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">📜 Logbook</div>
    <div class="hb-sub">Every rank you've ever reached, permanently recorded — ${totalReached} of ${totalMax} tier milestones logged (${pct}%) across Crew, Treasure, Ship, and Supplies.</div>`;
  wrap.appendChild(head);

  const barWrap = document.createElement('div');
  barWrap.className = 'logbook-bar-wrap';
  const bar = document.createElement('div');
  bar.className = 'logbook-bar-fill';
  bar.style.width = `${pct}%`;
  barWrap.appendChild(bar);
  wrap.appendChild(barWrap);

  progressTracks.forEach(t=>{
    const cfg = TRACKS[t];
    const trackReached = cfg.classes.reduce((sum,c)=> sum + bestEverTier(t,c.key), 0);

    const section = document.createElement('div');
    section.className = 'avatar-section';
    const label = document.createElement('div');
    label.className = 'avatar-section-title';
    label.textContent = `${cfg.label} — ${trackReached} / ${cfg.classes.length*8}`;
    section.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'hb-grid';
    cfg.classes.forEach(c=>{
      const best = bestEverTier(t, c.key);
      const pipRow = Array.from({length:8}, (_,i)=>
        `<span class="logbook-pip${i<best ? ' filled':''}"></span>`
      ).join('');
      const card = document.createElement('div');
      card.className = 'hb-card' + (best>0 ? ' filled':'');
      card.innerHTML = `${classIconHtml(t, c.key, c.letter, 'card')}
        <div class="hb-card-label">${c.label}</div>
        <div class="hb-card-rank">${best>0 ? `${classRankLabel(t, c.key, best)} (${best}/8)` : 'Not yet found'}</div>
        <div class="logbook-pip-row">${pipRow}</div>`;
      grid.appendChild(card);
    });
    section.appendChild(grid);
    wrap.appendChild(section);
  });

  const wardrobeSection = document.createElement('div');
  wardrobeSection.className = 'avatar-section';
  const wardrobeLabel = document.createElement('div');
  wardrobeLabel.className = 'avatar-section-title';
  wardrobeLabel.textContent = `Wardrobe — ${wardrobeUnlocked} / ${wardrobeOptions.length}`;
  wardrobeSection.appendChild(wardrobeLabel);

  const wardrobeList = document.createElement('div');
  wardrobeList.className = 'avatar-asset-list';
  [['Hair','hair',AVATAR.hair],['Hat','hat',AVATAR.hats],['Outfit','outfit',AVATAR.outfits]].forEach(([catLabel, cat, opts])=>{
    opts.forEach(o=>{
      const unlocked = isAvatarOptionUnlocked(o, cat);
      const chip = document.createElement('span');
      chip.className = 'avatar-asset-chip' + (unlocked ? ' loaded':'');
      chip.textContent = unlocked ? `✓ ${catLabel}: ${o.label}` : `🔒 ${catLabel}: ${o.label} — ${o.unlock.hint}`;
      wardrobeList.appendChild(chip);
    });
  });
  wardrobeSection.appendChild(wardrobeList);
  wrap.appendChild(wardrobeSection);

  wrap.appendChild(renderFruitLogSection());

  main.appendChild(wrap);
}

function renderFruitLogSection(){
  const wrap = document.createElement('div');
  const foundCount = Object.keys(state.fruitsFound).length;

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">🍈 Magic Fruits — ${foundCount} / ${FRUIT_POOL.length} discovered</div>
    <div class="hb-sub">Rare, one-of-a-kind fruits turned up in treasure hauls or found already on a new recruit. A fruit's power is known the moment it's found, eaten or not — undiscovered fruits stay a mystery until then.</div>`;
  wrap.appendChild(head);

  if(foundCount===0){
    const hint = document.createElement('div');
    hint.className = 'hint-chip';
    hint.textContent = 'None found yet — keep exploring the Sea.';
    wrap.appendChild(hint);
    return wrap;
  }

  ['elemental','animal','other'].forEach(cat=>{
    const found = FRUIT_POOL.filter(f=>f.category===cat && state.fruitsFound[f.key]);
    if(found.length===0) return;
    const total = FRUIT_POOL.filter(f=>f.category===cat).length;

    const section = document.createElement('div');
    section.className = 'avatar-section';
    const label = document.createElement('div');
    label.className = 'avatar-section-title';
    label.textContent = `${FRUIT_CATEGORY_LABELS[cat]} — ${found.length} / ${total}`;
    section.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'hb-grid';
    found.forEach(fruit=>{
      const owner = fruitOwner(fruit.key);
      const ownerLabel = owner ? (TRACKS.crew.classes.find(c=>c.key===owner)||{}).label : null;
      const stats = fruitCombatStats(fruit);
      const effects = fruitEffects(fruit);
      const card = document.createElement('div');
      card.className = 'hb-card filled';
      card.innerHTML = `<div class="hb-card-label">${fruit.name}</div>
        <div class="hb-card-rank">${fruitSubtitle(fruit)}</div>
        <div class="hb-card-rank">${fruit.power}</div>
        <div class="hb-card-rank">+${stats.atk} ATK / +${stats.def} DEF / +${stats.hp} HP</div>
        <div class="hb-card-rank">${effects.map(e=>e.label).join(' · ')}</div>
        <div class="hb-card-rank">${owner ? `🍈 Eaten by ${ownerLabel}` : '🍈 Unclaimed — still edible'}</div>`;
      grid.appendChild(card);
    });
    section.appendChild(grid);
    wrap.appendChild(section);
  });

  return wrap;
}

function renderShopPanel(){
  const section = document.createElement('div');
  section.className = 'map-section shop-panel';

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title" style="font-size:16px;">🛒 Shop</div>
    <div class="hb-sub">Sell whatever you've picked up exploring. Discovered at a trading post island — usable anytime after that.</div>`;
  section.appendChild(head);

  if(state.inventory.length===0){
    const empty = document.createElement('div');
    empty.className = 'hint-chip';
    empty.style.marginTop = '10px';
    empty.textContent = 'Nothing to sell yet — explore islands to find loot.';
    section.appendChild(empty);
  } else {
    const list = document.createElement('div');
    list.className = 'shop-list';
    state.inventory.forEach(entry=>{
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML = `<span class="shop-item-name">${entry.name}</span><span class="shop-item-source">from ${entry.source}</span>`;
      const btn = document.createElement('button');
      btn.className = 'install-btn';
      btn.textContent = `Sell (${entry.value}g)`;
      btn.onclick = ()=> sellItem(entry.id);
      row.appendChild(btn);
      list.appendChild(row);
    });
    section.appendChild(list);

    const sellAllBtn = document.createElement('button');
    sellAllBtn.className = 'spawn-btn sb-treasure';
    sellAllBtn.style.marginTop = '12px';
    sellAllBtn.textContent = `Sell All (${state.inventory.reduce((s,e)=>s+e.value,0)}g)`;
    sellAllBtn.onclick = sellAllItems;
    section.appendChild(sellAllBtn);
  }

  return section;
}

