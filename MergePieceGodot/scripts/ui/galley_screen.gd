extends Control
## GalleyScreen — ported from renderGalley() in js/render-fleet-home.js.
##
## A REAL renderGalley() function DOES exist in the source — this is not a
## placeholder invented for the port. The source itself is a deliberate
## stub: it proves the "Home Island node -> unlocks a new tab" hookup
## (landmark id 3, "The Galley Unlocked", sets `state.galleyUnlocked = true`
## via `tryUnlockNode()`, and Main's tab bar shows the Galley tab once that
## flag is set) without yet building the actual crew-morale recipe-merge
## board described in the source comment. Ported verbatim below, including
## the source's own "this prototype stops at 'unlocked'" note.
##
## renderGalley() reads no state at all (not even `galleyUnlocked` itself —
## Main's tab bar is what gates reachability), so this screen's content is
## fully static. refresh() is intentionally a no-op, same as the source
## having nothing dynamic to redraw.

func _ready() -> void:
	add_to_group("refreshable")


## No-op: renderGalley() in the source has no dynamic content to redraw —
## the whole screen is a fixed, static message, built once in the .tscn.
func refresh() -> void:
	pass
