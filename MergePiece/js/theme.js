/* ============================================================
   THEME CONFIG
   ------------------------------------------------------------
   Every bit of "flavor" content lives in this one object:
   track labels, the 10 classes per track, and the 5 rank
   prefixes used to name each tier ("Novice Navigator" ->
   "Master Navigator", etc). Nothing below this block
   references story content directly — it only reads from
   THEME. Edit this block alone to reskin the game.

   Ships with the original "Merge Piece" theme. Crew classes are
   the ones you asked for directly; Treasure classes are original
   placeholders filling the same "10 classes x 8 tiers" structure
   — swap freely.

   EVERY class from EVERY track now shares ONE merge board —
   board space (not currency) is the only limiting resource.
   Spawning drops a random class from the chosen track at Tier 1
   onto the shared board; only matching track + class + tier can
   merge together.

   One crossover mechanic reads from that shared board: Legendary
   (T5) Ship parts can be "installed" (Ship tab) into a ship under
   construction; completing all 10 launches a new vessel into the
   Fleet (Fleet tab).

   Treasure merges only pay out small amounts of Gold/Renown (a
   few coins for repairs, not real progress) — a bigger raids/
   treasure-hunts mechanic is still planned for later. Until then,
   Islands (spent on the Home Island tab) come straight from the
   Merge Deck itself: reaching Legendary (Tier 8) on any class, in
   any track, for the first time grants one unrevealed Island (see
   attemptMerge() in actions.js). That's a sustainable, uncapped
   source — 40 classes across the 4 tracks can each trigger it once.

   If you reskin this privately toward another IP, keep it
   unshared/unpublished, and swap back to original content
   (or keep a separate copy) before distributing anything.
   The `letter` field drives the 2-character monogram on each
   merge tile — tier is shown separately via the ring/pips.
   ============================================================ */
