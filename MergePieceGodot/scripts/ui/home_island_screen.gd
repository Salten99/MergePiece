extends Control
## HomeIslandScreen — ported from renderHomeIsland() in js/render-fleet-home.js.
##
## INERT/LOCKED PER SPEC: same situation as FleetScreen — Main's tab bar
## keeps the Home Island tab disabled for now, but per the porting spec's
## "carry over inert features as-is" instruction this is built as a real,
## working screen so it's correct the moment the tab unlocks.
##
## Shows `ThemeData.MAP_NODES` (the Home Island landmark list) two ways,
## exactly like the source:
##   1. An "island plot" — a loose scatter of dots/labels, one per already-
##      unlocked node, positioned with the same pseudo-random percentage
##      formula the JS used (`(i*37+14)%80+8`, `(i*53+22)%62+14`) so a
##      freshly-unlocked landmark lands in a visually consistent spot.
##   2. A "Chart the Sea" list of EVERY node (locked or not) with a seal
##      (checkmark / "!" / lock) and name/requirement/flavor text.
##
## Tapping an unlocked node's seal does nothing (there's nothing further to
## do with it). Tapping a locked node's seal — whether it currently looks
## "available" or "locked" — always calls `Actions.try_unlock_node(node)`
## and lets Actions itself decide whether that succeeds, same as the JS
## `seal.onclick = ()=> tryUnlockNode(node)` which is wired unconditionally
## for any `!unlocked` node, independent of the `affordable` flag that only
## affects the seal's *appearance*. This screen deliberately does NOT
## pre-check `needs_island`/`islands_ready` itself — Actions already does
## that and shows the failure/success toast.

const PLOT_SIZE := Vector2(1000, 420)

@onready var _plot_sub_label: Label = %PlotSubLabel
@onready var _plot_area: Control = %PlotArea
@onready var _plot_empty_label: Label = %PlotEmptyLabel
@onready var _chart_sub_label: Label = %ChartSubLabel
@onready var _node_list: VBoxContainer = %NodeList


func _ready() -> void:
	add_to_group("refreshable")
	refresh.call_deferred()


func refresh() -> void:
	var map_nodes: Array = ThemeData.MAP_NODES
	var map_unlocked: Dictionary = GameState.state.map_unlocked

	var unlocked_nodes: Array = map_nodes.filter(func(n): return bool(map_unlocked.get(n.id, false)))

	_plot_sub_label.text = "%d of %d landmarks built." % [unlocked_nodes.size(), map_nodes.size()]
	_rebuild_plot(unlocked_nodes)

	_chart_sub_label.text = "Click a seal to unlock. Some landmarks need an unrevealed Island — reach Legendary (Tier 8) on any Merge Deck class to earn one. You're holding %d right now." % GameState.state.islands_ready
	_rebuild_node_list(map_nodes, map_unlocked)


## The scattered-dot "island-plot" view — cosmetic only, positions ported
## verbatim from the JS `style.left`/`style.top` percentage formula.
func _rebuild_plot(unlocked_nodes: Array) -> void:
	# _plot_empty_label lives inside %PlotArea too (see the .tscn), so a
	# blanket queue_free() over every child here was freeing it on the very
	# first refresh -- the next refresh() call would then hit "Invalid
	# assignment ... on a base object of type 'previously freed'" trying to
	# set its .visible below. Skip it explicitly; everything else in
	# %PlotArea is a dynamically-built island mark safe to clear.
	for child in _plot_area.get_children():
		if child != _plot_empty_label:
			child.queue_free()

	_plot_empty_label.visible = unlocked_nodes.is_empty()
	if unlocked_nodes.is_empty():
		return

	for i in unlocked_nodes.size():
		var node: Dictionary = unlocked_nodes[i]
		var mark := _build_island_mark(node)
		# `(i*37 + 14) % 80 + 8` / `(i*53 + 22) % 62 + 14` as percentages of
		# the plot area, same formula as the CSS `left`/`top` percentages.
		var left_pct: float = float((i * 37 + 14) % 80 + 8) / 100.0
		var top_pct: float = float((i * 53 + 22) % 62 + 14) / 100.0
		mark.position = Vector2(left_pct * PLOT_SIZE.x, top_pct * PLOT_SIZE.y)
		_plot_area.add_child(mark)


