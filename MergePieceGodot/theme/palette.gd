extends Node

## Palette: the Merge Piece color system, ported from the `:root` custom
## properties and the `.trk-*` track-accent rules in css/styles.css.
##
## For each `.trk-*` gradient (e.g. `.trk-crew{background:radial-gradient(
## circle at 32% 28%, #E8C77E, var(--gold) 70%); border:2px solid #96721F}`)
## the lighter gradient stop becomes the flat FILL color and the CSS
## `border` color becomes the BORDER color -- Godot's StyleBoxFlat doesn't
## need a literal gradient, a solid fill plus the original border color
## reads fine on a merge tile / ribbon.

# ---- Base palette (:root custom properties) ----
const BG_DEEP := Color("#CBB483")
const BG_DEEP_2 := Color("#A88B58")
const PANEL := Color("#12404F")
const PANEL_RIM := Color("#1B5566")
const PARCHMENT := Color("#EFE3C6")
const PARCHMENT_DARK := Color("#D9C69C")
const PARCHMENT_SHADOW := Color("#B9A374")
const INK := Color("#20201C")
const INK_SOFT := Color("#5B5648")
const GOLD := Color("#C8963C")
const GOLD_LIGHT := Color("#EBCB7E")
const RUST := Color("#C1552C")
const RUST_LIGHT := Color("#E08055")
const TEAL := Color("#1F6F72")
const TEAL_LIGHT := Color("#4DA9A2")
const PLANK := Color("#8B5E34")
const PLANK_LIGHT := Color("#C08A55")
const LOCKED := Color("#8A8577")
const DANGER := Color("#B0402C")

# ---- Per-track accents (from .trk-crew / .trk-treasure / .trk-ship / .trk-supplies) ----
# .trk-crew{background:radial-gradient(circle at 32% 28%, #E8C77E, var(--gold) 70%); border:2px solid #96721F;}
const TRACK_CREW_FILL := Color("#E8C77E")
const TRACK_CREW_BORDER := Color("#96721F")
# .trk-treasure{background:radial-gradient(circle at 32% 28%, var(--rust-light), var(--rust) 70%); border:2px solid #7C3517;}
const TRACK_TREASURE_FILL := RUST_LIGHT
const TRACK_TREASURE_BORDER := Color("#7C3517")
# .trk-ship{background:radial-gradient(circle at 32% 28%, var(--plank-light), var(--plank) 70%); border:2px solid #5C3D1F;}
const TRACK_SHIP_FILL := PLANK_LIGHT
const TRACK_SHIP_BORDER := Color("#5C3D1F")
# .trk-supplies{background:radial-gradient(circle at 32% 28%, #a48fd6, #6f5aa8 70%); border:2px solid #4a3b74;}
const TRACK_SUPPLIES_FILL := Color("#a48fd6")
const TRACK_SUPPLIES_BORDER := Color("#4a3b74")


## Returns the accent (fill) color for a track key: "crew" / "treasure" /
## "ship" / "supplies". Falls back to GOLD for an unrecognized key.
func track_color(track: String) -> Color:
	match track:
		"crew":
			return TRACK_CREW_FILL
		"treasure":
			return TRACK_TREASURE_FILL
		"ship":
			return TRACK_SHIP_FILL
		"supplies":
			return TRACK_SUPPLIES_FILL
		_:
			return GOLD


## Returns the matching border color for a track key: "crew" / "treasure" /
## "ship" / "supplies". Falls back to INK for an unrecognized key.
func track_border_color(track: String) -> Color:
	match track:
		"crew":
			return TRACK_CREW_BORDER
		"treasure":
			return TRACK_TREASURE_BORDER
		"ship":
			return TRACK_SHIP_BORDER
		"supplies":
			return TRACK_SUPPLIES_BORDER
		_:
			return INK
