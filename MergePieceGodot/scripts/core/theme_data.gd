extends Node

# ============================================================
# THEME CONFIG
# ------------------------------------------------------------
# Every bit of "flavor" content lives in this one autoload:
# track labels, the 10 classes per track, and the 8 rank
# prefixes used to name each tier ("Novice Navigator" ->
# "Master Navigator", etc). Nothing in the rest of the game
# references story content directly -- it only reads from
# ThemeData. Edit this block alone to reskin the game.
#
# Ships with the original "Merge Piece" theme. Crew classes are
# the ones originally requested directly; Treasure classes are
# original placeholders filling the same "10 classes x 8 tiers"
# structure -- swap freely.
#
# EVERY class from EVERY track shares ONE merge board -- board
# space (not currency) is the only limiting resource. Spawning
# drops a random class from the chosen track at Tier 1 onto the
# shared board; only matching track + class + tier can merge
# together.
#
# One crossover mechanic reads from that shared board: Legendary
# (T8) Ship parts can be "installed" (Ship tab) into a ship under
# construction; completing all 10 launches a new vessel into the
# Fleet (Fleet tab).
#
# Treasure merges only pay out small amounts of Gold/Renown (a
# few coins for repairs, not real progress) -- a bigger raids/
# treasure-hunts mechanic is still planned for later. Until then,
# Islands (spent on the Home Island tab) come straight from the
# Merge Deck itself: reaching Legendary (Tier 8) on any class, in
# any track, for the first time grants one unrevealed Island (see
# attempt_merge() in actions.gd). That's a sustainable, uncapped
# source -- 40 classes across the 4 tracks can each trigger it once.
#
# If you reskin this privately toward another IP, keep it
# unshared/unpublished, and swap back to original content
# (or keep a separate copy) before distributing anything.
# The `letter` field drives the 2-character monogram on each
# merge tile -- tier is shown separately via the ring/pips.
# ============================================================

## ThemeData: all flavor/content config for Merge Piece (ported from js/theme.js).

const GRID_COLS := 8
const GRID_SIZE := 80 # 8 columns x 10 rows -- ONE shared board for every track

