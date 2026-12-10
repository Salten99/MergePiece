extends Control
## scripts/ui/logbook_screen.gd
## Ported from renderLogbookTab() + renderFruitLogSection() in
## js/render-shop-logbook.js.
##
## Reached via the header nav "Logbook" button, NOT the main tab bar (see
## PORTING_SPEC.md's source map) -- the game's reference/collection screen:
## every rank ever reached per track/class (permanent -- GameState.best_ever
## never regresses even if the board tile itself later gets cashed in or
## re-merged), which Wardrobe pieces are unlocked account-wide, and the
## full 120-entry Magic Fruits catalog.
##
## The original was one long `.homebase-wrap` column. On a 1080-wide phone
## screen that reads fine for the handful of track/wardrobe sections but
## not for 120 Magic Fruits, so this port splits the page into a
## TabContainer ("Ranks & Wardrobe" / "Magic Fruits") with the shared
## summary header pinned above both tabs, each tab holding its own
## ScrollContainer and its content grouped into clearly labeled
## category/subcategory chunks -- genuinely browsable instead of one
## enormous scroll.

## Emitted when the player taps Back. Mirrors backToMainButton() in the
## source (renderLogbookTab() is the only one of this file's two screens
## that calls it -- the Shop screen is reached from the main tab bar
## instead and has no such button). Main.tscn's own navigation script can
## connect to this; failing that, hiding this screen directly is still a
## reasonable default so the button always does *something* sensible.
signal back_requested

@onready var _header: VBoxContainer = %HeaderVBox
@onready var _ranks_vbox: VBoxContainer = %RanksVBox
@onready var _fruits_vbox: VBoxContainer = %FruitsVBox
@onready var _tabs: TabContainer = $Root/Tabs

const _PROGRESS_TRACKS := ["crew", "treasure", "ship", "supplies"]
const _FRUIT_TOP_CATEGORIES := ["elemental", "animal", "other"]
const _ANIMAL_SUBCATEGORIES := ["regular", "mythical", "ancient"]


func _ready() -> void:
	add_to_group("refreshable")
	_tabs.set_tab_title(0, "Ranks & Wardrobe")
	_tabs.set_tab_title(1, "Magic Fruits")
	# Deferred: if this screen happens to be (or be inside) a scene that's
	# still entering the tree when _ready() runs, populating the tab
	# containers with add_child() calls RIGHT NOW can hit Godot's "Parent
	# node is busy setting up children" error. Deferring one idle frame
	# sidesteps that regardless of how/when this screen gets instantiated.
	refresh.call_deferred()


func refresh() -> void:
	for c in _header.get_children():
		c.queue_free()
	for c in _ranks_vbox.get_children():
		c.queue_free()
	for c in _fruits_vbox.get_children():
		c.queue_free()

	_build_header()
	_build_ranks_tab()
	_build_fruits_tab()


# ---------------- Shared summary header (always visible, above both tabs) ----------------

func _build_header() -> void:
	var back_btn := Button.new()
	back_btn.text = "← Back"
	back_btn.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	back_btn.pressed.connect(_on_back_pressed)
	_header.add_child(back_btn)

	var title := Label.new()
	title.text = "📜 Logbook"
	title.add_theme_font_size_override("font_size", 38)
	title.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	_header.add_child(title)

	var total_reached := 0
	var total_max := 0
	for t in _PROGRESS_TRACKS:
		for c in ThemeData.TRACKS[t].classes:
			total_reached += GameState.best_ever_tier(t, c.key)
			total_max += 8
	var pct: int = int(round((float(total_reached) / float(total_max)) * 100.0)) if total_max > 0 else 0

	var sub := Label.new()
	sub.text = "Every rank you've ever reached, permanently recorded — %d of %d tier milestones logged (%d%%) across Crew, Treasure, Ship, and Supplies." % [total_reached, total_max, pct]
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	_header.add_child(sub)

	var bar := ProgressBar.new()
	bar.min_value = 0
	bar.max_value = 100
	bar.value = pct
	bar.show_percentage = true
	_header.add_child(bar)


func _on_back_pressed() -> void:
	back_requested.emit()
	visible = false


