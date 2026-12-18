function renderWaypointChoicePanel(){
  const { event } = state.worldMap.activeWaypoint;
  const wrap = document.createElement('div');
  wrap.className = 'waypoint-choice-panel';
  wrap.innerHTML = `<div class="hb-title" style="font-size:16px;">${event.icon} ${event.text}</div>
    <div class="hb-sub">What do you do?</div>`;
  const row = document.createElement('div');
  row.className = 'waypoint-choice-row';
  WAYPOINT_CHOICES.forEach(c=>{
    const btn = document.createElement('button');
    btn.className = 'spawn-btn sb-supplies';
    btn.textContent = c.label;
    btn.onclick = ()=> resolveWaypointChoice(c.key);
    row.appendChild(btn);
  });
  wrap.appendChild(row);
  return wrap;
}

// Shown once, right after Explore, before any Orders are fulfilled —
// "here's what's rumored to be here," not anything actually granted yet
// (see completeIslandVisit() in worldmap-data.js). Loot is the island's
// full items pool rather than one random pick, since nothing's been
// rolled — the real reward (one random item from this same list) only
// gets picked once the island's resolved, by claimIslandReward() or
// fightIslandBoss() in worldmap-data.js/combat-data.js.
function renderArrivalPopup(){
  const island = findIslandById(state.worldMap.arrivalPopup);
  const wrap = document.createElement('div');
  wrap.className = 'waypoint-choice-panel';
  if(!island){
    // Shouldn't happen, but don't leave a dead popup open if it does.
    state.worldMap.arrivalPopup = null;
    return wrap;
  }
  const lootList = (island.items||[]).join(', ');
  const allyLine = island.hasBoss && island.ally
    ? `<div class="hint-row"><span class="hint-chip">🧑‍🤝‍🧑 Word is a ${island.ally.roleLabel.toLowerCase()} named ${island.ally.name} is caught up in whatever's going on here — help the island and they may fight at your side.</span></div>`
    : '';
  wrap.innerHTML = `<div class="hb-title" style="font-size:16px;">🏝️ ${island.name}</div>
    <div class="hb-sub">Rumored to be here, once the island's helped out: ${lootList}.</div>
    ${allyLine}`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'spawn-btn sb-ship';
  btn.textContent = 'Got it';
  btn.onclick = ()=> { state.worldMap.arrivalPopup = null; renderAll(); };
  wrap.appendChild(btn);
  return wrap;
}

// Island sheet (screen-flow.md 2.2): opened by tapping an island on the
// map or the Deck's Orders ribbon. The arrival notice and an at-sea event
// show at its top, since exploring starts from here.
function openIsland(islandId){
  const island = findIslandById(islandId);
  if(!island) return;
  state.worldMap.selectedIslandId = island.id;
  if(state.worldMap.visited[island.id] && !island.shop) state.worldMap.lastVisitedIslandId = island.id;
  state.place = 'sea';
  state.seaView = 'map';
  state.sheets = ['island'];
  renderAll();
  scrollScreenTop();
}

function renderIslandSheet(){
  const main = screenRoot();
  main.innerHTML = '';
  const island = findIslandById(state.worldMap.selectedIslandId);
  if(!island) return;
  const section = WORLD_MAP.sections[sectionIndexOf(island)];
  if(state.worldMap.activeWaypoint) main.appendChild(renderWaypointChoicePanel());
  if(state.worldMap.arrivalPopup) main.appendChild(renderArrivalPopup());
  main.appendChild(renderIslandDetail(section, island));
}

// Sea place: the map, or the Home Island base opened from Home Port.
function renderSea(){
  if(state.seaView==='homeisland') renderHomeIsland();
  else renderWorldMapTab();
}

// Home Port's two doors, shown above the map and in its island detail.
function renderHomePortActions(){
  const row = document.createElement('div');
  row.className = 'home-port-row';
  row.innerHTML = '<span class="home-port-label">🏠 Home Port</span>';
  const port = document.createElement('button');
  port.type = 'button';
  port.className = 'install-btn';
  port.textContent = '🛒 Port';
  port.onclick = ()=> openSheet('port');
  const home = document.createElement('button');
  home.type = 'button';
  home.className = 'install-btn';
  home.textContent = '🏝️ Home Island';
  home.onclick = ()=>{ state.seaView = 'homeisland'; renderAll(); scrollScreenTop(); };
  row.appendChild(port);
  row.appendChild(home);
  return row;
}

