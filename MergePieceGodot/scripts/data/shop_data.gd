extends Node
## Autoload: ShopData
## Ported from js/shop-data.js.
##
## SHOP
## ------------------------------------------------------------
## Weapons and Wardrobe restock once per real-world calendar day: picks
## are seeded from today's date (not plain random), so everyone sees the
## same offerings all day and they change automatically at midnight -- no
## server, no stored "last visited" timestamp needed. Four shelves:
## Weapons (equip-only for now -- no combat math yet, that system's still
## being designed -- but equipping one now draws it on the avatar),
## Power-Ups (buys Merge Deck charges directly, on top of the ones
## waypoints hand out), Ship Cosmetics (hull trim colors, see ShipData),
## and Wardrobe (whichever Hair/Hat/Outfit pieces are currently locked --
## buying one unlocks it instantly, as an alternative to meeting its
## normal progression hint). Power-Ups and Ship Cosmetics are always
## available, not part of the daily rotation.

## `file` names the layer drawn on the avatar rig once a weapon is equipped
## -- see assets/avatar/README.txt. No combat math behind these yet (that
## system's still being designed); for now they're an equip-only cosmetic,
## same as wardrobe pieces.
const WEAPON_POOL: Array[Dictionary] = [
	{"key": "rusty_cutlass", "label": "Rusty Cutlass", "price": 40, "flavor": "Better than a sharp stick.", "file": "weapon_rusty_cutlass.png"},
	{"key": "flintlock", "label": "Flintlock Pistol", "price": 55, "flavor": "One shot. Make it count.", "file": "weapon_flintlock.png"},
	{"key": "boarding_axe", "label": "Boarding Axe", "price": 50, "flavor": "Good for doors. And other things.", "file": "weapon_boarding_axe.png"},
	{"key": "marlinspike", "label": "Marlinspike", "price": 35, "flavor": "A sailor's tool, in a pinch.", "file": "weapon_marlinspike.png"},
	{"key": "belaying_pin", "label": "Belaying Pin", "price": 30, "flavor": "Blunt, reliable, deniable.", "file": "weapon_belaying_pin.png"},
	{"key": "dueling_rapier", "label": "Dueling Rapier", "price": 65, "flavor": "Fancy. Fast. Fragile.", "file": "weapon_dueling_rapier.png"},
]

## Buyable charges for the Merge Deck's power-ups -- the same
## GameState.state.power_ups counters that waypoint choices can also grant.
const POWERUP_SHOP: Array[Dictionary] = [
	{"key": "auto_merge", "label": "Auto-Merge Charge", "price": 60, "flavor": "Instantly merges one matching pair waiting on the Merge Deck."},
	{"key": "double_merge", "label": "Double Merge Charge", "price": 90, "flavor": "Your next merge produces two results instead of one."},
]


## Port of dailySeed(): hash formula ported EXACTLY/verbatim from the JS
## `hash = (hash*31 + dateStr.charCodeAt(i)) >>> 0` loop (same formula as
## CrewData.crew_appearance_base() -- see that function's comment for why
## each step is masked with `& 0xFFFFFFFF`). The date string itself also
## matches JS's `Date` field conventions exactly: month is 0-indexed
## (JS `getMonth()`), day is 1-indexed (JS `getDate()`), both local time
## (JS `new Date()` with no args uses local time, same as
## Time.get_date_dict_from_system()'s default).
func daily_seed() -> int:
	var d := Time.get_date_dict_from_system()
	var date_str := "%d-%d-%d" % [d.year, d.month - 1, d.day]
	var h := 0
	for i in range(date_str.length()):
		h = (h * 31 + date_str.unicode_at(i)) & 0xFFFFFFFF
	return h