# ---------------- Tab 1: per-track ranks + wardrobe ----------------

func _build_ranks_tab() -> void:
	for t in _PROGRESS_TRACKS:
		var cfg: Dictionary = ThemeData.TRACKS[t]
		var track_reached := 0
		for c in cfg.classes:
			track_reached += GameState.best_ever_tier(t, c.key)

		_ranks_vbox.add_child(_section_title("%s — %d / %d" % [cfg.label, track_reached, cfg.classes.size() * 8]))

		var grid := _new_grid()
		for c in cfg.classes:
			var best: int = GameState.best_ever_tier(t, c.key)
			grid.add_child(_make_class_card(t, c, best))
		_ranks_vbox.add_child(grid)

	_ranks_vbox.add_child(_build_wardrobe_section())


## One track/class rank card: icon, label, current rank name (or "Not yet
## found"), and an 8-pip row mirroring the source's `.logbook-pip-row`.
func _make_class_card(track: String, cls: Dictionary, best: int) -> PanelContainer:
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.PARCHMENT if best > 0 else Palette.PARCHMENT_DARK
	sb.border_color = Palette.GOLD if best > 0 else Palette.PARCHMENT_SHADOW
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", sb)
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 6)
	panel.add_child(vbox)

	var icon_center := CenterContainer.new()
	icon_center.add_child(_class_icon(track, cls, best))
	vbox.add_child(icon_center)

	var label := Label.new()
	label.text = cls.label
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Palette.INK)
	vbox.add_child(label)

	var rank_lbl := Label.new()
	if best > 0:
		rank_lbl.text = "%s (%d/8)" % [ItemsData.class_rank_label(track, cls.key, best), best]
	else:
		rank_lbl.text = "Not yet found"
	rank_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rank_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rank_lbl.add_theme_font_size_override("font_size", 16)
	rank_lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	vbox.add_child(rank_lbl)

	var pip_row := HBoxContainer.new()
	pip_row.alignment = BoxContainer.ALIGNMENT_CENTER
	pip_row.add_theme_constant_override("separation", 3)
	for i in range(8):
		var pip := ColorRect.new()
		pip.custom_minimum_size = Vector2(10, 10)
		pip.color = Palette.GOLD if i < best else Palette.LOCKED
		pip_row.add_child(pip)
	vbox.add_child(pip_row)

	return panel


## Icon for a track+class card. Supplies > Fresh Water ships real per-tier
## art (tiered_item_icon_path()'s one real exception -- see ItemsData's
## header comment); every other class has no drawn icon art yet, so this
## falls back to the class's `letter` monogram in a small colored badge --
## the same visual language as a merge tile itself (ThemeData: "The
## `letter` field drives the 2-character monogram on each merge tile --
## tier is shown separately via the ring/pips", which the 8-pip row below
## this icon mirrors). Reuses Palette.track_color()/track_border_color()
## so the badge reads as the same track accent everywhere else in the game.
func _class_icon(track: String, cls: Dictionary, best: int) -> Control:
	var icon_path := ""
	if best > 0:
		icon_path = ItemsData.tiered_item_icon_path(track, cls.key, best)
	if icon_path == "":
		var class_path := ItemsData.class_icon_path(track, cls.key)
		if ResourceLoader.exists(class_path):
			icon_path = class_path

	if icon_path != "":
		var tex := TextureRect.new()
		tex.texture = load(icon_path)
		tex.custom_minimum_size = Vector2(56, 56)
		tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		return tex

	var badge := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.track_color(track)
	sb.border_color = Palette.track_border_color(track)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(6)
	badge.add_theme_stylebox_override("panel", sb)
	badge.custom_minimum_size = Vector2(56, 56)

	var lbl := Label.new()
	lbl.text = cls.letter
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.add_theme_color_override("font_color", Palette.INK)
	badge.add_child(lbl)
	return badge


