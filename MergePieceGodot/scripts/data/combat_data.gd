extends Node

# ============================================================
# ISLAND BOSS FIGHTS
# ------------------------------------------------------------
# Once every order on a (non-shop) island is fulfilled, its mini-boss
# becomes fightable — a 3-round exchange. Every recruited Crew member
# (see GameState.state.crew_recruited) attacks each round, scaled by rank
# (best_ever_tier), their weapon (if any), and a flat
# GameState.state.combat_power bonus in round 1 (banked by cashing in
# Legendary tiles — see actions.gd). The enemy counterattacks the crew's
# shared HP pool after every round it survives. Whoever runs out of HP
# first loses that fight — reaching 0 doesn't cost anything and can be
# retried anytime; the only way to turn a losing fight around is to merge,
# recruit, or feed someone a Magic Fruit first, which is the point.
#
# Magic Fruits matter here directly: every fruit a crew member has eaten
# adds to their Attack/Defense/Health (see FruitData.fruit_combat_stats())
# and grants exactly two combat effects (see FruitData.fruit_effects()) —
# blocking, extra attacks, healing, life-steal, execute damage on a
# weakened enemy, evasion, reflected damage, a permanent enemy debuff, or
# a one-time save from defeat. See simulate_fight() below for exactly how
# each type resolves.
#
# Difficulty and rewards both scale the same two ways, so a harder fight
# always pays proportionally more:
#   - by LAYER within a section (islands deeper into the branching path
#     are tougher — see worldmap_data.gd's build_area_islands)
#   - by SECTION (later seas multiply both enemy stats and rewards well
#     past the first)
# Every section's boss island (layer === last layer) is the climactic
# fight — see WorldmapData.is_section_unlocked(), which now also requires
# that boss defeated before the next section opens, on top of its orders
# being fully complete.
#
# Numbers below are a first-pass balance target, not a guarantee: full-
# clearing every non-shop island in Sea 1 — all 23 real islands plus its
# boss — lands right around 1,000,000 Bounty, which is deliberate (see
# bounty_levels in theme_data.gd). Later seas multiply both the fights and
# the payouts further.
# ============================================================

const FIGHT_ROUNDS := 3

# Every enemy here is an enemy pirate crew or a Navy fleet — the ONLY
# monsters in this world are people who've eaten a Magic Fruit. This is a
# flavor-only chance (deterministic per island, so it's stable across
# reloads) that this fight's enemy is one of those — bosses are far more
# likely to be, since they're meant to be a real showdown. Deliberately
# separate from FRUIT_POOL/state.fruits_found: this doesn't consume or
# reveal a real collectible fruit, it's just what the enemy is packing.
const ENEMY_FRUIT_CHANCE := 0.18
const ENEMY_BOSS_FRUIT_CHANCE := 0.55
const ENEMY_FRUIT_FLAVORS := [
	"wreathed in living flame", "sheathed in living ice", "crackling with raw lightning",
	"wrapped in living shadow", "skin turned to living stone", "trailing choking living smoke",
	"strong enough to bend an anchor chain bare-handed", "fast enough to vanish between blinks",
	"reading every move before it lands",
]


# Hand-rolled string hash (ported verbatim from the JS
# `h = (h*31 + s.charCodeAt(i)) >>> 0` loop) so results stay deterministic
# across reloads. Kept local to this file rather than shared, per the
# original's own inline copy.
func _hash31(s: String) -> int:
	var h := 0
	for i in range(s.length()):
		h = (h * 31 + s.unicode_at(i)) & 0xFFFFFFFF
	return h


func section_index_of(island: Dictionary) -> int:
	var sections: Array = WorldmapData.get_world_map()["sections"]
	for i in range(sections.size()):
		if sections[i]["islands"].has(island):
			return i
	return -1


func island_enemy_hp(section_index: int, island: Dictionary) -> int:
	var section_mult := 1 + section_index * 1.2
	var base: float = 90 + int(island["layer"]) * 70
	var boss_bonus := 1000 * (section_index + 1) if island.get("boss", false) else 0
	return int(round(base * section_mult)) + boss_bonus


func island_enemy_attack(section_index: int, island: Dictionary) -> int:
	var section_mult := 1 + section_index * 1.2
	var base: float = 18 + int(island["layer"]) * 7
	var boss_bonus := 55 * (section_index + 1) if island.get("boss", false) else 0
	return int(round(base * section_mult)) + boss_bonus


