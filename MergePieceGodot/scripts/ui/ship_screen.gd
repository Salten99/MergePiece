extends Control
## ShipScreen — Ship tab. Ported from renderShip() + renderShipVisual() +
## renderShipPartsPage() + renderFlagEditor() in js/render-crew-ship.js.
##
## Two sub-tabs (GameState.state.ship_sub_tab, "parts"/"flag" — mirrors
## renderSubtabToggle()'s entries list, minus the original's third
## "supplies" sub-tab, which is out of this screen's scope per the porting
## task and belongs to whatever screen owns Ship Storage/Orders):
##   Parts: ship name field, the composited dock scene (ShipData.
##          build_ship_scene_texture -- already bakes in the dock
##          background AND the flag, see that function's own header
##          comment, so this screen must NOT also draw dock_background.png
##          separately underneath it), a Hull Trim picker, a card per Ship
##          class with an Install button, and a Launch button once all 10
##          are installed.
##   Flag:  a tap-to-paint FLAG_W x FLAG_H pixel grid bound to
##          GameState.state.flag, a color palette + custom color picker, a
##          Clear button, and a live preview of the finished flag.
##
## LAYOUT NOTE: the original's Flag sub-tab put the grid and its color
## controls SIDE BY SIDE (desktop 2-column `.flag-editor-row`). On a
## 1080-wide portrait phone canvas that doesn't leave enough room for the
## color palette, so this port stacks them vertically instead (grid on top,
## controls below) -- a deliberate layout adaptation, not a missed feature;
## every control from the original is still present.

const SHIP_PART_ICON_SIZE := 64
const FLAG_EDIT_CELL_PX := 24
const FLAG_PREVIEW_CELL_PX := 6

@onready var _background: ColorRect = %Background
@onready var _ship_name_input: LineEdit = %ShipNameInput
@onready var _parts_tab_button: Button = %PartsTabButton
@onready var _flag_tab_button: Button = %FlagTabButton
@onready var _parts_page: VBoxContainer = %PartsPage
@onready var _flag_page: VBoxContainer = %FlagPage

@onready var _parts_status_label: Label = %PartsStatusLabel
@onready var _ship_frame: PanelContainer = %ShipFrame
@onready var _ship_scene_texture: TextureRect = %ShipSceneTexture
@onready var _ship_status_label: Label = %ShipStatusLabel
@onready var _trim_row: HBoxContainer = %TrimRow
@onready var _ship_parts_grid: GridContainer = %ShipPartsGrid
@onready var _launch_button: Button = %LaunchButton

@onready var _flag_grid: GridContainer = %FlagGrid
@onready var _flag_palette_row: HFlowContainer = %FlagPaletteRow
@onready var _custom_color_picker: ColorPickerButton = %CustomColorPicker
@onready var _clear_flag_button: Button = %ClearFlagButton
@onready var _flag_preview_texture: TextureRect = %FlagPreviewTexture

var _flag_cells: Array = [] # ColorRect per cell, index-aligned with GameState.state.flag


func _ready() -> void:
	add_to_group("refreshable")
	_background.color = Palette.BG_DEEP

	_ship_name_input.text_changed.connect(_on_ship_name_changed)
	_parts_tab_button.pressed.connect(func(): _set_sub_tab("parts"))
	_flag_tab_button.pressed.connect(func(): _set_sub_tab("flag"))
	_launch_button.pressed.connect(func(): Actions.launch_ship())
	_clear_flag_button.pressed.connect(func(): FlagData.clear_flag())
	_custom_color_picker.color_changed.connect(_on_custom_color_changed)

	# Deferred: see merge_board.gd/main.gd for why -- this screen is still
	# being entered into the tree here, so building more children
	# synchronously in _ready() can hit "Parent node is busy setting up
	# children".
	_build_flag_grid.call_deferred()
	refresh.call_deferred()


func refresh() -> void:
	# Mirrors renderNameField()'s JS oninput (direct state write, no full
	# rebuild) -- see _on_ship_name_changed() below for the matching half of
	# this. Only resync the displayed text when the field isn't focused, so
	# a refresh fired by something unrelated (e.g. a merge finishing) never
	# yanks focus/cursor away mid-type.
	if not _ship_name_input.has_focus():
		_ship_name_input.text = GameState.state.ship_name

	var sub_tab: String = GameState.state.ship_sub_tab
	var on_flag: bool = sub_tab == "flag"
	# Unrecognized values fall back to the Parts page, mirroring the JS's
	# `(pages[state.shipSubTab] || renderShipPartsPage)()`.
	_parts_page.visible = not on_flag
	_flag_page.visible = on_flag
	_parts_tab_button.button_pressed = not on_flag
	_flag_tab_button.button_pressed = on_flag

	if on_flag:
		_refresh_flag_page()
	else:
		_refresh_parts_page()