## Hair/Hat/Outfit unlock status -- a flat chip list (`.avatar-asset-list`
## in the source), wrapped in an HFlowContainer so it actually wraps across
## lines at phone width instead of overflowing.
func _build_wardrobe_section() -> VBoxContainer:
	var section := VBoxContainer.new()
	section.add_theme_constant_override("separation", 10)

	var wardrobe_options: Array = []
	for o in AvatarData.HAIR:
		wardrobe_options.append({"o": o, "cat": "hair", "cat_label": "Hair"})
	for o in AvatarData.HAT:
		wardrobe_options.append({"o": o, "cat": "hat", "cat_label": "Hat"})
	for o in AvatarData.OUTFIT:
		wardrobe_options.append({"o": o, "cat": "outfit", "cat_label": "Outfit"})

	var unlocked_count := 0
	for e in wardrobe_options:
		if GameState.is_avatar_option_unlocked(e.o, e.cat):
			unlocked_count += 1

	section.add_child(_section_title("Wardrobe — %d / %d" % [unlocked_count, wardrobe_options.size()]))

	var flow := HFlowContainer.new()
	flow.add_theme_constant_override("h_separation", 10)
	flow.add_theme_constant_override("v_separation", 10)
	for e in wardrobe_options:
		var unlocked: bool = GameState.is_avatar_option_unlocked(e.o, e.cat)
		flow.add_child(_make_wardrobe_chip(e.cat_label, e.o, unlocked))
	section.add_child(flow)

	return section


func _make_wardrobe_chip(cat_label: String, opt: Dictionary, unlocked: bool) -> PanelContainer:
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.TEAL if unlocked else Palette.PARCHMENT_DARK
	sb.set_corner_radius_all(14)
	sb.set_content_margin_all(10)
	panel.add_theme_stylebox_override("panel", sb)

	var lbl := Label.new()
	lbl.add_theme_font_size_override("font_size", 16)
	if unlocked:
		lbl.text = "✓ %s: %s" % [cat_label, opt.label]
		lbl.add_theme_color_override("font_color", Palette.PARCHMENT)
	else:
		var hint: String = opt.get("unlock", {}).get("hint", "")
		lbl.text = "🔒 %s: %s — %s" % [cat_label, opt.label, hint]
		lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	panel.add_child(lbl)
	return panel


# ---------------- Tab 2: Magic Fruits (renderFruitLogSection in the source) ----------------

func _build_fruits_tab() -> void:
	var found_count: int = GameState.state.fruits_found.size()

	var head := Label.new()
	head.text = "🍈 Magic Fruits — %d / %d discovered" % [found_count, FruitData.FRUIT_POOL.size()]
	head.add_theme_font_size_override("font_size", 30)
	head.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	_fruits_vbox.add_child(head)

	# Permanent and never spoiler-free (see FruitData's own header comment
	# and state.fruits_found in game_state.gd): once a fruit turns up its
	# full flavor text is known forever, eaten or not. This port goes
	# further than the original page (which simply omitted undiscovered
	# fruits from the list entirely) by also showing a "???" placeholder
	# for every fruit still unfound, grouped into its real category --
	# that grouping alone isn't a spoiler, but the name/power text behind
	# it never shows until GameState.state.fruits_found actually has the
	# key.
	var sub := Label.new()
	sub.text = "Rare, one-of-a-kind fruits turned up in treasure hauls or found already on a new recruit. A fruit's power is known the moment it's found, eaten or not — undiscovered fruits stay a complete mystery until then."
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	_fruits_vbox.add_child(sub)

	for cat in _FRUIT_TOP_CATEGORIES:
		var in_cat: Array = FruitData.FRUIT_POOL.filter(func(f): return f.category == cat)
		var found_in_cat := 0
		for f in in_cat:
			if GameState.state.fruits_found.has(f.key):
				found_in_cat += 1

		_fruits_vbox.add_child(_section_title("%s — %d / %d" % [FruitData.FRUIT_CATEGORY_LABELS[cat], found_in_cat, in_cat.size()]))

		if cat == "animal":
			# Further split into Regular / Mythical / Ancient so 40 animal
			# fruits stay browsable instead of one undifferentiated grid.
			for sub_cat in _ANIMAL_SUBCATEGORIES:
				var sub_list: Array = in_cat.filter(func(f): return f.subcategory == sub_cat)
				var sub_header := Label.new()
				sub_header.text = FruitData.FRUIT_SUBCATEGORY_LABELS[sub_cat]
				sub_header.add_theme_font_size_override("font_size", 20)
				sub_header.add_theme_color_override("font_color", Palette.TEAL_LIGHT)
				_fruits_vbox.add_child(sub_header)

				var sub_grid := _new_grid()
				for f in sub_list:
					sub_grid.add_child(_make_fruit_card(f))
				_fruits_vbox.add_child(sub_grid)
		else:
			var grid := _new_grid()
			for f in in_cat:
				grid.add_child(_make_fruit_card(f))
			_fruits_vbox.add_child(grid)


