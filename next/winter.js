/* ════════════════════════════════════════════════════════════════════════════
   WINTER SWITCH (Dec 22, Dave: "Please move forward with the switch-over to Winter Run!")
   Commissioner-only. DRY RUN shows what will change and writes nothing. SWITCH:
     1. saves a full backup copy of the league to its own row (<league>:backup-prewinter)
     2. keeps the Fall Run: its rosters, line-ups, IR and Week 10 go into leagueState.fallArchive,
        the Fall draft board is saved pick by pick (drafts['1'].picks) so it no longer depends on rosters
     3. Fall ends after Week 9 (Week 10 leaves the schedule)
     4. every Winter team gets its 13 drafted players: 10 active (highest FP/G), 3 inactive, IR empty,
        saved daily line-up plans cleared, a fresh line-up entry from now on
     5. saves the Winter schedule from the draft order and the Winter draft board (drafts['2'])
     6. currentRun = 2 and runSwitchAt = now: Winter rules (10 + 3, 7 adds a week); adds made before
        the switch don't count, so everyone has 7 this week and 7 again from Monday Dec 28
   Cards, Rewards and EXP stay locked until Dec 28 (launch.js), as Dave asked.
   ════════════════════════════════════════════════════════════════════════════ */
const WS = {plan:null, busy:false};
/* Dec 22 (Dave): every team gets a bye. 15 teams can't each have exactly one bye in 8 weeks (each week has an odd
   number of byes, and 8 odd numbers never add up to 15), so 14 teams get one bye (7 games) and the team with the
   Dan's team (2, Golden Harps) gets two (6 games, Dave's pick). 1 or 3 byes a week, nobody plays the same team twice. Standings go by win %. */
const WINTER_SCHED = [[{"home": 24, "away": 23}, {"home": 60, "away": 1}, {"home": 4, "away": 14}, {"home": 7, "away": 2}, {"home": 9, "away": 59}, {"home": 15, "away": 17}, {"home": 58, "away": 5}], [{"home": 14, "away": 24}, {"home": 17, "away": 4}, {"home": 23, "away": 9}, {"home": 58, "away": 7}, {"home": 3, "away": 2}, {"home": 59, "away": 15}], [{"home": 60, "away": 23}, {"home": 14, "away": 17}, {"home": 4, "away": 15}, {"home": 9, "away": 7}, {"home": 5, "away": 1}, {"home": 59, "away": 58}, {"home": 24, "away": 3}], [{"home": 7, "away": 5}, {"home": 14, "away": 58}, {"home": 3, "away": 60}, {"home": 1, "away": 2}, {"home": 23, "away": 17}, {"home": 15, "away": 24}], [{"home": 60, "away": 7}, {"home": 23, "away": 4}, {"home": 1, "away": 24}, {"home": 3, "away": 59}, {"home": 2, "away": 17}, {"home": 5, "away": 14}, {"home": 58, "away": 9}], [{"home": 9, "away": 3}, {"home": 1, "away": 59}, {"home": 17, "away": 5}, {"home": 2, "away": 60}, {"home": 4, "away": 24}, {"home": 15, "away": 58}], [{"home": 7, "away": 3}, {"home": 17, "away": 58}, {"home": 4, "away": 1}, {"home": 5, "away": 60}, {"home": 9, "away": 14}, {"home": 23, "away": 15}, {"home": 24, "away": 59}], [{"home": 14, "away": 7}, {"home": 3, "away": 4}, {"home": 15, "away": 9}, {"home": 59, "away": 60}, {"home": 1, "away": 23}, {"home": 2, "away": 5}]];
const wsIsComm = () => { try{ return LIVE.on && LIVE.W.bbIsComm && LIVE.W.bbIsComm(); }catch(e){ return false; } };
const wsSwitched = () => { try{ return Number(LIVE.E('leagueState').currentRun)>=2; }catch(e){ return false; } };

