extends Control

# ============================================================
# WORLD MAP SCREEN
# ------------------------------------------------------------
# Ported from js/render-worldmap.js. Reached via the header's "World Map"
# nav button (see PORTING_SPEC.md -- this is a header-nav screen, not a
# Merge Deck tab, so unlike the JS original it does NOT draw its own
# backToMainButton(): the header bar itself (Main.tscn) stays on screen
# and switching to another header button is how the player leaves here,
# the same way CharacterScreen/InfoScreen don't need their own back
# button either.
#
# Five modes, mirroring the JS's actual show/hide flow (renderWorldMapTab()
# simply appends whichever of these happen to be truthy on `state.worldMap`,
# in this fixed order, ahead of the per-section chain -- not a modal
# overlay stack, just banners at the top of the same scrollable page):
#   1. Arrival popup      (state.world_map.arrival_popup)
#   2. Waypoint choice     (state.world_map.active_waypoint)
#   3. "Shop found" banner (any discovered island with `shop==true`)
#   4. Per-section island chain + locked/unlocked header
#   5. Island detail (selected island) -> Orders -> Claim/Boss-fight panel
#      -> ally-recruit prompt, nested under whichever section the
#      selected island actually belongs to (exactly like
#      renderIslandDetail() being appended inside renderWorldMapTab()'s
#      per-section loop in the original).
#
# GDScript PORTING NOTE -- rebuild style: the JS renders this whole tab by
# wiping and rebuilding `#main`'s DOM from scratch every renderAll() call.
# There's no virtual-DOM here, so this script does the direct equivalent:
# refresh() clears and rebuilds every dynamic Control subtree from
# GameState.state each time it's called (never diffed/patched in place).
# This screen isn't refreshed every frame -- only after a state mutation,
# same trigger the JS renderAll() had -- so the rebuild cost is a non-issue.
#
# GDScript PORTING NOTE -- dashed "locked leg" lines: renderSectionGraph()
# draws an unresolved connection as a dashed red line with a dashed white
# line on top (two <line> SVG elements, same stroke-dasharray). Line2D has
# no built-in dash pattern, and a custom dash shader is overkill for a
# decorative line, so this ports it as two solid overlaid lines instead
# (a wider red line under a narrower white one) -- same "this leg is still
# locked" visual distinction, just solid instead of dashed.
#
# GDScript PORTING NOTE -- inline Shop panel: renderWorldMapTab() embeds
# the FULL renderShopPanel() (from render-shop-logbook.js) right here once
# any trading-post island has been found. In this Godot port the Shop is
# its own full header-nav screen (ShopScreen.tscn / shop_data.gd, out of
# this file's scope per the task), so this screen just shows a short
# pointer banner instead of re-implementing the Shop UI a second time.
#
# GDScript PORTING NOTE -- WorldmapData.WORLD_MAP vs get_world_map():
# ACTUAL_API.md flags that combat_data.gd's section_index_of()/
# simulate_fight() read the raw `WorldmapData.WORLD_MAP` var directly
# instead of calling get_world_map(). This screen never reads that var
# itself -- every WorldmapData call here goes through get_world_map() --
# so the mismatch doesn't change anything this screen draws. It's also a
# no-op in practice for the CombatData side: WorldmapData's own _ready()
# (autoload order: WorldmapData before CombatData, per PORTING_SPEC)
# already calls _ensure_built() unconditionally, so WORLD_MAP is populated
# before any gameplay code -- this screen's button handlers included --
# ever runs. It would only matter if something called a CombatData
# function before autoload _ready() finished, which never happens here.
# ============================================================

## WorldMapScreen: World Map header-nav screen (ported from js/render-worldmap.js).

@onready var _bg_texture: TextureRect = %BgTexture
@onready var _arrival_panel: PanelContainer = %ArrivalPopupPanel
@onready var _arrival_content: VBoxContainer = %ArrivalPopupContent
@onready var _waypoint_panel: PanelContainer = %WaypointPanel
@onready var _waypoint_content: VBoxContainer = %WaypointContent
@onready var _shop_found_panel: PanelContainer = %ShopFoundPanel
@onready var _shop_found_content: VBoxContainer = %ShopFoundContent
@onready var _sections_container: VBoxContainer = %SectionsContainer


func _ready() -> void:
	add_to_group("refreshable")
	_bg_texture.texture = _load_texture_or_null("res://assets/worldmap/map_background.png")
	refresh.call_deferred()


## Re-derives every panel's visibility/content from GameState.state.world_map
## and rebuilds this screen's controls -- the Godot equivalent of the JS
## renderWorldMapTab() rebuild (see header note above).
func refresh() -> void:
	_render_arrival_popup()
	_render_waypoint_panel()
	_render_shop_found_panel()
	_render_sections()


# ---------------- small shared helpers ----------------

## Frees every existing child of `node` immediately (removed from the tree
## right away via remove_child(), actually freed next idle frame via
## queue_free()) so a fresh set of children can be added in its place
## without a one-frame flash of both old and new content.
func _clear_children(node: Node) -> void:
	for child in node.get_children():
		node.remove_child(child)
		child.queue_free()


