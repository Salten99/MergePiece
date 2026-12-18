extends Node
## Autoload: AvatarData
## Ported from js/avatar-data.js — see PORTING_SPEC.md "Avatar/wardrobe rendering".
##
## Pure data + unlock-checkable option lists for the avatar customization
## system. Every option points at a real PNG under res://assets/avatar/
## (ASSET_BASE); `file` of `""` (JS `null`) means the option needs no art
## (e.g. Bald, No Hat — just an empty layer).
##
## Layer draw order (see drawAvatarOnCanvas in the original):
##   Body -> Outfit -> Hair -> Hat  (weapon, if any, drawn last/on top)
## NOTE: the original source comment at the top of avatar-data.js says
## "Body -> Outfit -> Hair -> Hat" but the actual `layers` array built in
## drawAvatarOnCanvas() is [body, outfit, hair, hat, weapon] drawn in that
## array order with ctx.drawImage calls in sequence — so hair draws AFTER
## outfit and BEFORE hat. AvatarRig.tscn's node order must match that
## actual draw order exactly (the code wins over the stale comment).

const ASSET_BASE := "res://assets/avatar/"

## Body Type is one complete, self-contained image per option — each file
## already bakes in its own build and skin tone (no separate Skin Tone axis).
const BUILDS: Array[Dictionary] = [
	{"key": "type1", "label": "Type 1", "file": "body_type1.png"}, # starter
	{"key": "type2", "label": "Type 2", "file": "body_type2.png"},
	{"key": "type3", "label": "Type 3", "file": "body_type3.png"},
	{"key": "type4", "label": "Type 4", "file": "body_type4.png"},
	{"key": "type5", "label": "Type 5", "file": "body_type5.png"},
	{"key": "type6", "label": "Type 6", "file": "body_type6.png"},
	{"key": "type7", "label": "Type 7", "file": "body_type7.png"},
	{"key": "type8", "label": "Type 8", "file": "body_type8.png"},
]

## TEMPORARY (matching the live JS exactly): every hairstyle's `unlock` gate
## is disabled in the source — the hints below exist only as source comments
## in avatar-data.js (`// unlock:{hint:'...', check:()=>...}`), not as real
## object keys, so none of them carry an `unlock` entry here. This means
## every hairstyle is currently pickable from the start. PRESERVE this
## exact (probably unintentional) behavior — do NOT add real `unlock` keys
## for hair, even though the hint text and conditions are known from the
## comments. If the hair gates are ever restored in the JS source, mirror
## that change here too, but not before.
const HAIR: Array[Dictionary] = [
	{"key": "bald", "label": "Bald", "file": ""}, # starter
	{"key": "crop", "label": "Short Crop", "file": "hair_crop.png"}, # starter
	{"key": "braids", "label": "Braids", "file": "hair_braids.png", "ear_width": 52}, # starter
	{"key": "waves", "label": "Long Waves", "file": "hair_waves.png"}, # unlock commented out in JS: Reach Veteran on any Crew role
	{"key": "mohawk", "label": "Mohawk", "file": "hair_mohawk.png", "ear_width": 52}, # unlock commented out in JS: Launch your first Fleet ship
	{"key": "messy", "label": "Messy Black", "file": "hair_messy.png"}, # unlock commented out in JS: Reach Master on any Crew role
]

## Hat options DO carry real unlock gates in the JS source — ported as-is.
## NOTE: declared `var`, not `const`, unlike BUILDS/HAIR above. GDScript
## makes a `const` Array/Dictionary literal (and everything nested inside
## it) permanently read-only, which would make it impossible to patch in
## the self-bound `check` Callables below in _ready() (building
## `Callable(self, ...)` isn't a constant expression — `self` doesn't
## exist until an instance is constructed, so it can't appear in a const
## initializer at all). A plain `var` behaves identically to the JS
## `AVATAR.hats` array in every other respect (same structural shape,
## never reassigned wholesale after _ready()) — only the keyword differs,
## and only because of this GDScript-specific constraint.
var HAT: Array[Dictionary] = [
	{"key": "none", "label": "No Hat", "file": ""}, # starter
	{"key": "bandana", "label": "Bandana", "file": "hat_bandana.png"}, # starter
	{"key": "cap", "label": "Flat Cap", "file": "hat_cap.png",
		"unlock": {"hint": "Recover 3 Ledger Pages", "check": Callable()}},
	{"key": "tricorn", "label": "Tricorn Hat", "file": "hat_tricorn.png",
		"unlock": {"hint": "Launch your first Fleet ship", "check": Callable()}},
	{"key": "straw", "label": "Straw Hat", "file": "hat_straw.png",
		"unlock": {"hint": "Merge any Ship part to Legendary", "check": Callable()}},
]

