extends Control
## InfoScreen — ported from renderInfoTab() / infoSection() in js/render-info.js.
##
## "HOW TO PLAY" -- a static reference page reachable from the header nav
## from anywhere in the game (like Logbook and World Map). Per the source's
## own top-of-file comment: it pulls a few lines straight from THEME/TRACKS
## (track descriptions, rank names) instead of re-typing them, so this stays
## accurate if that content ever changes -- everything else is written
## fresh, describing mechanics that live in actions.js/worldmap-data.js/
## ship-data.js rather than in THEME. That split is preserved here: the
## "The Four Tracks" section pulls live from `ThemeData.TRACKS`, every other
## section's body text below is copied verbatim from the source (HTML
## <strong>/<em>/<br> converted to BBCode [b]/[i]/newlines, wording
## otherwise untouched -- including places that still say "Click" even
## though the Godot build is tap-to-select, since this is a direct text
## port, not a rewrite).
##
## Fully static content, same as the source (infoSection() bodies are
## hardcoded HTML strings, not functions of `state`) -- refresh() is an
## intentional no-op.

@onready var _sections_box: VBoxContainer = %SectionsBox


func _ready() -> void:
	add_to_group("refreshable")
	_build_sections.call_deferred()


## No-op: every section here is static reference text, same as the source
## (renderInfoTab() reads no `state`). Nothing to redraw.
func refresh() -> void:
	pass


func _build_sections() -> void:
	for child in _sections_box.get_children():
		child.queue_free()

	_sections_box.add_child(_build_header())

	_sections_box.add_child(_build_section("⚓ The Merge Deck", _merge_deck_body()))
	_sections_box.add_child(_build_section("🗂️ The Four Tracks", _four_tracks_body()))
	_sections_box.add_child(_build_section("🗺️ The World Map",
		"Your journey starts at Home Port and branches out across four seas, each a chain of islands ending in a section boss. Every sea after the first only opens once the previous one's boss is defeated.\n\nClicking an available island lets you [b]Explore[/b] it (a small flat Gold/Renown reward, plus a chance at a recruitable crew member, a loose item, or a rare Magic Fruit). Once explored, most islands show a list of [b]Orders[/b] — fulfill them with Supplies you've stockpiled (merge Supplies tiles, then store them on the Ship tab) to earn points. Enough points opens the islands further down that branch and, eventually, unlocks a boss fight against that island's enemy crew, using your Crew's combined ATK/DEF/HP.\n\nThe dashed lines between islands are waypoints — small optional detours with a 3-way choice of reward (never a wrong pick) once that leg's been traveled. One island per sea is a Trading Post instead of a fight: no orders, just a permanent Shop connection for selling whatever loot you've picked up."))
	_sections_box.add_child(_build_section("🔨 Ship & Flag",
		"The Ship tab tracks the vessel currently under construction. Merging a Ship-track class to Legendary lets you install that part — Hull, Sails, Cannons, Wheel, Anchor, Figurehead, Crow's Nest, Cargo Hold, Rigging, or Ensign — onto the dock scene; install all 10 to launch it into your Fleet.\n\nThe Flag sub-tab is a real pixel editor — paint your own jolly roger, cell by cell. It shows up live on the ship's sail in the dock scene above, and as a small preview in the header next to your avatar.\n\nSupplies sub-tab is where merged Supplies tiles actually land once collected, ready to spend on island Orders out on the World Map."))
	_sections_box.add_child(_build_section("🧑‍✈️ Character & Crew",
		"The Character tab is your own look — build, skin tone, hair, hat, outfit, weapon, and height, unlocked mostly by playing (some pieces need specific feats, shown right on the picker). You're always the Captain: that role starts recruited and only ranks up by merging Captain tiles, no encounter needed.\n\nEvery other Crew role has to be met out on the World Map first before its tiles start appearing from the Recruit button. Once recruited, merging their tiles ranks them up — raising their combat stats and unlocking wardrobe pieces just like your own Captain."))
	_sections_box.add_child(_build_section("🛒 Shop",
		"Appears once you've discovered a Trading Post island. Sell off loose loot found while exploring, and spend Gold on cosmetics — wardrobe pieces, weapons, and ship hull trim — some available immediately, others unlocked by a feat shown on their card."))
	_sections_box.add_child(_build_section("💰 Currencies", _currencies_body()))
	_sections_box.add_child(_build_section("💡 Quick Tips", _quick_tips_body(), false))