## `load()` prints a console error for a path that doesn't exist; checking
## ResourceLoader.exists() first lets missing art fail quietly instead,
## same spirit as the JS `<img onerror="this.remove()">` fallback (see
## PORTING_SPEC.md's asset-path-mapping section).
func _load_texture_or_null(path: String) -> Texture2D:
	if not ResourceLoader.exists(path):
		return null
	var res: Resource = load(path)
	if res == null or not (res is Texture2D):
		return null
	return res


## A small pill-shaped label, standing in for the JS `.hint-chip`/
## `.avatar-asset-chip` spans used all over this screen for compact
## item/enemy/stat readouts.
func _make_hint_chip(text: String) -> Control:
	var chip := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL_RIM
	style.set_corner_radius_all(8)
	style.content_margin_left = 10
	style.content_margin_right = 10
	style.content_margin_top = 4
	style.content_margin_bottom = 4
	chip.add_theme_stylebox_override("panel", style)
	chip.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN

	var label := Label.new()
	label.text = text
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Palette.PARCHMENT)
	label.add_theme_font_size_override("font_size", 18)
	chip.add_child(label)
	return chip


# ---------------- Arrival popup (renderArrivalPopup) ----------------
# Shown once, right after Explore, before any Orders are fulfilled --
# "here's what's rumored to be here," not anything actually granted yet
# (see WorldmapData.complete_island_visit()). Loot is the island's full
# items pool rather than one random pick, since nothing's been rolled --
# the real reward only gets picked once the island's resolved, by
# claim_island_reward() or fight_island_boss().

func _render_arrival_popup() -> void:
	var island_id = GameState.state.world_map.arrival_popup
	if island_id == null:
		_arrival_panel.visible = false
		return

	var island = WorldmapData.find_island_by_id(island_id)
	if island == null:
		# Shouldn't happen, but don't leave a dead popup open if it does.
		GameState.state.world_map.arrival_popup = null
		_arrival_panel.visible = false
		return

	_arrival_panel.visible = true
	_clear_children(_arrival_content)

	var title := Label.new()
	title.text = "🏝️ %s" % island["name"]
	title.add_theme_font_size_override("font_size", 24)
	title.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	_arrival_content.add_child(title)

	var sub := Label.new()
	sub.text = "Rumored to be here, once the island's helped out: %s." % ", ".join(island.get("items", []))
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_arrival_content.add_child(sub)

	if island.get("has_boss", false) and island.get("ally") != null:
		var ally: Dictionary = island["ally"]
		_arrival_content.add_child(_make_hint_chip(
			"🧑‍🤝‍🧑 Word is a %s named %s is caught up in whatever's going on here — help the island and they may fight at your side." % [String(ally["role_label"]).to_lower(), ally["name"]]
		))

	var btn := Button.new()
	btn.text = "Got it"
	btn.pressed.connect(_on_arrival_popup_dismissed)
	_arrival_content.add_child(btn)


func _on_arrival_popup_dismissed() -> void:
	GameState.state.world_map.arrival_popup = null
	get_tree().call_group("refreshable", "refresh")


# ---------------- Waypoint choice panel (renderWaypointChoicePanel) ----------------
# Clicking a waypoint opens a 3-option choice instead of resolving on the
# spot -- that choice IS the "minigame": each option is a different flavor
# of reward, never a wrong pick (see WorldmapData.resolve_waypoint_choice()).

func _render_waypoint_panel() -> void:
	var active = GameState.state.world_map.active_waypoint
	if active == null:
		_waypoint_panel.visible = false
		return

	_waypoint_panel.visible = true
	_clear_children(_waypoint_content)

	var event: Dictionary = active["event"]
	var title := Label.new()
	title.text = "%s %s" % [event["icon"], event["text"]]
	title.add_theme_font_size_override("font_size", 22)
	title.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	_waypoint_content.add_child(title)

	var sub := Label.new()
	sub.text = "What do you do?"
	sub.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	_waypoint_content.add_child(sub)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	for choice in WorldmapData.WAYPOINT_CHOICES:
		var btn := Button.new()
		btn.text = choice["label"]
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.pressed.connect(WorldmapData.resolve_waypoint_choice.bind(choice["key"]))
		row.add_child(btn)
	_waypoint_content.add_child(row)


# ---------------- "Shop found" banner ----------------
# Stands in for the JS's inline renderShopPanel() -- see the header
# porting note on why the real Shop UI isn't duplicated here.

func _render_shop_found_panel() -> void:
	var world_map: Dictionary = WorldmapData.get_world_map()
	var any_shop_found := false
	for section in world_map["sections"]:
		for i in section["islands"]:
			if i.get("shop", false) and GameState.state.world_map.visited.get(i["id"], false):
				any_shop_found = true
				break
		if any_shop_found:
			break

	_shop_found_panel.visible = any_shop_found
	if not any_shop_found:
		return

	_clear_children(_shop_found_content)
	var label := Label.new()
	label.text = "🛒 A trading post has been found — sell your loot anytime from the Shop tab."
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_shop_found_content.add_child(label)


