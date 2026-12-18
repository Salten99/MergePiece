/* ---------------- Navigation ---------------- */
// The screen map from docs/screen-flow.md (section 9). That file is the
// source of truth for the web build and the Godot port alike: change it
// there first, then mirror the change in this table.
//   place   = full screen, one of the 4 bottom-nav items
//   sheet   = slides over the place (below the HUD); stacks, Back pops it
//   view    = a full screen inside a place (Home Island inside Sea)
//   section = a segment of a place (Fleet inside Ship)
const NAV = [
  {key:'deck', kind:'place', label:'Deck', icon:'⚓'},
  {key:'sea',  kind:'place', label:'Sea',  icon:'🧭'},
  {key:'crew', kind:'place', label:'Crew', icon:'👥'},
  {key:'ship', kind:'place', label:'Ship', icon:'⛵'},
  {key:'homeisland', kind:'view', parent:'sea', label:'Home Island'},
  {key:'galley', kind:'view', parent:'homeisland', label:'Galley', hiddenUntil:'galleyPlayable'},
  {key:'fleet', kind:'section', parent:'ship', label:'Fleet', hiddenUntil:'firstLaunch'},
  {key:'captain', kind:'sheet', label:'Captain'},
  {key:'wardrobe', kind:'sheet', parent:'captain', label:'Wardrobe'},
  {key:'port', kind:'sheet', label:'Port'},
  {key:'island', kind:'sheet', parent:'sea', label:'Island'},
  {key:'crewcard', kind:'sheet', parent:'crew', label:'Crew member'},
];
const PLACE_KEYS = NAV.filter(n=>n.kind==='place').map(n=>n.key);
const SHEET_KEYS = NAV.filter(n=>n.kind==='sheet').map(n=>n.key);
function navLabel(key){ return (NAV.find(n=>n.key===key)||{}).label || key; }

// Screen renderers draw into screenRoot(): #main for a place, or the
// open sheet's body while renderSheet() is running.
let screenRootEl = null;
function screenRoot(){ return screenRootEl || document.getElementById('main'); }
function renderInto(el, fn){
  const prev = screenRootEl;
  screenRootEl = el;
  try{ fn(); } finally { screenRootEl = prev; }
}

function topSheet(){ return state.sheets[state.sheets.length-1] || null; }

function goPlace(key){
  if(key==='sea' && state.tipStep===2) state.tipStep = 3;
  state.place = key;
  state.sheets = [];
  state.seaView = 'map';
  state.selectedTile = null;
  renderAll();
  scrollScreenTop();
}

function openSheet(key){
  if(key==='port') state.shopSeenSeed = dailySeed();
  if(topSheet()!==key) state.sheets.push(key);
  renderAll();
  scrollScreenTop();
}

function closeSheet(){
  state.sheets.pop();
  renderAll();
}

function openWardrobe(roleKey){
  state.wardrobeSeen = unlockedWardrobeCount();
  state.crewCustomizeKey = roleKey;
  if(!state.wardrobeSubcategory) state.wardrobeSubcategory = 'hat';
  openSheet('wardrobe');
}

// One Back order for every build (docs/screen-flow.md section 4): popup,
// then sheet, then the view inside a place, then the place itself (back to
// Deck). Returns false when there was nothing left to close.
function goBack(){
  if(state.place==='sea' && state.worldMap.arrivalPopup && (!state.sheets.length || topSheet()==='island')){
    state.worldMap.arrivalPopup = null; return true;
  }
  // The waypoint popup: closing it also calls off a paused journey, which
  // changed nothing yet, so Explore just meets the same event again.
  if(state.place==='sea' && state.worldMap.activeWaypoint && !state.sheets.length){
    state.worldMap.activeWaypoint = null; state.worldMap.pendingIslandVisit = null; return true;
  }
  if(state.sheets.length){ state.sheets.pop(); return true; }
  if(state.place==='sea' && state.seaView==='homeisland'){ state.seaView = 'map'; return true; }
  if(state.place!=='deck'){ state.place = 'deck'; state.seaView = 'map'; return true; }
  return false;
}

