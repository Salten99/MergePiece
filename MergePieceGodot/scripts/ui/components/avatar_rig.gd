extends Control
## AvatarRig — reusable composited character portrait.
## Ported from drawAvatarOnCanvas() in js/avatar-data.js (see
## PORTING_SPEC.md "Avatar/wardrobe rendering"). Replaces HTML canvas
## compositing with four stacked TextureRect layers whose textures get
## swapped per the chosen wardrobe options, instead of redrawing pixels
## into a 2D context every frame.
##
## Layer order (bottom -> top) is BodyLayer, OutfitLayer, HairLayer,
## HatLayer, matching node order in AvatarRig.tscn. This is the ACTUAL
## draw order from drawAvatarOnCanvas()'s `layers` array
## (`[bodyFilename(choices), outfit.file, hair.file, hat.file, ...]`,
## each drawn in sequence on top of the last) — NOT the stale top-of-file
## source comment "Layers draw in order Body -> Outfit -> Hair -> Hat"...
## wait, that comment actually agrees with the code for once. The thing
## worth flagging instead: outfit/hat (and weapon, not ported here — no
## weapon layer exists in this rig) are gated by
## AvatarData.WARDROBE_LAYERS_ENABLED in the original (`WARDROBE_LAYERS_ENABLED
## && outfit.file`, `WARDROBE_LAYERS_ENABLED && hat.file`), but **hair is
## NOT gated by that flag** (`hair.file` appears bare in the `layers` array) —
## the source comment above WARDROBE_LAYERS_ENABLED explains hair is
## deliberately exempt since its old mismatched-scale placeholder art was
## deleted outright rather than hidden. So with WARDROBE_LAYERS_ENABLED == false
## (current default), live behavior is: body + hair show, outfit/hat stay
## hidden. This rig preserves that exactly — only HairLayer is independent
## of the WARDROBE_LAYERS_ENABLED gate below.

var _body_layer: TextureRect
var _outfit_layer: TextureRect
var _hair_layer: TextureRect
var _hat_layer: TextureRect
var _refs_ready := false

## Lazily built once and reused across set_choices() calls so we don't
## allocate a new ShaderMaterial/Shader every refresh.
var _hair_shader_material: ShaderMaterial


func _ready() -> void:
	_ensure_refs()
	_ensure_hair_shader_material()


## Resolves the %UniqueName layer references on demand instead of via
## @onready. Some callers (e.g. crew_screen.gd's dynamically-built crew-room
## portraits) call set_choices() on a freshly-instantiate()'d AvatarRig
## BEFORE add_child()'ing it into the live tree — @onready wouldn't fire
## until _ready(), which only happens once the node actually enters the
## SceneTree, so those calls would hit a null layer. Unique-name lookup
## (%Name) resolves via the owner set at instantiate() time, which works
## whether or not the node is in the tree yet, so calling it eagerly here
## is safe in both call orders.
func _ensure_refs() -> void:
	if _refs_ready:
		return
	_body_layer = %BodyLayer
	_outfit_layer = %OutfitLayer
	_hair_layer = %HairLayer
	_hat_layer = %HatLayer
	_refs_ready = true


## Swaps each layer's texture to match `choices` and shows/hides layers
## per AvatarData.WARDROBE_LAYERS_ENABLED, mirroring drawAvatarOnCanvas().
## `choices` shape matches state.avatar: { build, hair, hat, outfit,
## hair_color, eye_color, ... }. Any key may be absent; AvatarData's
## find_* helpers fall back to option index 0 just like the JS
## `.find(...) || AVATAR.xxx[0]` pattern.
func set_choices(choices: Dictionary) -> void:
	_ensure_refs()
	var build_opt: Dictionary = AvatarData.find_build(choices.get("build", ""))
	var hair_opt: Dictionary = AvatarData.find_hair(choices.get("hair", ""))
	var hat_opt: Dictionary = AvatarData.find_hat(choices.get("hat", ""))
	var outfit_opt: Dictionary = AvatarData.find_outfit(choices.get("outfit", ""))

	# Body: always drawn (idx 0 in the JS `layers` array is never gated).
	_set_layer_texture(_body_layer, build_opt.get("file", ""))

	# Outfit and Hat: hidden entirely unless WARDROBE_LAYERS_ENABLED is true
	# (see class doc above — matches `WARDROBE_LAYERS_ENABLED && outfit.file`
	# / `WARDROBE_LAYERS_ENABLED && hat.file` in drawAvatarOnCanvas()).
	if AvatarData.WARDROBE_LAYERS_ENABLED:
		_set_layer_texture(_outfit_layer, outfit_opt.get("file", ""))
		_set_layer_texture(_hat_layer, hat_opt.get("file", ""))
	else:
		_outfit_layer.texture = null
		_outfit_layer.visible = false
		_hat_layer.texture = null
		_hat_layer.visible = false

	# Hair: NOT gated by WARDROBE_LAYERS_ENABLED — draws whenever the
	# option has a file (bald/"" means no art, just an empty layer).
	_set_layer_texture(_hair_layer, hair_opt.get("file", ""))
	_apply_hair_recolor(choices.get("hair_color", null))

	# Eye color: ports the dead-but-present code path (no UI currently
	# drives it, per the spec's "carry over inert features" instruction).
	_apply_eye_recolor(choices.get("eye_color", null))


