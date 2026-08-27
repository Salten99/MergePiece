/* ============================================================
   ISLAND BOSS FIGHTS
   ------------------------------------------------------------
   Once every order on a (non-shop) island is fulfilled, its mini-boss
   becomes fightable — a 3-round exchange. Every recruited Crew member
   (see state.crewRecruited) attacks each round, scaled by rank
   (bestEverTier), their weapon (if any), and a flat state.combatPower
   bonus in round 1 (banked by cashing in Legendary tiles — see
   actions.js). The enemy counterattacks the crew's shared HP pool after
   every round it survives. Whoever runs out of HP first loses that
   fight — reaching 0 doesn't cost anything and can be retried anytime;
   the only way to turn a losing fight around is to merge, recruit, or
   feed someone a Magic Fruit first, which is the point.

   Magic Fruits matter here directly: every fruit a crew member has eaten
   adds to their Attack/Defense/Health (see fruitCombatStats() in
   fruit-data.js) and grants exactly two combat effects (see
   fruitEffects()) — blocking, extra attacks, healing, life-steal,
   execute damage on a weakened enemy, evasion, reflected damage, a
   permanent enemy debuff, or a one-time save from defeat. See
   simulateFight() below for exactly how each type resolves.

   Difficulty and rewards both scale the same two ways, so a harder fight
   always pays proportionally more:
     - by LAYER within a section (islands deeper into the branching path
       are tougher — see worldmap-data.js's buildAreaIslands)
     - by SECTION (later seas multiply both enemy stats and rewards well
       past the first)
   Every section's boss island (layer === last layer) is the climactic
   fight — see isSectionUnlocked() in worldmap-data.js, which now also
   requires that boss defeated before the next section opens, on top of
   its orders being fully complete.

   Numbers below are a first-pass balance target, not a guarantee: full-
   clearing every non-shop island in Sea 1 — all 23 real islands plus its
   boss — lands right around 1,000,000 Bounty, which is deliberate (see
   bountyLevels in theme.js). Later seas multiply both the fights and the
   payouts further.
   ============================================================ */

const FIGHT_ROUNDS = 3;

function sectionIndexOf(island){
  return WORLD_MAP.sections.findIndex(s=>s.islands.includes(island));
}

function islandEnemyHP(sectionIndex, island){
  const sectionMult = 1 + sectionIndex*1.2;
  const base = 90 + island.layer*70;
  const bossBonus = island.boss ? 1000*(sectionIndex+1) : 0;
  return Math.round(base*sectionMult) + bossBonus;
}

function islandEnemyAttack(sectionIndex, island){
  const sectionMult = 1 + sectionIndex*1.2;
  const base = 18 + island.layer*7;
  const bossBonus = island.boss ? 55*(sectionIndex+1) : 0;
  return Math.round(base*sectionMult) + bossBonus;
}

// Every enemy here is an enemy pirate crew or a Navy fleet — the ONLY
// monsters in this world are people who've eaten a Magic Fruit. This is a
// flavor-only chance (deterministic per island, so it's stable across
// reloads) that this fight's enemy is one of those — bosses are far more
// likely to be, since they're meant to be a real showdown. Deliberately
// separate from FRUIT_POOL/state.fruitsFound: this doesn't consume or
// reveal a real collectible fruit, it's just what the enemy is packing.
const ENEMY_FRUIT_CHANCE = 0.18;
const ENEMY_BOSS_FRUIT_CHANCE = 0.55;
const ENEMY_FRUIT_FLAVORS = [
  'wreathed in living flame', 'sheathed in living ice', 'crackling with raw lightning',
  'wrapped in living shadow', 'skin turned to living stone', 'trailing choking living smoke',
  'strong enough to bend an anchor chain bare-handed', 'fast enough to vanish between blinks',
  'reading every move before it lands',
];

