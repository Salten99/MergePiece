extends Control
## Main — the game's root scene. Port of js/render-shell.js.
##
## Owns the header (currencies row, avatar + flag thumbnails, subtitle line,
## header-nav quick-access buttons) and the main tab bar, and hosts every
## other screen as a lazily-instanced child of `ScreenContainer`, toggling
## `visible` on whichever one matches `GameState.state.active_tab`.
##
## Mirrors renderHeader() / headerSubtitle() / renderHeaderNav() /
## renderTabs() from render-shell.js. The JS rebuilt the nav/tab buttons
## from scratch (`innerHTML = ''`) on every renderAll() because it was
## working with the DOM; here the buttons are built once in `_ready()` and
## `refresh()` only restyles them (active/locked state, label, values) —
## same end result, no need to tear down and recreate Godot nodes each time.

# ---------------------------------------------------------------------------
# Lazy screen loading — REQUIRED so Main.tscn tolerates sibling scenes that
# may not exist on disk yet (other screens are being built concurrently).
# ---------------------------------------------------------------------------
const SCREEN_SCENES := {
	"merge": "res://scenes/MergeBoard.tscn",
	"crew": "res://scenes/CrewScreen.tscn",
	"ship": "res://scenes/ShipScreen.tscn",
	"shop": "res://scenes/ShopScreen.tscn",
	"fleet": "res://scenes/FleetScreen.tscn",
	"homeisland": "res://scenes/HomeIslandScreen.tscn",
	"galley": "res://scenes/GalleyScreen.tscn",
	"logbook": "res://scenes/LogbookScreen.tscn",
	"worldmap": "res://scenes/WorldMapScreen.tscn",
	"info": "res://scenes/InfoScreen.tscn",
	"avatar": "res://scenes/CharacterScreen.tscn",
}
var _screen_instances := {}

# Human-readable names for the "Coming soon" placeholder fallback.
const SCREEN_LABELS := {
	"merge": "Merge Deck",
	"crew": "Crew",
	"ship": "Ship",
	"shop": "Shop",
	"fleet": "Fleet",
	"homeisland": "Home Island",
	"galley": "Galley",
	"logbook": "Logbook",
	"worldmap": "World Map",
	"info": "How to Play",
	"avatar": "Character",
}

# ---------------------------------------------------------------------------
# Tab bar defs — mirrors the `defs` array in renderTabs(). Fleet and Home
# Island are statically locked (see the JS comment this is ported from:
# held back for a raids/treasure-hunts mechanic that hasn't been designed
# yet). Galley's lock is dynamic, based on `GameState.state.galley_unlocked`.
# ---------------------------------------------------------------------------
const TAB_DEFS := [
	{"key": "merge", "label": "Merge Deck"},
	{"key": "crew", "label": "Crew"},
	{"key": "ship", "label": "Ship"},
	{"key": "shop", "label": "Shop"},
	{"key": "fleet", "label": "Fleet", "locked": true},
	{"key": "homeisland", "label": "Home Island", "locked": true},
	{"key": "galley", "label": "Galley"}, # locked dynamically, see _is_tab_locked()
]

# Header-nav defs — mirrors the `defs` array in renderHeaderNav(). Character,
# Logbook, and World Map live up here (level with the title) rather than in
# the main tab bar since they're reference/customization screens, not core
# gameplay tabs. The Save button is appended separately, same as JS.
const HEADER_NAV_DEFS := [
	{"key": "logbook", "label": "Logbook"},
	{"key": "worldmap", "label": "World Map"},
	{"key": "info", "label": "How to Play"},
]

# Currency dot colors. Reuses named Palette colors wherever one exists;
# "ledger" and "bounty" have no dedicated named Palette constant (the
# original CSS used bespoke purple/green dot gradients not tied to any
# `:root` custom property), so the closest existing Palette constant
# (TRACK_SUPPLIES_FILL, a similar purple) is reused for ledger, and a
# literal color matching the source CSS's green bounty dot is kept for
# bounty since nothing in Palette is a green.
var _currency_defs: Array = []

# Built once in _ready(), referenced on every refresh().
var _currency_value_labels := {}
var _nav_buttons := {}
var _tab_buttons := {}
var _avatar_rig: Control = null
var _missing_label: Label = null