func island_enemy_fruit_flavor(island: Dictionary):
	var s: String = str(island["id"]) + "_fruit"
	var h := _hash31(s)
	var chance: float = ENEMY_BOSS_FRUIT_CHANCE if island.get("boss", false) else ENEMY_FRUIT_CHANCE
	if (h % 1000) / 1000.0 >= chance:
		return null
	return ENEMY_FRUIT_FLAVORS[(h / 1000) % ENEMY_FRUIT_FLAVORS.size()]


# Single source of truth for a fight's actual HP/Attack (fruit-empowered
# enemies hit harder) — used by both the fight preview panel and the real
# resolution, so they never disagree.
func island_enemy_power(section_index: int, island: Dictionary) -> Dictionary:
	var base_hp := island_enemy_hp(section_index, island)
	var base_atk := island_enemy_attack(section_index, island)
	var fruit_flavor = island_enemy_fruit_flavor(island)
	var mult: float = 1.35 if fruit_flavor != null else 1.0
	return {
		"hp": int(round(base_hp * mult)),
		"atk": int(round(base_atk * mult)),
		"fruit_flavor": fruit_flavor,
	}


func island_bounty_reward(section_index: int, island: Dictionary) -> int:
	var section_mult := 1 + section_index * 1.5
	var base := int(round((5500 + island["layer"] * 8000) * section_mult))
	var boss_bonus := 200000 * (section_index + 1) if island.get("boss", false) else 0
	return base + boss_bonus


func island_enemy_name(section, island: Dictionary) -> String:
	# island_villain_display_name() (worldmap_data.gd) covers both boss
	# islands (section.boss_enemy) and generated has_boss villains — this
	# fallback only matters for an island with neither, which shouldn't
	# reach a fight at all (see the has_boss gate in render_island_orders()).
	var villain = WorldmapData.island_villain_display_name(island)
	if villain != null and villain != "":
		return villain
	if island.get("enemies") != null and island["enemies"].size() > 0:
		return island["enemies"][0]
	return "a rogue crew"


# A recruit candidate's own Bounty, set the moment they're found — scales
# with how deep into the map (layer) and how far along (section) their
# island sits, same shape as island_bounty_reward but a person-sized
# fraction of it. Seeds that crew member's state.crew_bounty on recruit.
func recruit_bounty(section_index: int, island: Dictionary) -> int:
	var section_mult := 1 + section_index * 1.5
	return int(round((800 + island["layer"] * 600) * section_mult))


# Quality ("+N") of a weapon a recruit is found carrying — same "deeper
# and later is tougher" shape as the rest of the map, capped at MAX_TIER
# so it reads on the same +1..+8 scale as everything else. A weapon
# bought plain from the Shop has no such bonus (tier 0) — this is
# specifically what a recruit brings with them, not gear the player buys.
func weapon_tier_for_recruit(section_index: int, island: Dictionary) -> int:
	return min(Actions.MAX_TIER, 1 + section_index * 2 + (int(island["layer"]) / 3))


# Rank (tier) sets a crew member's base attack; their own accumulated
# Bounty (state.crew_bounty — feats, fight shares, or however much they
# were already wanted for when recruited) and their equipped weapon's
# quality both add on top, so a legendary find, a battle-proven veteran,
# or someone who showed up wielding something serious all hit harder than
# raw rank alone would suggest.
func crew_attack(tier: int, bounty, weapon_tier) -> int:
	var base: int = (10 + tier * 15) if tier > 0 else 5 # recruited-but-unranked crew still pitch in a little
	var b = bounty if bounty else 0
	var wt = weapon_tier if weapon_tier else 0
	return base + int(round(float(b) / 150.0)) + wt * 12


