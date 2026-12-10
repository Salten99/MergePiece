extends Node

# ============================================================
# MAGIC FRUITS
# ------------------------------------------------------------
# 120 rare, one-of-a-kind fruits (see FRUIT_POOL below) to randomly pull
# from -- never more than one instance of each in the whole game. Every
# rule here comes straight from the design brief:
#
#   - Only 1 fruit per character, ever. A crew member who's already
#     eaten one can't be offered another.
#   - Any recruited crew member (captain included) MIGHT already carry
#     a fruit, or might not -- that's decided at recruit time, not
#     forced. The player's own Captain is just another crew member for
#     this system (see Character tab).
#   - Fruits turn up rarely among treasure hauls (see completeIslandVisit()
#     in worldmap-data.js / worldmap_data.gd). Finding one reveals its
#     full power immediately -- no mystery box, no "eat it and find out."
#   - A found-but-uneaten fruit can be OFFERED to any crew member who
#     doesn't already have one; that member can refuse (see
#     offerFruitToCrew() in actions.js / actions.gd). A refused fruit
#     just goes back in the hold -- offer it to someone else, or try
#     again.
#   - Once eaten, a fruit is gone from the world forever -- no one else
#     can ever have that specific fruit, and it can't be re-offered.
#   - Until eaten, a found fruit is still just fruit -- edible, no
#     power yet.
#
# Three top-level categories:
#   'elemental' -- the user's whole body becomes the living element.
#   'animal'    -- full or hybrid transformation into an animal, split
#                  into three subcategories: 'regular' (real animals
#                  alive today), 'mythical' (creatures from world
#                  mythology -- Greek, Japanese, Chinese, Egyptian,
#                  Algonquian, Hindu/Buddhist, Arabian, and more), and
#                  'ancient' (real animals that are extinct, including
#                  several actual dinosaurs).
#   'other'     -- everything else (flight, strength, time, minds,
#                  etc.) that doesn't fit the first two.
#
# Names are all original -- inspired by the idea of Devil Fruits, not
# copied from any specific existing work.
#
# ---------------- COMBAT ----------------
# Every fruit grants its eater a permanent boost to Attack, Defense, and
# Health (see fruit_combat_stats() -- "a bit" of all three, per the brief),
# plus exactly two unique combat effects that trigger in island boss
# fights (see combat_data.gd for the actual multi-round resolution).
# Rather than hand-authoring 240 bespoke effects, each fruit is tagged
# with a `temperament` -- aggressive / defensive / support / trickster --
# and its stat lean + 2 distinct effects are DERIVED from that tag by
# fruit_combat_stats()/fruit_effects() below, deterministically (hashed
# from the fruit's own key, so it's stable every time, never random).
# That's what "art" will eventually hang off too -- nothing draws it yet.
# ============================================================

## FruitData: the 120-entry Magic Fruit pool and its helpers (ported from
## js/fruit-data.js). Dictionary keys are snake_case; fields present per
## fruit mirror the original object literal exactly -- `category` always,
## `element` only on 'elemental' fruits, `subcategory`+`animal` only on
## 'animal' fruits, `temperament` and `power` always.

