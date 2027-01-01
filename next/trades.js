/* NBA Arcade · NEXT · new Fantasy rules (Nov 24): waivers, IR roster lock, trades.
   · Acquisitions: 7 per matchup (7-day week)                     [fantasy.js addsLeft]
   · Waiver period: 1 day. A dropped player sits on waivers for a day; adding him is a CLAIM.
   · Waiver order: rolling. A successful claim moves you to the back; it never resets.
     The starting order is the reverse of the draft order.
   · IR roster lock: if your IR player is no longer OUT, you can't add, claim or trade until you move him off IR.
   · Trades: 2 teams (3-team deals dropped Dec 2). Deadline at 3/5 of the way through each run. 2-day review; 3 veto votes kill a trade.
   Preview only: sample data on this phone, nothing reaches the real league. */

/* ── IR ROSTER LOCK ── */
const rosterLocked = () => !!S.fl.ir[0] && !isOut(S.fl.ir[0]);
function lockSay(){ say(`🔒 Roster locked · ${nm(S.fl.ir[0])} is healthy but still on IR`); }
const lockBanner = () => rosterLocked() ? `<div class="lockb"><b>🔒 ROSTER LOCKED</b><span>${nm(S.fl.ir[0])} is no longer OUT. Move him off IR to unlock adds, claims and trades. You can still drop a player to make room for him.</span><button onclick="FZ.tab='roster';render()">FIX ▶</button></div>` : '';

/* ── WAIVERS ── */
const DRAFT_ORDER = [2,5,0,3,1,4];                        // sample Fall draft order (team indexes)
S.wo ||= DRAFT_ORDER.slice().reverse();                   // waiver order starts as the reverse of the draft
/* keep the order valid for however many teams the league has (the test league has more than the sample) */
const woList = () => { const n=TEAMS.length; const w=(S.wo||[]).filter(t=>t<n); for(let i=0;i<n;i++) if(!w.includes(i)) w.unshift(i); return S.wo=w; };
S.claims ||= [];
/* Dec 17: claims must be a list (an earlier cloud save could turn it into an object on some devices) */
const CLM = () => Array.isArray(S.claims) ? S.claims : (S.claims = Object.values(S.claims||{}).filter(x=>x&&typeof x==='object'));
const ymdET = (d=new Date()) => d.toLocaleDateString('en-CA',{timeZone:'America/New_York'});
const addDays = (ymd,n) => { const d=new Date(ymd+'T12:00:00'); d.setDate(d.getDate()+n); return ymdET(d); };
/* Sample: three players other teams dropped yesterday are on waivers until tomorrow */
S.wvDrops ||= (()=>{ const r=rostered(); const L=PL.filter(p=>p.n && !r.has(p.n) && !isOut(p.n)).sort((a,b)=>b.l5-a.l5); return [L[1],L[4],L[8]].filter(Boolean).map((p,k)=>({n:p.n, by:1+k, until:addDays(ymdET(),1)})); })();
const onWaivers = n => S.wvDrops.some(w=>w.n===n && w.until>ymdET()) || CLM().some(c=>c.n===n);
const myWaiverSpot = () => woList().indexOf(0)+1;

function placeClaim(n){
  if(CLM().some(c=>c.n===n)){ say('You already have a claim on him'); return; }
  const slots=[...S.fl.act.map((x,i)=>['a'+i,x]), ...S.fl.bench.map((x,i)=>['b'+i,x])].filter(x=>x[1]);
  const full = !S.fl.act.includes(null) && !S.fl.bench.includes(null);
  const o=overlay(`<div class="sheet" style="--c:var(--gold)"><h3>⏳ WAIVER CLAIM</h3>
    <p><b style="color:var(--gold);font-weight:normal">${n}</b> is on waivers until tomorrow. Claims run then, in waiver order. You're <b style="color:var(--gold);font-weight:normal">#${myWaiverSpot()} of ${woList().length}</b>. If you get him, you move to the back of the line.</p>
    ${full?`<div class="cap">PICK WHO TO DROP IF THE CLAIM GOES THROUGH</div><div class="dlist">${slots.map(([pos,x])=>{ const p=P(x); return `<button data-p="${pos}"><span class="mini" style="--tc:${p.c}">${cface(p.t,p.n)}</span><span>${p.n}<small>${p.t} · ${p.f} FP/G</small></span><b>DROP</b></button>`; }).join('')}</div>`
      :`<div class="acts"><button class="btn" id="go">PLACE CLAIM</button></div>`}</div>`);
  const done=drop=>{ o.remove(); CLM().push({n, drop, at:ymdET()}); save(); render(); say(`Claim placed on ${nm(n)} · runs tomorrow`); window.SFX?.('saved'); };
  o.querySelector('#go')?.addEventListener('click',()=>done(null));
  o.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>done(getSlot(b.dataset.p)));
}
/* Run the claims (preview button; the real thing runs once a day) */
function runClaims(){
  if(!CLM().length){ say('No claims to run'); return; }
  const res=[];
  for(const c of CLM().splice(0)){
    // a CPU team ahead of you in line wants the same player half the time
    const ahead=woList().slice(0, woList().indexOf(0)), rival=ahead.find(t=>hsh(c.n+'|cl'+t)<.25);
    if(rival!=null || addsLeft()<=0){ res.push(`✗ ${nm(c.n)} went to ${TEAMS[rival??1].team}`); if(rival!=null){ S.wo=S.wo.filter(x=>x!==rival).concat(rival); (OTHER[rival] ||= []).push(c.n); } continue; }
    let pos = S.fl.act.indexOf(null)>=0 ? 'a'+S.fl.act.indexOf(null) : S.fl.bench.indexOf(null)>=0 ? 'b'+S.fl.bench.indexOf(null) : null;
    if(!pos && c.drop){ const k=S.fl.act.indexOf(c.drop); pos = k>=0 ? 'a'+k : 'b'+S.fl.bench.indexOf(c.drop); }
    if(!pos){ res.push(`✗ ${nm(c.n)} · no room on your roster`); continue; }
    setSlot(pos, c.n); S.wv.used++; S.wo=S.wo.filter(x=>x!==0).concat(0);
    const d=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'}); S.wv.log.unshift({t:'ADD',n:c.n,d}); if(c.drop) S.wv.log.unshift({t:'DROP',n:c.drop,d});
    res.push(`✓ ${nm(c.n)} is yours · you move to #${S.wo.length} in waiver order`);
  }
  S.wvDrops=S.wvDrops.filter(w=>!S.fl.act.includes(w.n)&&!S.fl.bench.includes(w.n));
  save(); render(); overlay(`<div class="sheet" style="--c:var(--gold)"><h3>⏳ CLAIMS RUN</h3><div class="chg">${res.map(r=>`<span>${r}</span>`).join('')}</div></div>`);
}
function waiverOrder(){
  overlay(`<div class="sheet" style="--c:var(--gold)"><h3>WAIVER ORDER</h3><p>Rolling order. A successful claim sends that team to the back. It never resets. It started as the reverse of the draft order.</p>
    <div class="wol">${woList().map((t,k)=>`<div class="${t===0?'me':''}"><b>${k+1}</b><span class="av" data-ch="${t===0?S.active:chOf(TEAMS[t])}"></span><span>${TEAMS[t].team}</span><small>${t===0?'YOU':TEAMS[t].m}</small></div>`).join('')}</div>
    ${CLM().length?`<div class="cap">YOUR CLAIMS · RUN TOMORROW</div>${CLM().map(c=>`<div class="clm"><span>${c.n}</span><small>${c.drop?'DROP '+nm(c.drop):'OPEN SPOT'}</small><button onclick="S.claims=CLM().filter(x=>x.n!=='${c.n.replace(/'/g,"\\'")}');save();this.closest('.ov').remove();waiverOrder();render()">CANCEL</button></div>`).join('')}<div class="acts"><button class="btn alt" onclick="this.closest('.ov').remove();runClaims()">PREVIEW: RUN CLAIMS NOW</button></div>`:''}</div>`);
  document.querySelectorAll('.wol .av[data-ch]').forEach(el=>{ if(!el.firstChild&&BB.CHARS[el.dataset.ch]) el.appendChild(ballerCv(el.dataset.ch,1)); });
}
/* waivers page: lock banner + waiver-order strip on top */
const _wvPage = wvPage;
wvPage = function(){
  return lockBanner() + `<div class="wostrip" onclick="waiverOrder()"><span>WAIVER ORDER</span><b>#${myWaiverSpot()} OF ${woList().length}</b>${CLM().length?`<i>${CLM().length} CLAIM${CLM().length>1?'S':''} PENDING</i>`:'<i>1-DAY WAIVERS</i>'}<em>▶</em></div>` + _wvPage();
};
const _rosterStage = rosterStage;
rosterStage = function(){ return lockBanner() + _rosterStage(); };