# ---------------- Sections (renderWorldMapTab's per-section loop) ----------------

func _render_sections() -> void:
	_clear_children(_sections_container)
	var world_map: Dictionary = WorldmapData.get_world_map()
	var sections: Array = world_map["sections"]
	for idx in range(sections.size()):
		_sections_container.add_child(_build_section_panel(sections[idx], idx))


func _build_section_panel(section: Dictionary, idx: int) -> Control:
	var unlocked: bool = WorldmapData.is_section_unlocked(idx)

	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL if unlocked else Color(Palette.PANEL, 0.55)
	style.border_color = Palette.TEAL if unlocked else Palette.LOCKED
	style.set_border_width_all(2)
	style.set_corner_radius_all(12)
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 14
	style.content_margin_bottom = 14
	panel.add_theme_stylebox_override("panel", style)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 14)
	panel.add_child(vbox)

	var title := Label.new()
	title.add_theme_font_size_override("font_size", 26)
	var sub := Label.new()
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)

	if unlocked:
		var visited_count := 0
		for i in section["islands"]:
			if GameState.state.world_map.visited.get(i["id"], false):
				visited_count += 1
		title.text = section["label"]
		title.add_theme_color_override("font_color", Palette.TEAL_LIGHT)
		sub.text = "%s (%d/%d explored)" % [section["flavor"], visited_count, section["islands"].size()]
	else:
		title.text = "🔒 %s" % section["label"]
		title.add_theme_color_override("font_color", Palette.LOCKED)
		sub.text = "Clear the previous section's boss island to chart this stretch of sea."

	vbox.add_child(title)
	vbox.add_child(sub)

	if unlocked:
		vbox.add_child(_build_section_graph(section))

		var selected_id = GameState.state.world_map.selected_island_id
		if selected_id != null:
			for isl in section["islands"]:
				if isl["id"] == selected_id:
					vbox.add_child(_build_island_detail(section, isl))
					break

	return panel


# ---------------- Section island-chain graph (renderSectionGraph) ----------------
# Islands aren't drawn on a strict grid -- islandJitter() nudges each node a
# deterministic (hashed-from-id) amount off its layer/slot cell so the chain
# reads like a scattered real island route instead of a flowchart. `layer`/
# `slot` still drive the actual unlock logic untouched; this only affects
# where things get DRAWN.

const GRAPH_COL_W := 150.0
const GRAPH_ROW_H := 108.0
const GRAPH_PAD := 40.0
const GRAPH_JITTER_X := 22.0
const GRAPH_JITTER_Y := 20.0


## Same formula as WorldmapData.hash_string() -- the JS islandJitter() hashes
## the island id with the identical `h = (h*31+charCode) >>> 0` loop, so
## reusing WorldmapData's own hash keeps this bit-for-bit consistent with it.
func _island_jitter(island: Dictionary, max_x: float, max_y: float) -> Vector2:
	var h: int = WorldmapData.hash_string(island["id"])
	var dx: float = (float(h % 1000) / 1000.0) * 2.0 * max_x - max_x
	var dy: float = (float((h / 1000) % 1000) / 1000.0) * 2.0 * max_y - max_y
	return Vector2(dx, dy)


## Which island the ship marker sits at for this section: wherever the
## player last made landfall, if that island belongs to this section.
## (last_visited_island_id defaults to "sr_home", so the ship always has a
## berth from the very first frame.)
func _ship_marker_island_id(section: Dictionary):
	var current = GameState.state.world_map.last_visited_island_id
	if current == null:
		return null
	for i in section["islands"]:
		if i["id"] == current:
			return current
	return null


func _make_line(a: Vector2, b: Vector2, color: Color, width: float) -> Line2D:
	var line := Line2D.new()
	line.add_point(a)
	line.add_point(b)
	line.default_color = color
	line.width = width
	return line


