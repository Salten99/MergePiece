extends Node
## Autoload: CrewData
## Ported from js/crew-data.js.
##
## CREW QUARTERS ROOM
## ------------------------------------------------------------
## A ship-interior scene for the Crew tab that upgrades through a handful
## of background art tiers as total crew ranks grow (sum of every role's
## best-ever tier, out of 10 roles x 8 tiers = 80 max) -- the room visibly
## gets nicer over time instead of being static. Recruited crew show up as
## portraits at fixed spots in the room (reusing the icon_crew_*.png art
## already made for the merge tiles, not new art) -- unrecruited roles sit
## there dimmed and grayscale as empty berths.
const CREW_ROOM: Dictionary = {
	"asset_base": "res://assets/crew_room/",
	"tiers": [
		{"key": "cramped", "label": "Cramped Bunks", "file": "room_1.png", "threshold": 0},
		{"key": "modest", "label": "Modest Quarters", "file": "room_2.png", "threshold": 20},
		{"key": "fine", "label": "Fine Cabin", "file": "room_3.png", "threshold": 45},
		{"key": "grand", "label": "Captain's Hall", "file": "room_4.png", "threshold": 70},
	],
}

## Fixed seating chart (percent of the room's width/height) for the 10 crew
## roles -- shared across every room tier, so the artist only needs to keep
## the same rough room layout across the 4 background files. The viewer
## stands at the doorway (bottom of the room) looking in, so the back row
## sits further away (smaller/higher) and the front row is closer
## (bigger/lower) -- same trick as painting depth on a stage. The captain
## (the player's own character, not a generic recruit) gets a dedicated
## spot standing on the rug in room_1.png (x=18%-55%, y=71%-90% -- measured
## directly from that art), off to the side of the two rows.
const CREW_ROOM_POSITIONS: Array[Dictionary] = [
	{"key": "captain", "x": 36, "y": 79, "scale": 1.35},
	{"key": "first_mate", "x": 20, "y": 26, "scale": 0.82},
	{"key": "navigator", "x": 40, "y": 30, "scale": 0.82},
	{"key": "sniper", "x": 60, "y": 24, "scale": 0.82},
	{"key": "chef", "x": 80, "y": 30, "scale": 0.82},
	{"key": "doctor", "x": 16, "y": 72, "scale": 1.18},
	{"key": "archaeologist", "x": 32, "y": 78, "scale": 1.18},
	{"key": "shipwright", "x": 68, "y": 70, "scale": 1.18},
	{"key": "musician", "x": 84, "y": 78, "scale": 1.18},
	{"key": "helmsman", "x": 48, "y": 74, "scale": 1.18},
]


## Port of currentCrewRoomTier().
func current_crew_room_tier() -> Dictionary:
	var total := 0
	for c in ThemeData.TRACKS.crew.classes:
		total += GameState.best_ever_tier("crew", c.key)

	var tier: Dictionary = CREW_ROOM.tiers[0]
	for t in CREW_ROOM.tiers:
		if total >= t.threshold:
			tier = t

	var idx: int = CREW_ROOM.tiers.find(tier)
	var next = null
	if idx + 1 < CREW_ROOM.tiers.size():
		next = CREW_ROOM.tiers[idx + 1]
	var max_total: int = ThemeData.TRACKS.crew.classes.size() * 8

	return {"tier": tier, "total": total, "max": max_total, "next": next}


## ---------------- Crew Wardrobe ----------------