## Outfit options DO carry real unlock gates in the JS source — ported as-is.
## `var`, not `const` — see the NOTE on HAT above; same reason applies here.
var OUTFIT: Array[Dictionary] = [
	{"key": "vest", "label": "Deckhand Vest", "file": "outfit_vest.png"}, # starter
	{"key": "sailor", "label": "Sailor Stripes", "file": "outfit_sailor.png",
		"unlock": {"hint": "Reach Veteran on any Crew role", "check": Callable()}},
	{"key": "corsair", "label": "Corsair Coat", "file": "outfit_corsair.png",
		"unlock": {"hint": "Reach Master on any Crew role", "check": Callable()}},
	{"key": "redvest", "label": "Red Vest & Shorts", "file": "outfit_redvest.png",
		"unlock": {"hint": "Merge any Ship part to Legendary", "check": Callable()}},
]

## Hat/Outfit/Weapon art: the old 64x64 Mana Seed placeholders were removed (licence) —
## a different canvas size/style than the new 240x280 Body Type art, so
## layering it on top would render stretched and misplaced. Hidden
## everywhere until matching art exists. Hair is exempt (its old
## placeholder files were deleted outright, and new Body-Type-era hair art
## shows up immediately with no code change needed). PRESERVE as false —
## this matches current live behavior exactly: only the body layer shows.
const WARDROBE_LAYERS_ENABLED := false


func _ready() -> void:
	# Callables referencing this script's own static-style check functions
	# can't be built as const literals above (Callable(self, ...) needs an
	# instance), so wire them up once the autoload instance exists.
	for opt in HAT:
		if opt.has("unlock"):
			opt.unlock.check = Callable(self, _unlock_method_for(opt.key))
	for opt in OUTFIT:
		if opt.has("unlock"):
			opt.unlock.check = Callable(self, _unlock_method_for(opt.key))


func _unlock_method_for(option_key: String) -> String:
	match option_key:
		"cap":
			return "_check_ledger_3"
		"tricorn":
			return "_check_has_fleet_ship"
		"straw":
			return "_check_master_ship"
		"sailor":
			return "_check_veteran_crew"
		"corsair":
			return "_check_master_crew"
		"redvest":
			return "_check_master_ship"
		_:
			push_warning("AvatarData: no unlock check mapped for option '%s'" % option_key)
			return "_check_always_false"


## --- Unlock check implementations (match each JS condition exactly) ---
## Declared `static` since they're pure reads of GameState with no
## dependency on this autoload's own instance state; still bindable via
## `Callable(self, "_check_...")` in _ready() below.

static func _check_veteran_crew() -> bool:
	# JS: check:()=>bestEverAnyTier('crew')>=4
	return GameState.best_ever_any_tier("crew") >= 4


static func _check_master_crew() -> bool:
	# JS: check:()=>bestEverAnyTier('crew')>=8
	return GameState.best_ever_any_tier("crew") >= 8


static func _check_has_fleet_ship() -> bool:
	# JS: check:()=>state.fleet.length>=1
	return GameState.state.fleet.size() >= 1


static func _check_ledger_3() -> bool:
	# JS: check:()=>state.ledger>=3
	return GameState.state.ledger >= 3


static func _check_master_ship() -> bool:
	# JS: check:()=>bestEverAnyTier('ship')>=8
	return GameState.best_ever_any_tier("ship") >= 8


static func _check_always_false() -> bool:
	return false


## --- Lookup / plumbing helpers specific to avatar-data.js itself ---
## (cross-file helpers like isAvatarOptionUnlocked / choicesForCustomize
## that read state.js or crew-data.js globals are GameState's job, not
## this file's — call GameState.is_avatar_option_unlocked(...) etc. from
## callers instead of redefining that logic here.)

## Port of bodyFilename(choices): returns the file for the chosen build,
## falling back to BUILDS[0] if the key doesn't match (mirrors `|| AVATAR.builds[0]`).
func body_filename(choices: Dictionary) -> String:
	for b in BUILDS:
		if b.key == choices.get("build", ""):
			return b.file
	return BUILDS[0].file


func find_build(key: String) -> Dictionary:
	return _find_option(BUILDS, key)


func find_hair(key: String) -> Dictionary:
	return _find_option(HAIR, key)


func find_hat(key: String) -> Dictionary:
	return _find_option(HAT, key)


func find_outfit(key: String) -> Dictionary:
	return _find_option(OUTFIT, key)


func _find_option(list: Array[Dictionary], key: String) -> Dictionary:
	for opt in list:
		if opt.key == key:
			return opt
	return list[0]


## --- Height (pure vertical scale, independent of Body Type) ---

const HEIGHT_MIN_FT := 5
const HEIGHT_MAX_FT := 20
const HEIGHT_BASELINE_FT := 6


func feet_to_height_scale(feet: float) -> float:
	return feet / float(HEIGHT_BASELINE_FT)


func height_scale_to_feet(scale: float) -> float:
	var s: float = scale if scale else 1.0
	return s * HEIGHT_BASELINE_FT
