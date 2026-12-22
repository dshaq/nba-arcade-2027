window.WD_VER = 13;   // app.js reloads NEXT pages running older draft code
/* ════════════════════════════════════════════════════════════════════════════
   WINTER RUN DRAFT · the REAL draft (Dec 20 launch)
   Lives in the league at leagueState.drafts['2'] and is written ONLY through the database's atomic
   league_apply (ops), never by saving the whole league:
     participants : [manager ids]      the Commissioner's confirmed list
     order        : [manager ids]      drawn at random from participants (round 1 order; snake after that)
     rounds 13 · secs 120 · startAt ISO · paused · resumeAt ISO
     picks        : { "1": {mid,pid,ts,auto,by}, "2": … }   pick N is written with ifMissing, so two
                    phones can never both take the same pick
     auto         : { [mid]: true }   Auto Draft on for that team (any open phone makes the pick)
   The Winter picks stay apart from the Fall rosters; they become the rosters when the Winter Run
   starts (Dec 28). schedule['2'] is built from the drawn order.
   Before the order is drawn, the Draft page keeps the practice (mock) draft.
   ════════════════════════════════════════════════════════════════════════════ */
const WD = {D:null, busy:false, tried:{}, lastPull:0, pulling:false, arm:0, seenPick:-1};
const WD_START_DEFAULT = '2026-12-20T20:00:00-05:00';
const wdLS = () => (typeof LIVE!=='undefined' && LIVE.on && LIVE.E('leagueState')) || {};
const wdRaw = () => ((WD.row&&(WD.row.order||[]).length) ? WD.row : null) || (wdLS().drafts||{})['2'] || WD.row || null;   // WD.row = the draft's own row, once read
const wdStart = D => Date.parse((D&&D.startAt)||WD_START_DEFAULT);
const wdMgr = id => (wdLS().managers||[]).find(m=>String(m.id)===String(id)) || {};
const wdTeamName = id => { const m=wdMgr(id); return m.team_name||m.display_name||('Team '+id); };
function wdName(pid){
  if(!WD.nm || WD.nmN!==(LIVE.pid?.size||0)){ WD.nm=new Map([...(LIVE.pid||new Map())].map(([n,p])=>[String(p),n])); WD.nmN=LIVE.pid?.size||0; }
  return WD.nm.get(String(pid)) || (LIVE.E && LIVE.E(`getPlayer(${Number(pid)})?.name`)) || ('#'+pid);
}
/* Dec 20: phones' clocks disagree (one ran ~40s fast), which stretched turns. Use the database's clock. */
const wdNow = () => Date.now() + (WD.skew||0);
const wdIso = () => new Date(wdNow()).toISOString();
async function wdSyncClock(){
  if(WD.clockBusy || WD.clockOk) return; WD.clockBusy=true;
  try{ const db=LIVE.E('db'); if(!db || !DR.real) return; const t1=Date.now();
    const {data,error}=await db.rpc('league_apply',{p_id:wdRow(), p_ops:[]}); const t2=Date.now();
    if(!error && data){ const srv=Date.parse(data); if(srv){ WD.skew=srv-(t1+t2)/2; WD.clockOk=true; console.log('[wdraft] clock offset', Math.round(WD.skew),'ms'); } }
  }catch(e){} finally{ WD.clockBusy=false; }
}
const wdTimeout=(p,ms,what)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(new Error(what+' timed out')),ms))]);
/* Dec 20 8pm: the draft lives in its OWN small row (<league>:wdraft2). The main league row is ~600 KB and busy
   with everyone's stat saves, so picks there timed out. drafts.2.* ops go to the small row; anything else (the
   Winter schedule) still goes to the main row. The Dec 28 handover reads the picks from this row. */
const wdRow = () => LIVE.E('LEAGUE_KEY')+':wdraft2';
async function wdApply(id, ops){
  const db=LIVE.E('db'); if(!db) throw new Error('not connected');
  const {error}=await wdTimeout(db.rpc('league_apply',{p_id:id, p_ops:ops}),25000,'save');
  if(error) throw new Error(error.message||String(error));
}
async function wdOps(ops){
  const dr=ops.filter(o=>o.path[0]==='drafts'&&String(o.path[1])==='2').map(o=>({...o, path:o.path.slice(2)}));
  const main=ops.filter(o=>!(o.path[0]==='drafts'&&String(o.path[1])==='2'));
  if(dr.length){ await wdEnsureRow(); await wdApply(wdRow(), dr); }
  if(main.length) await wdApply(LIVE.E('LEAGUE_KEY'), main);
}
let wdBumped=false;
async function wdBumpBuild(){
  if(wdBumped) return; wdBumped=true;
  try{ if(!LIVE.W.bbIsComm()) return; const b=LIVE.E('APP_BUILD'); await wdApply(LIVE.E('LEAGUE_KEY'), [{op:'set', path:['minBuild'], value:b}]); }catch(e){ console.warn('[wdraft] build bump', e); }
}
async function wdReadRow(){
  const db=LIVE.E('db');
  const {data,error}=await wdTimeout(db.from('leagues').select('state,updated_at').eq('id',wdRow()).maybeSingle(),15000,'read');
  if(error) throw new Error(error.message||String(error));
  if(!data) return null;
  let st=data.state; try{ if(typeof st==='string') st=JSON.parse(st); if(typeof st==='string') st=JSON.parse(st); }catch(e){ st={}; }
  return {state:st||{}, ts:data.updated_at};
}
async function wdEnsureRow(){
  if(WD.rowOk) return;
  const r=await wdReadRow(); if(r){ WD.rowOk=true; return; }
  // first time: copy what's in the main league (list, order, start) and give pick 1 a fresh clock
  const base=JSON.parse(JSON.stringify(wdRaw()||{})); base.resumeAt=wdIso();
  const db=LIVE.E('db');
  const {error}=await wdTimeout(db.from('leagues').upsert({id:wdRow(), state:JSON.stringify(base)},{onConflict:'id', ignoreDuplicates:true}),15000,'create');
  if(error) throw new Error(error.message||String(error));
  WD.rowOk=true;
}
async function wdPull(){
  if(WD.pulling) return WD.pulling;
  // Dec 20 8pm: read the draft straight from the database (the app's merged pull queues behind every
  // other save and fell behind during the draft). Cheap check of updated_at first; full read only on change.
  WD.pulling=(async()=>{ try{
      if(WD.rowOk || (wdRaw()?.order||[]).length){
        const {data}=await wdTimeout(LIVE.E('db').from('leagues').select('updated_at').eq('id',wdRow()).maybeSingle(),10000,'check');
        if(data && data.updated_at===WD.ts) return;
      }
      await wdFresh();
    }catch(e){ console.warn('[wdraft] pull',e); } wdBuild(); })().finally(()=>{ WD.pulling=false; });
  return WD.pulling;
}