/* ── TRADES ── */
const RUN = {start:'2026-12-28', end:'2027-02-21', name:'WINTER RUN'};   // Dec 22: Winter Run
const TRADE_DEADLINE = (()=>{ const a=new Date(RUN.start+'T12:00:00'), b=new Date(RUN.end+'T12:00:00'); return ymdET(new Date(+a + (b-a)*3/5)); })();
const VETO_N = 3, REVIEW_DAYS = 2;   // Dec 17: 3 vetoes (was 5)
const fmtYmd = ymd => new Date(ymd+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}).toUpperCase();
const pastDeadline = () => ymdET() > TRADE_DEADLINE;
const rosterOfT = i => i===0 ? [...S.fl.act,...S.fl.bench].filter(Boolean) : (OTHER[i]||[]).slice();
S.trades ||= [ /* a league trade already in review, so the veto flow has something to show */
  {id:1, teams:[2,4], moves:[{n:(OTHER[2]||[])[3], from:2, to:4},{n:(OTHER[4]||[])[2], from:4, to:2},{n:(OTHER[4]||[])[9], from:4, to:2}], status:'review', at:addDays(ymdET(),-1), ends:addDays(ymdET(),1), vetoes:['Riley','Jordan']} ];
const TZ = {teams:[0,null,null], dest:{}};
/* Dec 28: real trades on the real league live in livetrades.js (LT); the sample trades stay for the preview */
const LTON = () => typeof LIVE!=='undefined' && LIVE.on && !!window.LT;
const TRL = () => LTON() ? LT.list() : (S.trades||[]);

/* Trades work like Waivers: every player on another team is listed, best first, with Search + filters, and a tag
   saying whose he is. Tap one to ask for him; his team becomes your trade partner. Then tap who you'd send. 2 teams only. */