// Browser/Android Back: the page keeps one extra "guard" history entry
// while anything is open. Pressing Back pops the guard, we run goBack(),
// and renderAll() pushes a fresh guard if there's still something to close
// — so Back always follows goBack()'s order instead of raw page history.
function navHash(){
  let h = state.place;
  if(state.place==='sea' && state.seaView==='homeisland') h += '/homeisland';
  state.sheets.forEach(s=>{ h += '/' + s; });
  return '#' + h;
}
function atNavRoot(){ return state.place==='deck' && !state.sheets.length; }
let ignoreNextPop = false;
function syncNav(){
  const h = navHash();
  const guarded = !!(history.state && history.state.mpGuard);
  if(atNavRoot() && guarded){
    ignoreNextPop = true;
    history.back(); // drop the guard; the popstate handler below fixes the hash
    return;
  }
  if(location.hash!==h) history.replaceState(history.state, '', h);
  if(!atNavRoot() && !guarded) history.pushState({mpGuard:true}, '', h);
}
window.addEventListener('popstate', ()=>{
  if(ignoreNextPop){ ignoreNextPop = false; history.replaceState(null, '', navHash()); return; }
  goBack();
  renderAll();
});
window.addEventListener('keydown', (e)=>{
  if(e.key!=='Escape') return;
  if(goBack()) renderAll();
});