function renderWorldMapTab(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap worldmap-ocean';
  wrap.appendChild(renderHomePortActions());

  if(state.worldMap.arrivalPopup){
    wrap.appendChild(renderArrivalPopup());
  }

  if(state.worldMap.activeWaypoint){
    wrap.appendChild(renderWaypointChoicePanel());
  }

  const anyShopFound = WORLD_MAP.sections.some(s=> s.islands.some(i=> i.shop && state.worldMap.visited[i.id]));
  if(anyShopFound){
    wrap.appendChild(renderShopPanel());
  }

  WORLD_MAP.sections.forEach((section, sIdx)=>{
    const unlocked = isSectionUnlocked(sIdx);
    const visitedCount = section.islands.filter(i=>state.worldMap.visited[i.id]).length;

    const sectionWrap = document.createElement('div');
    sectionWrap.className = 'map-section' + (unlocked ? '' : ' locked');

    const sHead = document.createElement('div');
    sHead.innerHTML = unlocked
      ? `<div class="hb-title" style="font-size:16px;">${section.label}</div>
         <div class="hb-sub">${section.flavor} (${visitedCount}/${section.islands.length} explored)</div>`
      : `<div class="hb-title" style="font-size:16px;">🔒 ${section.label}</div>
         <div class="hb-sub">Clear the previous section's boss island to chart this stretch of sea.</div>`;
    sectionWrap.appendChild(sHead);

    if(unlocked){
      sectionWrap.appendChild(renderSectionGraph(section));
    }

    wrap.appendChild(sectionWrap);
  });

  main.appendChild(wrap);
}

// Deterministic per-island wander off the strict layer/slot grid — layer
// and slot still drive the actual progression logic untouched, this only
// nudges where each node is DRAWN, so the path reads like a scattered
// real-world island chain instead of a flowchart. Same island always
// wanders the same amount (hashed from its id), so the layout is stable
// across reloads.
function islandJitter(island, maxX, maxY){
  const h = hashString(island.id);
  const dx = ((h % 1000)/1000)*2*maxX - maxX;
  const dy = ((Math.floor(h/1000) % 1000)/1000)*2*maxY - maxY;
  return { dx, dy };
}

const WORLDMAP_ASSET_BASE = 'assets/worldmap/';

// Which island the ship marker sits at for this section: wherever the
// player last made landfall, if that island belongs to this section.
// (lastVisitedIslandId defaults to Home Port — sr_home — so the ship
// always has a berth from the very first frame; no separate fallback
// needed here.)
function shipMarkerIslandId(section){
  const current = state.worldMap.lastVisitedIslandId;
  return (current && section.islands.some(i=>i.id===current)) ? current : null;
}

