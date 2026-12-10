extends Node

## Autoload `Actions` — ported from js/actions.js.
##
## Every function here mutates `GameState.state` and then asks every screen
## to redraw itself via the "refreshable" group, mirroring the JS pattern of
## mutating the global `state` object and calling `renderAll()`.
##
## INPUT MODEL CHANGE (see PORTING_SPEC.md "UI interaction changes"):
## The original Merge Deck used HTML5 pointer drag-and-drop
## (`dragState`, `beginItemDrag`, `onItemDragMove`, `onItemDragEnd` in
## actions.js). That raw pointer-event plumbing is NOT ported here — on
## phones it becomes tap-to-select / tap-to-target instead (implemented in
## `merge_board.gd`, which tracks which tile is currently selected as
## UI-only state, the same way `dragState` was UI-only and never touched
## `state`). What DOES port unchanged is the actual decision logic those
## drag handlers deferred to:
##   - `is_valid_target(from_idx, to_idx)` <- `isValidDropTarget()`
##   - `move_or_merge(from_idx, to_idx)`   <- the "drop landed" branch of
##     `onItemDragEnd()` (empty slot -> move the tile; occupied slot -> merge)
## `merge_board.gd` calls these two once a second tap lands, instead of a
## `pointerup` handler calling them once a drag ends.

const MAX_TIER := 8 # Legendary — nothing merges above this

const FRUIT_ACCEPT_CHANCE := 0.7


# ---------------- Spawn ----------------

func spawn(track: String) -> void:
	var cfg : Dictionary = ThemeData.TRACKS[track]
	var free := _empty_slots()
	if free.is_empty():
		Toast.show_message("Board full — merge some items first.")
		return
	var idx : int = free[randi() % free.size()]
	# Crew is restricted to roles actually recruited — meeting them on an
	# island is a hard prerequisite, not just a shortcut, so an unrecruited
	# role can never turn up here even by luck.
	var class_pool : Array = GameState.unlocked_crew_classes() if track == "crew" else cfg.classes
	var random_class : Dictionary = class_pool[randi() % class_pool.size()]
	GameState.item_id += 1
	GameState.state.board[idx] = {
		"id": GameState.item_id,
		"track": track,
		"class_key": random_class.key,
		"tier": 1,
	}
	get_tree().call_group("refreshable", "refresh")


# ---------------- Cash In ----------------

# Ship (future ships always need parts again) and Supplies (storeSupply
# accepts any tier) already have a real sink for their Legendary tiles.
# Crew and Treasure don't — a maxed tile would just sit on the board
# forever — so those two can be retired here instead.
func can_cash_in(item) -> bool:
	return item != null and item.tier >= MAX_TIER and (item.track == "crew" or item.track == "treasure")


func cash_in_tile(idx: int) -> void:
	var item = GameState.state.board[idx]
	if not can_cash_in(item):
		return
	var item_name := _tier_name(item.track, item.class_key, item.tier)
	GameState.state.board[idx] = null
	GameState.state.gold += 30
	GameState.state.renown += 15
	GameState.state.combat_power = GameState.state.get("combat_power", 0) + 1
	Toast.show_message(
		"Cashed in %s — +1 ⚔ Combat Power, +30g, +15R. Boosts damage in island boss fights." % item_name,
		3.8
	)
	get_tree().call_group("refreshable", "refresh")


# ---------------- Merge Deck targeting (decision logic only) ----------------

# Dragging/tapping one tile onto another merges them (same rules
# attempt_merge() always enforced); targeting an empty square just
# repositions it — the board has no other reason to care WHERE on it a tile
# sits, so any open square is a valid destination. Cash In lives on a small
# button drawn directly on a maxed-out tile (see merge_board.gd) instead of
# a separate click-to-select step.
func is_valid_target(from_idx: int, to_idx: int) -> bool:
	if from_idx == to_idx:
		return false
	var a = GameState.state.board[from_idx]
	var b = GameState.state.board[to_idx]
	if a == null:
		return false
	if b == null:
		return true # any open square is fair game
	return b.track == a.track and b.class_key == a.class_key and b.tier == a.tier and a.tier < MAX_TIER


# What happens once a valid move/merge target has been chosen (the
# tap-to-target equivalent of a successful `onItemDragEnd` drop).
func move_or_merge(from_idx: int, to_idx: int) -> void:
	if not is_valid_target(from_idx, to_idx):
		return
	if GameState.state.board[to_idx] == null:
		GameState.state.board[to_idx] = GameState.state.board[from_idx]
		GameState.state.board[from_idx] = null
		get_tree().call_group("refreshable", "refresh")
	else:
		attempt_merge(from_idx, to_idx) # handles its own toast + refresh