# Every recruited member's full combat profile, including whatever their
# eaten Magic Fruit (if any) adds — Attack/Defense/Health from
# FruitData.fruit_combat_stats(), plus that fruit's 2 unique effects from
# FruitData.fruit_effects(). Captain is just another crew member here,
# same as everywhere else in the game.
func party_roster() -> Array:
	var roster: Array = []
	var classes: Array = ThemeData.TRACKS["crew"]["classes"]
	for c in classes:
		if not GameState.state["crew_recruited"].get(c["key"], false):
			continue
		var tier: int = GameState.best_ever_tier("crew", c["key"])
		var bounty = GameState.state["crew_bounty"].get(c["key"], 0)
		var wardrobe: Dictionary = CrewData.crew_wardrobe_for(c["key"])
		var weapon = null
		if wardrobe.get("weapon") != null:
			for w in ShopData.WEAPON_POOL:
				if w["key"] == wardrobe["weapon"]:
					weapon = w
					break
		var weapon_tier = wardrobe.get("weapon_tier", 0)
		var fruit_key = GameState.state["crew_fruit"].get(c["key"])
		var fruit = FruitData.fruit_by_key(fruit_key) if fruit_key != null else null
		var effects: Array = FruitData.fruit_effects(fruit) if fruit != null else []

		var atk: int = crew_attack(tier, bounty, weapon_tier)
		var def: int = 3 # small baseline so unfruited crew still mitigate a little
		var hp: int = 30 + tier * 5
		if fruit != null:
			var stats: Dictionary = FruitData.fruit_combat_stats(fruit)
			atk += stats["atk"]
			def += stats["def"]
			hp += stats["hp"]
		for e in effects:
			if e["type"] == "bonusStat_atk":
				atk += e["value"]
			if e["type"] == "bonusStat_def":
				def += e["value"]
			if e["type"] == "bonusStat_hp":
				hp += e["value"]

		roster.append({
			"key": c["key"], "label": c["label"], "tier": tier, "bounty": bounty,
			"weapon": weapon, "weapon_tier": weapon_tier, "fruit": fruit, "effects": effects,
			"atk": atk, "def": def, "hp": hp,
		})
	return roster


# party_roster() plus, for a has_boss island with an ally who hasn't
# already been recruited, one extra entry for that ally — they fight
# alongside the real crew for this battle only (same stat shape/formulas
# as any other roster member, via crew_attack()), without touching
# state.crew_recruited or state.best_ever. That only happens if the
# player recruits them afterward (see fight_island_boss() below).
# Already-recruited allies don't get double-counted — they're already in
# the real roster from party_roster() itself.
func party_roster_for_fight(island: Dictionary) -> Array:
	var roster: Array = party_roster()
	var ally = null
	if island.get("has_boss", false):
		ally = island.get("ally")
	if ally == null or GameState.state["crew_recruited"].get(ally["role_key"], false):
		return roster
	var section_index := section_index_of(island)
	var bounty := recruit_bounty(section_index, island)
	var weapon = WorldmapData.ally_weapon(ally)
	var weapon_tier: int = weapon_tier_for_recruit(section_index, island) if weapon != null else 0
	roster.append({
		"key": "ally_%s" % str(island["id"]),
		"label": "%s (ally)" % ally["name"],
		"tier": 1, "bounty": bounty,
		"weapon": weapon, "weapon_tier": weapon_tier, "fruit": null, "effects": [],
		"atk": crew_attack(1, bounty, weapon_tier), "def": 3, "hp": 35,
	})
	return roster


func party_totals(roster: Array) -> Dictionary:
	var atk := 0
	var def := 0
	var hp := 0
	for m in roster:
		atk += m["atk"]
		def += m["def"]
		hp += m["hp"]
	return {"atk": atk, "def": def, "hp": hp}