function renderSectionGraph(section){
  const COL_W = 150, ROW_H = 108, PAD = 40;
  const JITTER_X = 22, JITTER_Y = 20;
  const basePad = PAD + Math.max(JITTER_X, JITTER_Y);
  const maxLayer = Math.max(...section.islands.map(i=>i.layer));
  const maxSlot = Math.max(...section.islands.map(i=>i.slot));
  const width = basePad*2 + (maxLayer+1)*COL_W;
  const height = basePad*2 + (maxSlot+1)*ROW_H;

  const pos = {};
  section.islands.forEach(i=>{
    const { dx, dy } = islandJitter(i, JITTER_X, JITTER_Y);
    pos[i.id] = { x: basePad + i.layer*COL_W + COL_W/2 + dx, y: basePad + i.slot*ROW_H + ROW_H/2 + dy };
  });

  const svgLines = [];
  const waypoints = [];
  section.islands.forEach(i=>{
    (i.next||[]).forEach((nextId, edgeIdx)=>{
      const a = pos[i.id], b = pos[nextId];
      if(!a || !b) return;
      const traveled = !!state.worldMap.visited[i.id];
      if(traveled){
        svgLines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#C8963C" stroke-width="3" />`);
      } else {
        // White dashes with a red border: same line drawn twice, a wider
        // red stroke underneath a narrower white stroke on top, same
        // dasharray on both so the dashes line up exactly.
        svgLines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#B0402C" stroke-width="6" stroke-dasharray="7 6" />`);
        svgLines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 6" />`);
      }

      const edgeKey = `${i.id}>${nextId}`;
      const event = WAYPOINT_EVENTS[(i.layer*7 + i.slot*5 + edgeIdx*3) % WAYPOINT_EVENTS.length];
      waypoints.push({
        edgeKey, event,
        mid: { x:(a.x+b.x)/2, y:(a.y+b.y)/2 },
        available: traveled,
        resolved: !!state.worldMap.waypointsResolved[edgeKey],
      });
    });
  });

  const graph = document.createElement('div');
  graph.className = 'map-graph';
  graph.style.width = width+'px';
  graph.style.height = height+'px';
  graph.innerHTML = `<svg class="map-graph-svg" width="${width}" height="${height}">${svgLines.join('')}</svg>`;

  section.islands.forEach(island=>{
    const available = isIslandAvailable(section, island);
    const visited = !!state.worldMap.visited[island.id];
    const node = document.createElement('div');
    node.className = 'map-node' + (visited?' visited':(available?' available':' locked')) + (island.boss?' boss':'') + (island.shop?' shop':'');
    node.style.left = pos[island.id].x+'px';
    node.style.top = pos[island.id].y+'px';
    const sealIcon = island.shop ? '$' : (visited?'✓':(available?'!':'🔒'));
    node.innerHTML = `<div class="map-node-seal">${sealIcon}</div>
      <div class="map-node-name">${island.name}${island.boss?' ⚔':''}${island.shop?' 🛒':''}</div>`;
    node.title = island.shop
      ? `${island.name} — Trading Post\nSell loot here anytime once discovered.`
      : `${island.name}\nItems: ${(island.items||[]).join(', ')}\nEnemies: ${(island.enemies||[]).join(', ')}`;
    if(available) node.onclick = ()=> openIsland(island.id);
    graph.appendChild(node);
  });

  waypoints.forEach(wp=>{
    const marker = document.createElement('div');
    marker.className = 'map-waypoint' + (wp.resolved?' resolved':(wp.available?' available':' locked'));
    marker.style.left = wp.mid.x+'px';
    marker.style.top = wp.mid.y+'px';
    marker.textContent = wp.event.icon;
    marker.title = wp.resolved ? `Already investigated: ${wp.event.text}` : (wp.available ? 'Something worth a look along the way.' : 'Not reachable yet.');
    if(wp.available && !wp.resolved){
      marker.onclick = ()=> {
        // A paused journey's event must be resolved first, or tapping another
        // marker would replace it and its leg would be skipped.
        if(state.worldMap.activeWaypoint){ toast('Resolve the event at sea first.'); return; }
        state.worldMap.activeWaypoint = {edgeKey:wp.edgeKey, event:wp.event};
        renderAll();
        scrollScreenTop(); // the choice panel sits at the top of the map
      };
    }
    graph.appendChild(marker);
  });

  // While a waypoint is paused mid-journey (see visitIsland() in
  // worldmap-data.js), the ship sits at that waypoint's position instead
  // of jumping straight to wherever it's ultimately headed — only one of
  // this section's waypoints can ever match state.worldMap.activeWaypoint
  // at a time, so this only fires in the section actually being crossed.
  const pausedWp = state.worldMap.activeWaypoint && waypoints.find(wp=>wp.edgeKey===state.worldMap.activeWaypoint.edgeKey);
  const shipIslandId = shipMarkerIslandId(section);
  const shipPos = pausedWp ? pausedWp.mid : (shipIslandId && pos[shipIslandId]);
  if(shipPos){
    const ship = document.createElement('div');
    ship.className = 'map-ship-marker';
    ship.style.left = shipPos.x+'px';
    ship.style.top = (shipPos.y-22)+'px';
    ship.title = pausedWp ? 'Your ship — paused' : 'Your ship';
    ship.innerHTML = `<img src="${WORLDMAP_ASSET_BASE}shipsmall.png" alt="" onerror="this.remove()">
      <span class="map-ship-marker-fallback">⛵</span>`;
    graph.appendChild(ship);
  }

  const scroller = document.createElement('div');
  scroller.className = 'map-graph-scroller';
  scroller.appendChild(graph);
  return scroller;
}

