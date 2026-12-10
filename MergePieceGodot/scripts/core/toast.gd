extends Node

## Toast: global toast-notification popup, ported from the JS `toast(msg, ms)`
## helper (state.js) which wrote text into a `#toast` div, toggled a CSS
## `.show` fade class, and cleared/reset a timeout on repeat calls.
##
## Any script calls `Toast.show_message("...")` the same way the JS called
## `toast("...")`. The autoload builds and owns its own CanvasLayer, added
## straight to the scene tree root in `_ready()`, so it floats above every
## screen regardless of which one is currently showing.

const FADE_IN_TIME := 0.18
const FADE_OUT_TIME := 0.25
const DEFAULT_SECONDS := 2.4

var _canvas_layer: CanvasLayer
var _panel: PanelContainer
var _label: Label
var _hide_timer: Timer
var _tween: Tween


func _ready() -> void:
	_canvas_layer = CanvasLayer.new()
	_canvas_layer.layer = 100
	_canvas_layer.name = "ToastLayer"

	_panel = PanelContainer.new()
	_panel.name = "ToastPanel"
	_panel.modulate = Color(1, 1, 1, 0) # start fully transparent
	_panel.visible = false
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

	# Anchor near the bottom-center of the 1080x1920 portrait canvas.
	_panel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_panel.anchor_left = 0.5
	_panel.anchor_right = 0.5
	_panel.anchor_top = 1.0
	_panel.anchor_bottom = 1.0
	_panel.offset_left = -420
	_panel.offset_right = 420
	_panel.offset_top = -220
	_panel.offset_bottom = -140
	_panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.125, 0.125, 0.109, 0.92) # dark, semi-transparent (~ --ink)
	style.corner_radius_top_left = 14
	style.corner_radius_top_right = 14
	style.corner_radius_bottom_left = 14
	style.corner_radius_bottom_right = 14
	style.content_margin_left = 24
	style.content_margin_right = 24
	style.content_margin_top = 14
	style.content_margin_bottom = 14
	_panel.add_theme_stylebox_override("panel", style)

	_label = Label.new()
	_label.name = "ToastLabel"
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_label.add_theme_color_override("font_color", Color(0.937, 0.890, 0.776)) # ~ --parchment
	_label.add_theme_font_size_override("font_size", 28)
	_panel.add_child(_label)

	_canvas_layer.add_child(_panel)
	# Deferred: Toast is an autoload, so this _ready() runs while the
	# SceneTree root is still busy adding the other autoload singletons as
	# its children -- an immediate add_child(_canvas_layer) here hits
	# "Parent node is busy setting up children". One-frame defer sidesteps it.
	get_tree().root.add_child.call_deferred(_canvas_layer)

	_hide_timer = Timer.new()
	_hide_timer.one_shot = true
	_hide_timer.timeout.connect(_on_hide_timeout)
	add_child(_hide_timer)


## Shows `text` in the toast popup for `seconds`, fading in/out like the
## original CSS `.show` transition. Calling this again while a toast is
## already showing just restarts the timer/text immediately (matches the
## JS clearTimeout + reuse behavior) instead of stacking.
func show_message(text: String, seconds: float = DEFAULT_SECONDS) -> void:
	if _label == null:
		# Called before _ready() has run (shouldn't normally happen for an
		# autoload, but guard anyway).
		await ready
	_label.text = text
	_hide_timer.stop()

	if _tween and _tween.is_valid():
		_tween.kill()

	if _panel.visible and _panel.modulate.a > 0.0:
		# Already showing: just reset the text/timer, no re-fade-in.
		_panel.modulate.a = 1.0
	else:
		_panel.visible = true
		_panel.modulate.a = 0.0
		_tween = create_tween()
		_tween.tween_property(_panel, "modulate:a", 1.0, FADE_IN_TIME)

	_hide_timer.start(seconds)


func _on_hide_timeout() -> void:
	if _tween and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.tween_property(_panel, "modulate:a", 0.0, FADE_OUT_TIME)
	_tween.tween_callback(func(): _panel.visible = false)