## Loads `filename` under AvatarData.ASSET_BASE and assigns it to `layer`,
## hiding the layer instead if there's no file to load (empty/"" file,
## e.g. "Bald"/"No Hat") or if the file fails to load (mirrors the JS
## `img.onerror -> status:'missing'` fallback instead of erroring out).
func _set_layer_texture(layer: TextureRect, filename: String) -> void:
	if filename.is_empty():
		layer.texture = null
		layer.visible = false
		return
	var tex: Texture2D = _load_texture_or_null(AvatarData.ASSET_BASE + filename)
	if tex == null:
		layer.texture = null
		layer.visible = false
		return
	layer.texture = tex
	layer.visible = true


## `load()` would print a console error for a path that doesn't exist;
## checking ResourceLoader.exists() first lets missing art (referenced in
## AvatarData but not yet on disk) fail quietly, the same way the original
## `Image.onerror` handler silently flipped status to 'missing' with no
## thrown error.
func _load_texture_or_null(path: String) -> Texture2D:
	if not ResourceLoader.exists(path):
		return null
	var res: Resource = load(path)
	if res == null or not (res is Texture2D):
		return null
	return res


func _ensure_hair_shader_material() -> void:
	if _hair_shader_material == null:
		_hair_shader_material = ShaderMaterial.new()
		_hair_shader_material.shader = load("res://shaders/hue_shift.gdshader")
		_hair_shader_material.set_shader_parameter("hue_degrees", 0.0)
		_hair_layer.material = _hair_shader_material


## Hair color recolor via the hue_shift shader, replacing the JS
## hairSpectrumFilter()/recolorFilter() CSS `filter` strings applied to
## the canvas 2D context. `hair_color` is forwarded straight through as
## `hue_degrees` per the porting spec; `null` (no color chosen) leaves the
## shader at hue_degrees == 0.0, i.e. the art's original baked-in color,
## matching `choices.hairColor != null` gating the recolor branch in
## drawAvatarOnCanvas(). Note this is a simplified port of the JS's fuller
## 0-100 white -> rainbow -> black spectrum curve (hairSpectrumFilter) —
## the shader only does a hue rotation, not the brightness/saturation
## ramps at the white/black ends (HAIR_SPECTRUM_WHITE_END/BLACK_START).
func _apply_hair_recolor(hair_color) -> void:
	_ensure_hair_shader_material()
	var hue_degrees: float = 0.0
	if hair_color != null:
		hue_degrees = float(hair_color)
	_hair_shader_material.set_shader_parameter("hue_degrees", hue_degrees)


## Eyes are baked into the body art, not a separate layer (same as the JS
## original, which re-draws a clipped EYE_REGION of the body canvas with a
## recolorFilter() instead of using a dedicated eye sprite). No real PNG
## layer exists for eyes, and no UI currently sets eye_color (same as
## live JS, where nothing sets choices.eyeColor either) — so this is an
## intentional no-op stub, kept present per the porting spec's "carry
## over inert features as-is" instruction rather than deleted or faked
## with art that doesn't exist. If/when eye color art or a shader-based
## region recolor is added, it hooks in here.
func _apply_eye_recolor(eye_color) -> void:
	pass