func _set_sub_tab(key: String) -> void:
	GameState.state.ship_sub_tab = key
	get_tree().call_group("refreshable", "refresh")


func _on_ship_name_changed(new_text: String) -> void:
	# Port of renderNameField()'s oninput: write straight to GameState on
	# every keystroke instead of calling a full refresh()/rebuild. The
	# source's explicit design intent (renderNameField existing at all,
	# rather than just reading the LineEdit at save time) is to keep this
	# field from ever losing focus mid-type, which a full re-render would
	# cause by tearing down and recreating the LineEdit node each keystroke.
	GameState.state.ship_name = new_text


# ==================== Parts sub-tab ====================
# Port of renderShipPartsPage() + renderShipVisual() + renderShipTrimPicker().

func _refresh_parts_page() -> void:
	var installed_count := 0
	for c in ThemeData.TRACKS.ship.classes:
		if GameState.state.ship_build.get(c.key, false):
			installed_count += 1
	_parts_status_label.text = "Merge Ship parts to Legendary on the Merge Deck, then install them here. %d of 10 parts installed." % installed_count

	_refresh_ship_visual()

	for child in _ship_parts_grid.get_children():
		child.queue_free()
	for c in ThemeData.TRACKS.ship.classes:
		_ship_parts_grid.add_child(_build_ship_part_card(c))

	# Port of `if(installedCount===10){ ...append Launch button... }` -- the
	# JS only ever ADDED the button once complete, rather than always
	# showing it disabled; mirrored here as visible = (installed_count==10).
	_launch_button.visible = installed_count == 10


func _refresh_ship_visual() -> void:
	# build_ship_scene_texture() already composites the dock background AND
	# the player's flag into one image (see ship_data.gd) -- nothing else
	# needs to be drawn underneath/behind this TextureRect.
	_ship_scene_texture.texture = ShipData.build_ship_scene_texture(GameState.state.ship_build, GameState.state.flag)

	var trim: Dictionary = {}
	if GameState.state.ship_trim:
		trim = ShipData.find_trim(GameState.state.ship_trim)
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL
	style.corner_radius_top_left = 10
	style.corner_radius_top_right = 10
	style.corner_radius_bottom_left = 10
	style.corner_radius_bottom_right = 10
	if not trim.is_empty():
		# Port of renderShipVisual()'s `frame.style.borderColor`/`boxShadow` --
		# purely a cosmetic accent glow around the frame, since there's no
		# hull art to recolor yet (see ShipData.SHIP_TRIM's own comment).
		var trim_color := Color(trim.color)
		style.border_width_left = 4
		style.border_width_top = 4
		style.border_width_right = 4
		style.border_width_bottom = 4
		style.border_color = trim_color
		style.shadow_color = Color(trim_color.r, trim_color.g, trim_color.b, 0.65)
		style.shadow_size = 14
	else:
		style.border_width_left = 2
		style.border_width_top = 2
		style.border_width_right = 2
		style.border_width_bottom = 2
		style.border_color = Palette.PANEL_RIM
	_ship_frame.add_theme_stylebox_override("panel", style)

	var files: Array = ShipData.all_ship_scene_files()
	var loaded := 0
	for f in files:
		if ShipData.get_ship_asset(f) != null:
			loaded += 1
	_ship_status_label.text = "Dock scene art: %d of %d found in assets/ship/ (see README.txt there)." % [loaded, files.size()]

	_refresh_trim_row()


## Port of renderShipTrimPicker(), extended per this task's spec to show
## EVERY trim (not just owned ones, as the pure JS source did) with an
## inline Buy action for anything not owned yet -- a deliberate convenience
## beyond the original, which only let you pick among already-owned trims
## here and made you go to the Shop tab to buy one in the first place.
func _refresh_trim_row() -> void:
	for child in _trim_row.get_children():
		child.queue_free()

	var none_btn := Button.new()
	none_btn.text = "✕ None"
	none_btn.custom_minimum_size = Vector2(100, 64)
	if GameState.state.ship_trim == null:
		none_btn.modulate = Palette.GOLD_LIGHT
	none_btn.pressed.connect(func():
		GameState.state.ship_trim = null
		get_tree().call_group("refreshable", "refresh")
	)
	_trim_row.add_child(none_btn)

	for t in ShipData.SHIP_TRIM:
		_trim_row.add_child(_build_trim_button(t))