func _build_section_graph(section: Dictionary) -> Control:
	var islands: Array = section["islands"]
	var base_pad: float = GRAPH_PAD + max(GRAPH_JITTER_X, GRAPH_JITTER_Y)
	var max_layer := 0
	var max_slot := 0
	for i in islands:
		max_layer = max(max_layer, int(i["layer"]))
		max_slot = max(max_slot, int(i["slot"]))
	var width: float = base_pad * 2.0 + (max_layer + 1) * GRAPH_COL_W
	var height: float = base_pad * 2.0 + (max_slot + 1) * GRAPH_ROW_H

	var pos: Dictionary = {}
	for i in islands:
		var j: Vector2 = _island_jitter(i, GRAPH_JITTER_X, GRAPH_JITTER_Y)
		pos[i["id"]] = Vector2(
			base_pad + i["layer"] * GRAPH_COL_W + GRAPH_COL_W / 2.0 + j.x,
			base_pad + i["slot"] * GRAPH_ROW_H + GRAPH_ROW_H / 2.0 + j.y
		)

	var graph := Control.new()
	graph.custom_minimum_size = Vector2(width, height)
	graph.size = Vector2(width, height)

	# Ocean-monsters mosaic backdrop for the island-chain box (asset
	# checklist's note for this screen).
	var mosaic := _load_texture_or_null("res://assets/worldmap/ocean_monsters_mosaic.png")
	if mosaic != null:
		var bg := TextureRect.new()
		bg.texture = mosaic
		bg.size = Vector2(width, height)
		bg.stretch_mode = TextureRect.STRETCH_TILE
		bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bg.modulate = Color(1, 1, 1, 0.45)
		graph.add_child(bg)

	# ---- Edges, drawn first so islands/waypoints/ship sit on top of them,
	# same stacking renderSectionGraph() gets from appending the <svg> before
	# the node/waypoint/ship divs. ----
	var waypoints: Array[Dictionary] = []
	for i in islands:
		var next_ids: Array = i.get("next", [])
		for edge_idx in range(next_ids.size()):
			var next_id = next_ids[edge_idx]
			if not pos.has(i["id"]) or not pos.has(next_id):
				continue
			var a: Vector2 = pos[i["id"]]
			var b: Vector2 = pos[next_id]
			var traveled: bool = bool(GameState.state.world_map.visited.get(i["id"], false))
			if traveled:
				graph.add_child(_make_line(a, b, Palette.GOLD, 3.0))
			else:
				# See the header's "dashed locked leg" porting note.
				graph.add_child(_make_line(a, b, Palette.DANGER, 6.0))
				graph.add_child(_make_line(a, b, Color.WHITE, 3.0))

			var edge_key: String = "%s>%s" % [i["id"], next_id]
			var event: Dictionary = WorldmapData.WAYPOINT_EVENTS[(int(i["layer"]) * 7 + int(i["slot"]) * 5 + edge_idx * 3) % WorldmapData.WAYPOINT_EVENTS.size()]
			waypoints.append({
				"edge_key": edge_key,
				"event": event,
				"mid": (a + b) / 2.0,
				"available": traveled,
				"resolved": bool(GameState.state.world_map.waypoints_resolved.get(edge_key, false)),
			})

	for island in islands:
		graph.add_child(_build_island_node(section, island, pos[island["id"]]))

	for wp in waypoints:
		graph.add_child(_build_waypoint_marker(wp))

	# While a waypoint is paused mid-journey (see WorldmapData.visit_island()),
	# the ship sits at that waypoint's position instead of jumping straight to
	# wherever it's ultimately headed -- only one of this section's waypoints
	# can ever match state.world_map.active_waypoint at a time.
	var active_wp = GameState.state.world_map.active_waypoint
	var paused_wp = null
	if active_wp != null:
		for wp in waypoints:
			if wp["edge_key"] == active_wp["edge_key"]:
				paused_wp = wp
				break
	var ship_island_id = _ship_marker_island_id(section)
	var ship_pos = null
	if paused_wp != null:
		ship_pos = paused_wp["mid"]
	elif ship_island_id != null and pos.has(ship_island_id):
		ship_pos = pos[ship_island_id]
	if ship_pos != null:
		graph.add_child(_build_ship_marker(ship_pos))

	var scroller := ScrollContainer.new()
	scroller.custom_minimum_size = Vector2(0, height + 16.0)
	scroller.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	scroller.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroller.add_child(graph)
	return scroller


func _build_island_node(section: Dictionary, island: Dictionary, center: Vector2) -> Control:
	var available: bool = WorldmapData.is_island_available(section, island)
	var visited: bool = bool(GameState.state.world_map.visited.get(island["id"], false))
	var is_boss: bool = bool(island.get("boss", false))
	var is_shop: bool = bool(island.get("shop", false))

	var seal: String
	if is_shop:
		seal = "$"
	elif visited:
		seal = "✓"
	elif available:
		seal = "!"
	else:
		seal = "🔒"

	var btn := Button.new()
	btn.size = Vector2(122, 76)
	btn.custom_minimum_size = btn.size
	btn.position = center - btn.size / 2.0
	btn.text = "%s\n%s%s%s" % [seal, island["name"], (" ⚔" if is_boss else ""), (" 🛒" if is_shop else "")]
	btn.clip_text = false
	btn.disabled = not available
	btn.focus_mode = Control.FOCUS_NONE
	btn.add_theme_font_size_override("font_size", 15)

	var fill: Color
	var border: Color
	if visited:
		fill = Palette.TEAL_LIGHT
		border = Palette.GOLD
	elif available:
		fill = Palette.GOLD_LIGHT
		border = Palette.TEAL
	else:
		fill = Palette.LOCKED
		border = Palette.INK_SOFT
	if is_boss:
		border = Palette.DANGER
	elif is_shop:
		border = Palette.PLANK

	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = border
	style.set_border_width_all(3 if (is_boss or is_shop) else 2)
	style.set_corner_radius_all(10)
	style.content_margin_left = 4
	style.content_margin_right = 4
	style.content_margin_top = 4
	style.content_margin_bottom = 4
	for state_name in ["normal", "hover", "pressed", "disabled"]:
		btn.add_theme_stylebox_override(state_name, style)
	btn.add_theme_color_override("font_color", Palette.INK)
	btn.add_theme_color_override("font_hover_color", Palette.INK)
	btn.add_theme_color_override("font_pressed_color", Palette.INK)
	btn.add_theme_color_override("font_disabled_color", Palette.INK_SOFT)

	if is_shop:
		btn.tooltip_text = "%s — Trading Post\nSell loot here anytime once discovered." % island["name"]
	else:
		btn.tooltip_text = "%s\nItems: %s\nEnemies: %s" % [island["name"], ", ".join(island.get("items", [])), ", ".join(island.get("enemies", []))]

	if available:
		btn.pressed.connect(_on_island_node_pressed.bind(section, island))

	return btn


