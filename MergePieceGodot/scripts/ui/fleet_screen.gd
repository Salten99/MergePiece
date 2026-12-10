extends Control
## FleetScreen — ported from renderFleet() in js/render-fleet-home.js.
##
## INERT/LOCKED PER SPEC: Main's tab bar keeps the Fleet tab disabled right
## now (see PORTING_SPEC.md source-map row for render-fleet-home.js — "inert/
## locked per spec"). It is built here as a fully working screen anyway, per
## the explicit porting-spec instruction to carry over currently-unreachable
## features as-is rather than dropping them, so it works correctly the
## moment something (a later design pass, or manual testing) reaches it.
##
## Lists `GameState.state.fleet` — completed ships built via
## `Actions.launch_ship()` on the Ship screen, each a Dictionary shaped
## `{id, name, captain}` (see actions.gd `launch_ship()`). Lets the player
## rename a ship and assign it a captain.
##
## CAPTAIN-ASSIGNMENT MECHANISM (ported faithfully from the source): the JS
## `<select>` has no dedicated action function — its `onchange` handler sets
## `ship.captain = e.target.value || null` directly on the fleet entry, then
## relies on the browser's own redraw-on-next-render (nothing re-renders
## immediately after this one mutation in the original). This script mirrors
## that exactly: it mutates `GameState.state.fleet[i]["captain"]` directly
## (ship Dictionaries live inside the array by reference, so this edits the
## real entry) and then calls `get_tree().call_group("refreshable", "refresh")`
## itself, since there's no `Actions` function to do that for us.
##
## The option list is NOT built from `GameState.state.crew_recruited` the
## way a first guess might suggest — the source instead lists every Crew
## class with `bestEverTier('crew', c.key) > 0` (i.e. has reached at least
## Tier 1 ever), labeled with that class's current rank name
## (`tierName('crew', c.key, best)`). In practice a class can't reach any
## tier without being recruited first, but the actual gating check the
## source performs is the rank, not the recruited flag — ported as such.
##
## The ship-name field is a free-text rename (`ship.name`), also mutated
## directly with no dedicated action and no immediate re-render in the
## source (`input.oninput = (e)=>{ ship.name = e.target.value; }`) — ported
## the same way here so the LineEdit never loses focus mid-type.

@onready var _sub_label: Label = %SubLabel
@onready var _empty_state: Control = %EmptyState
@onready var _fleet_grid: GridContainer = %FleetGrid


func _ready() -> void:
	add_to_group("refreshable")
	refresh.call_deferred()


func refresh() -> void:
	var fleet: Array = GameState.state.fleet

	# `${state.fleet.length} ship${length===1?'':'s'} launched...`
	var ship_word: String = "ship" if fleet.size() == 1 else "ships"
	_sub_label.text = "%d %s launched. Finish all 10 parts on the Ship tab to add another." % [fleet.size(), ship_word]

	_empty_state.visible = fleet.is_empty()
	_fleet_grid.visible = not fleet.is_empty()

	for child in _fleet_grid.get_children():
		child.queue_free()

	if fleet.is_empty():
		return

	for ship in fleet:
		_fleet_grid.add_child(_build_ship_card(ship))


## One `.hb-card.filled` — a renameable name field plus a captain picker.
func _build_ship_card(ship: Dictionary) -> Control:
	var card := PanelContainer.new()

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	card.add_child(box)

	var name_edit := LineEdit.new()
	name_edit.text = ship.name
	name_edit.placeholder_text = "Name this ship"
	# Direct mutation, no refresh — matches the JS `oninput` handler exactly.
	name_edit.text_changed.connect(func(new_text: String): ship["name"] = new_text)
	box.add_child(name_edit)

	var captain_select := OptionButton.new()
	_populate_captain_select(captain_select, ship)
	captain_select.item_selected.connect(func(index: int): _on_captain_selected(index, captain_select, ship))
	box.add_child(captain_select)

	return card


## Builds the "No captain assigned" + one-entry-per-eligible-crew-class list,
## mirroring the JS `<select>` construction in renderFleet() exactly
## (including which classes qualify — see class doc comment above).
func _populate_captain_select(option: OptionButton, ship: Dictionary) -> void:
	option.clear()
	option.add_item("No captain assigned")
	option.set_item_metadata(0, "")
	var selected_idx := 0

	var crew_classes: Array = ThemeData.TRACKS.crew.classes
	for c in crew_classes:
		var best: int = GameState.best_ever_tier("crew", c.key)
		if best > 0:
			var idx: int = option.item_count
			option.add_item(ThemeData.tier_name("crew", c.key, best))
			option.set_item_metadata(idx, c.key)
			if ship.get("captain") == c.key:
				selected_idx = idx

	option.select(selected_idx)


func _on_captain_selected(index: int, option: OptionButton, ship: Dictionary) -> void:
	var role_key = option.get_item_metadata(index)
	ship["captain"] = (role_key if role_key != "" else null)
	get_tree().call_group("refreshable", "refresh")
