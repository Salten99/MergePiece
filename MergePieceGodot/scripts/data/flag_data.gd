extends Node
## Autoload: FlagData
## Ported from js/flag-data.js.
##
## PIRATE FLAG EDITOR
## ------------------------------------------------------------
## A real pixel editor (not a loaded PNG) -- the player paints
## GameState.state.flag directly, cell by cell, on the Ship tab's Flag
## sub-page. It's a flat array, row-major, FLAG_W*FLAG_H long; each entry
## is a hex color String or null (transparent).
##
## The finished design is drawn live in two places, both straight from the
## pixel data, no art file involved:
##   - onto the ship's sail on the Ship tab's dock scene, by
##     ShipData's ship-scene compositor (drawFlagOnScene() in the
##     original ship-data.js)
##   - as a small always-visible preview in the header next to the
##     title/avatar, by render_flag_to_image() below (drawFlagPreview() in
##     the original)

const FLAG_W := 30
const FLAG_H := 30

const FLAG_PALETTE: Array[Dictionary] = [
	{"key": "black", "color": "#1A1512"},
	{"key": "white", "color": "#F2ECE0"},
	{"key": "red", "color": "#B0402C"},
	{"key": "gold", "color": "#C8963C"},
	{"key": "teal", "color": "#1F6F72"},
	{"key": "purple", "color": "#6F5AA8"},
	{"key": "brown", "color": "#5C3D22"},
]


## Port of paintFlagCell(idx, cellEl): the original also pushed the new
## color straight onto the DOM cell element for immediate per-cell visual
## feedback while painting (no full renderAll() -- that would be wasteful
## mid-drag). In Godot, that per-cell visual update is the Flag editor
## scene's own job (update just the one cell Control it just painted);
## this function only touches the data, same division of responsibility.
func paint_flag_cell(idx: int) -> void:
	GameState.state.flag[idx] = GameState.state.flag_current_color


## Port of clearFlag(): resets every cell to null (transparent) and asks
## every screen to refresh (the JS called the global renderAll()).
func clear_flag() -> void:
	var blank: Array = []
	blank.resize(FLAG_W * FLAG_H)
	blank.fill(null)
	GameState.state.flag = blank
	get_tree().call_group("refreshable", "refresh")


## Port of drawFlagPreview(canvas) -- generalized into a reusable
## Godot-friendly builder instead of one hardcoded 46x46 header canvas, so
## both the header's small flag icon AND the full flag editor screen can
## call it (the editor would pass a larger cell_px to paint a bigger grid).
##
## Builds an Image of size (FLAG_W*cell_px) x (FLAG_H*cell_px): fills it
## solid black first (so an unpainted design still reads as a black square
## instead of being invisible/transparent, matching the header preview's
## intent), then stamps each painted cell's stored hex color over it with
## no smoothing (nearest-neighbor, pixel-art style, matching the JS
## `ctx.imageSmoothingEnabled = false`). Null/unset cells are left showing
## the black backdrop through, exactly like the original leaving them
## untouched.
func render_flag_to_image(flag_array: Array, cell_px: int = 8) -> ImageTexture:
	var w := FLAG_W * cell_px
	var h := FLAG_H * cell_px
	var img := Image.create_empty(w, h, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 1))

	for r in range(FLAG_H):
		for c in range(FLAG_W):
			var color_hex = flag_array[r * FLAG_W + c]
			if color_hex:
				img.fill_rect(Rect2i(c * cell_px, r * cell_px, cell_px, cell_px), Color(color_hex))

	return ImageTexture.create_from_image(img)