const FRUIT_POOL: Array[Dictionary] = [
	# ================= ELEMENTAL (40) =================
	{"key": "emberheart", "name": "Emberheart Fruit", "category": "elemental", "element": "Fire", "temperament": "aggressive",
		"power": "Become and command living flame — immune to burns, able to ignite anything on touch."},
	{"key": "frostvein", "name": "Frostvein Fruit", "category": "elemental", "element": "Ice", "temperament": "defensive",
		"power": "Body becomes living ice — freeze water and enemies on contact, grow ice weapons or armor."},
	{"key": "galeborn", "name": "Galeborn Fruit", "category": "elemental", "element": "Wind", "temperament": "trickster",
		"power": "Become living wind — turn into a cyclone to fly and evade, or loose cutting gusts."},
	{"key": "sunglass", "name": "Sunglass Fruit", "category": "elemental", "element": "Light", "temperament": "trickster",
		"power": "Body becomes living light — blinding speed as a beam, dazzling flares that blind enemies."},
	{"key": "verdant_root", "name": "Verdant Root Fruit", "category": "elemental", "element": "Wood", "temperament": "support",
		"power": "Become living wood and root — grow vines and bark armor, draw strength from the ground."},
	{"key": "tideflow", "name": "Tideflow Fruit", "category": "elemental", "element": "Water", "temperament": "support",
		"power": "Body becomes living water — turns fluid at will, shapes water into blades or shields."},
	{"key": "granite_core", "name": "Granite Core Fruit", "category": "elemental", "element": "Stone", "temperament": "defensive",
		"power": "Become living stone — near-immovable durability, reshapes rock and earth by touch."},
	{"key": "stormvein", "name": "Stormvein Fruit", "category": "elemental", "element": "Lightning", "temperament": "aggressive",
		"power": "Body becomes living electricity — arcs lightning between targets, shocks on contact."},
	{"key": "umbral", "name": "Umbral Fruit", "category": "elemental", "element": "Shadow", "temperament": "trickster",
		"power": "Become living shadow — melds into any dark space, turns intangible while within it."},
	{"key": "ironclad", "name": "Ironclad Fruit", "category": "elemental", "element": "Metal", "temperament": "defensive",
		"power": "Body becomes living metal — near-invulnerable skin, limbs reshape into blades."},
	{"key": "cinderflow", "name": "Cinderflow Fruit", "category": "elemental", "element": "Magma", "temperament": "aggressive",
		"power": "Become living magma — melts through nearly anything, leaves scorched glassy ground."},
	{"key": "duneshift", "name": "Duneshift Fruit", "category": "elemental", "element": "Sand", "temperament": "trickster",
		"power": "Body becomes living sand — turns into a scouring sandstorm or sudden sinkholes."},
	{"key": "cindersmoke", "name": "Cindersmoke Fruit", "category": "elemental", "element": "Smoke", "temperament": "trickster",
		"power": "Become living smoke and ash — intangible and near-invisible, chokes and obscures."},
	{"key": "prism_shard", "name": "Prism Shard Fruit", "category": "elemental", "element": "Crystal", "temperament": "defensive",
		"power": "Body becomes living crystal — blinding refracted light, razor-faceted glass-hard limbs."},
	{"key": "viperbloom", "name": "Viperbloom Fruit", "category": "elemental", "element": "Venom", "temperament": "aggressive",
		"power": "Become living venom — toxic touch, secretes choking gas, immune to every poison."},
	{"key": "steelheart", "name": "Steelheart Fruit", "category": "elemental", "element": "Steel", "temperament": "defensive",
		"power": "Body becomes forged steel — harder and heavier than iron, edges keep a killing sharpness."},
	{"key": "bonecage", "name": "Bonecage Fruit", "category": "elemental", "element": "Bone", "temperament": "defensive",
		"power": "Become living bone — grows a skeletal armor plating over the whole body at will."},
	{"key": "bloodmark", "name": "Bloodmark Fruit", "category": "elemental", "element": "Blood", "temperament": "aggressive",
		"power": "Command one's own blood outside the body — whip-thin blades, sealed wounds on command."},
	{"key": "plasmavein", "name": "Plasmavein Fruit", "category": "elemental", "element": "Plasma", "temperament": "aggressive",
		"power": "Become living plasma — superheated ionized bursts that arc and scorch on contact."},
	{"key": "voidmaw", "name": "Voidmaw Fruit", "category": "elemental", "element": "Void", "temperament": "trickster",
		"power": "Body becomes living emptiness — swallows light and sound, unnervingly hard to perceive."},
	{"key": "starlit", "name": "Starlit Fruit", "category": "elemental", "element": "Starlight", "temperament": "trickster",
		"power": "Become living starlight — faint, cold radiance that dazzles and disorients in darkness."},
	{"key": "lunashade", "name": "Lunashade Fruit", "category": "elemental", "element": "Moonlight", "temperament": "support",
		"power": "Body becomes living moonlight — calms and mends under open sky, strongest by night."},
	{"key": "thornveil", "name": "Thornveil Fruit", "category": "elemental", "element": "Thorn", "temperament": "defensive",
		"power": "Become living thornwood — a barbed hide that punishes anything that grips too hard."},
	{"key": "coralbloom", "name": "Coralbloom Fruit", "category": "elemental", "element": "Coral", "temperament": "support",
		"power": "Body becomes living coral — slow-growing, reef-hard armor that mends itself over time."},
	{"key": "saltcrust", "name": "Saltcrust Fruit", "category": "elemental", "element": "Salt", "temperament": "defensive",
		"power": "Become living salt — a crystalline crust that dries and preserves any wound shut."},
	{"key": "frostmist", "name": "Frostmist Fruit", "category": "elemental", "element": "Frost", "temperament": "trickster",
		"power": "Body becomes a living frost-mist — drifts as freezing fog, numbs on contact."},
	{"key": "ashbound", "name": "Ashbound Fruit", "category": "elemental", "element": "Ash", "temperament": "aggressive",
		"power": "Become living ash — smothers flame and breath alike, reforms from any scattering."},
	{"key": "obsidian_edge", "name": "Obsidian Edge Fruit", "category": "elemental", "element": "Obsidian", "temperament": "aggressive",
		"power": "Body becomes volcanic glass — impossibly sharp edges, brittle but devastating."},
	{"key": "amberlock", "name": "Amberlock Fruit", "category": "elemental", "element": "Amber", "temperament": "defensive",
		"power": "Become living amber — can harden instantly into a golden, near-unbreakable shell."},
	{"key": "copperveil", "name": "Copperveil Fruit", "category": "elemental", "element": "Copper", "temperament": "support",
		"power": "Body becomes living copper — conducts and redirects energy, ages to a protective patina."},
	{"key": "silkspire", "name": "Silkspire Fruit", "category": "elemental", "element": "Silk", "temperament": "trickster",
		"power": "Become living silk thread — spins bindings strong enough to hold a ship's mast."},
	{"key": "thunderclap", "name": "Thunderclap Fruit", "category": "elemental", "element": "Thunder", "temperament": "aggressive",
		"power": "Body becomes a living sonic boom — every strike lands with a deafening shockwave."},
	{"key": "rustbite", "name": "Rustbite Fruit", "category": "elemental", "element": "Rust", "temperament": "aggressive",
		"power": "Become living corrosion — touch alone pits and weakens metal, wood, even bone."},
	{"key": "tarpitch", "name": "Tarpitch Fruit", "category": "elemental", "element": "Tar", "temperament": "defensive",
		"power": "Body becomes living tar — slows and traps anything that touches it, near-unkillable."},
	{"key": "mudmire", "name": "Mudmire Fruit", "category": "elemental", "element": "Mud", "temperament": "defensive",
		"power": "Become living mud — absorbs blows like a bog, drags pursuers down into the muck."},
	{"key": "sporecloud", "name": "Sporecloud Fruit", "category": "elemental", "element": "Spore", "temperament": "trickster",
		"power": "Body becomes a living spore-cloud — drifts unseen, spores that daze on inhale."},
	{"key": "glacierheart", "name": "Glacierheart Fruit", "category": "elemental", "element": "Glacier", "temperament": "defensive",
		"power": "Become a living glacier — slow, colossal, and nearly impossible to break down."},
	{"key": "jadeflow", "name": "Jadeflow Fruit", "category": "elemental", "element": "Jade", "temperament": "support",
		"power": "Body becomes living jade — a serene, cool strength said to ward off bad fortune."},
	{"key": "opalescent", "name": "Opalescent Fruit", "category": "elemental", "element": "Opal", "temperament": "trickster",
		"power": "Become living opal — shifts color and light unpredictably, hard to track by eye."},
	{"key": "emberash", "name": "Emberash Fruit", "category": "elemental", "element": "Ember", "temperament": "support",
		"power": "Body becomes a bed of living embers — smolders low but never quite goes out."},

	# ================= ANIMAL: REGULAR (14) =================
	{"key": "fangmark", "name": "Fangmark Fruit", "category": "animal", "subcategory": "regular", "animal": "Wolf", "temperament": "aggressive",
		"power": "Human-wolf hybrid — heightened senses, claws and fangs, a pack-howl that steels allies."},
	{"key": "stripewild", "name": "Stripewild Fruit", "category": "animal", "subcategory": "regular", "animal": "Tiger", "temperament": "aggressive",
		"power": "Human-tiger hybrid — explosive speed and ferocity, retractable claws, silent stalking."},
	{"key": "skytalon", "name": "Skytalon Fruit", "category": "animal", "subcategory": "regular", "animal": "Eagle", "temperament": "trickster",
		"power": "Human-eagle hybrid — wings for true flight, telescopic eyesight, a diving talon strike."},
	{"key": "inkveil", "name": "Inkveil Fruit", "category": "animal", "subcategory": "regular", "animal": "Octopus", "temperament": "trickster",
		"power": "Human-octopus hybrid — extra limbs, boneless flexibility, an ink-cloud escape."},
	{"key": "ironhide_bear", "name": "Ironhide Fruit", "category": "animal", "subcategory": "regular", "animal": "Bear", "temperament": "defensive",
		"power": "Human-bear hybrid — brute strength, a thick hide, a grip that crushes bone."},
	{"key": "finrazor", "name": "Finrazor Fruit", "category": "animal", "subcategory": "regular", "animal": "Shark", "temperament": "aggressive",
		"power": "Human-shark hybrid — rows of replacing teeth, blood-scent tracking, relentless in water."},
	{"key": "windstoop", "name": "Windstoop Fruit", "category": "animal", "subcategory": "regular", "animal": "Falcon", "temperament": "trickster",
		"power": "Human-falcon hybrid — the fastest diving strike of any bird, pinpoint aerial precision."},
	{"key": "coilfang", "name": "Coilfang Fruit", "category": "animal", "subcategory": "regular", "animal": "Cobra", "temperament": "aggressive",
		"power": "Human-cobra hybrid — a paralytic bite and a hood-flare that freezes enemies with fear."},
	{"key": "ivorytusk", "name": "Ivorytusk Fruit", "category": "animal", "subcategory": "regular", "animal": "Elephant", "temperament": "defensive",
		"power": "Human-elephant hybrid — towering mass, a bone-crushing trunk grip, unshakeable footing."},
	{"key": "silverback", "name": "Silverback Fruit", "category": "animal", "subcategory": "regular", "animal": "Gorilla", "temperament": "aggressive",
		"power": "Human-gorilla hybrid — overwhelming upper-body strength and a chest-beat war roar."},
	{"key": "russetfox", "name": "Russetfox Fruit", "category": "animal", "subcategory": "regular", "animal": "Fox", "temperament": "trickster",
		"power": "Human-fox hybrid — quick wits, quicker feet, and an uncanny knack for slipping traps."},
	{"key": "hornplate", "name": "Hornplate Fruit", "category": "animal", "subcategory": "regular", "animal": "Rhino", "temperament": "defensive",
		"power": "Human-rhino hybrid — armored hide and a horn-first charge that shatters planking."},
	{"key": "deathroll", "name": "Deathroll Fruit", "category": "animal", "subcategory": "regular", "animal": "Crocodile", "temperament": "aggressive",
		"power": "Human-crocodile hybrid — a bone-crushing bite and the infamous drowning deathroll."},
	{"key": "stingtail", "name": "Stingtail Fruit", "category": "animal", "subcategory": "regular", "animal": "Scorpion", "temperament": "aggressive",
		"power": "Human-scorpion hybrid — a venomous tail strike and a shell built to shrug off blows."},

	# ================= ANIMAL: MYTHICAL (13) =================
	{"key": "cinderwing", "name": "Cinderwing Fruit", "category": "animal", "subcategory": "mythical", "animal": "Phoenix (Greek/Egyptian myth)", "temperament": "support",
		"power": "Human-phoenix hybrid — wings of living fire, rises from its own ash once per fight."},
	{"key": "nine_ember", "name": "Nine-Ember Fruit", "category": "animal", "subcategory": "mythical", "animal": "Kitsune (Japanese myth)", "temperament": "trickster",
		"power": "Human-fox spirit hybrid — weaves illusions, multiplies into confusing fox-fire duplicates."},
	{"key": "jade_antler", "name": "Jade Antler Fruit", "category": "animal", "subcategory": "mythical", "animal": "Qilin (Chinese myth)", "temperament": "support",
		"power": "Human-qilin hybrid — a calming aura, stone-shattering hooves, senses any lie spoken."},
	{"key": "stormfeather", "name": "Stormfeather Fruit", "category": "animal", "subcategory": "mythical", "animal": "Thunderbird (Indigenous American myth)", "temperament": "aggressive",
		"power": "Human-thunderbird hybrid — wingbeats that summon storms, a deafening thunderclap strike."},
	{"key": "triune", "name": "Triune Fruit", "category": "animal", "subcategory": "mythical", "animal": "Chimera (Greek myth)", "temperament": "aggressive",
		"power": "Lion, goat, and serpent fused — a roaring bite, crushing horns, and a venomous tail."},
	{"key": "gryphonwing", "name": "Gryphonwing Fruit", "category": "animal", "subcategory": "mythical", "animal": "Griffin (Greek/Persian myth)", "temperament": "trickster",
		"power": "Human-griffin hybrid — eagle wings and a lion's pounce, guards treasure by instinct."},
	{"key": "petrigaze", "name": "Petrigaze Fruit", "category": "animal", "subcategory": "mythical", "animal": "Basilisk (European myth)", "temperament": "defensive",
		"power": "Human-basilisk hybrid — a stare that stiffens an enemy's muscles, scale-hard skin."},
	{"key": "riddlemane", "name": "Riddlemane Fruit", "category": "animal", "subcategory": "mythical", "animal": "Sphinx (Egyptian/Greek myth)", "temperament": "trickster",
		"power": "Human-sphinx hybrid — a lion's power, wings, and a mind no lie slips past."},
	{"key": "threehowl", "name": "Threehowl Fruit", "category": "animal", "subcategory": "mythical", "animal": "Cerberus (Greek myth)", "temperament": "defensive",
		"power": "Human-hound hybrid, three-headed — watches every side at once, guards to the last breath."},
	{"key": "dreameater", "name": "Dreameater Fruit", "category": "animal", "subcategory": "mythical", "animal": "Baku (Japanese myth)", "temperament": "support",
		"power": "Human-baku hybrid — devours nightmares and fatigue, steadying an ally's nerve mid-fight."},
	{"key": "nagacoil", "name": "Nagacoil Fruit", "category": "animal", "subcategory": "mythical", "animal": "Naga (Hindu/Buddhist myth)", "temperament": "aggressive",
		"power": "Human-naga hybrid — a serpent's coiling grip and a venom sacred texts warn about."},
	{"key": "rocwing", "name": "Rocwing Fruit", "category": "animal", "subcategory": "mythical", "animal": "Roc (Arabian myth)", "temperament": "trickster",
		"power": "Human-roc hybrid — wings vast enough to blot out the sun, a talon strike like a falling mast."},
	{"key": "wendigo_frost", "name": "Wendigo Frost Fruit", "category": "animal", "subcategory": "mythical", "animal": "Wendigo (Algonquian myth)", "temperament": "aggressive",
		"power": "Human-wendigo hybrid — a gaunt, frost-wreathed hunger that never seems to tire."},

	# ================= ANIMAL: ANCIENT/EXTINCT (13, including dinosaurs) =================
	{"key": "tuskhide", "name": "Tuskhide Fruit", "category": "animal", "subcategory": "ancient", "animal": "Woolly Mammoth (extinct)", "temperament": "defensive",
		"power": "Human-mammoth hybrid — towering size, a frost-proof hide, a trumpeting roar."},
	{"key": "sabertooth", "name": "Sabertooth Fruit", "category": "animal", "subcategory": "ancient", "animal": "Smilodon (extinct)", "temperament": "aggressive",
		"power": "Human-smilodon hybrid — oversized fangs for one devastating strike, an explosive pounce."},
	{"key": "direfang", "name": "Direfang Fruit", "category": "animal", "subcategory": "ancient", "animal": "Dire Wolf (extinct)", "temperament": "aggressive",
		"power": "Human-dire wolf hybrid — bigger and stronger than any living wolf, a commanding howl."},
	{"key": "megajaw", "name": "Megajaw Fruit", "category": "animal", "subcategory": "ancient", "animal": "Megalodon (extinct)", "temperament": "aggressive",
		"power": "Human-megalodon hybrid — an apex predator in open water, a crushing bite."},
	{"key": "terrorclaw", "name": "Terrorclaw Fruit", "category": "animal", "subcategory": "ancient", "animal": "Terror Bird (extinct)", "temperament": "trickster",
		"power": "Human-terror bird hybrid — sprinting speed and a kicking strike that caves in planking."},
	{"key": "tyrantjaw", "name": "Tyrantjaw Fruit", "category": "animal", "subcategory": "ancient", "animal": "Tyrannosaurus Rex (dinosaur)", "temperament": "aggressive",
		"power": "Human-tyrannosaur hybrid — a bone-shattering bite force beyond anything else alive."},
	{"key": "trihorn", "name": "Trihorn Fruit", "category": "animal", "subcategory": "ancient", "animal": "Triceratops (dinosaur)", "temperament": "defensive",
		"power": "Human-triceratops hybrid — a bony frill and three horns built to shrug off any charge."},
	{"key": "raptorclaw", "name": "Raptorclaw Fruit", "category": "animal", "subcategory": "ancient", "animal": "Velociraptor (dinosaur)", "temperament": "trickster",
		"power": "Human-raptor hybrid — pack-hunting cunning and a sickle-claw strike faster than the eye."},
	{"key": "plateback", "name": "Plateback Fruit", "category": "animal", "subcategory": "ancient", "animal": "Stegosaurus (dinosaur)", "temperament": "defensive",
		"power": "Human-stegosaur hybrid — armored back plates and a spiked tail swing that ends fights."},
	{"key": "wingreach", "name": "Wingreach Fruit", "category": "animal", "subcategory": "ancient", "animal": "Pteranodon (prehistoric flying reptile)", "temperament": "trickster",
		"power": "Human-pteranodon hybrid — a wingspan built for open-sky gliding and a diving snatch."},
	{"key": "clubtail", "name": "Clubtail Fruit", "category": "animal", "subcategory": "ancient", "animal": "Ankylosaurus (dinosaur)", "temperament": "defensive",
		"power": "Human-ankylosaur hybrid — a bone-club tail and armor plating nothing gets through easily."},
	{"key": "finback", "name": "Finback Fruit", "category": "animal", "subcategory": "ancient", "animal": "Spinosaurus (dinosaur)", "temperament": "aggressive",
		"power": "Human-spinosaur hybrid — a sail-backed river-hunter at home striking from open water."},
	{"key": "longneck", "name": "Longneck Fruit", "category": "animal", "subcategory": "ancient", "animal": "Brachiosaurus (dinosaur)", "temperament": "support",
		"power": "Human-brachiosaur hybrid — colossal size and endurance, a calm strength allies rally around."},

	# ================= OTHER POWERS (40) =================
	{"key": "windstep", "name": "Windstep Fruit", "category": "other", "temperament": "trickster",
		"power": "Unaided flight — no wings needed, just will."},
	{"key": "titans_grip", "name": "Titan's Grip Fruit", "category": "other", "temperament": "aggressive",
		"power": "Physical strength far past any human limit."},
	{"key": "hourglass", "name": "Hourglass Fruit", "category": "other", "temperament": "defensive",
		"power": "Briefly slow or freeze time in a small radius around the user."},
	{"key": "forgehand", "name": "Forgehand Fruit", "category": "other", "temperament": "aggressive",
		"power": "Conjure solid weapons out of thin air, shaped however the user wills them."},
	{"key": "whisperkind", "name": "Whisperkind Fruit", "category": "other", "temperament": "trickster",
		"power": "Read surface thoughts, and speak directly into another person's mind."},
	{"key": "farseer", "name": "Farseer Fruit", "category": "other", "temperament": "aggressive",
		"power": "See vast distances, through fog and darkness, down to an opponent's exact weak point."},
	{"key": "veilskin", "name": "Veilskin Fruit", "category": "other", "temperament": "trickster",
		"power": "Turn invisible at will — though sound and touch can still give the user away."},
	{"key": "titanshrink", "name": "Titanshrink Fruit", "category": "other", "temperament": "defensive",
		"power": "Grow to giant size or shrink to pocket size, at will."},
	{"key": "mirrorsoul", "name": "Mirrorsoul Fruit", "category": "other", "temperament": "aggressive",
		"power": "Create temporary physical duplicates of the user, each able to act independently."},
	{"key": "lifebloom", "name": "Lifebloom Fruit", "category": "other", "temperament": "support",
		"power": "Accelerate a wound's healing — the user's own, or anyone they touch."},
	{"key": "echofang", "name": "Echofang Fruit", "category": "other", "temperament": "aggressive",
		"power": "Control and weaponize sound, from perfect silence to a deafening shockwave."},
	{"key": "gravance", "name": "Gravance Fruit", "category": "other", "temperament": "defensive",
		"power": "Locally increase or cancel gravity around any target the user can see."},
	{"key": "mistmind", "name": "Mistmind Fruit", "category": "other", "temperament": "trickster",
		"power": "View, erase, or plant a memory with a single touch."},
	{"key": "fablecloak", "name": "Fablecloak Fruit", "category": "other", "temperament": "trickster",
		"power": "Weave illusions so convincing that others perceive them as completely real."},
	{"key": "fortunes_coin", "name": "Fortune's Coin Fruit", "category": "other", "temperament": "trickster",
		"power": "Tilt probability at a critical moment — for the user's favor, or an enemy's ruin."},
	{"key": "blinkstep", "name": "Blinkstep Fruit", "category": "other", "temperament": "trickster",
		"power": "Teleport short distances instantly, line of sight only."},
	{"key": "formless", "name": "Formless Fruit", "category": "other", "temperament": "trickster",
		"power": "Reshape one's own body — a stranger's face, a narrower frame, at will."},
	{"key": "stretchbind", "name": "Stretchbind Fruit", "category": "other", "temperament": "aggressive",
		"power": "Limbs stretch far beyond their natural reach without losing striking force."},
	{"key": "densemass", "name": "Densemass Fruit", "category": "other", "temperament": "defensive",
		"power": "Make one's own body drastically heavier or lighter at will."},
	{"key": "everheal", "name": "Everheal Fruit", "category": "other", "temperament": "support",
		"power": "A slow, constant self-healing that never fully stops, even mid-fight."},
	{"key": "farglimpse", "name": "Farglimpse Fruit", "category": "other", "temperament": "defensive",
		"power": "Catch brief, true glimpses of what is about to happen, moments before it does."},
	{"key": "riftstep", "name": "Riftstep Fruit", "category": "other", "temperament": "trickster",
		"power": "Tear a short-lived portal between two points the user has already stood in."},
	{"key": "sunder", "name": "Sunder Fruit", "category": "other", "temperament": "defensive",
		"power": "Absorb incoming kinetic force and release it back on the user's own terms."},
	{"key": "tremorpulse", "name": "Tremorpulse Fruit", "category": "other", "temperament": "aggressive",
		"power": "Send shockwaves through solid ground or decking with a single stomp."},
	{"key": "magnavane", "name": "Magnavane Fruit", "category": "other", "temperament": "trickster",
		"power": "Attract or repel metal at will, from a dropped blade to a whole anchor chain."},
	{"key": "stormcaller", "name": "Stormcaller Fruit", "category": "other", "temperament": "aggressive",
		"power": "Summon localized wind and rain, just violent enough to turn a fight."},
	{"key": "bloomrush", "name": "Bloomrush Fruit", "category": "other", "temperament": "support",
		"power": "Force any nearby plant matter into an instant, tangling overgrowth."},
	{"key": "stonegaze", "name": "Stonegaze Fruit", "category": "other", "temperament": "defensive",
		"power": "Briefly turn a target's surface to stone with a sustained look."},
	{"key": "puppetstring", "name": "Puppetstring Fruit", "category": "other", "temperament": "trickster",
		"power": "Take brief control of a weaker-willed opponent's own limbs."},
	{"key": "heartbond", "name": "Heartbond Fruit", "category": "other", "temperament": "support",
		"power": "Sense and gently nudge the emotions of everyone nearby, allies included."},
	{"key": "wardshell", "name": "Wardshell Fruit", "category": "other", "temperament": "defensive",
		"power": "Conjure a short-lived barrier that blocks anything short of cannon fire."},
	{"key": "chainbind", "name": "Chainbind Fruit", "category": "other", "temperament": "defensive",
		"power": "Conjure solid chains out of thin air to bind, drag, or anchor a target."},
	{"key": "blastmark", "name": "Blastmark Fruit", "category": "other", "temperament": "aggressive",
		"power": "Detonate a small, controlled explosion from a fingertip touch."},
	{"key": "hushveil", "name": "Hushveil Fruit", "category": "other", "temperament": "trickster",
		"power": "Silence any sound, or any power that depends on being heard, in a small area."},
	{"key": "agewarp", "name": "Agewarp Fruit", "category": "other", "temperament": "trickster",
		"power": "Age or de-age a target briefly, sapping strength or restoring old vigor."},
	{"key": "hexmark", "name": "Hexmark Fruit", "category": "other", "temperament": "aggressive",
		"power": "Lay a lingering curse on a target that saps their luck and their aim."},
	{"key": "sainted", "name": "Sainted Fruit", "category": "other", "temperament": "support",
		"power": "Bless an ally with a temporary ward against the next serious wound."},
	{"key": "dreamwalk", "name": "Dreamwalk Fruit", "category": "other", "temperament": "trickster",
		"power": "Slip into a sleeping or dazed target's mind and plant a suggestion."},
	{"key": "soulglass", "name": "Soulglass Fruit", "category": "other", "temperament": "support",
		"power": "See exactly how much fight is left in anyone — down to their last reserve."},
	{"key": "second_dawn", "name": "Second Dawn Fruit", "category": "other", "temperament": "support",
		"power": "Once, bring a fallen ally back from the very brink before it is too late."},
]


