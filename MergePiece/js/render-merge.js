function findIslandById(islandId){
  if(!islandId) return null;
  for(const section of WORLD_MAP.sections){
    const found = section.islands.find(i=>i.id===islandId);
    if(found) return found;
  }
  return null;
}

// One-line Orders ribbon above the board (docs/screen-flow.md 2.1). It
// follows whichever island you most recently explored/opened and shows its
// best order: one you can fill now if there is one, else the easiest.
// Filling uses the same fulfillOrder() as the island's own panel; tapping
// the text opens that island on the Sea for the full list.
function renderOrdersRibbon(){
  const wrap = document.createElement('div');
  wrap.className = 'orders-ribbon';

  const island = findIslandById(state.worldMap.lastVisitedIslandId);
  const openOrders = island ? island.orders.filter(o=>!state.ordersFulfilled[o.id]) : [];
  const have = (o)=> state.shipStorage[`${o.supplyKey}_${o.tier}`] || 0;

  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'ribbon-link';

  if(!island || openOrders.length===0){
    link.textContent = island && island.orders.length
      ? `📋 ${island.name}: all orders filled. Set sail for the next island →`
      : '📋 No orders yet. Set sail and explore an island →';
    link.onclick = ()=> goPlace('sea');
    wrap.appendChild(link);
    return wrap;
  }

  const easiest = openOrders.slice().sort((a,b)=>(a.tier*a.qty)-(b.tier*b.qty));
  const order = easiest.find(o=>have(o)>=o.qty) || easiest[0];
  const earned = islandOrderPoints(island);
  const more = openOrders.length - 1;
  link.innerHTML = `<span class="ribbon-island">📋 ${island.name}</span>
    <span class="ribbon-order">${order.qty}× ${classRankLabel('supplies', order.supplyKey, order.tier)} · ${order.points}pt</span>
    <span class="ribbon-meta">${earned}/${island.pointsRequired}pt${more>0 ? ` · +${more} more` : ''}</span>`;
  link.title = `Open ${island.name} on the Sea`;
  link.onclick = ()=> openIsland(island.id);
  wrap.appendChild(link);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'install-btn ribbon-fill';
  const short = order.qty - have(order);
  btn.disabled = short > 0;
  btn.textContent = short > 0 ? `Need ${short}` : 'Fill';
  btn.onclick = ()=> fulfillOrder(island, order);
  wrap.appendChild(btn);
  return wrap;
}

// Tile info strip under the board: what the tapped piece is, what it
// becomes, and the one thing you can do with it right here, so items can
// leave the board without a trip to another screen (screen-flow.md 5).
function renderTileInfo(){
  const wrap = document.createElement('div');
  wrap.className = 'tile-info';
  wrap.setAttribute('aria-live', 'polite');
  const idx = state.selectedTile;
  const item = idx!==null && idx!==undefined ? state.board[idx] : null;
  if(!item){
    wrap.innerHTML = '<span class="tile-info-empty">Tap a piece to see what it becomes. Drag one onto its twin to merge.</span>';
    return wrap;
  }

  const name = tierName(item.track, item.classKey, item.tier);
  const next = item.tier < MAX_TIER
    ? `Merge two to make ${tierName(item.track, item.classKey, item.tier+1)}.`
    : 'Legendary: the top tier.';
  const info = document.createElement('div');
  info.className = 'tile-info-text';
  info.innerHTML = `<span class="tile-info-icon">${tieredItemIconHtml(item.track, item.classKey, item.tier)}</span>
    <span><strong>${name}</strong> <span class="tile-info-tier">Tier ${item.tier}</span><br><span class="tile-info-next">${next}</span></span>`;
  wrap.appendChild(info);

  // Each action renders on its own, so the selection is cleared first.
  let action = null;
  if(item.track==='supplies'){
    action = ['Stow in hold', ()=>{ state.selectedTile = null; storeSupply(item.classKey, item.tier); }];
  } else if(item.track==='ship' && item.tier>=MAX_TIER && !state.shipBuild[item.classKey]){
    action = ['Install', ()=>{ state.selectedTile = null; installShipPart(item.classKey); }];
  } else if(canCashIn(item)){
    action = ['Cash in', ()=>{ state.selectedTile = null; cashInTile(idx); }];
  }
  if(action){
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'install-btn tile-info-action';
    btn.textContent = action[0];
    btn.onclick = action[1];
    wrap.appendChild(btn);
  }
  return wrap;
}

// First-run tips: one at a time, placed next to the thing they talk
// about. Each advances on its own when the player does it (attemptMerge,
// spawn, goPlace('sea')); "Skip tips" ends them.
const FIRST_RUN_TIPS = [
  'Drag a Captain onto the other Captain to merge them into a higher rank.',
  'Tap a button below the board to add new pieces.',
  'Open the Sea (bottom bar) to explore your first island and take its orders.',
];
function renderTip(step){
  if(state.tipStep!==step) return document.createDocumentFragment();
  const tip = document.createElement('div');
  tip.className = 'first-run-tip';
  tip.setAttribute('role', 'note');
  tip.innerHTML = `<span>💡 ${FIRST_RUN_TIPS[step]}</span>`;
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'tip-skip';
  skip.textContent = 'Skip tips';
  skip.onclick = ()=>{ state.tipStep = 3; renderAll(); };
  tip.appendChild(skip);
  return tip;
}

