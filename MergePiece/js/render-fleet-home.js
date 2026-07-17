function renderFleet(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';
  const head = document.createElement('div');
  head.innerHTML = `<div class="hb-title">⛵ Your Fleet</div>
    <div class="hb-sub">${state.fleet.length} ship${state.fleet.length===1?'':'s'} launched. Finish all 10 parts on the Ship tab to add another.</div>`;
  wrap.appendChild(head);

  if(state.fleet.length===0){
    const empty = document.createElement('div');
    empty.className = 'galley-empty';
    empty.innerHTML = `<div class="big">No ships yet</div>
      <div>Merge Ship parts to Legendary on the Merge Deck, install all 10 on the Ship tab, then launch your first vessel.</div>`;
    wrap.appendChild(empty);
  } else {
    const grid = document.createElement('div');
    grid.className = 'hb-grid';
    state.fleet.forEach(ship=>{
      const card = document.createElement('div');
      card.className = 'hb-card filled';

      const input = document.createElement('input');
      input.className = 'fleet-name-input';
      input.value = ship.name;
      input.oninput = (e)=>{ ship.name = e.target.value; };
      card.appendChild(input);

      const select = document.createElement('select');
      select.className = 'fleet-captain-select';
      const noneOpt = document.createElement('option');
      noneOpt.value = ''; noneOpt.textContent = 'No captain assigned';
      select.appendChild(noneOpt);
      TRACKS.crew.classes.forEach(c=>{
        const best = bestEverTier('crew', c.key);
        if(best>0){
          const opt = document.createElement('option');
          opt.value = c.key;
          opt.textContent = tierName('crew', c.key, best);
          if(ship.captain===c.key) opt.selected = true;
          select.appendChild(opt);
        }
      });
      select.onchange = (e)=>{ ship.captain = e.target.value || null; };
      card.appendChild(select);

      grid.appendChild(card);
    });
    wrap.appendChild(grid);
  }

  main.appendChild(wrap);
}

function renderHomeIsland(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'homebase-wrap';

  const unlockedNodes = MAP_NODES.filter(n=>state.mapUnlocked[n.id]);
  const plotSec = document.createElement('div');
  plotSec.innerHTML = `<div class="hb-title">🏝️ Home Island</div>
    <div class="hb-sub">${unlockedNodes.length} of ${MAP_NODES.length} landmarks built.</div>`;
  const plot = document.createElement('div');
  plot.className = 'island-plot';
  if(unlockedNodes.length===0){
    plot.innerHTML = `<div class="island-empty">Bare sand and driftwood. Unlock your first landmark below.</div>`;
  } else {
    unlockedNodes.forEach((n,i)=>{
      const mark = document.createElement('div');
      mark.className = 'island-mark';
      mark.style.left = `${(i*37 + 14) % 80 + 8}%`;
      mark.style.top = `${(i*53 + 22) % 62 + 14}%`;
      mark.innerHTML = `<span class="island-mark-dot"></span><span class="island-mark-label">${n.name}</span>`;
      plot.appendChild(mark);
    });
  }
  plotSec.appendChild(plot);
  wrap.appendChild(plotSec);

  const pathSec = document.createElement('div');
  pathSec.innerHTML = `<div class="hb-title">Chart the Sea</div>
    <div class="hb-sub">Click a seal to unlock. Some landmarks need an unrevealed Island — reach Legendary (Tier 8) on any Merge Deck class to earn one. You're holding ${state.islandsReady} right now.</div>`;
  const path = document.createElement('div');
  path.className = 'map-path';

  MAP_NODES.forEach(node=>{
    const unlocked = !!state.mapUnlocked[node.id];
    const affordable = !node.needsIsland || state.islandsReady>0;
    const row = document.createElement('div');
    row.className='node-row';

    const seal = document.createElement('div');
    seal.className = 'node-seal ' + (unlocked ? 'unlocked' : (affordable ? 'available':'locked'));
    seal.textContent = unlocked ? '✓' : (affordable ? '!' : '🔒');
    if(!unlocked){
      seal.onclick = ()=> tryUnlockNode(node);
    }
    row.appendChild(seal);

    const info = document.createElement('div');
    info.className='node-info';
    info.innerHTML = `<div class="node-name">${node.name}</div>
      <div class="node-req">${unlocked? 'Unlocked' : (node.needsIsland? 'Needs 1 unrevealed Island':'Ready to chart')}</div>
      <div class="node-flavor">${node.flavor}</div>`;
    row.appendChild(info);

    path.appendChild(row);
  });

  pathSec.appendChild(path);
  wrap.appendChild(pathSec);

  main.appendChild(wrap);
}

function renderGalley(){
  const main = document.getElementById('main');
  main.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className='galley-empty';
  wrap.innerHTML = `<div class="big">🍲 The Galley</div>
    <div>Unlocked via the Home Island! A full recipe-merge board (crew morale buffs) would live here —<br>this prototype stops at "unlocked" to prove the island → mechanic hook.</div>`;
  main.appendChild(wrap);
}

