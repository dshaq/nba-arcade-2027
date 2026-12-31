/* NBA Arcade · test site · FANTASY
   Tabs: MATCH-UP · ROSTER · WAIVERS · SCHEDULE · STANDINGS.
   Roster and Waivers each have QUICK (default, one screen) and FULL (like the live site). */

const FZ = {tab:'roster', sel:null, drop:false, view:0, day:TODAY_I, fpm:null, wk:MU.week, wsel:null, wq:'', wteam:'', wall:false, wsort:'fp', whide:false, wrook:false, wpg:0, wavail:true, wf:null, rdrop:false, ssort:'wl'};
S.run ||= 'fall';
S.rq ||= 'quick'; S.wq ||= 'quick';
S.wv ||= {used:1, scouted:['Saddiq Bey'], log:[{t:'ADD',n:'Dyson Daniels',d:'Nov 3'},{t:'DROP',n:'Klay Thompson',d:'Nov 3'}]};

/* ── Battle text: (1) a highlight from yesterday, (2) the score, (3) who plays today ──
   {hi} {hifp} = your top scorer yesterday · {ohi} {ohifp} = theirs · {opp} = opponent
   {d} = points between you · {n} = your players with a game today · {first} {time} = first to tip off */
const BATTLE = {
  highlight: [
    '{hi} went off for {hifp} FP yesterday.',
    'Yesterday belonged to {hi}: {hifp} FP.',
    '{hi} put up {hifp} last night. Somebody check the rim.',
    'Highlight of the night: {hi}, {hifp} FP, zero mercy.',
    '{hi} logged {hifp} FP last night. The legend grows.',
    'Quiet night for most of the squad, but {hi} still dropped {hifp}.',
    '{hi} carried the team yesterday with {hifp} FP.',
    '{ohi} hit you with {ohifp} FP yesterday. Don\'t let it happen twice.',
    '{opp}\'s {ohi} scored {ohifp} last night. Respect, but get back on D.',
    '{hi} ({hifp} FP) outscored {opp}\'s best player yesterday.',
  ],
  scoreLead: [
    'You lead {opp} by {d}. Keep the pressure on.',
    'Up {d}. {opp} is checking the waiver wire.',
    '{d} points of daylight between you and {opp}.',
    'You\'re ahead by {d}. Don\'t take your foot off the gas.',
  ],
  scoreClose: [
    'It\'s tight: {d} points between you and {opp}.',
    'One big night flips this. Only {d} in it.',
    'Neck and neck with {opp}. {d} points separate you.',
  ],
  scoreTrail: [
    '{opp} leads by {d}. Very catchable.',
    'Down {d} to {opp}. Time for a comeback story.',
    '{opp} is up {d}. Your bench is restless.',
    'You trail by {d}. Plenty of week left.',
  ],
  today: [
    '{n} of your players take the floor today.',
    '{n} players suit up for you today. {first} tips off first at {time}.',
    '{n} of yours are playing today. Set your line-up before tip-off.',
    '{n} active players have games today.',
  ],
  todayNone: ['Nobody on your team plays today. Rest up.'],
};
let btI = 0;
function battleText(){
  const pick = (arr,k) => arr[Math.floor(hsh(k+TODAY+MU.week)*arr.length)];   // one set of lines per day
  const mine = myNames().map(P).sort((a,b)=>b.yd-a.yd)[0], theirs = OTHER[1].map(P).sort((a,b)=>b.yd-a.yd)[0];
  const d = Math.abs(MU.me-MU.opp), lead = MU.me-MU.opp;
  const playing = S.fl.act.filter(plays).map(P).sort((a,b)=>GAMES[a.t].time.localeCompare(GAMES[b.t].time));
  const sc = d<=20 ? BATTLE.scoreClose : lead>0 ? BATTLE.scoreLead : BATTLE.scoreTrail;
  const fill = s => s.replace(/{hi}/g, mine.s.charAt(0)+mine.s.slice(1).toLowerCase()).replace(/{hifp}/g, mine.yd)
    .replace(/{ohi}/g, theirs.s.charAt(0)+theirs.s.slice(1).toLowerCase()).replace(/{ohifp}/g, theirs.yd)
    .replace(/{opp}/g, OPP.team).replace(/{d}/g, d).replace(/{n}/g, playing.length)
    .replace(/{first}/g, playing[0] ? playing[0].s.charAt(0)+playing[0].s.slice(1).toLowerCase() : '').replace(/{time}/g, playing[0] ? GAMES[playing[0].t].time : '');
  if(TODAY_I===0 || FZ.mon) return mondayText(pick);
  return [pick(BATTLE.highlight,'h'), pick(sc,'s'), playing.length ? pick(BATTLE.today,'t') : BATTLE.todayNone[0]].map(fill).join(' ');
}
/* Monday: a fresh week, so no talk of yesterday. Two sentences built from the opponent's
   record and streak, players trending on your side, and anyone newly OUT. */
const oppIdx = () => { const i=TEAMS.findIndex(t=>t.team===OPP.team); return i>0?i:1; };
function oppStreak(){
  if(typeof LIVE!=='undefined' && LIVE.on) return null;
  let k=0, kind=null;
  for(let wk=MU.week-1; wk>=1; wk--){ if(!SCORES[wk]) continue; const i=oppIdx(), j=weekPairs(wk).findIndex(pr=>pr.includes(i)); if(j<0) continue;
    const pr=weekPairs(wk)[j], sc=SCORES[wk][j], me=pr.indexOf(i), won=sc[me]>sc[1-me];
    if(kind==null) kind=won; if(won!==kind) break; k++; }
  return kind==null ? null : {won:kind, n:k};
}
function mondayText(pick){
  const r=record(oppIdx()), st=oppStreak(), T=OPP.team, mine=myNames().map(P);
  const hot=mine.filter(p=>!isOut(p.n)).sort((a,b)=>(b.l5-b.f)-(a.l5-a.f))[0], out=mine.filter(p=>isOut(p.n));
  const nmP = p => p.s.charAt(0)+p.s.slice(1).toLowerCase();
  const opp = [
    `${T} comes in at ${r.w}-${r.l}.`,
    st&&st.n>1 ? (st.won?`${T} has won ${st.n} straight. Somebody has to stop them.`:`${T} has dropped ${st.n} in a row and will be desperate.`) : `${T} (${r.w}-${r.l}) is your test this week.`,
  ];
  const you = [
    hot && hot.l5>hot.f ? `${nmP(hot)} is heating up at ${hot.l5} FP/G over his last 5.` : null,
    out.length ? `${out.map(nmP).join(' and ')} ${out.length>1?'are':'is'} OUT to start the week, so check your line-up.` : null,
    `A new week, a clean slate: every point counts from here.`,
  ].filter(Boolean);
  return pick(opp,'mo') + ' ' + pick(you.slice(0, you.length>1?you.length-1:1),'my');
}
function nextLine(){ clearTimeout(FZ._tw); FZ._typed=1; typewrite(document.getElementById('dlg'), battleText(), 45); }   // tap = type it out again

/* ── Roster moves ─────────────────────────────────────────────────────────── */
const getSlot = pos => { const F=FL(); return ({a:F.act, b:F.bench, i:F.ir})[pos[0]][+pos.slice(1)]; };
const setSlot = (pos,n) => { const F=FL(); ({a:F.act, b:F.bench, i:F.ir})[pos[0]][+pos.slice(1)] = n; };
const nm = n => { const p=P(n); return p.s.charAt(0)+p.s.slice(1).toLowerCase(); };
function recs(){
  const A=S.fl.act, out=[], used=new Set(), lk=n=>typeof lockedN==='function'&&lockedN(n);
  A.forEach((n,i)=>{ if(n && isOut(n) && !S.fl.ir[0] && !out.length) { out.push({from:'a'+i, to:'i0', a:n, why:`${nm(n)} is OUT · move him to IR`}); used.add('a'+i); } });
  let bench = S.fl.bench.map((n,i)=>({n,pos:'b'+i})).filter(x=>plays(x.n) && !lk(x.n)).sort((x,y)=>P(y.n).f-P(x.n).f);
  A.forEach((n,i)=>{ if(!n){ const b=bench.shift(); if(b) out.push({from:b.pos, to:'a'+i, a:b.n, why:`Open slot · start ${nm(b.n)} (${GAMES[P(b.n).t].time})`}); } });
  const idle = A.map((n,i)=>({n,pos:'a'+i})).filter(x=>x.n && !used.has(x.pos) && !plays(x.n) && !lk(x.n)).sort((x,y)=>P(x.n).f-P(y.n).f);
  idle.forEach(x=>{ const b=bench.shift(); if(b) out.push({from:b.pos, to:x.pos, a:b.n, b:x.n, why:`${nm(x.n)} ${isOut(x.n)?'is OUT':'has no game'} · ${nm(b.n)} plays ${GAMES[P(b.n).t].time}`}); });
  const weak = A.map((n,i)=>({n,pos:'a'+i})).filter(x=>plays(x.n) && !lk(x.n)).sort((x,y)=>P(x.n).f-P(y.n).f);
  bench.forEach(b=>{ const w=weak[0]; if(w && P(b.n).f > P(w.n).f+1){ weak.shift(); out.push({from:b.pos, to:w.pos, a:b.n, b:w.n, why:`${nm(b.n)} averages ${P(b.n).f} FP/G · ${nm(w.n)} ${P(w.n).f}`}); } });
  /* a move is only possible if neither player's game has started; locked ones can't block today's task */
  const free = n => !n || !(typeof lockedN==='function' && lockedN(n));
  return out.filter(r=>free(r.a) && free(r.b));
}
function swapPos(a,b){
  if(!dayEditable(a,b)) return false;
  const na=getSlot(a), nb=getSlot(b), prev=S.fl.act.filter(Boolean);
  if(b[0]==='i' && na && !isOut(na)){ say('Only OUT players can go on IR'); return false; }
  if(a[0]==='i' && nb && !isOut(nb)){ say('Only OUT players can go on IR'); return false; }
  setSlot(a,nb); setSlot(b,na); dayCommit(prev); return true;
}
function doRec(k){ const r=recs()[k]; if(!r) return; if(swapPos(r.from,r.to)){ render(); say(r.to==='i0'?`${nm(r.a)} moved to IR`:`${nm(r.a)} is in`); lineupCheck(); } }
function lineupCheck(){ if(!recs().length && !S.done.lineup) setTimeout(()=>complete('lineup', document.querySelector('.qgrid')||document.querySelector('.rlist')), 250); }
function fzTap(pos){
  if(S.rq==='full' && FZ.view!==0) return;
  if(FZ.sel==null){ FZ.sel=pos; render(); return; }
  if(FZ.sel===pos){ FZ.sel=null; render(); return; }
  const a=FZ.sel; FZ.sel=null;
  if(swapPos(a,pos)){ render(); say('Swapped'); lineupCheck(); } else render();
}

/* ── page ─────────────────────────────────────────────────────────────────── */
/* Dec 21 (Dave): opening Roster always lands on YOUR team and TODAY (not the last team/day you looked at) */
function rosterHome(){ FZ.view=0; FZ.day=TODAY_I; FZ._dv=null; }
function openFantasy(tab='roster'){
  if(cur!=='fantasy'){ FZ.tab=tab; FZ.sel=null; FZ.view=0; }
  if(FZ.tab==='roster') rosterHome();
  const wk=weekKey(), first = S.vsWeek!==wk && !(typeof LIVE!=='undefined' && LIVE.state==='connecting');
  go('fantasy').then(()=>{ if(first){ S.vsWeek=wk; save(); vsSplash(); } });
}
function leagueSwitcher(){
  const L = LEAGUES.find(l=>l.id===S.league)||LEAGUES[0];
  return `<div class="lsw"><button onclick="FZ.drop=!FZ.drop;render()"><b>${L.name}</b> ▾</button>
    ${FZ.drop?`<div class="ldrop"><div class="cap">CHOOSE DIFFERENT LEAGUE</div>
      ${LEAGUES.map(l=>`<a class="${l.id===S.league?'on':''}" onclick="pickLeague('${l.id}')">${l.name}<small>${l.team.toUpperCase()} · ${l.rec} · ${l.place}</small></a>`).join('')}
      <a class="add" onclick="addLeague()">ADD LEAGUE +</a></div>`:''}</div>`;
}
const qfToggle = key => `<div class="qf">${['quick','full'].map(v=>`<button class="${S[key]===v?'on':''}" onclick="S.${key}='${v}';FZ.sel=null;FZ.wsel=null;save();render()">${v.toUpperCase()}</button>`).join('')}</div>`;
function fantasy(){
  const tabs = [['battle','MATCH-UP'],['roster','ROSTER'],['waivers','WAIVERS'],['trades','TRADES'],['sched','SCHEDULE'],['stand','STANDINGS']];
  const body = {battle:fzBattle, roster:rosterStage, waivers:wvPage, trades:()=>typeof tradesPage==='function'?tradesPage():'', sched:fzSched, stand:fzStand, tx:txPage}[FZ.tab]();
  const head = runHead();
  const wl = typeof LIVE!=='undefined' && LIVE.on && LIVE.run>=2;   // Dec 22: the league is on the Winter Run
  if(S.run==='winter' && !wl) return mframe('fz run-winter','FANTASY', winterBody(), head);
  if(S.run==='fall' && wl) return mframe('fz run-fall','FANTASY', fallBody(), head);
  return mframe('fz run-'+S.run+(FZ.tab==='roster'&&S.rq==='quick'||FZ.tab==='waivers'?' quick':''),'FANTASY', `<div class="mtabs t5 t6">${tabs.map(([k,l])=>`<button class="${FZ.tab===k?'on':''}" onclick="FZ.tab='${k}';FZ.sel=null;FZ.wsel=null;FZ.drop=false;if('${k}'==='roster')rosterHome();render()">${l}${k==='trades'&&window.tradeAlert&&tradeAlert()?'<i class="tdot"></i>':''}</button>`).join('')}</div>${body}`, head);
}

/* Run picker beside the title: Fall Run now, Winter Run after the December draft.
   The little bar is the live site's run progress, one segment per week. */