func _build_island_mark(node: Dictionary) -> Control:
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 2)

	var dot := ColorRect.new()
	dot.custom_minimum_size = Vector2(16, 16)
	dot.color = Palette.GOLD_LIGHT
	dot.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	box.add_child(dot)

	var label := Label.new()
	label.text = node.name
	label.add_theme_color_override("font_color", Palette.PARCHMENT)
	label.add_theme_font_size_override("font_size", 20)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(label)

	return box


## The "Chart the Sea" list — every node, unlocked or not.
func _rebuild_node_list(map_nodes: Array, map_unlocked: Dictionary) -> void:
	for child in _node_list.get_children():
		child.queue_free()

	for node in map_nodes:
		_node_list.add_child(_build_node_row(node, map_unlocked))


func _build_node_row(node: Dictionary, map_unlocked: Dictionary) -> Control:
	var unlocked: bool = bool(map_unlocked.get(node.id, false))
	var affordable: bool = not node.get("needs_island", false) or GameState.state.islands_ready > 0

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)

	row.add_child(_build_seal(node, unlocked, affordable))

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 2)
	row.add_child(info)

	var name_label := Label.new()
	name_label.text = node.name
	name_label.add_theme_color_override("font_color", Palette.PARCHMENT)
	name_label.add_theme_font_size_override("font_size", 26)
	info.add_child(name_label)

	var req_label := Label.new()
	var req_text: String
	if unlocked:
		req_text = "Unlocked"
	elif node.get("needs_island", false):
		req_text = "Needs 1 unrevealed Island"
	else:
		req_text = "Ready to chart"
	req_label.text = req_text
	req_label.add_theme_color_override("font_color", Palette.TEAL_LIGHT)
	req_label.add_theme_font_size_override("font_size", 20)
	info.add_child(req_label)

	var flavor_label := Label.new()
	flavor_label.text = node.flavor
	flavor_label.add_theme_color_override("font_color", Palette.PARCHMENT)
	flavor_label.add_theme_font_size_override("font_size", 20)
	flavor_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_child(flavor_label)

	return row


## Unlocked -> a plain checkmark, not interactive (`.node-seal.unlocked`,
## no `onclick` in the source). Otherwise a tappable seal — "!" when
## affordable, a lock glyph when not — that always calls
## `Actions.try_unlock_node(node)`, per the class doc above.
func _build_seal(node: Dictionary, unlocked: bool, affordable: bool) -> Control:
	var seal_bg_color: Color
	var seal_text: String
	if unlocked:
		seal_bg_color = Palette.TEAL
		seal_text = "✓"
	elif affordable:
		seal_bg_color = Palette.GOLD
		seal_text = "!"
	else:
		seal_bg_color = Palette.LOCKED
		seal_text = "🔒"

	var style := StyleBoxFlat.new()
	style.bg_color = seal_bg_color
	style.corner_radius_top_left = 28
	style.corner_radius_top_right = 28
	style.corner_radius_bottom_left = 28
	style.corner_radius_bottom_right = 28

	if unlocked:
		var panel := PanelContainer.new()
		panel.custom_minimum_size = Vector2(56, 56)
		panel.add_theme_stylebox_override("panel", style)
		var label := Label.new()
		label.text = seal_text
		label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		label.add_theme_color_override("font_color", Palette.PARCHMENT)
		panel.add_child(label)
		return panel

	var button := Button.new()
	button.custom_minimum_size = Vector2(56, 56)
	button.text = seal_text
	button.add_theme_stylebox_override("normal", style)
	button.add_theme_stylebox_override("hover", style)
	button.add_theme_stylebox_override("pressed", style)
	button.add_theme_color_override("font_color", Palette.PARCHMENT)
	button.pressed.connect(Actions.try_unlock_node.bind(node))
	return button
