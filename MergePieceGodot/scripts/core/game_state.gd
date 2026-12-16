extends Node
## GameState — autoload singleton holding ALL of the game's mutable save data.
##
## Ported from js/state.js. This is a straight port of the JS module-level
## `state` object plus its save/load and small read-only query helpers.
## Nothing here renders anything — screens read `GameState.state` and call
## `get_tree().call_group("refreshable", "refresh")` (via Actions) to repaint
## themselves after a mutation, same as `renderAll()` did for the DOM.
##
## Autoload order requires ThemeData and FlagData to be registered before
## GameState (see PORTING_SPEC.md), so referencing their constants here,
## at this script's own init time, is safe.

## The single shared save-game blob. Same shape/keys as the JS `state`
## object, just snake_cased. Access as `GameState.state.gold`,
## `GameState.state["gold"]`, etc.
var state: Dictionary = _default_state()

## Module-level autoincrementing id counter (ids for inventory/fleet/
## recruitCandidates/board entries). Travels alongside `state` in the save
## file so ids assigned after a reload never collide with ids already
## sitting in saved arrays.
var item_id: int = 0

## Key the save data is filed under. The actual on-disk path adds the
## `user://` scheme and `.json` extension required by FileAccess.
const SAVE_KEY := "mergepiece_save_v1"
const SAVE_PATH := "user://%s.json" % SAVE_KEY


