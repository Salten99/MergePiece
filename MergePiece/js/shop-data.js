/* ============================================================
   SHOP
   ------------------------------------------------------------
   Weapons and Wardrobe restock once per real-world calendar day:
   picks are seeded from today's date (not Math.random()), so
   everyone sees the same offerings all day and they change
   automatically at midnight — no server, no stored "last
   visited" timestamp needed. Four shelves: Weapons (equip-only
   for now — no combat math yet, that system's still being
   designed — but equipping one now draws it on the avatar),
   Power-Ups (buys Merge Deck charges directly, on top of the
   ones waypoints hand out), Ship Cosmetics (hull trim colors),
   and Wardrobe (whichever Hair/Hat/Outfit pieces are currently
   locked — buying one unlocks it instantly, as an alternative to
   meeting its normal progression hint). Power-Ups and Ship
   Cosmetics are always available, not part of the daily rotation.
   ============================================================ */
// `file` names the layer drawn on the avatar canvas once a weapon is
// equipped — see assets/avatar/README.txt. No combat math behind these
// yet (that system's still being designed); for now they're an equip-only
// cosmetic, same as wardrobe pieces.
const WEAPON_POOL = [
  {key:'rusty_cutlass', label:'Rusty Cutlass', price:40, flavor:"Better than a sharp stick.", file:'weapon_rusty_cutlass.png'},
  {key:'flintlock', label:'Flintlock Pistol', price:55, flavor:'One shot. Make it count.', file:'weapon_flintlock.png'},
  {key:'boarding_axe', label:'Boarding Axe', price:50, flavor:'Good for doors. And other things.', file:'weapon_boarding_axe.png'},
  {key:'marlinspike', label:'Marlinspike', price:35, flavor:"A sailor's tool, in a pinch.", file:'weapon_marlinspike.png'},
  {key:'belaying_pin', label:'Belaying Pin', price:30, flavor:'Blunt, reliable, deniable.', file:'weapon_belaying_pin.png'},
  {key:'dueling_rapier', label:'Dueling Rapier', price:65, flavor:'Fancy. Fast. Fragile.', file:'weapon_dueling_rapier.png'},
];

// Buyable charges for the Merge Deck's power-ups — the same
// state.powerUps counters that waypoint choices can also grant.
const POWERUP_SHOP = [
  {key:'autoMerge', label:'Auto-Merge Charge', price:60, flavor:'Instantly merges one matching pair waiting on the Merge Deck.'},
  {key:'doubleMerge', label:'Double Merge Charge', price:90, flavor:'Your next merge produces two results instead of one.'},
];

function dailySeed(){
  const d = new Date();
  const dateStr = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  let hash = 0;
  for(let i=0;i<dateStr.length;i++){ hash = (hash*31 + dateStr.charCodeAt(i)) >>> 0; }
  return hash;
}

// Deterministically picks `count` distinct entries from pool using
// seed+salt — same pool+seed+salt always produces the same picks.
function seededPick(pool, seed, salt, count){
  if(pool.length===0) return [];
  const picked = [];
  const used = new Set();
  let s = (seed + salt*7919) >>> 0;
  while(picked.length < count && used.size < pool.length){
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const idx = s % pool.length;
    if(!used.has(idx)){ used.add(idx); picked.push(pool[idx]); }
  }
  return picked;
}

function buildWardrobeShopPool(){
  return [
    ...AVATAR.hair.map(o=>({category:'hair', opt:o})),
    ...AVATAR.hats.map(o=>({category:'hat', opt:o})),
    ...AVATAR.outfits.map(o=>({category:'outfit', opt:o})),
  ].filter(e=> e.opt.unlock && !isAvatarOptionUnlocked(e.opt, e.category));
}

function buyWeapon(weaponKey){
  const weapon = WEAPON_POOL.find(w=>w.key===weaponKey);
  if(!weapon || state.ownedWeapons[weaponKey]) return;
  if(state.gold < weapon.price){ toast('Not enough Gold.'); return; }
  state.gold -= weapon.price;
  state.ownedWeapons[weaponKey] = true;
  if(!state.avatar.weapon) state.avatar.weapon = weaponKey;
  toast(`Bought ${weapon.label}! Equip it from the Character tab.`);
  renderAll();
}

function buyWardrobeItem(category, optKey, price){
  if(state.gold < price){ toast('Not enough Gold.'); return; }
  state.gold -= price;
  state.purchasedWardrobe[category][optKey] = true;
  toast(`Purchased! Unlocked on the Character tab.`);
  renderAll();
}

function buyPowerUp(key, price){
  if(state.gold < price){ toast('Not enough Gold.'); return; }
  state.gold -= price;
  state.powerUps[key] = (state.powerUps[key]||0) + 1;
  const label = POWERUP_SHOP.find(p=>p.key===key).label;
  toast(`Bought a ${label}! Use it from the Merge Deck.`);
  renderAll();
}

function buyShipTrim(trimKey){
  const trim = SHIP_TRIM.find(t=>t.key===trimKey);
  if(!trim || state.ownedShipTrim[trimKey]) return;
  if(state.gold < trim.price){ toast('Not enough Gold.'); return; }
  state.gold -= trim.price;
  state.ownedShipTrim[trimKey] = true;
  if(!state.shipTrim) state.shipTrim = trimKey;
  toast(`Bought ${trim.label}! Pick it on the Ship tab.`);
  renderAll();
}