## Port of seededPick(pool, seed, salt, count): deterministically picks
## `count` distinct entries from pool using seed+salt -- same
## pool+seed+salt always produces the same picks. DO NOT replace this with
## Godot's RandomNumberGenerator -- determinism against the exact LCG
## formula below is the entire point (same-day shop rotation must match
## for everyone with no server).
##
## `Math.imul(s, 1103515245)` in the JS is ported as a plain GDScript `*`:
## GDScript's `int` is a 64-bit signed integer, and `s` is always kept in
## range [0, 2^32-1] by the trailing `& 0xFFFFFFFF` masks, so
## `s * 1103515245` (max ~4.7e18) never exceeds 64-bit range and is
## computed exactly -- masking the result down to the low 32 bits with
## `& 0xFFFFFFFF` reproduces Math.imul's 32-bit truncation bit-for-bit
## (unlike JS doubles, a GDScript int never loses precision here, so no
## approximation is involved).
func seeded_pick(pool: Array, seed: int, salt: int, count: int) -> Array:
	if pool.is_empty():
		return []
	var picked: Array = []
	var used: Dictionary = {}
	var s: int = (seed + salt * 7919) & 0xFFFFFFFF
	while picked.size() < count and used.size() < pool.size():
		s = ((s * 1103515245) & 0xFFFFFFFF) + 12345
		s = s & 0xFFFFFFFF
		var idx: int = s % pool.size()
		if not used.has(idx):
			used[idx] = true
			picked.append(pool[idx])
	return picked


## Port of buildWardrobeShopPool().
func build_wardrobe_shop_pool() -> Array:
	var pool: Array = []
	for o in AvatarData.HAIR:
		pool.append({"category": "hair", "opt": o})
	for o in AvatarData.HAT:
		pool.append({"category": "hat", "opt": o})
	for o in AvatarData.OUTFIT:
		pool.append({"category": "outfit", "opt": o})

	var filtered: Array = []
	for e in pool:
		if e.opt.has("unlock") and not GameState.is_avatar_option_unlocked(e.opt, e.category):
			filtered.append(e)
	return filtered


func _find_weapon(weapon_key: String) -> Dictionary:
	for w in WEAPON_POOL:
		if w.key == weapon_key:
			return w
	return {}


## Port of buyWeapon(weaponKey).
func buy_weapon(weapon_key: String) -> void:
	var weapon := _find_weapon(weapon_key)
	if weapon.is_empty() or GameState.state.owned_weapons.get(weapon_key, false):
		return
	if GameState.state.gold < weapon.price:
		Toast.show_message("Not enough Gold.")
		return
	GameState.state.gold -= weapon.price
	GameState.state.owned_weapons[weapon_key] = true
	if not GameState.state.avatar.get("weapon"):
		GameState.state.avatar.weapon = weapon_key
	Toast.show_message("Bought %s! Equip it from the Character tab." % weapon.label)
	get_tree().call_group("refreshable", "refresh")


## Port of buyWardrobeItem(category, optKey, price).
func buy_wardrobe_item(category: String, opt_key: String, price: int) -> void:
	if GameState.state.gold < price:
		Toast.show_message("Not enough Gold.")
		return
	GameState.state.gold -= price
	GameState.state.purchased_wardrobe[category][opt_key] = true
	Toast.show_message("Purchased! Unlocked on the Character tab.")
	get_tree().call_group("refreshable", "refresh")


## Port of buyPowerUp(key, price).
func buy_power_up(key: String, price: int) -> void:
	if GameState.state.gold < price:
		Toast.show_message("Not enough Gold.")
		return
	GameState.state.gold -= price
	GameState.state.power_ups[key] = GameState.state.power_ups.get(key, 0) + 1
	var label := ""
	for p in POWERUP_SHOP:
		if p.key == key:
			label = p.label
			break
	Toast.show_message("Bought a %s! Use it from the Merge Deck." % label)
	get_tree().call_group("refreshable", "refresh")


## Port of buyShipTrim(trimKey). SHIP_TRIM itself lives on ShipData (it was
## defined in ship-data.js, not shop-data.js, in the original source) --
## this cross-autoload lookup mirrors that original cross-file reference.
func buy_ship_trim(trim_key: String) -> void:
	var trim := ShipData.find_trim(trim_key)
	if trim.is_empty() or GameState.state.owned_ship_trim.get(trim_key, false):
		return
	if GameState.state.gold < trim.price:
		Toast.show_message("Not enough Gold.")
		return
	GameState.state.gold -= trim.price
	GameState.state.owned_ship_trim[trim_key] = true
	if not GameState.state.ship_trim:
		GameState.state.ship_trim = trim_key
	Toast.show_message("Bought %s! Pick it on the Ship tab." % trim.label)
	get_tree().call_group("refreshable", "refresh")