## Port of crewAppearanceBase(roleKey): every crew member gets their own
## Body Type (stable, derived from their role key so it never changes) so
## they can be drawn on the same layered avatar rig as the player -- but
## only Hair/Hat/Outfit are ever player-editable per member, picked only
## from whatever's unlocked account-wide, same gate as the player's own
## avatar (GameState.is_avatar_option_unlocked()).
##
## Hash formula ported EXACTLY/verbatim from the JS
## `hash = (hash*31 + roleKey.charCodeAt(i)) >>> 0` loop -- GDScript's `int`
## is a 64-bit signed integer with no automatic wraparound, so each step is
## masked with `& 0xFFFFFFFF` to reproduce JS's unsigned-32-bit `>>> 0`
## truncation bit-for-bit.
func crew_appearance_base(role_key: String) -> Dictionary:
	var h := 0
	for i in range(role_key.length()):
		h = (h * 31 + role_key.unicode_at(i)) & 0xFFFFFFFF
	var build: String = AvatarData.BUILDS[h % AvatarData.BUILDS.size()].key
	return {"build": build}


## Port of crewWardrobeFor(roleKey). weapon/weapon_tier are the CURRENTLY
## equipped weapon (null = unarmed) and its quality, shown as a "+N"
## suffix. found_weapons is every weapon this specific member has
## personally been recruited carrying -- always equippable on them
## regardless of Shop ownership, unlike a plain shop-bought weapon
## (equipping one of those gives weapon_tier 0, no bonus -- see
## equip_crew_weapon()).
func crew_wardrobe_for(role_key: String) -> Dictionary:
	if GameState.state.crew_wardrobe.has(role_key):
		return GameState.state.crew_wardrobe[role_key]
	return {"hair": "crop", "hat": "bandana", "outfit": "vest", "weapon": null, "weapon_tier": 0, "found_weapons": {}}


## Port of captainAvatarChoices(): the captain's true composited look, for
## anywhere the REAL avatar needs to show (Character tab preview, its
## height slider, its Body Type swatches, the header portrait) --
## build/weapon/height_scale/hair_color/eye_color come from
## GameState.state.avatar (their real home), but hair/hat/outfit come from
## crew_wardrobe_for("captain") instead, since that's the only place the
## wardrobe popup (shared with the Crew tab) actually writes them;
## state.avatar.hair/hat/outfit are never set and would otherwise silently
## show the stale default forever.
func captain_avatar_choices() -> Dictionary:
	var wardrobe := crew_wardrobe_for("captain")
	var choices: Dictionary = GameState.state.avatar.duplicate()
	choices.hair = wardrobe.hair
	choices.hat = wardrobe.hat
	choices.outfit = wardrobe.outfit
	return choices


## Port of setCrewWardrobe(roleKey, category, key).
func set_crew_wardrobe(role_key: String, category: String, key) -> void:
	var updated: Dictionary = crew_wardrobe_for(role_key).duplicate()
	updated[category] = key
	GameState.state.crew_wardrobe[role_key] = updated


## Port of addFoundWeapon(roleKey, weaponKey, tier): records a weapon a
## recruit brought with them, scaled to a tier by where they were found
## (see weapon_tier_for_recruit() in combat_data.gd). Only auto-equips it
## if this member isn't already carrying something, so it never silently
## overrides a look the player already chose.
func add_found_weapon(role_key: String, weapon_key: String, tier: int) -> void:
	var current := crew_wardrobe_for(role_key)
	var prev_found: Dictionary = current.get("found_weapons", {})
	var found_weapons: Dictionary = prev_found.duplicate()
	found_weapons[weapon_key] = max(prev_found.get(weapon_key, 0), tier)

	var next: Dictionary = current.duplicate()
	next.found_weapons = found_weapons
	if not current.get("weapon"):
		next.weapon = weapon_key
		next.weapon_tier = tier

	GameState.state.crew_wardrobe[role_key] = next


## Port of equipCrewWeapon(roleKey, weaponKey).
func equip_crew_weapon(role_key: String, weapon_key) -> void:
	var current := crew_wardrobe_for(role_key)
	var tier: int = 0
	if weapon_key != null:
		tier = current.get("found_weapons", {}).get(weapon_key, 0)
	var next: Dictionary = current.duplicate()
	next.weapon = weapon_key
	next.weapon_tier = tier
	GameState.state.crew_wardrobe[role_key] = next