func _ready() -> void:
	add_to_group("refreshable")

	_currency_defs = [
		{"key": "gold", "letter": "G", "color": Palette.GOLD},
		{"key": "renown", "letter": "R", "color": Palette.TEAL},
		{"key": "ledger", "letter": "L", "color": Palette.TRACK_SUPPLIES_FILL},
		{"key": "power", "letter": "⚔", "color": Palette.RUST},
		{"key": "bounty", "letter": "$", "color": Color("#3f7a3d")},
	]

	_build_currencies()
	_build_header_nav()
	_build_tab_bar()

	_missing_label = %MissingScreenLabel
	_missing_label.visible = false

	%AvatarButton.pressed.connect(_on_avatar_pressed)
	_avatar_rig = %AvatarButton.get_node("AvatarRigInstance")

	GameState.load_game()
	# Deferred: at this point Godot is still finishing setup of Main's own
	# scene tree (we're mid-instantiation of the main scene), and show_tab()
	# -> refresh() -> _ensure_screen() needs to add_child() a freshly
	# instanced screen under %ScreenContainer. Doing that synchronously here
	# throws "Parent node is busy setting up children" — deferring one frame
	# sidesteps it cleanly.
	show_tab.call_deferred(GameState.state.active_tab)


## Switches the active tab/screen and repaints everything. Used both for
## the initial boot (_ready) and every nav/tab click.
func show_tab(key: String) -> void:
	GameState.state.active_tab = key
	refresh()


## Re-draws the header (currencies, avatar thumbnail, flag thumbnail,
## subtitle, nav/tab active-states) and re-applies the current tab's
## visibility. Added to the "refreshable" group so Actions can repaint
## this along with every other screen after a state mutation.
func refresh() -> void:
	_refresh_header()
	_refresh_header_nav()
	_refresh_tab_bar()
	_apply_active_tab()


# ---------------------------------------------------------------------------
# Header: currencies, avatar, flag, subtitle
# ---------------------------------------------------------------------------

func _build_currencies() -> void:
	var row: HFlowContainer = %CurrenciesRow
	for child in row.get_children():
		child.queue_free()
	_currency_value_labels.clear()

	for def in _currency_defs:
		var chip := PanelContainer.new()
		var chip_style := StyleBoxFlat.new()
		chip_style.bg_color = Color(1, 1, 1, 0.4)
		chip_style.border_color = Palette.PARCHMENT_SHADOW
		chip_style.set_border_width_all(1)
		chip_style.set_corner_radius_all(999)
		chip_style.content_margin_left = 10
		chip_style.content_margin_right = 14
		chip_style.content_margin_top = 6
		chip_style.content_margin_bottom = 6
		chip.add_theme_stylebox_override("panel", chip_style)

		var hbox := HBoxContainer.new()
		hbox.add_theme_constant_override("separation", 7)
		chip.add_child(hbox)

		var dot := PanelContainer.new()
		dot.custom_minimum_size = Vector2(28, 28)
		var dot_style := StyleBoxFlat.new()
		dot_style.bg_color = def.color
		dot_style.set_corner_radius_all(14)
		dot.add_theme_stylebox_override("panel", dot_style)
		var dot_label := Label.new()
		dot_label.text = def.letter
		dot_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		dot_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		dot_label.add_theme_color_override("font_color", Color.WHITE)
		dot_label.add_theme_font_size_override("font_size", 16)
		dot.add_child(dot_label)
		hbox.add_child(dot)

		var val_label := Label.new()
		val_label.text = "0"
		val_label.add_theme_color_override("font_color", Palette.INK)
		val_label.add_theme_font_size_override("font_size", 24)
		val_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		hbox.add_child(val_label)

		row.add_child(chip)
		_currency_value_labels[def.key] = val_label


func _refresh_header() -> void:
	var state: Dictionary = GameState.state

	_currency_value_labels["gold"].text = GameState.fmt(state.get("gold", 0))
	_currency_value_labels["renown"].text = GameState.fmt(state.get("renown", 0))
	_currency_value_labels["ledger"].text = GameState.fmt(state.get("ledger", 0))
	_currency_value_labels["power"].text = GameState.fmt(state.get("combat_power", 0))
	_currency_value_labels["bounty"].text = GameState.fmt(state.get("bounty", 0))

	if _avatar_rig and _avatar_rig.has_method("set_choices"):
		_avatar_rig.set_choices(CrewData.captain_avatar_choices())

	var flag_tex: ImageTexture = FlagData.render_flag_to_image(state.get("flag", []), 3)
	%FlagThumb.texture = flag_tex

	%SubtitleLabel.text = _header_subtitle()