function wsPlan(){
  const W=LIVE.W, ls=LIVE.E('leagueState'), D=WD.D, m=DR.mock;
  if(!ls) throw new Error('The league is still loading');
  if(Number(ls.currentRun)>=2) throw new Error('The league is already on the Winter Run');
  if(!D || !DR.real || !m || !wdDone()) throw new Error('The Winter draft results haven\'t loaded yet. Open the Draft page once, then try again');
  const order=D.order.map(Number), now=new Date().toISOString(), today=W.ymd(W.etWallNow());
  const fpg=pid=>{ const p=W.getPlayer(Number(pid)); let f=0; try{ f=+W.seasonFpPG(p&&p.name,0)||0; }catch(e){} return f; };
  const picks=m.picks.map((x,i)=>({pick:i+1, mid:Number(x.mid), pid:Number(x.pid)}));
  const ROUNDS=m.seq.length/order.length;
  const teams={}; for(const id of order){ const pids=picks.filter(p=>p.mid===id).map(p=>p.pid);
    const byF=[...pids].sort((a,b)=>fpg(b)-fpg(a)), act=byF.slice(0,10), ina=pids.filter(p=>!act.includes(p));
    teams[id]={pids, act, ina}; }
  const fallIds=Object.keys(ls.rosters||{}).map(Number), gone=fallIds.filter(id=>!order.includes(id));
  const ids=new Set(WINTER_SCHED.flat().flatMap(x=>[x.home,x.away]));
  if(ids.size!==order.length || order.some(id=>!ids.has(id))) throw new Error('The Winter schedule doesn\'t match the drafted teams. Tell Claude');
  const sched2=JSON.parse(JSON.stringify(WINTER_SCHED)), sched1=((ls.schedule||{})['1']||[]);
  let fallDraft=[]; try{ fallDraft=W.draftPicksFor('1').picks; }catch(e){}
  const dupes=(()=>{ const all=picks.map(p=>p.pid); return all.filter((p,i)=>all.indexOf(p)!==i); })();
  return {now, today, order, picks, ROUNDS, teams, gone, sched2, sched1, fallDraft, dupes};
}

/* apply the plan to a league state object (the live one, after the backup) */
function wsApply(ls, P){
  const keepPast = obj => { const o={}; for(const [d,v] of Object.entries(obj||{})) if(String(d)<P.today) o[d]=v; return o; };
  ls.fallArchive = {at:P.now, rosters:ls.rosters||{}, active:ls.active||{}, inactive:ls.inactive||{}, ir:ls.ir||{}, lineupPlans:ls.lineupPlans||{}, week10:(ls.schedule||{})['1']?.[9]||null};
  ls.drafts = ls.drafts||{};
  ls.drafts['1'] = {...(ls.drafts['1']||{}), picks:P.fallDraft.map(p=>({pick:p.pick, mid:Number(p.mid), pid:Number(p.pid), ...(p.est?{est:true}:{})}))};
  ls.drafts['2'] = {order:P.order, status:'complete', currentPick:P.picks.length, picks:P.picks};
  ls.schedule = {...(ls.schedule||{}), '1':P.sched1.slice(0,9), '2':P.sched2};
  const R={}, A={}, I={};
  for(const id of P.order){ const t=P.teams[id]; R[id]=t.pids; A[id]=t.act; I[id]=t.ina; }
  for(const id of P.gone){ R[id]=[]; A[id]=[]; I[id]=[]; }
  ls.rosters=R; ls.active=A; ls.inactive=I; ls.ir={}; ls.lineupPlans={};
  ls.lineupOverrides=keepPast(ls.lineupOverrides); ls.activeSnapshots=keepPast(ls.activeSnapshots);
  ls.activeLog=ls.activeLog||{};
  for(const id of [...P.order, ...P.gone]) (ls.activeLog[id] ||= []).push({ts:P.now, active:A[id]||[], run:2});
  ls.currentRun=2; ls.runSwitchAt=P.now;
  return ls;
}

