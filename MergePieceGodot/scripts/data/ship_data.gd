extends Node
## Autoload: ShipData
## Ported from js/ship-data.js.
##
## SHIP DOCK SCENE
## ------------------------------------------------------------
## Same layered-image pattern as the avatar: a dock background drawn
## first, then one full-size transparent overlay per installed ship part
## (Ship tab). Unlike the avatar there's no combinatorial explosion here --
## just 11 files total (1 dock + 10 parts) -- since there's only ever one
## ship being built. See assets/ship/README.txt.
##
## Unlike the original browser version, Godot doesn't need an async
## Image.onload/onerror cache (`shipAssetCache` in the JS) -- res://
## assets are bundled at build/export time, so `load()`/`ResourceLoader`
## are synchronous. `get_ship_asset()` below collapses that whole
## load-and-cache dance into one call that returns null on a missing file,
## the same fallback case the JS `entry.status==='missing'` handled.

const SHIP_SCENE: Dictionary = {
	"asset_base": "res://assets/ship/",
	"fallback_w": 320,
	"fallback_h": 180,
	"dock_file": "dock_background.png",
}

## Purely cosmetic hull trim colors, bought from the Shop (see
## ShopData.buy_ship_trim()) and picked on the Ship tab -- an accent glow
## around the dock scene frame, since there's no hull art to recolor yet.
## Same "buy past no normal unlock" pattern as Wardrobe pieces.
const SHIP_TRIM: Array[Dictionary] = [
	{"key": "gilded", "label": "Gilded Trim", "color": "#E8C77E", "price": 70},
	{"key": "crimson", "label": "Crimson Trim", "color": "#B0402C", "price": 70},
	{"key": "seaglass", "label": "Sea-Glass Trim", "color": "#1F6F72", "price": 70},
	{"key": "royal", "label": "Royal Violet Trim", "color": "#6F5AA8", "price": 70},
]

## Flag-on-sail placement: hand-picked for the CURRENT dock_background.png
## (1407x768, main sail's open canvas roughly x=860-1080, y=15-230) --
## nudged slightly down-right of that patch's center per feedback on how
## it actually reads on the sail (vs. the raw bounding-box math). If that
## file gets redrawn at a different size or the sail moves, these numbers
## need to move with it.
const FLAG_ON_SCENE_PX := 4
const FLAG_ON_SCENE_ORIGIN_X := 950
const FLAG_ON_SCENE_ORIGIN_Y := 100


func find_trim(trim_key: String) -> Dictionary:
	for t in SHIP_TRIM:
		if t.key == trim_key:
			return t
	return {}


## Port of getShipAsset(filename): loads a ship-scene image from
## SHIP_SCENE.asset_base, returning null (the "missing" case) if the file
## doesn't exist, exactly like the JS img.onerror fallback -- just resolved
## synchronously instead of via a cached Image + callback.
func get_ship_asset(filename: String) -> Texture2D:
	if filename == null or filename == "":
		return null
	var path: String = SHIP_SCENE.asset_base + filename
	if not ResourceLoader.exists(path):
		return null
	return load(path) as Texture2D


## Port of shipPartFilename(classKey).
func ship_part_filename(class_key: String) -> String:
	return "part_%s.png" % class_key


## Port of allShipSceneFiles().
func all_ship_scene_files() -> Array[String]:
	var files: Array[String] = [SHIP_SCENE.dock_file]
	for c in ThemeData.TRACKS.ship.classes:
		files.append(ship_part_filename(c.key))
	return files


## Port of drawShipScene(canvas) + drawFlagOnScene(ctx), merged into one
## compositor that returns a finished texture instead of drawing straight
## onto a passed-in canvas element (there's no canvas tag here -- the
## caller, e.g. ship_screen.gd, puts the returned ImageTexture on a
## TextureRect). `ship_build` is GameState.state.ship_build (keyed by Ship
## class key -> bool installed); `flag_array` is GameState.state.flag.
func build_ship_scene_texture(ship_build: Dictionary, flag_array: Array) -> ImageTexture:
	var dock_tex: Texture2D = get_ship_asset(SHIP_SCENE.dock_file)
	var w: int = SHIP_SCENE.fallback_w
	var h: int = SHIP_SCENE.fallback_h
	var dock_image: Image = null
	if dock_tex:
		dock_image = dock_tex.get_image()
		# blit_rect/blend_rect both require the source Image to be in the
		# exact same format as the destination -- loaded PNGs can come back
		# as FORMAT_RGB8 (no alpha channel) or another format depending on
		# import settings, which throws "Condition format != p_src->format"
		# at runtime if not normalized first.
		if dock_image.get_format() != Image.FORMAT_RGBA8:
			dock_image.convert(Image.FORMAT_RGBA8)
		w = dock_image.get_width()
		h = dock_image.get_height()

	var canvas := Image.create_empty(w, h, false, Image.FORMAT_RGBA8)
	if dock_image:
		canvas.blit_rect(dock_image, Rect2i(0, 0, w, h), Vector2i.ZERO)

	for c in ThemeData.TRACKS.ship.classes:
		if not ship_build.get(c.key, false):
			continue
		var part_tex: Texture2D = get_ship_asset(ship_part_filename(c.key))
		if part_tex:
			var part_image: Image = part_tex.get_image()
			if part_image.get_format() != Image.FORMAT_RGBA8:
				part_image.convert(Image.FORMAT_RGBA8)
			canvas.blend_rect(part_image, Rect2i(0, 0, part_image.get_width(), part_image.get_height()), Vector2i.ZERO)

	_draw_flag_on_scene(canvas, flag_array)
	return ImageTexture.create_from_image(canvas)


## Port of drawFlagOnScene(ctx): paints the player-designed flag (see
## FlagData) directly onto the dock scene's sail, pixel by pixel -- no art
## file, since this one's generated in-browser/in-engine.
func _draw_flag_on_scene(canvas: Image, flag_array: Array) -> void:
	for r in range(FlagData.FLAG_H):
		for c in range(FlagData.FLAG_W):
			var color_hex = flag_array[r * FlagData.FLAG_W + c]
			if color_hex:
				var x := FLAG_ON_SCENE_ORIGIN_X + c * FLAG_ON_SCENE_PX
				var y := FLAG_ON_SCENE_ORIGIN_Y + r * FLAG_ON_SCENE_PX
				canvas.fill_rect(Rect2i(x, y, FLAG_ON_SCENE_PX, FLAG_ON_SCENE_PX), Color(color_hex))