/* Dec 20: read the Winter draft straight from the database (a merged pull could miss it) */
async function wdFresh(){
  const ls=LIVE.E('leagueState'); ls.drafts=ls.drafts||{}; ls.schedule=ls.schedule||{};
  let r=await wdReadRow();
  if(!r && (wdRaw()?.order||[]).length){ await wdEnsureRow(); r=await wdReadRow(); }
  if(r && !(r.state.order||[]).length){
    // the small row was started empty: fill it from the main league's copy (first write wins per key)
    let m=(ls.drafts||{})['2'];
    if(!(m&&(m.order||[]).length)){ const mm=await wdTimeout(LIVE.W.fetchRemoteLeagueStateWithTs(),25000,'read'); m=mm&&mm.state&&(mm.state.drafts||{})['2']; if(mm&&mm.state&&mm.state.schedule&&mm.state.schedule['2']) ls.schedule['2']=mm.state.schedule['2']; if(m) ls.drafts['2']=m; }
    if(m&&(m.order||[]).length){
      const ops=['participants','order','rounds','secs','startAt'].filter(k=>m[k]!=null).map(k=>({op:'set', path:[k], value:m[k], ifMissing:true}));
      ops.push({op:'set', path:['resumeAt'], value:wdIso(), ifMissing:true});
      await wdApply(wdRow(), ops); r=await wdReadRow();
    }
  }
  if(r){ WD.row=r.state; WD.ts=r.ts; }
  else { const m=await wdTimeout(LIVE.W.fetchRemoteLeagueStateWithTs(),25000,'read'); const st=m&&m.state;
    if(st&&st.drafts&&st.drafts['2']) ls.drafts['2']=st.drafts['2']; if(st&&st.schedule&&st.schedule['2']) ls.schedule['2']=st.schedule['2']; }
  wdBuild(); return ls.drafts['2']||{};
}
/* league state → the shape the Draft page already draws (DR.mock), with you as team 0 */
function wdBuild(){
  const D=wdRaw(); WD.D=D;
  if(!D || !(D.order||[]).length){ if(DR.real){ DR.real=false; DR.mock=null; DR.teams=null; } return; }
  const me=String(LIVE.mid), ids=D.order.map(String), inIt=ids.includes(me);
  const tids=[inIt?me:'__none', ...ids.filter(x=>x!==me)];
  DR.teams=tids.map(id=>{ if(id==='__none') return {team:'(watching)', m:'', mid:'', none:true};
    const t=TEAMS.find(x=>x.mid===id), m=wdMgr(id);
    return {m:(m.display_name||'?'), team:wdTeamName(id), me:id===me, mid:id, ch:t?.ch || BB.ORDER[Number(id)%BB.ORDER.length]}; });
  const ix=id=>tids.indexOf(String(id)), order=ids.map(ix), rounds=D.rounds||DRAFT_ROUNDS, n=order.length;
  const seq=[]; for(let r=0;r<rounds;r++) seq.push(...(r%2?[...order].reverse():order));
  const P0=D.picks||{}, picks=[]; let at=0;
  while(at<seq.length && P0[at+1]){ const x=P0[at+1]; picks.push({n:wdName(x.pid), pid:x.pid, team:ix(x.mid), mid:String(x.mid), auto:!!x.auto, rd:Math.floor(at/n)+1, ts:x.ts}); at++; }
  const prev = at ? Date.parse(picks[at-1].ts)||0 : 0;
  WD.seen=WD.seen||{}; if(WD.seen[at]==null) WD.seen[at]=wdNow();
  // a pick stamped by a phone whose clock runs fast lands "in the future": never start the clock later than when we saw it
  const t0 = Math.min(Math.max(prev, wdStart(D), D.resumeAt?Date.parse(D.resumeAt)||0:0), WD.seen[at]);
  if(!DR.real){ clearInterval(DR.iv); DR.iv=null; }   // stop any practice draft's CPU clock
  DR.real=true; DR.inIt=inIt; DR.mock={order, seq, picks, at, t0, real:true};
  if(at>=seq.length && inIt) S.winter={picks:picks.filter(x=>x.team===0).map(x=>x.n), at:Date.now(), real:true};
  /* drafting a player earns his STARTER card (quietly: Cards stay locked until the Winter Run) */
  if(inIt && typeof collectStarter==='function'){ WD.got ||= new Set(); picks.forEach(x=>{ if(x.team===0 && !WD.got.has(x.n)){ WD.got.add(x.n); try{ collectStarter(x.n, true); }catch(e){} } }); }
  /* your own pick landed (made by you or by Auto Draft): the splash, once */
  if(WD.seenPick>=0 && at>WD.seenPick){ const mineNew=picks.slice(WD.seenPick).filter(x=>x.team===0 && inIt); mineNew.forEach(x=>{ try{ drSplash(x.n, x.rd, x.auto); }catch(e){} }); }
  WD.seenPick=at;
}
const wdStarted = () => DR.real && wdNow()>=wdStart(WD.D);
const wdDone = () => DR.real && DR.mock.at>=DR.mock.seq.length;