func _build_trim_button(t: Dictionary) -> Button:
	var owned: bool = bool(GameState.state.owned_ship_trim.get(t.key, false))
	var btn := Button.new()
	btn.custom_minimum_size = Vector2(0, 64)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.clip_text = true

	var style := StyleBoxFlat.new()
	style.bg_color = Color(t.color)
	style.corner_radius_top_left = 8
	style.corner_radius_top_right = 8
	style.corner_radius_bottom_left = 8
	style.corner_radius_bottom_right = 8
	if owned and GameState.state.ship_trim == t.key:
		style.border_width_left = 3
		style.border_width_top = 3
		style.border_width_right = 3
		style.border_width_bottom = 3
		style.border_color = Palette.GOLD_LIGHT
	btn.add_theme_stylebox_override("normal", style)
	btn.add_theme_stylebox_override("hover", style)
	btn.add_theme_stylebox_override("pressed", style)
	btn.add_theme_stylebox_override("focus", style)

	btn.text = t.label if owned else "%s (Buy %dg)" % [t.label, t.price]
	btn.pressed.connect(_make_trim_handler(t.key, owned))
	return btn


func _make_trim_handler(trim_key: String, owned: bool) -> Callable:
	if owned:
		return func():
			GameState.state.ship_trim = trim_key
			get_tree().call_group("refreshable", "refresh")
	return func(): ShopData.buy_ship_trim(trim_key)


func _build_ship_part_card(c: Dictionary) -> Control:
	var installed: bool = bool(GameState.state.ship_build.get(c.key, false))
	# Non-destructive count (NOT GameState.find_and_consume_class_tier(),
	# which removes the tile from the board -- that would be wrong to call
	# just to decide whether to show a button).
	var available: int = GameState.count_class_tier_on_board("ship", c.key, 8)
	var best: int = GameState.best_ever_tier("ship", c.key)

	var card := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL if installed else Palette.PANEL.darkened(0.15)
	style.border_color = Palette.track_border_color("ship")
	style.border_width_left = 2
	style.border_width_top = 2
	style.border_width_right = 2
	style.border_width_bottom = 2
	style.corner_radius_top_left = 10
	style.corner_radius_top_right = 10
	style.corner_radius_bottom_left = 10
	style.corner_radius_bottom_right = 10
	style.content_margin_left = 12
	style.content_margin_top = 12
	style.content_margin_right = 12
	style.content_margin_bottom = 12
	card.add_theme_stylebox_override("panel", style)

	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	card.add_child(col)

	col.add_child(_build_class_icon(c, "ship", SHIP_PART_ICON_SIZE))

	var label := Label.new()
	label.text = c.label
	label.add_theme_font_size_override("font_size", 22)
	col.add_child(label)

	var rank_lbl := Label.new()
	rank_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if installed:
		rank_lbl.text = "Installed ✓"
	elif best > 0:
		rank_lbl.text = "%s (best so far)" % ThemeData.TRACKS.ship.rank_prefixes[best - 1]
	else:
		rank_lbl.text = "Not merged yet"
	col.add_child(rank_lbl)

	if not installed:
		# Port of renderShipPartsPage()'s real behavior -- it DOES pre-disable
		# this button (`btn.disabled = available===0`), it does not just
		# always show it and rely on install_ship_part()'s own toast.
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(0, 60)
		btn.text = ("Install Legendary (%d ready)" % available) if available > 0 else "Need a Legendary part"
		btn.disabled = available == 0
		btn.pressed.connect(func(): Actions.install_ship_part(c.key))
		col.add_child(btn)

	return card


func _build_class_icon(c: Dictionary, track: String, size: int) -> Control:
	var path: String = ItemsData.class_icon_path(track, c.key)
	var box := Control.new()
	box.custom_minimum_size = Vector2(size, size)
	if ResourceLoader.exists(path):
		var tex := TextureRect.new()
		tex.texture = load(path)
		tex.anchor_right = 1.0
		tex.anchor_bottom = 1.0
		tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		box.add_child(tex)
	else:
		var panel := PanelContainer.new()
		panel.anchor_right = 1.0
		panel.anchor_bottom = 1.0
		var style := StyleBoxFlat.new()
		style.bg_color = Palette.track_color(track)
		style.border_color = Palette.track_border_color(track)
		style.border_width_left = 2
		style.border_width_top = 2
		style.border_width_right = 2
		style.border_width_bottom = 2
		style.corner_radius_top_left = size / 2
		style.corner_radius_top_right = size / 2
		style.corner_radius_bottom_left = size / 2
		style.corner_radius_bottom_right = size / 2
		panel.add_theme_stylebox_override("panel", style)
		var lbl := Label.new()
		lbl.text = c.letter
		lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		panel.add_child(lbl)
		box.add_child(panel)
	return box


