extends Control
## scripts/ui/shop_screen.gd
## Ported from renderShopTab() + renderShopPanel() in
## js/render-shop-logbook.js.
##
## Reached from the main tab bar (see PORTING_SPEC.md's source map:
## js/render-shop-logbook.js -> ShopScreen.tscn + LogbookScreen.tscn).
## Four shelves, exactly as the original laid them out top to bottom --
## Weapons, Power-Ups, Ship Cosmetics, Wardrobe (see ShopData's own header
## comment for why Weapons/Wardrobe rotate daily while Power-Ups/Ship
## Cosmetics are always available) -- plus the player's own found-item
## inventory for selling, which the original kept as a separate
## renderShopPanel() function (reused from the World Map) but which this
## port folds directly into the bottom of the Shop screen per the porting
## brief, since there's nowhere else on a Godot tab bar for it to live.
##
## Like every other screen, this throws away and rebuilds its whole
## subtree from GameState.state each time `refresh()` runs rather than
## patching individual controls in place -- the direct GDScript analogue
## of renderAll() re-rendering the DOM from scratch in the JS original.
## There is no DOM diffing to get wrong this way, at the cost of some
## churn; fine for a tab that's only visible, and only refreshed, when
## the player is actually looking at it.

@onready var _content: VBoxContainer = %ContentVBox

const _WEEKDAYS := ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const _MONTHS := ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


func _ready() -> void:
	add_to_group("refreshable")
	# Deferred: if this screen happens to be (or be inside) a scene that's
	# still entering the tree when _ready() runs, populating `_content`
	# with add_child() calls RIGHT NOW can hit Godot's "Parent node is
	# busy setting up children" error. Deferring one idle frame sidesteps
	# that regardless of how/when this screen gets instantiated.
	refresh.call_deferred()


func refresh() -> void:
	for child in _content.get_children():
		child.queue_free()

	_build_header()
	_build_gold_banner()
	_build_weapons_section()
	_build_powerups_section()
	_build_ship_cosmetics_section()
	_build_wardrobe_section()
	_build_inventory_section()


# ---------------- Header ----------------

func _build_header() -> void:
	var title := Label.new()
	title.text = "🛒 Parrot's Plunder Trading Post"
	title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title.add_theme_font_size_override("font_size", 36)
	title.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	_content.add_child(title)

	# "Fresh stock every day" -- see ShopData.daily_seed(): Weapons and
	# Wardrobe restock from today's calendar date, not plain random, so
	# everyone sees the same shelf all day with no server involved.
	var sub := Label.new()
	sub.text = "Fresh stock every day — today's date sets what's on the shelf, so check back tomorrow for something new (%s)." % _today_date_string()
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	_content.add_child(sub)


## Mirrors `new Date().toDateString()` closely enough for display purposes
## ("Mon Jan 01 2026") -- GDScript has no locale-aware date formatter, so
## this hand-rolls the same shape from Time.get_date_dict_from_system().
func _today_date_string() -> String:
	var d := Time.get_date_dict_from_system()
	var unix := Time.get_unix_time_from_datetime_dict(d)
	var full := Time.get_datetime_dict_from_unix_time(int(unix))
	var weekday: int = full.get("weekday", 0)
	return "%s %s %02d %d" % [_WEEKDAYS[weekday], _MONTHS[d.month - 1], d.day, d.year]


## Shown prominently at the TOP of the Shop screen specifically (in addition
## to whatever currency row the shared header already carries) since this is
## the one screen where the player is actually about to spend it.
func _build_gold_banner() -> void:
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.PANEL
	sb.border_color = Palette.GOLD
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(12)
	sb.set_content_margin_all(16)
	panel.add_theme_stylebox_override("panel", sb)

	var lbl := Label.new()
	lbl.text = "💰 Gold: %s" % GameState.fmt(GameState.state.gold)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.add_theme_font_size_override("font_size", 34)
	lbl.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	panel.add_child(lbl)

	_content.add_child(panel)


# ---------------- Weapons ----------------

func _build_weapons_section() -> void:
	_content.add_child(_section_title("Weapons"))

	# Equip-only for now -- no combat math behind these yet (still being
	# designed) -- but equipping one from the Character tab draws it on
	# the avatar. See ShopData.WEAPON_POOL's own comment.
	var seed := ShopData.daily_seed()
	var weapons: Array = ShopData.seeded_pick(ShopData.WEAPON_POOL, seed, 1, 2)

	var grid := _new_grid()
	for w in weapons:
		var owned: bool = GameState.state.owned_weapons.get(w.key, false)
		var btn := _make_buy_button(w.price, owned, "Owned", func(): ShopData.buy_weapon(w.key))
		var icon := _load_avatar_art_or_null(w.get("file", ""))
		grid.add_child(_make_card(w.label, [w.flavor], icon, btn, owned))
	_content.add_child(grid)