function renderIslandDetail(section, island){
  const visited = !!state.worldMap.visited[island.id];
  const sectionIndex = sectionIndexOf(island);
  const bountyPreview = island.shop ? 0 : islandBountyReward(sectionIndex, island);
  const claimed = !!state.worldMap.bossDefeated[island.id];
  const wrap = document.createElement('div');
  wrap.className = 'island-detail';
  wrap.innerHTML = `
    ${islandSceneHtml(section, island)}
    <div class="island-detail-info">
      <div class="hb-title" style="font-size:16px;">${island.name}${island.boss?' ⚔ Section Boss':''}${island.shop?' 🛒 Trading Post':''}</div>
      <div class="hb-sub">${visited ? 'Explored.' : 'Not yet explored.'}</div>
      ${island.shop ? '' : `<div class="hint-row"><span class="hint-chip">Items: ${(island.items||[]).join(', ')}</span></div>
      <div class="hint-row"><span class="hint-chip">Enemies: ${(island.enemies||[]).join(', ')}</span></div>
      ${island.orders.length>0 ? `<div class="hint-row"><span class="hint-chip">${claimed ? '✓ Claimed' : `💰 Wanted: ${fmt(bountyPreview)} Bounty`}</span></div>` : ''}`}
    </div>
  `;
  const actions = document.createElement('div');
  actions.className = 'island-detail-actions';
  if(!visited){
    const exploreBtn = document.createElement('button');
    exploreBtn.className = 'spawn-btn sb-ship';
    exploreBtn.textContent = 'Explore';
    exploreBtn.onclick = ()=> visitIsland(section, island);
    actions.appendChild(exploreBtn);
  }
  if(island.layer===0) wrap.appendChild(renderHomePortActions());
  if(actions.children.length) wrap.appendChild(actions);

  if(visited && !island.shop && island.orders.length>0){
    wrap.appendChild(renderIslandOrders(island));
  }

  return wrap;
}

function renderIslandOrders(island){
  const wrap = document.createElement('div');
  wrap.className = 'island-orders';

  const earned = islandOrderPoints(island);
  const fulfilledCount = island.orders.filter(o=>state.ordersFulfilled[o.id]).length;
  const complete = islandOrdersComplete(island);
  const pct = island.pointsRequired ? Math.min(100, Math.round(earned/island.pointsRequired*100)) : 100;

  const head = document.createElement('div');
  head.innerHTML = `<div class="avatar-section-title">📋 Orders from the Locals</div>
    <div class="hb-sub">${earned} / ${island.pointsRequired} points to open the way onward — ${fulfilledCount}/${island.orders.length} orders filled. Fill orders with Supplies from the ship's hold: tap a Supplies piece on the Deck, then Stow in hold.</div>`;
  wrap.appendChild(head);

  const barWrap = document.createElement('div');
  barWrap.className = 'logbook-bar-wrap';
  const bar = document.createElement('div');
  bar.className = 'logbook-bar-fill';
  bar.style.width = `${pct}%`;
  barWrap.appendChild(bar);
  wrap.appendChild(barWrap);

  const list = document.createElement('div');
  list.className = 'order-list';
  island.orders.forEach(o=>{
    const fulfilled = !!state.ordersFulfilled[o.id];
    const have = state.shipStorage[`${o.supplyKey}_${o.tier}`] || 0;
    const row = document.createElement('div');
    row.className = 'order-row' + (fulfilled ? ' fulfilled':'');
    row.innerHTML = `<span class="order-desc" title="${o.supplyLabel}, Tier ${o.tier}">${fulfilled?'✓ ':''}${o.qty}x ${classRankLabel('supplies', o.supplyKey, o.tier)}</span><span class="order-points">${o.points}pt</span>`;
    if(!fulfilled){
      const btn = document.createElement('button');
      btn.className = 'install-btn';
      btn.disabled = have < o.qty;
      btn.textContent = have>=o.qty ? 'Fulfill' : `Need ${o.qty-have} more`;
      btn.onclick = ()=> fulfillOrder(island, o);
      row.appendChild(btn);
    }
    list.appendChild(row);
  });
  wrap.appendChild(list);

  if(complete){
    wrap.appendChild(island.hasBoss ? renderIslandBossFight(island) : renderIslandClaimPanel(island));
  }

  return wrap;
}