function islandEnemyFruitFlavor(island){
  let h = 0;
  const s = island.id + '_fruit';
  for(let i=0;i<s.length;i++){ h = (h*31 + s.charCodeAt(i)) >>> 0; }
  const chance = island.boss ? ENEMY_BOSS_FRUIT_CHANCE : ENEMY_FRUIT_CHANCE;
  if((h % 1000)/1000 >= chance) return null;
  return ENEMY_FRUIT_FLAVORS[Math.floor(h/1000) % ENEMY_FRUIT_FLAVORS.length];
}

// Single source of truth for a fight's actual HP/Attack (fruit-empowered
// enemies hit harder) — used by both the fight preview panel and the
// real resolution, so they never disagree.
function islandEnemyPower(sectionIndex, island){
  const baseHp = islandEnemyHP(sectionIndex, island);
  const baseAtk = islandEnemyAttack(sectionIndex, island);
  const fruitFlavor = islandEnemyFruitFlavor(island);
  const mult = fruitFlavor ? 1.35 : 1;
  return { hp: Math.round(baseHp*mult), atk: Math.round(baseAtk*mult), fruitFlavor };
}

function islandBountyReward(sectionIndex, island){
  const sectionMult = 1 + sectionIndex*1.5;
  const base = Math.round((5500 + island.layer*8000) * sectionMult);
  const bossBonus = island.boss ? 200000*(sectionIndex+1) : 0;
  return base + bossBonus;
}

function islandEnemyName(section, island){
  // islandVillainDisplayName() (worldmap-data.js) covers both boss islands
  // (section.bossEnemy) and generated hasBoss villains — this fallback
  // only matters for an island with neither, which shouldn't reach a fight
  // at all (see the hasBoss gate in renderIslandOrders()).
  return islandVillainDisplayName(island) || (island.enemies && island.enemies[0]) || 'a rogue crew';
}

// A recruit candidate's own Bounty, set the moment they're found — scales
// with how deep into the map (layer) and how far along (section) their
// island sits, same shape as islandBountyReward but a person-sized
// fraction of it. Seeds that crew member's state.crewBounty on recruit.
function recruitBounty(sectionIndex, island){
  const sectionMult = 1 + sectionIndex*1.5;
  return Math.round((800 + island.layer*600) * sectionMult);
}

// Quality ("+N") of a weapon a recruit is found carrying — same "deeper
// and later is tougher" shape as the rest of the map, capped at MAX_TIER
// so it reads on the same +1..+8 scale as everything else. A weapon
// bought plain from the Shop has no such bonus (tier 0) — this is
// specifically what a recruit brings with them, not gear the player buys.
function weaponTierForRecruit(sectionIndex, island){
  return Math.min(MAX_TIER, 1 + sectionIndex*2 + Math.floor(island.layer/3));
}

// Rank (tier) sets a crew member's base attack; their own accumulated
// Bounty (state.crewBounty — feats, fight shares, or however much they
// were already wanted for when recruited) and their equipped weapon's
// quality both add on top, so a legendary find, a battle-proven veteran,
// or someone who showed up wielding something serious all hit harder than
// raw rank alone would suggest.
function crewAttack(tier, bounty, weaponTier){
  const base = tier>0 ? 10 + tier*15 : 5; // recruited-but-unranked crew still pitch in a little
  return base + Math.round((bounty||0)/150) + (weaponTier||0)*12;
}