func attempt_merge(i1: int, i2: int) -> void:
	var item = GameState.state.board[i1]
	var track : String = item.track
	var class_key : String = item.class_key
	var tier : int = item.tier
	if tier >= MAX_TIER:
		return # defensive — callers should never reach a maxed tile here

	GameState.state.board[i1] = null
	var new_tier : int = tier + 1
	var gold_gain : int = new_tier * 5
	var renown_gain : int = new_tier * 3
	GameState.state.gold += gold_gain
	GameState.state.renown += renown_gain

	# Reaching Legendary (tier 8) on a class for the first time ever earns an
	# unrevealed Island — the sustainable, merge-native replacement for the
	# never-built raids/treasure-hunts mechanic. With 40 classes across the
	# 4 tracks all capable of this, it comfortably outpaces the handful of
	# Home Island landmarks that actually cost an Island to unlock.
	var earned_island := false
	if new_tier > _best_ever_tier(track, class_key):
		GameState.state.best_ever[track][class_key] = new_tier
		if new_tier == 8:
			GameState.state.islands_ready += 1
			earned_island = true
		# Ranking up is a feat in its own right for a Crew member — including
		# the player's own Captain rank — separate from whatever they've
		# earned fighting (see fight_island_boss() in combat_data.gd).
		if track == "crew":
			GameState.state.crew_bounty[class_key] = GameState.state.crew_bounty.get(class_key, 0) + new_tier * 50

	var new_name := _tier_name(track, class_key, new_tier)
	var island_note := " · 🏝️ Unrevealed Island earned!" if earned_island else ""

	if track == "treasure" and class_key == "ledger_pages" and new_tier == 8:
		# Ledger Pages hitting Legendary are special-cased: the tile is NOT
		# consumed like every other merge result — it stays on the board as
		# the physical token behind the permanent Ledger count, which just
		# increments alongside it.
		GameState.item_id += 1
		GameState.state.board[i2] = {"id": GameState.item_id, "track": track, "class_key": class_key, "tier": new_tier}
		GameState.state.ledger += 1
		Toast.show_message("%s recovered! (%d total) +%dR%s" % [new_name, GameState.state.ledger, renown_gain, island_note])
	else:
		GameState.item_id += 1
		GameState.state.board[i2] = {"id": GameState.item_id, "track": track, "class_key": class_key, "tier": new_tier}
		var msg := "Merged into %s · +%dg +%dR%s" % [new_name, gold_gain, renown_gain, island_note]

		if GameState.state.power_ups.get("double_merge", 0) > 0:
			var free := _empty_slots()
			if free.size() > 0:
				var extra_idx : int = free[randi() % free.size()]
				GameState.item_id += 1
				GameState.state.board[extra_idx] = {"id": GameState.item_id, "track": track, "class_key": class_key, "tier": new_tier}
				GameState.state.power_ups.double_merge -= 1
				msg += " · ✨ Double Merge! Got 2 for the price of 1."
		Toast.show_message(msg)

	get_tree().call_group("refreshable", "refresh")


func use_auto_merge() -> void:
	if GameState.state.power_ups.get("auto_merge", 0) <= 0:
		return
	var board : Array = GameState.state.board
	for i in range(board.size()):
		var a = board[i]
		if a == null:
			continue
		for j in range(i + 1, board.size()):
			var b = board[j]
			if b != null and b.track == a.track and b.class_key == a.class_key and b.tier == a.tier and a.tier < MAX_TIER:
				GameState.state.power_ups.auto_merge -= 1
				attempt_merge(i, j) # handles its own toast + refresh
				return
	Toast.show_message("No matching pair on the Merge Deck to auto-merge right now.")


# ---------------- Ship ----------------

func install_ship_part(class_key: String) -> void:
	if not _find_and_consume_class_tier("ship", class_key, 8):
		Toast.show_message("No Legendary part of that kind on the deck yet.")
		return
	GameState.state.ship_build[class_key] = true
	var label : String = class_key
	for c in ThemeData.TRACKS.ship.classes:
		if c.key == class_key:
			label = c.label
			break
	Toast.show_message("%s installed!" % label)
	get_tree().call_group("refreshable", "refresh")


func launch_ship() -> void:
	var ship_number : int = GameState.state.fleet.size() + 1
	var ship_name : String = GameState.state.ship_name.strip_edges()
	if ship_name == "":
		ship_name = "Fleet Ship #%d" % ship_number
	GameState.item_id += 1
	GameState.state.fleet.append({"id": GameState.item_id, "name": ship_name, "captain": null})
	GameState.state.ship_name = "" # next ship under construction starts unnamed
	for c in ThemeData.TRACKS.ship.classes:
		GameState.state.ship_build[c.key] = false
	Toast.show_message("A new ship joins your fleet — the Fleet tab unlocks later in the game!", 3.4)
	get_tree().call_group("refreshable", "refresh")