const RUNS_N = {fall:{name:'FALL RUN', weeks:9, dates:'OCT 20 – DEC 20'}, winter:{name:'WINTER RUN', weeks:8, dates:'DEC 28 – FEB 21'}};
function runHead(){
  const wl = typeof LIVE!=='undefined' && LIVE.on && LIVE.run>=2;
  const R0=RUNS_N[S.run], tot=R0.weeks, fin=S.run==='fall'&&wl, wk=fin?tot+1:(S.run==='fall'||wl)&&!LIVE.pre?MU.week:0;
  return `<div class="runh"><button class="rsel" onclick="FZ.rdrop=!FZ.rdrop;render()">${R0.name} ▾</button>
    <div class="rprog"><div class="rtx"><span>${fin?'FINAL · 9 WEEKS':wk?`WEEK ${wk} OF ${tot}`:'<b class="blink2" style="font-weight:normal">STARTS DEC 28</b>'}</span></div><div class="rsegs">${Array.from({length:tot},(_,i)=>`<i class="${i<wk-1?'on':i===wk-1?'cur':''}"></i>`).join('')}</div></div>
    ${FZ.rdrop?`<div class="ldrop rdrop">${Object.entries(RUNS_N).map(([k,r])=>`<a class="${S.run===k?'on':''}" onclick="S.run='${k}';FZ.rdrop=false;save();render()">${r.name}<small>${r.dates}${k==='winter'||(typeof LIVE!=='undefined'&&LIVE.on&&LIVE.run>=2)?'':` · ${(()=>{const m=standings().find(t=>t.me)||{w:0,l:0};return m.w+'-'+m.l;})()}`}</small></a>`).join('')}</div>`:''}</div>`;
}
/* After the Winter switch: the Fall Run, final (standings + every result, read only) */
function fallBody(){
  const W=LIVE.W, ls=LIVE.E('leagueState')||{}, mid=String(LIVE.mid), mg=ls.managers||[], nm=id=>{ const m=mg.find(x=>String(x.id)===String(id)); return m?(m.team_name||m.display_name||'?'):'?'; };
  let st=[]; try{ st=W.fantasyStandings(1); }catch(e){}
  const sch=(ls.schedule||{})['1']||[];
  return `<div class="zbox fallf"><b>FALL RUN · FINAL</b><p class="dim">OCT 20 – DEC 20 · 9 WEEKS · ${st.length} TEAMS</p>
    <div class="fst"><div class="fsh"><span>#</span><span>TEAM</span><span>W-L</span><span>FP</span></div>${st.map((r,k)=>`<div class="fsr ${String(r.id)===mid?'me':''}"><span>${k+1}</span><span>${String(nm(r.id)).toUpperCase()}</span><span>${r.wins}-${r.losses}${r.ties?'-'+r.ties:''}</span><span>${Math.round(r.fp)}</span></div>`).join('')}</div></div>
    <div class="zbox fallf"><b>RESULTS</b>${sch.map((w,i)=>`<div class="fwk"><div class="fwh">WEEK ${i+1}</div>${w.map(x=>{ const hw=String(x.winner)===String(x.home), aw=String(x.winner)===String(x.away);
      return `<div class="fwm ${[String(x.home),String(x.away)].includes(mid)?'me':''}"><span class="${aw?'w':''}">${String(nm(x.away)).toUpperCase()}</span><b>${x.awayFP!=null?Math.round(x.awayFP):'–'}</b><i>@</i><b>${x.homeFP!=null?Math.round(x.homeFP):'–'}</b><span class="${hw?'w':''}">${String(nm(x.home)).toUpperCase()}</span></div>`; }).join('')}</div>`).join('')}</div>
    <button class="btn" onclick="S.run='winter';save();render()">WINTER RUN ▶</button>
    <style>.fallf .fst{margin-top:10px}.fsh,.fsr{display:grid;grid-template-columns:20px minmax(0,1fr) 44px 44px;gap:6px;padding:6px 2px;font-size:6px}.fsh{color:var(--t3)}
    .fsr{border-top:1px solid #ffffff10}.fsr span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fsr.me{color:var(--green)}
    .fwk{margin-top:10px}.fwh{font-size:6.5px;color:var(--mc);margin-bottom:4px}.fwm{display:grid;grid-template-columns:minmax(0,1fr) 30px 10px 30px minmax(0,1fr);gap:4px;font-size:5.5px;padding:4px 0;border-top:1px solid #ffffff0d;color:var(--t2)}
    .fwm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fwm span:last-child{text-align:right}.fwm span.w{color:#fff}.fwm b{font-weight:normal;color:var(--t1);text-align:center}.fwm i{font-style:normal;color:var(--t3);text-align:center}.fwm.me{background:#39ff6a0d}</style>`;
}
function winterBody(){
  const W=S.winter;
  if(W && W.picks?.length) return `<div class="zbox wint"><b>WINTER RUN ROSTER</b><p class="dim">FROM YOUR DRAFT · ${W.picks.length} PLAYERS · DEC 28 – FEB 21</p>
    <div class="tgrid wros">${W.picks.map(n=>`<div class="tt" data-pn="${String(n).replace(/"/g,'&quot;')}" onclick="openPlayer(this.dataset.pn)"><div class="ph cw">${scard(n,{noTap:1,fm:'AVG',gl:P(n).p})}</div></div>`).join('')}</div>
    <button class="btn alt" onclick="go('draft')" style="margin-top:12px">DRAFT RESULTS ▶</button></div>`;
  return `<div class="zbox wint"><div class="snow">❄</div><b>WINTER RUN</b><p>A brand-new team for everyone. The Winter draft is Saturday, Dec 20 at 8 PM ET, and your new roster shows up here once it's done.</p><button class="btn alt" onclick="go('draft')" style="margin-bottom:10px">GO TO THE DRAFT ROOM ▶</button>
    <p class="dim">DEC 28 – FEB 21 · 8 WEEKS</p><button class="btn" onclick="S.run='fall';save();render()">◀ BACK TO THE FALL RUN</button></div>`;
}
/* The biggest threat on the other side today: their best FP/G player with a game, plus a boss nickname. */
const NICKS = {C:['THE IRON TOWER','RIM REAPER','THE GLASS EATER','BIG BOSS'], F:['THE BULLDOZER','SKY STRIKER','THE JUGGERNAUT','STORM BRINGER'], G:['THE SNIPER','QUICKSILVER','SHADOW STEP','THE BLUR']};
function threat(){
  const ros=(OTHER[oppIdx()]||[]).filter(n=>{ try{ return plays(n); }catch(e){ return false; } }).map(P).sort((a,b)=>b.f-a.f);
  const p=ros[0]; if(!p) return null;
  const pos=String(p.p||'G').includes('C')?'C':String(p.p||'').includes('F')?'F':'G', L=NICKS[pos];
  const own=((window.MU_LAB||{}).boss||{})[p.n];   // Dec 29: Match-up Lab boss names; blank = a random one as before
  return {p, nick:own?String(own).toUpperCase():L[Math.floor(hsh(p.n+'nick')*L.length)]};
}

/* calendar week (Monday's date, ET): the VS splash plays once per week */
function weekKey(){ const [y,m,d]=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).split('-').map(Number); const t=new Date(Date.UTC(y,m-1,d)); t.setUTCDate(t.getUTCDate()-((t.getUTCDay()+6)%7)); return t.toISOString().slice(0,10); }

/* MATCH-UP */
function fzBattle(){
  const tot=Math.max(1,MU.me+MU.opp), playing=S.fl.act.filter(plays), t=threat();
  const views=['score','days']; /* Dec 16: Today's Boss parked for now */ FZ.mu=Math.min(FZ.mu||0, views.length-1); const v=views[FZ.mu];
  const panel = v==='score' ? `<div class="boss"><div class="sp" id="bossSp"></div><div>
        <div class="bn">${OPP.name.toUpperCase()}'S<b>${OPP.team.toUpperCase()}</b></div>
        <div class="bhp two"><i style="width:${100*MU.me/tot}%"></i><span style="width:${100*MU.opp/tot}%"></span></div>
        <div class="bsc"><b class="${MU.me>=MU.opp?'up':''}">${MU.me}</b><i>YOU</i>–<span class="${MU.opp>MU.me?'up':''}">${MU.opp}</span><i>THEM</i></div>
      </div></div>`
    : v==='days' ? `<div class="rooms in">${days().map(d=>`<div class="room ${d.r==='W'?'w':d.r==='L'?'l':''} ${d.live?'live':''} ${d.today&&!d.live&&!(typeof LIVE!=='undefined'&&LIVE.pre)?'tdy':''}">${d.d}${d.me!=null?`<b>${d.me}</b><b>${d.op}</b>`:'<b>·</b>'}</div>`).join('')}</div>`
    : `<div class="threat" data-own="1" onclick="event.stopPropagation();openPlayer('${t.p.n.replace(/'/g,"\\'")}')"><div class="ph cw">${scard(t.p.n,{noTap:1,noinj:1})}</div><div><span>TODAY'S BOSS</span><b>“${t.nick}”</b><small>${t.p.n.toUpperCase()}</small><small>${t.p.f} FP/G · ${gameTxt(t.p.n)}</small></div></div>`;
  const lab = {score:'MATCH-UP', days:'SCORE BY DAY', boss:"TODAY'S BOSS"};
  return `<div class="zbox mucar mus${S.mus||1}"><span class="zl">WEEK ${MU.week} · ${fmtD(WEEK_START(MU.week)).toUpperCase()} – ${fmtD(new Date(+WEEK_START(MU.week)+6*864e5)).toUpperCase()}</span>
      <div class="mudots">${views.map((x,i)=>`<i class="${i===FZ.mu?'on':''}" onclick="FZ.mu=${i};render()">${lab[x]}</i>`).join('')}</div>
      <div class="muc"><button class="muarr" onclick="FZ.mu=(${FZ.mu}+${views.length-1})%${views.length};render()" aria-label="Previous">◀</button>
        <div class="mupan v-${v}">${panel}</div>
        <button class="muarr" onclick="FZ.mu=(${FZ.mu}+1)%${views.length};render()" aria-label="Next">▶</button></div></div>
    <div class="dlg" id="dlg" onclick="nextLine()" title="Tap to replay"></div>
    ${ptBox(playing)}
`;
}

/* Dec 30 (Dave + Dan): PLAYING TODAY shows both sides. MY TEAM in green, THEIR TEAM in red.
   It swaps between the two on its own every few seconds until you tap a tab. */