// Every recruited member's full combat profile, including whatever their
// eaten Magic Fruit (if any) adds — Attack/Defense/Health from
// fruitCombatStats(), plus that fruit's 2 unique effects from
// fruitEffects(). Captain is just another crew member here, same as
// everywhere else in the game.
function partyRoster(){
  return TRACKS.crew.classes
    .filter(c=>state.crewRecruited[c.key])
    .map(c=>{
      const tier = bestEverTier('crew', c.key);
      const bounty = state.crewBounty[c.key] || 0;
      const wardrobe = crewWardrobeFor(c.key);
      const weapon = wardrobe.weapon ? WEAPON_POOL.find(w=>w.key===wardrobe.weapon) : null;
      const weaponTier = wardrobe.weaponTier || 0;
      const fruitKey = state.crewFruit[c.key];
      const fruit = fruitKey ? fruitByKey(fruitKey) : null;
      const effects = fruit ? fruitEffects(fruit) : [];

      let atk = crewAttack(tier, bounty, weaponTier);
      let def = 3; // small baseline so unfruited crew still mitigate a little
      let hp = 30 + tier*5;
      if(fruit){
        const stats = fruitCombatStats(fruit);
        atk += stats.atk; def += stats.def; hp += stats.hp;
      }
      effects.forEach(e=>{
        if(e.type==='bonusStat_atk') atk += e.value;
        if(e.type==='bonusStat_def') def += e.value;
        if(e.type==='bonusStat_hp') hp += e.value;
      });

      return { key:c.key, label:c.label, tier, bounty, weapon, weaponTier, fruit, effects, atk, def, hp };
    });
}

// partyRoster() plus, for a hasBoss island with an ally who hasn't already
// been recruited, one extra entry for that ally — they fight alongside the
// real crew for this battle only (same stat shape/formulas as any other
// roster member, via crewAttack()), without touching state.crewRecruited
// or state.bestEver. That only happens if the player recruits them
// afterward (see fightIslandBoss() below). Already-recruited allies don't
// get double-counted — they're already in the real roster from
// partyRoster() itself.
function partyRosterForFight(island){
  const roster = partyRoster();
  const ally = island.hasBoss && island.ally;
  if(!ally || state.crewRecruited[ally.roleKey]) return roster;
  const sectionIndex = sectionIndexOf(island);
  const bounty = recruitBounty(sectionIndex, island);
  const weapon = allyWeapon(ally);
  const weaponTier = weapon ? weaponTierForRecruit(sectionIndex, island) : 0;
  roster.push({
    key: `ally_${island.id}`, label: `${ally.name} (ally)`, tier: 1, bounty,
    weapon, weaponTier, fruit: null, effects: [],
    atk: crewAttack(1, bounty, weaponTier), def: 3, hp: 35,
  });
  return roster;
}

function partyTotals(roster){
  return {
    atk: roster.reduce((s,m)=>s+m.atk, 0),
    def: roster.reduce((s,m)=>s+m.def, 0),
    hp: roster.reduce((s,m)=>s+m.hp, 0),
  };
}

