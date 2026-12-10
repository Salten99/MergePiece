extends Control
## CharacterScreen — the player's own avatar customization screen.
## Ported from js/render-character.js (renderAvatarTab/renderCharacterEdit
## and friends). Reached via the header nav / avatar-thumbnail click, and
## is GameState's default `active_tab` ("avatar") — the first screen a new
## player sees. See PORTING_SPEC.md "Avatar/wardrobe rendering".
##
## --- Findings worth flagging (see final report to the porting lead) -------
##
## 1) HAIR/HAT/OUTFIT DO NOT LIVE ON state.avatar FOR THE CAPTAIN.
##    render-character.js never writes state.avatar.hair/hat/outfit — its
##    "🎨 Customize Wardrobe" button just sets state.crewCustomizeKey =
##    'captain' and re-renders, handing off to the shared wardrobe
##    popup/customizer (render-crew-ship.js) which writes into
##    state.crewWardrobe.captain instead (see setCrewWardrobe()). This is
##    confirmed, and already correctly documented, on the Godot side too:
##    CrewData.captain_avatar_choices() in crew_data.gd explicitly says
##    "state.avatar.hair/hat/outfit are never set and would otherwise
##    silently show the stale default forever" and pulls hair/hat/outfit
##    from CrewData.crew_wardrobe_for("captain") instead. So this screen:
##      - reads the REAL composited look via CrewData.captain_avatar_choices()
##        (not a raw GameState.state.avatar dict) for the AvatarRig preview.
##      - writes hair/hat/outfit choices via CrewData.set_crew_wardrobe(
##        "captain", category, key), not GameState.state.avatar[category].
##      - still reads/writes build, height_scale, hair_color, weapon (and
##        passes through eye_color) directly on GameState.state.avatar,
##        since those five DO live there per CrewData's own comment.
##
## 2) "Crew Name" is NOT on this screen. The task brief assumed both
##    Player Name and Crew Name fields belong here, but render-character.js
##    only renders a Captain's Name field (state.playerName). The Crew Name
##    field (state.crewName) is actually built in render-crew-ship.js, on
##    the Crew tab. Ship Name is correctly absent here too (confirmed: not
##    referenced anywhere in render-character.js). So this screen edits
##    GameState.state.player_name only.
##
## 3) scenes/components/WardrobePopup.tscn did NOT exist yet the first time
##    this screen's requirements were checked (scenes/components/ only had
##    AvatarRig.tscn), but it was built concurrently elsewhere in this same
##    conversion pass and existed by the time this file was finished, so
##    this screen embeds and drives the REAL shared popup (wardrobe_popup.gd)
##    instead of a standalone fallback — see %WardrobePopup in the .tscn and
##    _wardrobe_button's handler below. IMPORTANT: it is opened with
##    `open_for("captain")`, NOT `open_for(null)`. wardrobe_popup.gd's own
##    header comment flags this explicitly: `open_for(null)` writes straight
##    to state.avatar[category], which is exactly the dead field finding #1
##    above warns about for hair/hat/outfit — `open_for("captain")` is the
##    one that actually reads/writes crew_wardrobe.captain and shows up
##    everywhere else (this screen, the Crew tab's captain card, etc.).
##    This mirrors crew_screen.gd's own captain card, which does the same
##    (`_wardrobe_popup.open_for("captain")`) for the same reason.
##
## 4) Hair Color is ported as a plain 0–360 hue-degree HSlider (per
##    PORTING_SPEC + avatar_rig.gd's _apply_hair_recolor, which forwards
##    the value straight through as `hue_degrees` to the hue_shift shader),
##    NOT the JS's literal 0–100 "white → rainbow → black" spectrum slider
##    (buildSpectrumSliderRow / hairSpectrumFilter). avatar_rig.gd's own
##    header comment already acknowledges this is a simplified port (hue
##    rotation only, no brightness/saturation ramps at the ends) — this
##    screen's slider just matches the data contract that component
##    actually implements.
##
## 5) Eye Color has NO UI control here, matching the source exactly:
##    render-character.js has no renderEyeColor()/equivalent at all, and
##    nothing in the live JS ever sets choices.eyeColor. avatar_rig.gd's
##    _apply_eye_recolor() is kept as an intentional no-op stub per the
##    spec's "carry over inert features as-is" instruction — there is
##    simply no slider to wire to it, by design, today.
##
## 6) The Height slider IS part of render-character.js (renderHeightSlider)
##    even though it wasn't called out in the task's numbered list, so it's
##    ported here too for completeness — GameState.state.avatar.height_scale
##    is a real, already-modeled field (see AvatarData.HEIGHT_MIN_FT/MAX_FT/
##    BASELINE_FT + feet_to_height_scale()/height_scale_to_feet()). AvatarRig
##    itself has no notion of height_scale (set_choices() never reads it),
##    so this screen applies the scale directly to the instanced rig node's
##    `scale` property (pivoted at its own center) rather than touching
##    avatar_rig.gd, which is out of scope here. The JS clamped its canvas
##    draw position so an oversized captain never drew above the canvas top
##    (see maxScale in drawAvatarOnCanvas); this port instead just clips the
##    preview frame (clip_contents = true) at extreme heights.