# Runs the full 3-round fight and returns everything the UI needs — pure
# simulation, no state writes (fight_island_boss() below applies the
# outcome). Kept separate so the preview panel and the real fight always
# agree on the shape of things, even though the real fight also rolls
# dice (evade chance) that a static preview can't show in advance.
func simulate_fight(island: Dictionary) -> Dictionary:
	var sections: Array = WorldmapData.get_world_map()["sections"]
	var section = null
	for s in sections:
		if s["islands"].has(island):
			section = s
			break
	var section_index := section_index_of(island)
	var enemy_name := island_enemy_name(section, island)
	var power := island_enemy_power(section_index, island)
	var enemy_max_hp: int = power["hp"]
	var enemy_atk_base: int = power["atk"]
	var fruit_flavor = power["fruit_flavor"]
	var roster: Array = party_roster_for_fight(island)

	var log: Array = []
	if fruit_flavor != null:
		log.append("%s is %s — they've eaten a Magic Fruit of their own!" % [enemy_name, fruit_flavor])

	# Whole-fight, one-time effects.
	var enemy_atk: float = enemy_atk_base
	for m in roster:
		for e in m["effects"]:
			if e["type"] == "intimidate":
				enemy_atk = max(1, round(enemy_atk * (1.0 - e["value"] / 100.0)))

	var party_max_hp := 0
	for m in roster:
		party_max_hp += m["hp"]
	if party_max_hp == 0:
		party_max_hp = 1
	var party_hp := party_max_hp
	var enemy_hp: float = enemy_max_hp
	var last_stand_used := false
	var won := false
	var member_damage: Dictionary = {}
	for m in roster:
		member_damage[m["key"]] = 0
	var power_bonus: int = int(GameState.state.get("combat_power", 0)) * 20

	for round_num in range(1, FIGHT_ROUNDS + 1):
		log.append("— Round %d —" % round_num)
		var round_damage_by_member: Dictionary = {}

		var round_damage := 0
		for m in roster:
			var dmg: float = m["atk"]
			for e in m["effects"]:
				if e["type"] == "extraAttack":
					dmg += m["atk"] * e["value"]
				if e["type"] == "firstStrike" and round_num == 1:
					dmg += e["value"]
				if e["type"] == "dot" and round_num > 1:
					dmg += e["value"]
				if e["type"] == "execute" and enemy_hp <= enemy_max_hp * 0.25:
					dmg *= (1.0 + e["value"] / 100.0)
			var dmg_i := int(round(dmg))
			round_damage += dmg_i
			member_damage[m["key"]] += dmg_i
			round_damage_by_member[m["key"]] = dmg_i
			var weapon_part := ""
			if m["weapon"] != null:
				weapon_part = " with their %s" % m["weapon"]["label"]
				if m["weapon_tier"] > 0:
					weapon_part += " +%d" % m["weapon_tier"]
			var rank_prefixes: Array = ThemeData.TRACKS["crew"]["rank_prefixes"]
			var rank := "Unranked"
			if m["tier"] - 1 >= 0 and m["tier"] - 1 < rank_prefixes.size():
				rank = rank_prefixes[m["tier"] - 1]
			log.append("%s (%s) attacks%s for %d!" % [m["label"], rank, weapon_part, dmg_i])
		if round_num == 1 and power_bonus > 0:
			round_damage += power_bonus
			log.append("Combat Power adds +%d!" % power_bonus)
		enemy_hp -= round_damage
		if enemy_hp <= 0:
			won = true
			log.append("%s is defeated!" % enemy_name)
			break

		# Enemy counterattack.
		var block_pct := 0
		var evade_chance := 0
		var reflect_pct := 0
		for m in roster:
			for e in m["effects"]:
				if e["type"] == "block":
					block_pct = max(block_pct, e["value"])
				if e["type"] == "evade":
					evade_chance = max(evade_chance, e["value"])
				if e["type"] == "reflect":
					reflect_pct = max(reflect_pct, e["value"])
		var party_def := 0
		for m in roster:
			party_def += m["def"]
		if randf() * 100 < evade_chance:
			log.append("The crew dodges the counterattack entirely!")
		else:
			var incoming := int(max(1, round(enemy_atk * (1.0 - block_pct / 100.0) - party_def * 0.5)))
			party_hp -= incoming
			log.append("%s strikes back for %d!" % [enemy_name, incoming])
			if reflect_pct > 0:
				var reflected := int(round(incoming * reflect_pct / 100.0))
				if reflected > 0:
					enemy_hp -= reflected
					log.append("+%d reflected back!" % reflected)
					if enemy_hp <= 0:
						won = true
						log.append("%s is defeated!" % enemy_name)
						break

		# End-of-round healing.
		for m in roster:
			for e in m["effects"]:
				if e["type"] == "heal" and party_hp < party_max_hp:
					var before: int = party_hp
					party_hp = min(party_max_hp, party_hp + int(e["value"]))
					if party_hp > before:
						log.append("%s mends the crew for %d." % [m["label"], party_hp - before])
				if e["type"] == "lifesteal" and round_damage_by_member.get(m["key"], 0) != 0:
					var stolen := int(round(round_damage_by_member[m["key"]] * e["value"] / 100.0))
					if stolen > 0 and party_hp < party_max_hp:
						var before2: int = party_hp
						party_hp = min(party_max_hp, party_hp + stolen)
						if party_hp > before2:
							log.append("%s drains %d life back." % [m["label"], party_hp - before2])

		if party_hp <= 0:
			var has_last_stand := false
			for m in roster:
				for e in m["effects"]:
					if e["type"] == "lastStand":
						has_last_stand = true
			if not last_stand_used and has_last_stand:
				last_stand_used = true
				party_hp = 1
				log.append("A Magic Fruit power saves the crew from defeat — one more round!")
			else:
				log.append("The crew is overwhelmed.")
				break

	won = won or enemy_hp <= 0
	var lost: bool = not won and party_hp <= 0
	return {
		"enemy_name": enemy_name, "enemy_max_hp": enemy_max_hp, "enemy_hp": int(max(0, enemy_hp)),
		"party_max_hp": party_max_hp, "party_hp": max(0, party_hp), "roster": roster,
		"member_damage": member_damage, "log": log, "won": won, "lost": lost,
		"section_index": section_index,
	}