## Builds a fresh default state Dictionary. This is the single source of
## truth for "what a brand new save looks like" — used both for the
## initial `state` value above and by `reset_state()` for a hard reset.
func _default_state() -> Dictionary:
	# starter avatar pieces only. `build` is one of AvatarData's builds
	# (Body Type 1-8, see avatar_data.gd) — no separate skin tone, each
	# body type's art carries its own fixed tone. hair_color/eye_color are
	# hue-rotate degrees (0-360) or null for the art's original baked-in
	# color — see recolor_filter() in avatar_data.gd.
	var avatar: Dictionary = {
		"build": "type1",
		"hair": "crop",
		"hat": "bandana",
		"outfit": "vest",
		"height_scale": 1.0,
		"weapon": null,
		"hair_color": null,
		"eye_color": null,
	}

	var world_map: Dictionary = {
		# sr_home (Home Port) starts pre-explored — it's where the player's
		# journey begins, not something they need to sail to first. See
		# prepend_home_island() in worldmap_data.gd.
		"visited": {"sr_home": true},
		"selected_island_id": null, # island currently shown in the detail view
		"last_visited_island_id": "sr_home", # drives the Orders panel on the Merge Deck, and where the ship marker starts docked
		"waypoints_resolved": {}, # "fromId>toId" -> true, once that leg's event is resolved
		"order_points": {}, # islandId -> accumulated points from fulfilled orders
		"active_waypoint": null, # {edge_key, event} — waypoint currently showing its choice panel
		"pending_island_visit": null, # {section_key, island_id} — set when Explore paused on an unresolved waypoint; completed once that choice is made (see resolve_waypoint_choice() in worldmap_data.gd)
		"boss_defeated": {}, # islandId -> true once that island's mini-boss fight is won, OR (for islands with no boss) its Orders reward claimed — see claim_island_reward() in worldmap_data.gd
		"last_fight": null, # {island_id, enemy_name, enemy_hp, enemy_max_hp, party_hp, party_max_hp, log, won, reward} — most recent fight, for the results panel
		"arrival_popup": null, # islandId — drives the "here's what's rumored to be here" popup shown once on first Explore, before any Orders are fulfilled
		"story_stage": {}, # islandId -> 0-3, how many of a has_boss island's story beats have been revealed via fulfill_order()
		"ally_recruit": null, # {island_id, candidate_id} — set after winning a has_boss island's fight, while that island's ally is still waiting to be asked to join (see render_island_boss_fight() equivalent in world_map.gd)
	}

	return {
		"gold": 60,
		"renown": 0,
		"ledger": 0,
		"combat_power": 0, # permanent — banked by cashing in Legendary tiles; a flat bonus added to party damage in island boss fights (see combat_data.gd)
		"bounty": 0, # permanent — earned by claiming islands (winning their boss fight) and waypoint feats; drives bounty_level()
		"islands_ready": 0,
		"active_tab": "avatar", # Character tab — shown first on a fresh start, always reachable afterward to re-edit
		"player_name": "", # the player's own name — they're the Captain
		"crew_name": "", # name of the player's whole crew
		"ship_name": "", # name of the ship currently under construction; seeds the Fleet entry once launched
		"avatar": avatar,
		"owned_weapons": {}, # weaponKey -> true, bought from the Shop
		"purchased_wardrobe": {"hair": {}, "hat": {}, "outfit": {}}, # category -> optKey -> true, bought early from the Shop
		# roleKey -> {hair, hat, outfit} — every crew member (captain included)
		# gets their own wardrobe, picked only from whatever's unlocked
		# account-wide (see is_avatar_option_unlocked() below, shared with the
		# player's own avatar). Lazily created — see crew_wardrobe_for() in
		# crew_data.gd; absent here just means "still on starter pieces."
		"crew_wardrobe": {},
		"crew_customize_key": null, # roleKey whose wardrobe popup is open (Crew tab or Character tab), or null
		"wardrobe_subcategory": null, # 'hair'|'hat'|'outfit'|'weapon'|null — which slot's own picker popup is open, nested on top of the wardrobe popup above
		"ship_sub_tab": "parts", # 'parts' or 'flag' — which half of the Ship screen is showing
		"owned_ship_trim": {}, # trimKey -> true, bought from the Shop
		"ship_trim": null, # currently applied hull trim color, or null for none
		"flag": _filled_array(FlagData.FLAG_W * FlagData.FLAG_H, null), # row-major, index = row*FLAG_W+col, value = hex color or null
		"flag_current_color": "#1A1512",
		"board": _filled_array(ThemeData.GRID_SIZE, null), # single shared board: {id, track, class_key, tier} — GRID_SIZE is ThemeData.GRID_SIZE (80 = 8x10), mirroring theme.js's `const GRID_SIZE = THEME.gridSize`
		# permanent "best rank ever reached" per class. Crew's `captain` role is
		# the player themselves (see player_name) rather than an NPC to recruit,
		# so it starts already at Novice — every other crew role starts
		# unrecruited and is met out on the World Map. Merging Captain tiles on
		# the Merge Deck is how the player's own rank climbs from here.
		"best_ever": {"crew": {"captain": 1}, "treasure": {}, "ship": {}, "supplies": {}},
		# roleKey -> true once that Crew role has actually been recruited (met on
		# an island, then confirmed with the Recruit button) — gates which crew
		# classes can turn up from the Merge Deck's spawn button/waypoint salvage
		# at all, separate from best_ever (which tracks rank once merging starts).
		# Captain needs no encounter — that's the player themselves.
		"crew_recruited": {"captain": true},
		# roleKey -> personal Bounty, separate from state.bounty (the player's
		# own reputation). Grows from that member's own feats — ranking up on
		# the Merge Deck, and their share of the reward whenever they fight in
		# a won island boss fight — and seeds from whatever Bounty a recruit
		# already carried when found (see recruit_bounty() in combat_data.gd).
		# Feeds back into that member's attack in fights (see crew_attack()).
		"crew_bounty": {"captain": 0},
		# Magic Fruits — see fruit_data.gd for the full FRUIT_POOL (120 fruits,
		# each existing exactly once in the world) and worldmap_data.gd for how
		# they're found/offered. fruits_found is permanent and never spoiler-free
		# — once a fruit turns up it's known forever, eaten or not (see the
		# Logbook's Magic Fruits section). crew_fruit is the single source of
		# truth for both "who has a fruit" and "which fruits are already
		# claimed" (search its values) — enforces 1 fruit per member and 1
		# owner per fruit at the same time. unclaimed_fruit_ids are found fruits
		# sitting in the hold, still edible, waiting to be offered to someone.
		"fruits_found": {},
		"crew_fruit": {},
		"unclaimed_fruit_ids": [],
		"ship_build": {}, # classKey -> true once a Legendary part is installed toward the ship under construction
		"fleet": [], # {id, name, captain} completed ships
		"map_unlocked": {},
		"galley_unlocked": false,
		"world_map": world_map,
		"inventory": [], # {id, name, source} — items found on islands, sold at the Shop
		"recruit_candidates": [], # {id, name, role_key, role_label, source} — met on islands, awaiting Recruit/Dismiss on the Crew tab
		"ship_storage": {}, # "supplyKey_tier" -> count — stockpiled Supplies, spent fulfilling island Orders
		"orders_fulfilled": {}, # "islandId_orderIndex" -> true
		"power_ups": {"auto_merge": 0, "double_merge": 0}, # charges earned from waypoint choices, spent on the Merge Deck
	}