@onready var _back_button: Button = %BackButton
@onready var _name_edit: LineEdit = %NameLineEdit
## Untyped (not `: Control`) on purpose — AvatarRig's own `set_choices()`
## method isn't part of the Control base class, and GDScript's static
## checker would reject calling it on a variable statically typed as plain
## Control. Leaving this untyped lets it resolve dynamically at runtime,
## same as every other autoload/duck-typed call in this file.
@onready var _preview_rig = %PreviewAvatarRig
@onready var _build_row: HBoxContainer = %BuildRow
@onready var _height_slider: HSlider = %HeightSlider
@onready var _height_value_label: Label = %HeightValueLabel
@onready var _hair_color_slider: HSlider = %HairColorSlider
@onready var _hair_color_reset_button: Button = %HairColorResetButton
@onready var _weapon_container: VBoxContainer = %WeaponContainer
@onready var _wardrobe_button: Button = %WardrobeButton
@onready var _stats_container: VBoxContainer = %StatsContainer
@onready var _art_files_subtitle: Label = %ArtFilesSubtitleLabel
@onready var _art_files_list: RichTextLabel = %ArtFilesListLabel

## The real shared wardrobe popup (see finding #3 above), embedded directly
## in CharacterScreen.tscn the same way crew_screen.gd embeds its own copy.
## Untyped for the same reason as _preview_rig: `.open_for()` isn't part of
## the Control base class.
@onready var _wardrobe_popup = %WardrobePopup


func _ready() -> void:
	add_to_group("refreshable")

	_back_button.pressed.connect(_on_back_pressed)
	_name_edit.text_changed.connect(_on_name_text_changed)

	_height_slider.min_value = AvatarData.HEIGHT_MIN_FT
	_height_slider.max_value = AvatarData.HEIGHT_MAX_FT
	_height_slider.step = 1
	_height_slider.value_changed.connect(_on_height_slider_changed)
	_height_slider.drag_ended.connect(_on_height_slider_drag_ended)

	_hair_color_slider.min_value = 0
	_hair_color_slider.max_value = 360
	_hair_color_slider.step = 1
	_hair_color_slider.value_changed.connect(_on_hair_color_changed)
	_hair_color_reset_button.pressed.connect(_on_hair_color_reset_pressed)

	# "captain", not null -- see finding #3 above / wardrobe_popup.gd's own
	# header comment on why open_for(null) would be wrong here.
	_wardrobe_button.pressed.connect(func(): _wardrobe_popup.open_for("captain"))

	# Bottom-up-from-center scaling for the Height slider (see finding #6
	# above) — pivot at the rig's own center so growing/shrinking reads as
	# the character changing size in place, not sliding around the frame.
	_preview_rig.pivot_offset = _preview_rig.size / 2.0

	# Deferred: _ready() runs while Godot is still finishing this scene's own
	# entry into the tree (it was just add_child()'d by Main's lazy screen
	# loader) -- building more children synchronously here can hit "Parent
	# node is busy setting up children". One-frame defer sidesteps it.
	refresh.call_deferred()


