/* ---------------- State ---------------- */
// A fresh game starts with two matching pairs on the board, so the first
// thing a new player can do is merge (screen-flow.md section 8).
function starterBoard(){
  const board = Array(GRID_SIZE).fill(null);
  const supplies = TRACKS.supplies.classes[0].key;
  const at = (row, col)=>row*GRID_COLS + col;
  board[at(4,2)] = {id:1, track:'crew', classKey:'captain', tier:1};
  board[at(4,5)] = {id:2, track:'crew', classKey:'captain', tier:1};
  board[at(5,2)] = {id:3, track:'supplies', classKey:supplies, tier:1};
  board[at(5,5)] = {id:4, track:'supplies', classKey:supplies, tier:1};
  return board;
}

let state = {
  gold: 60,
  renown: 0,
  ledger: 0,
  combatPower: 0, // permanent — banked by cashing in Legendary tiles; a flat bonus added to party damage in island boss fights (see combat-data.js)
  bounty: 0, // permanent — earned by claiming islands (winning their boss fight) and waypoint feats; drives bountyLevel()
  islandsReady: 0,
  // Navigation (docs/screen-flow.md). place is one of the 4 bottom-nav
  // places; sheets is the stack of open sheets (top = last). A fresh game
  // opens the Captain sheet so the player makes their character first.
  place: 'deck',
  sheets: ['captain'],
  seaView: 'map', // 'map' or 'homeisland'
  captainSection: 'character', // 'character'|'logbook'|'info'|'settings'
  selectedTile: null, // board index whose details show in the Deck's tile info strip
  shopSeenSeed: null, // dailySeed() of the last Port visit — drives the gold chip's restock dot
  seenCurrency: {}, // currency key -> true once it has ever been above 0 (HUD shows it from then on)
  tipStep: 0, // first-run tips: 0 merge, 1 spawn, 2 open the Sea, 3 done (see renderTip in render-merge.js)
  wardrobeSeen: null, // how many wardrobe pieces were unlocked when the Wardrobe was last opened; more now = portrait badge
  playerName: '', // the player's own name — they're the Captain
  crewName: '', // name of the player's whole crew
  shipName: '', // name of the ship currently under construction; seeds the Fleet entry once launched
  avatar: { build:'male_standard', skin:'tone1', heightScale:1, weapon:null, hairColor:null }, // build is one of AVATAR.builds (sex x body type), skin one of AVATAR.skins; hairColor is the 0-100 Hair Color slider or null for the hair's own colour — see avatar-data.js. Hair/hat/outfit live in crewWardrobe.captain
  ownedWeapons: {}, // weaponKey -> true, bought from the Shop
  purchasedWardrobe: { hair:{}, hat:{}, outfit:{} }, // category -> optKey -> true, bought early from the Shop
  // roleKey -> {hair, hat, outfit} — every crew member (captain included)
  // gets their own wardrobe, picked only from whatever's unlocked
  // account-wide (see isAvatarOptionUnlocked in state.js, shared with the
  // player's own avatar). Lazily created — see crewWardrobeFor() in
  // crew-data.js; absent here just means "still on starter pieces."
  crewWardrobe: {},
  // roleKey -> {build, skin, hairColor}: the body each recruit was randomly
  // generated with when you met them (see randomCrewLook() in crew-data.js).
  // A role missing here falls back to the look hashed from its role key.
  crewLook: {},
  crewCustomizeKey: null, // roleKey whose wardrobe popup is open (Crew tab or Character tab), or null
  wardrobeSubcategory: null, // 'hair'|'hat'|'outfit'|'weapon'|null — which slot's own picker popup is open, nested on top of the wardrobe popup above
  shipSubTab: 'parts', // 'parts'|'flag'|'hold'|'fleet' — which section of the Ship place is showing
  ownedShipTrim: {}, // trimKey -> true, bought from the Shop
  shipTrim: null, // currently applied hull trim color, or null for none
  flag: Array(FLAG_W*FLAG_H).fill(null), // row-major, index = row*FLAG_W+col, value = hex color or null
  flagCurrentColor: '#1A1512',
  board: starterBoard(), // single shared board: {id, track, classKey, tier}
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

let itemId = 4; // the 4 starter tiles use ids 1-4

// Snapshot of a fresh game, taken before any save is loaded — loadGame()
// fills in from here whatever an older save is missing.
const DEFAULT_STATE_JSON = JSON.stringify(state);

/* ---------------- Save / Load ---------------- */
// Autosave: renderAll() calls scheduleSave() after every change, and the
// page saves at once when it's hidden or closed (phones kill background
// tabs). The whole `state` object is JSON-safe as-is, so it's saved
// wholesale. `itemId` travels alongside it so ids assigned after a reload
// never collide with ids already sitting in saved arrays (inventory,
// fleet, recruitCandidates, board).
const SAVE_KEY = 'mergepiece_save_v1';
let autosaveEnabled = false; // switched on by init.js, so tests.html never writes over a real save
let saveTimer = null;
let lastSavedAt = null;

function writeSave(){
  clearTimeout(saveTimer);
  try{
    localStorage.setItem(SAVE_KEY, JSON.stringify({ state, itemId }));
  } catch(e){
    // Autosave runs with no one watching, so say it once instead of failing silently.
    if(!writeSave._warned){ writeSave._warned = true; toast('Could not save. Your browser storage may be full or blocked.', 4200); }
    return false;
  }
  writeSave._warned = false;
  lastSavedAt = new Date();
  const cue = document.getElementById('savedCue');
  if(cue){
    cue.classList.add('show');
    clearTimeout(writeSave._cue);
    writeSave._cue = setTimeout(()=>cue.classList.remove('show'), 1200);
  }
  return true;
}

function scheduleSave(){
  if(!autosaveEnabled) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeSave, 1000);
}