const TRACKS: Dictionary = {
	"crew": {
		"label": "Crew",
		"spawn_label": "Recruit",
		"ribbon_class": "trk-crew",
		"desc": "Recruit new crew of all kinds, but only after meeting them out on the World Map — an unrecruited role's tiles never turn up here. Once recruited, merge matching roles up through the ranks to unlock wardrobe pieces and, later, combat perks. Captain is the player, not a recruit — it starts already at Novice and only climbs by merging Captain tiles, no encounter needed. Any recruited crew (or the player's own Captain rank) can be named captain of a ship on the Fleet tab.",
		"rank_prefixes": ["Novice", "Able", "Skilled", "Veteran", "Elite", "Distinguished", "Renowned", "Master"],
		"classes": [
			{"key": "captain", "label": "Captain", "letter": "CA"},
			{"key": "first_mate", "label": "First Mate", "letter": "FM"},
			{"key": "navigator", "label": "Navigator", "letter": "NV"},
			{"key": "sniper", "label": "Sniper", "letter": "SN"},
			{"key": "chef", "label": "Chef", "letter": "CH"},
			{"key": "doctor", "label": "Doctor", "letter": "DR"},
			{"key": "archaeologist", "label": "Archaeologist", "letter": "AR"},
			{"key": "shipwright", "label": "Shipwright", "letter": "SW"},
			{"key": "musician", "label": "Musician", "letter": "MU"},
			{"key": "helmsman", "label": "Helmsman", "letter": "HM"},
		]
	},
	"treasure": {
		"label": "Treasure",
		"spawn_label": "Scavenge",
		"ribbon_class": "trk-treasure",
		"desc": "Scavenge loot of every kind — small change for repairs and upkeep, not real progress. Merge matching categories; Legendary Ledger Pages are tracked as a permanent Ledger count. Bigger raids and treasure hunts (coming later) are the real way to grow stronger.",
		"rank_prefixes": ["Common", "Uncommon", "Rare", "Exceptional", "Exquisite", "Priceless", "Mythic", "Legendary"],
		"classes": [
			{"key": "coinage", "label": "Coinage", "letter": "CO"},
			{"key": "gemstones", "label": "Gemstones", "letter": "GM"},
			{"key": "silks", "label": "Fine Silks", "letter": "FS"},
			{"key": "spice", "label": "Rare Spice", "letter": "RS"},
			{"key": "weapons", "label": "Antique Weapons", "letter": "AW"},
			{"key": "idols", "label": "Sacred Idols", "letter": "SI"},
			{"key": "musicboxes", "label": "Music Boxes", "letter": "MB"},
			{"key": "trinkets", "label": "Curious Trinkets", "letter": "CT"},
			{"key": "charts", "label": "Old Sea Charts", "letter": "OC"},
			{"key": "ledger_pages", "label": "Ledger Pages", "letter": "LP"},
		]
	},
	"ship": {
		"label": "Ship",
		"spawn_label": "Refit",
		"ribbon_class": "trk-ship",
		"desc": "Salvage and craft ship parts. Merge matching components up through the ranks — install Legendary parts on the Ship tab to build a vessel for your Fleet.",
		"rank_prefixes": ["Patched", "Seaworthy", "Sturdy", "Reinforced", "Ironclad", "Man-of-War", "Dreadnought", "Legendary"],
		"classes": [
			{"key": "hull", "label": "Hull", "letter": "HL"},
			{"key": "sails", "label": "Sails", "letter": "SL"},
			{"key": "cannons", "label": "Cannons", "letter": "CN"},
			{"key": "wheel", "label": "Ship's Wheel", "letter": "WH"},
			{"key": "anchor", "label": "Anchor", "letter": "AN"},
			{"key": "figurehead", "label": "Figurehead", "letter": "FG"},
			{"key": "crowsnest", "label": "Crow's Nest", "letter": "CW"},
			{"key": "cargohold", "label": "Cargo Hold", "letter": "CG"},
			{"key": "rigging", "label": "Rigging", "letter": "RG"},
			{"key": "ensign", "label": "Ensign", "letter": "EN"},
		]
	},
	"supplies": {
		"label": "Supplies",
		"spawn_label": "Stockpile",
		"ribbon_class": "trk-supplies",
		"desc": "Gather food, medicine, arms, and raw materials. Merge matching supply types up through the ranks, then store them (Ship tab) to fulfill orders out on the islands.",
		# rank_prefixes still drives the generic rarity legend on the Merge
		# Deck's hint row (a quick "T1=common..T8=legendary" reference), but
		# each class also carries its own `items` -- 8 specific, flavorful
		# names used everywhere an actual tile/rank gets named or displayed
		# (tiles, toasts, cards, storage) instead of "Scant Rations" etc.
		"rank_prefixes": ["Scant", "Modest", "Sufficient", "Ample", "Abundant", "Bountiful", "Overflowing", "Legendary"],
		"classes": [
			{"key": "rations", "label": "Rations", "letter": "RA", "items": [
				"Hardtack Crumbs", "Salted Fish", "Dried Meat", "Ship's Biscuit", "Preserved Fruit", "Smoked Ham", "Feast Crate", "Captain's Larder"]},
			{"key": "medical", "label": "Medical Supplies", "letter": "MD", "items": [
				"Torn Bandage", "Herbal Poultice", "Vial of Tincture", "Suture Kit", "Surgeon's Satchel", "Healing Salve Chest", "Apothecary's Trunk", "Miracle Elixir"]},
			{"key": "armaments", "label": "Armaments", "letter": "AM", "items": [
				"Rusty Dagger", "Cutlass Bundle", "Flintlock Crate", "Boarding Axes", "Musket Rack", "Powder Kegs", "Cannon Shot Crate", "Arsenal Chest"]},
			{"key": "repair", "label": "Repair Materials", "letter": "RM", "items": [
				"Splintered Plank", "Tar Bucket", "Oakum Bundle", "Iron Nails", "Timber Beam", "Pitch Barrel", "Hull Patch Kit", "Shipwright's Cache"]},
			{"key": "freshwater", "label": "Fresh Water", "letter": "FW", "items": [
				"Cracked Waterskin", "Water Flask", "Filled Barrel", "Rain Cistern", "Spring Cask", "Reserve Tank", "Twin Casks", "The Last Well"]},
			{"key": "gunpowder", "label": "Gunpowder", "letter": "GP", "items": [
				"Damp Powder Horn", "Powder Pouch", "Dry Powder Keg", "Reinforced Keg", "Powder Crate", "Magazine Stock", "Twin Kegs", "The Grand Magazine"]},
			{"key": "rigging_stock", "label": "Rope & Rigging", "letter": "RR", "items": [
				"Frayed Cord", "Coil of Rope", "Hemp Bundle", "Rigging Set", "Block & Tackle", "Full Rig Kit", "Reinforced Rigging", "Master Rigger's Hoard"]},
			{"key": "tools", "label": "Tools", "letter": "TL", "items": [
				"Bent Nail", "Hand Awl", "Carpenter's Hammer", "Toolbelt", "Forge Kit", "Shipwright's Toolbox", "Master Tool Chest", "The Complete Workshop"]},
			{"key": "canvas", "label": "Canvas & Cloth", "letter": "CC", "items": [
				"Torn Scrap", "Sailcloth Roll", "Canvas Bolt", "Spare Sail", "Reinforced Sail", "Sailmaker's Kit", "Full Sail Set", "Storm-Proof Sails"]},
			{"key": "spirits", "label": "Spirits & Tobacco", "letter": "ST", "items": [
				"Clay Pipe", "Tankard of Grog", "Bottle of Rum", "Tobacco Pouch", "Aged Rum Cask", "Captain's Pipe", "Private Reserve Crate", "The Admiral's Collection"]},
		]
	}
}