func _on_island_node_pressed(section: Dictionary, island: Dictionary) -> void:
	GameState.state.world_map.selected_island_id = island["id"]
	if GameState.state.world_map.visited.get(island["id"], false) and not island.get("shop", false):
		GameState.state.world_map.last_visited_island_id = island["id"]
	get_tree().call_group("refreshable", "refresh")


func _build_waypoint_marker(wp: Dictionary) -> Control:
	var btn := Button.new()
	btn.size = Vector2(40, 40)
	btn.custom_minimum_size = btn.size
	btn.position = wp["mid"] - btn.size / 2.0
	btn.text = wp["event"]["icon"]
	btn.focus_mode = Control.FOCUS_NONE
	btn.add_theme_font_size_override("font_size", 18)

	var clickable: bool = wp["available"] and not wp["resolved"]
	btn.disabled = not clickable

	var fill: Color
	if wp["resolved"]:
		fill = Palette.PARCHMENT_DARK
	elif wp["available"]:
		fill = Palette.GOLD_LIGHT
	else:
		fill = Palette.LOCKED
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = Palette.INK
	style.set_border_width_all(2)
	style.set_corner_radius_all(20)
	for state_name in ["normal", "hover", "disabled"]:
		btn.add_theme_stylebox_override(state_name, style)

	if wp["resolved"]:
		btn.tooltip_text = "Already investigated: %s" % wp["event"]["text"]
	elif wp["available"]:
		btn.tooltip_text = "Something worth a look along the way."
	else:
		btn.tooltip_text = "Not reachable yet."

	if clickable:
		btn.pressed.connect(_on_waypoint_marker_pressed.bind(wp))

	return btn


func _on_waypoint_marker_pressed(wp: Dictionary) -> void:
	GameState.state.world_map.active_waypoint = {"edge_key": wp["edge_key"], "event": wp["event"]}
	get_tree().call_group("refreshable", "refresh")


func _build_ship_marker(ship_pos: Vector2) -> Control:
	# JS offsets the marker 22px above the island's own position so the ship
	# icon doesn't sit directly on top of the island node's seal.
	var holder := Control.new()
	holder.size = Vector2(40, 40)
	holder.position = Vector2(ship_pos.x - 20.0, ship_pos.y - 22.0 - 20.0)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE

	var tex := _load_texture_or_null("res://assets/worldmap/shipsmall.png")
	if tex != null:
		var rect := TextureRect.new()
		rect.texture = tex
		rect.size = Vector2(40, 40)
		rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		holder.add_child(rect)
	else:
		var fallback := Label.new()
		fallback.text = "⛵"
		fallback.size = Vector2(40, 40)
		fallback.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		fallback.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		fallback.add_theme_font_size_override("font_size", 26)
		holder.add_child(fallback)

	return holder


# ---------------- Island detail (renderIslandDetail) ----------------

func _build_island_detail(section: Dictionary, island: Dictionary) -> Control:
	var visited: bool = bool(GameState.state.world_map.visited.get(island["id"], false))
	var section_index: int = CombatData.section_index_of(island)
	var is_shop: bool = bool(island.get("shop", false))
	var is_boss: bool = bool(island.get("boss", false))
	var bounty_preview: int = 0 if is_shop else CombatData.island_bounty_reward(section_index, island)
	var claimed: bool = bool(GameState.state.world_map.boss_defeated.get(island["id"], false))

	var outer := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL
	style.border_color = Palette.TEAL_LIGHT
	style.set_border_width_all(2)
	style.set_corner_radius_all(10)
	style.content_margin_left = 14
	style.content_margin_right = 14
	style.content_margin_top = 14
	style.content_margin_bottom = 14
	outer.add_theme_stylebox_override("panel", style)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 10)
	outer.add_child(vbox)

	vbox.add_child(_build_island_scene(section, island))

	var title := Label.new()
	title.text = "%s%s%s" % [island["name"], (" ⚔ Section Boss" if is_boss else ""), (" 🛒 Trading Post" if is_shop else "")]
	title.add_theme_font_size_override("font_size", 24)
	title.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	vbox.add_child(title)

	var status := Label.new()
	status.text = "Explored." if visited else "Not yet explored."
	status.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	vbox.add_child(status)

	if not is_shop:
		vbox.add_child(_make_hint_chip("Items: %s" % ", ".join(island.get("items", []))))
		vbox.add_child(_make_hint_chip("Enemies: %s" % ", ".join(island.get("enemies", []))))
		var orders: Array = island.get("orders", [])
		if orders.size() > 0:
			var bounty_text: String = "✓ Claimed" if claimed else "💰 Wanted: %s Bounty" % GameState.fmt(bounty_preview)
			vbox.add_child(_make_hint_chip(bounty_text))

	var actions := HBoxContainer.new()
	actions.add_theme_constant_override("separation", 10)
	if not visited:
		var explore_btn := Button.new()
		explore_btn.text = "Explore"
		explore_btn.pressed.connect(WorldmapData.visit_island.bind(section, island))
		actions.add_child(explore_btn)
	var close_btn := Button.new()
	close_btn.text = "Close"
	close_btn.pressed.connect(_on_island_detail_closed)
	actions.add_child(close_btn)
	vbox.add_child(actions)

	if visited and not is_shop and island.get("orders", []).size() > 0:
		vbox.add_child(_build_island_orders(island))

	return outer


