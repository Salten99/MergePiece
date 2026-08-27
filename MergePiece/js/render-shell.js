/* ---------------- Rendering ---------------- */
function renderHeader(){
  document.getElementById('gold-val').textContent = fmt(state.gold);
  document.getElementById('renown-val').textContent = fmt(state.renown);
  document.getElementById('ledger-val').textContent = fmt(state.ledger);
  document.getElementById('power-val').textContent = fmt(state.combatPower||0);
  document.getElementById('bounty-val').textContent = fmt(state.bounty||0);
  const avatarCanvas = document.getElementById('headerAvatarCanvas');
  if(avatarCanvas){
    drawAvatarOnCanvas(avatarCanvas, captainAvatarChoices());
    avatarCanvas.title = 'Edit your character';
    avatarCanvas.onclick = ()=>{ state.activeTab = 'avatar'; renderAll(); };
  }
  const flagCanvas = document.getElementById('headerFlagCanvas');
  if(flagCanvas){
    drawFlagPreview(flagCanvas);
  }
  const subtitle = document.getElementById('subtitle-text');
  if(subtitle) subtitle.textContent = headerSubtitle();
  renderHeaderNav();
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
  input.maxLength = 30;
  input.value = value;
  input.placeholder = placeholder;
  input.oninput = (e)=>{ onChange(e.target.value); renderHeader(); };
  section.appendChild(input);
  return section;
}

// Character, Logbook, and World Map live as quick-access buttons up in the
// header (level with the title) instead of in the main tab bar, since
// they're reference/customization screens rather than core gameplay tabs.
function renderHeaderNav(){
  const nav = document.getElementById('headerNav');
  if(!nav) return;
  const defs = [
    {key:'logbook', label:'Logbook'},
    {key:'worldmap', label:'World Map'},
    {key:'info', label:'How to Play'},
  ];
  nav.innerHTML = '';
  defs.forEach(d=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'header-nav-btn' + (state.activeTab===d.key ? ' active':'');
    b.textContent = d.label;
    b.onclick = ()=>{ state.activeTab = d.key; renderAll(); };
    nav.appendChild(b);
  });

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'header-nav-btn header-save-btn';
  saveBtn.textContent = '💾 Save';
  saveBtn.onclick = saveGame;
  nav.appendChild(saveBtn);
}

function renderTabs(){
  const tabs = document.getElementById('tabs');
  // Fleet and Home Island are deliberately held back for now — they're
  // meant to unlock later in the game, via a raids/treasure-hunts mechanic
  // that hasn't been designed yet, so they're statically locked rather
  // than gated on a guessed condition. The Fleet roster still accumulates
  // in the background as ships get built, so nothing earned is lost once
  // Fleet does unlock.
  const defs = [
    {key:'merge', label:'Merge Deck'},
    {key:'crew', label:'Crew'},
    {key:'ship', label:'Ship'},
    {key:'shop', label:'Shop'},
    {key:'fleet', label:'Fleet', locked:true},
    {key:'homeisland', label:'Home Island', locked:true},
    {key:'galley', label:'Galley', locked:!state.galleyUnlocked},
  ];
  tabs.innerHTML = '';
  defs.forEach(d=>{
    const b = document.createElement('button');
    b.className = 'tab-btn' + (state.activeTab===d.key ? ' active':'');
    b.textContent = d.label;
    if(d.locked){
      b.disabled = true;
      const lock = document.createElement('span');
      lock.className='tab-lock'; lock.textContent='🔒';
      b.appendChild(lock);
    } else {
      b.onclick = ()=>{ state.activeTab = d.key; state.selected=null; renderAll(); };
    }
    tabs.appendChild(b);
  });
}

// Character, Logbook, and World Map are reached via header buttons rather
// than the tab bar, so each of those screens gets one of these at the top
// to get back to the main gameplay tabs.
// Shared sub-page toggle (e.g. View/Edit on Character, Parts/Flag on Ship).
// `entries` is [[key,label], ...]; onSelect(key) is called on click.
function renderSubtabToggle(entries, currentKey, onSelect){
  const toggle = document.createElement('div');
  toggle.className = 'subtab-toggle';
  entries.forEach(([key,label])=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'subtab-btn' + (currentKey===key ? ' active':'');
    btn.textContent = label;
    btn.onclick = ()=> onSelect(key);
    toggle.appendChild(btn);
  });
  return toggle;
}

function backToMainButton(){
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'install-btn back-to-main-btn';
  btn.textContent = '← Back to Merge Deck';
  btn.onclick = ()=>{ state.activeTab = 'merge'; renderAll(); };
  return btn;
}