## Port of headerSubtitle(). Falls back to the flavor default once none of
## player_name/crew_name/ship_name have been set.
func _header_subtitle() -> String:
	var state: Dictionary = GameState.state
	var bits: Array[String] = []
	var level: String = ThemeData.bounty_level() if float(state.get("bounty", 0)) > 0 else ""

	if state.get("player_name", ""):
		var captain_bit := "Captain %s" % state.player_name
		if level != "":
			captain_bit += " (%s)" % level
		bits.append(captain_bit)
	if state.get("crew_name", ""):
		bits.append("of the %s" % state.crew_name)
	if state.get("ship_name", ""):
		bits.append("aboard the %s" % state.ship_name)

	return " ".join(bits) if not bits.is_empty() else "Merge of the Free Seas"


func _on_avatar_pressed() -> void:
	show_tab("avatar")


# ---------------------------------------------------------------------------
# Header nav: Logbook / World Map / How to Play / Save
# ---------------------------------------------------------------------------

func _build_header_nav() -> void:
	var row: HFlowContainer = %HeaderNavRow
	for child in row.get_children():
		child.queue_free()
	_nav_buttons.clear()

	for def in HEADER_NAV_DEFS:
		var btn := Button.new()
		btn.text = def.label
		btn.focus_mode = Control.FOCUS_NONE
		btn.pressed.connect(func(): show_tab(def.key))
		row.add_child(btn)
		_nav_buttons[def.key] = btn

	var save_btn := Button.new()
	save_btn.text = "💾 Save"
	save_btn.focus_mode = Control.FOCUS_NONE
	save_btn.pressed.connect(_on_save_pressed)
	row.add_child(save_btn)
	_nav_buttons["__save__"] = save_btn


func _on_save_pressed() -> void:
	GameState.save_game()


func _refresh_header_nav() -> void:
	var active_tab: String = GameState.state.active_tab
	for def in HEADER_NAV_DEFS:
		var btn: Button = _nav_buttons[def.key]
		if active_tab == def.key:
			btn.add_theme_stylebox_override("normal", _navbtn_style_active())
			btn.add_theme_stylebox_override("hover", _navbtn_style_active())
			btn.add_theme_stylebox_override("pressed", _navbtn_style_active())
			btn.add_theme_color_override("font_color", Palette.PARCHMENT)
			btn.add_theme_color_override("font_hover_color", Palette.PARCHMENT)
		else:
			btn.add_theme_stylebox_override("normal", _navbtn_style_inactive())
			btn.add_theme_stylebox_override("hover", _navbtn_style_inactive_hover())
			btn.add_theme_stylebox_override("pressed", _navbtn_style_inactive_hover())
			btn.add_theme_color_override("font_color", Palette.INK_SOFT)
			btn.add_theme_color_override("font_hover_color", Palette.INK)

	# Save button keeps its own distinct gold-tinted look regardless of
	# active tab, matching `.header-save-btn` in the source CSS.
	var save_btn: Button = _nav_buttons["__save__"]
	save_btn.add_theme_stylebox_override("normal", _navbtn_style_save())
	save_btn.add_theme_stylebox_override("hover", _navbtn_style_save())
	save_btn.add_theme_stylebox_override("pressed", _navbtn_style_save())
	save_btn.add_theme_color_override("font_color", Palette.GOLD)
	save_btn.add_theme_color_override("font_hover_color", Palette.GOLD_LIGHT)


func _navbtn_style_active() -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = Palette.PANEL
	s.set_corner_radius_all(8)
	s.content_margin_left = 13
	s.content_margin_right = 13
	s.content_margin_top = 8
	s.content_margin_bottom = 8
	return s


func _navbtn_style_inactive() -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = Color(0, 0, 0, 0.07)
	s.set_corner_radius_all(8)
	s.content_margin_left = 13
	s.content_margin_right = 13
	s.content_margin_top = 8
	s.content_margin_bottom = 8
	return s