## Returns a new Array of `size` elements, all set to `value`. Used to build
## the fixed-size `flag`/`board` arrays the same way JS's
## `Array(n).fill(null)` does.
func _filled_array(size: int, value = null) -> Array:
	var arr: Array = []
	arr.resize(size)
	arr.fill(value)
	return arr


## Hard reset — rebuilds `state` (and `item_id`) completely fresh. Not
## present in the JS (there's no in-page "wipe save" action there), but
## Godot screens/tests want a single call for it; it reuses the exact same
## default-construction `_default_state()` the initial `state` value does,
## so there is one source of truth for "what a new game looks like."
func reset_state() -> void:
	state = _default_state()
	item_id = 0


# ---------------- Save / Load ----------------
# Manual save (Save button in the header) rather than autosave — the whole
# `state` dictionary is JSON-safe as-is (plain dictionaries/arrays/
# primitives throughout), so it's saved wholesale rather than field by
# field; that also means new state fields added later are covered for
# free. `item_id` travels alongside it so ids assigned after a reload
# never collide with ids already sitting in saved arrays (inventory,
# fleet, recruit_candidates, board).

## Writes `state` + `item_id` to `user://mergepiece_save_v1.json` as JSON.
func save_game() -> void:
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		Toast.show_message("Could not save — your browser may be blocking local storage.")
		return
	file.store_string(JSON.stringify({"state": state, "item_id": item_id}))
	file.close()
	Toast.show_message("Game saved!")


## Reads the save file back and, on success, runs the same back-compat
## migration patches `loadGame()` in state.js performed, so an older-shaped
## save never crashes a newer build. On any failure (missing file, bad
## JSON, unexpected shape) this silently leaves the fresh default `state`
## already in place, matching the JS catch-and-ignore behavior.
func load_game() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		return
	var raw := file.get_as_text()
	file.close()
	if raw.is_empty():
		return

	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY or not parsed.has("state"):
		return # Corrupted save — fall back to the fresh default state above.

	state = parsed["state"]
	item_id = int(parsed.get("item_id", 0))
	_apply_load_migrations()


## The board shrank from 12x12 to 8x10 (state.js fitBoardToGrid). An old
## save keeps its tiles packed from the top-left, highest tier first; past
## GRID_SIZE tiles, the lowest-tier extras are dropped.
func _fit_board_to_grid(board) -> Array:
	if board is Array and board.size() == ThemeData.GRID_SIZE:
		return board
	var tiles: Array = []
	if board is Array:
		for t in board:
			if t != null:
				tiles.append(t)
	tiles.sort_custom(func(a, b): return int(a.get("tier", 0)) > int(b.get("tier", 0)))
	var fitted := _filled_array(ThemeData.GRID_SIZE, null)
	for i in range(mini(tiles.size(), ThemeData.GRID_SIZE)):
		fitted[i] = tiles[i]
	return fitted