function saveGame(){
  toast(writeSave() ? 'Game saved!' : 'Could not save — your browser may be blocking local storage.');
}

function saveNowIfEnabled(){ if(autosaveEnabled) writeSave(); }
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden') saveNowIfEnabled(); });
window.addEventListener('pagehide', saveNowIfEnabled);

// Saved values win; any field the save lacks (top level, or one level into
// the nested objects below) comes from a fresh game. So a field added in a
// later version needs no "if missing" line of its own here.
const NESTED_STATE_KEYS = ['avatar', 'purchasedWardrobe', 'bestEver', 'worldMap', 'powerUps'];
function mergeSaveIntoDefaults(savedState){
  if(!savedState || typeof savedState!=='object') throw new Error('save has no state');
  const fresh = JSON.parse(DEFAULT_STATE_JSON);
  const s = { ...fresh, ...savedState };
  NESTED_STATE_KEYS.forEach(k=>{ s[k] = { ...fresh[k], ...(savedState[k]||{}) }; });
  // Real migrations — these change data, not just fill in gaps.
  // Avatar moved to the GandalfHardcore layers: old body, hair and hat keys no longer exist.
  if(!AVATAR.builds.find(b=>b.key===s.avatar.build)) s.avatar.build = fresh.avatar.build;
  if(!AVATAR.skins.find(k=>k.key===s.avatar.skin)) s.avatar.skin = fresh.avatar.skin;
  delete s.avatar.eyeColor; delete s.avatar.hair; delete s.avatar.hat; delete s.avatar.outfit;
  Object.values(s.crewWardrobe||{}).forEach(w=>{
    if(!AVATAR.hair.find(o=>o.key===w.hair)) w.hair = CREW_STARTER_WARDROBE.hair;
    if(!AVATAR.hats.find(o=>o.key===w.hat)) w.hat = CREW_STARTER_WARDROBE.hat;
    if(!AVATAR.outfits.find(o=>o.key===w.outfit)) w.outfit = CREW_STARTER_WARDROBE.outfit;
  });
  delete s.selected; // click-to-select merging replaced by drag-and-drop
  s.worldMap.visited = { ...s.worldMap.visited, sr_home: true }; // saves from before Home Port existed
  if(!s.worldMap.lastVisitedIslandId) s.worldMap.lastVisitedIslandId = 'sr_home';
  // Navigation moved from 11 tabs to 4 places plus sheets (docs/screen-flow.md).
  // Sheets reopen only when migrating an old tab; otherwise a load starts on the place itself.
  s.sheets = [];
  if(s.activeTab){
    const old = {
      merge:['deck'], worldmap:['sea'], crew:['crew'], ship:['ship'],
      avatar:['deck','captain','character'], logbook:['deck','captain','logbook'], info:['deck','captain','info'],
      shop:['deck','port'], fleet:['ship'], homeisland:['sea'], galley:['sea'],
    }[s.activeTab] || ['deck'];
    s.place = old[0];
    if(old[1]) s.sheets = [old[1]];
    if(old[2]) s.captainSection = old[2];
    if(s.activeTab==='fleet') s.shipSubTab = 'fleet';
  }
  delete s.activeTab;
  if(savedState.tipStep===undefined) s.tipStep = 3; // players from before the tips already know the ropes
  if(!PLACE_KEYS.includes(s.place)) s.place = 'deck';
  if(s.shipSubTab==='supplies') s.shipSubTab = 'hold';
  s.seaView = 'map';
  s.selectedTile = null;
  s.board = fitBoardToGrid(s.board);
  return s;
}

// The board shrank from 12x12 to 8x10. An old save keeps its tiles packed
// from the top-left, highest tier first; if it held more than GRID_SIZE
// tiles, the lowest-tier extras are dropped.
function fitBoardToGrid(board){
  if(Array.isArray(board) && board.length===GRID_SIZE) return board;
  const tiles = (Array.isArray(board) ? board : []).filter(Boolean).sort((a,b)=>b.tier-a.tier);
  const fitted = Array(GRID_SIZE).fill(null);
  tiles.slice(0, GRID_SIZE).forEach((t,i)=>{ fitted[i] = t; });
  return fitted;
}

function loadGame(){
  let raw;
  try{ raw = localStorage.getItem(SAVE_KEY); } catch(e){ return; }
  if(!raw) return;
  try{
    const saved = JSON.parse(raw);
    const merged = mergeSaveIntoDefaults(saved.state);
    // Assigned only after everything above worked, so a bad save leaves the
    // fresh game in place instead of a half-loaded one.
    state = merged;
    itemId = saved.itemId || 0;
  } catch(e){
    // Corrupted save: keep a copy before autosave writes the fresh game over
    // it, then tell the player once the page is up (init.js).
    try{ localStorage.setItem(`${SAVE_KEY}_corrupt_${Date.now()}`, raw); }catch(_){}
    loadFailed = true;
  }
}
let loadFailed = false;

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

