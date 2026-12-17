/* ============================================================
   CREW QUARTERS ROOM
   ------------------------------------------------------------
   A ship-interior scene for the Crew tab that upgrades through a
   handful of background art tiers as total crew ranks grow (sum
   of every role's best-ever tier, out of 10 roles x 8 tiers = 80
   max) — the room visibly gets nicer over time instead of being
   static. Recruited crew show up as portraits at fixed spots in
   the room (reusing the icon_crew_*.png art already made for the
   merge tiles, not new art) — unrecruited roles sit there dimmed
   and grayscale as empty berths. Plain <img>, no canvas, same
   fallback trick as the island scenes.
   ============================================================ */
const CREW_ROOM = {
  assetBase: 'assets/crew_room/',
  tiers: [
    {key:'cramped', label:'Cramped Bunks', file:'room_1.png', threshold:0},
    {key:'modest', label:'Modest Quarters', file:'room_2.png', threshold:20},
    {key:'fine', label:'Fine Cabin', file:'room_3.png', threshold:45},
    {key:'grand', label:"Captain's Hall", file:'room_4.png', threshold:70},
  ],
};

// Fixed seating chart (percent of the room's width/height) for the 10
// crew roles — shared across every room tier, so the artist only needs
// to keep the same rough room layout across the 4 background files.
// The viewer stands at the doorway (bottom of the room) looking in, so
// the back row sits further away (smaller/higher) and the front row is
// closer (bigger/lower) — same trick as painting depth on a stage. The
// captain (the player's own character, not a generic recruit) gets a
// dedicated spot standing on the rug in room_1.png (x=18%-55%,
// y=71%-90% — measured directly from that art), off to the side of the
// two rows — see captain-portrait in styles.css for the actual sizing.
const CREW_ROOM_POSITIONS = [
  {key:'captain', x:36, y:79, scale:1.35},
  {key:'first_mate', x:20, y:26, scale:0.82}, {key:'navigator', x:40, y:30, scale:0.82},
  {key:'sniper', x:60, y:24, scale:0.82}, {key:'chef', x:80, y:30, scale:0.82},
  {key:'doctor', x:16, y:72, scale:1.18}, {key:'archaeologist', x:32, y:78, scale:1.18}, {key:'shipwright', x:68, y:70, scale:1.18},
  {key:'musician', x:84, y:78, scale:1.18}, {key:'helmsman', x:48, y:74, scale:1.18},
];

function currentCrewRoomTier(){
  const total = TRACKS.crew.classes.reduce((sum,c)=> sum + bestEverTier('crew', c.key), 0);
  let tier = CREW_ROOM.tiers[0];
  CREW_ROOM.tiers.forEach(t=>{ if(total>=t.threshold) tier = t; });
  const idx = CREW_ROOM.tiers.indexOf(tier);
  const next = CREW_ROOM.tiers[idx+1];
  const max = TRACKS.crew.classes.length*8;
  return { tier, total, max, next };
}

/* ---------------- Crew Wardrobe ---------------- */
// Every crew member gets their own Body Type (stable, derived from their
// role key so it never changes) so they can be drawn on the same layered
// avatar canvas as the player — but only Hair/Hat/Outfit are ever
// player-editable per member (see renderCrewCustomizePanel), picked only
// from whatever's unlocked account-wide, same gate as the player's own
// avatar (isAvatarOptionUnlocked in state.js).
function crewAppearanceBase(roleKey){
  const look = state.crewLook && state.crewLook[roleKey];
  if(look) return look;
  let hash = 0;
  for(let i=0;i<roleKey.length;i++){ hash = (hash*31 + roleKey.charCodeAt(i)) >>> 0; }
  const build = AVATAR.builds[hash % AVATAR.builds.length].key;
  const skin = AVATAR.skins[(hash >>> 4) % AVATAR.skins.length].key;
  return { build, skin };
}

// A recruit's body, rolled once when you meet them: any sex and body shape,
// any skin tone, and either their hair's own colour or a random one.
function randomCrewLook(){
  const pick = arr=>arr[Math.floor(Math.random()*arr.length)];
  return {
    build: pick(AVATAR.builds).key,
    skin: pick(AVATAR.skins).key,
    hairColor: Math.random()<0.35 ? null : Math.floor(Math.random()*101),
  };
}

// The full look for a recruit candidate who hasn't joined yet (their own
// rolled body and clothes), for their portrait in Recruits Waiting.
function candidateChoices(c){
  return { ...(c.look || crewAppearanceBase(c.roleKey)), ...(c.wardrobe || CREW_STARTER_WARDROBE), weapon: c.weaponKey || null, heightScale:1 };
}

// weapon/weaponTier are the CURRENTLY equipped weapon (null = unarmed) and
// its quality, shown as a "+N" suffix. foundWeapons is every weapon this
// specific member has personally been recruited carrying — always
// equippable on them regardless of Shop ownership, unlike a plain
// shop-bought weapon (equipping one of those gives weaponTier 0, no
// bonus — see equipCrewWeapon()).
const CREW_STARTER_WARDROBE = { hair:'hair_1', hat:'cap_red', outfit:'vest' };
function crewWardrobeFor(roleKey){
  return state.crewWardrobe[roleKey] || { ...CREW_STARTER_WARDROBE, weapon:null, weaponTier:0, foundWeapons:{} };
}

// The captain's true composited look, for anywhere the REAL avatar needs
// to show (Character tab preview, its height slider, its Body Type
// swatches, the header portrait) — build/skin/weapon/heightScale/hairColor
// come from state.avatar (their real home), but hair/hat/outfit
// come from crewWardrobeFor('captain') instead, since that's the only
// place the wardrobe popup (shared with the Crew tab) actually writes
// them; state.avatar.hair/hat/outfit are never set and would otherwise
// silently show the stale default forever. Contrast with
// choicesForCustomize() (render-crew-ship.js), which deliberately fixes
// heightScale at 1 for the wardrobe-preview popup itself.
function captainAvatarChoices(){
  const wardrobe = crewWardrobeFor('captain');
  return { ...state.avatar, hair: wardrobe.hair, hat: wardrobe.hat, outfit: wardrobe.outfit };
}

function setCrewWardrobe(roleKey, category, key){
  state.crewWardrobe[roleKey] = { ...crewWardrobeFor(roleKey), [category]: key };
}

// Records a weapon a recruit brought with them, scaled to a tier by where
// they were found (see weaponTierForRecruit in combat-data.js). Only
// auto-equips it if this member isn't already carrying something, so it
// never silently overrides a look the player already chose.
function addFoundWeapon(roleKey, weaponKey, tier){
  const current = crewWardrobeFor(roleKey);
  const prevFound = current.foundWeapons || {};
  const foundWeapons = { ...prevFound, [weaponKey]: Math.max(prevFound[weaponKey]||0, tier) };
  const next = { ...current, foundWeapons };
  if(!current.weapon){
    next.weapon = weaponKey;
    next.weaponTier = tier;
  }
  state.crewWardrobe[roleKey] = next;
}

function equipCrewWeapon(roleKey, weaponKey){
  const current = crewWardrobeFor(roleKey);
  const tier = weaponKey===null ? 0 : ((current.foundWeapons||{})[weaponKey] || 0);
  state.crewWardrobe[roleKey] = { ...current, weapon:weaponKey, weaponTier:tier };
}