func _build_header() -> Control:
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 4)

	var title := Label.new()
	title.text = "📖 How to Play"
	title.add_theme_font_size_override("font_size", 40)
	title.add_theme_color_override("font_color", Palette.PARCHMENT)
	box.add_child(title)

	var sub := Label.new()
	sub.text = "The short version: merge tiles on the Merge Deck to build up your Crew, Treasure, Ship, and Supplies — then spend the results out on the World Map."
	sub.add_theme_font_size_override("font_size", 24)
	sub.add_theme_color_override("font_color", Palette.TEAL_LIGHT)
	sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(sub)

	return box


## One `infoSection(title, bodyHtml)` -- a bold section title (mirroring
## `.avatar-section-title`) followed by a BBCode body, with a dashed-style
## separator below (`.info-section{border-bottom:1px dashed ...}`).
func _build_section(title_text: String, bbcode_body: String, with_separator: bool = true) -> Control:
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)

	var title := Label.new()
	title.text = title_text
	title.add_theme_font_size_override("font_size", 28)
	title.add_theme_color_override("font_color", Palette.PARCHMENT)
	box.add_child(title)

	var body := RichTextLabel.new()
	body.bbcode_enabled = true
	body.fit_content = true
	body.scroll_active = false
	body.text = bbcode_body
	body.add_theme_font_size_override("normal_font_size", 24)
	body.add_theme_color_override("default_color", Palette.PARCHMENT)
	box.add_child(body)

	if with_separator:
		var sep := HSeparator.new()
		box.add_child(sep)

	return box


## `TRACKS.crew.rankPrefixes.join(' → ')` from the source — the Merge Deck
## section always cites the Crew track's 8 rank names as the example.
func _merge_deck_body() -> String:
	var rank_prefixes: PackedStringArray = PackedStringArray(ThemeData.TRACKS.crew.rank_prefixes)
	var ranks_joined: String = " → ".join(rank_prefixes)
	return "One shared board (12x12) holds every tile in the game — Crew, Treasure, Ship parts, and Supplies all merge in the same space, so an empty slot is the only thing you're ever short on.\n\nThe four buttons above the board each drop a random Tier 1 tile from that track onto an empty slot, free of charge. Click a tile to select it, then click a second tile of the [i]same track, class, and tier[/i] to merge them into one tile, one tier higher. There are 8 tiers per class: %s.\n\nSelecting a lone Tier 8 (Legendary) tile by itself offers [b]Cash It In[/b] instead of merging — it's gone for good, but pays Gold, Renown, and +1 permanent Combat Power (a flat damage bonus in every island boss fight from then on). Worth doing with any Legendary tile you don't have a use for.\n\nReaching Legendary on any class for the very first time also grants an unrevealed Island, used on the (currently locked) Home Island tab — so climbing the ranks on tracks you don't otherwise need is never wasted." % ranks_joined


## `Object.keys(TRACKS).map(key=> ...).join('')` from the source — one line
## per track, pulled live from ThemeData so this never drifts from the real
## track descriptions.
func _four_tracks_body() -> String:
	var lines: Array[String] = []
	for key in ThemeData.TRACKS:
		var t: Dictionary = ThemeData.TRACKS[key]
		lines.append("[b]%s[/b]  %s" % [t.label, t.desc])
	return "\n\n".join(PackedStringArray(lines))


func _currencies_body() -> String:
	var lines: Array[String] = [
		"[b]G[/b] — Gold: earned from merging, exploring, and Cashing In. Spent in the Shop.",
		"[b]R[/b] — Renown: earned alongside Gold. A general progress score.",
		"[b]L[/b] — Ledger: permanent count of Legendary Ledger Pages recovered. Unlocks a few cosmetics.",
		"[b]⚔[/b] — Combat Power: permanent flat damage bonus from Cashing In Legendary tiles.",
		"[b]$[/b] — Bounty: your pirate reputation, earned by claiming islands and waypoint feats.",
	]
	return "\n".join(PackedStringArray(lines))


func _quick_tips_body() -> String:
	var lines: Array[String] = [
		"• Keep the board from filling up — an empty slot is the only thing spawning ever needs.",
		"• Don't sit on Legendary tiles you have no plan for — Cash Them In for permanent Combat Power.",
		"• Recruit crew whenever you meet them on the World Map, even off-track ones — more roles means more classes can turn up to merge.",
		"• Stockpile a spread of Supplies rather than just one type — island Orders ask for a mix.",
		"• Check the Logbook for a running record of Magic Fruits found and bounty progress.",
	]
	return "\n".join(PackedStringArray(lines))