## Re-reads GameState.state and repaints every control on this screen.
## Called directly after _ready() and by Actions/other screens via
## get_tree().call_group("refreshable", "refresh") after any state mutation.
func refresh() -> void:
	var avatar: Dictionary = GameState.state.avatar

	# NameLineEdit: only write .text when it actually differs from state, so
	# typing is never interrupted mid-keystroke by a refresh triggered from
	# elsewhere (e.g. buying something on the Shop tab). See finding/comment
	# on _on_name_text_changed() for why this matters.
	if _name_edit.text != GameState.state.player_name:
		_name_edit.text = GameState.state.player_name

	# The REAL composited look — build/weapon/height/hair_color/eye_color
	# from state.avatar, hair/hat/outfit from crew_wardrobe.captain. See
	# finding #1 above.
	_preview_rig.set_choices(CrewData.captain_avatar_choices())

	_rebuild_build_row(avatar)

	var height_scale: float = avatar.get("height_scale", 1.0)
	if height_scale == null:
		height_scale = 1.0
	var height_feet: int = int(round(AvatarData.height_scale_to_feet(height_scale)))
	_height_slider.set_value_no_signal(height_feet)
	_height_value_label.text = "%d ft" % height_feet
	_apply_height_scale_to_preview(height_scale)

	var hair_color = avatar.get("hair_color")
	_hair_color_slider.set_value_no_signal(0.0 if hair_color == null else float(hair_color))
	_hair_color_reset_button.disabled = hair_color == null

	_rebuild_weapon_section(avatar)
	_rebuild_stats_section()
	_rebuild_art_files_section()

	# No need to poke _wardrobe_popup here -- it isn't in the "refreshable"
	# group and manages its own repaint in open_for()/_on_option_picked()
	# (see wardrobe_popup.gd). When it writes a new hair/hat/outfit choice
	# it calls get_tree().call_group("refreshable", "refresh") itself, which
	# is what brings us back through this very function to update the main
	# preview rig above.


func _apply_height_scale_to_preview(height_scale: float) -> void:
	_preview_rig.scale = Vector2.ONE * height_scale


# ---------------- Header / navigation ----------------

func _on_back_pressed() -> void:
	# Mirrors backToMainButton() in render-shell.js exactly (`state.activeTab
	# = 'merge'; renderAll();`).
	GameState.state.active_tab = "merge"
	get_tree().call_group("refreshable", "refresh")


# ---------------- Captain's Name ----------------

func _on_name_text_changed(new_text: String) -> void:
	# Direct state write every keystroke, WITHOUT calling this screen's own
	# full refresh() here (that would rebuild/refocus the LineEdit and drop
	# the player's cursor mid-word). We still poke the "refreshable" group
	# so anything ELSE on screen that reads player_name (today: nothing
	# else on this screen, but see headerSubtitle() in render-shell.js,
	# which needs the live value) updates immediately. This mirrors
	# renderNameField()'s deliberate split in the source: `onChange(val)`
	# (a direct state write) followed by `renderHeader()` — a narrow
	# repaint — instead of the full `renderAll()` every other control uses.
	GameState.state.player_name = new_text
	get_tree().call_group("refreshable", "refresh")


# ---------------- Body Type (Build) ----------------

