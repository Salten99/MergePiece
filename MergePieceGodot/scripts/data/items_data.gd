extends Node
## Autoload: ItemsData
## Ported from js/items-data.js.
##
## Small helpers for naming a tier/class and for finding the right icon
## file to show for a merge-tile class or tier. One icon per CLASS (not per
## tier) is the norm -- tier is communicated separately via the merge
## tile's ring glow + pip count -- so this is ~30 files total (10 Crew +
## 10 Treasure + 10 Ship + 10 Supplies), not hundreds. Supplies > Fresh
## Water currently ships real per-tier art (tier 1..8) as the one
## exception; `tiered_item_icon_path()` handles that fallback chain.
##
## NOTE: `tier_name()` is ALSO ported onto ThemeData (see its
## `tier_name()`, which carries the same "mirrors tierName() from
## js/items-data.js" comment) since every other data file already reaches
## for ThemeData when it needs a tier's display name. It's kept here too,
## verbatim, so this file is a complete, faithful port of items-data.js in
## its own right -- callers may use either; they must stay identical.

const ITEM_ICON_BASE := "res://assets/items/"


## Port of tierName(track, classKey, tier): classes that carry their own
## `items` list (currently just Supplies) return the flavor name at that
## tier; every other class falls back to "<rank prefix> <class label>".
func tier_name(track: String, class_key: String, tier: int) -> String:
	var cls: Dictionary = _find_class(track, class_key)
	if cls.has("items"):
		return cls.items[tier - 1]
	return "%s %s" % [ThemeData.TRACKS[track].rank_prefixes[tier - 1], cls.label]


## Port of classRankLabel(track, classKey, tier): for contexts that show a
## class's rank/name WITHOUT repeating its label alongside (cards where the
## label's already a separate heading). Classes with their own `items`
## (currently just Supplies) return the item name directly; everything
## else falls back to the shared rank prefix alone (no class label).
func class_rank_label(track: String, class_key: String, tier: int) -> String:
	var cls: Dictionary = _find_class(track, class_key)
	if cls.has("items"):
		return cls.items[tier - 1]
	return ThemeData.TRACKS[track].rank_prefixes[tier - 1]


func _find_class(track: String, class_key: String) -> Dictionary:
	for c in ThemeData.TRACKS[track].classes:
		if c.key == class_key:
			return c
	return {}


## Port of classIconHtml(track, classKey, letter, sizeClass): the original
## returned an HTML snippet (<img> + fallback letter monogram, with
## onerror="this.remove()" swapping to the letter if the file is missing).
## Godot has no DOM, so this instead returns the plain data a UI script
## needs to reproduce the same pattern itself: a TextureRect loading
## `icon_path` (check `ResourceLoader.exists(icon_path)` first, or load()
## and null-check, exactly like the JS onerror fallback) layered over a
## `fallback_letter` Label that shows through when the texture is missing.
func class_icon_path(track: String, class_key: String) -> String:
	return "%sicon_%s_%s.png" % [ITEM_ICON_BASE, track, class_key]


func class_icon_data(track: String, class_key: String, letter: String, size_class: String = "") -> Dictionary:
	return {
		"icon_path": class_icon_path(track, class_key),
		"fallback_letter": letter,
		"size_class": size_class,
	}


## Port of tieredItemIconHtml(track, classKey, tier): merge-tile icons try
## a tier-specific file first (icon_<track>_<classKey>_<tier>.png --
## currently only Supplies > Fresh Water ships real art per tier, tier 1
## through the Legendary tier 8), falling back to the single per-class file
## any other class may have, then "" (nothing to show -- caller's own
## fallback letter/placeholder takes over) if neither exists. Same chain as
## the JS version's onerror-swaps-src-then-removes-self logic, just
## resolved eagerly here since Godot's res:// assets are bundled, not
## fetched over a network.
func tiered_item_icon_path(track: String, class_key: String, tier: int) -> String:
	var tier_path := "%sicon_%s_%s_%d.png" % [ITEM_ICON_BASE, track, class_key, tier]
	if ResourceLoader.exists(tier_path):
		return tier_path
	var class_path := class_icon_path(track, class_key)
	if ResourceLoader.exists(class_path):
		return class_path
	return ""