func fight_island_boss(island: Dictionary) -> void:
	if island.get("shop", false):
		return
	if not WorldmapData.island_orders_complete(island):
		Toast.show_message("Complete every order here first.")
		return
	if GameState.state["world_map"]["boss_defeated"].get(island["id"], false):
		Toast.show_message("%s is already claimed." % island["name"])
		return

	var result := simulate_fight(island)
	var enemy_name: String = result["enemy_name"]
	var enemy_max_hp: int = result["enemy_max_hp"]
	var party_hp: int = result["party_hp"]
	var member_damage: Dictionary = result["member_damage"]
	var log: Array = result["log"]
	var won: bool = result["won"]
	var section_index: int = result["section_index"]
	var reward = null
	var ally_candidate_id = null

	if won:
		GameState.state["world_map"]["boss_defeated"][island["id"]] = true
		var bounty := island_bounty_reward(section_index, island)
		var gold := int(round(bounty / 50.0))
		var renown_gain := int(round(bounty / 100.0))
		GameState.state["bounty"] += bounty
		GameState.state["gold"] += gold
		GameState.state["renown"] += renown_gain
		# Each fighter's own feat: a share of the island's Bounty
		# proportional to how much of the crew's own damage across the
		# whole fight was theirs (the untargeted Combat Power bonus isn't
		# anyone's personal feat, so it's excluded from the split). The
		# story ally isn't a real crew member yet (see below), so their
		# damage share is skipped here — it'd just be dead state under a
		# throwaway key.
		var total_crew_damage := 0
		for d in member_damage.values():
			total_crew_damage += d
		if total_crew_damage > 0:
			for key in member_damage.keys():
				var dmg: int = member_damage[key]
				if dmg <= 0 or str(key).begins_with("ally_"):
					continue
				var share := int(round(bounty * (float(dmg) / float(total_crew_damage))))
				GameState.state["crew_bounty"][key] = GameState.state["crew_bounty"].get(key, 0) + share
		var loot_item = null
		if island.get("items") != null and island["items"].size() > 0:
			var item_name = island["items"][randi() % island["items"].size()]
			var value: int = 40 + island["layer"] * 15 + section_index * 40 + (300 if island.get("boss", false) else 0)
			GameState.item_id += 1
			loot_item = {"id": GameState.item_id, "name": item_name, "source": "%s's guardian" % island["name"], "value": value}
			GameState.state["inventory"].append(loot_item)
		# See WorldmapData.roll_loot_wardrobe_unlock() — a chance this haul
		# also turns up something wearable, unlocked account-wide same as
		# buying it from the Shop would.
		var wardrobe_find = WorldmapData.roll_loot_wardrobe_unlock()
		reward = {"bounty": bounty, "gold": gold, "renown": renown_gain, "loot_item": loot_item, "wardrobe_find": wardrobe_find}

		# The story ally fought at your side (see party_roster_for_fight()
		# above) — now that it's won, offer to recruit them for real.
		# Reuses state.recruit_candidates/recruit_candidate()/
		# dismiss_candidate() as-is, so they also still show up on the
		# Merge Deck's own recruit panel if not resolved from here
		# immediately (see WorldmapData.ally_to_candidate()).
		if island.get("has_boss", false) and island.get("ally") != null:
			var candidate: Dictionary = WorldmapData.ally_to_candidate(island)
			GameState.state["recruit_candidates"].append(candidate)
			ally_candidate_id = candidate["id"]
			GameState.state["world_map"]["ally_recruit"] = {"island_id": island["id"], "candidate_id": candidate["id"]}

		var wardrobe_msg := ""
		if wardrobe_find != null:
			wardrobe_msg = " Tucked in with the haul: %s — now unlocked for the whole crew." % wardrobe_find
		Toast.show_message("Victory! %s claimed — +%s Bounty, +%dg, +%dR.%s" % [island["name"], GameState.fmt(bounty), gold, renown_gain, wardrobe_msg], 4400)
	else:
		Toast.show_message("%s holds the line — the crew is left with %s HP. Merge, recruit, or feed someone a Magic Fruit, then try again." % [enemy_name, GameState.fmt(party_hp)], 4400)

	GameState.state["world_map"]["last_fight"] = {
		"island_id": island["id"], "enemy_name": enemy_name, "enemy_hp": result["enemy_hp"],
		"enemy_max_hp": enemy_max_hp, "party_hp": party_hp, "party_max_hp": result["party_max_hp"],
		"log": log, "won": won, "reward": reward, "ally_candidate_id": ally_candidate_id,
	}
	get_tree().call_group("refreshable", "refresh")
