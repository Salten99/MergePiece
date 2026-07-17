/* ---------------- Actions ---------------- */
function spawn(track){
  const cfg = TRACKS[track];
  const free = emptySlots();
  if(free.length===0){ toast('Board full — merge some items first.'); return; }
  const idx = free[Math.floor(Math.random()*free.length)];
  // Crew is restricted to roles actually recruited — meeting them on an
  // island is a hard prerequisite, not just a shortcut, so an unrecruited
  // role can never turn up here even by luck.
  const classPool = track==='crew' ? unlockedCrewClasses() : cfg.classes;
  const randomClass = classPool[Math.floor(Math.random()*classPool.length)];
  state.board[idx] = {id:++itemId, track, classKey:randomClass.key, tier:1};
  renderAll();
}

const MAX_TIER = 8; // Legendary — nothing merges above this

// Ship (future ships always need parts again) and Supplies (storeSupply
// accepts any tier) already have a real sink for their Legendary tiles.
// Crew and Treasure don't — a maxed tile would just sit on the board
// forever — so those two can be retired here instead.
function canCashIn(item){
  return !!item && item.tier>=MAX_TIER && (item.track==='crew' || item.track==='treasure');
}

function onItemClick(idx){
  if(state.selected===null){
    state.selected = idx;
    renderAll();
    return;
  }
  if(state.selected===idx){
    state.selected = null; renderAll(); return;
  }
  const a = state.board[state.selected];
  const b = state.board[idx];
  if(!a || !b || a.tier!==b.tier || a.classKey!==b.classKey || a.track!==b.track){
    state.selected = idx; renderAll(); return;
  }
  if(a.tier >= MAX_TIER){
    toast(canCashIn(a) ? 'Already Legendary — select just this tile to Cash It In instead of merging.' : 'Already Legendary — nothing higher to merge into.');
    state.selected = null; renderAll();
    return;
  }
  attemptMerge(state.selected, idx);
}

function cashInSelected(){
  const item = state.selected!==null ? state.board[state.selected] : null;
  if(!canCashIn(item)) return;
  const name = tierName(item.track, item.classKey, item.tier);
  state.board[state.selected] = null;
  state.selected = null;
  state.gold += 30;
  state.renown += 15;
  state.combatPower = (state.combatPower||0) + 1;
  toast(`Cashed in ${name} — +1 ⚔ Combat Power, +30g, +15R. Boosts damage in island boss fights.`, 3800);
  renderAll();
}

function attemptMerge(i1, i2){
  const item = state.board[i1];
  const { track, classKey, tier } = item;
  if(tier >= MAX_TIER) return; // defensive — callers should never reach a maxed tile here

  state.board[i1] = null;
  const newTier = tier+1;
  const goldGain = newTier*5;
  const renownGain = newTier*3;
  state.gold += goldGain;
  state.renown += renownGain;

  // Reaching Legendary (tier 8) on a class for the first time ever earns an
  // unrevealed Island — the sustainable, merge-native replacement for the
  // never-built raids/treasure-hunts mechanic. With 40 classes across the
  // 4 tracks all capable of this, it comfortably outpaces the handful of
  // Home Island landmarks that actually cost an Island to unlock.
  let earnedIsland = false;
  if(newTier > bestEverTier(track, classKey)){
    state.bestEver[track][classKey] = newTier;
    if(newTier===8){
      state.islandsReady += 1;
      earnedIsland = true;
    }
    // Ranking up is a feat in its own right for a Crew member — including
    // the player's own Captain rank — separate from whatever they've
    // earned fighting (see fightIslandBoss() in combat-data.js).
    if(track==='crew'){
      state.crewBounty[classKey] = (state.crewBounty[classKey]||0) + newTier*50;
    }
  }

  const newName = tierName(track, classKey, newTier);
  const islandNote = earnedIsland ? ` · 🏝️ Unrevealed Island earned!` : '';

  if(track==='treasure' && classKey==='ledger_pages' && newTier===8){
    state.board[i2] = {id:++itemId, track, classKey, tier:newTier};
    state.ledger += 1;
    toast(`${newName} recovered! (${state.ledger} total) +${renownGain} Renown${islandNote}`);
  } else {
    state.board[i2] = {id:++itemId, track, classKey, tier:newTier};
    let msg = `Merged into ${newName} · +${goldGain}g +${renownGain}R${islandNote}`;

    if((state.powerUps.doubleMerge||0) > 0){
      const free = emptySlots();
      if(free.length>0){
        const extraIdx = free[Math.floor(Math.random()*free.length)];
        state.board[extraIdx] = {id:++itemId, track, classKey, tier:newTier};
        state.powerUps.doubleMerge--;
        msg += ` · ✨ Double Merge! Got 2 for the price of 1.`;
      }
    }
    toast(msg);
  }

  state.selected = null;
  renderAll();
}