/* the practice draft's functions, switched to the real draft once the order is drawn */
const _drOnClock=drOnClock, _drPick=drPick, _drAuto=drAuto, _drSetAuto=drSetAuto, _drTick=drTick, _draft=draft;
drOnClock = function(){ if(!DR.real) return _drOnClock(); const m=DR.mock; if(!wdStarted() || WD.D.paused || m.at>=m.seq.length) return null; return m.seq[m.at]; };
drAuto = function(i){ if(!DR.real) return _drAuto(i); const t=(DR.teams||[])[i]; return !!(t && t.mid && (WD.D.auto||{})[t.mid]); };
drSetAuto = async function(i,on){
  if(!DR.real) return _drSetAuto(i,on);
  const t=(DR.teams||[])[i]; if(!t || !t.mid) return say('You\'re not in this draft');
  if(i!==0 && !drIsComm()) return;
  try{ await wdOps([{op:'set', path:['drafts','2','auto',t.mid], value:!!on}]); await wdPull(); say(`${i===0?'Your':t.team+'\'s'} Auto Draft is ${on?'ON':'OFF'}`); }
  catch(e){ say('Didn\'t save. Try again'); console.error(e); }
  if(cur==='draft') render();
};
drPick = function(n, auto){ if(!DR.real) return _drPick(n, auto); return wdPick(n, auto); };
async function wdPick(n, auto){
  if(WD.busy) return; const m=DR.mock, at=m.at, who=drOnClock(); if(who==null) return;
  const t=DR.teams[who], pid=LIVE.pid.get(n);
  if(!pid) return say('Can\'t find that player');
  if(!auto && who!==0) return say('Not your pick');
  WD.busy=true; if(!auto) say(`Drafting ${n}…`);
  try{
    if(drTaken().has(n)){ say(`${n} was just taken`); return; }
    await wdOps([{op:'set', path:['drafts','2','picks',String(at+1)], value:{mid:Number(t.mid)||t.mid, pid, ts:wdIso(), auto:!!auto, by:LIVE.mid}, ifMissing:true}]);
    await wdFresh();
    const got=(WD.D.picks||{})[at+1];
    if(!auto && got && String(got.pid)!==String(pid)) say('Too late, that pick was already made');
    else if(!auto && got) say(`You drafted ${n}`);
  }catch(e){ console.error('[wdraft] pick',e); if(!auto) say('Your pick didn\'t save ('+(e.message||e)+'). Tap DRAFT again'); }
  finally{ WD.busy=false; if(cur==='draft') render(); }
}
drTick = function(){ if(!DR.real) return _drTick(); };   // the real draft keeps its own clock below