func _on_island_detail_closed() -> void:
	GameState.state.world_map.selected_island_id = null
	get_tree().call_group("refreshable", "refresh")


## Island scene art, with a graceful placeholder when the real art isn't on
## disk -- which is EVERY island right now (assets/islands/ only has a
## README, no PNGs yet; see ISLAND_SCENE's note in worldmap_data.gd). This
## is expected/normal for this project's current state, not a bug.
func _build_island_scene(section: Dictionary, island: Dictionary) -> Control:
	var holder := Control.new()
	holder.custom_minimum_size = Vector2(0, 160)
	holder.size_flags_horizontal = Control.SIZE_EXPAND_FILL

	var path: String = WorldmapData.island_scene_filename(section, island)
	var tex := _load_texture_or_null(path)
	if tex != null:
		var rect := TextureRect.new()
		rect.texture = tex
		rect.anchor_right = 1.0
		rect.anchor_bottom = 1.0
		rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		rect.stretch_mode = TextureRect.STRETCH_SCALE
		holder.add_child(rect)
		return holder

	var panel := PanelContainer.new()
	panel.anchor_right = 1.0
	panel.anchor_bottom = 1.0
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.BG_DEEP_2
	style.set_corner_radius_all(8)
	panel.add_theme_stylebox_override("panel", style)

	var center := CenterContainer.new()
	panel.add_child(center)
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	center.add_child(vb)

	var emoji := Label.new()
	emoji.text = "🏝️"
	emoji.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	emoji.add_theme_font_size_override("font_size", 40)
	vb.add_child(emoji)

	var name_label := Label.new()
	name_label.text = island["name"]
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.add_theme_color_override("font_color", Palette.PARCHMENT)
	vb.add_child(name_label)

	var note := Label.new()
	note.text = "Art not drawn yet"
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	note.add_theme_font_size_override("font_size", 14)
	note.add_theme_color_override("font_color", Palette.INK_SOFT)
	vb.add_child(note)

	holder.add_child(panel)
	return holder


# ---------------- Island orders (renderIslandOrders) ----------------

func _build_island_orders(island: Dictionary) -> Control:
	var earned: int = WorldmapData.island_order_points(island)
	var orders: Array = island.get("orders", [])
	var fulfilled_count := 0
	for o in orders:
		if GameState.state.orders_fulfilled.get(o["id"], false):
			fulfilled_count += 1
	var complete: bool = WorldmapData.island_orders_complete(island)
	var points_required: int = island["points_required"]
	var pct: int = 100
	if points_required > 0:
		pct = int(min(100.0, round(float(earned) / float(points_required) * 100.0)))

	var wrap := VBoxContainer.new()
	wrap.add_theme_constant_override("separation", 8)

	var head := Label.new()
	head.text = "📋 Orders from the Locals"
	head.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	head.add_theme_font_size_override("font_size", 20)
	wrap.add_child(head)

	var sub := Label.new()
	sub.text = "%d / %d points to open the way onward — %d/%d orders filled. Fulfill orders using Supplies stored in the ship's hold (Ship tab)." % [earned, points_required, fulfilled_count, orders.size()]
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	wrap.add_child(sub)

	var bar := ProgressBar.new()
	bar.min_value = 0
	bar.max_value = 100
	bar.value = pct
	bar.show_percentage = false
	var bar_bg := StyleBoxFlat.new()
	bar_bg.bg_color = Palette.PANEL_RIM
	bar_bg.set_corner_radius_all(6)
	var bar_fill := StyleBoxFlat.new()
	bar_fill.bg_color = Palette.TEAL_LIGHT
	bar_fill.set_corner_radius_all(6)
	bar.add_theme_stylebox_override("background", bar_bg)
	bar.add_theme_stylebox_override("fill", bar_fill)
	wrap.add_child(bar)

	var list := VBoxContainer.new()
	list.add_theme_constant_override("separation", 6)
	for o in orders:
		list.add_child(_build_order_row(island, o))
	wrap.add_child(list)

	if complete:
		if island.get("has_boss", false):
			wrap.add_child(_build_island_boss_fight(island))
		else:
			wrap.add_child(_build_island_claim_panel(island))

	return wrap