function ptBox(mine){
  const tm=n=>{ const m=String((GAMES[P(n).t]||{}).time||'').match(/(\d+):(\d+)/); if(!m) return 9999; let h=+m[1]; if(h<11) h+=12; return h*60+ +m[2]; }, byTip=a=>a.slice().sort((x,y)=>tm(x)-tm(y));   // tip-off order (evening games)
  const theirs=byTip((OTHER[oppIdx()]||[]).filter(n=>{ try{ return plays(n); }catch(e){ return false; } }));
  const side=FZ.pt||'me', cap=n=>{ const p=P(n); let g=''; try{ g=gameTxt(n); }catch(e){} return `${p.n.toUpperCase()}|${g} · ${p.f} FP/G`.replace(/"/g,'&quot;'); };   /* Dec 31: name on line 1, tip-off + FP/G on line 2 */
  const row=(L,none)=>L.length?L.map(n=>`<div class="ptc" data-cap="${cap(n)}"><div class="ph cw">${scard(P(n).n,{noinj:1})}</div></div>`).join(''):`<span class="ptnone">${none}</span>`;
  return `<div class="zbox ptb pt-${side}" id="ptb"><span class="zl">PLAYING TODAY</span>
    <div class="ptt"><button class="me" onclick="ptSet('me')">MY TEAM · ${mine.length}</button><button class="them" onclick="ptSet('them')">THEIR TEAM · ${theirs.length}</button><button class="ptpl ${FZ.ptPin?'':'on'}" onclick="ptPlay()" aria-label="${FZ.ptPin?'Play the show':'Pause the show'}">${FZ.ptPin?'▶':'❚❚'}</button></div>
    <div class="ptw"><div class="tonight ptp me">${row(byTip(mine),'Nobody on your team plays today')}</div><div class="tonight ptp them">${row(theirs,'Nobody on their team plays today')}</div>
      <div class="ptban"><b></b></div></div>
    <div class="ptcap">&nbsp;</div></div>`;
}
/* Dec 30 (Dan): a little show. The spotlight walks down your players one by one (the row scrolls to follow),
   then a banner wipes over to THEIR TEAM and walks theirs, and round again. Tap a tab to stop the show on that side;
   touching the row pauses it for a bit. */
const PT = {k:-1, hold:0, t:0};
function ptPaint(b){ const side=FZ.pt||'me', pane=b.querySelector('.ptp.'+side), cards=[...pane.querySelectorAll('.ptc')];
  b.querySelectorAll('.ptc.on').forEach(c=>c.classList.remove('on'));
  const c=cards[PT.k]; b.classList.toggle('spot', !!c && !FZ.ptPin);
  if(c){ c.classList.add('on'); pane.scrollTo({left:Math.max(0,c.offsetLeft-(pane.clientWidth-c.offsetWidth)/2),behavior:'smooth'}); }
  const cp=b.querySelector('.ptcap'); if(cp){ cp.innerHTML = c ? c.dataset.cap.split('|').map(x=>x.replace(/</g,'&lt;')).join('<br>') : '&nbsp;'; cp.className='ptcap '+side+(c?' in':''); } }
function ptSide(b, side){ FZ.pt=side; b.classList.toggle('pt-me',side==='me'); b.classList.toggle('pt-them',side==='them'); }
function ptPlBtn(b){ const x=b&&b.querySelector('.ptpl'); if(x){ x.textContent=FZ.ptPin?'▶':'❚❚'; x.classList.toggle('on',!FZ.ptPin); x.setAttribute('aria-label',FZ.ptPin?'Play the show':'Pause the show'); } }
/* Dec 30: the ▶ button starts the show again (❚❚ stops it where it is) */
function ptPlay(){ const b=document.getElementById('ptb'); if(FZ.ptPin){ FZ.ptPin=0; PT.hold=0; PT.k=-1; ptPlBtn(b); } else ptSet(FZ.pt||'me'); }
function ptSet(k){ FZ.pt=k; FZ.ptPin=1; PT.k=-1; const b=document.getElementById('ptb'); if(b){ ptPlBtn(b); ptSide(b,k); b.classList.remove('spot'); b.querySelectorAll('.ptc.on').forEach(c=>c.classList.remove('on')); const cp=b.querySelector('.ptcap'); if(cp) cp.innerHTML='&nbsp;'; } }
document.addEventListener('pointerdown', e=>{ if(e.target.closest && e.target.closest('#ptb .tonight')) PT.hold=Date.now()+8000; }, true);
setInterval(()=>{ if(FZ.ptPin||document.hidden) return; const b=document.getElementById('ptb'); if(!b||Date.now()<PT.hold) return;
  if(b!==PT.b){ PT.b=b; PT.k=-1; }   // a fresh render: pick up where the side is
  const side=FZ.pt||'me', n=b.querySelectorAll('.ptp.'+side+' .ptc').length;
  if(PT.k < n-1){ PT.k++; ptPaint(b); return; }
  /* end of this side: banner wipe to the other team */
  const to=side==='me'?'them':'me', ban=b.querySelector('.ptban');
  PT.k=-1; ptPaint(b);
  if(ban){ ban.className='ptban '+to; ban.querySelector('b').textContent = to==='me'?'MY TEAM':'THEIR TEAM';
    /* Dec 30 (Dave): no hard banner. A soft drift of star dust in the team's colour, and the name glows in and out */
    ban.querySelectorAll('i').forEach(x=>x.remove());
    for(let k=0;k<34;k++){ const d=document.createElement('i'), sz=1.5+Math.random()*3.5;
      d.style.cssText=`left:${Math.random()*100}%;top:${10+Math.random()*80}%;width:${sz}px;height:${sz}px;animation-delay:${(Math.random()*.7).toFixed(2)}s;animation-duration:${(1.1+Math.random()*.8).toFixed(2)}s;--dx:${(Math.random()*30-15).toFixed(0)}px;--dy:${(-10-Math.random()*26).toFixed(0)}px`;
      ban.appendChild(d); }
    void ban.offsetWidth; ban.classList.add('run'); }
  setTimeout(()=>{ if(!FZ.ptPin&&b.isConnected){ ptSide(b,to); const p=b.querySelector('.ptp.'+to); if(p) p.scrollTo({left:0}); } }, 700);
}, 1700);
document.head.insertAdjacentHTML('beforeend',`<style>
.ptc{transition:transform .35s cubic-bezier(.2,1.4,.4,1),opacity .35s,filter .35s}
.ptb.spot .ptp .ptc{opacity:.45;filter:saturate(.5)}
.ptb.spot .ptp .ptc.on{opacity:1;filter:none;transform:translateY(-6px) scale(1.12);z-index:3}
.ptb.pt-me .ptc.on .rc16,.ptb.pt-me .ptc.on .k{filter:drop-shadow(0 0 10px rgba(57,255,106,.75))}
.ptb.pt-them .ptc.on .rc16,.ptb.pt-them .ptc.on .k{filter:drop-shadow(0 0 10px rgba(255,61,90,.8))}
.ptw{position:relative}
.ptban{position:absolute;inset:0;z-index:6;display:grid;place-items:center;pointer-events:none;opacity:0}
.ptban.run{opacity:1}
.ptban b{position:relative;z-index:2;font-weight:normal;font-size:13px;letter-spacing:.14em;white-space:nowrap;opacity:0}
.ptban.me b{color:#c9ffd9;text-shadow:0 0 6px #39ff6a,0 0 16px #39ff6a,0 0 30px rgba(57,255,106,.6)}
.ptban.them b{color:#ffd6dc;text-shadow:0 0 6px #ff3d5a,0 0 16px #ff3d5a,0 0 30px rgba(255,61,90,.6)}
.ptban.run b{animation:ptname 1.7s ease-in-out forwards}
.ptban::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(4,7,20,.8),rgba(4,7,20,0) 72%);opacity:0}.ptban.run::before{animation:ptname 1.7s ease-in-out forwards}
@keyframes ptname{0%{opacity:0;transform:scale(.92);filter:blur(4px)}30%,62%{opacity:1;transform:scale(1);filter:blur(0)}100%{opacity:0;transform:scale(1.05);filter:blur(3px)}}
.ptban i{position:absolute;border-radius:50%;opacity:0;animation-name:ptdust;animation-timing-function:ease-out;animation-fill-mode:forwards}
.ptban.me i{background:#b9ffcc;box-shadow:0 0 6px 1px #39ff6a}.ptban.them i{background:#ffc2cc;box-shadow:0 0 6px 1px #ff3d5a}
@keyframes ptdust{0%{opacity:0;transform:translate(0,0) scale(.3)}25%{opacity:1;transform:translate(calc(var(--dx)*.3),calc(var(--dy)*.3)) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.4)}}
.ptw>.ptp{transition:opacity .6s ease,filter .6s ease!important;transform:none!important}
/* Dec 30 (Dave): no hard edges. The row fades out at both ends, and there's room above and below so the lifted card's glow isn't clipped */
.ptb .ptp.tonight{padding:30px 22px 20px!important;margin:-12px -10px -8px;scroll-padding:0 22px;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 26px,#000 calc(100% - 26px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 26px,#000 calc(100% - 26px),transparent 100%)}
.ptb .ptp.tonight::after{content:'';flex:none;width:8px}
.ptb.pt-me .ptp.them,.ptb.pt-them .ptp.me{filter:blur(3px)}
.ptcap{height:30px;overflow:hidden;line-height:1.8;text-wrap:balance;text-align:center;font-size:6.5px;margin-top:8px;color:var(--t3);opacity:0;transform:translateY(4px);transition:opacity .3s,transform .3s}
.ptcap.in{opacity:1;transform:none}.ptcap.me{color:#39ff6a}.ptcap.them{color:#ff7a8c}
@media (prefers-reduced-motion:reduce){.ptban i{display:none}.ptc{transition:none}}
</style>`);
document.head.insertAdjacentHTML('beforeend',`<style>
.ptb{transition:border-color .4s,box-shadow .4s}
.ptb.pt-me{border-color:#39ff6a!important;box-shadow:0 0 18px rgba(57,255,106,.22)}
.ptb.pt-them{border-color:#ff3d5a!important;box-shadow:0 0 18px rgba(255,61,90,.25)}
.ptb.pt-me .zl{color:#39ff6a}.ptb.pt-them .zl{color:#ff3d5a}
.ptt{display:flex;gap:6px;margin:2px 0 10px}
.ptt button{flex:1;font:inherit;font-size:6.5px;padding:9px 4px;border-radius:8px;border:2px solid var(--edge);background:var(--bg);color:var(--t3);cursor:pointer;transition:all .3s}
.ptt .ptpl{flex:none!important;width:34px;padding:9px 0!important;color:var(--t2)!important;background:var(--bg)!important;border-color:var(--edge)!important}.ptt .ptpl:not(.on){color:#ffe066!important;border-color:#ffd93d!important;animation:ptpulse 1.6s ease-in-out infinite}@keyframes ptpulse{50%{box-shadow:0 0 10px rgba(255,217,61,.5)}}
.ptb.pt-me .ptt .me{background:#39ff6a;border-color:#000;color:#03210d}
.ptb.pt-them .ptt .them{background:#ff3d5a;border-color:#000;color:#fff}
.ptw{display:grid}.ptw>.ptp{grid-area:1/1;transition:opacity .45s,transform .45s}
.ptb.pt-me .ptp.them,.ptb.pt-them .ptp.me{opacity:0;pointer-events:none;transform:translateX(12px)}
.ptnone{font-size:6px;color:var(--t3);padding:20px 0;display:block;text-align:center}
</style>`);

/* ROSTER · QUICK */
function selPanel(n, extra=''){
  if(!n) return `<div class="selp empty"><div class="q">?</div><div><b>SELECT A PLAYER</b><small>TAP ANY PORTRAIT BELOW</small></div></div>`;
  const p=P(n), g=GAMES[p.t];
  return `<div class="selp" style="--tc:${p.c}"><div class="ph">${face(p.t,p.n)}</div><div class="tx">
    <b>${p.n.toUpperCase()}</b><small>${p.t} · ${p.p} · ${p.f} FP/G</small>
    <small class="${p.inj==='OUT'?'out':p.inj?'gtd':g?'on':''}">${p.inj==='OUT'?'OUT · INJURED':g?`${window.gameNow?gameNow(p.t):`TODAY ${g.time} ${g.home?'vs':'@'} ${g.opp}`}${p.inj?' · '+p.inj:''}`:'NO GAME TODAY'}</small>
    ${extra}</div></div>`;
}
function qtile(n, pos){
  if(!n) return `<div class="qt empty ${FZ.sel===pos?'sel':''}" onclick="fzTap('${pos}')"><div class="ph">${pos[0]==='i'?'IR':'+'}</div><div class="u">${pos[0]==='i'?'EMPTY IR':'OPEN SLOT'}</div></div>`;
  const p=P(n), flag = p.inj==='OUT' ? 'out' : !GAMES[p.t] ? 'idle' : '';
  return `<div class="qt ${flag} ${FZ.sel===pos?'sel':''}" onclick="fzTap('${pos}')"><div class="ph" style="--tc:${p.c}">${face(p.t,p.n)}${p.inj?`<span class="inj ${p.inj==='OUT'?'o':''}">${p.inj}</span>`:''}</div>
    <div class="nm">${p.s}</div><div class="u">${p.inj==='OUT'?'OUT':gameTxt(n)}</div></div>`;
}
function fzQuick(){
  const r=recs();
  const recRow = (x,k) => { const a=P(x.a), b=x.b?P(x.b):null;
    return `<div class="rec"><div class="mini" style="--tc:${a.c}">${cface(a.t,a.n)}</div><span class="ar">${x.to==='i0'?'➜':'⇄'}</span>
      ${x.to==='i0'?'<div class="mini irb">IR</div>':b?`<div class="mini" style="--tc:${b.c}">${cface(b.t,b.n)}</div>`:'<div class="mini irb">+</div>'}
      <div class="why">${x.why}</div><button class="go" onclick="doRec(${k})">${x.to==='i0'?'MOVE':'SWAP'}</button></div>`; };
  return `${selPanel(FZ.sel!=null?getSlot(FZ.sel):null, FZ.sel!=null?'<small style="color:var(--gold)">TAP ANOTHER PLAYER TO SWAP</small>':'')}
    <div class="recs">${r.length ? `<div class="cap">SUGGESTED FOR TODAY</div>${r.slice(0,2).map(recRow).join('')}${r.length>2?`<div class="cap" style="text-align:center">+${r.length-2} MORE AFTER THESE</div>`:''}`
      : '<div class="okline">✓ YOUR LINE-UP IS READY FOR TODAY</div>'}
      ${myNames().length - (S.fl.ir[0]?1:0) < ACT_N+BENCH_N ? `<div class="rec open"><div class="mini irb">+</div><span></span><span></span><div class="why">You have an open roster spot · pick someone up</div><button class="go" onclick="FZ.tab='waivers';S.wq='quick';render()">WAIVERS</button></div>` : ''}</div>
    <div class="qcap">ACTIVE · ${S.fl.act.filter(Boolean).length}/${ACT_N}</div>
    <div class="qgrid">${S.fl.act.map((n,i)=>qtile(n,'a'+i)).join('')}</div>
    <div class="qcap">BENCH · IR</div>
    <div class="qgrid">${S.fl.bench.map((n,i)=>qtile(n,'b'+i)).join('')}${qtile(S.fl.ir[0],'i0')}</div>`;
}

/* ROSTER · FULL (like the live Rosters page) */
const DAYN = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
function dayGame(n, di){
  if(di===TODAY_I) return GAMES[P(n).t] ? gameTxt(n) : 'NO GAME';
  const p=P(n); if(hsh(p.t+di)<.45) return 'NO GAME';
  const opp=Object.keys(TC)[Math.floor(hsh(p.t+'o'+di)*30)]; return `${['7:00','7:30','8:00','10:00'][Math.floor(hsh(p.t+'t'+di)*4)]}P ${hsh(p.t+'h'+di)<.5?'vs':'@'} ${opp===p.t?'MEM':opp}`;
}
/* FP shown on cards: FP/G (orange) or today's FP (blue). Default: finished days and live games show the day's FP. */
function fpMode(){ return FZ.fpm || (FZ.day<TODAY_I || (FZ.day===TODAY_I && gs()==='live') ? 'DAY' : 'AVG'); }
function fpFor(p){ if(fpMode()==='AVG') return (+p.f).toFixed(1); if(true) return FZ.day===TODAY_I ? (gs()==='live'&&GAMES[p.t]&&!isOut(p.n)?p.td:'—') : FZ.day<TODAY_I ? (hsh(p.n+FZ.day)<.4?'—':Math.round(p.f*(.6+hsh(p.n+'x'+FZ.day)))) : '—';
  return '—'; }
function rrow(n, pos, mine){
  if(!n) return `<div class="rr empty"><div class="rp"></div><div class="rt"><b>— OPEN —</b></div>${mine?`<button class="sw ${FZ.sel===pos?'on':''}" onclick="fzTap('${pos}')">⇅</button>`:''}</div>`;
  const p=P(n), live = gs()==='live' && FZ.day===TODAY_I && GAMES[p.t] && !isOut(n);
  return `<div class="rr ${FZ.sel===pos?'sel':''}"><div class="rp" style="--tc:${p.c}">${face(p.t,p.n)}${live?'<span class="lv">LIVE</span>':''}</div>
    <div class="rt"><b>${p.n}${p.inj?` <i class="${p.inj==='OUT'?'o':''}">${p.inj}</i>`:''}</b><small>${p.p} · ${p.t} · ${dayGame(n,FZ.day)}</small></div>
    <div class="rf"><b>${fpFor(p)}</b> FP<small>${p.f} FP/G</small></div>
    ${mine?`<button class="sw ${FZ.sel===pos?'on':''}" onclick="fzTap('${pos}')">⇅</button>`:''}</div>`;
}
function fzFull(){
  const i=FZ.view, mine=i===0, T=TEAMS[i];
  const chips = TEAMS.map((t,k)=>`<button class="${k===i?'on':''}" onclick="FZ.view=${k};FZ.sel=null;render()">${t.team}</button>`).join('');
  let body;
  if(mine){
    body = `<div class="rsec"><span>ACTIVE ${S.fl.act.filter(Boolean).length}</span>${fpTog()}</div>${S.fl.act.map((n,k)=>rrow(n,'a'+k,true)).join('')}
      <div class="rsec"><span style="color:var(--red)">BENCH</span></div>${S.fl.bench.map((n,k)=>rrow(n,'b'+k,true)).join('')}
      <div class="rsec"><span style="color:var(--violet)">IR</span></div>${rrow(S.fl.ir[0],'i0',true)}`;
  } else {
    const r=OTHER[i]; body = `<div class="rsec"><span>ACTIVE ${ACT_N}</span>${fpTog()}</div>${r.slice(0,ACT_N).map(n=>rrow(n,'x',false)).join('')}<div class="rsec"><span style="color:var(--red)">BENCH</span></div>${r.slice(ACT_N).map(n=>rrow(n,'x',false)).join('')}`;
  }
  return `<div class="chips"><button class="ar" onclick="FZ.view=(FZ.view+5)%6;FZ.sel=null;render()">‹</button><div class="cs">${chips}</div><button class="ar" onclick="FZ.view=(FZ.view+1)%6;FZ.sel=null;render()">›</button></div>
    <div class="rhead">${T.team.toUpperCase()} · ${rosterOf(i).length}/${ACT_N+BENCH_N} PLAYERS${mine?` · ${S.fl.ir[0]?1:0} ON IR`:` · ${T.m.toUpperCase()}`}</div>
    <div class="dstrip">${DAYN.map((d,k)=>`<button class="${k===FZ.day?'on':''} ${k===TODAY_I&&!(typeof LIVE!=='undefined'&&LIVE.pre)?'tdy':''}" onclick="FZ.day=${k};render()">${d}<b>${new Date(+WEEK_START(MU.week)+k*864e5+432e5).getDate()}</b>${k===TODAY_I&&!(typeof LIVE!=='undefined'&&LIVE.pre)?'<small>TODAY</small>':''}</button>`).join('')}</div>
    <div class="rlist">${body}</div>`;
}
const fpTog = () => `<div class="fpt">${[['AVG','FP/G'],['DAY','FP TODAY']].map(([m,l])=>`<button class="${fpMode()===m?'on '+m.toLowerCase():''}" onclick="FZ.fpm='${m}';render()">${l}</button>`).join('')}</div>`;

/* WAIVERS */
const pool = () => { const r=rostered(); return PL.filter(p=>!r.has(p.n)); };
const trending = () => pool().filter(p=>!isOut(p.n)).sort((a,b)=>b.l5-a.l5).slice(0,6);
/* NEXT rule: 7 acquisitions per matchup (7-day week); resets each matchup week */
if(S.wv.wk!==weekKey()){ S.wv.wk=weekKey(); S.wv.used=0; }
let addsLeft = () => Math.max(0, 7 - S.wv.used);
let wvMax = () => 7;
/* Dec 16: says LEFT, so 0/7 can't be read as "none used"; tap it for this week's list */
const addBar = () => `<div class="adds" onclick="wvUsed()" title="See this week's add/drops">ACQUISITIONS LEFT <span>${[...Array(wvMax())].map((_,k)=>`<i class="${k<addsLeft()?'on':''}"></i>`).join('')}</span> ${addsLeft()}/${wvMax()}</div>`;
function wvQuick(){
  const t=trending(), sel=FZ.wsel;
  const btns = sel ? `<div class="wbtns">${ownerTeam(sel)?`<button class="wb add" disabled style="opacity:.45;filter:grayscale(1)">ROSTERED</button>`:`<button class="wb add" onclick="wvAdd('${sel.replace(/'/g,"\\'")}')">+ ADD</button>`}<button class="wb sc ${S.wv.scouted.includes(sel)?'on':''}" onclick="wvScout('${sel.replace(/'/g,"\\'")}')">${S.wv.scouted.includes(sel)?'✓ SCOUTED':'SCOUT'}</button></div>` : '';
  return `<div class="wtop">${addBar()}<button class="srep" onclick="scoutReport()">SCOUTING REPORT <b>${S.wv.scouted.length}</b></button></div>
    <div class="qcap trend"><b>TRENDING</b> · BEST FP/G OVER THE LAST 5 GAMES</div>
    <div class="tgrid">${t.map((p,k)=>`<div class="tt" data-act="1" onclick="wvOpen('${p.n.replace(/'/g,"\\'")}')">
      <div class="ph" style="--tc:${p.c}">${face(p.t,p.n)}</div>
      <div class="nm">${p.n[0]}. ${p.s}</div><div class="l5"><b>${p.l5}</b> FP/G</div><div class="u">${gameTxt(p.n)}</div></div>`).join('')}</div>`;
}
/* WAIVERS · one page: trending carousel (or search results) six at a time, arrows to page. */
/* Dec 22 (Dave): sort by FP/G over the last week, 2 weeks, month or the season */
const SPAN_D={week:7,'2wk':14,month:30};
function fpgOver(p, span){
  if(!span || span==='season' || !SPAN_D[span]) return p.f;
  if(typeof LIVE!=='undefined' && LIVE.on){
    const from=new Date(Date.now()-SPAN_D[span]*864e5).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
    const g=(LIVE.byPid.get(String(p.id))||[]).filter(e=>String(e.date)>=from);
    return g.length ? +(g.reduce((a,e)=>a+(e.fp||0),0)/g.length).toFixed(1) : 0;
  }
  return span==='week'?p.l5:span==='2wk'?+((p.l5+p.f)/2).toFixed(1):p.f;
}
function wvList(){
  const f=FZ.wf, sp=(f&&f.span)||'week';
  if(!f) return pool().filter(p=>!isOut(p.n)).map(p=>(p._sp=fpgOver(p,sp),p)).sort((a,b)=>b._sp-a._sp||b.f-a.f).slice(0,48);
  const q=(f.q||'').toLowerCase();
  return (f.avail?pool():PL).filter(p=>(!q||p.n.toLowerCase().includes(q)) && (!f.team||p.t===f.team) && (!f.hide||!p.inj) && (!f.today||(!!GAMES[p.t] && !GAMES[p.t].final && !isOut(p.n)))).map(p=>(p._sp=fpgOver(p,sp),p)).sort((a,b)=>b._sp-a._sp||b.f-a.f);
}
function wvPage(){
  const L=wvList(), pages=Math.max(1,Math.ceil(L.length/6)), r=rostered();
  FZ.wpg=Math.min(FZ.wpg,pages-1);
  const card=(p,k)=>{ const own=r.has(p.n); return `<div class="tt ${own?'own':''}" data-act="1" onclick="wvOpen('${p.n.replace(/'/g,"\\'")}')">
      <div class="ph cw">${scard(p.n,{fm:'AVG',fpv:`${Math.round(p._sp!=null?p._sp:p.l5)} FP`})}${own?'<span class="owt">ROSTERED</span>':(typeof onWaivers==='function'&&onWaivers(p.n))?'<span class="owt wvt">WAIVERS</span>':''}</div></div>`; };
  const f=FZ.wf, chips=f?[f.q&&`“${f.q}”`, f.avail?'AVAILABLE':'ALL PLAYERS', f.hide&&'NO OUT/INJ', f.today&&'PLAYING TODAY', f.team, ({week:'FP/G · LAST WEEK','2wk':'FP/G · LAST 2 WEEKS',month:'FP/G · LAST MONTH',season:'FP/G · SEASON'})[f.span||'week']].filter(Boolean).join(' · '):'';
  return `<div class="wtop">${addBar()}<div class="wbtn2"><button class="srep sm" onclick="scoutReport()">SCOUTING <b>${S.wv.scouted.length}</b></button><button class="srep sm blu" onclick="wvSearch()">🔍 SEARCH/FILTER</button></div></div>
    <div class="qcap">${f?`RESULTS · ${L.length} <span class="clr" onclick="FZ.wf=null;FZ.wpg=0;render()">✕ CLEAR</span><br><span class="dim">${chips}</span>`:'<b>TRENDING</b> · BEST FP/G OVER THE LAST 5 GAMES'}</div>
    ${L.length?`<div class="wcar"><button class="warr" ${FZ.wpg?'':'disabled'} onclick="wvGo(-1)" aria-label="Previous">◀</button>
      <div class="wtrack" id="wtrack">${Array.from({length:pages},(_,g)=>`<div class="tgrid wpage">${L.slice(g*6,g*6+6).map((p,k)=>card(p,g*6+k)).join('')}</div>`).join('')}</div>
      <button class="warr" ${FZ.wpg<pages-1?'':'disabled'} onclick="wvGo(1)" aria-label="Next">▶</button></div>
      <div class="wdots">${pages>1?Array.from({length:pages},(_,g)=>`<i class="${g===FZ.wpg?'on':''}"></i>`).join(''):''}</div>`
      :'<div class="wnone">No players match. Try fewer filters.</div>'}`;
}
const wvSt = () => cur==='draft' ? DR : (FZ.tab==='trades' && typeof TZ!=='undefined') ? TZ : FZ;
function wvGo(d){ const t=document.getElementById('wtrack'); if(!t) return; const n=t.children.length, st=wvSt();
  st.wpg=Math.max(0,Math.min(n-1,st.wpg+d)); t.scrollTo({left:st.wpg*t.clientWidth, behavior:'smooth'}); wvSync(); }
