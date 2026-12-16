extends Control
## MergeBoard — the Merge Deck tab. Ported from renderMergeBoard() in
## js/render-merge.js.
##
## INPUT MODEL CHANGE (see PORTING_SPEC.md "UI interaction changes"): the
## HTML prototype used HTML5 pointer drag-and-drop (`onpointerdown` on a
## tile started a drag; `onItemDragEnd` resolved whatever slot the pointer
## was released over). That whole raw-pointer plumbing does NOT exist here
## — on a phone it becomes **tap-to-select, tap-to-target** instead, which
## is deliberately different from the original prototype, not an
## oversight: tapping an occupied tile selects it (gold highlight border);
## tapping the SAME tile again deselects it; tapping a second tile either
## merges the two (same track+class+tier, not maxed — handled by
## Actions.attempt_merge via Actions.move_or_merge) or moves the first tile
## into it (if empty), and tapping an invalid target just shows that
## tile's name/tier as a toast and clears the selection, matching the JS
## prototype's own "tap for info" fallback. All the actual decision logic
## (`isValidDropTarget`→`is_valid_target`, `attemptMerge`→`attempt_merge`)
## ports unchanged from actions.gd — only how a target gets chosen changes.
##
## SCOPE NOTE: js/render-merge.js also built a "quick-access Orders" panel
## (renderMergeDeckOrders(), following state.worldMap.lastVisitedIslandId)
## and a "Recruits Waiting" panel (renderRecruitCandidates()) alongside the
## board. Both are out of scope for this file per the porting task's build
## requirements (grid + spawn row + power-ups + cash-in only) — they pull
## in WorldmapData island/order state and the recruit-candidate flow, which
## belong with the World Map / Crew screens instead. Nothing here precludes
## adding them to this scene later.

const TRACK_ORDER := ["crew", "treasure", "ship", "supplies"]

@onready var _grid: GridContainer = %BoardGrid
@onready var _auto_merge_button: Button = %AutoMergeButton
@onready var _double_merge_label: Label = %DoubleMergeLabel
@onready var _legendary_ship_label: Label = %LegendaryShipLabel
@onready var _ledger_label: Label = %LedgerLabel
@onready var _combat_power_label: Label = %CombatPowerLabel
@onready var _bounty_label: Label = %BountyLabel

## track key -> its spawn Button, built once in _ready().
var _spawn_buttons: Dictionary = {}

## track key -> its MergeTile instance, index == board index. Built once in
## _ready() (board size never changes — ThemeData.GRID_SIZE is fixed).
var _tiles: Array = []

## UI-only tap-to-select state (never written to GameState.state — mirrors
## how the JS prototype's `dragState` was UI-only too). -1 means nothing
## selected.
var selected_idx: int = -1

const MergeTileScene := preload("res://scenes/components/MergeTile.tscn")


func _ready() -> void:
	add_to_group("refreshable")
	_wire_spawn_buttons()
	_auto_merge_button.pressed.connect(_on_auto_merge_pressed)
	# Deferred: this screen was just add_child()'d by Main's lazy screen
	# loader, so Godot is still finishing its entry into the tree here.
	# _build_grid() alone adds 80 MergeTile children -- doing that
	# synchronously inside _ready() can hit "Parent node is busy setting up
	# children". One-frame defer (queued in order) sidesteps it.
	_build_grid.call_deferred()
	refresh.call_deferred()


func _build_grid() -> void:
	_grid.columns = ThemeData.GRID_COLS
	for i in range(ThemeData.GRID_SIZE):
		var tile := MergeTileScene.instantiate()
		tile.idx = i
		tile.tile_tapped.connect(_on_tile_tapped)
		tile.cash_in_requested.connect(_on_cash_in_requested)
		_grid.add_child(tile)
		_tiles.append(tile)


## One spawn button per track, labeled `"<spawn_label> <label>"` exactly
## like the JS `${cfg.spawnLabel} ${cfg.label}` text, each calling
## Actions.spawn(track) on press.
func _wire_spawn_buttons() -> void:
	_spawn_buttons = {
		"crew": %SpawnCrewButton,
		"treasure": %SpawnTreasureButton,
		"ship": %SpawnShipButton,
		"supplies": %SpawnSuppliesButton,
	}
	for track in TRACK_ORDER:
		var cfg: Dictionary = ThemeData.TRACKS[track]
		var btn: Button = _spawn_buttons[track]
		btn.text = "%s %s" % [cfg.spawn_label, cfg.label]
		# `track` is captured by value in GDScript lambdas (loop variable is
		# rebound each iteration), so each button closes over its own key.
		btn.pressed.connect(func(): Actions.spawn(track))