func _rebuild_build_row(avatar: Dictionary) -> void:
	for child in _build_row.get_children():
		child.queue_free()
	var selected_key = avatar.get("build", "")
	for opt in AvatarData.BUILDS:
		# Body Type art is one complete, self-contained image per option
		# (see avatar_data.gd's own comment on BUILDS) — no compositing
		# needed for its own swatch thumbnail, unlike hair/hat/outfit below.
		var thumb_path: String = AvatarData.ASSET_BASE + opt.file
		_build_row.add_child(_make_swatch_button(
			opt, opt.key == selected_key, "build",
			func(key): _select_build(key), thumb_path))


func _select_build(key: String) -> void:
	GameState.state.avatar.build = key
	get_tree().call_group("refreshable", "refresh")


# ---------------- Height ----------------

func _on_height_slider_changed(value: float) -> void:
	# Live-update just the preview while dragging (smooth, no full
	# re-render), then commit on release — mirrors renderHeightSlider()'s
	# split between slider.oninput (canvas-only redraw) and slider.onchange
	# (full renderAll()) in the source.
	GameState.state.avatar.height_scale = AvatarData.feet_to_height_scale(value)
	_preview_rig.set_choices(CrewData.captain_avatar_choices())
	_apply_height_scale_to_preview(GameState.state.avatar.height_scale)
	_height_value_label.text = "%d ft" % int(round(value))


func _on_height_slider_drag_ended(value_changed: bool) -> void:
	if value_changed:
		get_tree().call_group("refreshable", "refresh")


# ---------------- Hair Color ----------------

func _on_hair_color_changed(value: float) -> void:
	# buildSpectrumSliderRow's onChange calls renderAll() on every single
	# oninput tick in the source (no separate live/commit split, unlike
	# Height) — ported as-is, even though it's less smooth than Height's
	# two-step pattern.
	GameState.state.avatar.hair_color = value
	get_tree().call_group("refreshable", "refresh")


func _on_hair_color_reset_pressed() -> void:
	# "Original" button — null means "no tint, use the art's original
	# baked-in color" (see the comment on GameState's avatar default and
	# avatar_rig.gd's _apply_hair_recolor()).
	GameState.state.avatar.hair_color = null
	get_tree().call_group("refreshable", "refresh")


# ---------------- Weapon ----------------

func _rebuild_weapon_section(avatar: Dictionary) -> void:
	for child in _weapon_container.get_children():
		child.queue_free()

	var owned: Array = []
	for w in ShopData.WEAPON_POOL:
		if GameState.state.owned_weapons.get(w.key, false):
			owned.append(w)

	if owned.is_empty():
		var hint := Label.new()
		hint.text = "No weapons yet — the Shop tab restocks daily."
		hint.add_theme_color_override("font_color", Palette.LOCKED)
		hint.autowrap_mode = TextServer.AUTOWRAP_WORD
		_weapon_container.add_child(hint)
		return

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	for w in owned:
		# Explicit per-iteration capture (not just reading the loop
		# variable from inside the lambda) so each button's closure keeps
		# its own weapon key regardless of later loop iterations.
		var weapon_key: String = w.key
		var selected: bool = avatar.get("weapon") == weapon_key
		var btn := Button.new()
		btn.text = "⚔ %s" % w.label
		if selected:
			btn.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
			btn.add_theme_color_override("font_hover_color", Palette.GOLD_LIGHT)
		btn.pressed.connect(func(): _select_weapon(weapon_key))
		row.add_child(btn)
	_weapon_container.add_child(row)


func _select_weapon(key: String) -> void:
	GameState.state.avatar.weapon = key
	get_tree().call_group("refreshable", "refresh")


# ---------------- Shared swatch-button builder ----------------