function wvSync(){ const t=document.getElementById('wtrack'); if(!t) return; const n=t.children.length, st=wvSt();
  document.querySelectorAll('.wdots i').forEach((x,g)=>x.classList.toggle('on',g===st.wpg));
  const [a,b]=document.querySelectorAll('.warr'); if(a){ a.disabled=st.wpg===0; b.disabled=st.wpg>=n-1; } }
function wvTrackHook(){ const st=wvSt(), wt=document.getElementById('wtrack'); if(!wt) return; wt.scrollLeft=st.wpg*wt.clientWidth; let to; wt.onscroll=()=>{ clearTimeout(to); to=setTimeout(()=>{ st.wpg=Math.round(wt.scrollLeft/wt.clientWidth); wvSync(); },80); }; }
function wvSearch(st=FZ, defHide=false){
  const f=Object.assign({q:'',avail:true,hide:defHide,team:'',today:false,span:'week'}, st.wf||{}), teams=[...new Set(PL.map(p=>p.t))].sort();
  const seg=(k,opts)=>`<div class="seg" data-k="${k}">${opts.map(([v,l])=>`<button data-v="${v}" class="${String(f[k])===String(v)?'on':''}">${l}</button>`).join('')}</div>`;
  const o=overlay(`<div class="sheet wsrch" style="--c:var(--blue)"><h3>🔍 SEARCH PLAYERS</h3>
    <label>NAME</label><input id="sq" placeholder="Search by name..." value="${f.q.replace(/"/g,'&quot;')}">
    <label>AVAILABLE TO ADD</label>${seg('avail',[[false,'ALL PLAYERS'],[true,'AVAILABLE ONLY']])}
    <label>INJURY STATUS</label>${seg('hide',[[false,'ALL'],[true,'HIDE OUT/INJ']])}
    <label>PLAYING STATUS</label>${seg('today',[[false,'ALL'],[true,'PLAYING TODAY']])}
    ${st===FZ?`<label>FP/G OVER LAST…</label>${seg('span',[['week','WEEK'],['2wk','2 WEEKS'],['month','MONTH'],['season','SEASON']])}`:''}
    <label>NBA TEAM</label><select id="st"><option value="">All Teams</option>${teams.map(t=>`<option ${f.team===t?'selected':''}>${t}</option>`).join('')}</select>
    <div class="acts"><button class="btn alt" id="sc">CLEAR</button><button class="btn" id="sg">SHOW PLAYERS</button></div></div>`);
  o.querySelectorAll('.seg').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{ f[g.dataset.k]=g.dataset.k==='span'?b.dataset.v:b.dataset.v==='true'; g.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); }));
  const go=()=>{ f.q=o.querySelector('#sq').value.trim(); f.team=o.querySelector('#st').value; st.wf=f; st.wpg=0; o.remove(); render(); };
  o.querySelector('#sg').onclick=go; o.querySelector('#sq').onkeydown=e=>{ if(e.key==='Enter') go(); };
  o.querySelector('#sc').onclick=()=>{ st.wf=null; st.wpg=0; o.remove(); render(); };
  setTimeout(()=>o.querySelector('#sq').focus(),50);
}
function wvRows(){
  const q=FZ.wq.toLowerCase(), r=rostered();
  let list = (FZ.wall?PL:pool()).filter(p=>(!q||p.n.toLowerCase().includes(q)) && (!FZ.wteam||p.t===FZ.wteam) && (!FZ.whide||!p.inj) && (!FZ.wrook||ROOKIES.has(p.n)));
  list.sort(FZ.wsort==='az'?(a,b)=>a.n.localeCompare(b.n):FZ.wsort==='fpg'?(a,b)=>b.f-a.f:(a,b)=>b.fall-a.fall);
  return `<div class="rsec"><span style="color:var(--green)">${FZ.wall?'ALL PLAYERS':'AVAILABLE'} · ${list.length}</span><span>${FZ.wsort==='fpg'?'FP/G':'SEASON FP'}</span></div>` + list.slice(0,40).map(p=>{ const own=r.has(p.n), esc=p.n.replace(/'/g,"\\'");
    return `<div class="rr"><div class="rp" style="--tc:${p.c}">${face(p.t,p.n)}${gs()==='live'&&GAMES[p.t]&&!isOut(p.n)?'<span class="lv">LIVE</span>':''}</div>
      <div class="rt"><b>${p.n}${p.inj?` <i class="${p.inj==='OUT'?'o':''}">${p.inj}</i>`:''}</b><small>${p.p} · ${p.t} · ${gameTxt(p.n)}</small></div>
      ${own?'<span class="ownd">ROSTERED</span>':`<button class="wsq add" onclick="wvAdd('${esc}')">+<small>ADD</small></button><button class="wsq sc ${S.wv.scouted.includes(p.n)?'on':''}" onclick="wvScout('${esc}')">${S.wv.scouted.includes(p.n)?'✓':'☆'}<small>${S.wv.scouted.includes(p.n)?'SCOUTED':'SCOUT'}</small></button>`}
      <div class="rf"><b>${FZ.wsort==='fpg'?p.f:p.fall}</b> FP<small>${FZ.wsort==='fpg'?p.fall+' FP':p.f+' FP/G'}</small></div></div>`; }).join('');
}
function wvFull(){
  const teams=[...new Set(PL.map(p=>p.t))].sort();
  return `<div class="panel wpanel">${addBar()}<div class="wbtnrow"><button class="srep" onclick="scoutReport()">SCOUTING REPORT <b>${S.wv.scouted.length}</b></button><button class="srep blu" onclick="txLog()">📜 TRANSACTIONS</button></div></div>
    <div class="wsearch"><input id="wq" placeholder="Search players..." value="${FZ.wq.replace(/"/g,'&quot;')}" oninput="FZ.wq=this.value;document.getElementById('wvl').innerHTML=wvRows()"><select onchange="FZ.wteam=this.value;render()"><option value="">All Teams</option>${teams.map(t=>`<option ${FZ.wteam===t?'selected':''}>${t}</option>`).join('')}</select></div>
    <div class="wtog"><div class="seg">${[['0','AVAILABLE'],['1','ALL PLAYERS']].map(([v,l])=>`<button class="${(+FZ.wall)==v?'on':''}" onclick="FZ.wall=${v==='1'};render()">${l}</button>`).join('')}</div>
      <div class="seg">${[['fp','FP'],['fpg','FP/G'],['az','A–Z']].map(([v,l])=>`<button class="${FZ.wsort===v?'on':''}" onclick="FZ.wsort='${v}';render()">${l}</button>`).join('')}</div></div>
    <div class="wfil">FILTERS <button class="${FZ.whide?'on':''}" style="--fc:var(--red)" onclick="FZ.whide=!FZ.whide;render()">HIDE OUT/INJ</button><button class="${FZ.wrook?'on':''}" style="--fc:var(--gold)" onclick="FZ.wrook=!FZ.wrook;render()">★ ROOKIES</button></div>
    <div class="rlist" id="wvl">${wvRows()}</div>`;
}
function wvScout(n){ const s=S.wv.scouted, i=s.indexOf(n); if(i>=0) s.splice(i,1); else s.push(n); save(); render(); say(i>=0?'Removed from your Scouting Report':'Added to your Scouting Report'); }
function wvAdd(n){
  if(typeof rosterLocked==='function' && rosterLocked()){ lockSay(); return; }
  if(addsLeft()<=0){ say('No acquisitions left this matchup'); return; }
  if(typeof onWaivers==='function' && onWaivers(n)){ placeClaim(n); return; }
  const open = S.fl.act.indexOf(null)>=0 ? 'a'+S.fl.act.indexOf(null) : S.fl.bench.indexOf(null)>=0 ? 'b'+S.fl.bench.indexOf(null) : null;
  const doAdd = (dropPos) => { const dropped = dropPos ? getSlot(dropPos) : null;
    setSlot(dropPos||open, n);
    S.wv.used++; const d=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'});
    S.wv.log.unshift({t:'ADD',n,d}); if(dropped) S.wv.log.unshift({t:'DROP',n:dropped,d});
    const si=S.wv.scouted.indexOf(n); if(si>=0) S.wv.scouted.splice(si,1);
    FZ.wsel=null; save(); render(); say(dropped?`Added ${nm(n)} · dropped ${nm(dropped)}`:`Added ${nm(n)}`); lineupCheck(); };
  if(open){ doAdd(null); return; }
  const slots=[...S.fl.act.map((x,i)=>['a'+i,x]), ...S.fl.bench.map((x,i)=>['b'+i,x])].filter(x=>x[1]);
  const o=overlay(`<div class="sheet" style="--c:var(--green)"><h3>ROSTER FULL · DROP SOMEONE</h3><p>To add <b style="color:var(--green);font-weight:normal">${n}</b>, pick a player to drop. This uses one of your ${addsLeft()} add/drops this week.</p>
    <div class="dlist">${slots.map(([pos,x])=>{ const p=P(x); return `<button data-p="${pos}"><span class="mini" style="--tc:${p.c}">${cface(p.t,p.n)}</span><span>${p.n}<small>${p.t} · ${p.f} FP/G${p.inj?' · '+p.inj:''}</small></span><b>DROP</b></button>`; }).join('')}</div></div>`);
  o.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ o.remove(); doAdd(b.dataset.p); });
}
function scoutReport(){
  const s=S.wv.scouted.map(P);
  const o=overlay(`<div class="sheet" style="--c:var(--gold)"><h3>SCOUTING REPORT</h3><p>Players you're keeping an eye on. Tap ADD to pick one up.</p>
    <div class="dlist">${s.length?s.map(p=>`<button data-n="${p.n.replace(/"/g,'&quot;')}"><span class="mini" style="--tc:${p.c}">${cface(p.t,p.n)}</span><span>${p.n}<small>${p.t} · ${p.f} FP/G · LAST 5: ${p.l5}</small></span><b style="color:var(--green);border-color:var(--green)">ADD</b></button>`).join(''):'<p>Nobody yet. Tap 🔭 SCOUT on any player.</p>'}</div></div>`);
  o.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{ o.remove(); wvAdd(b.dataset.n); });
}
/* Dec 21 (Dave): Transactions is its own page again, like the original: CURRENT MATCH-UP (this Mon–Sun) and PREVIOUS
   (grouped by match-up week). txEntries() gives {type:'add'|'drop', n, who, day:'YYYYMMDD', when}; live.js reads the league log. */