## Tap-to-select / tap-to-target, per the header comment above.
func _on_tile_tapped(idx: int) -> void:
	var board: Array = GameState.state.board
	if selected_idx == -1:
		if idx >= 0 and idx < board.size() and board[idx] != null:
			selected_idx = idx
			_tiles[idx].set_selected(true)
		return

	if selected_idx == idx:
		_tiles[idx].set_selected(false)
		selected_idx = -1
		return

	if Actions.is_valid_target(selected_idx, idx):
		# Actions.move_or_merge() mutates GameState.state and then calls
		# get_tree().call_group("refreshable", "refresh") itself, which
		# runs refresh() below synchronously before this returns — that
		# already redraws every tile and clears selected_idx, so there is
		# nothing left to do on this path.
		Actions.move_or_merge(selected_idx, idx)
	else:
		# Not a valid target: matches the JS prototype's "tap shows info"
		# fallback instead of silently doing nothing.
		var item = board[idx]
		if item != null:
			Toast.show_message("%s (Tier %d)" % [ThemeData.tier_name(item.track, item.class_key, item.tier), item.tier])
		_tiles[selected_idx].set_selected(false)
		selected_idx = -1


func _on_cash_in_requested(idx: int) -> void:
	Actions.cash_in_tile(idx)


func _on_auto_merge_pressed() -> void:
	Actions.use_auto_merge()


## Re-reads GameState.state and redraws every tile, the spawn row, the
## power-up row, and the hint stats. Called directly from _ready() and by
## every screen's "refreshable" group broadcast (see Actions).
func refresh() -> void:
	var board: Array = GameState.state.board
	for i in range(_tiles.size()):
		var item = board[i] if i < board.size() else null
		_tiles[i].set_item(item)

	# Selection is intentionally cleared on every full refresh rather than
	# carried across it. Actions.move_or_merge()/attempt_merge()/
	# cash_in_tile() already trigger this exact refresh() right after they
	# clear the relevant tile(s), so the common selection-ending paths are
	# already covered; every OTHER state-mutating action elsewhere in the
	# game (spawning, buying a power-up, offering a fruit, fulfilling an
	# order, etc.) has no reason to want a Merge Deck tile to stay
	# "selected" across its own refresh. Always starting refresh() from a
	# clean, fully-deselected state is simpler and safer than threading
	# "is this selection still valid" checks through every unrelated
	# mutation — the tradeoff is that a hypothetical future action which
	# genuinely wanted to preserve the player's in-progress selection
	# across an unrelated refresh would need special-casing here.
	selected_idx = -1
	for tile in _tiles:
		tile.set_selected(false)

	var full: bool = GameState.empty_slots().is_empty()
	for track in TRACK_ORDER:
		_spawn_buttons[track].disabled = full

	var power_ups: Dictionary = GameState.state.power_ups
	var auto_count: int = power_ups.get("auto_merge", 0)
	var double_count: int = power_ups.get("double_merge", 0)
	_auto_merge_button.disabled = auto_count <= 0
	_auto_merge_button.text = "⚡ Use Auto-Merge (%d)" % auto_count
	_double_merge_label.text = "✨ Double Merge ×%d" % double_count

	_legendary_ship_label.text = "Legendary Ship parts ready to install: %d" % GameState.count_any_tier("ship", 8)
	_ledger_label.text = "Ledger Pages recovered: %d" % int(GameState.state.get("ledger", 0))
	_combat_power_label.text = "⚔ Combat Power: %d" % int(GameState.state.get("combat_power", 0))
	var bounty: int = int(GameState.state.get("bounty", 0))
	var bounty_text := "💰 Bounty: %s" % GameState.fmt(bounty)
	if bounty > 0:
		bounty_text += " — %s" % ThemeData.bounty_level()
	_bounty_label.text = bounty_text
