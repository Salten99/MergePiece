/* ---------------- State ---------------- */
let state = {
  gold: 60,
  renown: 0,
  ledger: 0,
  combatPower: 0, // permanent — banked by cashing in Legendary tiles; a flat bonus added to party damage in island boss fights (see combat-data.js)
  bounty: 0, // permanent — earned by claiming islands (winning their boss fight) and waypoint feats; drives bountyLevel()
  islandsReady: 0,
  activeTab: 'avatar', // Character tab — shown first on a fresh start, always reachable afterward to re-edit
  playerName: '', // the player's own name — they're the Captain
  crewName: '', // name of the player's whole crew
  shipName: '', // name of the ship currently under construction; seeds the Fleet entry once launched
  avatar: { build:'type1', hair:'crop', hat:'bandana', outfit:'vest', heightScale:1, weapon:null, hairColor:null, eyeColor:null }, // starter pieces only. build is one of AVATAR.builds (Body Type 1-8, see avatar-data.js) — no separate skin tone, each body type's art carries its own fixed tone. hairColor/eyeColor are hue-rotate degrees (0-360) or null for the art's original baked-in color — see recolorFilter() in avatar-data.js
  ownedWeapons: {}, // weaponKey -> true, bought from the Shop
  purchasedWardrobe: { hair:{}, hat:{}, outfit:{} }, // category -> optKey -> true, bought early from the Shop
  // roleKey -> {hair, hat, outfit} — every crew member (captain included)
  // gets their own wardrobe, picked only from whatever's unlocked
  // account-wide (see isAvatarOptionUnlocked in state.js, shared with the
  // player's own avatar). Lazily created — see crewWardrobeFor() in
  // crew-data.js; absent here just means "still on starter pieces."
  crewWardrobe: {},
  crewCustomizeKey: null, // roleKey whose wardrobe popup is open (Crew tab or Character tab), or null
  wardrobeSubcategory: null, // 'hair'|'hat'|'outfit'|'weapon'|null — which slot's own picker popup is open, nested on top of the wardrobe popup above
  shipSubTab: 'parts', // 'parts' or 'flag' — which half of the Ship screen is showing
  ownedShipTrim: {}, // trimKey -> true, bought from the Shop
  shipTrim: null, // currently applied hull trim color, or null for none
  flag: Array(FLAG_W*FLAG_H).fill(null), // row-major, index = row*FLAG_W+col, value = hex color or null
  flagCurrentColor: '#1A1512',
  board: Array(GRID_SIZE).fill(null), // single shared board: {id, track, classKey, tier}
  selected: null, // index into board, or null
  // permanent "best rank ever reached" per class. Crew's `captain` role is
  // the player themselves (see playerName) rather than an NPC to recruit,
  // so it starts already at Novice — every other crew role starts
  // unrecruited and is met out on the World Map. Merging Captain tiles on
  // the Merge Deck is how the player's own rank climbs from here.
  bestEver: { crew:{captain:1}, treasure:{}, ship:{}, supplies:{} },
  // roleKey -> true once that Crew role has actually been recruited (met on
  // an island, then confirmed with the Recruit button) — gates which crew
  // classes can turn up from the Merge Deck's spawn button/waypoint salvage
  // at all, separate from bestEver (which tracks rank once merging starts).
  // Captain needs no encounter — that's the player themselves.
  crewRecruited: { captain: true },
  // roleKey -> personal Bounty, separate from state.bounty (the player's
  // own reputation). Grows from that member's own feats — ranking up on
  // the Merge Deck, and their share of the reward whenever they fight in
  // a won island boss fight — and seeds from whatever Bounty a recruit
  // already carried when found (see recruitBounty() in combat-data.js).
  // Feeds back into that member's attack in fights (see crewAttack()).
  crewBounty: { captain: 0 },
  // Magic Fruits — see fruit-data.js for the full FRUIT_POOL (120 fruits,
  // each existing exactly once in the world) and worldmap-data.js for how
  // they're found/offered. fruitsFound is permanent and never spoiler-free
  // — once a fruit turns up it's known forever, eaten or not (see the
  // Logbook's Magic Fruits section). crewFruit is the single source of
  // truth for both "who has a fruit" and "which fruits are already
  // claimed" (search its values) — enforces 1 fruit per member and 1
  // owner per fruit at the same time. unclaimedFruitIds are found fruits
  // sitting in the hold, still edible, waiting to be offered to someone.
  fruitsFound: {},
  crewFruit: {},
  unclaimedFruitIds: [],
  shipBuild: {}, // classKey -> true once a Legendary part is installed toward the ship under construction
  fleet: [], // {id, name, captain} completed ships
  mapUnlocked: {},
  galleyUnlocked: false,
  worldMap: {
    // sr_home (Home Port) starts pre-explored — it's where the player's
    // journey begins, not something they need to sail to first. See
    // prependHomeIsland() in worldmap-data.js.
    visited: { sr_home: true },
    selectedIslandId: null, // island currently shown in the detail view
    lastVisitedIslandId: 'sr_home', // drives the Orders panel on the Merge Deck, and where the ship marker starts docked
    waypointsResolved: {}, // "fromId>toId" -> true, once that leg's event is resolved
    orderPoints: {}, // islandId -> accumulated points from fulfilled orders
    activeWaypoint: null, // {edgeKey, event} — waypoint currently showing its choice panel
    pendingIslandVisit: null, // {sectionKey, islandId} — set when Explore paused on an unresolved waypoint; completed once that choice is made (see resolveWaypointChoice() in worldmap-data.js)
    bossDefeated: {}, // islandId -> true once that island's mini-boss fight is won, OR (for islands with no boss) its Orders reward claimed — see claimIslandReward() in worldmap-data.js
    lastFight: null, // {islandId, enemyName, enemyHp, enemyMaxHp, partyHp, partyMaxHp, log, won, reward} — most recent fight, for the results panel
    arrivalPopup: null, // islandId — drives the "here's what's rumored to be here" popup shown once on first Explore, before any Orders are fulfilled
    storyStage: {}, // islandId -> 0-3, how many of a hasBoss island's story beats have been revealed via fulfillOrder()
    allyRecruit: null, // {islandId, candidateId} — set after winning a hasBoss island's fight, while that island's ally is still waiting to be asked to join (see renderIslandBossFight() in render-worldmap.js)
  },
  inventory: [], // {id, name, source} — items found on islands, sold at the Shop
  recruitCandidates: [], // {id, name, roleKey, roleLabel, source} — met on islands, awaiting Recruit/Dismiss on the Crew tab
  shipStorage: {}, // "supplyKey_tier" -> count — stockpiled Supplies, spent fulfilling island Orders
  ordersFulfilled: {}, // "islandId_orderIndex" -> true
  powerUps: { autoMerge:0, doubleMerge:0 }, // charges earned from waypoint choices, spent on the Merge Deck
};

