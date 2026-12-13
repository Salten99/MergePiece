extends Button
## MergeTile — one reusable board-slot, instanced 144x by merge_board.gd.
## Ported from the `.slot` / `.item` markup built per-board-cell inside
## renderMergeBoard() in js/render-merge.js.
##
## INPUT MODEL CHANGE (see PORTING_SPEC.md "UI interaction changes"): the JS
## original made every slot an `onpointerdown` drag source
## (`beginItemDrag(idx, e)`); here the whole tile is a plain Button and a
## single tap just emits `tile_tapped(idx)` — merge_board.gd decides what a
## tap means (select / deselect / target) since that's UI-only state the
## tile itself doesn't need to know about.
##
## NOTE on the "flat Button" suggestion in PORTING_SPEC.md: a flat=true
## Button never draws ANY of its state styleboxes (Godot skips the draw
## entirely when flat is set), which would hide the track-colored
## background this tile needs at rest. So this stays a normal (non-flat)
## Button with fully custom per-state StyleBoxFlats pushed in
## _refresh_visual() instead — same "wrap it in a Button, connect pressed"
## idea, just without the one property that would make the tile invisible.

signal tile_tapped(idx: int)
signal cash_in_requested(idx: int)

const TILE_CORNER_RADIUS := 10
# Note: these read Palette.* live at runtime (inside functions) rather than
# being folded into top-level `const`s here, since GDScript can't resolve
# another autoload's members at parse time for a constant initializer —
# unlike theme/main_theme.tres, which genuinely can't reference
# theme/palette.gd at all and has to hand-copy values, a .gd script can
# just call into the Palette singleton directly, so nothing needs
# hand-copying or keeping in sync here.

## Board index this tile represents. Set by merge_board.gd right after
## instancing, before the tile is ever tapped.
var idx: int = -1

## The board slot's current contents: null (empty) or
## {id, track, class_key, tier}. Mirrors `state.board[idx]`.
var _item = null

## Whether this tile is the current tap-to-select highlight. Purely a UI
## concern owned by merge_board.gd (mirrors the old `dragState` being
## UI-only and never touching `state`).
var selected: bool = false

@onready var _icon_rect: TextureRect = %IconRect
@onready var _letter_label: Label = %LetterLabel
@onready var _pips_row: HBoxContainer = %PipsRow
@onready var _cash_button: Button = %CashButton


func _ready() -> void:
	focus_mode = FOCUS_NONE
	pressed.connect(_on_pressed)
	_cash_button.pressed.connect(_on_cash_pressed)
	_refresh_visual()


## Updates this tile to show `item` (null for an empty slot). Mirrors the
## `state.board.forEach((item, idx) => ...)` branch in renderMergeBoard().
func set_item(item) -> void:
	_item = item
	_refresh_visual()


## Applies/removes the tap-to-select highlight border.
func set_selected(val: bool) -> void:
	selected = val
	_refresh_visual()


func _refresh_visual() -> void:
	_apply_background_style()
	_apply_icon()
	_apply_letter()
	_apply_pips()
	_apply_cash_button()


func _apply_background_style() -> void:
	var sb := StyleBoxFlat.new()
	if _item != null:
		sb.bg_color = Palette.track_color(_item.track)
		sb.border_color = Palette.track_border_color(_item.track)
	else:
		sb.bg_color = Palette.PANEL
		sb.border_color = Palette.PANEL_RIM
	var border_w := 2
	if selected:
		sb.border_color = Palette.GOLD_LIGHT
		border_w = 4
	sb.border_width_left = border_w
	sb.border_width_top = border_w
	sb.border_width_right = border_w
	sb.border_width_bottom = border_w
	sb.corner_radius_top_left = TILE_CORNER_RADIUS
	sb.corner_radius_top_right = TILE_CORNER_RADIUS
	sb.corner_radius_bottom_left = TILE_CORNER_RADIUS
	sb.corner_radius_bottom_right = TILE_CORNER_RADIUS
	add_theme_stylebox_override("normal", sb)
	add_theme_stylebox_override("hover", sb)
	add_theme_stylebox_override("pressed", sb)
	add_theme_stylebox_override("disabled", sb)
	add_theme_stylebox_override("focus", sb)


## The tile's art: the tier's own icon if there is one, else the class
## icon (ItemsData.tiered_item_icon_path). With no art, the letter shows.
func _apply_icon() -> void:
	_icon_rect.texture = null
	if _item == null:
		return
	var path := ItemsData.tiered_item_icon_path(_item.track, _item.class_key, int(_item.tier))
	if path != "":
		_icon_rect.texture = load(path)


## Shows the class's 2-letter monogram (`cls.letter`), e.g. "CA" for
## Captain — mirrors `<span class="letter">${cls.letter}</span>`.
func _apply_letter() -> void:
	if _item == null or _icon_rect.texture != null:
		_letter_label.text = ""
		return
	var cls := _find_class(_item.track, _item.class_key)
	_letter_label.text = String(cls.get("letter", "?"))


## Tier indicator as a row of up to 8 filled/unfilled pips, replacing the
## JS `<span class="pips">${'●'.repeat(item.tier)...}</span>` dot string
## with real Control nodes (simplest faithful translation of "a ring/pip
## count rather than a number badge" per the porting instructions).
func _apply_pips() -> void:
	var tier: int = 0
	if _item != null:
		tier = int(_item.get("tier", 0))
	var empty_pip_color := Palette.INK
	empty_pip_color.a = 0.25
	var pips := _pips_row.get_children()
	for i in range(pips.size()):
		var pip: ColorRect = pips[i]
		pip.visible = _item != null
		if i < tier:
			pip.color = Palette.GOLD_LIGHT
		else:
			pip.color = empty_pip_color


## The small "Cash In" button drawn directly on a maxed-out tile — only
## visible when Actions.can_cash_in(item) says this tile has nowhere left
## to merge to (mirrors the JS `if(canCashIn(item))` branch that appends
## `.item-cash-btn` to the slot).
func _apply_cash_button() -> void:
	_cash_button.visible = _item != null and Actions.can_cash_in(_item)


func _find_class(track: String, class_key: String) -> Dictionary:
	for c in ThemeData.TRACKS[track].classes:
		if c.key == class_key:
			return c
	return {}


func _on_pressed() -> void:
	tile_tapped.emit(idx)


func _on_cash_pressed() -> void:
	# No explicit stopPropagation() needed here the way the JS
	# `cashBtn.onpointerdown = (e)=>e.stopPropagation()` required: CashButton
	# is a separate Button layered on top of (not inside the clickable
	# surface logic of) this one, so Godot's own input handling already
	# gives the topmost control under the pointer sole ownership of the
	# click — this tile's own `pressed`/tile_tapped never fires for a tap
	# that lands on CashButton.
	cash_in_requested.emit(idx)