// Deep link on load, e.g. #sea/homeisland or #deck/captain.
function applyNavHash(){
  const parts = location.hash.replace(/^#/, '').split('/').filter(Boolean);
  if(!parts.length || !PLACE_KEYS.includes(parts[0])) return;
  state.place = parts[0];
  let rest = parts.slice(1);
  state.seaView = 'map';
  if(state.place==='sea' && rest[0]==='homeisland'){ state.seaView = 'homeisland'; rest = rest.slice(1); }
  state.sheets = rest.filter(k=>SHEET_KEYS.includes(k));
  // A sheet that needs a subject (which island, which crew member) can't open from a bare link.
  if(!state.worldMap.selectedIslandId) state.sheets = state.sheets.filter(k=>k!=='island');
  if(!state.crewCustomizeKey) state.sheets = state.sheets.filter(k=>k!=='crewcard');
}

/* ---------------- Badges ---------------- */
// Dot on a nav item while something there is ready to act on. Computed
// from state, so each one clears itself once the player deals with it.
function seaHasAction(){
  if(state.worldMap.arrivalPopup || state.worldMap.activeWaypoint) return true;
  return WORLD_MAP.sections.some(sec=> sec.islands.some(i=>{
    if(!state.worldMap.visited[i.id] || i.shop || !i.orders.length || state.worldMap.bossDefeated[i.id]) return false;
    if(islandOrdersComplete(i)) return true;
    return i.orders.some(o=> !state.ordersFulfilled[o.id] && (state.shipStorage[`${o.supplyKey}_${o.tier}`]||0) >= o.qty);
  }));
}
function shipHasAction(){
  const classes = TRACKS.ship.classes;
  if(classes.every(c=>state.shipBuild[c.key])) return true;
  return classes.some(c=> !state.shipBuild[c.key] && countClassTierOnBoard('ship', c.key, 8) > 0);
}
function crewHasAction(){
  return state.recruitCandidates.length > 0 || state.unclaimedFruitIds.length > 0;
}
function unlockedWardrobeCount(){
  return ['hair','hats','outfits'].reduce((n, pool)=>{
    const category = pool==='hats' ? 'hat' : pool==='outfits' ? 'outfit' : 'hair';
    return n + AVATAR[pool].filter(o=>isAvatarOptionUnlocked(o, category)).length;
  }, 0);
}
function newWardrobePieces(){
  if(state.wardrobeSeen===null) state.wardrobeSeen = unlockedWardrobeCount();
  return unlockedWardrobeCount() > state.wardrobeSeen;
}
function shopRestocked(){ return state.shopSeenSeed !== dailySeed(); }
function navBadges(){
  return { deck:false, sea:seaHasAction(), crew:crewHasAction(), ship:shipHasAction() };
}

/* ---------------- HUD ---------------- */
// 1234 -> 1.2k, 3400000 -> 3.4M: short enough for the wanted poster.
function compactNumber(n){
  if(n>=999.5e3) return (n/1e6).toFixed(n<1e7?1:0).replace(/\.0$/,'')+'M'; // 999,500 rounds to 1M, not 1000k
  if(n>=1e3) return (n/1e3).toFixed(n<1e4?1:0).replace(/\.0$/,'')+'k';
  return String(n);
}
// Gold is always shown (and opens the Port); one more chip follows the
// current place. A currency chip appears only once it has ever been above 0.
const HUD_CHIPS = {
  gold:   {dot:'gold',   glyph:'G', label:'Gold',          value:()=>state.gold},
  renown: {dot:'renown', glyph:'R', label:'Renown',        value:()=>state.renown},
  bounty: {dot:'bounty', glyph:'$', label:'Bounty',        value:()=>state.bounty||0},
  power:  {dot:'power',  glyph:'⚔', label:'Combat power',  value:()=>state.combatPower||0},
  parts:  {dot:'ship',   glyph:'⛵', label:'Parts installed', value:()=>`${TRACKS.ship.classes.filter(c=>state.shipBuild[c.key]).length}/10`, always:true, short:'Parts'},
};
const HUD_CONTEXT = { deck:'renown', sea:'bounty', crew:'power', ship:'parts' };

function hudChip(key, onClick, badge){
  const def = HUD_CHIPS[key];
  const raw = def.value();
  const el = document.createElement(onClick ? 'button' : 'div');
  if(onClick){ el.type = 'button'; el.onclick = onClick; }
  el.className = 'currency' + (onClick ? ' currency-btn' : '');
  const shown = typeof raw==='number' ? fmt(raw) : raw;
  el.title = `${def.label}: ${shown}`;
  el.setAttribute('aria-label', `${def.label}: ${shown}${badge ? ', new stock in the Port' : ''}`);
  el.innerHTML = `<span class="dot ${def.dot}" aria-hidden="true">${def.glyph}</span><span class="val">${shown}</span><span class="chip-label">${def.short || def.label}</span>${badge ? '<span class="badge-dot" aria-hidden="true"></span>' : ''}`;
  return el;
}

function renderHeader(){
  ['renown','bounty','power'].forEach(k=>{ if(Number(HUD_CHIPS[k].value())>0) state.seenCurrency[k] = true; });
  const chips = document.getElementById('hudChips');
  chips.innerHTML = '';
  chips.appendChild(hudChip('gold', ()=>openSheet('port'), shopRestocked()));
  const ctx = HUD_CONTEXT[state.place];
  if(ctx && (HUD_CHIPS[ctx].always || state.seenCurrency[ctx])) chips.appendChild(hudChip(ctx));

  const portrait = document.getElementById('hudPortrait');
  portrait.onclick = ()=>openSheet('captain');
  portrait.classList.toggle('active', topSheet()==='captain');
  const newPieces = newWardrobePieces();
  portrait.querySelector('.badge-dot').hidden = !newPieces;
  portrait.setAttribute('aria-label', 'Captain: character, wardrobe, logbook, how to play, settings' + (newPieces ? ' (new wardrobe pieces)' : ''));
  // The Captain button is your wanted poster: your face and your bounty.
  drawPortraitOnCanvas(document.getElementById('headerAvatarCanvas'), captainAvatarChoices());
  document.getElementById('headerBounty').textContent = '$' + compactNumber(state.bounty||0);

  // An empty flag would draw as a black square — only show it once painted.
  const flagCanvas = document.getElementById('headerFlagCanvas');
  const hasFlag = state.flag.some(Boolean);
  flagCanvas.hidden = !hasFlag;
  if(hasFlag) drawFlagPreview(flagCanvas);

}

// The game is a 360-wide portrait frame (screen-flow.md section 7): 640 to
// 800 tall, drawn at the largest whole-number scale that fits the window,
// so pixel art stays crisp. Extra height goes to the scrolling middle.
const FRAME_W = 360, FRAME_MIN_H = 640, FRAME_MAX_H = 800, FRAME_MARGIN = 24;
function fitFrame(){
  const zoom = Math.max(1, Math.floor(Math.min(
    window.innerWidth / (FRAME_W + FRAME_MARGIN),
    window.innerHeight / (FRAME_MIN_H + FRAME_MARGIN))));
  const h = Math.min(FRAME_MAX_H, Math.max(FRAME_MIN_H, Math.floor(window.innerHeight / zoom) - FRAME_MARGIN));
  const root = document.documentElement.style;
  root.setProperty('--app-zoom', zoom);
  root.setProperty('--app-h', h + 'px');
}
window.addEventListener('resize', fitFrame);

function scrollScreenTop(){
  ['main','sheetRoot'].forEach(id=>{ const el = document.getElementById(id); if(el) el.scrollTop = 0; });
}

// Builds the "Captain X of the Y aboard the Z" line from whatever the
// player has named so far, falling back to the flavor default once none
// of playerName/crewName/shipName have been set.
function headerSubtitle(){
  const bits = [];
  const level = (state.bounty||0)>0 ? bountyLevel() : '';
  if(state.playerName) bits.push(`Captain ${state.playerName}${level ? ` (${level})` : ''}`);
  if(state.crewName) bits.push(`of the ${state.crewName}`);
  if(state.shipName) bits.push(`aboard the ${state.shipName}`);
  return bits.length ? bits.join(' ') : 'Merge of the Free Seas';
}

function renderBottomNav(){
  const nav = document.getElementById('bottomNav');
  const badges = navBadges();
  nav.innerHTML = '';
  NAV.filter(n=>n.kind==='place').forEach(p=>{
    const b = document.createElement('button');
    b.type = 'button';
    const active = state.place===p.key;
    b.className = 'nav-btn' + (active ? ' active' : '');
    if(active) b.setAttribute('aria-current', 'page');
    b.setAttribute('aria-label', p.label + (badges[p.key] ? ' (something is ready)' : ''));
    b.innerHTML = `<span class="nav-icon" aria-hidden="true">${p.icon}</span><span class="nav-label">${p.label}</span>${badges[p.key] ? '<span class="badge-dot" aria-hidden="true"></span>' : ''}`;
    b.onclick = ()=> goPlace(p.key);
    nav.appendChild(b);
  });
}

/* ---------------- Sheets ---------------- */
const SHEET_RENDERERS = {
  captain: ()=>renderCaptainSheet(),
  wardrobe: ()=>renderWardrobeSheet(),
  port: ()=>renderShopTab(),
  island: ()=>renderIslandSheet(),
  crewcard: ()=>renderCrewCardSheet(),
};

function sheetTitle(key){
  if(key==='wardrobe'){
    const role = TRACKS.crew.classes.find(c=>c.key===(state.crewCustomizeKey||'captain'));
    return `Wardrobe — ${role ? role.label : 'Captain'}`;
  }
  if(key==='island'){
    const island = findIslandById(state.worldMap.selectedIslandId);
    return island ? island.name : 'Island';
  }
  if(key==='crewcard'){
    const role = TRACKS.crew.classes.find(c=>c.key===state.crewCustomizeKey);
    return role ? role.label : 'Crew member';
  }
  return navLabel(key);
}

function renderSheet(){
  const root = document.getElementById('sheetRoot');
  root.innerHTML = '';
  const key = topSheet();
  root.hidden = !key;
  if(!key){ renderSheet._last = null; return; }

  const sheet = document.createElement('section');
  // Slide in only when this sheet just opened, not on every re-render.
  sheet.className = 'sheet' + (key!==renderSheet._last ? ' sheet-enter' : '');
  renderSheet._last = key;
  sheet.setAttribute('aria-label', sheetTitle(key));

  const head = document.createElement('div');
  head.className = 'sheet-head';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'sheet-back';
  const prev = state.sheets[state.sheets.length-2];
  back.textContent = prev ? `← ${sheetTitle(prev)}` : '✕ Close';
  back.onclick = closeSheet;
  head.appendChild(back);
  const title = document.createElement('h2');
  title.className = 'sheet-title';
  title.textContent = sheetTitle(key);
  head.appendChild(title);
  sheet.appendChild(head);

  const body = document.createElement('div');
  body.className = 'sheet-body';
  sheet.appendChild(body);
  root.appendChild(sheet);

  renderInto(body, SHEET_RENDERERS[key] || (()=>{}));
}

// Captain sheet: everything about you and the game itself, one tap from
// the portrait on any screen.
function renderCaptainSheet(){
  const main = screenRoot();
  main.innerHTML = '';
  const who = document.createElement('div');
  who.className = 'captain-subtitle';
  who.textContent = headerSubtitle(); // typed names, so text only
  main.appendChild(who);
  main.appendChild(renderSubtabToggle(
    [['character','Character'],['logbook','Logbook'],['info','How to Play'],['settings','Settings']],
    state.captainSection,
    (key)=>{ state.captainSection = key; renderAll(); }
  ));
  const body = document.createElement('div');
  main.appendChild(body);
  const pages = { character: renderAvatarTab, logbook: renderLogbookTab, info: renderInfoTab, settings: renderSettingsPage };
  renderInto(body, pages[state.captainSection] || renderAvatarTab);
}

function renderSettingsPage(){
  const main = screenRoot();
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';
  const section = document.createElement('div');
  section.className = 'avatar-section';
  section.innerHTML = `<div class="avatar-section-title">Saving</div>
    <div class="hb-sub">Your game saves itself after every change. ${lastSavedAt ? `Last saved at ${lastSavedAt.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}.` : 'Nothing saved yet this session.'}</div>`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'install-btn';
  btn.style.width = 'auto';
  btn.style.marginTop = '10px';
  btn.textContent = 'Save now';
  btn.onclick = ()=>{ saveGame(); renderAll(); };
  section.appendChild(btn);
  wrap.appendChild(section);
  main.appendChild(wrap);
}

/* ---------------- Shared widgets ---------------- */
// Shared labeled text input used for naming the player, crew, and ship —
// updates state directly (no renderAll) so the field never loses focus
// mid-keystroke, and just refreshes the header subtitle live.
function renderNameField(title, value, placeholder, onChange){
  const section = document.createElement('div');
  section.className = 'avatar-section';
  const label = document.createElement('div');
  label.className = 'avatar-section-title';
  label.textContent = title;
  section.appendChild(label);
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'identity-name-input';
  input.setAttribute('aria-label', title);
  input.maxLength = 30;
  input.value = value;
  input.placeholder = placeholder;
  input.oninput = (e)=>{ onChange(e.target.value); renderHeader(); scheduleSave(); };
  section.appendChild(input);
  return section;
}

// Shared sub-page toggle (Parts/Flag/Hold on Ship, the Captain sheet's
// pages). `entries` is [[key,label], ...]; onSelect(key) is called on click.
function renderSubtabToggle(entries, currentKey, onSelect){
  const toggle = document.createElement('div');
  toggle.className = 'subtab-toggle';
  entries.forEach(([key,label])=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'subtab-btn' + (currentKey===key ? ' active':'');
    if(currentKey===key) btn.setAttribute('aria-pressed', 'true');
    btn.textContent = label;
    btn.onclick = ()=> onSelect(key);
    toggle.appendChild(btn);
  });
  return toggle;
}