## Body Type's own swatch button: a thumbnail (each build's own, fully
## self-contained PNG) above a label. Hair/Hat/Outfit no longer need an
## equivalent here (see finding #3 above — the real WardrobePopup owns that
## job now, including its own lock/hint handling), but this one is kept
## generic (it still honors GameState.is_avatar_option_unlocked() and shows
## a greyed "🔒 <hint>" caption + a locked toast) both because Build is read
## the same way everywhere else and because nothing stops a future build
## option from shipping with a real unlock gate later, unlike today's
## BUILDS list, which has none. Mirrors buildSwatchRow() in the source.
func _make_swatch_button(opt: Dictionary, selected: bool, category: String, on_select: Callable, thumb_path: String) -> Control:
	var unlocked: bool = GameState.is_avatar_option_unlocked(opt, category)

	var box := VBoxContainer.new()
	box.custom_minimum_size = Vector2(92, 0)
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 4)

	var frame_style := StyleBoxFlat.new()
	frame_style.bg_color = Palette.PANEL
	frame_style.border_color = Palette.GOLD if selected else Palette.PANEL_RIM
	frame_style.set_border_width_all(3 if selected else 1)
	frame_style.set_corner_radius_all(8)
	frame_style.content_margin_left = 4
	frame_style.content_margin_right = 4
	frame_style.content_margin_top = 4
	frame_style.content_margin_bottom = 4

	var frame := PanelContainer.new()
	frame.add_theme_stylebox_override("panel", frame_style)

	var thumb_btn := TextureButton.new()
	thumb_btn.custom_minimum_size = Vector2(80, 80)
	thumb_btn.ignore_texture_size = true
	thumb_btn.stretch_mode = TextureButton.STRETCH_KEEP_ASPECT_CENTERED
	if thumb_path != "" and ResourceLoader.exists(thumb_path):
		var tex = load(thumb_path)
		if tex is Texture2D:
			thumb_btn.texture_normal = tex
	if not unlocked:
		thumb_btn.modulate = Color(1, 1, 1, 0.45)
	frame.add_child(thumb_btn)
	box.add_child(frame)

	var label := Label.new()
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.autowrap_mode = TextServer.AUTOWRAP_WORD
	label.custom_minimum_size = Vector2(92, 0)
	if unlocked:
		label.text = opt.label
		label.add_theme_color_override("font_color", Palette.PARCHMENT)
	else:
		label.text = "🔒 %s" % opt.unlock.hint
		label.add_theme_color_override("font_color", Palette.LOCKED)
		label.add_theme_font_size_override("font_size", 10)
	box.add_child(label)

	if unlocked:
		thumb_btn.pressed.connect(func(): on_select.call(opt.key))
	else:
		var hint: String = opt.unlock.hint
		thumb_btn.pressed.connect(func(): Toast.show_message("Locked — %s" % hint))

	return box


# ---------------- Captain's Record (stats) ----------------

## Read-only captain stats that used to live on the separate "View
## Character" tab (removed in the source — Character is a single edit
## screen now). Only the stuff not already visible/editable above: rank,
## bounty, combat power, magic fruit. Body Type/Height/Hair/Hat/Outfit/
## Weapon are left out since those are already right there in the controls
## above this, mirroring renderCaptainStatsSection()'s own comment.
func _rebuild_stats_section() -> void:
	for child in _stats_container.get_children():
		child.queue_free()

	var title := Label.new()
	title.text = "⚓ Captain's Record"
	title.add_theme_color_override("font_color", Palette.PARCHMENT)
	title.add_theme_font_size_override("font_size", 16)
	_stats_container.add_child(title)

	var captain_tier: int = GameState.best_ever_tier("crew", "captain")
	var rank_prefixes: Array = ThemeData.TRACKS["crew"]["rank_prefixes"]
	var captain_rank: String = "Novice"
	if captain_tier >= 1 and captain_tier <= rank_prefixes.size():
		captain_rank = rank_prefixes[captain_tier - 1]

	var bounty: int = GameState.state.get("bounty", 0)
	var level: String = ThemeData.bounty_level() if bounty > 0 else ""

	var captain_fruit_key = GameState.state.crew_fruit.get("captain")
	var captain_fruit: Dictionary = {}
	if captain_fruit_key:
		captain_fruit = FruitData.fruit_by_key(captain_fruit_key)

	var captain_label: String = GameState.state.player_name if GameState.state.player_name != "" else "Unnamed"
	if level != "":
		captain_label += " (%s)" % level
	_add_stat_row("Captain", captain_label)
	_add_stat_row("Rank", "%s Captain (Tier %d/8) — merge Captain tiles to climb" % [captain_rank, captain_tier])
	_add_stat_row("Bounty", "%sg — claim islands and win their boss fights to raise it" % GameState.fmt(bounty))
	_add_stat_row("Combat Power", "%s — cash in Legendary tiles on the Merge Deck; boosts fight damage" % GameState.state.get("combat_power", 0))

	if not captain_fruit.is_empty():
		_add_stat_row("Magic Fruit", "🍈 %s — %s" % [captain_fruit.name, FruitData.fruit_subtitle(captain_fruit)])
		var stats: Dictionary = FruitData.fruit_combat_stats(captain_fruit)
		var effects: Array = FruitData.fruit_effects(captain_fruit)
		var effect_labels: Array = []
		for e in effects:
			effect_labels.append(e.get("label", e.get("type", "")))
		_add_stat_row("Fruit Combat Bonus", "+%s ATK / +%s DEF / +%s HP — %s" % [stats.atk, stats.def, stats.hp, ", ".join(effect_labels)])
	else:
		_add_stat_row("Magic Fruit", "None yet — offer a found fruit to yourself from the Crew tab")