TZ.f = TZ.f || null; TZ.n = TZ.n || 12;
function tmPool(){
  const f=TZ.f||{}, own={}; for(let i=1;i<TEAMS.length;i++) for(const n of rosterOfT(i)) own[n]=i;
  let L=Object.keys(own).map(n=>({n, p:P(n), i:own[n]})).filter(x=>x.p && x.p.n);
  if(f.q) L=L.filter(x=>x.n.toLowerCase().includes(f.q.toLowerCase()));
  if(f.ft!=='' && f.ft!=null) L=L.filter(x=>x.i===+f.ft);
  if(f.team) L=L.filter(x=>x.p.t===f.team);
  if(f.hide) L=L.filter(x=>!x.p.inj);
  const FPR={a:v=>v>25, b:v=>v>=20&&v<=25, c:v=>v>=15&&v<20, d:v=>v<15}[f.fpg];
  if(FPR) L=L.filter(x=>FPR(+x.p.f||0));
  if(TZ.teams[1]!=null) L=L.filter(x=>x.i===TZ.teams[1]);   // once you've asked for someone, only his team's players
  return L.sort((a,b)=>(+b.p.f||0)-(+a.p.f||0));
}
function tmSearch(){
  const f=Object.assign({q:'',ft:'',team:'',hide:false,fpg:''}, TZ.f||{}), teams=[...new Set(PL.map(p=>p.t))].sort();
  const o=overlay(`<div class="sheet wsrch" style="--c:var(--blue)"><h3>🔍 FIND A PLAYER</h3>
    <label>NAME</label><input id="sq" placeholder="Search by name..." value="${f.q.replace(/"/g,'&quot;')}">
    <label>FANTASY TEAM</label><select id="sf"><option value="">Every team</option>${TEAMS.map((t,i)=>i?`<option value="${i}" ${String(f.ft)===String(i)?'selected':''}>${t.team} (${t.m})</option>`:'').join('')}</select>
    <label>NBA TEAM</label><select id="st"><option value="">All Teams</option>${teams.map(t=>`<option ${f.team===t?'selected':''}>${t}</option>`).join('')}</select>
    <label>INJURY STATUS</label><div class="seg" data-k="hide"><button data-v="false" class="${!f.hide?'on':''}">ALL</button><button data-v="true" class="${f.hide?'on':''}">HIDE OUT/INJ</button></div>
    <label>FP/G</label><div class="seg fpg" data-k="fpg">${[['','ALL'],['a','> 25'],['b','20–25'],['c','15–20'],['d','< 15']].map(([v,l])=>`<button data-v="${v}" class="${f.fpg===v?'on':''}">${l}</button>`).join('')}</div>
    <div class="acts"><button class="btn alt" id="sc">CLEAR</button><button class="btn" id="sg">SHOW PLAYERS</button></div></div>`);
  o.querySelectorAll('.seg').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{ const k=g.dataset.k; f[k]=k==='hide'?b.dataset.v==='true':b.dataset.v; g.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); }));
  const go=()=>{ f.q=o.querySelector('#sq').value.trim(); f.ft=o.querySelector('#sf').value; f.team=o.querySelector('#st').value; TZ.f=f; TZ.n=12; o.remove(); render(); };
  o.querySelector('#sg').onclick=go; o.querySelector('#sq').onkeydown=e=>{ if(e.key==='Enter') go(); };
  o.querySelector('#sc').onclick=()=>{ TZ.f=null; TZ.n=12; o.remove(); render(); };
  setTimeout(()=>o.querySelector('#sq').focus(),50);
}
/* tapping a player in Trades: like the Draft sheet. ADD TO TRADE, and say whether more players are coming */
function tmOpen(n, i){
  const p=P(n), want=TZ.dest[n]===0, other=TZ.teams[1]!=null && TZ.teams[1]!==i, team=TEAMS[i].team.toUpperCase();
  const have = other ? 0 : tmFrom(i), full = have>=TRADE_MAX, last = have===TRADE_MAX-1;
  const o=overlay(`<div class="sheet drp tmsh" style="--c:var(--blue)"><div class="drpc">${typeof pcard==='function'?pcard(n,{noTap:1}):face(p.t,p.n)}</div>
    <h3>${p.n.toUpperCase()}</h3><p>${p.t} · ${p.p} · ${p.f} FP/G · ${team}</p>
    ${other?`<p class="tmwarn">You're building a trade with ${TEAMS[TZ.teams[1]].team}. Adding him starts a new trade with ${TEAMS[i].team}.</p>`:''}
    ${want?`<div class="acts3"><button class="btn dno" id="tr">REMOVE</button><button class="btn dst" id="ts">STATS</button><button class="btn alt" id="tc">CLOSE</button></div>`
      :full?`<div class="tmq">YOU ALREADY HAVE ${TRADE_MAX} PLAYERS FROM ${team} · THAT'S THE MAX</div>`
      :last?`<div class="acts2" style="grid-template-columns:1fr"><button class="btn dgo" id="t1">ADD TO TRADE</button></div><div class="tmq">THIS IS YOUR LAST ONE FROM ${team} (MAX ${TRADE_MAX})</div>`
      :`<div class="tmq">ADDING MORE PLAYERS FROM ${team}?</div>
    <div class="acts2"><button class="btn dgo" id="t1">ADD TO TRADE</button><button class="btn dmore" id="t2">ADD TO TRADE<small>+ ADD ADDITIONAL PLAYER</small></button></div>
    <div class="acts2"><button class="btn dno" id="tc">CANCEL</button><button class="btn dst" id="ts">STATS</button></div>`}</div>`);
  const add=more=>{ o.remove(); if(TZ.dest[n]!==0) tmWant(n,i); TZ.wpg=0;
    if(more){ say(`Pick another ${TEAMS[i].team} player`); setTimeout(()=>document.querySelector('.wcar')?.scrollIntoView({behavior:'smooth',block:'center'}),80); }
    else setTimeout(()=>{ const el=document.querySelector('.tmsend'); if(el){ el.scrollIntoView({behavior:'smooth',block:'center'}); say('Now tap who you send'); } },80); };
  o.querySelector('#t1')?.addEventListener('click',()=>add(false));
  o.querySelector('#t2')?.addEventListener('click',()=>add(true));
  o.querySelector('#tr')?.addEventListener('click',()=>{ o.remove(); tmWant(n,i); });
  o.querySelector('#tc').onclick=()=>o.remove();
  o.querySelector('#ts').onclick=()=>{ o.remove(); openPlayer(n); };
}
/* ask for a player: his team becomes the partner (switching partner clears the deal) */
function tmWant(n, i){
  if(TZ.teams[1]!==i){ if(Object.keys(TZ.dest).length && TZ.teams[1]!=null) say(`Switched to a trade with ${TEAMS[i].team}`); TZ.teams=[0,i,null]; TZ.dest={}; }
  if(TZ.dest[n]===0) delete TZ.dest[n]; else TZ.dest[n]=0;
  window.SFX?.('tap'); render();
}
function tradesPage(){
  /* Dec 20 launch: trades aren't in the real league yet (this page is a preview on this phone only), so the real league shows a note instead of sample trades */
  if(window.LAUNCH && LAUNCH.league==='' && !LTON()) return `<div class="zbox" style="text-align:center;padding:22px 14px"><b style="font-size:10px">TRADES ARE COMING SOON</b><p class="dim" style="margin-top:10px;line-height:1.9">Trading between teams isn't open in the league yet. When it is, you'll be able to propose trades right here.</p></div>`;
  tmSeen();   // Dec 17: seeing the Trades tab clears the red dot for trades in review
  const locked=rosterLocked(), dead=pastDeadline(), dl=Math.ceil((new Date(TRADE_DEADLINE+'T23:59:00') - new Date())/864e5);
  TZ.teams[2]=null; const pt=TZ.teams[1], parts=pt!=null?[0,pt]:[0];
  const L=tmPool(), f=TZ.f, chips=f?[f.q&&`“${f.q}”`, f.ft!==''&&f.ft!=null&&TEAMS[+f.ft]?.team.toUpperCase(), f.team, f.hide&&'NO OUT/INJ', ({a:'FP/G > 25',b:'FP/G 20–25',c:'FP/G 15–20',d:'FP/G < 15'})[f.fpg]].filter(Boolean).join(' · '):'';
  const card=x=>{ const want=TZ.dest[x.n]===0; return `<div class="tt tmpl ${want?'want':''}" onclick="tmOpen('${x.n.replace(/'/g,"\\'")}',${x.i})">
      <div class="ph cw">${scard(x.n,{fm:'AVG',noTap:1})}${want?'<span class="wck">✓ WANT</span>':''}</div><span class="owner"><span class="av" data-ch="${chOf(TEAMS[x.i])}"></span>${TEAMS[x.i].team.toUpperCase()}</span></div>`; };
  const moves=Object.entries(TZ.dest).map(([n,to])=>({n,to,from:to===0?pt:0}));
  const send = pt!=null ? `<div class="qcap">YOU SEND · TAP YOUR PLAYERS</div><div class="tmsend">${rosterOfT(0).sort((a,b)=>P(b).f-P(a).f).map(n=>{ const go=TZ.dest[n]===pt; return `<button class="tmp ${go?'go':''}" onclick="tmToggle('${n.replace(/'/g,"\\'")}',0)"><span class="mini" style="--tc:${P(n).c}">${face(P(n).t,n)}</span><span class="tn">${P(n).s}<small>${P(n).f} FP/G</small></span>${go?'<i>→ THEM</i>':''}</button>`; }).join('')}</div>` : '';
  const net=t=>moves.reduce((a,m)=>a+(m.to===t?+P(m.n).f:0)-(m.from===t?+P(m.n).f:0),0);
  /* Dec 29 (Dan: a 1-for-1 said Dave would have 14): on the real league count the league's own roster (IR included)
     against that team's real limit (13, or 14 with a player on IR) */
  const lsr=LTON()?(LIVE.E('leagueState')?.rosters||{}):null;
  const base=t=>lsr?(lsr[TEAMS[t].mid]||[]).length:rosterOfT(t).length;
  const maxOf=t=>{ if(!LTON()) return 13; try{ return +LIVE.W.effectiveRosterSize(TEAMS[t].mid)||13; }catch(e){ return 13; } };
  const size=t=>base(t)+moves.filter(m=>m.to===t).length-moves.filter(m=>m.from===t).length;
  const bad=parts.filter(t=>size(t)>maxOf(t));
  const ok=pt!=null && moves.some(m=>m.to===0) && moves.some(m=>m.to===pt) && !bad.length && !locked && !dead;
  const machine = pt!=null ? `<div class="tmach ${TZ.spin?'spin':''}"><div class="tmt">TRADE MACHINE</div>
    <div class="tmrows">${parts.map(t=>{ const inn=moves.filter(m=>m.to===t), v=net(t); return `<div class="tmr"><span class="av" data-ch="${t===0?S.active:chOf(TEAMS[t])}"></span><div class="get"><small>${t===0?'YOU GET':TEAMS[t].team.toUpperCase()+' GETS'}</small><div>${inn.length?inn.map(m=>`<span class="chip">${P(m.n).s}</span>`).join(''):'<span class="chip e">—</span>'}</div></div><b class="${v>0?'up':v<0?'dn':''}">${v>0?'+':''}${v.toFixed(1)}<small>FP/G</small></b></div>`; }).join('')}</div>
    ${bad.length?`<div class="tmw">! ${bad.map(t=>t===0?'YOU':TEAMS[t].team).join(', ')} would have ${size(bad[0])} players (max ${maxOf(bad[0])})</div>`:''}
    <div class="tmbtns"><button class="tmclr" onclick="TZ.dest={};TZ.teams=[0,null,null];render()">CLEAR</button><button class="lever ${ok?'':'off'}" ${ok?'':'disabled'} onclick="tmPropose()"><i></i><span>${dead?'DEADLINE PASSED':locked?'ROSTER LOCKED':'PULL TO PROPOSE'}</span></button></div></div>` : '';
  /* Dec 31 (Dave): only trades still in motion stay on the page; every trade, old and new, is in TRADE HISTORY */
  const live=TRL().slice().reverse().filter(tr=>tr.status==='pending'||tr.status==='review').map(tr=>tradeCard(tr)).join('');
  return `<div class="tdl ${dead?'past':dl<=7?'soon':''}"><span>TRADE DEADLINE</span><b>${fmtYmd(TRADE_DEADLINE)}</b><i>${dead?'CLOSED FOR THIS RUN':`${dl} DAY${dl===1?'':'S'} LEFT`}</i></div>
    ${machine}${send}
    <div class="wtop tmtop"><div class="wbtn2"><button class="srep sm blu" onclick="tmSearch()">🔍 SEARCH/FILTER</button></div>
    <div class="qcap">${f?`RESULTS · ${L.length} <span class="clr" onclick="TZ.f=null;render()">✕ CLEAR</span><br><span class="dim">${chips}</span>`:(pt!=null?`${TEAMS[pt].team.toUpperCase()} · TAP TO ADD MORE OF THEIR PLAYERS`:'TAP PLAYER TO<br>INITIATE TRADE')}</div></div>
    ${L.length?(()=>{ const pages=Math.max(1,Math.ceil(L.length/6)); TZ.wpg=Math.min(TZ.wpg||0,pages-1);
      return `<div class="wcar"><button class="warr" ${TZ.wpg?'':'disabled'} onclick="wvGo(-1)" aria-label="Previous">◀</button>
      <div class="wtrack" id="wtrack">${Array.from({length:pages},(_,g)=>`<div class="tgrid wpage tmgrid">${L.slice(g*6,g*6+6).map(card).join('')}</div>`).join('')}</div>
      <button class="warr" ${TZ.wpg<pages-1?'':'disabled'} onclick="wvGo(1)" aria-label="Next">▶</button></div>
      <div class="wdots">${pages>1?Array.from({length:pages},(_,g)=>`<i class="${g===TZ.wpg?'on':''}"></i>`).join(''):''}</div>`; })():'<div class="wnone">No players match. Try fewer filters.</div>'}
    ${live?`<div class="qcap">TRADES IN PROGRESS</div><div class="trl">${live}</div>`:''}
    ${TRL().length?`<div class="tmhist"><button class="srep sm" onclick="tmHistory()">📜 TRADE HISTORY · ${TRL().length}</button></div>`:''}
    <div class="tmrule">Trades are between two teams. The other team has to accept, then it sits in a ${REVIEW_DAYS}-day league review. ${VETO_N} veto votes cancel a trade.</div>`;
}
function tmTeam(slot,i){ const prev=TZ.teams[slot]; TZ.teams[slot]=i; if(i!=null && TZ.teams.filter(x=>x===i).length>1) TZ.teams[slot]=prev;
  if(slot===1 && i==null) TZ.teams[2]=null;
  const parts=TZ.teams.filter(t=>t!=null); for(const n in TZ.dest){ if(!parts.some(t=>rosterOfT(t).includes(n)) || !parts.includes(TZ.dest[n])) delete TZ.dest[n]; }
  render(); }
/* tap a player: 2 teams → send to the other team; 3 teams → cycles through destinations, then back off */
const TRADE_MAX = 3;   // Dec 9: at most 3 players from any one Fantasy team in a trade
const tmFrom = t => Object.keys(TZ.dest).filter(x=>rosterOfT(t).includes(x)).length;
function tmToggle(n, from){
  const parts=TZ.teams.filter(t=>t!=null), others=parts.filter(t=>t!==from), cur=TZ.dest[n];
  if(cur==null && tmFrom(from)>=TRADE_MAX){ say(`Max ${TRADE_MAX} players from one team`); return; }
  const k = cur==null ? 0 : others.indexOf(cur)+1;
  if(k>=others.length) delete TZ.dest[n]; else TZ.dest[n]=others[k];
  window.SFX?.('tap'); render();
}
function tmPropose(){
  if(rosterLocked()){ lockSay(); return; }
  if(document.querySelector('.lever.off')){ say('Every team has to send or get someone, and rosters stay at 13 max'); return; }
  const parts=TZ.teams.filter(t=>t!=null), moves=Object.entries(TZ.dest).map(([n,to])=>({n,to,from:parts.find(t=>rosterOfT(t).includes(n))}));
  if(LTON()) return LT.propose(parts, moves);
  TZ.spin=true; render(); window.SFX?.('lock');
  setTimeout(()=>{ TZ.spin=false; S.trades.push({id:Date.now(), teams:parts, moves, status:'pending', at:ymdET(), accepted:[0], vetoes:[]}); TZ.dest={}; save(); render(); window.SFX?.('saved'); say('Trade proposed · waiting on the other team'+(parts.length>2?'s':'')); }, 1100);
}
function tradeCard(tr){
  const mine=tr.teams.includes(0), steps=['PROPOSED','ACCEPTED','REVIEW','DONE'], at={pending:0,review:2,done:3,vetoed:2,declined:0}[tr.status];
  const who=t=>t===0?'YOU':TEAMS[t].team.split(' ').slice(-1)[0].toUpperCase();
  if(!tr.moves.every(m=>m.n&&P(m.n)?.n) || !tr.teams.every(t=>TEAMS[t])) return '';
  const legs=tr.teams.map(t=>{ const g=tr.moves.filter(m=>m.to===t); return `<div class="leg"><span class="av" data-ch="${t===0?S.active:chOf(TEAMS[t])}"></span><b>${who(t)}</b><span>GETS</span>${g.map(m=>`<i>${P(m.n).s}</i>`).join('')||'<i>—</i>'}</div>`; }).join('');
  /* Dec 31 (Dan): for a live trade (sent, in review, done) show what each side actually gets: the cards, FP/G, Winter FP and form,
     and how the two sides add up, so the league can judge it at a glance. Declined / vetoed trades stay compact. */
  const rich = tr.status==='pending'||tr.status==='review'||tr.status==='done';
  const fpg=n=>+(P(n).f)||0, tot=t=>tr.moves.filter(m=>m.to===t).reduce((a,m)=>a+fpg(m.n),0);
  const side=t=>{ const g=tr.moves.filter(m=>m.to===t), full=t===0?'YOU':TEAMS[t].team.toUpperCase();
    return `<div class="tside"><div class="tsh"><span class="av" data-ch="${t===0?S.active:chOf(TEAMS[t])}"></span><b>${full}</b><small>GET${t===0?'':'S'}</small></div>
      <div class="tcards">${g.map(m=>{ const p=P(m.n); return `<div class="tcd"><div class="ph cw">${scard(p.n)}</div><div class="tst"><span><b>${p.f}</b> FP/G</span><span><b>${p.win??p.fall??'—'}</b> WINTER</span><span><b>${p.l5??'—'}</b> LAST 5</span></div></div>`; }).join('')||'<span class="tnone">Nothing</span>'}</div>
      <div class="tsum">+${tot(t).toFixed(1)} <small>FP/G</small></div></div>`; };
  const tots=tr.teams.map(tot), mx=Math.max(...tots,1);
  const richLegs = `<div class="tsides n${tr.teams.length}">${tr.teams.map(side).join('<div class="tswap">⇄</div>')}</div>
    ${tr.teams.length===2?`<div class="tbal"><div class="tbb"><i style="width:${(tots[0]/(tots[0]+tots[1]||1)*100).toFixed(1)}%"></i></div><span>${(()=>{ const t=tots[0]-tots[1]>=0?tr.teams[0]:tr.teams[1], d=Math.abs(tots[0]-tots[1]); return d<.05?'AN EVEN TRADE IN FP/G':`${t===0?'YOU GET':TEAMS[t].team.toUpperCase()+' GETS'} ${d.toFixed(1)} MORE FP/G`; })()}</span></div>`:''}`;
  const vv=tr.vetoes||[], iVoted=vv.includes(ME.name);
  /* Dec 31 (Dave): finished steps green, the step being waited on yellow (ACCEPTED while it's with the other team, REVIEW during review) */
  const wt={pending:1,review:2}[tr.status], stc=k=> tr.status==='done'?'on': wt!=null ? (k<wt?'on':k===wt?'wait cur':'') : (k<=at&&tr.status!=='vetoed'&&tr.status!=='declined'?'on':k<at?'on':'');
  return `<div class="trc ${tr.status}"><div class="trs">${steps.map((s,k)=>`<span class="${stc(k)}">${s}</span>`).join('<em></em>')}</div>
    ${rich?richLegs:legs}
    ${tr.status==='review'?`<div class="veto"><span>REVIEW ENDS ${fmtYmd(tr.ends)}</span><div class="vd">${[...Array(VETO_N)].map((_,k)=>`<i class="${k<vv.length?'on':''}"></i>`).join('')}</div><b>${vv.length}/${VETO_N} VETOES</b>
      ${mine?'':`<button class="${iVoted?'on':''}" onclick="tmVeto(${tr.id})">${iVoted?'✓ VETOED':'VETO'}</button>`}</div>`:''}
    ${tr.status==='vetoed'?'<div class="trx">✗ VETOED BY THE LEAGUE</div>':tr.status==='declined'?'<div class="trx">✗ DECLINED</div>':tr.status==='done'?'<div class="trok">✓ TRADE COMPLETE</div>':''}
    ${tr.status==='pending'&&mine&&!(tr.accepted||[]).includes(0)?`<div class="trans"><b>! THIS TRADE WAS SENT TO YOU</b><div><button class="ok" onclick="tmAnswer(${tr.id},true)">ACCEPT</button><button onclick="tmAnswer(${tr.id},false)">DECLINE</button></div></div>`:''}
    ${tr.status==='pending'&&(tr.accepted||[]).includes(0)&&!LTON()?`<div class="trprev"><span>PREVIEW</span><button onclick="tmSim(${tr.id},'accept')">THEY ACCEPT</button><button onclick="tmSim(${tr.id},'decline')">THEY DECLINE</button></div>`:''}
    ${tr.status==='review'&&mine&&!LTON()?`<div class="trprev"><span>PREVIEW</span><button onclick="tmSim(${tr.id},'clear')">REVIEW ENDS</button><button onclick="tmSim(${tr.id},'veto')">LEAGUE VETOES</button></div>`:''}</div>`;
}
/* Dec 17 PM: trade alerts. A trade someone sent you (waiting on your answer), or a league trade in its veto window that you
   haven't looked at yet, puts a "!" + REVIEW TRADE on Home's Fantasy tile and a red dot on the TRADES tab. */
const trIncoming = () => TRL().filter(t=>t.status==='pending' && t.teams.includes(0) && !(t.accepted||[]).includes(0));
const trVetoable = () => TRL().filter(t=>t.status==='review' && !t.teams.includes(0) && !(t.vetoes||[]).includes(ME.name) && !(S.trSeen||[]).includes(t.id));
window.tradeAlert = () => (window.LAUNCH && LAUNCH.league==='' && !LTON()) ? 0 : trIncoming().length + trVetoable().length;   // Dec 20: no sample trade alerts on the real league
function tmSeen(){ const ids=trVetoable().map(t=>t.id); if(ids.length){ S.trSeen=[...new Set([...(S.trSeen||[]),...ids])].slice(-60); save(); } }
function tmAnswer(id, yes){ if(LTON()) return LT.answer(id, yes); const tr=S.trades.find(t=>t.id===id); if(!tr) return;
  if(yes){ (tr.accepted ||= []).push(0); if(tr.teams.every(t=>tr.accepted.includes(t))){ tr.status='review'; tr.ends=addDays(ymdET(),REVIEW_DAYS); } say(`Accepted · ${REVIEW_DAYS}-day league review`); window.SFX?.('saved'); }
  else { tr.status='declined'; say('Trade declined'); }
  save(); render(); }
function tmVeto(id){ if(LTON()) return LT.veto(id); const tr=S.trades.find(t=>t.id===id); if(!tr) return; const v=tr.vetoes ||= []; const k=v.indexOf(ME.name); if(k>=0) v.splice(k,1); else v.push(ME.name);
  if(v.length>=VETO_N){ tr.status='vetoed'; say(`${VETO_N} vetoes · trade cancelled`); } save(); render(); }
function tmSim(id, what){
  const tr=S.trades.find(t=>t.id===id); if(!tr) return;
  if(what==='accept'){ tr.status='review'; tr.ends=addDays(ymdET(),REVIEW_DAYS); say(`Accepted · ${REVIEW_DAYS}-day league review`); }
  if(what==='decline'){ tr.status='declined'; }
  if(what==='veto'){ tr.vetoes=['Riley','Jordan','Casey','Morgan','Taylor']; tr.status='vetoed'; window.SFX?.('miss'); }
  if(what==='clear'){ tr.status='done'; tmApply(tr); window.SFX?.('win'); say('Trade complete'); }
  save(); render();
}
function tmApply(tr){
  for(const m of tr.moves){
    if(m.from===0){ for(const k of ['act','bench']){ const i=S.fl[k].indexOf(m.n); if(i>=0) S.fl[k][i]=null; } } else { const a=OTHER[m.from]||[]; const i=a.indexOf(m.n); if(i>=0) a.splice(i,1); }
  }
  for(const m of tr.moves){
    if(m.to===0){ const i=S.fl.bench.indexOf(null), j=S.fl.act.indexOf(null); if(i>=0) S.fl.bench[i]=m.n; else if(j>=0) S.fl.act[j]=m.n; } else (OTHER[m.to] ||= []).push(m.n);
  }
  S.wv.log.unshift({t:'TRADE', n:tr.moves.filter(m=>m.to===0).map(m=>nm(m.n)).join(', ')||'—', d:new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})});
}
const _afterFz = AFTER.fantasy;
AFTER.fantasy = ()=>{ _afterFz && _afterFz(); document.querySelectorAll('.tmpick .av[data-ch],.tmcol .av[data-ch],.tmach .av[data-ch],.trc .av[data-ch],.tmpl .owner .av[data-ch]').forEach(el=>{ if(!el.firstChild&&BB.CHARS[el.dataset.ch]) el.appendChild(ballerCv(el.dataset.ch,1)); }); };

document.head.insertAdjacentHTML('beforeend',`<style>
.tmsh .tmq{font-size:6px;color:var(--t2);text-align:center;margin:14px 0 8px}
.tmsh .acts2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}
.tmsh .btn{font-size:6.5px;padding:11px 4px;line-height:1.5}.tmsh .btn small{display:block;font-size:4.5px;margin-top:4px;opacity:.85}
.tmsh .btn.dgo{background:#2fd06a;color:#04240f;border-color:#000}.tmsh .btn.dmore{background:#ffd93d;color:#2a1d00;border-color:#000}
.tmsh .btn.dno{background:#e0344a;color:#fff;border-color:#000}.tmsh .btn.dst{background:#3c8cff;color:#fff;border-color:#000}
.tmsh .tmwarn{color:#ffb35c!important;line-height:1.8}
.wsrch .seg.fpg{grid-template-columns:repeat(5,1fr)}.wsrch .seg.fpg button{padding-left:2px;padding-right:2px}
.tmgrid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px 8px!important}
.tt.tmpl{cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px}.tt.tmpl .ph{position:relative;width:100%}
.tt.tmpl.want .rc16{box-shadow:0 0 0 2px #000,0 0 0 4px var(--green),0 0 14px rgba(57,255,106,.5)}
.tt.tmpl .wck{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);z-index:6;font-size:5px;color:#04240f;background:var(--green);border:2px solid #000;border-radius:5px;padding:3px 5px;white-space:nowrap}
.tt.tmpl .owner{display:flex;align-items:center;gap:4px;max-width:100%;font-size:4.5px;color:var(--t2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px}.tt.tmpl .owner .av canvas{width:14px;height:14px;image-rendering:pixelated}
.tmsend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:12px}
.tmbtns{display:flex;gap:8px;align-items:stretch;margin-top:12px}.tmbtns .lever{flex:1;margin-top:0}.tmclr{flex:none;font:inherit;font-size:6px;padding:8px 10px;border-radius:9px;border:2px solid #8a1c2a;background:#2a0a12;color:#ff8fa0;cursor:pointer}
.tmmore{width:100%;margin-top:12px}
.tmach .chip.e{opacity:.4}
.mtabs.t6{grid-template-columns:repeat(6,minmax(0,1fr))!important}.mtabs.t6 button{font-size:4.6px!important;padding:10px 0!important}
.lockb{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;padding:10px 12px;margin-bottom:10px;border:2px solid #ff3b5c;border-radius:10px;background:rgba(255,59,92,.12)}
.lockb b{font-weight:normal;font-size:7px;color:#ff6b81}.lockb span{grid-column:1;font-size:5.5px;line-height:1.8;color:var(--t2)}.lockb button{grid-row:1/3;grid-column:2;font:inherit;font-size:6px;padding:8px 10px;border-radius:6px;border:2px solid #ff3b5c;background:#ff3b5c;color:#fff;cursor:pointer}
.wostrip{display:flex;align-items:center;gap:8px;padding:8px 10px;margin-bottom:8px;border:2px solid var(--edge);border-radius:8px;background:var(--card);cursor:pointer;font-size:5.5px;color:var(--t3)}
.wostrip b{font-weight:normal;font-size:7px;color:var(--gold)}.wostrip i{font-style:normal;flex:1;text-align:right;color:var(--t2)}.wostrip em{font-style:normal;color:var(--t3)}
.owt.wvt{background:var(--gold)!important;color:#1a1200!important}
.wol{display:flex;flex-direction:column;gap:4px;margin:10px 0}.wol>div{display:grid;grid-template-columns:22px 26px 1fr auto;gap:8px;align-items:center;padding:6px 8px;border-radius:6px;background:var(--card);font-size:6px}
.wol>div.me{border:2px solid var(--gold)}.wol b{font-weight:normal;color:var(--gold)}.wol small{font-size:5px;color:var(--t3)}.wol .av canvas{width:22px;height:22px}
.clm{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid var(--edge);font-size:6px}.clm small{font-size:5px;color:var(--t3)}.clm button{font:inherit;font-size:5px;padding:5px 7px;border-radius:5px;border:1px solid var(--edge);background:none;color:var(--t2)}
/* trades */
.tdl{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;align-items:center;padding:10px 12px;margin-bottom:10px;border:2px solid var(--blue);border-radius:10px;background:rgba(74,223,255,.07)}
.tdl span{font-size:5px;color:var(--t3)}.tdl b{grid-row:1/3;grid-column:2;text-align:right;font-weight:normal;font-size:12px;color:var(--blue)}.tdl i{font-style:normal;font-size:5px;color:var(--t2)}
.tdl.soon{border-color:var(--orange)}.tdl.soon b{color:var(--orange)}.tdl.past{border-color:#ff3b5c;opacity:.8}.tdl.past b{color:#ff3b5c}
.tmsel{display:grid;gap:8px;margin-bottom:10px}.tmsel small{display:block;font-size:5px;color:var(--t3);margin-bottom:5px}
.tmpick{display:flex;gap:5px;flex-wrap:wrap}.tmpick button{font:inherit;display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 4px;border-radius:8px;border:2px solid var(--edge);background:var(--card);cursor:pointer;min-width:46px}
.tmpick button small{font-size:4px;color:var(--t2)}.tmpick button.on{border-color:var(--gold);background:rgba(255,217,61,.1)}.tmpick button.x{opacity:.3;pointer-events:none}.tmpick .av canvas{width:22px;height:22px}
.tmpick .clr{min-width:0;justify-content:center;color:var(--t3);font-size:7px}
.tmhint{font-size:6px;line-height:2;color:var(--t3);text-align:center;padding:16px;border:2px dashed var(--edge);border-radius:10px}
.tmcols{display:grid;gap:6px}.tmcols.c2{grid-template-columns:1fr 1fr}.tmcols.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
.tmcol{border:2px solid var(--edge);border-radius:8px;background:#0a1124;padding:6px;max-height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:4px}
.tmh{display:flex;align-items:center;gap:6px;padding-bottom:5px;border-bottom:1px solid var(--edge);font-size:5.5px}.tmh b{font-weight:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tmh .av canvas{width:18px;height:18px}
.tmp{font:inherit;display:grid;grid-template-columns:22px minmax(0,1fr);gap:5px;align-items:center;padding:4px;border-radius:6px;border:2px solid transparent;background:none;color:var(--t1);cursor:pointer;text-align:left;position:relative}
.tmp .mini{width:22px;height:22px;border-radius:4px;overflow:hidden;background:var(--tc)}.tmp .mini img{width:100%;height:100%;object-fit:cover}
.tmp .tn{font-size:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tmp small{display:block;font-size:4px;color:var(--t3);margin-top:3px}
.tmp.go{border-color:var(--green);background:rgba(57,255,106,.08)}.tmp i{grid-column:1/3;font-style:normal;font-size:4.5px;color:var(--green)}
/* the machine: an arcade cabinet with chasing marquee lights */
.tmach{position:relative;margin:12px 0;padding:16px 12px 12px;border:3px solid #000;border-radius:14px;background:linear-gradient(180deg,#2a0f4a,#0b0420);box-shadow:0 0 0 2px #b36bff,0 0 22px rgba(179,107,255,.35)}
.tmach::before{content:'';position:absolute;inset:5px;border-radius:10px;pointer-events:none;background:radial-gradient(circle,#ffd93d 0 1.5px,transparent 2px) 0 0/10px 10px;-webkit-mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);padding:3px;opacity:.55;animation:chase 1s steps(2) infinite}
@keyframes chase{50%{background-position:5px 0}}
.tmt{text-align:center;font-size:10px;color:#fff;text-shadow:0 0 8px #b36bff,2px 2px 0 #5a1aa8;margin-bottom:12px;letter-spacing:.06em}
.tmrows{display:flex;flex-direction:column;gap:7px}
.tmr{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:8px;align-items:center;padding:7px 8px;border-radius:8px;background:rgba(0,0,0,.35);border:1px solid rgba(179,107,255,.35)}
.tmr .av canvas{width:22px;height:22px}.tmr .get small{display:block;font-size:4.5px;color:#c9a2ff;margin-bottom:4px}
.tmr .chip{display:inline-block;font-size:5px;padding:2px 4px;margin:0 3px 3px 0;border-radius:3px;background:#3a1a6a;color:#fff}.tmr em{font-style:normal;font-size:5px;color:var(--t3)}
.tmr>b{font-weight:normal;font-size:9px;text-align:right}.tmr>b small{display:block;font-size:4px;color:var(--t3)}.tmr>b.up{color:var(--green)}.tmr>b.dn{color:#ff6b81}
.tmw{font-size:5.5px;color:#ff6b81;margin-top:8px;text-align:center}
.lever{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:12px;font:inherit;font-size:7px;padding:11px;border-radius:10px;border:3px solid #000;background:linear-gradient(180deg,#ffd93d,#f5a400);color:#1a1200;cursor:pointer;box-shadow:0 4px 0 #8a5a00}
.lever i{width:10px;height:22px;border-radius:5px;background:#c4122f;box-shadow:inset 0 -6px 0 #7a0016;transform-origin:50% 100%;transition:transform .3s}
.lever:active i,.tmach.spin .lever i{transform:rotate(40deg)}.lever.off{filter:grayscale(1);opacity:.55;cursor:default}
.tmach.spin .tmr{animation:tmspin .18s steps(2) 6}
@keyframes tmspin{50%{transform:translateY(-3px);filter:brightness(1.5)}}
.trl{display:flex;flex-direction:column;gap:8px}
.trc{padding:10px;border:2px solid var(--edge);border-radius:10px;background:var(--card)}.trc.review{border-color:var(--gold)}.trc.done{border-color:var(--green)}.trc.vetoed,.trc.declined{opacity:.7}
.trs{display:flex;align-items:center;gap:3px;margin-bottom:8px}.trs span{font-size:4.2px;color:var(--t3);padding:3px 4px;border-radius:3px;border:1px solid var(--edge)}.trs span.on{color:#000;background:var(--green);border-color:var(--green)}.trs span.cur{box-shadow:0 0 6px var(--green)}.trs em{flex:1;height:1px;background:var(--edge)}
.leg{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:4px 0;font-size:5.5px}.leg b{font-weight:normal}.leg>span:not(.av){font-size:4.5px;color:var(--t3)}.leg i{font-style:normal;font-size:5px;padding:2px 4px;border-radius:3px;background:#1a2547}.leg .av canvas{width:18px;height:18px}
.veto{display:grid;grid-template-columns:1fr auto;gap:6px 8px;align-items:center;margin-top:8px;padding-top:8px;border-top:1px dashed var(--edge)}
.veto>span{font-size:5px;color:var(--t3)}.veto .vd{display:flex;gap:3px}.veto .vd i{width:12px;height:6px;border-radius:2px;background:#1a2547}.veto .vd i.on{background:#ff3b5c}
.veto>b{font-weight:normal;font-size:5.5px;color:#ff6b81}.veto button{grid-row:1/3;grid-column:2;font:inherit;font-size:6px;padding:7px 10px;border-radius:6px;border:2px solid #ff3b5c;background:none;color:#ff6b81;cursor:pointer}.veto button.on{background:#ff3b5c;color:#fff}
.veto .vd{grid-column:1}.veto>b{grid-column:1}
.trx{font-size:6px;color:#ff6b81;margin-top:6px}.trok{font-size:6px;color:var(--green);margin-top:6px}
.trans{margin-top:10px;padding:9px;border:2px solid var(--gold);border-radius:8px;background:rgba(255,217,61,.08);display:flex;flex-direction:column;gap:8px;align-items:center}.trans b{font-weight:normal;font-size:6.5px;color:var(--gold)}.trans div{display:flex;gap:8px}.trans button{font:inherit;font-size:7px;padding:8px 12px;border-radius:6px;border:2px solid #000;background:#2a2f45;color:#fff;cursor:pointer}.trans button.ok{background:var(--green,#39ff6a);color:#002;}
.mtabs button .tdot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff3b5c;margin-left:4px;vertical-align:top;box-shadow:0 0 0 1.5px #000}
.trprev{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:4.5px;color:var(--t3)}.trprev button{font:inherit;font-size:5px;padding:5px 7px;border-radius:5px;border:1px dashed var(--t3);background:none;color:var(--t2);cursor:pointer}
.tmrule{font-size:5px;line-height:1.9;color:var(--t3);text-align:center;margin:12px 0 4px}
</style>`);
document.head.insertAdjacentHTML('beforeend',`<style>
.tsides{display:grid;grid-template-columns:minmax(0,1fr) 18px minmax(0,1fr);gap:6px;align-items:start;margin:8px 0 6px}
.tsides.n3,.tsides.n4{grid-template-columns:1fr}.tsides.n3 .tswap,.tsides.n4 .tswap{display:none}
.tswap{align-self:center;text-align:center;font-size:12px;color:var(--gold);text-shadow:0 0 8px rgba(255,217,61,.5)}
.tside{background:rgba(255,255,255,.03);border:1px solid #22305a;border-radius:8px;padding:8px 6px;min-width:0}
.tsh{display:flex;align-items:center;gap:5px;margin-bottom:8px;min-width:0}.tsh b{font-weight:normal;font-size:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.tsh small{font-size:5px;color:var(--t3)}
.tsh .av canvas{width:18px;height:18px}
.tcards{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.tcd{width:min(100%,92px);display:flex;flex-direction:column;gap:4px}
.tst{display:flex;flex-direction:column;gap:3px;font-size:4.8px;color:var(--t3);text-align:center}.tst b{font-weight:normal;color:var(--t1);font-size:6px}
.tst .ti{color:#ff5a6e}
.tnone{font-size:5.5px;color:var(--t3);padding:14px 0}
.tsum{margin-top:8px;text-align:center;font-size:8px;color:var(--teal)}.tsum small{font-size:5px;color:var(--t3)}
.tbal{display:flex;flex-direction:column;gap:5px;margin:4px 0 8px}.tbal span{font-size:5px;color:var(--t2);text-align:center}
.tbb{height:6px;border-radius:3px;background:#ff5a6e;overflow:hidden}.tbb i{display:block;height:100%;background:var(--teal)}
</style>`);
function tmHistory(){
  const draw=()=>{ const L=TRL().slice().reverse(); return `<div class="sheet tmhs"><h3>📜 TRADE HISTORY</h3><p>Every trade this run, newest first.</p><div class="trl">${L.map(tr=>tradeCard(tr)).join('')||'<div class="wnone">No trades yet.</div>'}</div></div>`; };
  const o=overlay(draw()); o.querySelectorAll('.av[data-ch]').forEach(el=>{ try{ el.appendChild(ballerCv(el.dataset.ch,2)); }catch(e){} });
}
document.head.insertAdjacentHTML('beforeend',`<style>
.wtop.tmtop{display:flex;align-items:center;gap:10px}.wtop.tmtop .qcap{margin:0 0 0 auto;min-width:0;text-align:right;line-height:1.7}
.trs span.wait{color:#000;background:var(--gold)!important;border-color:var(--gold)!important;box-shadow:0 0 6px var(--gold)}
.tmhist{display:flex;justify-content:center;margin:14px 0 4px}.tmhs p{font-size:6px;color:var(--t3)}
</style>`);