## Mirrors fruitByKey(key) in js/fruit-data.js. Returns {} (not null,
## Godot's Dictionary has no null-return equivalent for Array.find) when
## no fruit with that key exists in FRUIT_POOL.
func fruit_by_key(key: String) -> Dictionary:
	for f in FRUIT_POOL:
		if f.key == key:
			return f
	return {}


const FRUIT_CATEGORY_LABELS: Dictionary = {
	"elemental": "Elemental",
	"animal": "Animal Transformation",
	"other": "Other Powers",
}

const FRUIT_SUBCATEGORY_LABELS: Dictionary = {
	"regular": "Regular Animal",
	"mythical": "Mythical Animal",
	"ancient": "Ancient/Extinct Animal",
}


## Mirrors fruitSubtitle(fruit) in js/fruit-data.js.
func fruit_subtitle(fruit: Dictionary) -> String:
	if fruit.category == "elemental":
		return fruit.element
	if fruit.category == "animal":
		return "%s — %s" % [FRUIT_SUBCATEGORY_LABELS[fruit.subcategory], fruit.animal]
	return FRUIT_CATEGORY_LABELS.other


## A random fruit nobody in the world has found yet, or {} once all 120
## are accounted for. Mirrors pickUndiscoveredFruit() in js/fruit-data.js,
## reading GameState.state.fruits_found instead of the old global `state`.
func pick_undiscovered_fruit() -> Dictionary:
	var pool: Array[Dictionary] = []
	for f in FRUIT_POOL:
		if not GameState.state.fruits_found.has(f.key):
			pool.append(f)
	if pool.is_empty():
		return {}
	return pool[randi() % pool.size()]


