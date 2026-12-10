function findIslandById(islandId){
  if(!islandId) return null;
  for(const section of WORLD_MAP.sections){
    const found = section.islands.find(i=>i.id===islandId);
    if(found) return found;
  }
  return null;
}

// Quick-access Orders panel above the Merge Deck grid, following whichever
// island you most recently explored/opened — fulfilling an order here uses
// the exact same fulfillOrder() as the island's own panel, so it disappears
// from this list immediately and still counts toward that island's
// progress. Shows a capped, easiest-first subset so it doesn't compete
// with the merge board for space; the island's own detail view has the
// full list (up to 50).
function renderMergeDeckOrders(){
  const wrap = document.createElement('div');
  wrap.className = 'merge-orders-panel';

  const island = findIslandById(state.worldMap.lastVisitedIslandId);
  const openOrders = island ? island.orders.filter(o=>!state.ordersFulfilled[o.id]) : [];

  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = island ? `📋 Orders — ${island.name}` : '📋 Island Orders';
  wrap.appendChild(label);

  if(!island || openOrders.length===0){
    const hint = document.createElement('div');
    hint.className = 'hint-chip';
    hint.textContent = island
      ? `${island.name}'s orders are all filled — explore another island on the World Map.`
      : 'Explore an island on the World Map to see its orders here.';
    wrap.appendChild(hint);
    return wrap;
  }

  const earned = islandOrderPoints(island);
  const pct = island.pointsRequired ? Math.min(100, Math.round(earned/island.pointsRequired*100)) : 100;
  const sub = document.createElement('div');
  sub.className = 'hb-sub';
  sub.textContent = `${earned} / ${island.pointsRequired} points to open the way onward.`;
  wrap.appendChild(sub);

  const barWrap = document.createElement('div');
  barWrap.className = 'logbook-bar-wrap';
  const bar = document.createElement('div');
  bar.className = 'logbook-bar-fill';
  bar.style.width = `${pct}%`;
  barWrap.appendChild(bar);
  wrap.appendChild(barWrap);

  const shown = openOrders.slice().sort((a,b)=>(a.tier*a.qty)-(b.tier*b.qty)).slice(0,6);
  const list = document.createElement('div');
  list.className = 'order-list merge-orders-list';
  shown.forEach(o=>{
    const have = state.shipStorage[`${o.supplyKey}_${o.tier}`] || 0;
    const row = document.createElement('div');
    row.className = 'order-row';
    row.innerHTML = `<span class="order-desc" title="${o.supplyLabel}, Tier ${o.tier}">${o.qty}x ${classRankLabel('supplies', o.supplyKey, o.tier)}</span><span class="order-points">${o.points}pt</span>`;
    const btn = document.createElement('button');
    btn.className = 'install-btn';
    btn.disabled = have < o.qty;
    btn.textContent = have>=o.qty ? 'Fulfill' : `Need ${o.qty-have} more`;
    btn.onclick = ()=> fulfillOrder(island, o);
    row.appendChild(btn);
    list.appendChild(row);
  });
  wrap.appendChild(list);

  if(openOrders.length > shown.length){
    const more = document.createElement('div');
    more.className = 'hint-chip';
    more.style.marginTop = '6px';
    more.textContent = `+${openOrders.length - shown.length} more open orders — see the World Map for the full list.`;
    wrap.appendChild(more);
  }

  return wrap;
}

function renderMergeBoard(){
  const main = document.getElementById('main');
  main.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'board-head';
  head.innerHTML = `
    <div>
      <div class="board-title">⚓ Merge Deck</div>
      <div class="board-desc">Everything merges here — Crew, Treasure, Ship parts, and Supplies all share one board. Space is the only limit, so merge often to keep room open.</div>
    </div>
  `;
  main.appendChild(head);

  const spawnRow = document.createElement('div');
  spawnRow.className = 'spawn-row';
  const full = emptySlots().length===0;
  Object.keys(TRACKS).forEach(trackKey=>{
    const cfg = TRACKS[trackKey];
    const btn = document.createElement('button');
    btn.className = `spawn-btn sb-${trackKey}`;
    btn.disabled = full;
    btn.textContent = `${cfg.spawnLabel} ${cfg.label}`;
    btn.onclick = ()=> spawn(trackKey);
    spawnRow.appendChild(btn);
  });
  main.appendChild(spawnRow);

  if((state.powerUps.autoMerge||0) > 0 || (state.powerUps.doubleMerge||0) > 0){
    const powerRow = document.createElement('div');
    powerRow.className = 'hint-row';
    powerRow.style.marginBottom = '14px';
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
      chip.textContent = `✨ Double Merge ready ×${state.powerUps.doubleMerge} — auto-applies on your next merge`;
      powerRow.appendChild(chip);
    }
    main.appendChild(powerRow);
  }

  main.appendChild(renderMergeDeckOrders());

  // Every slot carries data-idx (even empty ones) so a drag's drop target
  // can be resolved from a raw pointer position — see beginItemDrag() /
  // onItemDragMove() in actions.js.
  const grid = document.createElement('div');
  grid.className = 'grid';
  state.board.forEach((item, idx)=>{
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.dataset.idx = idx;
    if(item){
      const cfg = TRACKS[item.track];
      const cls = cfg.classes.find(c=>c.key===item.classKey);
      const el = document.createElement('div');
      el.className = `item t${item.tier} ${cfg.ribbonClass}`;
      el.innerHTML = `<span class="letter">${cls.letter}</span>${tieredItemIconHtml(item.track, item.classKey, item.tier)}<span class="pips">${'●'.repeat(item.tier).split('').map(()=>'<span></span>').join('')}</span>`;
      el.title = `${tierName(item.track, item.classKey, item.tier)} (Tier ${item.tier})`;
      el.onpointerdown = (e)=> beginItemDrag(idx, e);
      // Cashing in is its own small button right on the tile — dragging a
      // maxed tile has nowhere valid to go (nothing left to merge it
      // into), so this replaces the old select-then-click-a-button flow.
      if(canCashIn(item)){
        const cashBtn = document.createElement('button');
        cashBtn.type = 'button';
        cashBtn.className = 'item-cash-btn';
        cashBtn.title = 'Cash In (+1 Power, +30g, +15R)';
        cashBtn.textContent = '⚔';
        cashBtn.onpointerdown = (e)=> e.stopPropagation();
        cashBtn.onclick = (e)=>{ e.stopPropagation(); cashInTile(idx); };
        el.appendChild(cashBtn);
      }
      slot.appendChild(el);
    }
    grid.appendChild(slot);
  });
  main.appendChild(grid);

  const note = document.createElement('div');
  note.className = 'hint-row';
  note.innerHTML = `<span class="hint-chip">Legendary Ship parts ready to install: ${countAnyTier('ship',8)}</span>
    <span class="hint-chip">Ledger Pages recovered: ${state.ledger}</span>
    <span class="hint-chip">⚔ Combat Power: ${state.combatPower||0}</span>
    <span class="hint-chip">💰 Bounty: ${fmt(state.bounty||0)}${(state.bounty||0)>0 ? ` — ${bountyLevel()}` : ''}</span>`;
  main.appendChild(note);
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
    hint.textContent = 'Explore islands on the World Map — you might meet someone looking to join your crew.';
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
    row.innerHTML = `<span class="shop-item-name">${c.name}</span><span class="shop-item-source">${c.roleLabel} · met on ${c.source} · 💰 ${fmt(c.bounty||0)} Bounty</span>`;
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

