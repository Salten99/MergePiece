extends Control
## WardrobePopup — reusable hair/hat/outfit/weapon picker overlay.
##
## Ported from the shared wardrobe-customize popup in js/render-crew-ship.js
## (renderCrewCustomizePanel() + renderWardrobeSlotPopup(), which together
## formed a two-layer stacked modal: a "changing room" panel with one icon
## button per slot, and a second popup on top showing that one slot's grid
## of options). Consolidated here into a single self-contained Godot
## component other scenes instantiate ONCE and drive entirely through
## open_for() — no second scene/overlay needed, the slot grid just swaps
## in place below the category row.
##
## PUBLIC API (for CharacterScreen, CrewScreen, ShipScreen, etc.):
##   open_for(role_key: Variant) -> void
##       role_key == null   -> editing the PLAYER'S OWN avatar directly:
##                              GameState.state.avatar[category] = opt.key
##       role_key == "<crew role key>" (e.g. "captain", "first_mate", ...)
##                           -> editing that crew member's wardrobe via
##                              CrewData.set_crew_wardrobe(role_key, category, opt.key)
##   close() -> void          hides the popup
##   is_open() -> bool
##
## IMPORTANT FLAG for whoever wires up the Character screen: per
## crew_data.gd's own captain_avatar_choices() comment, the CAPTAIN's
## hair/hat/outfit are actually sourced from crew_wardrobe_for("captain") —
## NOT from state.avatar.hair/hat/outfit, which that file says are "never
## set and would otherwise silently show the stale default forever." This
## popup follows the literal task contract above (role_key == null writes
## straight to state.avatar), so a caller that wants to edit the CAPTAIN's
## hair/hat/outfit and have it actually show up everywhere else (crew room
## portrait, Crew tab's captain card, this popup's own preview elsewhere)
## MUST call open_for("captain"), NOT open_for(null), for those 3
## categories. open_for(null) only lines up with reality for "weapon" (a
## real key in state.avatar) and for future state.avatar-only fields
## (build/height_scale/hair_color/eye_color) that this popup doesn't expose
## sliders for anyway. See ACTUAL_API/PORTING_SPEC hand-off notes.

const CATEGORIES := [
	{"key": "hair", "icon": "💇", "label": "Hair"},
	{"key": "hat", "icon": "👒", "label": "Hat"},
	{"key": "outfit", "icon": "👕", "label": "Outfit"},
	{"key": "weapon", "icon": "🗡️", "label": "Weapon"},
]

@onready var _dim_area: ColorRect = %DimArea
@onready var _title_label: Label = %TitleLabel
@onready var _close_button: Button = %CloseButton
@onready var _subtitle_label: Label = %SubtitleLabel
@onready var _preview_rig = %PreviewRig
@onready var _category_row: HBoxContainer = %CategoryRow
@onready var _options_grid: GridContainer = %OptionsGrid

var _role_key = null # null = player's own avatar; else a crew role key String
var _current_category: String = "hair"
var _is_open: bool = false


func _ready() -> void:
	hide()
	mouse_filter = Control.MOUSE_FILTER_STOP
	_dim_area.gui_input.connect(_on_dim_gui_input)
	_close_button.pressed.connect(close)
	for i in range(CATEGORIES.size()):
		var cat: Dictionary = CATEGORIES[i]
		var btn: Button = _category_row.get_child(i)
		btn.pressed.connect(_on_category_pressed.bind(cat.key))


## Opens the popup for `role_key` (null = player's own avatar) and resets
## the visible subcategory back to Hair, matching the JS's
## state.wardrobeSubcategory being cleared whenever a fresh
## state.crewCustomizeKey opens the modal.
func open_for(role_key) -> void:
	_role_key = role_key
	_current_category = "hair"
	_is_open = true
	show()
	_refresh_all()


func close() -> void:
	_is_open = false
	hide()


func is_open() -> bool:
	return _is_open


func _on_dim_gui_input(event: InputEvent) -> void:
	# Port of the modal-overlay's onclick-outside-the-panel close behavior
	# (`if(e.target===overlay){ ...; renderAll(); }` in renderCustomizeModal()).
	if event is InputEventMouseButton and event.pressed:
		close()


func _on_category_pressed(category_key: String) -> void:
	_current_category = category_key
	_refresh_all()


func _refresh_all() -> void:
	if not _is_open:
		return
	_title_label.text = "🎨 Customize %s" % _role_display_label()
	_subtitle_label.text = "Anything worn by a crew member, bought from the Shop, or found in a haul is shared — everyone can wear it, no limit."
	if _preview_rig and _preview_rig.has_method("set_choices"):
		_preview_rig.set_choices(_preview_choices())
	_update_category_buttons()
	_populate_options_grid()


func _role_display_label() -> String:
	if _role_key == null:
		return "Your Look"
	for c in ThemeData.TRACKS.crew.classes:
		if c.key == _role_key:
			return c.label
	return String(_role_key)


