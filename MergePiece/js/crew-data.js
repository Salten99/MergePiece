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
// closer (bigger/lower) — same trick as painting depth on a stage.
const CREW_ROOM_POSITIONS = [
  {key:'captain', x:15, y:30, scale:0.82}, {key:'first_mate', x:30, y:26, scale:0.82}, {key:'navigator', x:45, y:32, scale:0.82},
  {key:'sniper', x:60, y:24, scale:0.82}, {key:'chef', x:75, y:30, scale:0.82},
  {key:'doctor', x:16, y:72, scale:1.18}, {key:'archaeologist', x:32, y:78, scale:1.18}, {key:'shipwright', x:48, y:70, scale:1.18},
  {key:'musician', x:64, y:78, scale:1.18}, {key:'helmsman', x:80, y:72, scale:1.18},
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
// Every crew member gets their own Build + Skin Tone (stable, derived from
// their role key so it never changes) so they can be drawn on the same
// layered avatar canvas as the player — but only Hair/Hat/Outfit are ever
// player-editable per member (see renderCrewCustomizePanel), picked only
// from whatever's unlocked account-wide, same gate as the player's own
// avatar (isAvatarOptionUnlocked in state.js).
function crewAppearanceBase(roleKey){
  let hash = 0;
  for(let i=0;i<roleKey.length;i++){ hash = (hash*31 + roleKey.charCodeAt(i)) >>> 0; }
  const build = AVATAR.builds[hash % AVATAR.builds.length].key;
  const skin = AVATAR.skinTones[Math.floor(hash/31) % AVATAR.skinTones.length].key;
  return { build, skin };
}

// weapon/weaponTier are the CURRENTLY equipped weapon (null = unarmed) and
// its quality, shown as a "+N" suffix. foundWeapons is every weapon this
// specific member has personally been recruited carrying — always
// equippable on them regardless of Shop ownership, unlike a plain
// shop-bought weapon (equipping one of those gives weaponTier 0, no
// bonus — see equipCrewWeapon()).
function crewWardrobeFor(roleKey){
  return state.crewWardrobe[roleKey] || { hair:'crop', hat:'bandana', outfit:'vest', weapon:null, weaponTier:0, foundWeapons:{} };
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

