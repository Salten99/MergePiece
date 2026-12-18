/* ============================================================
   HOW TO PLAY
   ------------------------------------------------------------
   A static reference page: the Captain sheet's How to Play page,
   reachable from the portrait on any screen. Pulls a few
   lines straight from THEME/TRACKS (track descriptions, rank
   names) instead of re-typing them, so this stays accurate if
   that content ever changes — everything else here is written
   fresh, describing mechanics that live in actions.js/
   worldmap-data.js/ship-data.js rather than in THEME.
   ============================================================ */

function infoSection(title, bodyHtml){
  const sec = document.createElement('div');
  sec.className = 'info-section';
  sec.innerHTML = `<div class="avatar-section-title">${title}</div>${bodyHtml}`;
  return sec;
}

function renderInfoTab(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';

  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">📖 How to Play</div>
    <div class="hb-sub">The short version: merge tiles on the Deck to build up your Crew, Treasure, Ship, and Supplies — then spend the results out on the Sea.</div>`;
  wrap.appendChild(head);

  wrap.appendChild(infoSection('⚓ The Merge Deck',
    `<div class="hb-sub">
      One shared board (${GRID_COLS}x${GRID_SIZE/GRID_COLS}) holds every tile in the game — Crew, Treasure, Ship parts, and Supplies all merge in the same space, so an empty slot is the only thing you're ever short on.
      <br><br>
      The four buttons below the board each drop a random Tier 1 tile from that track onto an empty slot, free of charge. Drag a tile onto a second tile of the <em>same track, class, and tier</em> to merge them into one tile, one tier higher. Drop it on an empty square to move it. There are 8 tiers per class: ${TRACKS.crew.rankPrefixes.join(' → ')}.
      <br><br>
      Tapping a Tier 8 (Legendary) tile offers <strong>Cash in</strong> in the strip under the board — it's gone for good, but pays Gold, Renown, and +1 permanent Combat Power (a flat damage bonus in every island boss fight from then on). Worth doing with any Legendary tile you don't have a use for.
      <br><br>
      Reaching Legendary on any class for the very first time also grants an unrevealed Island, spent on your Home Island (Sea › Home Port) — so climbing the ranks on tracks you don't otherwise need is never wasted.
    </div>`));

  const trackRows = Object.keys(TRACKS).map(key=>{
    const t = TRACKS[key];
    return `<div class="hint-row" style="align-items:flex-start;"><span class="hint-chip" style="white-space:nowrap;">${t.label}</span><span style="flex:1; min-width:200px;">${t.desc}</span></div>`;
  }).join('');
  wrap.appendChild(infoSection('🗂️ The Four Tracks', `<div class="hb-sub">${trackRows}</div>`));

  wrap.appendChild(infoSection('🗺️ The Sea',
    `<div class="hb-sub">
      Your journey starts at Home Port and branches out across four seas, each a chain of islands ending in a section boss. Every sea after the first only opens once the previous one's boss is defeated.
      <br><br>
      Clicking an available island lets you <strong>Explore</strong> it (a small flat Gold/Renown reward, plus a chance at a recruitable crew member, a loose item, or a rare Magic Fruit). Once explored, most islands show a list of <strong>Orders</strong> — fulfill them with Supplies you've stockpiled (merge Supplies tiles, then tap one on the Deck and Stow it in the hold) to earn points. Enough points opens the islands further down that branch and, eventually, unlocks a boss fight against that island's enemy crew, using your Crew's combined ATK/DEF/HP.
      <br><br>
      The dashed lines between islands are waypoints — small optional detours with a 3-way choice of reward (never a wrong pick) once that leg's been traveled. One island per sea is a Trading Post instead of a fight: no orders, just a permanent Shop connection for selling whatever loot you've picked up.
    </div>`));

  wrap.appendChild(infoSection('🔨 Ship & Flag',
    `<div class="hb-sub">
      Ship tracks the vessel currently under construction. Merging a Ship-track class to Legendary lets you install that part — Hull, Sails, Cannons, Wheel, Anchor, Figurehead, Crow's Nest, Cargo Hold, Rigging, or Ensign — onto the dock scene; install all 10 to launch it into your Fleet.
      <br><br>
      The Flag section is a real pixel editor — paint your own jolly roger, cell by cell. It shows up live on the ship's sail in the dock scene above, and next to your portrait at the top of the screen.
      <br><br>
      Hold section is where stowed Supplies wait, ready to spend on island Orders out on the Sea.
    </div>`));

  wrap.appendChild(infoSection('🧑‍✈️ Character & Crew',
    `<div class="hb-sub">
      The Captain sheet (tap your portrait) is your own look — build, skin tone, hair, hat, outfit, weapon, and height, unlocked mostly by playing (some pieces need specific feats, shown right on the picker). You're always the Captain: that role starts recruited and only ranks up by merging Captain tiles, no encounter needed.
      <br><br>
      Every other Crew role has to be met out on the Sea first before its tiles start appearing from the Recruit button. Once recruited, merging their tiles ranks them up — raising their combat stats and unlocking wardrobe pieces just like your own Captain.
    </div>`));

  wrap.appendChild(infoSection('🛒 Shop',
    `<div class="hb-sub">
      Always one tap away on the Gold chip at the top of the screen. Sell off loose loot found while exploring, and spend Gold on cosmetics — wardrobe pieces, weapons, and ship hull trim — some available immediately, others unlocked by a feat shown on their card.
    </div>`));

  wrap.appendChild(infoSection('💰 Currencies',
    `<div class="hint-row">
      <span class="hint-chip">G — Gold: earned from merging, exploring, and Cashing In. Spent in the Shop.</span>
      <span class="hint-chip">R — Renown: earned alongside Gold. A general progress score.</span>
      <span class="hint-chip">📜 Ledger pages: permanent count of Legendary Ledger Pages recovered, shown in the Logbook. Unlocks a few cosmetics.</span>
      <span class="hint-chip">⚔ — Combat Power: permanent flat damage bonus from Cashing In Legendary tiles.</span>
      <span class="hint-chip">$ — Bounty: your pirate reputation, earned by claiming islands and waypoint feats.</span>
    </div>`));

  wrap.appendChild(infoSection('💡 Quick Tips',
    `<div class="hb-sub">
      • Keep the board from filling up — an empty slot is the only thing spawning ever needs.<br>
      • Don't sit on Legendary tiles you have no plan for — Cash Them In for permanent Combat Power.<br>
      • Recruit crew whenever you meet them on the Sea, even off-track ones — more roles means more classes can turn up to merge.<br>
      • Stockpile a spread of Supplies rather than just one type — island Orders ask for a mix.<br>
      • Check the Logbook for a running record of Magic Fruits found and bounty progress.
    </div>`));

  main.appendChild(wrap);
}