function useAutoMerge(){
  if((state.powerUps.autoMerge||0) <= 0) return;
  for(let i=0; i<state.board.length; i++){
    const a = state.board[i];
    if(!a) continue;
    for(let j=i+1; j<state.board.length; j++){
      const b = state.board[j];
      if(b && b.track===a.track && b.classKey===a.classKey && b.tier===a.tier && a.tier<MAX_TIER){
        state.powerUps.autoMerge--;
        attemptMerge(i, j); // handles its own toast + renderAll
        return;
      }
    }
  }
  toast('No matching pair on the Merge Deck to auto-merge right now.');
}

function installShipPart(classKey){
  if(!findAndConsumeClassTier('ship', classKey, 8)){
    toast('No Legendary part of that kind on the deck yet.');
    return;
  }
  state.shipBuild[classKey] = true;
  const label = TRACKS.ship.classes.find(c=>c.key===classKey).label;
  toast(`${label} installed!`);
  renderAll();
}

function launchShip(){
  const shipNumber = state.fleet.length + 1;
  const name = state.shipName.trim() || `Fleet Ship #${shipNumber}`;
  state.fleet.push({id:++itemId, name, captain:null});
  state.shipName = ''; // next ship under construction starts unnamed
  TRACKS.ship.classes.forEach(c=>{ state.shipBuild[c.key] = false; });
  toast('A new ship joins your fleet — the Fleet tab unlocks later in the game!', 3400);
  renderAll();
}

function tryUnlockNode(node){
  if(node.needsIsland && state.islandsReady < 1){ toast('Need an unrevealed Island — reach Legendary (Tier 8) on any Merge Deck class to earn one.'); return; }
  if(node.needsIsland) state.islandsReady -= 1;
  state.mapUnlocked[node.id] = true;
  if(node.unlock==='galley'){ state.galleyUnlocked = true; }
  toast(`${node.name} unlocked! ${node.flavor}`, 3200);
  renderAll();
}

function sellItem(itemId){
  const idx = state.inventory.findIndex(e=>e.id===itemId);
  if(idx<0) return;
  const [entry] = state.inventory.splice(idx,1);
  state.gold += entry.value;
  toast(`Sold ${entry.name} for ${entry.value}g.`);
  renderAll();
}

function sellAllItems(){
  if(state.inventory.length===0) return;
  const total = state.inventory.reduce((sum,e)=>sum+e.value,0);
  const count = state.inventory.length;
  state.gold += total;
  state.inventory = [];
  toast(`Sold ${count} item${count===1?'':'s'} for ${total}g.`);
  renderAll();
}

const FRUIT_ACCEPT_CHANCE = 0.7;

// Offering a found-but-uneaten Magic Fruit to a specific crew member —
// they might refuse (see FRUIT_ACCEPT_CHANCE). A refusal costs nothing:
// the fruit stays in state.unclaimedFruitIds, still edible, offerable to
// anyone else (or the same person again) anytime.
function offerFruitToCrew(fruitKey, roleKey){
  if(!state.unclaimedFruitIds.includes(fruitKey)) return;
  if(state.crewFruit[roleKey]){ toast('They already carry a Magic Fruit — only one per person.'); return; }
  const fruit = fruitByKey(fruitKey);
  const roleLabel = (TRACKS.crew.classes.find(c=>c.key===roleKey)||{}).label || roleKey;
  if(Math.random() < FRUIT_ACCEPT_CHANCE){
    state.crewFruit[roleKey] = fruitKey;
    state.unclaimedFruitIds = state.unclaimedFruitIds.filter(k=>k!==fruitKey);
    toast(`${roleLabel} eats the ${fruit.name}! ${fruit.power}`, 4600);
  } else {
    toast(`${roleLabel} takes one look at the ${fruit.name} and refuses — not everyone trusts what a Magic Fruit does to you. Offer it to someone else, or try again later.`, 4600);
  }
  renderAll();
}

