extends Control
## CrewScreen — Crew tab. Ported from renderCrew() + renderCrewVisual() in
## js/render-crew-ship.js.
##
## Shows the player's own Captain (a dedicated hero card driven by
## CrewData.captain_avatar_choices(), since the Captain is the player, not
## a recruit — see state.crew_recruited.captain, permanently true), the
## Recruits-Waiting list (met on islands, awaiting Recruit/Dismiss — see
## renderRecruitCandidates() in the original, which actually lived in
## render-merge.js but is called from here too), any Unclaimed Magic Fruits
## waiting to be offered to someone, the crew quarters room visual (see
## CrewData.CREW_ROOM / CREW_ROOM_POSITIONS), and a card per crew class
## showing rank/recruited state/Magic Fruit/bounty, each opening the shared
## WardrobePopup (see wardrobe_popup.gd) to customize that member's look.
##
## This screen always calls WardrobePopup.open_for(<role_key>) -- including
## open_for("captain") for the player's own card -- rather than
## open_for(null), because captain_avatar_choices()/crew_wardrobe_for() are
## the real, working source of truth for the Captain's hair/hat/outfit (see
## the NOTE atop wardrobe_popup.gd). open_for(null) is reserved for
## whatever the Character screen does with avatar fields that live directly
## in state.avatar.

const AVATAR_RIG_SCENE := preload("res://scenes/components/AvatarRig.tscn")

@onready var _background: ColorRect = %Background
@onready var _crew_name_input: LineEdit = %CrewNameInput
@onready var _captain_avatar_rig = %CaptainAvatarRig
@onready var _captain_name_label: Label = %CaptainNameLabel
@onready var _captain_rank_label: Label = %CaptainRankLabel
@onready var _captain_bounty_label: Label = %CaptainBountyLabel
@onready var _captain_customize_button: Button = %CaptainCustomizeButton
@onready var _recruit_section: VBoxContainer = %RecruitCandidatesSection
@onready var _fruits_section: VBoxContainer = %UnclaimedFruitsSection
@onready var _room_area: Control = %RoomArea
@onready var _room_note_label: Label = %RoomNoteLabel
@onready var _crew_grid: GridContainer = %CrewGrid
@onready var _wardrobe_popup = %WardrobePopup


func _ready() -> void:
	add_to_group("refreshable")
	_background.color = Palette.BG_DEEP
	_crew_name_input.text_changed.connect(_on_crew_name_changed)
	_captain_customize_button.pressed.connect(func(): _wardrobe_popup.open_for("captain"))
	refresh.call_deferred()


func refresh() -> void:
	# renderNameField()'s JS oninput wrote state.crewName on every keystroke
	# without a full renderAll() -- the LineEdit's own text_changed handler
	# below (_on_crew_name_changed) does that same direct write, so refresh()
	# only needs to pull the CURRENT value in (and only when the field isn't
	# the one being typed into right now, so a refresh triggered by some
	# unrelated state change never yanks focus/cursor mid-type).
	if not _crew_name_input.has_focus():
		_crew_name_input.text = GameState.state.crew_name

	_refresh_captain_card()
	_refresh_candidates()
	_refresh_fruits()
	_refresh_room()
	_refresh_grid()


# ---------------- Captain hero card ----------------

func _refresh_captain_card() -> void:
	_captain_avatar_rig.set_choices(CrewData.captain_avatar_choices())
	var player_name: String = GameState.state.player_name
	_captain_name_label.text = player_name if player_name != "" else "Captain (You)"
	var best: int = GameState.best_ever_tier("crew", "captain")
	_captain_rank_label.text = ThemeData.tier_name("crew", "captain", best) if best > 0 else "Awaiting first merge"
	var bounty: int = GameState.state.crew_bounty.get("captain", 0)
	_captain_bounty_label.visible = bounty > 0
	if bounty > 0:
		_captain_bounty_label.text = "💰 %s Bounty" % GameState.fmt(bounty)


# ---------------- Recruits Waiting (port of renderRecruitCandidates()) ----------------