func _add_stat_row(label_text: String, value_text: String) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)

	var label := Label.new()
	label.text = label_text
	label.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	label.custom_minimum_size = Vector2(150, 0)

	var value := Label.new()
	value.text = value_text
	value.add_theme_color_override("font_color", Palette.PARCHMENT)
	value.autowrap_mode = TextServer.AUTOWRAP_WORD
	value.size_flags_horizontal = Control.SIZE_EXPAND_FILL

	row.add_child(label)
	row.add_child(value)
	_stats_container.add_child(row)


# ---------------- Art Files status ----------------

## A lightweight stand-in for renderAvatarAssetStatus()'s allAvatarFiles()/
## getAvatarAsset() helpers from the original avatar-data.js — those two
## functions were not carried over into avatar_data.gd as public helpers
## (AvatarRig now resolves/hides missing art internally via
## ResourceLoader.exists(), with no status readout exposed), so this
## rebuilds an equivalent file list directly from AvatarData's own option
## lists (+ ShopData.WEAPON_POOL, whose `file` entries also live under
## AvatarData.ASSET_BASE per its own comment) and checks each with the same
## ResourceLoader.exists() the rig uses.
func _rebuild_art_files_section() -> void:
	var files: Array = _gather_avatar_files()
	var loaded := 0
	var bbcode := ""
	for f in files:
		if ResourceLoader.exists(AvatarData.ASSET_BASE + f):
			loaded += 1
			bbcode += "[color=#%s]✓ %s[/color]    " % [Palette.TEAL_LIGHT.to_html(false), f]
		else:
			bbcode += "[color=#%s]✗ %s[/color]    " % [Palette.LOCKED.to_html(false), f]

	_art_files_subtitle.text = "%d of %d found in assets/avatar/. Drop PNGs in that folder (see README.txt there) and come back to this screen." % [loaded, files.size()]
	_art_files_list.bbcode_enabled = true
	_art_files_list.text = bbcode


func _gather_avatar_files() -> Array:
	var files: Array = []
	for b in AvatarData.BUILDS:
		if b.file != "":
			files.append(b.file)
	for h in AvatarData.HAIR:
		if h.file != "":
			files.append(h.file)
	for h in AvatarData.HAT:
		if h.file != "":
			files.append(h.file)
	for o in AvatarData.OUTFIT:
		if o.file != "":
			files.append(o.file)
	for w in ShopData.WEAPON_POOL:
		if w.has("file") and w.file != "":
			files.append(w.file)

	var seen := {}
	var unique: Array = []
	for f in files:
		if not seen.has(f):
			seen[f] = true
			unique.append(f)
	return unique