function txEntries(){ return S.wv.log.map(l=>({type:l.t==='ADD'?'add':'drop', n:l.n, who:ME.name, day:'', when:l.d})); }
function txLog(){ FZ.tab='tx'; FZ.txt=FZ.txt||'cur'; FZ.sel=null; FZ.wsel=null; render(); window.scrollTo?.(0,0); }
function txPage(){
  const all=txEntries(), ws=WEEK_START(MU.week), wsk=`${ws.getFullYear()}${String(ws.getMonth()+1).padStart(2,'0')}${String(ws.getDate()).padStart(2,'0')}`;
  const cur=all.filter(e=>!e.day||e.day>=wsk), prev=all.filter(e=>e.day&&e.day<wsk), rows=FZ.txt==='cur'?cur:prev;
  const mon=d=>{ const t=new Date(+d.slice(0,4), +d.slice(4,6)-1, +d.slice(6,8)); t.setDate(t.getDate()-((t.getDay()+6)%7)); return t; };
  let last=null;
  const body=rows.map(e=>{ let sep='';
    if(FZ.txt==='prev'){ const m=+mon(e.day); if(m!==last){ last=m; sep=`<div class="txwk">MATCH-UP WEEK OF ${fmtD(new Date(m)).toUpperCase()}</div>`; } }
    return sep+`<div class="txr" data-pn="${String(e.n).replace(/"/g,'&quot;')}" onclick="openPlayer(this.dataset.pn)"><span class="${e.type==='add'||e.type==='trade'?'a':'d'}">${e.type==='add'?'ADDED':e.type==='trade'?'TRADED':'DROPPED'}</span><b>${e.n}</b><small>${String(e.who).toUpperCase()} · ${e.when}</small></div>`; }).join('');
  return `<div class="txpage"><h3>TRANSACTIONS</h3>
    <div class="txtabs"><button class="${FZ.txt==='cur'?'on':''}" onclick="FZ.txt='cur';render()">CURRENT MATCH-UP <i>${cur.length}</i></button><button class="${FZ.txt==='prev'?'on':''}" onclick="FZ.txt='prev';render()">PREVIOUS <i>${prev.length}</i></button></div>
    <div class="txlist">${body||`<div class="txnone">${FZ.txt==='cur'?'NO TRANSACTIONS THIS MATCH-UP YET':'NO EARLIER TRANSACTIONS'}</div>`}</div></div>`;
}

/* Dec 16: tap the add/drop meter to see which moves count this week */
function wvUsed(){ const L=S.wv.log.filter(e=>e.t==='ADD'); overlay(`<div class="sheet" style="--c:var(--blue)"><h3>ADD/DROPS THIS WEEK</h3><p>${addsLeft()} left. Only adds count; drops are free.</p><div class="dlist">${L.length?L.map(e=>`<div class="wu">${e.d} · ADDED ${e.n}</div>`).join(''):'<div class="wu">No adds yet this week</div>'}</div></div>`); }
/* Dec 23 (Dave): a player on someone's roster can't be added; the button is greyed out and says whose he is */
function ownerTeam(n){ if(myNames().includes(n)) return 'YOUR TEAM'; const i=TEAMS.findIndex((t,k)=>k>0 && (OTHER[k]||[]).includes(n)); return i>0 ? TEAMS[i].team.toUpperCase() : null; }
function wvOpen(n){ const own=ownerTeam(n); openPlayer(n, [[own?`ROSTERED · ${own}`:'+ ADD', own?null:()=>wvAdd(n)], [S.wv.scouted.includes(n)?'✓ SCOUTED':'SCOUT', ()=>wvScout(n)]]); }
/* SCHEDULE */
function fzSched(){
  const w=FZ.wk, st=WEEK_START(w), rows=weekPairs(w).map((pr,k)=>{ const [a,b]=pr.map(i=>TEAMS[i]);
    let sa='—', sb='—';
    if(SCORES[w]){ [sa,sb]=SCORES[w][k]; } else if(w===MU.week){ if(k===0){ sa=MU.me; sb=MU.opp; } else { sa=[0,301,270][k]; sb=[0,288,265][k]; } }
    const ra=record(pr[0]), rb=record(pr[1]), me=pr.includes(0);
    return `<div class="mrow ${me?'me':''}" onclick="say('Box scores need the live league')"><div class="side"><span class="av" data-ch="${chOf(a)}"></span><span class="wl">${ra.w}-${ra.l}</span><small>${a.team.toUpperCase()}</small></div>
      <b class="${sa>sb?'hi':''}">${sa}</b><i>VS</i><b class="${sb>sa?'hi':''}">${sb}</b>
      <div class="side r"><span class="wl">${rb.w}-${rb.l}</span><span class="av" data-ch="${chOf(b)}"></span><small>${b.team.toUpperCase()}</small></div></div>`; }).join('');
  return `<div class="wkn"><button class="warr" ${w<=1?'disabled':''} onclick="FZ.wk=Math.max(1,FZ.wk-1);render()">◀</button><div>${w===MU.week?'▸ THIS WEEK':w<MU.week?'FINAL':'UPCOMING'}<b>${fmtD(st)} – ${fmtD(new Date(+st+6*864e5))}</b></div><button class="warr" ${w>=8?'disabled':''} onclick="FZ.wk=Math.min(8,FZ.wk+1);render()">▶</button></div>
    <div class="lbox"><h3>WEEK ${w} MATCH-UPS</h3><div class="sub">${fmtD(st).toUpperCase()} – ${fmtD(new Date(+st+6*864e5)).toUpperCase()}</div>${rows}<div class="foot">Tap a Match-up to view how many Fantasy Points each player has earned during the displayed week.</div></div>`;
}
/* STANDINGS */
function fzStand(){
  const s=[...standings()]; if(FZ.ssort==='fp') s.sort((a,b)=>b.pf-a.pf);
  return `<div class="lbox"><h3>${isWinterLive()?'WINTER':'FALL'} RUN STANDINGS</h3><div class="sub">${isWinterLive()?`DEC 28 – FEB 21 · ${LIVE.pre?'<b class="blink2" style="font-weight:normal">STARTS DEC 28</b> · BY WIN %':`WEEK ${MU.week} OF 8 · BY WIN %`}`:`OCT 20 – DEC 20 · WEEK ${MU.week} OF 9`}</div>
    <div class="shead"><span>#</span><span>TEAM</span><span class="sk ${FZ.ssort==='wl'?'on':''}" onclick="FZ.ssort='wl';render()">W-L${FZ.ssort==='wl'?' ▼':''}</span><span class="sk ${FZ.ssort==='fp'?'on':''}" onclick="FZ.ssort='fp';render()">FP${FZ.ssort==='fp'?' ▼':''}</span></div>
    ${s.map((t,k)=>`<div class="srow ${t.me?'me':''} ${k===0?'first':''}" style="cursor:pointer" onclick="FZ.tab='roster';S.rq='full';FZ.view=${t.i};FZ.sel=null;render()"><span>${k+1}</span><span class="av" data-ch="${chOf(t)}"></span><span class="tn"><em>${t.team.toUpperCase()}</em></span><span class="${FZ.ssort==='wl'?'hl':''}">${t.w}-${t.l}</span><b class="${FZ.ssort==='fp'?'hl':''}" data-v="${t.pf}" title="${t.pf.toLocaleString()} FP">${kFmt(t.pf)}</b></div>`).join('')}
    <div class="foot">TAP A TEAM FOR ITS ROSTER</div></div>`;
}

/* VS splash: first visit to Fantasy each week */
function vsSplash(){
  const me=standings().find(t=>t.me)||{w:0,l:0}, op=standings().find(t=>t.i===1)||{w:0,l:0};
  const g=document.createElement('div'); g.className='vss';
  g.innerHTML=`<div class="half a"><span id="vsa"></span><div><b>${ME.team.toUpperCase()}</b><small>${ME.name.toUpperCase()} · ${me.w}-${me.l}</small></div></div>
    <div class="half b"><div><b>${OPP.team.toUpperCase()}</b><small>${OPP.name.toUpperCase()} · ${op.w}-${op.l}</small></div><span id="vsb"></span></div>
    <div class="vsx">VS</div><div class="vwk">WEEK ${MU.week} · ${isWinterLive()?'WINTER':'FALL'} RUN</div>`;
  g.querySelector('#vsa').appendChild(ballerCv(S.active,4)); g.querySelector('#vsb').appendChild(ballerCv(OPP.ch||'bee',4));
  const bye=()=>{ if(g._gone) return; g._gone=1; g.classList.add('out'); setTimeout(()=>g.remove(),600); };
  g.onclick=bye; setTimeout(bye,3000);   // shows for 3 seconds, then dissolves (tap skips)
  document.getElementById('app').appendChild(g);
}