let itemId = 0;

/* ---------------- Save / Load ---------------- */
// Manual save (Save button in the header) rather than autosave — the
// whole `state` object is JSON-safe as-is (plain objects/arrays/
// primitives throughout), so it's saved wholesale rather than field by
// field; that also means new state fields added later are covered for
// free. `itemId` travels alongside it so ids assigned after a reload
// never collide with ids already sitting in saved arrays (inventory,
// fleet, recruitCandidates, board).
const SAVE_KEY = 'mergepiece_save_v1';

function saveGame(){
  try{
    localStorage.setItem(SAVE_KEY, JSON.stringify({ state, itemId }));
    toast('Game saved!');
  } catch(e){
    toast('Could not save — your browser may be blocking local storage.');
  }
}

function loadGame(){
  let raw;
  try{ raw = localStorage.getItem(SAVE_KEY); } catch(e){ return; }
  if(!raw) return;
  try{
    const saved = JSON.parse(raw);
    state = saved.state;
    itemId = saved.itemId || 0;
    if(!state.crewRecruited) state.crewRecruited = { captain: true }; // saves from before this field existed
    if(!state.combatPower) state.combatPower = 0;
    if(!state.crewBounty) state.crewBounty = { captain: 0 };
    if(!state.crewWardrobe) state.crewWardrobe = {};
    if(state.crewCustomizeKey===undefined) state.crewCustomizeKey = null;
    if(state.wardrobeSubcategory===undefined) state.wardrobeSubcategory = null;
    if(state.avatar.hairColor===undefined) state.avatar.hairColor = null;
    if(state.avatar.eyeColor===undefined) state.avatar.eyeColor = null;
    if(!AVATAR.builds.find(b=>b.key===state.avatar.build)) state.avatar.build = 'type1'; // saves from before the Body Type art rework (old keys: slight/lean/sturdy/broad)
    if(state.avatar.skin!==undefined) delete state.avatar.skin; // Skin Tone picker removed — body art now carries its own fixed tone
    if(!state.bounty) state.bounty = 0;
    if(!state.worldMap.bossDefeated) state.worldMap.bossDefeated = {};
    if(!state.worldMap.visited.sr_home) state.worldMap.visited.sr_home = true; // saves from before Home Port existed
    if(!state.worldMap.lastVisitedIslandId) state.worldMap.lastVisitedIslandId = 'sr_home';
    if(state.worldMap.lastFight===undefined) state.worldMap.lastFight = null;
    if(state.worldMap.pendingIslandVisit===undefined) state.worldMap.pendingIslandVisit = null;
    if(state.worldMap.arrivalPopup===undefined) state.worldMap.arrivalPopup = null;
    if(!state.worldMap.storyStage) state.worldMap.storyStage = {};
    if(state.worldMap.allyRecruit===undefined) state.worldMap.allyRecruit = null;
    if(!state.fruitsFound) state.fruitsFound = {};
    if(!state.crewFruit) state.crewFruit = {};
    if(!state.unclaimedFruitIds) state.unclaimedFruitIds = [];
  } catch(e){
    // Corrupted save — fall back to the fresh default state above.
  }
}