func _build_order_row(island: Dictionary, order: Dictionary) -> Control:
	var fulfilled: bool = bool(GameState.state.orders_fulfilled.get(order["id"], false))
	var have: int = GameState.state.ship_storage.get("%s_%d" % [order["supply_key"], order["tier"]], 0)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)

	var desc := Label.new()
	desc.text = "%s%dx %s" % [("✓ " if fulfilled else ""), order["qty"], ItemsData.class_rank_label("supplies", order["supply_key"], order["tier"])]
	desc.tooltip_text = "%s, Tier %d" % [order["supply_label"], order["tier"]]
	desc.add_theme_color_override("font_color", Palette.TEAL_LIGHT if fulfilled else Palette.PARCHMENT)
	desc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(desc)

	var points := Label.new()
	points.text = "%dpt" % order["points"]
	points.add_theme_color_override("font_color", Palette.GOLD)
	row.add_child(points)

	if not fulfilled:
		var btn := Button.new()
		btn.disabled = have < order["qty"]
		btn.text = "Fulfill" if have >= order["qty"] else "Need %d more" % (order["qty"] - have)
		btn.pressed.connect(WorldmapData.fulfill_order.bind(island, order))
		row.add_child(btn)

	return row


# ---------------- No-boss claim panel (renderIslandClaimPanel) ----------------
# The payoff for the ~2/3 of islands with no boss fight (see
# WorldmapData.build_island_story()) -- Orders are done, so just claim the
# reward directly via claim_island_reward().

func _build_island_claim_panel(island: Dictionary) -> Control:
	var claimed: bool = bool(GameState.state.world_map.boss_defeated.get(island["id"], false))

	var wrap := VBoxContainer.new()
	wrap.add_theme_constant_override("separation", 8)

	var head := Label.new()
	head.text = "✓ Orders Complete"
	head.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	head.add_theme_font_size_override("font_size", 20)
	wrap.add_child(head)

	var note_text: String = ("✓ Claimed — %s thanks you for the help." % island["name"]) if claimed else "The island's grateful for the help — no fight needed here, just a reward for seeing it through."
	wrap.add_child(_make_hint_chip(note_text))

	if not claimed:
		var btn := Button.new()
		btn.text = "Claim Reward"
		btn.pressed.connect(WorldmapData.claim_island_reward.bind(island))
		wrap.add_child(btn)

	return wrap


# ---------------- Boss fight panel (renderIslandBossFight) ----------------
# Covers both section bosses (Shattered Reef/Ashfall Strait/Drowned
# Expanse's final islands) and the ~1/3 of ordinary islands that rolled a
# `has_boss` mini-boss story. The actual fight is CombatData.simulate_fight()
# run (and its outcome applied) inside CombatData.fight_island_boss(); this
# panel is read-only preview + trigger button + results display.

