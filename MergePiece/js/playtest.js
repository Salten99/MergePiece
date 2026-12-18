/* ============================================================
   PLAYTEST MODE (game-dev council, 2026-12-11)
   ------------------------------------------------------------
   The question to answer: is merging to fill Orders fun for 30
   minutes? This logs a session so the answer is numbers, not a
   feeling, and checks them against a pass line written down BEFORE
   playing.

   Turn on:  mergepiece_prototype.html?playtest
   Turn off: mergepiece_prototype.html?playtest=off
   (it stays on between visits until turned off)

   It wraps a few existing actions (spawn, attemptMerge, storeSupply,
   cashInTile, fulfillOrder, fightIslandBoss) without changing them,
   and keeps its log in its own localStorage key, separate from the
   save. Load after actions.js and before init.js.
   ============================================================ */
const PLAYTEST_FLAG_KEY = 'mergepiece_playtest_on';
const PLAYTEST_LOG_KEY = 'mergepiece_playtest_log';
const PLAYTEST_CHECK_AT_MS = 30*60*1000;

(function(){
  const params = new URLSearchParams(location.search);
  if(params.has('playtest')){
    if(params.get('playtest')==='off') localStorage.removeItem(PLAYTEST_FLAG_KEY);
    else localStorage.setItem(PLAYTEST_FLAG_KEY, '1');
  }
  if(localStorage.getItem(PLAYTEST_FLAG_KEY)!=='1') return;

  /* ---------- log + clock ---------- */
  // The clock counts only time the page is visible, so a phone put down
  // mid-session doesn't count as a slow order.
  const freshLog = ()=>({
    version: 1,
    started: false,
    startedAt: null,
    activeMs: 0,
    passLine: { orderEveryMin: 3, maxJamsPer30: 2 },
    answers: { wantMoreAt30: null, outsidersReachedBoss: 0 },
    checkPrompted: false,
    events: [],
  });
  let log;
  try{ log = Object.assign(freshLog(), JSON.parse(localStorage.getItem(PLAYTEST_LOG_KEY)) || {}); }
  catch(e){ log = freshLog(); }
  let resumedAt = null;
  const persist = ()=>{ try{ localStorage.setItem(PLAYTEST_LOG_KEY, JSON.stringify(log)); }catch(e){} };
  const now = ()=> log.activeMs + (resumedAt!==null ? performance.now()-resumedAt : 0);
  const pause = ()=>{ if(resumedAt!==null){ log.activeMs = now(); resumedAt = null; persist(); } };
  const resume = ()=>{ if(log.started && resumedAt===null && document.visibilityState==='visible') resumedAt = performance.now(); };
  document.addEventListener('visibilitychange', ()=>{ document.visibilityState==='hidden' ? pause() : resume(); });
  window.addEventListener('pagehide', pause);

  const record = (type, data)=>{
    if(!log.started) return;
    log.events.push(Object.assign({ t: Math.round(now()), type }, data||{}));
    persist();
    updatePill();
  };

  /* ---------- wrap the game's actions ---------- */
  const boardFull = ()=> emptySlots().length===0;
  // The save loads after this file (init.js), so read the board once it has.
  let wasFull = false;
  setTimeout(()=>{ wasFull = boardFull(); }, 0);
  const noteJam = ()=>{
    const full = boardFull();
    if(full && !wasFull) record('jam');
    wasFull = full;
  };
  const wrap = (name, fn)=>{
    const original = window[name];
    if(typeof original!=='function') return;
    window[name] = function(...args){ return fn(original, args); };
  };

  wrap('spawn', (orig, [track])=>{
    if(boardFull()){ record('blocked_spawn', { track }); return orig(track); }
    const r = orig(track);
    record('spawn', { track });
    noteJam();
    return r;
  });
  wrap('attemptMerge', (orig, [i1, i2])=>{
    const item = state.board[i1];
    const r = orig(i1, i2);
    if(item) record('merge', { track: item.track, cls: item.classKey, tier: item.tier+1 });
    noteJam();
    return r;
  });
  wrap('storeSupply', (orig, [classKey, tier])=>{
    const r = orig(classKey, tier);
    record('stow', { cls: classKey, tier });
    noteJam();
    return r;
  });
  wrap('cashInTile', (orig, [idx])=>{
    const item = state.board[idx];
    const r = orig(idx);
    if(item) record('cash_in', { track: item.track, cls: item.classKey });
    noteJam();
    return r;
  });
  wrap('fulfillOrder', (orig, [island, order])=>{
    const before = !!state.ordersFulfilled[order.id];
    const r = orig(island, order);
    if(!before && state.ordersFulfilled[order.id]){
      record('order', { island: island.name, what: `${order.qty}× ${classRankLabel('supplies', order.supplyKey, order.tier)}`, points: order.points });
    }
    return r;
  });
  wrap('fightIslandBoss', (orig, [island])=>{
    const before = !!state.worldMap.bossDefeated[island.id];
    const r = orig(island);
    if(!before && islandOrdersComplete(island)){
      record('boss', { island: island.name, won: !!state.worldMap.bossDefeated[island.id] });
    }
    return r;
  });

  /* ---------- numbers ---------- */
  const mmss = (ms)=>{ const s = Math.floor(ms/1000); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };
  function summary(){
    const ev = log.events;
    const total = now();
    const orders = ev.filter(e=>e.type==='order');
    // Gaps: start → 1st order, then order → order, then last order → now
    // (an order that never comes is the worst gap of all).
    const marks = [0, ...orders.map(o=>o.t), total];
    const gaps = [];
    for(let i=1;i<marks.length;i++) gaps.push(marks[i]-marks[i-1]);
    const filledGaps = gaps.slice(0, orders.length);
    const jams = ev.filter(e=>e.type==='jam').length;
    const per30 = total>0 ? jams * PLAYTEST_CHECK_AT_MS / Math.max(total, PLAYTEST_CHECK_AT_MS) : 0;
    const bosses = ev.filter(e=>e.type==='boss');
    return {
      total, orders, gaps,
      avgGap: filledGaps.length ? filledGaps.reduce((a,b)=>a+b,0)/filledGaps.length : null,
      longestGap: gaps.length ? Math.max(...gaps) : 0,
      jams, jamsPer30: per30,
      blocked: ev.filter(e=>e.type==='blocked_spawn').length,
      merges: ev.filter(e=>e.type==='merge').length,
      spawns: ev.filter(e=>e.type==='spawn').length,
      bored: ev.filter(e=>e.type==='bored'),
      bossWins: bosses.filter(b=>b.won).length,
      bossLosses: bosses.filter(b=>!b.won).length,
    };
  }
  // Pass/fail against the pass line. A line with too little data yet is
  // "not yet" rather than a pass.
  function verdicts(s){
    const p = log.passLine;
    const limit = p.orderEveryMin*60000;
    const pacing = s.orders.length===0
      ? (s.total > limit ? false : null)
      : s.longestGap <= limit;
    return [
      { label: `An order filled at least every ${p.orderEveryMin} min`, ok: pacing,
        detail: s.orders.length ? `longest wait ${mmss(s.longestGap)}, average ${mmss(s.avgGap)}` : `no order yet after ${mmss(s.total)}` },
      { label: `Board jams no more than ${p.maxJamsPer30} per 30 min`, ok: s.total < 5*60000 && s.jams===0 ? null : s.jamsPer30 <= p.maxJamsPer30,
        detail: `${s.jams} jam${s.jams===1?'':'s'} in ${mmss(s.total)}` },
      { label: 'Still want to keep playing at 30 min', ok: log.answers.wantMoreAt30,
        detail: s.total < PLAYTEST_CHECK_AT_MS ? `asked at 30:00 (now ${mmss(s.total)})` : 'your answer below' },
      { label: '3 outside players reach the first boss unaided', ok: log.answers.outsidersReachedBoss>=3 ? true : null,
        detail: `${log.answers.outsidersReachedBoss}/3 so far` },
    ];
  }

  /* ---------- UI ---------- */
  const style = document.createElement('style');
  style.textContent = `
  .pt-pill{position:absolute; top:var(--pt-top, 60px); left:50%; transform:translateX(-50%); z-index:20; display:flex; gap:4px; align-items:center;
    font:700 11px/1 'JetBrains Mono',monospace; color:var(--parchment); white-space:nowrap;}
  .pt-pill button{height:22px; border-radius:11px; border:1px solid rgba(232,199,126,0.45); background:rgba(20,12,6,0.85);
    color:var(--gold-light); font:inherit; padding:0 9px; cursor:pointer;}
  .pt-pill .pt-rec::before{content:''; display:inline-block; width:6px; height:6px; border-radius:50%; background:#e0574a; margin-right:5px; vertical-align:1px;}
  .pt-pill .pt-bored.flash{background:var(--gold); color:#20140a;}
  .pt-panel{position:absolute; inset:0; z-index:30; background:#1c120a; color:var(--parchment); overflow-y:auto;
    padding:12px 14px 16px; font:13px/1.45 system-ui,sans-serif; scrollbar-width:none;}
  .pt-panel h2{font:700 16px/1.2 'Fraunces',serif; margin:2px 0 8px; color:var(--gold-light);}
  .pt-panel h3{font:700 13px/1.2 system-ui,sans-serif; margin:14px 0 6px; color:var(--gold-light);}
  .pt-panel p{margin:0 0 8px; color:#d8ccb0;}
  .pt-panel label{display:flex; align-items:center; gap:6px; margin:6px 0;}
  .pt-panel input[type=number]{width:52px; font:inherit; padding:4px 6px; border-radius:6px; border:1px solid rgba(232,199,126,0.4); background:rgba(0,0,0,0.3); color:var(--parchment);}
  .pt-row{display:flex; gap:6px; flex-wrap:wrap; margin-top:10px;}
  .pt-row button, .pt-yn button{min-height:44px; flex:1; border-radius:8px; border:1px solid rgba(232,199,126,0.4); background:rgba(232,199,126,0.12);
    color:var(--gold-light); font:700 13px/1.2 system-ui,sans-serif; cursor:pointer; padding:0 10px;}
  .pt-row button.primary{background:var(--gold); color:#20140a;}
  .pt-yn{display:flex; gap:6px;} .pt-yn button{min-height:36px;} .pt-yn button.on{background:var(--gold); color:#20140a;}
  .pt-line{display:grid; grid-template-columns:20px 1fr; gap:4px 6px; padding:6px 0; border-bottom:1px solid rgba(232,199,126,0.15);}
  .pt-line small{grid-column:2; color:#b9ad92;}
  .pt-stats{display:grid; grid-template-columns:1fr 1fr; gap:4px 12px;}
  .pt-stats b{color:var(--gold-light);}
  .pt-table{width:100%; border-collapse:collapse; font-size:11px;} .pt-table td, .pt-table th{padding:3px 4px; border-bottom:1px solid rgba(232,199,126,0.12); text-align:left;}
  `;
  document.head.appendChild(style);

  const app = document.querySelector('.app');
  const pill = document.createElement('div');
  pill.className = 'pt-pill';
  pill.innerHTML = `<button type="button" class="pt-rec" aria-label="Playtest log"></button><button type="button" class="pt-bored" title="Tap whenever you're bored or waiting">😴 Bored</button>`;
  app.appendChild(pill);
  // Sit on the rope divider between the HUD and the place, clear of the chips.
  const rope = app.querySelector('.rope-divider');
  if(rope) pill.style.setProperty('--pt-top', `${rope.offsetTop + rope.offsetHeight/2 - 11}px`);
  const recBtn = pill.querySelector('.pt-rec');
  const boredBtn = pill.querySelector('.pt-bored');
  recBtn.onclick = ()=> openPanel();
  boredBtn.onclick = ()=>{
    record('bored');
    boredBtn.classList.add('flash');
    setTimeout(()=>boredBtn.classList.remove('flash'), 400);
  };

  function updatePill(){
    if(!log.started){ recBtn.textContent = 'Playtest: set up'; boredBtn.hidden = true; return; }
    boredBtn.hidden = false;
    const orders = log.events.filter(e=>e.type==='order').length;
    recBtn.textContent = `${mmss(now())} · ${orders} order${orders===1?'':'s'}`;
  }
  setInterval(()=>{
    updatePill();
    if(log.started && !log.checkPrompted && now() >= PLAYTEST_CHECK_AT_MS){
      log.checkPrompted = true; persist();
      openPanel();
    }
  }, 1000);

  let panel = null;
  function closePanel(){ if(panel){ panel.remove(); panel = null; } }
  function openPanel(){
    closePanel();
    panel = document.createElement('div');
    panel.className = 'pt-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Playtest');
    app.appendChild(panel);
    log.started ? renderReport() : renderSetup();
  }

  // Step 1: write the pass line before playing.
  function renderSetup(){
    const p = log.passLine;
    panel.innerHTML = `
      <h2>Playtest: write the pass line first</h2>
      <p>Decide now what "fun enough" means, so the result can fail. Then play about 30 minutes. Tap 😴 Bored whenever you're waiting or bored.</p>
      <label>An order filled at least every <input type="number" min="1" max="30" step="1" id="ptOrder" value="${p.orderEveryMin}"> min</label>
      <label>Board jams at most <input type="number" min="0" max="20" step="1" id="ptJams" value="${p.maxJamsPer30}"> per 30 min</label>
      <p>Also checked: you still want to keep playing at 30 min, and 3 outside players reach the first boss without help.</p>
      <label><input type="checkbox" id="ptFresh"> Start from a new game (your current save is backed up first)</label>
      <div class="pt-row"><button type="button" id="ptCancel">Not now</button><button type="button" class="primary" id="ptStart">Start the clock</button></div>`;
    panel.querySelector('#ptCancel').onclick = closePanel;
    panel.querySelector('#ptStart').onclick = ()=>{
      log.passLine.orderEveryMin = Math.max(1, Number(panel.querySelector('#ptOrder').value) || 3);
      log.passLine.maxJamsPer30 = Math.max(0, Number(panel.querySelector('#ptJams').value) || 0);
      log.started = true;
      log.startedAt = new Date().toISOString();
      log.activeMs = 0;
      log.events = [];
      persist();
      if(panel.querySelector('#ptFresh').checked){
        const saved = localStorage.getItem(SAVE_KEY);
        // Keep only the newest backup, so restarts don't fill the storage quota.
        Object.keys(localStorage).filter(k=>k.startsWith(`${SAVE_KEY}_backup_`)).forEach(k=>localStorage.removeItem(k));
        if(saved) localStorage.setItem(`${SAVE_KEY}_backup_${Date.now()}`, saved);
        autosaveEnabled = false; // stop the page-hide save from writing the old game back
        clearTimeout(saveTimer); // and a pending autosave too
        localStorage.removeItem(SAVE_KEY);
        location.reload();
        return;
      }
      resume();
      closePanel();
      updatePill();
    };
  }

  // Step 2: the report, live while playing.
  function renderReport(){
    const s = summary();
    const v = verdicts(s);
    const mark = (ok)=> ok===true ? '✅' : ok===false ? '❌' : '⏳';
    const yn = log.answers.wantMoreAt30;
    panel.innerHTML = `
      <h2>Playtest · ${mmss(s.total)}</h2>
      <h3>Pass line</h3>
      ${v.map(x=>`<div class="pt-line"><span>${mark(x.ok)}</span><span>${x.label}</span><small>${x.detail}</small></div>`).join('')}
      <h3>Do you still want to keep playing?</h3>
      <div class="pt-yn"><button type="button" data-yn="yes" class="${yn===true?'on':''}">Yes</button><button type="button" data-yn="no" class="${yn===false?'on':''}">No</button></div>
      <label>Outside players who reached the first boss unaided <input type="number" min="0" max="20" id="ptOutside" value="${log.answers.outsidersReachedBoss}"></label>
      <h3>Session</h3>
      <div class="pt-stats">
        <span>Orders filled <b>${s.orders.length}</b></span><span>Bored taps <b>${s.bored.length}</b></span>
        <span>Merges <b>${s.merges}</b></span><span>Spawns <b>${s.spawns}</b></span>
        <span>Board jams <b>${s.jams}</b></span><span>Blocked spawns <b>${s.blocked}</b></span>
        <span>Bosses won <b>${s.bossWins}</b></span><span>Bosses lost <b>${s.bossLosses}</b></span>
      </div>
      <h3>Orders</h3>
      ${s.orders.length ? `<table class="pt-table"><tr><th>At</th><th>Wait</th><th>Order</th><th>Island</th></tr>
        ${s.orders.map((o,i)=>`<tr><td>${mmss(o.t)}</td><td>${mmss(s.gaps[i])}</td><td>${o.what}</td><td>${o.island}</td></tr>`).join('')}
        <tr><td>now</td><td>${mmss(s.gaps[s.gaps.length-1])}</td><td colspan="2"><em>since the last order</em></td></tr></table>`
        : '<p>No orders filled yet.</p>'}
      ${s.bored.length ? `<h3>Bored at</h3><p>${s.bored.map(b=>mmss(b.t)).join(', ')}</p>` : ''}
      <div class="pt-row"><button type="button" id="ptCopy">Copy log</button><button type="button" id="ptSave">Download</button></div>
      <div class="pt-row"><button type="button" id="ptReset">New session</button><button type="button" class="primary" id="ptClose">Keep playing</button></div>`;
    panel.querySelectorAll('[data-yn]').forEach(b=> b.onclick = ()=>{
      log.answers.wantMoreAt30 = b.dataset.yn==='yes';
      persist(); renderReport();
    });
    panel.querySelector('#ptOutside').onchange = (e)=>{
      log.answers.outsidersReachedBoss = Math.max(0, Number(e.target.value)||0);
      persist(); renderReport();
    };
    panel.querySelector('#ptCopy').onclick = ()=>{
      navigator.clipboard.writeText(reportText()).then(()=>toast('Playtest log copied.'), ()=>toast('Copy failed: use Download instead.'));
    };
    panel.querySelector('#ptSave').onclick = ()=>{
      const blob = new Blob([JSON.stringify(Object.assign({}, log, { activeMs: Math.round(now()) }), null, 2)], { type:'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `playtest-${(log.startedAt||'').slice(0,16).replace(/[:T]/g,'-')}.json`;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
    };
    panel.querySelector('#ptReset').onclick = ()=>{
      if(!confirm('Start a new playtest session? This clears the current log (your game save is kept).')) return;
      pause();
      const passLine = log.passLine;
      log = freshLog();
      log.passLine = passLine;
      persist();
      updatePill();
      renderSetup();
    };
    panel.querySelector('#ptClose').onclick = closePanel;
  }

  function reportText(){
    const s = summary();
    const v = verdicts(s);
    const lines = [
      `Merge Piece playtest, started ${log.startedAt}, ${mmss(s.total)} played`,
      '',
      ...v.map(x=>`${x.ok===true?'PASS':x.ok===false?'FAIL':'----'}  ${x.label} (${x.detail})`),
      '',
      `Orders ${s.orders.length} · merges ${s.merges} · spawns ${s.spawns} · jams ${s.jams} · blocked spawns ${s.blocked} · bored ${s.bored.length} · bosses ${s.bossWins} won / ${s.bossLosses} lost`,
      '',
      ...s.orders.map((o,i)=>`${mmss(o.t)}  waited ${mmss(s.gaps[i])}  ${o.what}  (${o.island})`),
      s.bored.length ? `\nBored at: ${s.bored.map(b=>mmss(b.t)).join(', ')}` : '',
    ];
    return lines.join('\n');
  }

  resume();
  updatePill();
  if(!log.started) openPanel();

  // For tests.html and the console.
  window.playtest = { summary, verdicts, reportText, get log(){ return log; } };
})();