# ==================== Flag sub-tab ====================
# Port of renderFlagEditor(). The grid is built ONCE (900 cells, same as the
# JS building 900 divs once) and only recolored afterwards -- see
# _sync_flag_grid_colors()/_on_flag_cell_input(), which deliberately avoid a
# full rebuild per the same "don't lose focus/don't do needless work on
# every paint stroke" reasoning as the name fields above.

func _build_flag_grid() -> void:
	_flag_grid.columns = FlagData.FLAG_W
	_flag_cells.clear()
	for i in range(FlagData.FLAG_W * FlagData.FLAG_H):
		var cell := ColorRect.new()
		cell.custom_minimum_size = Vector2(FLAG_EDIT_CELL_PX, FLAG_EDIT_CELL_PX)
		cell.mouse_filter = Control.MOUSE_FILTER_STOP
		cell.color = _cell_color(null)
		cell.gui_input.connect(_on_flag_cell_input.bind(i, cell))
		_flag_grid.add_child(cell)
		_flag_cells.append(cell)


func _refresh_flag_page() -> void:
	_sync_flag_grid_colors()
	_refresh_flag_palette()
	_refresh_flag_preview()
	if not _custom_color_picker.has_focus():
		var current = GameState.state.flag_current_color
		_custom_color_picker.color = Color(current) if current else Color("#1A1512")


func _cell_color(hex) -> Color:
	if hex == null or hex == "":
		return Color(0, 0, 0, 0) # "transparent" -- the frame behind shows through, same as the JS's CSS value
	return Color(hex)


func _sync_flag_grid_colors() -> void:
	var flag: Array = GameState.state.flag
	for i in range(_flag_cells.size()):
		_flag_cells[i].color = _cell_color(flag[i] if i < flag.size() else null)


func _on_flag_cell_input(event: InputEvent, idx: int, cell: ColorRect) -> void:
	var painting := false
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		painting = true
	elif event is InputEventMouseMotion and (event.button_mask & MOUSE_BUTTON_MASK_LEFT) != 0:
		painting = true # click-and-drag painting, same as the JS's mousedown+mouseenter pair
	if not painting:
		return

	# Port of paintFlagCell(idx, cellEl): touches only the data (via
	# FlagData.paint_flag_cell, which reads flag_current_color itself) plus
	# this ONE cell's own visual -- deliberately not a full refresh()/
	# renderAll(), which would be wasteful mid-drag and would also scrap
	# every other cell's Control node for no reason.
	FlagData.paint_flag_cell(idx)
	cell.color = _cell_color(GameState.state.flag_current_color)
	_refresh_flag_preview()


func _refresh_flag_palette() -> void:
	for child in _flag_palette_row.get_children():
		child.queue_free()

	for p in FlagData.FLAG_PALETTE:
		_flag_palette_row.add_child(_build_palette_swatch(p.color, p.key))

	var eraser := Button.new()
	eraser.custom_minimum_size = Vector2(56, 56)
	eraser.text = "✕"
	eraser.tooltip_text = "Eraser"
	if GameState.state.flag_current_color == null:
		eraser.modulate = Palette.GOLD_LIGHT
	eraser.pressed.connect(_make_color_handler(null))
	_flag_palette_row.add_child(eraser)


func _build_palette_swatch(color_hex: String, key: String) -> Button:
	var sw := Button.new()
	sw.custom_minimum_size = Vector2(56, 56)
	sw.tooltip_text = key
	var style := StyleBoxFlat.new()
	style.bg_color = Color(color_hex)
	style.corner_radius_top_left = 8
	style.corner_radius_top_right = 8
	style.corner_radius_bottom_left = 8
	style.corner_radius_bottom_right = 8
	if GameState.state.flag_current_color == color_hex:
		style.border_width_left = 3
		style.border_width_top = 3
		style.border_width_right = 3
		style.border_width_bottom = 3
		style.border_color = Palette.GOLD_LIGHT
	sw.add_theme_stylebox_override("normal", style)
	sw.add_theme_stylebox_override("hover", style)
	sw.add_theme_stylebox_override("pressed", style)
	sw.add_theme_stylebox_override("focus", style)
	sw.pressed.connect(_make_color_handler(color_hex))
	return sw


func _make_color_handler(color_hex) -> Callable:
	return func():
		GameState.state.flag_current_color = color_hex
		# Only the palette row's own highlight depends on flag_current_color
		# (and the custom color picker, resynced on the next full refresh) --
		# no need for a full call_group("refreshable","refresh") here.
		_refresh_flag_palette()


func _on_custom_color_changed(color: Color) -> void:
	GameState.state.flag_current_color = "#" + color.to_html(false)
	_refresh_flag_palette()


func _refresh_flag_preview() -> void:
	_flag_preview_texture.texture = FlagData.render_flag_to_image(GameState.state.flag, FLAG_PREVIEW_CELL_PX)