## Builds the AvatarRig preview choices for whoever is being edited right
## now. Mirrors choicesForCustomize(roleKey) from the JS for the role_key
## case; for role_key == null, previews straight off state.avatar (the
## literal "editing my own avatar" contract this popup implements).
func _preview_choices() -> Dictionary:
	if _role_key == null:
		return GameState.state.avatar
	if _role_key == "captain":
		return CrewData.captain_avatar_choices()
	var base: Dictionary = CrewData.crew_appearance_base(_role_key)
	var wardrobe: Dictionary = CrewData.crew_wardrobe_for(_role_key)
	var choices: Dictionary = base.duplicate()
	choices.hair = wardrobe.hair
	choices.hat = wardrobe.hat
	choices.outfit = wardrobe.outfit
	return choices


func _update_category_buttons() -> void:
	for i in range(CATEGORIES.size()):
		var cat: Dictionary = CATEGORIES[i]
		var btn: Button = _category_row.get_child(i)
		var current_label := _option_label(cat.key, _current_value(cat.key))
		btn.text = "%s %s\n%s" % [cat.icon, cat.label, current_label]
		btn.button_pressed = (_current_category == cat.key)


func _current_value(category: String):
	if _role_key == null:
		return GameState.state.avatar.get(category)
	return CrewData.crew_wardrobe_for(_role_key).get(category)


func _option_label(category: String, value) -> String:
	if category == "weapon":
		if value == null or value == "":
			return "None"
		return _find_weapon(value).get("label", String(value))
	return _find_avatar_option(category, value).get("label", "—")


func _find_avatar_option(category: String, key) -> Dictionary:
	for opt in _option_list(category):
		if opt.key == key:
			return opt
	return {}


func _option_list(category: String) -> Array:
	match category:
		"hair":
			return AvatarData.HAIR
		"hat":
			return AvatarData.HAT
		"outfit":
			return AvatarData.OUTFIT
		_:
			return []


func _find_weapon(key: String) -> Dictionary:
	for w in ShopData.WEAPON_POOL:
		if w.key == key:
			return w
	return {}


func _populate_options_grid() -> void:
	for child in _options_grid.get_children():
		child.queue_free()
	if _current_category == "weapon":
		_populate_weapon_grid()
	else:
		_populate_avatar_option_grid(_current_category)


func _populate_avatar_option_grid(category: String) -> void:
	var current_val = _current_value(category)
	for opt in _option_list(category):
		# GameState.is_avatar_option_unlocked() is the single shared gate the
		# player's own avatar and every crew member's wardrobe both defer to
		# (purchased-wardrobe override included) — see game_state.gd.
		var unlocked: bool = GameState.is_avatar_option_unlocked(opt, category)
		var hint: String = opt.get("unlock", {}).get("hint", "")
		var btn := _build_option_button(opt.label, opt.key == current_val, unlocked)
		btn.pressed.connect(_on_option_picked.bind(category, opt.key, unlocked, hint))
		_options_grid.add_child(btn)


func _populate_weapon_grid() -> void:
	var current_val = _current_value("weapon")

	var none_btn := _build_option_button("None (Unarmed)", current_val == null, true)
	none_btn.pressed.connect(_on_option_picked.bind("weapon", null, true, ""))
	_options_grid.add_child(none_btn)

	# found_weapons: weapons THIS specific crew member personally brought
	# along when recruited — always equippable on them regardless of Shop
	# ownership (see CrewData.add_found_weapon()). Doesn't apply to the
	# player's own avatar (role_key == null), which has no found_weapons.
	var found_weapons: Dictionary = {}
	if _role_key != null:
		found_weapons = CrewData.crew_wardrobe_for(_role_key).get("found_weapons", {})

	for w in ShopData.WEAPON_POOL:
		var tier: int = int(found_weapons.get(w.key, 0))
		var owned: bool = bool(GameState.state.owned_weapons.get(w.key, false)) or found_weapons.has(w.key)
		var label: String = w.label if tier <= 0 else "%s +%d" % [w.label, tier]
		var hint := "Buy from the Shop, or find one on a recruit."
		var btn := _build_option_button(label, current_val == w.key, owned)
		btn.pressed.connect(_on_option_picked.bind("weapon", w.key, owned, hint))
		_options_grid.add_child(btn)


func _build_option_button(label: String, is_selected: bool, unlocked: bool) -> Button:
	var btn := Button.new()
	btn.custom_minimum_size = Vector2(300, 84)
	btn.clip_text = true
	var text := label if unlocked else "%s 🔒" % label
	btn.text = ("✓ %s" % text) if is_selected else text
	btn.modulate = Color(1, 1, 1, 1) if unlocked else Color(1, 1, 1, 0.5)
	return btn


func _on_option_picked(category: String, key, unlocked: bool, lock_hint: String) -> void:
	if not unlocked:
		Toast.show_message("Locked — %s" % (lock_hint if lock_hint != "" else "not unlocked yet."))
		return
	if _role_key == null:
		GameState.state.avatar[category] = key
	else:
		CrewData.set_crew_wardrobe(_role_key, category, key)
	# set_crew_wardrobe()/direct state.avatar writes don't refresh on their
	# own (unlike the JS, which always followed setCrewWardrobe(...) with an
	# explicit renderAll()) -- this popup owns that responsibility instead,
	# since it's the only place either write happens from.
	get_tree().call_group("refreshable", "refresh")
	_refresh_all()