func _build_island_boss_fight(island: Dictionary) -> Control:
	var claimed: bool = bool(GameState.state.world_map.boss_defeated.get(island["id"], false))
	var section_index: int = CombatData.section_index_of(island)
	var sections: Array = WorldmapData.get_world_map()["sections"]
	var section: Dictionary = (sections[section_index] if section_index >= 0 and section_index < sections.size() else {})
	var enemy_name: String = CombatData.island_enemy_name(section, island)
	var power: Dictionary = CombatData.island_enemy_power(section_index, island)
	var bounty: int = CombatData.island_bounty_reward(section_index, island)

	var wrap := VBoxContainer.new()
	wrap.add_theme_constant_override("separation", 8)

	var head := Label.new()
	head.text = ("⚔ Section Boss: %s" % enemy_name) if island.get("boss", false) else ("⚔ Mini-Boss: %s" % enemy_name)
	head.add_theme_color_override("font_color", Palette.DANGER)
	head.add_theme_font_size_override("font_size", 20)
	wrap.add_child(head)

	var fruit_flavor = power["fruit_flavor"]
	if fruit_flavor != null and not claimed:
		wrap.add_child(_make_hint_chip("⚠ This one's eaten a Magic Fruit — %s." % fruit_flavor))

	if claimed:
		wrap.add_child(_make_hint_chip("✓ Claimed — %s was defeated here." % enemy_name))
	else:
		var roster: Array = CombatData.party_roster_for_fight(island)
		var totals: Dictionary = CombatData.party_totals(roster)

		var info_row1 := HBoxContainer.new()
		info_row1.add_theme_constant_override("separation", 8)
		info_row1.add_child(_make_hint_chip("Enemy: %s HP / %s ATK" % [GameState.fmt(power["hp"]), GameState.fmt(power["atk"])]))
		info_row1.add_child(_make_hint_chip("Your crew: %s ATK / %s DEF / %s HP" % [GameState.fmt(totals["atk"]), GameState.fmt(totals["def"]), GameState.fmt(totals["hp"])]))
		wrap.add_child(info_row1)

		var info_row2 := HBoxContainer.new()
		info_row2.add_theme_constant_override("separation", 8)
		info_row2.add_child(_make_hint_chip("💰 Reward: %s Bounty" % GameState.fmt(bounty)))
		info_row2.add_child(_make_hint_chip("%d rounds" % CombatData.FIGHT_ROUNDS))
		wrap.add_child(info_row2)

		var roster_wrap := VBoxContainer.new()
		roster_wrap.add_theme_constant_override("separation", 4)
		for m in roster:
			var fruit_part := ""
			if m.get("fruit") != null:
				var effect_labels: Array = []
				for e in m["effects"]:
					effect_labels.append(e["label"])
				fruit_part = " — 🍈 %s (%s)" % [m["fruit"]["name"], ", ".join(effect_labels)]
			roster_wrap.add_child(_make_hint_chip("%s: %d ATK / %d DEF / %d HP%s" % [m["label"], m["atk"], m["def"], m["hp"], fruit_part]))
		if int(GameState.state.get("combat_power", 0)) > 0:
			roster_wrap.add_child(_make_hint_chip("Combat Power: +%d dmg in round 1" % (int(GameState.state["combat_power"]) * 20)))
		wrap.add_child(roster_wrap)

		var fight_btn := Button.new()
		fight_btn.text = "Fight %s!" % enemy_name
		fight_btn.pressed.connect(CombatData.fight_island_boss.bind(island))
		wrap.add_child(fight_btn)

	var last_fight = GameState.state.world_map.last_fight
	if last_fight != null and last_fight.get("island_id") == island["id"]:
		var outcome: String
		if last_fight["won"]:
			outcome = "Victory! Enemy reduced to %s/%s HP, crew ended with %s/%s HP." % [GameState.fmt(last_fight["enemy_hp"]), GameState.fmt(last_fight["enemy_max_hp"]), GameState.fmt(last_fight["party_hp"]), GameState.fmt(last_fight["party_max_hp"])]
		else:
			outcome = "Not enough — enemy still has %s/%s HP left. Merge, recruit, or feed someone a Magic Fruit, then try again." % [GameState.fmt(last_fight["enemy_hp"]), GameState.fmt(last_fight["enemy_max_hp"])]
		var log_text: String = "%s\n\n%s" % ["\n".join(last_fight["log"]), outcome]
		wrap.add_child(_build_fight_log_panel(log_text))

	# The story ally fought at your side in that last fight -- offer to make
	# it official. state.recruit_candidates still has the final say (they
	# also show up on the Merge Deck's own recruit panel); this is just the
	# more immediate "ask them right here" moment the fight itself earned.
	# NOTE: joining is finalized by WorldmapData.recruit_candidate() -- the
	# candidate dict itself was already created by WorldmapData.ally_to_candidate()
	# inside CombatData.fight_island_boss() at the moment the fight was won
	# (see combat_data.gd); this prompt only ever calls recruit_candidate()/
	# dismiss_candidate() on the candidate id that fight already produced.
	var ally_recruit = GameState.state.world_map.ally_recruit
	if ally_recruit != null and ally_recruit.get("island_id") == island["id"]:
		var candidate = null
		for c in GameState.state.recruit_candidates:
			if c["id"] == ally_recruit["candidate_id"]:
				candidate = c
				break
		if candidate != null:
			wrap.add_child(_build_ally_recruit_prompt(island, candidate))

	return wrap


func _build_fight_log_panel(text: String) -> Control:
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL_RIM
	style.set_corner_radius_all(8)
	style.content_margin_left = 10
	style.content_margin_right = 10
	style.content_margin_top = 8
	style.content_margin_bottom = 8
	panel.add_theme_stylebox_override("panel", style)

	# Combat logs can run long (FIGHT_ROUNDS rounds x full roster, plus the
	# outcome line) -- capped-height ScrollContainer rather than letting it
	# push the rest of the page down arbitrarily far.
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(0, 220)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED

	var label := Label.new()
	label.text = text
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Palette.PARCHMENT)
	label.add_theme_font_size_override("font_size", 16)
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(label)
	panel.add_child(scroll)
	return panel


func _build_ally_recruit_prompt(island: Dictionary, candidate: Dictionary) -> Control:
	var box := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL_RIM
	style.set_corner_radius_all(8)
	style.content_margin_left = 10
	style.content_margin_right = 10
	style.content_margin_top = 8
	style.content_margin_bottom = 8
	box.add_theme_stylebox_override("panel", style)

	var inner := VBoxContainer.new()
	inner.add_theme_constant_override("separation", 8)
	box.add_child(inner)

	var ask := Label.new()
	ask.text = "%s fought at your side against %s. Ask them to join your crew as %s?" % [candidate["name"], str(WorldmapData.island_villain_display_name(island)), candidate["role_label"]]
	ask.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	inner.add_child(ask)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	var recruit_btn := Button.new()
	recruit_btn.text = "Recruit"
	recruit_btn.pressed.connect(WorldmapData.recruit_candidate.bind(candidate["id"]))
	row.add_child(recruit_btn)
	var dismiss_btn := Button.new()
	dismiss_btn.text = "Dismiss"
	dismiss_btn.pressed.connect(WorldmapData.dismiss_candidate.bind(candidate["id"]))
	row.add_child(dismiss_btn)
	inner.add_child(row)

	return box