/* one clock for everyone: pulls the league, runs the countdown, and makes Auto / out-of-time picks */
setInterval(async ()=>{
  if(typeof LIVE==='undefined' || !LIVE.on) return;
  if(!WD.clockOk) wdSyncClock();
  const now=wdNow(), D=WD.D, near=now>=Date.parse('2026-12-20T19:20:00-05:00') && !(DR.real && wdDone());
  const every = (cur==='draft' || (DR.real && !wdDone() && now>=wdStart(D)-60e3)) ? 3000 : near ? 10000 : 60000;
  if(now-WD.lastPull>=every){ WD.lastPull=now; const before=JSON.stringify([DR.real, DR.mock?.at, D?.paused, D?.startAt, (D?.order||[]).length, D?.auto, (D?.participants||[]).length]);
    await wdPull(); const after=JSON.stringify([DR.real, DR.mock?.at, WD.D?.paused, WD.D?.startAt, (WD.D?.order||[]).length, WD.D?.auto, (WD.D?.participants||[]).length]);
    if(before!==after && cur==='draft' && !document.querySelector('.ov')) render(); }
  if(!DR.real) return;
  const m=DR.mock, el=document.getElementById('drclock');
  if(!wdStarted()){ if(el){ const s=Math.max(0,Math.ceil((wdStart(WD.D)-now)/1000)); el.textContent=s>=3600?`${Math.floor(s/3600)}:${String(Math.floor(s%3600/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; } return; }
  if(WD.D.paused || wdDone()) return;
  const who=m.seq[m.at], t=DR.teams[who], secs=WD.D.secs||PICK_SECS, left=Math.ceil((secs*1000-(now-m.t0))/1000);
  if(el){ const L=Math.max(0,left); el.textContent=`${Math.floor(L/60)}:${String(L%60).padStart(2,'0')}`; el.classList.toggle('low', who===0 && L<=20); }
  if(who===0 && DR.inIt && cur!=='draft' && DR.told!==m.at && !drAuto(0)){ DR.told=m.at; drClockPop(); }
  const autoOn=!!(WD.D.auto||{})[t.mid];
  // Dec 20: only phones on the database clock make picks for others, and an out-of-time pick is made only by
  // that team's own phone or the commissioner's (a phone ~2 min fast was auto-picking people mid-turn).
  const mine=t && String(t.mid)===String(LIVE.mid), comm=drIsComm();
  if(!WD.clockOk && !mine) return;
  if((autoOn && now-m.t0>2500) || (left<=-2 && (mine || comm))){
    if(WD.tried[m.at] && now-WD.tried[m.at]<6000) return; WD.tried[m.at]=now;
    const b=drBestAuto(); if(b) wdPick(b.n, true);
  }
}, 1000);

/* ── COMMISSIONER (Dave): confirm who's in, draw the order + schedule, run the draft ── */
const WDC = {sel:null, arm:{}};
function wdArm(k){ const now=Date.now(); if(WDC.arm[k] && now-WDC.arm[k]<5000){ WDC.arm[k]=0; return true; } WDC.arm[k]=now; render(); setTimeout(()=>{ if(WDC.arm[k]&&Date.now()-WDC.arm[k]>=5000&&cur==='draft') render(); },5100); return false; }
const wdArmed = k => WDC.arm[k] && Date.now()-WDC.arm[k]<5000;
function wdToggle(id){ const s=WDC.sel||new Set((WD.D?.participants||[]).map(String)); WDC.sel=s; s.has(String(id))?s.delete(String(id)):s.add(String(id)); render(); }
async function wdSaveList(){
  const ids=[...(WDC.sel||[])].map(Number).filter(x=>!isNaN(x));
  if(WDC.saving) return; WDC.saving=true; say('Saving…'); render();
  try{
    await wdOps([{op:'set', path:['drafts','2','participants'], value:ids}]);
    // show it right away; the background pull catches up (it used to wait on a pull that could hang)
    try{ const ls=LIVE.E('leagueState'); ls.drafts=ls.drafts||{}; ls.drafts['2']=ls.drafts['2']||{}; ls.drafts['2'].participants=ids; }catch(e){}
    WDC.sel=null; wdBuild(); say(`Saved · ${ids.length} teams in the Winter Run`);
    wdFresh().catch(()=>{});
  }catch(e){ say('Didn\'t save ('+(e.message||e)+'). Try again'); console.error(e); }
  finally{ WDC.saving=false; render(); }
}
async function wdDraw(){
  const D=WD.D||{}, ids=(D.participants||[]).map(Number);
  if(ids.length<2) return say('Save the list of teams first');
  if(WDC.drawing) return say('Still drawing… hang on');
  if(!wdArm('draw')) return;
  WDC.drawing=true; say('Drawing the order… this can take up to a minute'); render();
  const finish=async()=>{ const d=await wdFresh(); return (d.order||[]).length ? d : null; };
  try{
    // Dec 20: if an earlier tap already landed (the save can be slow), keep that order
    let d=await finish().catch(()=>null);
    if(!d){
      const order=ids.map(x=>[x,Math.random()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
      const sched=LIVE.W.buildRoundRobinSchedule(order, 2);
      try{
        await wdOps([{op:'set', path:['drafts','2','order'], value:order, ifMissing:true},
                     {op:'set', path:['drafts','2','rounds'], value:DRAFT_ROUNDS, ifMissing:true},
                     {op:'set', path:['drafts','2','secs'], value:PICK_SECS, ifMissing:true},
                     {op:'set', path:['drafts','2','startAt'], value:WD_START_DEFAULT, ifMissing:true},
                     {op:'set', path:['schedule','2'], value:sched, ifMissing:true}]);
      }catch(e){ console.warn('[wdraft] draw save', e); }
      d=await finish();
      if(!d) throw new Error('not saved yet');
    }
    const ls=LIVE.E('leagueState');
    if(!(ls.schedule||{})['2']){ const sched=LIVE.W.buildRoundRobinSchedule(d.order.map(Number), 2); await wdOps([{op:'set', path:['schedule','2'], value:sched, ifMissing:true}]); await wdFresh(); }
    say(`Order drawn · ${d.order.length} teams · Winter schedule made`);
  }catch(e){ say('Didn\'t save ('+(e.message||e)+'). Wait 10 seconds, then tap again'); console.error(e); }
  finally{ WDC.drawing=false; render(); }
}
async function wdComm(act){
  const D=WD.D||{}, m=DR.mock;
  try{
    if(act==='reset'){ if(m && m.at>0) return say('Picks are in. Use UNDO instead'); if(!wdArm('reset')) return;
      await wdOps([{op:'del', path:['drafts','2','order']},{op:'del', path:['drafts','2','picks']},{op:'del', path:['schedule','2']}]); say('Order cleared. Draw it again'); }
    if(act==='undo'){ if(!m || !m.at) return; if(!wdArm('undo')) return;
      await wdOps([{op:'del', path:['drafts','2','picks',String(m.at)]}]); WD.tried={}; WD.seenPick=m.at-1; say(`Pick #${m.at} undone`); }
    if(act==='pause'){ await wdOps([{op:'set', path:['drafts','2','paused'], value:true}]); say('Draft paused'); }
    if(act==='resume'){ await wdOps([{op:'set', path:['drafts','2','paused'], value:false},{op:'set', path:['drafts','2','resumeAt'], value:wdIso()}]); say('Draft resumed · fresh 2:00 clock'); }
    if(act==='now'){ if(!wdArm('now')) return; await wdOps([{op:'set', path:['drafts','2','startAt'], value:wdIso()}]); say('Draft started'); }
    if(act==='later'){ await wdOps([{op:'set', path:['drafts','2','startAt'], value:new Date(wdStart(D)+5*60e3).toISOString()}]); say('Start moved 5 minutes later'); }
    await wdFresh().catch(()=>wdPull());
  }catch(e){ say('Didn\'t save ('+(e.message||e)+'). Try again'); console.error(e); }
  render();
}
function wdCommPanel(){
  if(!drIsComm() || !LIVE.on) return '';
  const D=WD.D||{}, ls=wdLS(), mg=(ls.managers||[]).filter(m=>!m.bot), sel=WDC.sel||new Set((D.participants||[]).map(String));
  const dirty=WDC.sel && JSON.stringify([...WDC.sel].sort())!==JSON.stringify((D.participants||[]).map(String).sort());
  const fmtT=t=>new Date(t).toLocaleString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET';
  let body='';
  if(!DR.real){
    body=`<p class="wdc-p">1 · Tick every team that's in the Winter Run, then SAVE. Anyone missing hasn't created a profile yet.</p>
      <div class="wdc-list">${mg.map(m=>`<label class="${sel.has(String(m.id))?'on':''}" onclick="event.preventDefault();wdToggle('${m.id}')"><i>${sel.has(String(m.id))?'✓':''}</i><span>${(m.display_name||'?')}</span><small>${(m.team_name||'')}</small></label>`).join('')}</div>
      <button class="btn ${dirty?'':'alt'}" onclick="wdSaveList()">${WDC.saving?'SAVING…':`SAVE LIST · ${sel.size} TEAMS${dirty?' (NOT SAVED)':''}`}</button>
      <p class="wdc-p">2 · At 7:30 PM ET: draw the random order. This also makes the Winter schedule.</p>
      <button class="btn ${wdArmed('draw')?'warn':''}" ${(D.participants||[]).length>=2&&!dirty?'':'disabled'} onclick="wdDraw()">${WDC.drawing?'DRAWING…':wdArmed('draw')?'TAP AGAIN TO DRAW':'🎲 DRAW ORDER · '+(D.participants||[]).length+' TEAMS'}</button>`;
  } else {
    const m=DR.mock, started=wdStarted();
    body=`<p class="wdc-p">${wdDone()?'Draft complete.':started?(D.paused?'PAUSED. ':'')+`On the clock: pick #${m.at+1} of ${m.seq.length}.`:`Order drawn · ${D.order.length} teams · starts ${fmtT(wdStart(D))}.`}</p>
      <div class="wdc-btns">${!started?`<button class="btn ${wdArmed('now')?'warn':''}" onclick="wdComm('now')">${wdArmed('now')?'TAP AGAIN':'▶ START NOW'}</button><button class="btn alt" onclick="wdComm('later')">+5 MIN</button>${m.at===0?`<button class="btn alt ${wdArmed('reset')?'warn':''}" onclick="wdComm('reset')">${wdArmed('reset')?'TAP AGAIN':'↺ REDRAW'}</button>`:''}`
        : wdDone()?'' : `${D.paused?`<button class="btn" onclick="wdComm('resume')">▶ RESUME</button>`:`<button class="btn alt" onclick="wdComm('pause')">❚❚ PAUSE</button>`}${m.at?`<button class="btn alt ${wdArmed('undo')?'warn':''}" onclick="wdComm('undo')">${wdArmed('undo')?'TAP AGAIN':'↶ UNDO LAST PICK'}</button>`:''}`}</div>
      ${wdDone()?'':`<div class="wdc-sub">AUTO DRAFT FOR A TEAM</div>${DR.teams.map((t,i)=>t.none?'':`<label class="wdc-auto"><span>${i===0?'YOU':(t.team||'').toUpperCase()}</span><button class="tgl sm ${drAuto(i)?'on':''}" onclick="event.preventDefault();drSetAuto(${i},${!drAuto(i)})"><i></i><span>${drAuto(i)?'ON':'OFF'}</span></button></label>`).join('')}`}`;
  }
  return `<details class="dradc wdc" ${DR.real&&wdStarted()?'':'open'}><summary>COMMISSIONER · WINTER DRAFT ▾</summary>${body}</details>`;
}

/* ── the Draft page, real draft ── */
draft = function(){
  if(!DR.real){ let h=_draft(); const cp=wdCommPanel(); if(cp) h=h.includes('<details class="dradc">') ? h.replace('<details class="dradc">', cp+'<details class="dradc" hidden>') : h.replace('<div class="drb', cp+'<div class="drb'); return h; }
  const m=DR.mock, D=WD.D, who=drOnClock(), tm=i=>DR.teams[i]||{team:'?'}, started=wdStarted(), done=wdDone();
  const fmt=d=>d.toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase()+' ET';
  let banner;
  if(!started){
    banner=`<div class="drb pre"><div class="dk">WINTER RUN DRAFT · ORDER IS SET</div><b>${fmt(new Date(wdStart(D)))}</b><div class="cd">STARTS IN <span id="drclock">…</span></div>
      <div class="wdo">${D.order.map((id,k)=>`<span class="${String(id)===String(LIVE.mid)?'me':''}"><b>${k+1}</b>${String(id)===String(LIVE.mid)?'YOU':wdTeamName(id).toUpperCase()}</span>`).join('')}</div>
      <p>Snake format · ${m.seq.length/D.order.length} rounds · 2:00 a pick. If time runs out, the app takes the highest FP/G player who isn't INJ or OUT.${DR.inIt?'':' You\'re not in this draft, but you can watch it here.'}</p></div>`;
  } else if(done){
    return mframe('fz dr','DRAFT', `${wdCommPanel()}${drResults()}`);
  } else if(D.paused){
    banner=`<div class="drb pre"><div class="dk">WINTER RUN DRAFT</div><b>PAUSED</b><p>The Commissioner paused the draft at pick #${m.at+1}. It picks up right where it left off, with a fresh 2:00.</p></div>`;
  } else {
    const t=tm(who), rd=Math.floor(m.at/m.order.length)+1, pk=m.at%m.order.length+1, mine=who===0&&DR.inIt;
    banner=`<div class="drb ${mine?'me':''}"><div class="oc"><span class="av" data-ch="${mine?S.active:chOf(t)}"></span><div><div class="dk">${mine?'YOU ARE ON THE CLOCK':'ON THE CLOCK'}</div><b>${t.team.toUpperCase()}</b><small>ROUND ${rd} · PICK ${pk} · #${m.at+1} OVERALL</small></div><div class="clk" id="drclock">2:00</div></div>
      <div class="nx">UP NEXT ${m.seq.slice(m.at+1,m.at+6).map(i=>`<span class="${i===0&&DR.inIt?'me':''}">${i===0&&DR.inIt?'YOU':tm(i).team.split(' ').pop().toUpperCase()}</span>`).join('')}</div></div>`;
  }
  const L=drList(), pages=Math.max(1,Math.ceil(L.length/6)); DR.wpg=Math.min(DR.wpg,pages-1);
  const taken=drTaken(), canPick=who===0&&DR.inIt;
  const card=(p,k)=>`<div class="tt ${taken.has(p.n)?'own':''}" data-act="1" onclick="drOpen('${p.n.replace(/'/g,"\\'")}')"><div class="ph cw">${scard(p.n,{fm:'AVG',gl:p.p})}${taken.has(p.n)?'<span class="owt">DRAFTED</span>':''}</div></div>`;
  const f=DR.wf, mine=m.picks.filter(x=>x.team===0&&DR.inIt), ad=drAuto(0);
  const autoHead=DR.inIt&&!done?`<span class="adh">AUTO DRAFT<button class="tgl ${ad?'on':'off'}" onclick="drSetAuto(0,${!ad})" aria-pressed="${ad}"><i></i><span>${ad?'ON':'OFF'}</span></button></span>`:'';
  const pickCards=list=>`<div class="hsc"><button class="harr" onclick="this.nextElementSibling.scrollBy({left:-200,behavior:'smooth'})" aria-label="Back">◀</button><div class="drmine2">${list.map(x=>{ const p=P(x.n); return p?`<div data-pn="${p.n.replace(/"/g,'&quot;')}"><div class="ph cw">${scard(p.n,{noTap:1,noinj:1,fm:'AVG',gl:'R'+x.rd})}</div></div>`:''; }).join('')}</div><button class="harr" onclick="this.previousElementSibling.scrollBy({left:200,behavior:'smooth'})" aria-label="More">▶</button></div>`;
  const rosters = done||m.at>0 ? `<div class="zbox"><span class="zl">${done?'WINTER RUN ROSTERS':'EVERY TEAM SO FAR'}</span>${D.order.map(id=>{ const i=DR.teams.findIndex(t=>t.mid===String(id)), ps=m.picks.filter(x=>x.mid===String(id));
      return `<div class="wdr ${i===0&&DR.inIt?'me':''}"><div class="wdr-h">${i===0&&DR.inIt?'YOU · ':''}${wdTeamName(id).toUpperCase()} <small>${ps.length}/${m.seq.length/D.order.length}</small></div><div class="wdr-l">${ps.map(x=>`<span onclick="openPlayer('${x.n.replace(/'/g,"\\'")}')">R${x.rd} · ${x.n}</span>`).join('')||'<span class="dim">No picks yet</span>'}</div></div>`; }).join('')}</div>` : '';
  return mframe('fz dr','DRAFT', `${wdCommPanel()}${banner}
    ${done?'':`<div class="wtop"><div class="qcap" style="margin:0">${f?`RESULTS · ${L.length} <span class="clr" onclick="DR.wf=null;DR.wpg=0;render()">✕ CLEAR</span>`:'AVAILABLE · HIGHEST FP/G · NO INJ/OUT'}</div><button class="srep sm blu" onclick="wvSearch(DR,true)">🔍 SEARCH</button></div>
    ${canPick?'<div class="drhint">TAP A PLAYER, THEN DRAFT HIM</div>':''}
    ${L.length?`<div class="wcar"><button class="warr" ${DR.wpg?'':'disabled'} onclick="wvGo(-1)">◀</button><div class="wtrack" id="wtrack">${Array.from({length:pages},(_,g)=>`<div class="tgrid wpage">${L.slice(g*6,g*6+6).map((p,k)=>card(p,g*6+k)).join('')}</div>`).join('')}</div><button class="warr" ${DR.wpg<pages-1?'':'disabled'} onclick="wvGo(1)">▶</button></div>
      <div class="wdots">${pages>1?Array.from({length:pages},(_,g)=>`<i class="${g===DR.wpg?'on':''}"></i>`).join(''):''}</div>`:'<div class="wnone">No players match.</div>'}`}
    ${DR.inIt?`<div class="zbox"><span class="zl">YOUR PICKS · ${mine.length}/${m.seq.length/D.order.length}</span>${mine.length?pickCards(mine):'<span class="dim">None yet</span>'}</div>`:''}
    ${started?`<div class="zbox"><span class="zl">DRAFT LOG</span><div class="drlog">${m.picks.slice().reverse().slice(0,done?400:12).map((x,k)=>`<div class="${x.team===0&&DR.inIt?'me':''}"><span>#${m.picks.length-k}</span>${x.team===0&&DR.inIt?'YOU':tm(x.team).team.toUpperCase()}<b>${x.n}</b>${x.auto?'<i>AUTO</i>':''}</div>`).join('')||'<span class="dim">Waiting on the first pick</span>'}</div></div>`:''}
    ${rosters}`, autoHead);
};
SCREENS.draft = draft;
/* Dec 22: succinct results for finished drafts, Fall and Winter. */
DR.rr = DR.rr || 'winter'; DR.rv = DR.rv || 'team';
function drResPicks(run){
  if(run==='winter') return WD.D ? DR.mock.picks.map((x,i)=>({pick:i+1, mid:String(x.mid), n:x.n, rd:x.rd, au:x.auto})) : [];
  try{
    const W=LIVE.W, r=W.draftPicksFor('1'), n=(LIVE.E('leagueState.drafts["1"].order')||[]).length||1;
    return r.picks.map(p=>{ const pl=W.getPlayer(Number(p.pid))||W.getPlayer(p.pid); return {pick:p.pick, mid:String(p.mid), n:pl?pl.name:'#'+p.pid, rd:Math.ceil(p.pick/n), est:p.est}; });
  }catch(e){ return []; }
}
function drResults(){
  const run=DR.rr, view=DR.rv, me=String(LIVE.mid), picks=drResPicks(run);
  const order = run==='winter' ? (WD.D?.order||[]).map(String) : (LIVE.E?.('leagueState.drafts["1"].order')||[]).map(String);
  if(!order.length) picks.forEach(x=>{ if(!order.includes(x.mid)) order.push(x.mid); });
  const nm=id=>wdTeamName(id).toUpperCase(), q=n=>String(n).replace(/'/g,"\\'");
  const seg=(k,v,lab)=>`<button class="${DR[k]===v?'on':''}" onclick="DR.${k}='${v}';render()">${lab}</button>`;
  let body;
  if(!picks.length) body='<div class="wnone">No results for this draft.</div>';
  else if(view==='team'){
    const ids=[...order].sort((a,b)=>(b===me)-(a===me));
    body=`<div class="drt">${ids.map(id=>{ const ps=picks.filter(x=>x.mid===id);
      return `<div class="drtc ${id===me?'me':''}"><div class="drth">${id===me?'YOU · ':''}${nm(id)}<small>#${order.indexOf(id)+1} PICK</small></div>
        <ol>${ps.map(x=>`<li onclick="openPlayer('${q(x.n)}')"><i>R${x.rd}</i><b>${x.n}${x.est?'<sup>*</sup>':''}</b><em>${x.pick}</em></li>`).join('')}</ol></div>`; }).join('')}</div>`;
  } else {
    const rds=[...new Set(picks.map(x=>x.rd))];
    body=rds.map(r=>`<div class="drrd"><div class="drrh">ROUND ${r}</div>${picks.filter(x=>x.rd===r).map(x=>`<div class="drrr ${x.mid===me?'me':''}" onclick="openPlayer('${q(x.n)}')"><i>${x.pick}</i><span>${x.mid===me?'YOU':nm(x.mid)}</span><b>${x.n}${x.est?'<sup>*</sup>':''}</b></div>`).join('')}</div>`).join('');
  }
  const est=picks.some(x=>x.est);
  return `<div class="drb done drsm"><b class="dcb">DRAFT RESULTS</b><p>${run==='winter'?`Winter Run · ${order.length} teams · ${picks.length} picks · starts Dec 28`:`Fall Run · ${order.length} teams · ${picks.length} picks`}</p></div>
    <div class="drseg">${seg('rr','fall','FALL RUN')}${seg('rr','winter','WINTER RUN')}</div>
    <div class="drseg sm">${seg('rv','team','BY TEAM')}${seg('rv','round','BY ROUND')}</div>
    ${body}${est?'<p class="drest"><sup>*</sup> Later dropped. The Fall draft was saved before single picks were logged, so a dropped player\'s round is a best guess.</p>':''}`;
}
document.head.insertAdjacentHTML('beforeend',`<style>
.drsm{padding:12px!important}.drsm p{margin:6px 0 0!important}
.drseg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0 0}.drseg button{font-family:inherit;font-size:7px;padding:10px 4px;background:#0f1a33;color:var(--t2);border:2px solid #22345c;border-radius:6px}
.drseg button.on{background:#ffd23f;color:#000;border-color:#000}.drseg.sm button{font-size:6px;padding:7px 4px}.drseg.sm button.on{background:#3c8cff}
.drt{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}@media(max-width:360px){.drt{grid-template-columns:1fr}}
.drtc{background:#0c1530;border:1px solid #22345c;border-radius:8px;padding:8px;min-width:0}.drtc.me{border-color:#2fd06a;box-shadow:0 0 0 1px #2fd06a inset}
.drth{font-size:6.5px;line-height:1.4;color:var(--t1);margin-bottom:6px;display:flex;flex-direction:column;gap:3px}.drtc.me .drth{color:#2fd06a}.drth small{font-size:5px;color:var(--t3)}
.drtc ol{list-style:none;margin:0;padding:0}.drtc li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:4px;align-items:center;font-size:5.5px;padding:4px 0;border-top:1px solid #ffffff0d;cursor:pointer}
.drtc li i,.drrr i{font-style:normal;color:var(--t3)}.drtc li b,.drrr b{font-weight:normal;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.drtc li em{font-style:normal;color:var(--t3);font-size:4.5px}
.drrd{margin-top:12px}.drrh{font-size:7px;color:#ffd23f;margin-bottom:4px}.drrr{display:grid;grid-template-columns:20px minmax(0,1fr) minmax(0,1.2fr);gap:6px;font-size:5.5px;padding:5px 2px;border-bottom:1px solid #16223c;cursor:pointer}
.drrr span{color:var(--t2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.drrr b{text-align:right}.drrr.me span,.drrr.me b{color:#2fd06a}
.drest{font-size:5px;line-height:1.8;color:var(--t3);margin-top:10px}sup{color:#ffd23f}
</style>`);

/* ── Fantasy › Winter Run: your drafted roster + the Winter schedule ── */
const _winterBody = typeof winterBody==='function' ? winterBody : null;
winterBody = function(){
  const D=WD.D, ls=wdLS();
  if(!DR.real || !D) return _winterBody ? _winterBody() : '';
  /* Dec 21: the saved Winter schedule came back with the 4 AM restore and was made before tonight's order. Use it only
     if it has exactly the drafted teams; otherwise show the schedule the order makes (the Dec 28 handover saves this one). */
  let sch=(ls.schedule||{})['2']||[];
  const ids=new Set((D.order||[]).map(String)), sIds=new Set(sch.flat().flatMap(x=>[String(x.home),String(x.away)]));
  if((D.order||[]).length && (sIds.size!==ids.size || [...ids].some(x=>!sIds.has(x)))){ try{ sch=typeof WINTER_SCHED!=='undefined'?WINTER_SCHED:LIVE.W.buildRoundRobinSchedule(D.order.map(Number), 2); }catch(e){} }
  const m=DR.mock, done=wdDone(), mine=m.picks.filter(x=>x.team===0&&DR.inIt).map(x=>x.n);
  const w0=Date.parse('2026-12-28T12:00:00-05:00'), wk=i=>{ const a=new Date(w0+i*7*864e5), b=new Date(w0+(i*7+6)*864e5), f=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/New_York'}).toUpperCase(); return `${f(a)} – ${f(b)}`; };
  const nm=id=>String(id)===String(LIVE.mid)?'YOU':wdTeamName(id).toUpperCase();
  return `<div class="zbox wint"><b>WINTER RUN ROSTER</b><p class="dim">${done?'FROM YOUR DRAFT':'DRAFT IN PROGRESS'} · ${mine.length} PLAYERS · DEC 28 – FEB 21</p>
    ${DR.inIt?(mine.length?`<div class="tgrid wros">${mine.map(n=>`<div class="tt" data-pn="${String(n).replace(/"/g,'&quot;')}" onclick="openPlayer(this.dataset.pn)"><div class="ph cw">${scard(n,{noTap:1,fm:'AVG',gl:P(n)?.p})}</div></div>`).join('')}</div>`:'<p class="dim">No picks yet</p>'):'<p class="dim">You\'re not in the Winter Run.</p>'}
    <button class="btn alt" onclick="go('draft')" style="margin-top:12px">${done?'DRAFT RESULTS · ALL ROSTERS':'GO TO THE DRAFT ROOM'} ▶</button></div>
    ${sch.length?`<div class="zbox wint"><b>WINTER RUN SCHEDULE</b><p class="dim">${sch.length} WEEKS · ${D.order.length} TEAMS${D.order.length%2?' · EVERY TEAM GETS A BYE · STANDINGS BY WIN %':''}</p>
      <div class="wsch">${sch.map((w,i)=>{ const inW=new Set(w.flatMap(x=>[String(x.home),String(x.away)])), bye=D.order.map(String).filter(id=>!inW.has(id));
        return `<div class="wsw"><div class="wsw-h">WEEK ${i+1} <small>${wk(i)}</small></div>${w.map(x=>`<div class="wsm ${[String(x.home),String(x.away)].includes(String(LIVE.mid))?'me':''}"><span>${nm(x.away)}</span><i>@</i><span>${nm(x.home)}</span></div>`).join('')}${bye.length?`<div class="wsm bye">BYE · ${bye.map(nm).join(', ')}</div>`:''}</div>`; }).join('')}</div></div>`:''}
    <button class="btn" onclick="S.run='fall';save();render()" style="margin-top:4px">◀ BACK TO THE FALL RUN</button>`;
};

document.head.insertAdjacentHTML('beforeend',`<style>
.wdc{margin-bottom:10px}.wdc .wdc-p{font-size:6.5px;line-height:1.9;color:var(--t2);margin:10px 0 8px}
.wdc-list{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:10px}
.wdc-list label{display:flex;flex-direction:column;gap:3px;padding:7px 8px 7px 28px;border:2px solid #2a3560;border-radius:6px;position:relative;cursor:pointer;font-size:7px;min-width:0}
.wdc-list label.on{border-color:#2fd06a;background:#2fd06a1a}.wdc-list label i{position:absolute;left:7px;top:50%;transform:translateY(-50%);width:13px;height:13px;border:2px solid #5a6a9a;border-radius:3px;font-style:normal;font-size:9px;line-height:11px;text-align:center;color:#2fd06a}
.wdc-list label.on i{border-color:#2fd06a}.wdc-list label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wdc-list label small{font-size:5.5px;color:var(--t3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wdc .btn{width:100%;margin:2px 0}.wdc .btn.warn{background:#ff3b5c;color:#000}.wdc .btn:disabled{opacity:.4}
.wdc-btns{display:flex;flex-wrap:wrap;gap:6px}.wdc-btns .btn{flex:1 1 30%;font-size:7px;padding:10px 4px}
.wdc-sub{font-size:6px;color:var(--t3);margin:12px 0 6px;letter-spacing:.08em}.wdc-auto{display:flex;justify-content:space-between;align-items:center;padding:4px 0;font-size:6.5px}
.wdo{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin:10px 0}.wdo span{font-size:6px;padding:5px 7px;border:2px solid #2a3560;border-radius:5px}.wdo span b{color:#ffb020;margin-right:5px}.wdo span.me{border-color:#2fd06a;color:#2fd06a}
.wdr{padding:8px 0;border-top:1px solid #ffffff14}.wdr.me .wdr-h{color:#2fd06a}.wdr-h{font-size:7px;margin-bottom:6px}.wdr-h small{color:var(--t3);margin-left:6px}
.wdr-l{display:flex;flex-wrap:wrap;gap:4px}.wdr-l span{font-size:6px;padding:4px 6px;background:#ffffff0d;border-radius:4px;cursor:pointer}
.wsch{display:flex;flex-direction:column;gap:10px;margin-top:8px}.wsw-h{font-size:7px;color:#7fd4ff;margin-bottom:5px}.wsw-h small{color:var(--t3);margin-left:6px;font-size:6px}
.wsm{display:grid;grid-template-columns:1fr auto 1fr;gap:6px;font-size:6px;padding:5px 6px;border-radius:4px;background:#ffffff08;margin-bottom:3px}.wsm span:last-child{text-align:right}.wsm i{font-style:normal;color:var(--t3)}
.wsm.me{background:#2fd06a22;color:#2fd06a}.wsm.bye{display:block;color:var(--t3)}
</style>`);