# ---------------- Combat derivation ----------------
# Every fruit bumps Attack/Defense/Health "a bit" -- the exact lean
# depends on temperament, so an aggressive fruit hits a little harder,
# a defensive one soaks a little more, etc. See combat_data.gd for how
# these actually get used in a fight.
const TEMPERAMENT_STATS: Dictionary = {
	"aggressive": {"atk": 12, "def": 5, "hp": 18},
	"defensive": {"atk": 5, "def": 14, "hp": 20},
	"support": {"atk": 6, "def": 6, "hp": 30},
	"trickster": {"atk": 9, "def": 7, "hp": 20},
}

# Each effect type is a self-contained combat behavior (see
# resolve_fight_effects() in combat_data.gd for how each is actually
# applied). `stat` is only used by the bonusStat_* types.
const FRUIT_EFFECT_INFO: Dictionary = {
	"extraAttack": {"value": 0.6, "label": "Attacks twice in a round"},
	"firstStrike": {"value": 25, "label": "Strikes hardest in the opening round"},
	"dot": {"value": 12, "label": "Wears the enemy down every round"},
	"execute": {"value": 50, "label": "Finishes off a badly weakened enemy"},
	"block": {"value": 35, "label": "Blocks part of the enemy's counterattack"},
	"reflect": {"value": 25, "label": "Reflects some damage back at the enemy"},
	"evade": {"value": 25, "label": "Chance to dodge the counterattack entirely"},
	"intimidate": {"value": 20, "label": "Weakens the enemy's attack for the whole fight"},
	"heal": {"value": 15, "label": "Heals the crew at the end of every round"},
	"lifesteal": {"value": 20, "label": "Converts a share of its own damage into healing"},
	"bonusStat_atk": {"value": 15, "stat": "atk", "label": "Extra Attack"},
	"bonusStat_def": {"value": 15, "stat": "def", "label": "Extra Defense"},
	"bonusStat_hp": {"value": 30, "stat": "hp", "label": "Extra Health"},
	"lastStand": {"value": 1, "label": "Survives a killing blow once per fight"},
}