const THEME = {
  gridSize: 80, // 8 columns x 10 rows (gridCols) — ONE shared board for every track
  gridCols: 8,
  tracks: {
    crew: {
      label:'Crew', spawnLabel:'Recruit',
      ribbonClass:'trk-crew',
      desc:"Recruit new crew of all kinds, but only after meeting them out on the Sea — an unrecruited role's tiles never turn up here. Once recruited, merge matching roles up through the ranks to unlock wardrobe pieces and, later, combat perks. Captain is the player, not a recruit — it starts already at Novice and only climbs by merging Captain tiles, no encounter needed. Any recruited crew (or the player's own Captain rank) can be named captain of a ship under Ship › Fleet.",
      rankPrefixes:['Novice','Able','Skilled','Veteran','Elite','Distinguished','Renowned','Master'],
      classes:[
        {key:'captain', label:'Captain', letter:'CA'},
        {key:'first_mate', label:'First Mate', letter:'FM'},
        {key:'navigator', label:'Navigator', letter:'NV'},
        {key:'sniper', label:'Sniper', letter:'SN'},
        {key:'chef', label:'Chef', letter:'CH'},
        {key:'doctor', label:'Doctor', letter:'DR'},
        {key:'archaeologist', label:'Archaeologist', letter:'AR'},
        {key:'shipwright', label:'Shipwright', letter:'SW'},
        {key:'musician', label:'Musician', letter:'MU'},
        {key:'helmsman', label:'Helmsman', letter:'HM'},
      ]
    },
    treasure: {
      label:'Treasure', spawnLabel:'Scavenge',
      ribbonClass:'trk-treasure',
      desc:'Scavenge loot of every kind — small change for repairs and upkeep, not real progress. Merge matching categories; Legendary Ledger Pages are tracked as a permanent Ledger count. Bigger raids and treasure hunts (coming later) are the real way to grow stronger.',
      rankPrefixes:['Common','Uncommon','Rare','Exceptional','Exquisite','Priceless','Mythic','Legendary'],
      classes:[
        {key:'coinage', label:'Coinage', letter:'CO'},
        {key:'gemstones', label:'Gemstones', letter:'GM'},
        {key:'silks', label:'Fine Silks', letter:'FS'},
        {key:'spice', label:'Rare Spice', letter:'RS'},
        {key:'weapons', label:'Antique Weapons', letter:'AW'},
        {key:'idols', label:'Sacred Idols', letter:'SI'},
        {key:'musicboxes', label:'Music Boxes', letter:'MB'},
        {key:'trinkets', label:'Curious Trinkets', letter:'CT'},
        {key:'charts', label:'Old Sea Charts', letter:'OC'},
        {key:'ledger_pages', label:'Ledger Pages', letter:'LP'},
      ]
    },
    ship: {
      label:'Ship', spawnLabel:'Refit',
      ribbonClass:'trk-ship',
      desc:'Salvage and craft ship parts. Merge matching components up through the ranks — install Legendary parts to build a vessel for your Fleet.',
      rankPrefixes:['Patched','Seaworthy','Sturdy','Reinforced','Ironclad','Man-of-War','Dreadnought','Legendary'],
      classes:[
        {key:'hull', label:'Hull', letter:'HL'},
        {key:'sails', label:'Sails', letter:'SL'},
        {key:'cannons', label:'Cannons', letter:'CN'},
        {key:'wheel', label:"Ship's Wheel", letter:'WH'},
        {key:'anchor', label:'Anchor', letter:'AN'},
        {key:'figurehead', label:'Figurehead', letter:'FG'},
        {key:'crowsnest', label:"Crow's Nest", letter:'CW'},
        {key:'cargohold', label:'Cargo Hold', letter:'CG'},
        {key:'rigging', label:'Rigging', letter:'RG'},
        {key:'ensign', label:'Ensign', letter:'EN'},
      ]
    },
    supplies: {
      label:'Supplies', spawnLabel:'Stockpile',
      ribbonClass:'trk-supplies',
      desc:'Gather food, medicine, arms, and raw materials. Merge matching supply types up through the ranks, then stow them in the hold to fill orders out on the islands.',
      // rankPrefixes still drives the generic rarity legend on the Merge
      // Deck's hint row (a quick "T1=common..T8=legendary" reference), but
      // each class also carries its own `items` — 8 specific, flavorful
      // names used everywhere an actual tile/rank gets named or displayed
      // (tiles, toasts, cards, storage) instead of "Scant Rations" etc.
      rankPrefixes:['Scant','Modest','Sufficient','Ample','Abundant','Bountiful','Overflowing','Legendary'],
      classes:[
        {key:'rations', label:'Rations', letter:'RA', items:[
          'Hardtack Crumbs','Salted Fish','Dried Meat',"Ship's Biscuit",'Preserved Fruit','Smoked Ham','Feast Crate',"Captain's Larder"]},
        {key:'medical', label:'Medical Supplies', letter:'MD', items:[
          'Torn Bandage','Herbal Poultice','Vial of Tincture','Suture Kit',"Surgeon's Satchel",'Healing Salve Chest',"Apothecary's Trunk",'Miracle Elixir']},
        {key:'armaments', label:'Armaments', letter:'AM', items:[
          'Rusty Dagger','Cutlass Bundle','Flintlock Crate','Boarding Axes','Musket Rack','Powder Kegs','Cannon Shot Crate','Arsenal Chest']},
        {key:'repair', label:'Repair Materials', letter:'RM', items:[
          'Splintered Plank','Tar Bucket','Oakum Bundle','Iron Nails','Timber Beam','Pitch Barrel','Hull Patch Kit',"Shipwright's Cache"]},
        {key:'freshwater', label:'Fresh Water', letter:'FW', items:[
          'Cracked Waterskin','Water Flask','Filled Barrel','Rain Cistern','Spring Cask','Reserve Tank','Twin Casks','The Last Well']},
        {key:'gunpowder', label:'Gunpowder', letter:'GP', items:[
          'Damp Powder Horn','Powder Pouch','Dry Powder Keg','Reinforced Keg','Powder Crate','Magazine Stock','Twin Kegs','The Grand Magazine']},
        {key:'rigging_stock', label:'Rope & Rigging', letter:'RR', items:[
          'Frayed Cord','Coil of Rope','Hemp Bundle','Rigging Set','Block & Tackle','Full Rig Kit','Reinforced Rigging',"Master Rigger's Hoard"]},
        {key:'tools', label:'Tools', letter:'TL', items:[
          'Bent Nail','Hand Awl',"Carpenter's Hammer",'Toolbelt','Forge Kit',"Shipwright's Toolbox",'Master Tool Chest','The Complete Workshop']},
        {key:'canvas', label:'Canvas & Cloth', letter:'CC', items:[
          'Torn Scrap','Sailcloth Roll','Canvas Bolt','Spare Sail','Reinforced Sail',"Sailmaker's Kit",'Full Sail Set','Storm-Proof Sails']},
        {key:'spirits', label:'Spirits & Tobacco', letter:'ST', items:[
          'Clay Pipe','Tankard of Grog','Bottle of Rum','Tobacco Pouch','Aged Rum Cask',"Captain's Pipe",'Private Reserve Crate',"The Admiral's Collection"]},
      ]
    }
  },
  mapNodes: [
    {id:1, name:'Gullrock Shoal', needsIsland:false, unlock:'island', flavor:'A scrappy fishing outpost. Word is they trade rumors as freely as fish.'},
    {id:2, name:'Barrelhead Cove', needsIsland:false, unlock:'island', flavor:'Smugglers\' cove. Half the buildings are fake fronts.'},
    // id 3 was "The Galley Unlocked": removed until a Galley screen exists (docs/screen-flow.md).
    {id:4, name:'Mistvane Reef', needsIsland:false, unlock:'island', flavor:'Fog rolls in every dusk. Nobody\'s mapped the far side.'},
    {id:5, name:'Duskharbor', needsIsland:true, unlock:'island', flavor:'A proper port town. First real market for your relics.'},
    {id:6, name:'Ledger Rumor I', needsIsland:false, unlock:'lore', flavor:'A drunk cartographer swears the Deep Ledger is real — and close.'},
    {id:7, name:'Ashfall Isle', needsIsland:true, unlock:'island', flavor:'Still smoking from something. Nobody\'s asked what.'},
    {id:8, name:'The Sunken Throne (?)', needsIsland:true, unlock:'island', flavor:'Charts disagree it even exists. That\'s usually a good sign.'},
  ],
  // state.bounty is earned by claiming islands (winning their mini-boss
  // fight), and smaller "feats" resolved at waypoints — see combat-data.js
  // for the reward math. These thresholds just label the running total for
  // display (Character tab, header subtitle); 1,000,000 is deliberately
  // reachable by the end of the first World Map section (see
  // islandBountyReward() in combat-data.js).
  bountyLevels: [
    {threshold:0, label:'Unknown'},
    {threshold:5000, label:'Petty Nuisance'},
    {threshold:25000, label:'Wanted'},
    {threshold:100000, label:'Dangerous'},
    {threshold:350000, label:'Notorious'},
    {threshold:1000000, label:'Infamous'},
    {threshold:3000000, label:'Legendary'},
    {threshold:8000000, label:'Terror of the Seas'},
  ]
};
/* ============================================================
   END THEME CONFIG — no story content below this line.
   ============================================================ */

const TRACKS = THEME.tracks;
const GRID_SIZE = THEME.gridSize;
const GRID_COLS = THEME.gridCols;
const MAP_NODES = THEME.mapNodes;
const BOUNTY_LEVELS = THEME.bountyLevels;

// Highest bounty level reached so far, purely from state.bounty.
function bountyLevel(){
  let label = BOUNTY_LEVELS[0].label;
  BOUNTY_LEVELS.forEach(l=>{ if((state.bounty||0) >= l.threshold) label = l.label; });
  return label;
}

// Stable 32-bit hash of a string: the same text always gives the same number.
// Every seeded choice in the game (islands, crew looks, fruit effects, the
// daily shop) uses this one, so they all change together if it ever does.
function hashString(str){
  let hash = 0;
  for(let i=0;i<str.length;i++){ hash = (hash*31 + str.charCodeAt(i)) >>> 0; }
  return hash;
}