// Runs the full 3-round fight and returns everything the UI needs — pure
// simulation, no state writes (fightIslandBoss() below applies the
// outcome). Kept separate so the preview panel and the real fight always
// agree on the shape of things, even though the real fight also rolls
// dice (evade chance) that a static preview can't show in advance.
function simulateFight(island){
  const section = WORLD_MAP.sections.find(s=>s.islands.includes(island));
  const sectionIndex = sectionIndexOf(island);
  const enemyName = islandEnemyName(section, island);
  const { hp: enemyMaxHp, atk: enemyAtkBase, fruitFlavor } = islandEnemyPower(sectionIndex, island);
  const roster = partyRosterForFight(island);

  const log = [];
  if(fruitFlavor) log.push(`${enemyName} is ${fruitFlavor} — they've eaten a Magic Fruit of their own!`);

  // Whole-fight, one-time effects.
  let enemyAtk = enemyAtkBase;
  roster.forEach(m=>m.effects.forEach(e=>{
    if(e.type==='intimidate') enemyAtk = Math.max(1, Math.round(enemyAtk * (1 - e.value/100)));
  }));

  const partyMaxHp = roster.reduce((s,m)=>s+m.hp, 0) || 1;
  let partyHp = partyMaxHp;
  let enemyHp = enemyMaxHp;
  let lastStandUsed = false;
  let won = false;
  const memberDamage = {};
  roster.forEach(m=>{ memberDamage[m.key] = 0; });
  const powerBonus = (state.combatPower||0) * 20;

  for(let round=1; round<=FIGHT_ROUNDS; round++){
    log.push(`— Round ${round} —`);
    const roundDamageByMember = {};

    let roundDamage = 0;
    roster.forEach(m=>{
      let dmg = m.atk;
      m.effects.forEach(e=>{
        if(e.type==='extraAttack') dmg += m.atk * e.value;
        if(e.type==='firstStrike' && round===1) dmg += e.value;
        if(e.type==='dot' && round>1) dmg += e.value;
        if(e.type==='execute' && enemyHp <= enemyMaxHp*0.25) dmg *= (1 + e.value/100);
      });
      dmg = Math.round(dmg);
      roundDamage += dmg;
      memberDamage[m.key] += dmg;
      roundDamageByMember[m.key] = dmg;
      const weaponPart = m.weapon ? ` with their ${m.weapon.label}${m.weaponTier>0 ? ` +${m.weaponTier}` : ''}` : '';
      log.push(`${m.label} (${TRACKS.crew.rankPrefixes[m.tier-1] || 'Unranked'}) attacks${weaponPart} for ${dmg}!`);
    });
    if(round===1 && powerBonus>0){
      roundDamage += powerBonus;
      log.push(`Combat Power adds +${powerBonus}!`);
    }
    enemyHp -= roundDamage;
    if(enemyHp<=0){ won = true; log.push(`${enemyName} is defeated!`); break; }

    // Enemy counterattack.
    let blockPct = 0, evadeChance = 0, reflectPct = 0;
    roster.forEach(m=>m.effects.forEach(e=>{
      if(e.type==='block') blockPct = Math.max(blockPct, e.value);
      if(e.type==='evade') evadeChance = Math.max(evadeChance, e.value);
      if(e.type==='reflect') reflectPct = Math.max(reflectPct, e.value);
    }));
    const partyDef = roster.reduce((s,m)=>s+m.def, 0);
    if(Math.random()*100 < evadeChance){
      log.push('The crew dodges the counterattack entirely!');
    } else {
      const incoming = Math.max(1, Math.round(enemyAtk*(1-blockPct/100) - partyDef*0.5));
      partyHp -= incoming;
      log.push(`${enemyName} strikes back for ${incoming}!`);
      if(reflectPct>0){
        const reflected = Math.round(incoming*reflectPct/100);
        if(reflected>0){
          enemyHp -= reflected;
          log.push(`+${reflected} reflected back!`);
          if(enemyHp<=0){ won = true; log.push(`${enemyName} is defeated!`); break; }
        }
      }
    }

    // End-of-round healing.
    roster.forEach(m=>{
      m.effects.forEach(e=>{
        if(e.type==='heal' && partyHp<partyMaxHp){
          const before = partyHp;
          partyHp = Math.min(partyMaxHp, partyHp+e.value);
          if(partyHp>before) log.push(`${m.label} mends the crew for ${partyHp-before}.`);
        }
        if(e.type==='lifesteal' && roundDamageByMember[m.key]){
          const stolen = Math.round(roundDamageByMember[m.key]*e.value/100);
          if(stolen>0 && partyHp<partyMaxHp){
            const before = partyHp;
            partyHp = Math.min(partyMaxHp, partyHp+stolen);
            if(partyHp>before) log.push(`${m.label} drains ${partyHp-before} life back.`);
          }
        }
      });
    });

    if(partyHp<=0){
      if(!lastStandUsed && roster.some(m=>m.effects.some(e=>e.type==='lastStand'))){
        lastStandUsed = true;
        partyHp = 1;
        log.push('A Magic Fruit power saves the crew from defeat — one more round!');
      } else {
        log.push('The crew is overwhelmed.');
        break;
      }
    }
  }

  won = won || enemyHp<=0;
  const lost = !won && partyHp<=0;
  return { enemyName, enemyMaxHp, enemyHp: Math.max(0,enemyHp), partyMaxHp, partyHp: Math.max(0,partyHp), roster, memberDamage, log, won, lost, sectionIndex };
}