func _navbtn_style_inactive_hover() -> StyleBoxFlat:
	var s := _navbtn_style_inactive()
	s.bg_color = Color(0, 0, 0, 0.13)
	return s


func _navbtn_style_save() -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = Color(Palette.GOLD_LIGHT, 0.22)
	s.set_corner_radius_all(8)
	s.content_margin_left = 13
	s.content_margin_right = 13
	s.content_margin_top = 8
	s.content_margin_bottom = 8
	return s


# ---------------------------------------------------------------------------
# Main tab bar
# ---------------------------------------------------------------------------

func _build_tab_bar() -> void:
	var row: HBoxContainer = %TabBarRow
	for child in row.get_children():
		child.queue_free()
	_tab_buttons.clear()

	for def in TAB_DEFS:
		var btn := Button.new()
		btn.text = def.label
		btn.focus_mode = Control.FOCUS_NONE
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.clip_text = true
		if not def.get("locked", false):
			btn.pressed.connect(func(): show_tab(def.key))
		row.add_child(btn)
		_tab_buttons[def.key] = btn


## Fleet and Home Island are statically locked; Galley is locked dynamically
## off `GameState.state.galley_unlocked`.
func _is_tab_locked(def: Dictionary) -> bool:
	if def.get("locked", false):
		return true
	if def.key == "galley":
		return not GameState.state.get("galley_unlocked", false)
	return false


func _refresh_tab_bar() -> void:
	var active_tab: String = GameState.state.active_tab
	for def in TAB_DEFS:
		var btn: Button = _tab_buttons[def.key]
		var locked := _is_tab_locked(def)
		btn.disabled = locked
		btn.text = def.label + (" 🔒" if locked else "")

		var style: StyleBoxFlat
		var font_color: Color
		if locked:
			style = _tabbtn_style_locked()
			font_color = Palette.LOCKED
		elif active_tab == def.key:
			style = _tabbtn_style_active()
			font_color = Palette.PARCHMENT
		else:
			style = _tabbtn_style_inactive()
			font_color = Palette.INK_SOFT

		btn.add_theme_stylebox_override("normal", style)
		btn.add_theme_stylebox_override("hover", style)
		btn.add_theme_stylebox_override("pressed", style)
		btn.add_theme_stylebox_override("disabled", style)
		btn.add_theme_color_override("font_color", font_color)
		btn.add_theme_color_override("font_hover_color", font_color)
		btn.add_theme_color_override("font_disabled_color", font_color)


func _tabbtn_style_active() -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = Palette.PANEL
	s.corner_radius_top_left = 10
	s.corner_radius_top_right = 10
	s.content_margin_left = 16
	s.content_margin_right = 16
	s.content_margin_top = 9
	s.content_margin_bottom = 9
	return s


func _tabbtn_style_inactive() -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = Color(0, 0, 0, 0)
	s.corner_radius_top_left = 10
	s.corner_radius_top_right = 10
	s.content_margin_left = 16
	s.content_margin_right = 16
	s.content_margin_top = 9
	s.content_margin_bottom = 9
	return s


func _tabbtn_style_locked() -> StyleBoxFlat:
	var s := _tabbtn_style_inactive()
	return s


# ---------------------------------------------------------------------------
# Screen container — lazy instancing so Main.tscn tolerates sibling scenes
# that don't exist on disk yet.
# ---------------------------------------------------------------------------

func _ensure_screen(key: String) -> Node:
	if _screen_instances.has(key):
		return _screen_instances[key]
	var path = SCREEN_SCENES.get(key)
	if path == null or not ResourceLoader.exists(path):
		return null
	var inst = load(path).instantiate()
	%ScreenContainer.add_child(inst)
	inst.visible = false
	_screen_instances[key] = inst
	return inst


func _apply_active_tab() -> void:
	var key: String = GameState.state.active_tab
	for k in _screen_instances.keys():
		_screen_instances[k].visible = false

	var inst := _ensure_screen(key)
	if inst:
		inst.visible = true
		_missing_label.visible = false
	else:
		_missing_label.visible = true
		_missing_label.text = "Coming soon — %s" % SCREEN_LABELS.get(key, key.capitalize())