// The payoff for the ~2/3 of islands with no boss fight (see
// buildIslandStory() in worldmap-data.js) — Orders are done, so just claim
// the reward directly via claimIslandReward().
function renderIslandClaimPanel(island){
  const wrap = document.createElement('div');
  wrap.className = 'island-boss-fight';
  wrap.style.marginTop = '14px';

  const claimed = !!state.worldMap.bossDefeated[island.id];
  const head = document.createElement('div');
  head.className = 'avatar-section-title';
  head.textContent = '✓ Orders Complete';
  wrap.appendChild(head);

  const note = document.createElement('div');
  note.className = 'hint-chip';
  note.textContent = claimed
    ? `✓ Claimed — ${island.name} thanks you for the help.`
    : `The island's grateful for the help — no fight needed here, just a reward for seeing it through.`;
  wrap.appendChild(note);

  if(!claimed){
    const btn = document.createElement('button');
    btn.className = 'spawn-btn sb-ship';
    btn.style.marginTop = '10px';
    btn.textContent = 'Claim Reward';
    btn.onclick = ()=> claimIslandReward(island);
    wrap.appendChild(btn);
  }

  return wrap;
}

function renderIslandBossFight(island){
  const wrap = document.createElement('div');
  wrap.className = 'island-boss-fight';
  wrap.style.marginTop = '14px';

  const claimed = !!state.worldMap.bossDefeated[island.id];
  const sectionIndex = sectionIndexOf(island);
  const section = WORLD_MAP.sections[sectionIndex];
  const enemyName = islandEnemyName(section, island);
  const { hp: enemyHp, atk: enemyAtk, fruitFlavor } = islandEnemyPower(sectionIndex, island);
  const bounty = islandBountyReward(sectionIndex, island);

  const head = document.createElement('div');
  head.className = 'avatar-section-title';
  head.textContent = island.boss ? `⚔ Section Boss: ${enemyName}` : `⚔ Mini-Boss: ${enemyName}`;
  wrap.appendChild(head);

  if(fruitFlavor && !claimed){
    const fruitWarning = document.createElement('div');
    fruitWarning.className = 'hint-chip';
    fruitWarning.textContent = `⚠ This one's eaten a Magic Fruit — ${fruitFlavor}.`;
    wrap.appendChild(fruitWarning);
  }

  if(claimed){
    const claimedNote = document.createElement('div');
    claimedNote.className = 'hint-chip';
    claimedNote.textContent = `✓ Claimed — ${enemyName} was defeated here.`;
    wrap.appendChild(claimedNote);
  } else {
    const roster = partyRosterForFight(island);
    const totals = partyTotals(roster);

    const info = document.createElement('div');
    info.className = 'hint-row';
    info.innerHTML = `<span class="hint-chip">Enemy: ${fmt(enemyHp)} HP / ${fmt(enemyAtk)} ATK</span>
      <span class="hint-chip">Your crew: ${fmt(totals.atk)} ATK / ${fmt(totals.def)} DEF / ${fmt(totals.hp)} HP</span>
      <span class="hint-chip">💰 Reward: ${fmt(bounty)} Bounty</span>
      <span class="hint-chip">${FIGHT_ROUNDS} rounds</span>`;
    wrap.appendChild(info);

    const rosterList = document.createElement('div');
    rosterList.className = 'avatar-asset-list';
    roster.forEach(m=>{
      const chip = document.createElement('span');
      chip.className = 'avatar-asset-chip loaded';
      const fruitPart = m.fruit ? ` — 🍈 ${m.fruit.name} (${m.effects.map(e=>e.label).join(', ')})` : '';
      chip.textContent = `${m.label}: ${m.atk} ATK / ${m.def} DEF / ${m.hp} HP${fruitPart}`;
      rosterList.appendChild(chip);
    });
    if((state.combatPower||0)>0){
      const chip = document.createElement('span');
      chip.className = 'avatar-asset-chip loaded';
      chip.textContent = `Combat Power: +${(state.combatPower||0)*20} dmg in round 1`;
      rosterList.appendChild(chip);
    }
    wrap.appendChild(rosterList);

    const fightBtn = document.createElement('button');
    fightBtn.className = 'spawn-btn sb-crew';
    fightBtn.style.marginTop = '10px';
    fightBtn.textContent = `Fight ${enemyName}!`;
    fightBtn.onclick = ()=> fightIslandBoss(island);
    wrap.appendChild(fightBtn);
  }

  const lastFight = state.worldMap.lastFight;
  if(lastFight && lastFight.islandId===island.id){
    const logWrap = document.createElement('div');
    logWrap.className = 'hint-chip';
    logWrap.style.display = 'block';
    logWrap.style.marginTop = '10px';
    logWrap.style.whiteSpace = 'pre-line';
    const outcome = lastFight.won
      ? `Victory! Enemy reduced to ${fmt(lastFight.enemyHp)}/${fmt(lastFight.enemyMaxHp)} HP, crew ended with ${fmt(lastFight.partyHp)}/${fmt(lastFight.partyMaxHp)} HP.`
      : `Not enough — enemy still has ${fmt(lastFight.enemyHp)}/${fmt(lastFight.enemyMaxHp)} HP left. Merge, recruit, or feed someone a Magic Fruit, then try again.`;
    logWrap.textContent = `${lastFight.log.join('\n')}\n\n${outcome}`;
    wrap.appendChild(logWrap);
  }

  // The story ally fought at your side in that last fight — offer to make
  // it official. state.recruitCandidates still has the final say (they
  // also show up on the Merge Deck's own recruit panel); this is just the
  // more immediate "ask them right here" moment the fight itself earned.
  const allyRecruit = state.worldMap.allyRecruit;
  if(allyRecruit && allyRecruit.islandId===island.id){
    const candidate = state.recruitCandidates.find(c=>c.id===allyRecruit.candidateId);
    if(candidate){
      const askWrap = document.createElement('div');
      askWrap.className = 'hint-chip';
      askWrap.style.display = 'block';
      askWrap.style.marginTop = '10px';
      askWrap.innerHTML = `<div style="margin-bottom:8px;">${candidate.name} fought at your side against ${islandVillainDisplayName(island)}. Ask them to join your crew as ${candidate.roleLabel}?</div>`;
      const recruitBtn = document.createElement('button');
      recruitBtn.className = 'install-btn';
      recruitBtn.textContent = 'Recruit';
      recruitBtn.onclick = ()=> recruitCandidate(candidate.id);
      askWrap.appendChild(recruitBtn);
      const dismissBtn = document.createElement('button');
      dismissBtn.className = 'install-btn';
      dismissBtn.style.marginLeft = '6px';
      dismissBtn.textContent = 'Dismiss';
      dismissBtn.onclick = ()=> dismissCandidate(candidate.id);
      askWrap.appendChild(dismissBtn);
      wrap.appendChild(askWrap);
    }
  }

  return wrap;
}

function renderAll(){
  renderHeader();
  const sheet = topSheet();
  const main = document.getElementById('main');
  main.hidden = !!sheet;
  if(!sheet){
    const places = { deck: renderMergeBoard, sea: renderSea, crew: renderCrew, ship: renderShip };
    renderInto(main, places[state.place] || renderMergeBoard);
  }
  renderSheet();
  renderBottomNav();
  syncNav();
  drawCrewFaces();
  scheduleSave();
}