function fightIslandBoss(island){
  if(island.shop) return;
  if(!islandOrdersComplete(island)){ toast('Complete every order here first.'); return; }
  if(state.worldMap.bossDefeated[island.id]){ toast(`${island.name} is already claimed.`); return; }

  const result = simulateFight(island);
  const { enemyName, enemyMaxHp, partyHp, memberDamage, log, won, sectionIndex } = result;
  let reward = null;
  let allyCandidateId = null;

  if(won){
    state.worldMap.bossDefeated[island.id] = true;
    const bounty = islandBountyReward(sectionIndex, island);
    const gold = Math.round(bounty/50);
    const renownGain = Math.round(bounty/100);
    state.bounty += bounty;
    state.gold += gold;
    state.renown += renownGain;
    // Each fighter's own feat: a share of the island's Bounty proportional
    // to how much of the crew's own damage across the whole fight was
    // theirs (the untargeted Combat Power bonus isn't anyone's personal
    // feat, so it's excluded from the split). The story ally isn't a real
    // crew member yet (see below), so their damage share is skipped here —
    // it'd just be dead state under a throwaway key.
    const totalCrewDamage = Object.values(memberDamage).reduce((s,d)=>s+d, 0);
    if(totalCrewDamage>0){
      Object.entries(memberDamage).forEach(([key,dmg])=>{
        if(dmg<=0 || key.startsWith('ally_')) return;
        const share = Math.round(bounty * (dmg/totalCrewDamage));
        state.crewBounty[key] = (state.crewBounty[key]||0) + share;
      });
    }
    let lootItem = null;
    if(island.items && island.items.length){
      const name = island.items[Math.floor(Math.random()*island.items.length)];
      const value = 40 + island.layer*15 + sectionIndex*40 + (island.boss?300:0);
      lootItem = { id:++itemId, name, source:`${island.name}'s guardian`, value };
      state.inventory.push(lootItem);
    }
    // See rollLootWardrobeUnlock() in worldmap-data.js — a chance this
    // haul also turns up something wearable, unlocked account-wide same as
    // buying it from the Shop would.
    const wardrobeFind = rollLootWardrobeUnlock();
    reward = { bounty, gold, renown:renownGain, lootItem, wardrobeFind };

    // The story ally fought at your side (see partyRosterForFight() above)
    // — now that it's won, offer to recruit them for real. Reuses
    // state.recruitCandidates/recruitCandidate()/dismissCandidate() as-is,
    // so they also still show up on the Merge Deck's own recruit panel if
    // not resolved from here immediately (see allyToCandidate() in
    // worldmap-data.js).
    if(island.hasBoss && island.ally){
      const candidate = allyToCandidate(island);
      state.recruitCandidates.push(candidate);
      allyCandidateId = candidate.id;
      state.worldMap.allyRecruit = { islandId: island.id, candidateId: candidate.id };
    }

    toast(`Victory! ${island.name} claimed — +${fmt(bounty)} Bounty, +${gold}g, +${renownGain}R.${wardrobeFind ? ` Tucked in with the haul: ${wardrobeFind} — now unlocked for the whole crew.` : ''}`, 4400);
  } else {
    toast(`${enemyName} holds the line — the crew is left with ${fmt(partyHp)} HP. Merge, recruit, or feed someone a Magic Fruit, then try again.`, 4400);
  }

  state.worldMap.lastFight = { islandId:island.id, enemyName, enemyHp:result.enemyHp, enemyMaxHp, partyHp, partyMaxHp:result.partyMaxHp, log, won, reward, allyCandidateId };
  renderAll();
}