AFTER.fantasy = ()=>{
  wvTrackHook();
  const b=document.getElementById('bossSp'); if(b) b.appendChild(ballerCv(OPP.ch||'bee',3));
  const d=document.getElementById('dlg');
  if(d){ d.dataset.rep=1; const arrive = window.FRESH || FZ._lastTab!==FZ.tab; FZ._lastTab=FZ.tab;
    clearTimeout(FZ._tw);
    if(arrive || !FZ._typed){ FZ._typed=0; const go=()=>{ if(document.querySelector('.vss')){ FZ._tw=setTimeout(go,250); return; } const e=document.getElementById('dlg'); if(e){ typewrite(e, battleText(), 45); FZ._typed=1; } }; FZ._tw=setTimeout(go,150); }   // Dec 22: start right away; if the weekly VS splash is up, start the moment it closes   // 4s: the VS splash (3s) has fully cleared first
    else { d.textContent=battleText(); d.insertAdjacentHTML('beforeend','<span class="more rep">↻</span>'); } }
  standUp();
};
/* Standings: the first visit each day rolls every FP total up from zero, like the Challenge scores */
function kFmt(n){ n=+n||0; return n>=1000 ? (n/1000).toFixed(1).replace(/\.0$/,'')+'k' : String(Math.round(n)); }
function standUp(){
  const els=[...document.querySelectorAll('.srow b[data-v]')]; if(!els.length || S.stUp===TODAY) return;
  S.stUp=TODAY; save();
  els.forEach((el,i)=>{ const tgt=+el.dataset.v; let v=0, t0=null; el.classList.add('roll');
    let lt=0; const step=ts=>{ if(t0==null) t0=ts; const k=Math.min(1,(ts-t0)/(1100+i*120)); v=tgt*(1-Math.pow(1-k,3)); el.textContent=kFmt(v); if(i===0&&ts-lt>70+300*k*k){ lt=ts; window.SFX?.('tick'); } if(k<1) requestAnimationFrame(step); else { el.textContent=kFmt(tgt); el.classList.remove('roll'); if(i===0) window.SFX?.('land'); } };
    el.textContent='0'; setTimeout(()=>requestAnimationFrame(step), 150+i*90); });
}
SCREENS.fantasy = fantasy;

/* Fantasy styles for this batch */
document.head.insertAdjacentHTML('beforeend',`<style>
.fz .mhead{align-items:center}
.runh{position:relative;flex:1;display:flex;align-items:center;gap:8px;min-width:0;justify-content:flex-end}
.rsel{font-size:6px;padding:6px 8px;border-radius:14px;border:2px solid var(--green);background:var(--card);color:var(--t1);cursor:pointer;white-space:nowrap}
.rprog{flex:1;min-width:0;max-width:150px}
.rtx{font-size:5px;color:var(--t2);margin-bottom:4px;white-space:nowrap}
.rsegs{display:flex;gap:2px}.rsegs i{flex:1;height:6px;background:#1c2740;border:1px solid #000}
.rsegs i.on{background:var(--green)}.rsegs i.cur{background:var(--gold);animation:blink 1.2s steps(2) infinite}
.rdrop{right:auto;left:0;width:230px}
.wint{text-align:center;padding:26px 16px}.wint .snow{font-size:30px}.wint>b{display:block;font-weight:normal;font-size:12px;color:#9ad8ff;margin:10px 0}
.wint>p{font-size:7px;line-height:1.9;color:var(--t2)}.wint>.dim{color:var(--t3);font-size:6px}
.threat{display:flex;align-items:center;gap:10px;margin-top:12px;padding:8px;border:2px dashed #ff3b5c;border-radius:8px;background:rgba(255,59,92,.07);cursor:pointer}
.threat .ph{width:44px;height:44px;flex:none;border:2px solid #000;border-radius:6px;overflow:hidden;background:var(--tc)}
.threat .ph img{width:100%;height:100%;object-fit:cover;object-position:50% 8%}
.threat span{display:block;font-size:5px;color:#ff8fa0}.threat b{display:block;font-weight:normal;font-size:8px;color:var(--gold);margin:4px 0}
.threat small{display:block;font-size:5px;color:var(--t2)}
.wbtn2{display:flex;gap:6px}.srep.sm{font-size:5.5px;padding:6px 8px}
.qcap .clr{color:#ff8fa0;cursor:pointer;margin-left:8px}.qcap .dim{color:var(--t3);font-size:5px}
.wcar{display:grid;grid-template-columns:22px minmax(0,1fr) 22px;align-items:center;gap:4px}
.warr{height:60px;border:2px solid var(--edge);background:var(--card);color:var(--t1);border-radius:6px;font-size:8px;cursor:pointer;padding:0}
.warr:disabled{opacity:.25;cursor:default}
.qcap b{font-weight:normal;color:#ffd93d;text-shadow:0 0 8px rgba(255,217,61,.55),2px 2px 0 #000}.qcap{color:#cfe0ff}
.wtrack{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.wtrack::-webkit-scrollbar{display:none}
.wpage{flex:0 0 100%;scroll-snap-align:start;padding:2px}
.wdots{display:flex;justify-content:center;gap:5px;margin-top:10px}.wdots i{width:6px;height:6px;background:#2a3858}.wdots i.on{background:var(--green)}
.tt.own{opacity:.55}.tt .inj{position:absolute;bottom:3px;left:3px;font-size:5px;background:var(--gold);color:#000;padding:2px 3px;border-radius:2px}.tt .inj.o{background:#ff3b5c;color:#fff}
.wnone{text-align:center;font-size:7px;color:var(--t3);padding:30px 0}
.wsrch label{display:block;font-size:6px;color:var(--t3);margin:12px 0 6px}
.wsrch input,.wsrch select{width:100%;box-sizing:border-box;font:inherit;font-size:8px;padding:10px;border-radius:8px;border:2px solid var(--edge);background:var(--bg2);color:var(--t1)}
.wsrch .seg{display:flex}.wsrch .seg button{flex:1}
.wsrch .acts{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
.ssort{display:flex;align-items:center;justify-content:flex-end;gap:6px;font-size:5px;color:var(--t3);margin:-4px 0 8px}
.lbox .shead,.lbox .srow{grid-template-columns:16px 22px minmax(0,1fr) 34px 44px;gap:5px}
.lbox .srow{padding:4px 6px;font-size:6.5px}
.lbox .srow .av canvas{width:22px!important;height:22px!important}
.lbox .srow .tn{display:flex;align-items:baseline;gap:3px;overflow:hidden}
.lbox .srow .tn em{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto}
.lbox .srow .tn::after{content:'';flex:1 1 10px;min-width:10px;border-bottom:2px dotted #3b4a66;transform:translateY(-2px)}
.lbox .srow .hl{color:var(--t1)}.lbox .srow>span:nth-child(4){text-align:right;color:var(--t2)}.lbox .srow>b{color:var(--t2)}.lbox .srow>b.hl,.lbox .srow>span.hl{color:var(--t1)}
</style>`);

/* ════════════════════════════════════════════════════════════════════════════
   DRAFT · Winter Run. Real draft: Sat Dec 20, 8 PM ET; order drawn (snake) at 7 PM ET
   from the teams the Commissioner marks as in. Until then: a MOCK DRAFT against the CPU.
   ════════════════════════════════════════════════════════════════════════════ */
const DRAFT_AT = new Date('2026-12-20T20:00:00-05:00'), ORDER_AT = new Date('2026-12-20T19:30:00-05:00');   // Dec 20: order at 7:30 PM ET (Dave)
const DRAFT_ROUNDS = 13, PICK_SECS = 120;   // Dec 8: 13 players a team
const DR = {wpg:0, wf:null, mock:null};
function drTaken(){ return new Set((DR.mock?.picks||[]).map(x=>x.n)); }
function drList(){
  const t=drTaken(), f=DR.wf || {avail:true, hide:true};
  const q=(f.q||'').toLowerCase();
  return PL.filter(p=>(!f.avail||!t.has(p.n)) && (!q||p.n.toLowerCase().includes(q)) && (!f.team||p.t===f.team) && (!f.hide||(!p.inj && p.gp!==0))).sort((a,b)=>b.f-a.f).slice(0,60);
}
/* AUTO DRAFT (Dec 8): on = the app picks your best available player the moment you're on the clock;
   off = you pick, and only when the clock hits zero does the app pick for you. The Commissioner can flip it for anyone. */