# Home Island landmarks (state.bounty / world-map progress gates these).
const MAP_NODES := [
	{"id": 1, "name": "Gullrock Shoal", "needs_island": false, "unlock": "island", "flavor": "A scrappy fishing outpost. Word is they trade rumors as freely as fish."},
	{"id": 2, "name": "Barrelhead Cove", "needs_island": false, "unlock": "island", "flavor": "Smugglers' cove. Half the buildings are fake fronts."},
	{"id": 3, "name": "The Galley Unlocked", "needs_island": true, "unlock": "galley", "flavor": "A traveling cook joins the crew — the Galley board is now open."},
	{"id": 4, "name": "Mistvane Reef", "needs_island": false, "unlock": "island", "flavor": "Fog rolls in every dusk. Nobody's mapped the far side."},
	{"id": 5, "name": "Duskharbor", "needs_island": true, "unlock": "island", "flavor": "A proper port town. First real market for your relics."},
	{"id": 6, "name": "Ledger Rumor I", "needs_island": false, "unlock": "lore", "flavor": "A drunk cartographer swears the Deep Ledger is real — and close."},
	{"id": 7, "name": "Ashfall Isle", "needs_island": true, "unlock": "island", "flavor": "Still smoking from something. Nobody's asked what."},
	{"id": 8, "name": "The Sunken Throne (?)", "needs_island": true, "unlock": "island", "flavor": "Charts disagree it even exists. That's usually a good sign."},
]

# state.bounty is earned by claiming islands (winning their mini-boss
# fight), and smaller "feats" resolved at waypoints -- see combat_data.gd
# for the reward math. These thresholds just label the running total for
# display (Character tab, header subtitle); 1,000,000 is deliberately
# reachable by the end of the first World Map section (see
# island_bounty_reward() in combat_data.gd).
const BOUNTY_LEVELS := [
	{"threshold": 0, "label": "Unknown"},
	{"threshold": 5000, "label": "Petty Nuisance"},
	{"threshold": 25000, "label": "Wanted"},
	{"threshold": 100000, "label": "Dangerous"},
	{"threshold": 350000, "label": "Notorious"},
	{"threshold": 1000000, "label": "Infamous"},
	{"threshold": 3000000, "label": "Legendary"},
	{"threshold": 8000000, "label": "Terror of the Seas"},
]


## Highest bounty level reached so far, purely from GameState.state.bounty.
func bounty_level() -> String:
	var label: String = BOUNTY_LEVELS[0].label
	var bounty: int = 0
	if GameState and GameState.state.has("bounty"):
		bounty = GameState.state.bounty
	for l in BOUNTY_LEVELS:
		if bounty >= l.threshold:
			label = l.label
	return label


## Mirrors tierName(track, classKey, tier) from js/items-data.js: classes
## that carry their own `items` list (currently just Supplies) return the
## flavor name at that tier; every other class falls back to
## "<rank prefix> <class label>".
func tier_name(track: String, class_key: String, tier: int) -> String:
	var cls: Dictionary = _find_class(track, class_key)
	if cls.has("items"):
		return cls.items[tier - 1]
	return "%s %s" % [TRACKS[track].rank_prefixes[tier - 1], cls.label]


func _find_class(track: String, class_key: String) -> Dictionary:
	for c in TRACKS[track].classes:
		if c.key == class_key:
			return c
	return {}