func _refresh_candidates() -> void:
	_clear_children(_recruit_section)

	var title := Label.new()
	title.text = "🏝️ Recruits Waiting"
	title.add_theme_font_size_override("font_size", 24)
	_recruit_section.add_child(title)

	var candidates: Array = GameState.state.recruit_candidates
	if candidates.is_empty():
		var hint := Label.new()
		hint.text = "Explore islands on the World Map — you might meet someone looking to join your crew."
		hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_recruit_section.add_child(hint)
		return

	var note := Label.new()
	note.text = "Recruiting unlocks their tiles on the Merge Deck's Recruit button — merge them to raise their rank."
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_recruit_section.add_child(note)

	for c in candidates:
		_recruit_section.add_child(_build_candidate_row(c))


func _build_candidate_row(c: Dictionary) -> Control:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)

	var info_box := VBoxContainer.new()
	info_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var name_lbl := Label.new()
	name_lbl.text = c.name
	var sub_lbl := Label.new()
	sub_lbl.text = "%s · met on %s · 💰 %s Bounty" % [c.role_label, c.source, GameState.fmt(c.get("bounty", 0))]
	sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub_lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	info_box.add_child(name_lbl)
	info_box.add_child(sub_lbl)
	row.add_child(info_box)

	var candidate_id = c.id
	var recruit_btn := Button.new()
	recruit_btn.text = "Recruit"
	recruit_btn.pressed.connect(func(): WorldmapData.recruit_candidate(candidate_id))
	row.add_child(recruit_btn)

	var dismiss_btn := Button.new()
	dismiss_btn.text = "Dismiss"
	dismiss_btn.pressed.connect(func(): WorldmapData.dismiss_candidate(candidate_id))
	row.add_child(dismiss_btn)

	return row


# ---------------- Unclaimed Magic Fruits (port of renderUnclaimedFruits()) ----------------

func _refresh_fruits() -> void:
	_clear_children(_fruits_section)

	var fruit_ids: Array = GameState.state.unclaimed_fruit_ids
	if fruit_ids.is_empty():
		return # JS returned an empty DocumentFragment -- nothing shows at all.

	var title := Label.new()
	title.text = "🍈 Unclaimed Magic Fruits"
	title.add_theme_font_size_override("font_size", 24)
	_fruits_section.add_child(title)

	var note := Label.new()
	note.text = "Still uneaten. Offer one to a crew member who has none yet — they might refuse."
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_fruits_section.add_child(note)

	var eligible: Array = []
	for c in ThemeData.TRACKS.crew.classes:
		if GameState.state.crew_recruited.get(c.key, false) and not GameState.state.crew_fruit.get(c.key, null):
			eligible.append(c)

	for fruit_key in fruit_ids:
		_fruits_section.add_child(_build_fruit_row(fruit_key, eligible))


func _build_fruit_row(fruit_key: String, eligible: Array) -> Control:
	var fruit: Dictionary = FruitData.fruit_by_key(fruit_key)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)

	var info_box := VBoxContainer.new()
	info_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var name_lbl := Label.new()
	name_lbl.text = fruit.get("name", fruit_key)
	var sub_lbl := Label.new()
	sub_lbl.text = "%s — %s" % [FruitData.fruit_subtitle(fruit), fruit.get("power", "")]
	sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub_lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	info_box.add_child(name_lbl)
	info_box.add_child(sub_lbl)
	row.add_child(info_box)

	if eligible.is_empty():
		var hint := Label.new()
		hint.text = "No one free to offer it to"
		row.add_child(hint)
		return row

	var select := OptionButton.new()
	for c in eligible:
		select.add_item(c.label)
		select.set_item_metadata(select.item_count - 1, c.key)
	row.add_child(select)

	var offer_btn := Button.new()
	offer_btn.text = "Offer"
	offer_btn.pressed.connect(func():
		var idx: int = max(select.selected, 0)
		var role_key = select.get_item_metadata(idx)
		Actions.offer_fruit_to_crew(fruit_key, role_key)
	)
	row.add_child(offer_btn)

	return row


# ---------------- Crew quarters room visual (port of renderCrewVisual()) ----------------