function winterSwitchPop(){
  if(!wsIsComm()) return say('Commissioner only');
  if(wsSwitched()){ const bad=wsLineupProblems(), nm=id=>wdTeamName(id).toUpperCase();
    const o=overlay(`<div class="sheet wsw"><h3>WINTER RUN</h3><p>The league is on the Winter Run. The Fall Run is saved, and a backup from just before the switch is kept in the database.</p>
      ${bad.length?`<p class="bad">${bad.length} team line-up(s) didn't come through the switch: ${bad.map(x=>nm(x.id)).join(', ')}.</p><p>FIX LINE-UPS sets each of those teams to its 10 highest FP/G players active and the rest inactive (IR left as it is). Teams with a good line-up aren't touched.</p>
      <div class="wsb"><button class="btn alt" onclick="this.closest('.ov').remove()">NOT NOW</button><button class="btn" id="wsfix">FIX LINE-UPS ▶</button></div><p class="wsst" id="wsst"></p>`:'<p>Every Winter line-up checks out ✓</p>'}</div>`);
    const f=o.querySelector('#wsfix'); if(f) f.onclick=()=>wsRepair(o);
    return; }
  let P; try{ P=wsPlan(); }catch(e){ overlay(`<div class="sheet wsw"><h3>SWITCH TO WINTER RUN</h3><p class="bad">${e.message}</p></div>`); return; }
  WS.plan=P;
  const nm=id=>wdTeamName(id).toUpperCase(), pn=pid=>{ const p=LIVE.W.getPlayer(Number(pid)); return p?p.name:'#'+pid; };
  const bad = P.dupes.length ? `<p class="bad">⚠ A player was drafted twice: ${P.dupes.map(pn).join(', ')}. Tell Claude before switching.</p>` : '';
  const short = Object.values(P.teams).filter(t=>t.pids.length!==P.ROUNDS).length;
  const o=overlay(`<div class="sheet wsw"><h3>SWITCH TO WINTER RUN</h3>
    <p>DRY RUN. Nothing has changed yet. This is exactly what SWITCH will do:</p>
    <ol>
      <li>Saves a full backup copy of the league first.</li>
      <li>Fall Run ends after Week 9. Week 10 is removed (kept in the archive). Fall rosters, line-ups, IR and the Fall draft board are saved.</li>
      <li><b>${P.order.length} Winter teams</b> get their ${P.ROUNDS} drafted players: 10 active (highest FP/G), 3 inactive, IR empty, saved line-up plans cleared.${short?` <span class="bad">${short} team(s) don't have ${P.ROUNDS} players.</span>`:''}</li>
      <li>${P.gone.length?`Not in the Winter Run, rosters emptied (they keep Duels and the Challenge): <b>${P.gone.map(nm).join(', ')}</b>.`:'Everyone from the Fall Run is in the Winter Run.'}</li>
      <li>Winter schedule saved: ${P.sched2.length} weeks from Dec 28. Every team gets a bye: 14 teams play 7 games, ${nm(2)} gets two byes (6 games). Standings by win %. It's the schedule on the Winter page.</li>
      <li>Winter rules: 10 active + 3 inactive, 7 adds a week. Adds made before the switch don't count, so everyone has 7 this week, then 7 again from Dec 28.</li>
      <li>Cards, Rewards and EXP stay locked until Dec 28.</li>
    </ol>${bad}
    <details><summary>EVERY WINTER ROSTER ▾</summary>${P.order.map(id=>{ const t=P.teams[id]; return `<div class="wsr"><b>${nm(id)}</b><span>ACTIVE: ${t.act.map(pn).join(', ')}</span><span>INACTIVE: ${t.ina.map(pn).join(', ')}</span></div>`; }).join('')}</details>
    <div class="wsb"><button class="btn alt" onclick="this.closest('.ov').remove()">NOT YET</button><button class="btn" id="wsgo" ${P.dupes.length?'disabled':''}>SWITCH ▶</button></div>
    <p class="wsst" id="wsst"></p></div>`);
  const go=o.querySelector('#wsgo'); let armed=false;
  go.onclick=async()=>{ if(!armed){ armed=true; go.textContent='TAP AGAIN TO SWITCH'; go.style.background='#ff3b5c'; return; } await wsRun(o); };
}

async function wsRun(o){
  if(WS.busy) return; WS.busy=true;
  const st=o.querySelector('#wsst'), btn=o.querySelector('#wsgo'), msg=t=>{ st.textContent=t; };
  btn.disabled=true;
  try{
    const W=LIVE.W, db=LIVE.E('db'), key=LIVE.E('LEAGUE_KEY');
    msg('1/3 · Saving a backup copy of the league…');
    const ls=LIVE.E('leagueState'), snap=JSON.stringify(ls);
    /* Dec 22: the whole league (2.5 MB, mostly saved box scores) was too big to send in one go and the backup hung.
       Back up the league without them first, then the box scores in pieces. */
    const part={}; for(const k of Object.keys(ls)) if(k!=='playerStats') part[k]=ls[k];
    part._backupOf=key; part._at=new Date().toISOString(); part._note='Everything except playerStats, which is saved in the backup-prewinter-stats-N rows';
    const to=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(new Error('timed out')),ms))]);
    let be; try{ ({error:be}=await to(db.from('leagues').upsert({id:key+':backup-prewinter', state:JSON.stringify(part)},{onConflict:'id'}),45000)); }catch(e){ be=e; }
    if(be) throw new Error('Backup failed, nothing changed: '+(be.message||be)+'. Reload and try again.');
    /* Dec 22 (Dave): the box scores are backed up too, in pieces of about 400 KB each (one big send hung) */
    const ent=Object.entries(ls.playerStats||{}), pieces=[]; let cur={}, size=0;
    for(const [k,v] of ent){ const n=k.length+JSON.stringify(v).length+4; if(size+n>400000 && size){ pieces.push(cur); cur={}; size=0; } cur[k]=v; size+=n; }
    if(size) pieces.push(cur);
    for(let i=0;i<pieces.length;i++){ msg(`1/3 · Backing up box scores ${i+1} of ${pieces.length}…`);
      let e2; try{ ({error:e2}=await to(db.from('leagues').upsert({id:`${key}:backup-prewinter-stats-${i+1}`, state:JSON.stringify({part:i+1, of:pieces.length, playerStats:pieces[i]})},{onConflict:'id'}),45000)); }catch(e){ e2=e; }
      if(e2) throw new Error(`Box score backup ${i+1} of ${pieces.length} failed, nothing changed: ${e2.message||e2}. Reload and try again.`); }
    part._statsPieces=pieces.length;
    try{ await to(db.from('leagues').upsert({id:key+':backup-prewinter', state:JSON.stringify(part)},{onConflict:'id'}),45000); }catch(e){}
    const {data:chk}=await to(db.from('leagues').select('updated_at').eq('id',key+':backup-prewinter').maybeSingle(),20000).catch(()=>({data:null}));
    if(!chk) throw new Error('Backup not found after saving, nothing changed');
    msg('2/3 · Switching…');
    const P=wsPlan();   // fresh, in case anything moved since the dry run
    /* Safety check: every finished Fall result (Weeks 1-9: both scores and the winner) and every W-L must be the same
       after the switch. (Total FP isn't compared: it included the unfinished Week 10, which the switch removes on purpose.) */
    const fallSig=()=>{ const st=W.fantasyStandings(1).map(r=>[String(r.id),r.wins,r.losses,r.ties]).sort();
      const wk=(LIVE.E('leagueState').schedule['1']||[]).slice(0,9).map(w=>w.map(m=>[m.home,m.away,Math.round(m.homeFP||0),Math.round(m.awayFP||0),String(m.winner)]));
      return JSON.stringify([st,wk]); };
    const before=fallSig();
    wsApply(ls, P);
    LIVE.W.applyRunRules();
    const after=fallSig();
    if(before!==after){ W._replaceLeagueState(JSON.parse(snap)); W.applyRunRules(); console.warn('[winter switch] fall changed',before,after);
      throw new Error('Safety check: the Fall standings would change, so nothing was saved. Tell Claude.'); }
    const ok=await W.withLineupWrites(()=>W.saveLeagueState());
    msg('3/3 · Checking the save…');
    await new Promise(r=>setTimeout(r,1500));
    const {data}=await db.from('leagues').select('state').eq('id',key).maybeSingle();
    let s=data&&data.state; for(let i=0;i<3&&typeof s==='string';i++) s=JSON.parse(s);
    if(!s || Number(s.currentRun)!==2) throw new Error('The save didn\'t go through ('+(ok===false?'save refused':'not found')+'). Reload and check. The backup is safe.');
    S.run='winter'; S.runSw2=1; save();
    msg('✓ Done. The league is on the Winter Run.');
    say('Winter Run is live ❄');
    setTimeout(()=>{ o.remove(); try{ sync(); }catch(e){} LIVE.sig=null; go('fantasy'); render(); }, 1200);
  }catch(e){ console.error('[winter switch]',e); msg('✕ '+e.message); btn.disabled=false; }
  WS.busy=false;
}

/* Dec 22: the switch saved the rosters, but the app's guard that stops one phone from changing other teams'
   line-ups kept most teams' old (Fall) line-ups. Find every Winter team whose line-up isn't a full one from its roster. */
function wsLineupProblems(){
  const ls=LIVE.E('leagueState')||{}, order=((ls.drafts||{})['2']||{}).order||[], out=[];
  for(const id of order){ const ros=(ls.rosters?.[id]||[]).map(Number), ir=ls.ir?.[id]!=null?Number(ls.ir[id]):null, act=(ls.active?.[id]||[]).map(Number);
    const need=Math.min(10, ros.filter(p=>p!==ir).length);
    if(!(act.length===need && act.every(p=>ros.includes(p) && p!==ir))) out.push({id, ros, ir}); }
  for(const id of Object.keys(ls.rosters||{})) if(!(ls.rosters[id]||[]).length && (ls.active?.[id]||[]).length) out.push({id:Number(id), ros:[], ir:null, gone:true});
  return out;
}
async function wsRepair(o){
  if(WS.busy) return; WS.busy=true;
  const st=o.querySelector('#wsst'), btn=o.querySelector('#wsfix'), msg=t=>{ st.textContent=t; }; btn.disabled=true;
  try{
    const W=LIVE.W, db=LIVE.E('db'), key=LIVE.E('LEAGUE_KEY'), ls=LIVE.E('leagueState'), now=new Date().toISOString();
    const fpg=pid=>{ const p=W.getPlayer(Number(pid)); let f=0; try{ f=+W.seasonFpPG(p&&p.name,0)||0; }catch(e){} return f; };
    const bad=wsLineupProblems(); msg(`Fixing ${bad.length} line-up(s)…`);
    await W.withLineupWrites(async()=>{
      for(const t of bad){ const pool=t.ros.filter(p=>p!==t.ir).sort((a,b)=>fpg(b)-fpg(a)), act=pool.slice(0,10), ina=t.ros.filter(p=>p!==t.ir && !act.includes(p));
        ls.active[t.id]=act; ls.inactive[t.id]=ina; ls.activeLog=ls.activeLog||{}; (ls.activeLog[t.id] ||= []).push({ts:now, active:act, run:2, fix:1}); }
      await W.saveLeagueState();
    });
    msg('Checking the save…'); await new Promise(r=>setTimeout(r,1500));
    const {data}=await db.from('leagues').select('state').eq('id',key).maybeSingle(); let s=data&&data.state; for(let i=0;i<3&&typeof s==='string';i++) s=JSON.parse(s);
    const left=bad.filter(t=>{ const a=(s?.active?.[t.id]||[]).map(Number); return t.gone ? a.length>0 : a.length!==Math.min(10,t.ros.filter(p=>p!==t.ir).length); });
    if(left.length) throw new Error(`${left.length} still not right after saving. Reload and try once more, or tell Claude.`);
    msg('✓ Every Winter line-up is set.'); say('Line-ups fixed ✓'); setTimeout(()=>{ o.remove(); try{ sync(); }catch(e){} LIVE.sig=null; render(); },1200);
  }catch(e){ console.error('[winter fix]',e); msg('✕ '+e.message); btn.disabled=false; }
  WS.busy=false;
}

/* After the switch, everyone's Fantasy page opens on the Winter Run once. */
(function(){ const t=setInterval(()=>{ try{ if(typeof LIVE==='undefined'||!LIVE.on||!LIVE.W) return; if(wsSwitched() && !S.runSw2){ S.run='winter'; S.runSw2=1; save(); render(); } if(wsSwitched()) clearInterval(t); }catch(e){} }, 2000); })();

document.head.insertAdjacentHTML('beforeend',`<style>
.wsw p,.wsw li{font-size:6.5px;line-height:2;color:var(--t2)}.wsw b{font-weight:normal;color:#fff}.wsw ol{padding-left:16px;margin:8px 0}
.wsw .bad{color:#ff5f7a}.wsw details{margin:10px 0;font-size:6.5px}.wsw summary{color:#7fd4ff;cursor:pointer;padding:6px 0}
.wsr{display:flex;flex-direction:column;gap:3px;padding:6px 0;border-top:1px solid #ffffff12;font-size:5.5px;line-height:1.7;color:var(--t2)}.wsr b{font-size:6.5px}
.wsb{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:12px}.wsst{min-height:12px;color:var(--gold)!important;margin-top:8px}
</style>`);

/* Dec 23 (Dave): commissioner renames any team (first use: Ben Powell's "Swish Factory", which MC also has) */
const RN_IDEAS = ['Mississippi Mudslide','Delta Blues','Magnolia State Ballers','Big Muddy Buckets','Mississippi Mud Pies'];
function renameTeamPop(pre){
  if(!wsIsComm()) return say('Commissioner only');
  const ls=LIVE.E('leagueState')||{}, mg=(ls.managers||[]).slice().sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name)));
  const def=pre || (mg.find(m=>/ben powell/i.test(m.display_name))||mg[0]).id;
  const o=overlay(`<div class="sheet wsw rnt"><h3>RENAME A TEAM</h3><p>Changes the team name everywhere, for everyone.</p>
    <label>TEAM</label><select id="rnm">${mg.map(m=>`<option value="${m.id}" ${String(m.id)===String(def)?'selected':''}>${m.display_name} · ${m.team_name||''}</option>`).join('')}</select>
    <label>NEW NAME</label><input id="rnn" maxlength="28" value="${RN_IDEAS[0]}">
    <div class="rnc">${RN_IDEAS.map(x=>`<button class="btn alt" data-x="${x}">${x.toUpperCase()}</button>`).join('')}</div>
    <div class="wsb"><button class="btn alt" onclick="this.closest('.ov').remove()">CANCEL</button><button class="btn" id="rngo">RENAME ▶</button></div><p class="wsst" id="wsst"></p></div>`);
  o.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{ o.querySelector('#rnn').value=b.dataset.x; });
  o.querySelector('#rngo').onclick=async()=>{ const id=Number(o.querySelector('#rnm').value), t=o.querySelector('#rnn').value.trim(), st=o.querySelector('#wsst');
    if(t.length<2) return say('Name is too short');
    st.textContent='Saving…';
    try{ const db=LIVE.E('db');
      const {data}=await db.from('managers').update({team_name:t}).eq('id',id).select('id,team_name');   // works only for your own team
      const ls=LIVE.E('leagueState'), m=(ls.managers||[]).find(x=>Number(x.id)===id);
      if(!(data&&data.length)){   // someone else's team: the league keeps the name (Dec 23, see syncManagers in app.js)
        const {data:row}=await db.from('managers').select('team_name').eq('id',id).maybeSingle();
        ls.teamNames=ls.teamNames||{}; ls.teamNames[id]={name:t, from:row?.team_name ?? m?.team_name ?? '', by:String(LIVE.mid), at:new Date().toISOString()}; }
      if(m) m.team_name=t;
      const ok=await LIVE.W.saveLeagueState(); if(ok===false) throw new Error('the league save was refused');
      st.textContent=`✓ Renamed to ${t}`; say('Team renamed ✓'); setTimeout(()=>{ o.remove(); try{ sync(); }catch(e){} render(); },1000);
    }catch(e){ console.error('[rename]',e); st.textContent='✕ Didn\'t save: '+(e.message||e); } };
}
document.head.insertAdjacentHTML('beforeend',`<style>.rnt label{display:block;font-size:6px;color:var(--t3);margin:12px 0 6px}.rnt select,.rnt input{width:100%;box-sizing:border-box;font-family:inherit;font-size:8px;padding:10px;background:#0b1430;color:#fff;border:2px solid #2a3a6a;border-radius:6px}
.rnc{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.rnc .btn{font-size:5.5px;padding:7px 8px;width:auto}</style>`);

/* ── UNDO A WAIVER MOVE (Dec 29, Dave: Maxey Lads and Mazzulla Ball both added Gillespie) ───────────────────────────
   Commissioner tool. Lists the last add/drops; UNDO takes the added player off that team and puts the dropped player
   back on its bench. The move is marked undone in the league log (it stops counting toward that week's add limit);
   nothing else changes. If the dropped player has since been picked up by someone else, the undo is refused. */
function undoWaiverPop(){
  if(!wsIsComm()) return say('Commissioner only');
  const ls=LIVE.E('leagueState')||{}, W=LIVE.W, gp=pid=>W.getPlayer(+pid)?.name||('#'+pid);
  const tn=id=>(ls.teamNames?.[id]?.name)||((ls.managers||[]).find(m=>String(m.id)===String(id))||{}).team_name||('Team '+id);
  const moves=[]; for(const [mid,L] of Object.entries(ls.waiverLog||{})){ const by={}; for(const e of L){ if(e.comm) continue; (by[e.ts] ||= {mid, ts:e.ts, date:e.date})[e.type]=e; } for(const m of Object.values(by)) if(m.add) moves.push(m); }
  moves.sort((a,b)=>String(b.ts).localeCompare(String(a.ts)));
  const when=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const o=overlay(`<div class="sheet wsw uwv"><h3>UNDO A WAIVER MOVE</h3><p>Takes the added player off that team and puts the dropped player back on its bench.</p>
    <div class="uwl">${moves.slice(0,25).map((m,i)=>`<div class="uwr ${m.add.undone?'dn':''}"><div><b>${tn(m.mid)}</b><small>${when(m.ts)}</small>
      <span>+ ${gp(m.add.pid)}${m.drop?` · − ${gp(m.drop.pid)}`:''}</span></div>${m.add.undone?'<i>UNDONE</i>':`<button class="btn alt" data-i="${i}">UNDO</button>`}</div>`).join('')}</div>
    <p class="wsst" id="wsst"></p><div class="wsb"><button class="btn alt" onclick="this.closest('.ov').remove()">CLOSE</button></div></div>`);
  o.querySelectorAll('[data-i]').forEach(b=>b.onclick=async()=>{ const m=moves[+b.dataset.i], st=o.querySelector('#wsst');
    if(b.dataset.sure!=='1'){ b.dataset.sure='1'; b.textContent='SURE?'; st.textContent=`Tap SURE? to take ${gp(m.add.pid)} off ${tn(m.mid)}${m.drop?` and give back ${gp(m.drop.pid)}`:''}.`; return; }
    b.disabled=true; st.textContent='Saving…';
    try{ await W.loadLeagueState(); const L=LIVE.E('leagueState'), mid=m.mid, add=m.add.pid, drop=m.drop?.pid;
      if(drop!=null){ const own=Object.entries(L.rosters||{}).find(([id,r])=>String(id)!==String(mid)&&(r||[]).map(String).includes(String(drop))); if(own) throw new Error(`${gp(drop)} is now on ${tn(own[0])}`); }
      await W.withLineupWrites(async()=>{
        const rm=a=>(a||[]).filter(p=>String(p)!==String(add));
        L.rosters[mid]=rm(L.rosters[mid]); if(L.active?.[mid]) L.active[mid]=rm(L.active[mid]); if(L.inactive?.[mid]) L.inactive[mid]=rm(L.inactive[mid]);
        if(L.ir && String(L.ir[mid])===String(add)) L.ir[mid]=null;
        if(drop!=null && !(L.rosters[mid]||[]).map(String).includes(String(drop))){ L.rosters[mid].push(drop); (L.inactive ||= {})[mid]=[...(L.inactive[mid]||[]), drop]; }
        for(const e of (L.waiverLog?.[mid]||[])) if(e.ts===m.ts){ e.undone=true; e.comm=true; e.undoneBy=String(LIVE.mid); e.undoneAt=new Date().toISOString(); }
        try{ const ws=new Date(String(m.date).replace(/(\d{4})(\d{2})(\d{2})/,'$1-$2-$3')+'T12:00:00'); const k=Object.keys(L.waiverWeekCount||{}).filter(k=>k.startsWith(mid+'_')).sort().reverse().find(k=>+k.split('_')[1]<=ws.getTime()); if(k&&L.waiverWeekCount[k]>0) L.waiverWeekCount[k]--; }catch(e){}
        const ok=await W.saveLeagueState(); if(ok===false) throw new Error('the league save was refused'); });
      st.textContent=`✓ Undone · ${gp(add)} off ${tn(mid)}${drop!=null?`, ${gp(drop)} back on the bench`:''}`; say('Move undone ✓');
      try{ sync(); }catch(e){} render(); b.replaceWith(Object.assign(document.createElement('i'),{textContent:'UNDONE'}));
    }catch(e){ console.error('[undo waiver]',e); st.textContent='✕ Didn\'t undo: '+(e.message||e); b.disabled=false; } });
}
document.head.insertAdjacentHTML('beforeend',`<style>.uwl{display:flex;flex-direction:column;gap:6px;max-height:52vh;overflow:auto;margin:10px 0}
.uwr{display:flex;align-items:center;gap:8px;background:#0b1430;border:2px solid #1f2a4a;border-radius:8px;padding:8px}.uwr>div{flex:1;min-width:0}
.uwr b{display:block;font-weight:normal;font-size:7px;color:#fff}.uwr small{display:block;font-size:5px;color:var(--t3);margin:3px 0}.uwr span{font-size:6px;color:var(--t2);line-height:1.6}
.uwr .btn{width:auto;font-size:6px;padding:8px 10px}.uwr i{font-style:normal;font-size:5.5px;color:var(--t3)}.uwr.dn{opacity:.5}</style>`);