# ---------------- Power-Ups ----------------

func _build_powerups_section() -> void:
	_content.add_child(_section_title("Power-Ups"))
	_content.add_child(_subtitle("Charges for the Merge Deck — stack up, spend anytime."))

	# Always available, not part of the daily rotation (see ShopData's
	# header comment) -- buys Merge Deck charges directly, same counters
	# waypoint choices also grant.
	var grid := _new_grid()
	for p in ShopData.POWERUP_SHOP:
		var owned: int = GameState.state.power_ups.get(p.key, 0)
		var lines := [p.flavor]
		if owned > 0:
			lines.append("Owned: %d" % owned)
		var btn := Button.new()
		btn.text = "Buy (%dg)" % p.price
		btn.disabled = GameState.state.gold < p.price
		btn.pressed.connect(func(): ShopData.buy_power_up(p.key, p.price))
		grid.add_child(_make_card(p.label, lines, null, btn, owned > 0))
	_content.add_child(grid)


# ---------------- Ship Cosmetics ----------------

func _build_ship_cosmetics_section() -> void:
	_content.add_child(_section_title("Ship Cosmetics"))
	_content.add_child(_subtitle("Hull trim colors — pick one on the Ship tab once bought."))

	# Purely cosmetic hull trim (ShipData.SHIP_TRIM) -- always available,
	# same "buy past no normal unlock" pattern as Wardrobe below. There's
	# no hull art to recolor yet, so the swatch itself IS the preview.
	var grid := _new_grid()
	for t in ShipData.SHIP_TRIM:
		var owned: bool = GameState.state.owned_ship_trim.get(t.key, false)
		var swatch := ColorRect.new()
		swatch.color = Color(t.color)
		swatch.custom_minimum_size = Vector2(48, 48)
		var btn := _make_buy_button(t.price, owned, "Owned", func(): ShopData.buy_ship_trim(t.key))
		grid.add_child(_make_card(t.label, [], swatch, btn, owned))
	_content.add_child(grid)


# ---------------- Wardrobe ----------------

func _build_wardrobe_section() -> void:
	_content.add_child(_section_title("Wardrobe"))
	_content.add_child(_subtitle("Buy your way past the usual unlock condition."))

	# Whichever Hair/Hat/Outfit pieces are currently locked -- buying one
	# unlocks it instantly as an alternative to meeting its normal
	# progression hint (see ShopData.build_wardrobe_shop_pool()).
	var seed := ShopData.daily_seed()
	var wardrobe_items: Array = ShopData.seeded_pick(ShopData.build_wardrobe_shop_pool(), seed, 3, 2)

	if wardrobe_items.is_empty():
		_content.add_child(_hint_chip("Nothing here today — every wardrobe piece is already unlocked."))
		return

	var grid := _new_grid()
	var price := 100
	for entry in wardrobe_items:
		var opt: Dictionary = entry.opt
		var category: String = entry.category
		var hint: String = opt.get("unlock", {}).get("hint", "")
		var lines := ["%s · normally: %s" % [category.capitalize(), hint]]
		var btn := Button.new()
		btn.text = "Buy (%dg)" % price
		btn.disabled = GameState.state.gold < price
		btn.pressed.connect(func(): ShopData.buy_wardrobe_item(category, opt.key, price))
		var icon := _load_avatar_art_or_null(opt.get("file", ""))
		grid.add_child(_make_card(opt.label, lines, icon, btn, true))
	_content.add_child(grid)


# ---------------- Sell Your Haul (renderShopPanel in the source) ----------------

func _build_inventory_section() -> void:
	_content.add_child(_section_title("Sell Your Haul"))
	_content.add_child(_subtitle("Sell whatever you've picked up exploring. Discovered at a trading post island — usable anytime after that."))

	var inventory: Array = GameState.state.inventory
	if inventory.is_empty():
		_content.add_child(_hint_chip("Nothing to sell yet — explore islands to find loot."))
		return

	var list := VBoxContainer.new()
	list.add_theme_constant_override("separation", 10)
	var total := 0
	for entry in inventory:
		total += int(entry.get("value", 0))
		list.add_child(_make_inventory_row(entry))
	_content.add_child(list)

	var sell_all := Button.new()
	sell_all.text = "Sell All (%dg)" % total
	sell_all.pressed.connect(func(): Actions.sell_all_items())
	_content.add_child(sell_all)