## Treats a value the way JS's `!value` truthiness check would: only
## missing/null, `false`, `0`/`0.0` and `""` are "falsy" here — unlike JS,
## an empty Dictionary/Array is still truthy, so this must NOT special-case
## those (matches that `{}`/`[]` are truthy in JS).
func _is_falsy(value) -> bool:
	if value == null:
		return true
	match typeof(value):
		TYPE_BOOL:
			return value == false
		TYPE_INT, TYPE_FLOAT:
			return value == 0
		TYPE_STRING:
			return value == ""
		_:
			return false


## Back-compat patches for saves written by older versions of the game.
## Each line below is a direct, snake_cased translation of one
## `if(!state.x) state.x = ...` / `if(state.x===undefined) ...` line from
## `loadGame()` in state.js, kept in the same order.
func _apply_load_migrations() -> void:
	# Defensive guards only — these two have existed since the very first
	# save shape, but GDScript (unlike JS) errors on indexing into null.
	if not (state.get("avatar") is Dictionary):
		state["avatar"] = {}
	if not (state.get("world_map") is Dictionary):
		state["world_map"] = {}
	state["board"] = _fit_board_to_grid(state.get("board"))

	if _is_falsy(state.get("crew_recruited")): # saves from before this field existed
		state["crew_recruited"] = {"captain": true}
	if _is_falsy(state.get("combat_power")):
		state["combat_power"] = 0
	if _is_falsy(state.get("crew_bounty")):
		state["crew_bounty"] = {"captain": 0}
	if _is_falsy(state.get("crew_wardrobe")):
		state["crew_wardrobe"] = {}
	if not state.has("crew_customize_key"):
		state["crew_customize_key"] = null
	if not state.has("wardrobe_subcategory"):
		state["wardrobe_subcategory"] = null
	if not state["avatar"].has("hair_color"):
		state["avatar"]["hair_color"] = null
	if not state["avatar"].has("eye_color"):
		state["avatar"]["eye_color"] = null
	# saves from before the Body Type art rework (old keys: slight/lean/sturdy/broad)
	# NOTE: assumes avatar_data.gd exposes its builds list as `AvatarData.BUILDS`
	# (an Array[Dictionary] with a "key" field each), mirroring how ThemeData
	# flattens THEME.tracks to `ThemeData.TRACKS`. Adjust this one line if the
	# actual avatar_data.gd autoload names that constant differently.
	var builds: Array = AvatarData.BUILDS
	var build_known := false
	for b in builds:
		if b.get("key") == state["avatar"].get("build"):
			build_known = true
			break
	if not build_known:
		state["avatar"]["build"] = "type1"
	if state["avatar"].has("skin"): # Skin Tone picker removed — body art now carries its own fixed tone
		state["avatar"].erase("skin")
	if _is_falsy(state.get("bounty")):
		state["bounty"] = 0
	if _is_falsy(state["world_map"].get("boss_defeated")):
		state["world_map"]["boss_defeated"] = {}
	var visited: Dictionary = state["world_map"].get("visited", {})
	if _is_falsy(visited.get("sr_home")): # saves from before Home Port existed
		visited["sr_home"] = true
	state["world_map"]["visited"] = visited
	if _is_falsy(state["world_map"].get("last_visited_island_id")):
		state["world_map"]["last_visited_island_id"] = "sr_home"
	if not state["world_map"].has("last_fight"):
		state["world_map"]["last_fight"] = null
	if not state["world_map"].has("pending_island_visit"):
		state["world_map"]["pending_island_visit"] = null
	if not state["world_map"].has("arrival_popup"):
		state["world_map"]["arrival_popup"] = null
	if _is_falsy(state["world_map"].get("story_stage")):
		state["world_map"]["story_stage"] = {}
	if not state["world_map"].has("ally_recruit"):
		state["world_map"]["ally_recruit"] = null
	if _is_falsy(state.get("fruits_found")):
		state["fruits_found"] = {}
	if _is_falsy(state.get("crew_fruit")):
		state["crew_fruit"] = {}
	if _is_falsy(state.get("unclaimed_fruit_ids")):
		state["unclaimed_fruit_ids"] = []


# ---------------- Helpers ----------------