# ---------------- Home Island ----------------

func try_unlock_node(node: Dictionary) -> void:
	if node.get("needs_island", false) and GameState.state.islands_ready < 1:
		Toast.show_message("Need an unrevealed Island — reach Legendary (Tier 8) on any Merge Deck class to earn one.")
		return
	if node.get("needs_island", false):
		GameState.state.islands_ready -= 1
	GameState.state.map_unlocked[node.id] = true
	if node.get("unlock") == "galley":
		GameState.state.galley_unlocked = true
	Toast.show_message("%s unlocked! %s" % [node.name, node.flavor], 3.2)
	get_tree().call_group("refreshable", "refresh")


# ---------------- Inventory ----------------

func sell_item(item_id: int) -> void:
	var inventory : Array = GameState.state.inventory
	var idx := -1
	for i in range(inventory.size()):
		if inventory[i].id == item_id:
			idx = i
			break
	if idx < 0:
		return
	var entry = inventory[idx]
	inventory.remove_at(idx)
	GameState.state.gold += entry.value
	Toast.show_message("Sold %s for %dg." % [entry.name, entry.value])
	get_tree().call_group("refreshable", "refresh")


func sell_all_items() -> void:
	if GameState.state.inventory.is_empty():
		return
	var total := 0
	for entry in GameState.state.inventory:
		total += entry.value
	var count : int = GameState.state.inventory.size()
	GameState.state.gold += total
	GameState.state.inventory = []
	var suffix := "" if count == 1 else "s"
	Toast.show_message("Sold %d item%s for %dg." % [count, suffix, total])
	get_tree().call_group("refreshable", "refresh")


# ---------------- Magic Fruits ----------------

# Offering a found-but-uneaten Magic Fruit to a specific crew member — they
# might refuse (see FRUIT_ACCEPT_CHANCE). A refusal costs nothing: the fruit
# stays in state.unclaimed_fruit_ids, still edible, offerable to anyone else
# (or the same person again) anytime.
func offer_fruit_to_crew(fruit_key: String, role_key: String) -> void:
	if not GameState.state.unclaimed_fruit_ids.has(fruit_key):
		return
	if GameState.state.crew_fruit.get(role_key, null):
		Toast.show_message("They already carry a Magic Fruit — only one per person.")
		return
	var fruit : Dictionary = FruitData.fruit_by_key(fruit_key)
	var role_label : String = role_key
	for c in ThemeData.TRACKS.crew.classes:
		if c.key == role_key:
			role_label = c.label
			break
	if randf() < FRUIT_ACCEPT_CHANCE:
		GameState.state.crew_fruit[role_key] = fruit_key
		GameState.state.unclaimed_fruit_ids.erase(fruit_key)
		Toast.show_message("%s eats the %s! %s" % [role_label, fruit.name, fruit.power], 4.6)
	else:
		Toast.show_message(
			"%s takes one look at the %s and refuses — not everyone trusts what a Magic Fruit does to you. Offer it to someone else, or try again later." % [role_label, fruit.name],
			4.6
		)
	get_tree().call_group("refreshable", "refresh")


# ---------------- Internal helpers ----------------
# Small, pure board/state queries mirroring the free functions state.js kept
# alongside `state` itself (emptySlots, bestEverTier, findAndConsumeClassTier).
# Kept local to Actions since this port only owns actions.js; game_state.gd
# is free to grow its own copies (or re-expose these) when it lands — nothing
# here depends on GameState providing them.

func _empty_slots() -> Array:
	var result := []
	var board : Array = GameState.state.board
	for i in range(board.size()):
		if board[i] == null:
			result.append(i)
	return result


func _best_ever_tier(track: String, class_key: String) -> int:
	return GameState.state.best_ever[track].get(class_key, 0)


func _find_and_consume_class_tier(track: String, class_key: String, tier: int) -> bool:
	var board : Array = GameState.state.board
	for i in range(board.size()):
		var it = board[i]
		if it != null and it.track == track and it.class_key == class_key and it.tier == tier:
			board[i] = null
			return true
	return false


# Local port of tierName()/classRankLabel() from items-data.js — swap for
# ItemsData.tier_name() once items_data.gd exists; kept here so Actions
# works standalone in the meantime. Classes with their own `items` list
# (currently just Supplies) return that tier's flavor name directly;
# everything else falls back to "<rank prefix> <label>".
func _tier_name(track: String, class_key: String, tier: int) -> String:
	var cls : Dictionary = {}
	for c in ThemeData.TRACKS[track].classes:
		if c.key == class_key:
			cls = c
			break
	if cls.has("items"):
		return cls.items[tier - 1]
	return "%s %s" % [ThemeData.TRACKS[track].rank_prefixes[tier - 1], cls.label]