## One row of the player's inventory: `{id, name, source, value}` -- see
## this file's final report for the exact shape this was built against.
func _make_inventory_row(entry: Dictionary) -> PanelContainer:
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.PARCHMENT
	sb.border_color = Palette.PARCHMENT_SHADOW
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(8)
	sb.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", sb)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	panel.add_child(row)

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(info)

	var name_lbl := Label.new()
	name_lbl.text = str(entry.get("name", "Unknown Item"))
	name_lbl.add_theme_color_override("font_color", Palette.INK)
	info.add_child(name_lbl)

	var source_lbl := Label.new()
	source_lbl.text = "from %s" % str(entry.get("source", "?"))
	source_lbl.add_theme_font_size_override("font_size", 16)
	source_lbl.add_theme_color_override("font_color", Palette.INK_SOFT)
	info.add_child(source_lbl)

	var value: int = int(entry.get("value", 0))
	var item_id: int = int(entry.get("id", -1))
	var sell_btn := Button.new()
	sell_btn.text = "Sell (%dg)" % value
	sell_btn.pressed.connect(func(): Actions.sell_item(item_id))
	row.add_child(sell_btn)

	return panel


# ---------------- Shared small-widget helpers ----------------

func _section_title(text: String) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", 28)
	l.add_theme_color_override("font_color", Palette.GOLD_LIGHT)
	return l


func _subtitle(text: String) -> Label:
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_size_override("font_size", 18)
	l.add_theme_color_override("font_color", Palette.PARCHMENT_DARK)
	return l


func _hint_chip(text: String) -> PanelContainer:
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.PARCHMENT_DARK
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", sb)
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_color_override("font_color", Palette.INK_SOFT)
	panel.add_child(l)
	return panel


func _new_grid() -> GridContainer:
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 16)
	grid.add_theme_constant_override("v_separation", 16)
	return grid


## A single purchasable card: optional icon, title, flavor/info lines, then
## a buy/owned button. `filled` mirrors the source's `.hb-card.filled`
## class (something the player already owns/unlocked gets a brighter card).
func _make_card(title: String, lines: Array, icon: Control, button: Button, filled: bool) -> PanelContainer:
	var panel := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Palette.PARCHMENT if filled else Palette.PARCHMENT_DARK
	sb.border_color = Palette.GOLD if filled else Palette.PARCHMENT_SHADOW
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(14)
	panel.add_theme_stylebox_override("panel", sb)
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 6)
	panel.add_child(vbox)

	if icon:
		var icon_center := CenterContainer.new()
		icon_center.add_child(icon)
		vbox.add_child(icon_center)

	var title_lbl := Label.new()
	title_lbl.text = title
	title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title_lbl.add_theme_color_override("font_color", Palette.INK)
	vbox.add_child(title_lbl)

	for line in lines:
		var l := Label.new()
		l.text = str(line)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.add_theme_font_size_override("font_size", 16)
		l.add_theme_color_override("font_color", Palette.INK_SOFT)
		vbox.add_child(l)

	if button:
		vbox.add_child(button)

	return panel


func _make_buy_button(price: int, owned: bool, owned_text: String, callback: Callable) -> Button:
	var btn := Button.new()
	if owned:
		btn.text = owned_text
		btn.disabled = true
	else:
		btn.text = "Buy (%dg)" % price
		btn.disabled = GameState.state.gold < price
		btn.pressed.connect(callback)
	return btn


## Weapon/Wardrobe art lives under AvatarData.ASSET_BASE (same files the
## avatar rig layers draw). Most of these simply don't exist yet (per the
## project's asset checklist) -- this mirrors the JS onerror fallback by
## null-checking first and just omitting the icon slot entirely rather
## than showing a broken image reference (see PORTING_SPEC.md "Asset path
## mapping"). Unlike Logbook's track/class icons, weapons and wardrobe
## options carry no `letter` field to fall back to, so there's no monogram
## badge to draw here -- a plain text-only card is the correct fallback.
func _load_avatar_art_or_null(file: String) -> Control:
	if file == null or file == "":
		return null
	var path: String = AvatarData.ASSET_BASE + file
	if not ResourceLoader.exists(path):
		return null
	var tex := TextureRect.new()
	tex.texture = load(path)
	tex.custom_minimum_size = Vector2(72, 72)
	tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	return tex