func _refresh_room() -> void:
	_clear_children(_room_area)
	var info: Dictionary = CrewData.current_crew_room_tier()
	var tier: Dictionary = info.tier
	var area_size: Vector2 = _room_area.custom_minimum_size

	var bg_path: String = CrewData.CREW_ROOM.asset_base + tier.file
	if ResourceLoader.exists(bg_path):
		var bg := TextureRect.new()
		bg.texture = load(bg_path)
		bg.anchor_right = 1.0
		bg.anchor_bottom = 1.0
		bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		bg.stretch_mode = TextureRect.STRETCH_SCALE
		_room_area.add_child(bg)
	else:
		# Port of the JS's always-present ".crew-room-fallback" div, which
		# the real <img onerror> swap left visible underneath whenever that
		# room tier's art hadn't been drawn yet. Only room_1.png exists on
		# disk today, so tiers 2-4 (Modest Quarters/Fine Cabin/Captain's
		# Hall) show this "coming soon" placeholder instead of erroring out.
		_room_area.add_child(_build_room_fallback(tier))

	for pos in CrewData.CREW_ROOM_POSITIONS:
		var cls: Dictionary = _find_crew_class(pos.key)
		if cls.is_empty():
			continue
		var recruited: bool = bool(GameState.state.crew_recruited.get(cls.key, false))
		if not recruited:
			continue # only crew already found stand in the room
		var best: int = GameState.best_ever_tier("crew", cls.key)
		var scale: float = float(pos.get("scale", 1.0))
		var base_w: float = 150.0 if pos.key == "captain" else 110.0
		var base_h: float = 175.0 if pos.key == "captain" else 130.0
		var w: float = base_w * scale
		var h: float = base_h * scale

		var portrait: Control
		if recruited:
			var rig = AVATAR_RIG_SCENE.instantiate()
			rig.custom_minimum_size = Vector2(w, h)
			rig.size = Vector2(w, h)
			rig.set_choices(_choices_for_customize(cls.key))
			portrait = rig
		else:
			portrait = _build_locked_badge(cls, Vector2(w, h))

		portrait.position = Vector2(area_size.x * pos.x / 100.0 - w / 2.0, area_size.y * pos.y / 100.0 - h / 2.0)
		var rank_note: String
		if not recruited:
			rank_note = "not recruited"
		elif best > 0:
			rank_note = ThemeData.TRACKS.crew.rank_prefixes[best - 1]
		else:
			rank_note = "Recruited, awaiting first merge"
		portrait.tooltip_text = "%s — %s" % [cls.label, rank_note]
		_room_area.add_child(portrait)

	var total: int = info.total
	var max_total: int = info.max
	var next = info.next
	if next != null:
		_room_note_label.text = "%s — %d/%d crew ranks earned. %d more to reach %s." % [tier.label, total, max_total, int(next.threshold) - total, next.label]
	else:
		_room_note_label.text = "%s — %d/%d crew ranks earned. Fully upgraded." % [tier.label, total, max_total]


func _build_room_fallback(tier: Dictionary) -> Control:
	var panel := PanelContainer.new()
	panel.anchor_right = 1.0
	panel.anchor_bottom = 1.0
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL
	style.border_width_left = 2
	style.border_width_top = 2
	style.border_width_right = 2
	style.border_width_bottom = 2
	style.border_color = Palette.PANEL_RIM
	style.corner_radius_top_left = 10
	style.corner_radius_top_right = 10
	style.corner_radius_bottom_left = 10
	style.corner_radius_bottom_right = 10
	panel.add_theme_stylebox_override("panel", style)
	var lbl := Label.new()
	lbl.text = "🚪\n%s\nArt not drawn yet" % tier.label
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	panel.add_child(lbl)
	return panel


func _build_locked_badge(cls: Dictionary, size: Vector2) -> Control:
	var panel := PanelContainer.new()
	panel.custom_minimum_size = size
	panel.size = size
	# Unrecruited roles sit in the room dimmed/grayscale-ish as empty berths
	# (see CrewData.CREW_ROOM_POSITIONS's own header comment).
	panel.modulate = Color(0.55, 0.55, 0.55, 0.75)
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.track_color("crew")
	style.border_color = Palette.track_border_color("crew")
	style.border_width_left = 2
	style.border_width_top = 2
	style.border_width_right = 2
	style.border_width_bottom = 2
	style.corner_radius_top_left = 8
	style.corner_radius_top_right = 8
	style.corner_radius_bottom_left = 8
	style.corner_radius_bottom_right = 8
	panel.add_theme_stylebox_override("panel", style)
	var lbl := Label.new()
	lbl.text = cls.letter
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	panel.add_child(lbl)
	return panel