## A single Magic Fruit card. Found: full name, subtitle, power text,
## derived combat stats/effects, and who (if anyone) has eaten it.
## Undiscovered: a "???" silhouette only -- see the never-spoiler-free
## note on _build_fruits_tab() above.
func _make_fruit_card(fruit: Dictionary) -> PanelContainer:
	var found: bool = GameState.state.fruits_found.has(fruit.key)

	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.PARCHMENT if found else Palette.PARCHMENT_SHADOW
	sb.border_color = Palette.GOLD if found else Palette.LOCKED
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", sb)
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 4)
	panel.add_child(vbox)

	if not found:
		var mystery := Label.new()
		mystery.text = "???"
		mystery.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		mystery.add_theme_font_size_override("font_size", 22)
		mystery.add_theme_color_override("font_color", Palette.INK_SOFT)
		vbox.add_child(mystery)

		var undiscovered := Label.new()
		undiscovered.text = "Undiscovered"
		undiscovered.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		undiscovered.add_theme_font_size_override("font_size", 14)
		undiscovered.add_theme_color_override("font_color", Palette.LOCKED)
		vbox.add_child(undiscovered)
		return panel

	var name_lbl := Label.new()
	name_lbl.text = fruit.name
	name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	name_lbl.add_theme_color_override("font_color", Palette.INK)
	vbox.add_child(name_lbl)

	var subtitle_lbl := Label.new()
	subtitle_lbl.text = FruitData.fruit_subtitle(fruit)
	subtitle_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle_lbl.add_theme_font_size_override("font_size", 15)
	subtitle_lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	vbox.add_child(subtitle_lbl)

	var power_lbl := Label.new()
	power_lbl.text = fruit.power
	power_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	power_lbl.add_theme_font_size_override("font_size", 15)
	power_lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	vbox.add_child(power_lbl)

	var stats: Dictionary = FruitData.fruit_combat_stats(fruit)
	var stats_lbl := Label.new()
	stats_lbl.text = "+%d ATK / +%d DEF / +%d HP" % [stats.atk, stats.def, stats.hp]
	stats_lbl.add_theme_font_size_override("font_size", 14)
	stats_lbl.add_theme_color_override("font_color", Palette.TEAL_LIGHT)
	vbox.add_child(stats_lbl)

	var effects: Array = FruitData.fruit_effects(fruit)
	var effect_labels: Array = []
	for e in effects:
		effect_labels.append(e.label)
	var effects_lbl := Label.new()
	effects_lbl.text = " · ".join(effect_labels)
	effects_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	effects_lbl.add_theme_font_size_override("font_size", 14)
	effects_lbl.add_theme_color_override("font_color", Palette.TEAL_LIGHT)
	vbox.add_child(effects_lbl)

	var owner = GameState.fruit_owner(fruit.key)
	var owner_lbl := Label.new()
	if owner:
		var owner_label: String = owner
		for c in ThemeData.TRACKS.crew.classes:
			if c.key == owner:
				owner_label = c.label
				break
		owner_lbl.text = "🍈 Eaten by %s" % owner_label
		owner_lbl.add_theme_color_override("font_color", Palette.RUST_LIGHT)
	else:
		owner_lbl.text = "🍈 Unclaimed — still edible"
		owner_lbl.add_theme_color_override("font_color", Palette.GOLD)
	owner_lbl.add_theme_font_size_override("font_size", 14)
	vbox.add_child(owner_lbl)

	return panel


# ---------------- Shared small-widget helpers ----------------

func _section_title(text: String) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", 26)
	l.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	return l


func _new_grid() -> GridContainer:
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 14)
	return grid