## Forwards to the Toast autoload — GameState owns no UI of its own. Mirrors
## the JS global `toast(msg, ms)` so call sites read the same either way.
func toast(msg: String, ms: float = 2.4) -> void:
	Toast.show_message(msg, ms)


## Comma-grouped number formatting for integers, e.g. `fmt(12345)` ->
## `"12,345"`. Stands in for JS's `n.toLocaleString()` (GDScript has no
## built-in locale formatter).
func fmt(n) -> String:
	var whole: int = int(round(n)) if typeof(n) == TYPE_FLOAT else int(n)
	var negative := whole < 0
	if negative:
		whole = -whole
	var digits := str(whole)
	var grouped := ""
	var count := 0
	for i in range(digits.length() - 1, -1, -1):
		grouped = digits[i] + grouped
		count += 1
		if count % 3 == 0 and i != 0:
			grouped = "," + grouped
	return ("-" + grouped) if negative else grouped


## Indices of every empty slot on the shared board.
func empty_slots() -> Array:
	var result: Array = []
	var board: Array = state["board"]
	for i in range(board.size()):
		if board[i] == null:
			result.append(i)
	return result


## How many tiles of the given track+tier are on the board, any class.
func count_any_tier(track, tier) -> int:
	var count := 0
	for it in state["board"]:
		if it != null and it["track"] == track and it["tier"] == tier:
			count += 1
	return count


## How many tiles of the exact track+class+tier are on the board.
func count_class_tier_on_board(track, class_key, tier) -> int:
	var count := 0
	for it in state["board"]:
		if it != null and it["track"] == track and it["class_key"] == class_key and it["tier"] == tier:
			count += 1
	return count


## Highest rank ever reached for one class of one track, or 0 if never.
func best_ever_tier(track, class_key) -> int:
	var track_best: Dictionary = state["best_ever"].get(track, {})
	return track_best.get(class_key, 0)


## Highest rank ever reached across every class of a track, or 0 if none.
func best_ever_any_tier(track) -> int:
	var track_best: Dictionary = state["best_ever"].get(track, {})
	var max_tier := 0
	for t in track_best.values():
		if t > max_tier:
			max_tier = t
	return max_tier


## Crew classes eligible to turn up from a free spawn/salvage — only ones
## actually recruited (met on an island, then confirmed). Captain is
## always in the pool, so this is never empty.
func unlocked_crew_classes() -> Array:
	var all_classes: Array = ThemeData.TRACKS["crew"]["classes"]
	var recruited: Dictionary = state["crew_recruited"]
	var classes: Array = all_classes.filter(func(c): return bool(recruited.get(c["key"], false)))
	return classes if classes.size() > 0 else all_classes


## roleKey of whoever ate this fruit, or null if it's still unclaimed —
## state.crew_fruit is the single source of truth, this just searches it.
func fruit_owner(fruit_key):
	var crew_fruit: Dictionary = state["crew_fruit"]
	for role_key in crew_fruit.keys():
		if crew_fruit[role_key] == fruit_key:
			return role_key
	return null


## Whether an avatar/wardrobe option is available to equip: unconditionally
## unlocked options pass, previously-purchased wardrobe pieces pass, and
## everything else defers to the option's own `unlock.check` Callable.
func is_avatar_option_unlocked(opt: Dictionary, category = null) -> bool:
	if not opt.has("unlock") or opt["unlock"] == null:
		return true
	if category != null:
		var purchased: Dictionary = state["purchased_wardrobe"].get(category, {})
		if purchased.get(opt["key"], false):
			return true
	var unlock: Dictionary = opt["unlock"]
	return unlock["check"].call()


## Finds the first board tile matching track+class+tier and removes it
## (sets that slot to null). Returns true if one was found and consumed.
func find_and_consume_class_tier(track, class_key, tier) -> bool:
	var board: Array = state["board"]
	for i in range(board.size()):
		var it = board[i]
		if it != null and it["track"] == track and it["class_key"] == class_key and it["tier"] == tier:
			board[i] = null
			return true
	return false