func _find_crew_class(key: String) -> Dictionary:
	for c in ThemeData.TRACKS.crew.classes:
		if c.key == key:
			return c
	return {}


## Shared helper (captain gets the real captain_avatar_choices(); everyone
## else gets their hashed body + wardrobe) -- mirrors choicesForCustomize()
## in the JS, used both for the room portraits above and the grid cards
## below.
func _choices_for_customize(role_key: String) -> Dictionary:
	if role_key == "captain":
		return CrewData.captain_avatar_choices()
	var base: Dictionary = CrewData.crew_appearance_base(role_key)
	var wardrobe: Dictionary = CrewData.crew_wardrobe_for(role_key)
	var choices: Dictionary = base.duplicate()
	choices.hair = wardrobe.hair
	choices.hat = wardrobe.hat
	choices.outfit = wardrobe.outfit
	return choices


# ---------------- Crew class grid (port of the `grid` section of renderCrew()) ----------------

func _refresh_grid() -> void:
	_clear_children(_crew_grid)
	for c in ThemeData.TRACKS.crew.classes:
		if GameState.state.crew_recruited.get(c.key, false): # no cards for crew not found yet
			_crew_grid.add_child(_build_crew_card(c))


func _build_crew_card(c: Dictionary) -> Control:
	var is_captain: bool = c.key == "captain"
	var recruited: bool = bool(GameState.state.crew_recruited.get(c.key, false))
	var best: int = GameState.best_ever_tier("crew", c.key)

	var card := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Palette.PANEL if recruited else Palette.PANEL.darkened(0.2)
	style.border_color = Palette.track_border_color("crew")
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

	col.add_child(_build_class_icon(c, 64))

	var label := Label.new()
	label.text = c.label + (" (You)" if is_captain else "")
	label.add_theme_font_size_override("font_size", 22)
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(label)

	var rank_lbl := Label.new()
	rank_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if not recruited:
		rank_lbl.text = "Unrecruited — meet them on the World Map"
	elif best > 0:
		rank_lbl.text = ThemeData.tier_name("crew", c.key, best)
	else:
		rank_lbl.text = "Recruited — awaiting first merge"
	col.add_child(rank_lbl)

	var bounty: int = GameState.state.crew_bounty.get(c.key, 0)
	if recruited and bounty > 0:
		var bounty_lbl := Label.new()
		bounty_lbl.text = "💰 %s Bounty" % GameState.fmt(bounty)
		col.add_child(bounty_lbl)

	var fruit_key = GameState.state.crew_fruit.get(c.key, null)
	if fruit_key:
		var fruit_lbl := Label.new()
		fruit_lbl.text = "🍈 %s" % FruitData.fruit_by_key(fruit_key).get("name", fruit_key)
		fruit_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		col.add_child(fruit_lbl)

	if recruited:
		var portrait_rig = AVATAR_RIG_SCENE.instantiate()
		portrait_rig.custom_minimum_size = Vector2(120, 140)
		portrait_rig.set_choices(_choices_for_customize(c.key))
		col.add_child(portrait_rig)

		var customize_btn := Button.new()
		customize_btn.text = "🎨 Customize"
		customize_btn.custom_minimum_size = Vector2(0, 64)
		customize_btn.pressed.connect(func(): _wardrobe_popup.open_for(c.key))
		col.add_child(customize_btn)

	if is_captain:
		var note := Label.new()
		note.text = "Body, height, and hair color are edited from the Character tab."
		note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		note.add_theme_color_override("font_color", Palette.INK_SOFT)
		col.add_child(note)

	return card


func _build_class_icon(c: Dictionary, size: int) -> Control:
	var path: String = ItemsData.class_icon_path("crew", c.key)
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
		style.bg_color = Palette.track_color("crew")
		style.border_color = Palette.track_border_color("crew")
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


# ---------------- Small shared helpers ----------------

func _on_crew_name_changed(new_text: String) -> void:
	# Port of renderNameField()'s oninput: write straight to state on every
	# keystroke rather than calling a full refresh(), so this LineEdit never
	# loses focus/cursor position mid-type (same reasoning as ship_name's
	# field in ship_screen.gd).
	GameState.state.crew_name = new_text


func _clear_children(container: Node) -> void:
	for child in container.get_children():
		child.queue_free()