const TEMPERAMENT_EFFECT_POOLS: Dictionary = {
	"aggressive": ["extraAttack", "firstStrike", "execute", "dot"],
	"defensive": ["block", "reflect", "bonusStat_def", "intimidate"],
	"support": ["heal", "lifesteal", "bonusStat_hp", "lastStand"],
	"trickster": ["evade", "firstStrike", "extraAttack", "intimidate"],
}


## Mirrors fruitCombatStats(fruit) in js/fruit-data.js.
func fruit_combat_stats(fruit: Dictionary) -> Dictionary:
	if TEMPERAMENT_STATS.has(fruit.temperament):
		return TEMPERAMENT_STATS[fruit.temperament]
	return TEMPERAMENT_STATS.aggressive


## Deterministic (hashed from the fruit's own key, not random) so a given
## fruit always has the same 2 effects, but different fruits sharing a
## temperament don't all end up identical. Mirrors fruitEffects(fruit) in
## js/fruit-data.js, including its hand-rolled string hash
## (h = (h*31 + charCodeAt) >>> 0) ported verbatim below as _hash_string().
func fruit_effects(fruit: Dictionary) -> Array[Dictionary]:
	var pool: Array = TEMPERAMENT_EFFECT_POOLS.get(fruit.temperament, TEMPERAMENT_EFFECT_POOLS.aggressive)
	var s: String = fruit.key + "_fx"
	var h: int = _hash_string(s)
	var i1: int = h % pool.size()
	var i2: int = int(h / float(pool.size())) % pool.size()
	if i2 == i1:
		i2 = (i2 + 1) % pool.size()
	var result: Array[Dictionary] = []
	for idx in [i1, i2]:
		var type: String = pool[idx]
		var info: Dictionary = FRUIT_EFFECT_INFO[type].duplicate()
		info["type"] = type
		result.append(info)
	return result


## Verbatim port of the JS hash loop used by fruitEffects():
##   let h = 0;
##   for(let i=0;i<s.length;i++){ h = (h*31 + s.charCodeAt(i)) >>> 0; }
## `>>> 0` keeps the running total an unsigned 32-bit int in JS; here we
## mask with 0xFFFFFFFF after each step to get the identical result for
## the same input string (GDScript ints are 64-bit, so without the mask
## the value would keep growing instead of wrapping like JS does).
func _hash_string(s: String) -> int:
	var h: int = 0
	for i in range(s.length()):
		h = (h * 31 + s.unicode_at(i)) & 0xFFFFFFFF
	return h