/* ---------------- Helpers ---------------- */
function toast(msg, ms=2400){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._h);
  toast._h = setTimeout(()=>t.classList.remove('show'), ms);
}

function fmt(n){ return n.toLocaleString(); }

function emptySlots(){
  return state.board.map((v,i)=>v===null?i:-1).filter(i=>i>=0);
}

function countAnyTier(track, tier){
  return state.board.filter(it=>it && it.track===track && it.tier===tier).length;
}

function countClassTierOnBoard(track, classKey, tier){
  return state.board.filter(it=>it && it.track===track && it.classKey===classKey && it.tier===tier).length;
}

function bestEverTier(track, classKey){
  return state.bestEver[track][classKey] || 0;
}

function bestEverAnyTier(track){
  return Object.values(state.bestEver[track]).reduce((max,t)=> t>max ? t : max, 0);
}

// Crew classes eligible to turn up from a free spawn/salvage — only ones
// actually recruited (met on an island, then confirmed). Captain is
// always in the pool, so this is never empty.
function unlockedCrewClasses(){
  const classes = TRACKS.crew.classes.filter(c=>state.crewRecruited[c.key]);
  return classes.length ? classes : TRACKS.crew.classes;
}

// roleKey of whoever ate this fruit, or null if it's still unclaimed —
// state.crewFruit is the single source of truth, this just searches it.
function fruitOwner(fruitKey){
  const found = Object.entries(state.crewFruit).find(([,k])=>k===fruitKey);
  return found ? found[0] : null;
}

function isAvatarOptionUnlocked(opt, category){
  if(!opt.unlock) return true;
  if(category && state.purchasedWardrobe[category] && state.purchasedWardrobe[category][opt.key]) return true;
  return opt.unlock.check(state);
}

function findAndConsumeClassTier(track, classKey, tier){
  const idx = state.board.findIndex(it=>it && it.track===track && it.classKey===classKey && it.tier===tier);
  if(idx>=0){ state.board[idx] = null; return true; }
  return false;
}