function drAuto(i){ return !!(S.autoDraft||{})[i]; }
function drSetAuto(i,on){ S.autoDraft={...(S.autoDraft||{}),[i]:on}; save(); render(); say(`${i===0?'Your':(TEAMS[i]?.team||'Their')+'\'s'} Auto Draft is ${on?'ON':'OFF'}`); }
const drIsComm = () => (typeof LIVE!=='undefined' && LIVE.on) ? !!(LIVE.W && LIVE.W.bbIsComm && LIVE.W.bbIsComm()) : !(window.LAUNCH && LAUNCH.league==='');   // Dec 20: only the Commissioner (was: everyone, W was never defined here)
const drBestAuto = () => PL.filter(p=>!drTaken().has(p.n) && !p.inj && p.gp!==0).sort((a,b)=>b.f-a.f)[0];
function drStart(){
  const ids=TEAMS.map((_,i)=>i), order=ids.map(i=>[i,Math.random()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  const seq=[]; for(let r=0;r<DRAFT_ROUNDS;r++) seq.push(...(r%2?[...order].reverse():order));
  DR.mock={order, seq, picks:[], at:0, t0:Date.now()}; DR.wpg=0; drTick(); render(); say('Mock draft order drawn · snake format');
}
function drOnClock(){ const m=DR.mock; return m && m.at<m.seq.length ? m.seq[m.at] : null; }
function drPick(n, auto){
  const m=DR.mock, who=drOnClock(); if(who==null) return;
  m.picks.push({n, team:who, auto:!!auto, rd:Math.floor(m.at/m.order.length)+1}); m.at++; m.t0=Date.now();
  if(who===0){ drSplash(n, m.picks[m.picks.length-1].rd, auto); }
  if(drOnClock()==null){ S.winter={picks:m.picks.filter(x=>x.team===0).map(x=>x.n), at:Date.now()}; save(); }
  if(cur==='draft') render();
}
/* your own pick: a quick splash with your team, the round and the player */
function drSplash(n, rd, auto){
  const p=P(n), me=TEAMS.find(t=>t.me)||TEAMS[0]||{}, g=document.createElement('div'); g.className='drsp';
  g.innerHTML=`<div class="drs-in" style="--tc:${p.c}"><div class="drs-k">YOUR PICK</div><div class="drs-t" style="font-size:${Math.min(24, 250/Math.max(6,(me.team||'YOUR TEAM').length)).toFixed(1)}px">${(me.team||'YOUR TEAM').toUpperCase()}</div>
    <div class="drs-c">${typeof pcard==='function'?pcard(n,{noTap:1}):scard(n,{noTap:1})}</div>
    <div class="drs-r">ROUND ${rd} ${auto?'· AUTO ':''}PICK</div><div class="drs-s">${p.t} · ${p.p} · ${p.f} FP/G</div></div>`;
  g.onclick=()=>g.remove(); document.body.appendChild(g); if(typeof SFX==='function') SFX('newcard'); setTimeout(()=>g.classList.add('out'),7300); setTimeout(()=>g.remove(),7700);   // +2s on screen
}
function drTick(){
  clearInterval(DR.iv);
  DR.iv=setInterval(()=>{ const m=DR.mock; if(!m || drOnClock()==null){ clearInterval(DR.iv); if(cur==='draft') render(); return; }
    const who=drOnClock(), left=PICK_SECS-Math.floor((Date.now()-m.t0)/1000);
    if(who===0 && !drAuto(0) && cur!=='draft' && DR.told!==m.at){ DR.told=m.at; drClockPop(); }
    if(who!==0){ if(Date.now()-m.t0 > 900+hsh(m.at+'cpu')*900){ const top=PL.filter(p=>!drTaken().has(p.n)&&!p.inj&&p.gp!==0).sort((a,b)=>b.f-a.f).slice(0,3); drPick(top[Math.floor(hsh(m.at+'pk')*top.length)].n); } }
    else if(left<=0 || (drAuto(0) && Date.now()-m.t0>600)){ const b=drBestAuto(); if(b) drPick(b.n, true); }
    const el=document.getElementById('drclock'); if(el){ const L=who===0?Math.max(0,left):PICK_SECS-Math.floor((Date.now()-m.t0)/1000); el.textContent=`${Math.floor(L/60)}:${String(L%60).padStart(2,'0')}`; el.classList.toggle('low', who===0 && L<=20); }
  }, 250);
}
/* you're on the clock but somewhere else in the app */
function drClockPop(){
  document.querySelector('.drcp')?.closest('.ov')?.remove();
  const o=overlay(`<div class="sheet drcp" style="--c:var(--green)"><div class="dk">⏰ YOU'RE ON THE CLOCK</div><b>WINTER RUN DRAFT</b><p>It's your pick. If the clock runs out, the app picks for you.</p>
    <button class="btn" id="drgo">GO TO THE DRAFT ▶</button></div>`, true);
  o.querySelector('#drgo').onclick=()=>{ o.remove(); go('draft'); };
  if(typeof SFX==='function') SFX('newcard');
}
/* tapping a player: DRAFT · CANCEL · STATS */
function drOpen(n){
  const p=P(n), taken=drTaken().has(n), mine=drOnClock()===0 && !taken;
  const o=overlay(`<div class="sheet drp" style="--c:#9ad8ff"><div class="drpc">${typeof pcard==='function'?pcard(n,{noTap:1}):face(p.t,p.n)}</div>
    <h3>${p.n.toUpperCase()}</h3><p>${p.t} · ${p.p} · ${p.f} FP/G${p.inj?` · <b style="color:#ff3b5c">${p.inj}</b>`:''}</p>
    <div class="acts3"><button class="btn dgo" id="dd" ${mine?'':'disabled'}>${taken?'DRAFTED':mine?'DRAFT':DR.mock?'NOT YOUR PICK':'DRAFT NOT STARTED'}</button><button class="btn dno" id="dc">CANCEL</button><button class="btn dst" id="ds">STATS</button></div></div>`);
  o.querySelector('#dd').onclick=()=>{ o.remove(); drPick(n); };
  o.querySelector('#dc').onclick=()=>o.remove();
  o.querySelector('#ds').onclick=()=>{ o.remove(); const before=new Set(document.querySelectorAll('.ov')); openPlayer(n);
    /* closing the player card brings back Draft / Cancel / Stats */
    const box=[...document.querySelectorAll('.ov')].find(c=>!before.has(c));
    if(box && drOnClock()===0 && !drTaken().has(n)){ const tl=box.querySelector('.pb-id p'); if(tl){ const b=document.createElement('button'); b.className='pb-draft'; b.textContent='DRAFT'; b.onclick=e=>{ e.stopPropagation(); box._drafted=1; box.remove(); drPick(n); }; tl.appendChild(b); } }
    if(box){ const iv=setInterval(()=>{ if(!box.isConnected){ clearInterval(iv); if(cur==='draft' && !box._drafted && !document.querySelector('.drp')) drOpen(n); } },120); } };
}
document.head.insertAdjacentHTML('beforeend',`<style>.drp{text-align:center}.drpc{width:120px;margin:0 auto 12px}.drp p{font-size:6.5px;color:var(--t2)}
.acts3{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:6px;margin-top:14px}.acts3 .btn{font-size:7px;padding:12px 4px}.acts3 .btn:disabled{opacity:.4}
.acts3 .btn.dgo{background:#2fd06a;color:#000;border-color:#000}.acts3 .btn.dno{background:#e0344a;color:#000;border-color:#000}.acts3 .btn.dst{background:#3c8cff;color:#000;border-color:#000}
.pb-id p:has(.pb-draft){display:flex;align-items:center;gap:8px}.pb-draft{margin-left:auto;font-family:inherit;font-size:9px;padding:6px 14px;line-height:1;color:#000!important;border:2px solid #000;border-radius:5px;background:#2fd06a;color:#04240f;box-shadow:0 2px 0 #000;cursor:pointer;vertical-align:middle}</style>`);
function draft(){
  const m=DR.mock, now=new Date(), who=drOnClock(), tm=i=>TEAMS[i]||{team:'?'};
  const fmt=d=>d.toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase()+' ET';
  let banner;
  if(!m){
    const etD=d=>d.toLocaleDateString('en-CA',{timeZone:'America/New_York'}), dd=Math.max(0,Math.round((Date.parse(etD(DRAFT_AT))-Date.parse(etD(now)))/864e5));   // Dec 20: calendar days in ET (was 1 DAY TO GO on draft day)
    banner=`<div class="drb pre"><div class="dk">WINTER RUN DRAFT</div><b>${fmt(DRAFT_AT)}</b><p>The draft order is drawn at random half an hour before (${ORDER_AT.toLocaleString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})} ET), snake format, from the teams the Commissioner has entered. Each pick gets 2:00. If time runs out, the app takes the highest FP/G player who isn't INJ or OUT.</p>
      <div class="cd">${dd>0?`${dd} DAY${dd>1?'S':''} TO GO`:'TONIGHT'}</div><button class="btn" onclick="drStart()">TRY A MOCK DRAFT ▶</button></div>`;
  } else if(who==null){
    banner=`<div class="drb done"><b class="dcb">DRAFT COMPLETE!</b><p>Scroll down to view your team. The Winter Run starts on December 28. Good luck!</p><button class="btn alt" onclick="DR.mock=null;render()">MOCK DRAFT · START OVER</button></div>`;
    const myp=m.picks.filter(x=>x.team===0).map(x=>x.n);
    if(myp.length) banner+=`<div class="zbox wint drwr"><b>WINTER RUN ROSTER</b><p class="dim">FROM YOUR DRAFT · ${myp.length} PLAYERS</p>
      <div class="tgrid wros">${myp.map(n=>`<div class="tt" data-pn="${String(n).replace(/"/g,'&quot;')}" onclick="openPlayer(this.dataset.pn)"><div class="ph cw">${scard(n,{noTap:1,fm:'AVG',gl:P(n).p})}</div></div>`).join('')}</div></div>`;
  } else {
    const t=tm(who), rd=Math.floor(m.at/m.order.length)+1, pk=m.at%m.order.length+1, mine=who===0;
    banner=`<div class="drb ${mine?'me':''}"><div class="oc"><span class="av" data-ch="${mine?S.active:chOf(t)}"></span><div><div class="dk">${mine?'YOU ARE ON THE CLOCK':'ON THE CLOCK'}</div><b>${t.team.toUpperCase()}</b><small>ROUND ${rd} · PICK ${pk} · #${m.at+1} OVERALL</small></div><div class="clk" id="drclock">2:00</div></div>
      <div class="nx">UP NEXT ${m.seq.slice(m.at+1,m.at+6).map(i=>`<span class="${i===0?'me':''}">${i===0?'YOU':tm(i).team.split(' ').pop().toUpperCase()}</span>`).join('')}</div></div>`;
  }
  const L=drList(), pages=Math.max(1,Math.ceil(L.length/6)); DR.wpg=Math.min(DR.wpg,pages-1);
  const taken=drTaken(), canPick=m&&who===0;
  const card=(p,k)=>`<div class="tt ${taken.has(p.n)?'own':''}" data-act="1" onclick="drOpen('${p.n.replace(/'/g,"\\'")}')"><div class="ph cw">${scard(p.n,{fm:'AVG',gl:p.p})}${taken.has(p.n)?'<span class="owt">DRAFTED</span>':''}</div></div>`;
  const f=DR.wf;
  const mine=(m?.picks||[]).filter(x=>x.team===0);
  const ad=drAuto(0), comm=drIsComm();
  const autoHead=`<span class="adh">AUTO DRAFT<button class="tgl ${ad?'on':'off'}" onclick="drSetAuto(0,${!ad})" aria-pressed="${ad}"><i></i><span>${ad?'ON':'OFF'}</span></button></span>`;
  const autoBar=`${comm?`<details class="dradc"><summary>COMMISSIONER · AUTO DRAFT FOR A TEAM ▾</summary>${TEAMS.map((t,i)=>`<label><span>${i===0?'YOU':(t.team||'').toUpperCase()}</span><button class="tgl sm ${drAuto(i)?'on':''}" onclick="event.preventDefault();drSetAuto(${i},${!drAuto(i)})"><i></i><span>${drAuto(i)?'ON':'OFF'}</span></button></label>`).join('')}</details>`:''}`;
  return mframe('fz dr','DRAFT', `${autoBar}${banner}
    <div class="wtop"><div class="qcap" style="margin:0">${f?`RESULTS · ${L.length} <span class="clr" onclick="DR.wf=null;DR.wpg=0;render()">✕ CLEAR</span>`:'AVAILABLE · HIGHEST FP/G · NO INJ/OUT'}</div><button class="srep sm blu" onclick="wvSearch(DR,true)">🔍 SEARCH</button></div>
    ${canPick?'<div class="drhint">TAP A PLAYER, THEN DRAFT HIM</div>':''}
    ${L.length?`<div class="wcar"><button class="warr" ${DR.wpg?'':'disabled'} onclick="wvGo(-1)">◀</button><div class="wtrack" id="wtrack">${Array.from({length:pages},(_,g)=>`<div class="tgrid wpage">${L.slice(g*6,g*6+6).map((p,k)=>card(p,g*6+k)).join('')}</div>`).join('')}</div><button class="warr" ${DR.wpg<pages-1?'':'disabled'} onclick="wvGo(1)">▶</button></div>
      <div class="wdots">${pages>1?Array.from({length:pages},(_,g)=>`<i class="${g===DR.wpg?'on':''}"></i>`).join(''):''}</div>`:'<div class="wnone">No players match.</div>'}
    ${m?`${m.at<m.seq.length?`<div class="zbox"><span class="zl">YOUR PICKS · ${mine.length}/${DRAFT_ROUNDS}</span>${mine.length?`<div class="hsc"><button class="harr" onclick="this.nextElementSibling.scrollBy({left:-200,behavior:'smooth'})" aria-label="Back">◀</button><div class="drmine2">${mine.map(x=>{ const p=P(x.n); return `<div data-pn="${p.n.replace(/"/g,'&quot;')}"><div class="ph cw">${scard(p.n,{noTap:1,noinj:1,fm:'AVG',gl:'R'+x.rd})}</div></div>`; }).join('')}</div><button class="harr" onclick="this.previousElementSibling.scrollBy({left:200,behavior:'smooth'})" aria-label="More">▶</button></div>`:'<span class="dim">None yet</span>'}</div>`:''}
      <div class="zbox"><span class="zl">DRAFT LOG</span><div class="drlog">${m.picks.slice().reverse().slice(0,12).map((x,k)=>`<div class="${x.team===0?'me':''}"><span>#${m.picks.length-k}</span>${x.team===0?'YOU':tm(x.team).team.toUpperCase()}<b>${x.n}</b>${x.auto?'<i>AUTO</i>':''}</div>`).join('')||'<span class="dim">Waiting on the first pick</span>'}</div></div>`:''}`, autoHead);
}
SCREENS.draft = draft;
AFTER.draft = ()=>{ wvTrackHook(); document.querySelectorAll('.drb .av[data-ch]').forEach(el=>{ if(!el.firstChild && BB.CHARS[el.dataset.ch]) el.appendChild(ballerCv(el.dataset.ch,2)); }); if(DR.mock && drOnClock()!=null && !DR.iv) drTick(); };
document.head.insertAdjacentHTML('beforeend',`<style>
.dr{--mc:#9ad8ff}
.dr .mhead{display:flex;align-items:center}.adh{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:6.5px;color:#9ad8ff}
.tgl.off{background:#e0344a;color:#000}.tgl.off i{background:#ffd0d6}
.drwr{margin-top:12px}.drb.done .dcb{display:block;text-align:center;font-size:16px;color:var(--green);text-shadow:0 3px 0 #000;margin:4px 0 10px}.drb.done p{text-align:center}
.drcp{text-align:center}.drcp .dk{font-size:9px;color:var(--green);animation:blink 1s steps(2) infinite}.drcp b{display:block;font-weight:normal;font-size:12px;margin:12px 0}.drcp p{font-size:6.5px;line-height:1.9;color:var(--t2);margin:0 0 14px}
.dradb{display:flex;align-items:center;gap:10px;border:2px solid #000;box-shadow:0 0 0 2px #2a3a5c;border-radius:10px;background:#0b1428;padding:10px 12px;margin-bottom:10px}
.dradb>div{flex:1;min-width:0}.dradb b{display:block;font-weight:normal;font-size:8px;color:#9ad8ff}.dradb small{display:block;font-size:5.5px;color:var(--t2);line-height:1.7;margin-top:5px}
.tgl{display:inline-flex;align-items:center;gap:6px;font-family:inherit;font-size:7px;border:2px solid #000;border-radius:999px;padding:4px 10px 4px 4px;background:#e0344a;color:#000;cursor:pointer;box-shadow:0 2px 0 #000}
.tgl i{width:16px;height:16px;border-radius:50%;background:#ffd0d6;border:2px solid #000}.tgl.on{background:#2fd06a;color:#000;flex-direction:row-reverse;padding:4px 4px 4px 10px}.tgl.on i{background:#fff}
.tgl.sm{font-size:5.5px}.tgl.sm i{width:11px;height:11px}
.dradc{margin:-2px 0 10px;border:2px dashed #2a3a5c;border-radius:8px;padding:8px 10px;font-size:6px;color:var(--t2)}.dradc summary{cursor:pointer;color:var(--gold)}
.dradc label{display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid #16223c}
.hsc{display:flex;align-items:center;gap:4px}.hsc .harr{flex:none;width:22px;height:40px;border:2px solid #000;border-radius:6px;background:var(--card);color:var(--t2);font-size:8px;cursor:pointer}
.drmine2{flex:1;min-width:0;display:flex;gap:8px;overflow-x:auto;scroll-behavior:smooth;scrollbar-width:none;padding-top:22px}.drmine2::-webkit-scrollbar{display:none}
.drmine2>div{flex:none;width:84px;cursor:pointer}.drmine2 .ph.cw{width:84px!important}
.drb{border:3px solid #000;box-shadow:0 0 0 2px #9ad8ff;border-radius:12px;padding:12px;background:linear-gradient(180deg,#10284a,#0a1530)}
.drb .dk{font-size:6px;color:#9ad8ff;letter-spacing:.08em}
.drb.pre{text-align:center}.drb.pre b{display:block;font-weight:normal;font-size:10px;color:#fff;margin:8px 0}
.drb p{font-size:6px;line-height:1.9;color:var(--t2);margin:0 0 10px}
.drb .cd{font-size:8px;color:var(--gold);margin-bottom:12px}
.drb.done{text-align:center}.drb.done b{display:block;font-weight:normal;font-size:12px;margin:8px 0 12px}
.drb .oc{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center}
.drb .oc .av canvas{width:48px;height:48px}
.drb .oc b{display:block;font-weight:normal;font-size:9px;margin:5px 0}.drb .oc small{font-size:5px;color:var(--t3)}
.drb .clk{font-size:18px;color:#fff;text-shadow:0 3px 0 #000;min-width:70px;text-align:right}.drb .clk.low{color:#ff3b5c;animation:blink .6s steps(2) infinite}
.drb.me{box-shadow:0 0 0 2px var(--green),0 0 22px rgba(57,255,106,.35);background:linear-gradient(180deg,#0c3a1e,#062012)}.drb.me .dk{color:var(--green);animation:blink 1s steps(2) infinite}
.drb .nx{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:5px;color:var(--t3);margin-top:10px}
.drb .nx span{padding:3px 5px;border:1px solid var(--edge);border-radius:4px;color:var(--t2)}.drb .nx span.me{border-color:var(--green);color:var(--green)}
.drhint{font-size:6px;color:var(--green);text-align:center;animation:blink 1.2s steps(2) infinite}
.drmine{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.drmine>div{text-align:center;min-width:0;cursor:pointer}.drmine .ph{aspect-ratio:1/1;border:2px solid #3b4a66;border-radius:5px;overflow:hidden;background:var(--tc)}
.drmine .ph img{width:100%;height:100%;object-fit:cover;object-position:50% 8%}
.drmine small{display:block;font-size:4.5px;color:var(--t3);margin-top:4px}.drmine b{display:block;font-weight:normal;font-size:5.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drlog>div{display:grid;grid-template-columns:26px auto 1fr auto;gap:6px;align-items:center;font-size:5.5px;color:var(--t2);padding:5px 0;border-bottom:1px solid #16223c}
.drlog>div.me{color:var(--green)}.drlog b{font-weight:normal;color:var(--t1);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.drlog i{font-style:normal;color:var(--gold)}
.dim{font-size:6px;color:var(--t3)}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* match-up on one screen */
.boss{gap:10px}.boss .sp canvas{width:62px!important;height:62px!important}
.boss .bn{font-size:5.5px;line-height:1.6}.boss .bn b{font-size:7px}
.bhp{height:8px;margin:5px 0 3px}.bsc{font-size:14px!important;margin-top:4px}.bsc i{font-size:6px}
.rooms.in{margin-top:10px;gap:4px;align-items:stretch}.rooms.in .room{padding:4px 0;font-size:5px;display:flex;flex-direction:column;justify-content:center;min-height:42px}.rooms.in .room b{font-size:5.5px;white-space:nowrap;letter-spacing:-.04em}
/* a live day box picked up the app-wide .live label style (red dot + an 8px top margin), which made it shorter than the rest */
.rooms .room.live{margin-top:0;font-size:5px;color:var(--t3)}.rooms .room.live::before{content:none}
.threat{margin-top:10px}
.dlg{height:calc(3 * 2em + 24px);min-height:0!important;overflow-y:auto;scrollbar-width:none}.dlg::-webkit-scrollbar{display:none}
.tonight>div{flex:none;width:64px;text-align:center;font-size:5.5px;color:var(--t2);line-height:1.7}
.tonight .ph.cw{width:64px!important;margin-bottom:4px}
.tonight .tcard img{height:auto;object-fit:initial}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* run colors: Fall = orange, Winter = light blue */
.wros{margin-top:12px}.wros .tt{cursor:pointer}
.fz.run-fall{--mc:#ff9a1f}.fz.run-winter{--mc:#7fd4ff}
.fz .mtabs button{border-color:color-mix(in srgb,var(--mc) 45%,var(--edge))}
.fz .rsel{border-color:var(--mc)}.fz .rsegs i.on{background:var(--mc)}
.rdrop a.on{border:2px solid var(--mc);border-radius:6px}
.shead .sk{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}.shead .sk.on{color:var(--mc);text-decoration:none}
/* waiver arrows, styled like the roster team arrows */
.warr{height:40px!important;align-self:center;border:2px solid #000!important;border-radius:6px;background:#e94560!important;color:#fff!important;font-size:10px!important;box-shadow:0 3px 0 #7a1020}
.warr:disabled{background:#3b2a40!important;box-shadow:none;opacity:.5!important}
.wcar{grid-template-columns:30px minmax(0,1fr) 30px!important}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* Nov 20 · Fantasy */
.fz .mtabs button.on{background:var(--mc);border-color:var(--mc);color:#000;box-shadow:0 0 10px color-mix(in srgb,var(--mc) 45%,transparent)}
.dlg{height:calc(2 * 2em + 20px)!important}   /* Dec 31: back to 2 lines so all of Playing Today fits (Dave) */
.shead span:nth-child(3),.shead span:nth-child(4),.srow>span:nth-child(4),.srow>b{text-align:center!important;justify-self:center}
.srow b.roll{color:var(--gold)}
.wkn .warr{height:32px!important;width:100%}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* small cards carry their own name/game/FP, so lists show nothing extra underneath */
.ph.cw>.owt{position:absolute;left:50%;top:auto;bottom:43%;transform:translateX(-50%) rotate(-8deg);z-index:9;font-size:5px;padding:3px 4px;background:#39ff6a;color:#000;border:1px solid #000;box-shadow:1px 1px 0 #000;white-space:nowrap}
.tt.own .ph.cw>.owt{background:#9ad8ff}
.tonight>div{font-size:0}
.tonight .ph.cw{width:84px!important}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
.drmine{gap:0!important}.drmine>div .ph.cw{width:124%!important;max-width:none}.drmine>div:last-child .ph.cw{width:100%!important}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
.fpt{display:grid!important;grid-template-columns:1fr 1fr;gap:4px}.fpt button{min-width:0;width:100%;text-align:center;white-space:nowrap}
/* schedule: long team names stay inside their box */
.txpage{padding:4px 2px 16px}.txpage h3{text-align:center;font-size:11px;margin:10px 0 12px;color:var(--blue,#3c8cff)}
.txback{font:inherit;font-size:6px;padding:7px 10px;border:2px solid var(--t3);border-radius:6px;background:transparent;color:var(--t2);cursor:pointer}
.txtabs{display:flex;border-bottom:2px solid #ffffff22;margin-bottom:8px}.txtabs button{flex:1;font:inherit;font-size:6px;padding:10px 0;background:none;border:0;border-bottom:3px solid transparent;color:var(--t3);cursor:pointer}
.txtabs button.on{color:#fff;border-bottom-color:var(--blue,#3c8cff)}.txtabs i{font-style:normal;color:var(--t3);margin-left:4px}
.txr{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:center;padding:10px 6px;border-bottom:1px solid #ffffff12;cursor:pointer}
.txr span{grid-row:span 2;font-size:5.5px;padding:5px 0;width:58px;text-align:center;border-radius:4px;border:2px solid #000}.txr span.a{background:#38c172;color:#041}.txr span.d{background:#ffd93d;color:#320}
.txr b{font-weight:normal;font-size:8px;color:#fff;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.6}.txr small{font-size:5px;color:var(--t3);line-height:1.6}
.txwk{font-size:5.5px;color:var(--blue,#3c8cff);letter-spacing:.08em;padding:14px 4px 6px;border-top:2px solid #ffffff18;margin-top:4px}.txwk:first-child{border-top:0;margin-top:0}
.txnone{text-align:center;font-size:6px;color:var(--t3);padding:32px 0}
.mrow{grid-template-columns:minmax(0,1fr) auto auto auto minmax(0,1fr)!important}.mrow .side{min-width:0}.mrow .side small{display:block;max-width:100%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.8;padding-top:1px}
</style>`);
document.head.insertAdjacentHTML('beforeend',`<style>
/* draft clock: Baller tucked into the top-left corner, text beside it */
.drb .oc{grid-template-columns:38px minmax(0,1fr) auto!important;align-items:start!important}
.drb .oc .av{position:static!important;display:block;width:38px;height:38px;transform:none!important}
.drb .oc .av canvas{width:38px!important;height:38px!important;display:block}
.drb .oc>div:nth-child(2){min-width:0}
.drb .oc b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drb .oc small{display:block;line-height:1.6}
</style>`);
document.head.insertAdjacentHTML('beforeend',`<style>
.drsp{position:fixed;inset:0;z-index:400;display:grid;place-items:center;background:radial-gradient(circle,rgba(0,0,0,.55),rgba(0,0,0,.88));animation:fade .25s;cursor:pointer}.drsp.out{opacity:0;transition:opacity .4s}
.drs-in{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;animation:drpop .5s cubic-bezier(.3,1.6,.5,1);padding:18px 22px 20px;border:3px solid #000;border-radius:16px;box-shadow:0 0 0 3px var(--gold),0 18px 40px rgba(0,0,0,.7);background:radial-gradient(120% 70% at 50% 0%,color-mix(in srgb,var(--tc) 70%,#000),#060b18 70%),#060b18;max-width:min(320px,88vw)}
@keyframes drpop{0%{transform:scale(.4) rotate(-6deg);opacity:0}100%{transform:none;opacity:1}}
.drs-k{font-size:5.5px;color:#fff;letter-spacing:.2em;opacity:.8}.drs-t{font-family:var(--tk,'Teko'),sans-serif;font-weight:700;font-style:italic;font-size:30px;line-height:.95;letter-spacing:.02em;padding:0 .22em 0 .08em;white-space:nowrap;background:linear-gradient(180deg,#fff6c8,#ffd93d 45%,#e0a21c 55%,#fff1b0);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 #000) drop-shadow(0 0 10px rgba(255,217,61,.35));max-width:100%}.drs-r{font-size:6.5px;color:#fff;background:var(--tc);padding:5px 9px;border:2px solid #000;border-radius:5px}
.drs-c{width:min(190px,50vw);margin:20px 0 6px}.drs-n{font-family:var(--tk,'Teko'),sans-serif;font-weight:700;font-size:30px;line-height:1;color:#fff;text-shadow:0 3px 0 #000}.drs-s{font-size:6px;color:var(--t2)}
/* match-up: one panel at a time, orange arrows cycle score → by day → today's boss */
.mbox{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0 14px}
.mbc{min-width:0;border:2px solid var(--edge);border-radius:10px;padding:8px;background:rgba(255,255,255,.02)}
.mbh{display:flex;align-items:center;gap:6px;padding-bottom:7px;margin-bottom:5px;border-bottom:2px dashed #2a3a5c}.mbh .av canvas{width:22px;height:22px;image-rendering:pixelated}
.mbh div{flex:1;min-width:0}.mbh b{display:block;font-weight:normal;font-size:5.5px;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mbh small{display:block;font-size:4.5px;color:var(--t3)}.mbh em{font-style:normal;font-size:11px;color:var(--orange)}
.mbr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:5px;align-items:center;padding:4px 0;font-size:5px;border-bottom:1px solid rgba(255,255,255,.05)}
.mbr span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mbr span i{font-style:normal;color:#ff8fa0;font-size:4px}.mbr small{font-size:4px;color:var(--t3)}.mbr b{font-weight:normal;color:var(--gold);font-size:6px}
.mbr.z{opacity:.45}
.mbr.mbhd{border-bottom:2px solid #2a3a5c;padding:2px 0 4px}.mbr.mbhd span,.mbr.mbhd small,.mbr.mbhd b{font-size:4px;color:var(--t3);letter-spacing:.06em}
.mucar .muc{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;gap:8px;align-items:center;margin-top:8px}
/* each panel sits in its own dashed box, like Today's Boss (red): Match-up orange, Score By Day teal */
.mucar .mupan.v-score{border:2px dashed var(--orange);border-radius:8px;background:rgba(255,140,40,.07);padding:4px 8px}.mucar .mupan.v-score .bsc{font-size:12px!important}.mucar .mupan.v-score .boss{gap:6px}
.mucar .mupan.v-days{border:2px dashed #3cc4ff;border-radius:8px;background:rgba(60,196,255,.07);padding:4px 6px}
.mucar .mupan.v-boss .threat{height:100%;box-sizing:border-box}
/* panel styling options (Dec 7 round): S.mus = 1…5 */
.mucar.mus1 .mupan.v-score,.mucar.mus1 .mupan.v-days,.mucar.mus1 .mupan .threat{border-style:solid;border-color:transparent}
.mucar.mus2 .mupan.v-score,.mucar.mus2 .mupan.v-days,.mucar.mus2 .mupan .threat{border-color:transparent;background:none}
.mucar.mus3 .mupan.v-score,.mucar.mus3 .mupan.v-days,.mucar.mus3 .mupan .threat{border:0;border-left:4px solid var(--orange);border-radius:3px;background:none}
.mucar.mus3 .mupan.v-days{border-left-color:#3cc4ff}.mucar.mus3 .mupan .threat{border-left-color:#ff3b5c}
.mucar.mus4 .mupan.v-score,.mucar.mus4 .mupan.v-days,.mucar.mus4 .mupan .threat{border:1px solid rgba(255,140,40,.35);background:linear-gradient(180deg,rgba(255,140,40,.16),transparent 70%)}
.mucar.mus4 .mupan.v-days{border-color:rgba(60,196,255,.35);background:linear-gradient(180deg,rgba(60,196,255,.16),transparent 70%)}
.mucar.mus4 .mupan .threat{border-color:rgba(255,59,92,.35);background:linear-gradient(180deg,rgba(255,59,92,.16),transparent 70%)}
.mucar.mus5 .mupan.v-score,.mucar.mus5 .mupan.v-days,.mucar.mus5 .mupan .threat{border:0;background:#050912;box-shadow:inset 0 2px 6px rgba(0,0,0,.8),inset 0 0 0 1px rgba(255,255,255,.04)}
.mucar .mupan{height:84px;display:flex;flex-direction:column;justify-content:center;min-width:0;overflow:hidden}
.mucar .mupan .rooms.in{margin-top:0;display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}.mucar .mupan .rooms.in .room{min-width:0;padding:6px 0;font-size:4.5px;min-height:48px}.mucar .mupan .rooms.in .room b{font-size:4.5px;letter-spacing:-.08em}
.mucar .mupan .bsc{flex-wrap:nowrap!important;white-space:nowrap;font-size:14px!important;gap:4px!important}.mucar .mupan .bsc i{font-size:5px!important}
.mucar .mupan .rooms.in .room b{display:block;font-size:5px!important;line-height:1.5}.mucar .mupan .threat{margin-top:0;padding:6px 8px}.mucar .mupan .threat .ph.cw{width:44px!important;height:auto;border:0;overflow:visible;background:none}
.mucar .mupan .threat small+small{margin-top:3px;color:var(--t3)}
.mucar .mupan .boss .sp canvas{width:56px!important;height:56px!important}
.muarr{height:44px;padding:0;border:2px solid #000;border-radius:6px;background:var(--orange);color:#1a0d00;font-size:10px;cursor:pointer;box-shadow:0 3px 0 #8a5300}
.muarr:active{transform:translateY(2px);box-shadow:0 1px 0 #8a5300}
.mudots{display:flex;justify-content:center;gap:10px;margin-top:10px}.mudots i{font-style:normal;font-size:4.5px;color:var(--t3);cursor:pointer}.mudots i.on{color:var(--orange)}
/* Playing Today scrolls sideways again (the cards allowed vertical panning only) */
.tonight{padding-top:22px!important}.tonight .rc16{touch-action:pan-x pan-y!important}
/* standings: FP in the same font and size as W-L */
.lbox .srow>b{font-size:inherit;font-family:inherit}
/* empty IR: one outline, not two */
.irtray .rc16.empty{border:0!important;padding:0!important}.irtray .rc16.empty .rc-in{background:none!important}
</style>`);