function renderMergeBoard(){
  const main = screenRoot();
  main.innerHTML = '';

  main.appendChild(renderOrdersRibbon());
  main.appendChild(renderTip(0));

  // Every slot carries data-idx (even empty ones) so a drag's drop target
  // can be resolved from a raw pointer position — see beginItemDrag() /
  // onItemDragMove() in actions.js. A tap without a drag selects the tile
  // for the info strip (onItemDragEnd).
  const grid = document.createElement('div');
  grid.className = 'grid';
  state.board.forEach((item, idx)=>{
    const slot = document.createElement('div');
    slot.className = 'slot' + (item && state.selectedTile===idx ? ' selected' : '');
    slot.dataset.idx = idx;
    if(item){
      const cfg = TRACKS[item.track];
      const cls = cfg.classes.find(c=>c.key===item.classKey);
      const el = document.createElement('div');
      el.className = `item t${item.tier} ${cfg.ribbonClass}`;
      el.innerHTML = `<span class="letter">${cls.letter}</span>${tieredItemIconHtml(item.track, item.classKey, item.tier)}<span class="pips">${'●'.repeat(item.tier).split('').map(()=>'<span></span>').join('')}</span>`;
      el.title = `${tierName(item.track, item.classKey, item.tier)} (Tier ${item.tier})`;
      el.onpointerdown = (e)=> beginItemDrag(idx, e);
      slot.appendChild(el);
    } else {
      slot.onclick = ()=>{ if(state.selectedTile!==null){ state.selectedTile = null; renderAll(); } };
    }
    grid.appendChild(slot);
  });
  main.appendChild(grid);

  main.appendChild(renderTileInfo());
  main.appendChild(renderTip(1));
  main.appendChild(renderTip(2));

  const spawnRow = document.createElement('div');
  spawnRow.className = 'spawn-row';
  const full = emptySlots().length===0;
  Object.keys(TRACKS).forEach(trackKey=>{
    const cfg = TRACKS[trackKey];
    const btn = document.createElement('button');
    btn.className = `spawn-btn sb-${trackKey}`;
    btn.disabled = full;
    btn.innerHTML = `<span class="spawn-verb">${cfg.spawnLabel}</span><span class="spawn-noun">${cfg.label}</span>`;
    btn.title = full ? 'Board full: merge some pieces first' : `${cfg.spawnLabel} ${cfg.label}`;
    btn.onclick = ()=> spawn(trackKey);
    spawnRow.appendChild(btn);
  });
  main.appendChild(spawnRow);

  if((state.powerUps.autoMerge||0) > 0 || (state.powerUps.doubleMerge||0) > 0){
    const powerRow = document.createElement('div');
    powerRow.className = 'hint-row';
    if(state.powerUps.autoMerge > 0){
      const btn = document.createElement('button');
      btn.className = 'install-btn';
      btn.style.width = 'auto';
      btn.textContent = `⚡ Use Auto-Merge (${state.powerUps.autoMerge})`;
      btn.onclick = useAutoMerge;
      powerRow.appendChild(btn);
    }
    if(state.powerUps.doubleMerge > 0){
      const chip = document.createElement('span');
      chip.className = 'hint-chip';
      chip.textContent = `✨ Double Merge ready ×${state.powerUps.doubleMerge}: applies to your next merge`;
      powerRow.appendChild(chip);
    }
    main.appendChild(powerRow);
  }
}

function renderRecruitCandidates(){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = '🏝️ Recruits Waiting';
  section.appendChild(label);

  if(state.recruitCandidates.length===0){
    const hint = document.createElement('div');
    hint.className = 'hint-chip';
    hint.textContent = 'Explore islands on the Sea — you might meet someone looking to join your crew.';
    section.appendChild(hint);
    return section;
  }

  const note = document.createElement('div');
  note.className = 'hint-chip';
  note.style.marginBottom = '8px';
  note.textContent = "Recruiting unlocks their tiles on the Merge Deck's Recruit button — merge them to raise their rank.";
  section.appendChild(note);

  const list = document.createElement('div');
  list.className = 'shop-list';
  state.recruitCandidates.forEach(c=>{
    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML = `${crewFaceHtml(c.roleKey, 'recruit-face', c.id)}<span class="shop-item-name">${c.name}</span><span class="shop-item-source">${c.roleLabel} · met on ${c.source} · 💰 ${fmt(c.bounty||0)} Bounty</span>`;
    const recruitBtn = document.createElement('button');
    recruitBtn.className = 'install-btn';
    recruitBtn.textContent = 'Recruit';
    recruitBtn.onclick = ()=> recruitCandidate(c.id);
    row.appendChild(recruitBtn);
    const dismissBtn = document.createElement('button');
    dismissBtn.className = 'install-btn';
    dismissBtn.style.marginLeft = '6px';
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.onclick = ()=> dismissCandidate(c.id);
    row.appendChild(dismissBtn);
    list.appendChild(row);
  });
  section.appendChild(list);
  return section;
}

