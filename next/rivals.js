/* ════════════════════════════════════════════════════════════════════════════
   RIVALS + STANDINGS (Dec 22, Dave's notes)
   · RIVALS: everyone in the Winter Run as a Baller tile (icons centred), plus a "?" tile listing the members
     who aren't in it. Stats column is narrower; the DISPLAY CASE shows three big cards (your picks from
     Card Studio, or by default your highest-rarity cards).
   · STANDINGS: a hub for every mode, season and run. Three layouts to choose from (staff see a STUDIO switch;
     everyone else sees the one picked). Built so more seasons (2027-28…) and runs just add rows/chips.
   ════════════════════════════════════════════════════════════════════════════ */
const RV = {tab:'rivals', sel:null, opt:(()=>{ try{ return localStorage.getItem('nx-stand-opt')||'A'; }catch(e){ return 'A'; } })(), mode:'fantasy', run:'fall', season:'2026-27', open:null};
const RUNS_ALL = [['fall','FALL'],['winter','WINTER'],['spring','SPRING'],['summer','SUMMER']];
const isLive = () => typeof LIVE!=='undefined' && LIVE.on;

/* everyone who plays this Winter (live: the Winter draft list), and everyone else */
function rvPeople(){
  if(!isLive()){
    const u=TEAMS.map((t,i)=>({key:'t'+i, i, m:i===0?ME.name:t.m, team:i===0?ME.team:t.team, ch:i===0?S.active:chOf(t), tok:i===0?(S.ballTok||''):'', me:i===0}));
    return {inn:u, out:[]};
  }
  const ls=LIVE.E('leagueState')||{}, W=LIVE.W, mid=String(LIVE.mid), mg=(ls.managers||[]).filter(m=>!m.bot);
  const chFor = m => { if(String(m.id)===mid) return S.active; const t=TEAMS.find(x=>x.mid===String(m.id)); if(t&&t.ch) return t.ch;
    const b=ls.prefs?.[m.id]?.avatar?.ball; try{ const r=b&&W.BB.parse(b); if(r?.ch) return r.ch; }catch(e){} return BB.ORDER[Number(m.id)%BB.ORDER.length]; };
  const part=new Set(((typeof WD!=='undefined'&&WD.D&&WD.D.participants)||[]).map(String));
  /* Jan 1 (Dave): each person's own Baller look (their colours), not the default */
  const tokFor = (m,ch) => { const t=String(m.id)===mid ? S.ballTok : ls.prefs?.[m.id]?.avatar?.ball; try{ const r=t&&BB.parse(t); return r&&r.ch===ch ? t : ''; }catch(e){ return ''; } };
  const mk = m => { const ch=chFor(m); return {key:'m'+m.id, mid:String(m.id), i:TEAMS.findIndex(t=>t.mid===String(m.id)), m:(m.display_name||'?').replace(' (CPU)',''), team:m.team_name||'', ch, tok:tokFor(m,ch), me:String(m.id)===mid}; };
  const all=mg.map(mk);
  if(!part.size) return {inn:all, out:[]};
  const inn=all.filter(u=>part.has(u.mid)).sort((a,b)=>(b.me-a.me)), out=all.filter(u=>!part.has(u.mid));
  return {inn, out};
}

/* Display case: three [name, rarity] */
function rvCase(u){
  const rk=r=>(CRK[r]||{i:0}).i, best=n=>{ const g=Object.keys((S.px[n]||{}).got||{}); return g.sort((a,b)=>rk(b)-rk(a))[0]||'starter'; };
  if(u.me){
    if(S.dcase&&S.dcase.length) return S.dcase.filter(x=>P(x[0])&&P(x[0]).n).slice(0,3);
    const mine=Object.keys(S.px).filter(n=>P(n)&&P(n).n&&((S.px[n].got)||{}).starter);
    return mine.sort((a,b)=>rk(best(b))-rk(best(a))||(+P(b).fall||0)-(+P(a).fall||0)).slice(0,3).map(n=>[n,best(n)]);
  }
  if(isLive()){
    const ls=LIVE.E('leagueState')||{}, dc=ls.prefs?.[u.mid]?.dcase, W=LIVE.W;
    if(dc&&dc.length) return dc.map(x=>{ const p=W.getPlayer(x.pid); return p?[p.name, x.r||'starter']:null; }).filter(x=>x&&P(x[0])&&P(x[0]).n).slice(0,3);
    const fall=u.i>0?(OTHER[u.i]||[]):[], wpk=Object.values(((typeof WD!=='undefined'&&WD.D)||{}).picks||{}).filter(p=>String(p.mid)===u.mid).map(p=>{ const q=W.getPlayer(p.pid); return q&&q.name; });
    return [...new Set([...wpk,...fall])].filter(n=>n&&P(n)&&P(n).n).sort((a,b)=>(+P(b).fall||0)-(+P(a).fall||0)).slice(0,3).map(n=>[n,'starter']);
  }
  return (u.i===0?myNames():(OTHER[u.i]||[])).filter(Boolean).sort((a,b)=>(+P(b).fall||0)-(+P(a).fall||0)).slice(0,3).map(n=>[n,'starter']);
}
/* Card Studio → "Display Case" flag (up to three) */
function dcHas(n){ return (S.dcase||[]).some(x=>x[0]===n); }
function dcToggle(n, r){
  S.dcase=(S.dcase||[]).filter(x=>P(x[0])&&P(x[0]).n);
  if(dcHas(n)) S.dcase=S.dcase.filter(x=>x[0]!==n);
  else { if(S.dcase.length>=3){ say('Case is Full. Remove a Card First on Cards Page.', 3800); return false; } S.dcase.push([n, r||'starter']); }
  save();
  if(isLive()){ try{ const ls=LIVE.E('leagueState'), mid=LIVE.mid; ls.prefs=ls.prefs||{};
    ls.prefs[mid]={...(ls.prefs[mid]||{}), dcase:S.dcase.map(([nm,r])=>({pid:LIVE.pid.get(nm), r})).filter(x=>x.pid!=null)}; LIVE.W.saveLeagueState(); }catch(e){ console.warn('[dcase]',e); } }
  say(dcHas(n)?`${P(n).s} is in your Display Case`:`${P(n).s} left your Display Case`); return true;
}
function rvQPop(){ const {out}=rvPeople();
  const o=overlay(`<div class="sheet rvq"><h3>NOT IN THE WINTER RUN</h3><p>Tap someone to see their stats and Display Case.</p><div class="uqlist">${out.map(x=>`<button class="${x.key===RV.sel?'on':''}" data-k="${x.key}"><span class="av" data-ch="${x.ch}"></span>${x.m.toUpperCase()}</button>`).join('')}</div></div>`);
  o.querySelectorAll('.av[data-ch]').forEach(el=>{ if(el.dataset.ch && BB.CHARS[el.dataset.ch]) el.appendChild(ballerCv(el.dataset.ch,1)); });
  o.querySelectorAll('button[data-k]').forEach(b=>b.onclick=()=>{ RV.sel=b.dataset.k; o.remove(); render(); }); }
/* Display Case cards tilt under a finger or the mouse (same feel as the Cards page) */
/* Dec 22 (Dave): tap a Display Case card for the large card, which tilts too */
function rvCardPop(el){ const n=el.dataset.n, r=el.dataset.r;
  const o=overlay(`<div class="sheet rvbig"><h3 class="rvbn">${n.toUpperCase()}</h3><div class="rvbh dcs">${pcard(n,{noTap:1,r,noinj:1})}</div><p>Drag across the card to tilt it.</p></div>`);
  const h=o.querySelector('.rvbh'); h._t=0; rvTiltOn(h); }
function rvTilt(){ document.querySelectorAll('.udcc .dcs').forEach(rvTiltOn); }
function rvTiltOn(h){ { if(h._t) return; h._t=1; const el=()=>h.querySelector('.kc6'), k=()=>h.querySelector('.k'); let down=false;
  const set=(px,py,live)=>{ const c=el(); if(!c) return; c.style.transition=live?'none':'transform .35s'; c.style.transform=`rotateY(${(px-.5)*26}deg) rotateX(${(.5-py)*20}deg)`;
    const q=k(); if(q){ q.style.setProperty('--mx',px); q.style.setProperty('--my',py); q.style.setProperty('--pd',live?Math.min(1,Math.hypot(px-.5,py-.5)*2.4):0); } };
  const rel=e=>{ const r=h.getBoundingClientRect(); return [Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))]; };
  h.addEventListener('pointermove',e=>{ if(e.pointerType==='mouse'||down) set(...rel(e),true); });
  h.addEventListener('pointerdown',e=>{ down=true; set(...rel(e),true); });
  const up=()=>{ down=false; set(.5,.4,false); }; ['pointerup','pointerleave','pointercancel'].forEach(t=>h.addEventListener(t,up)); } }
function dcHelp(){ overlay(`<div class="sheet"><h3>DISPLAY CASE</h3><p style="font-size:7px;line-height:2;color:var(--t2)">On your Cards page, tap your most precious cards and choose to display them here for others to see. You can display three.</p></div>`); }

statsUsers = function(){
  const {inn, out}=rvPeople(), list=[...inn, ...out];
  if(RV.sel==null || !list.some(u=>u.key===RV.sel)) RV.sel=(inn.find(u=>u.me)||inn[0]||{}).key;
  const u=list.find(x=>x.key===RV.sel)||inn[0]; if(!u) return '<div class="note">No players yet.</div>';
  const st=standings(), sorted=[...st], row=u.i>=0?st.find(x=>x.i===u.i):null, rank=row?sorted.findIndex(x=>x.i===u.i)+1:0;
  const byName=rows=>rows.find(r=>u.me?r[1]==null:r[0]===u.m), d=byName(DSTAND), c=byName(CSTAND);
  const stat=(l,v,sub,col)=>`<div class="ust" style="--sc:${col}"><span>${l}</span><b>${v}</b><small>${sub}</small></div>`;
  const per=5;   /* Dec 22: three rows of five; the "?" sits off to the side */
  const tiles=[...inn.map(x=>`<button class="ut ${x.key===RV.sel?'on':''} ${x.me?'me':''}" onclick="RV.sel='${x.key}';render()"><span class="in"><span class="av" data-ch="${x.ch}" data-tok="${x.tok||''}"></span></span>${x.key===RV.sel?'<i class="p1">1P</i>':''}</button>`),
];
  /* Dec 22 (Dave): the "?" spot is off for now; we may bring it back */
  const qt=false&&out.length?`<button class="ut uq ${out.some(x=>x.key===RV.sel)?'on':''}" onclick="rvQPop()" aria-label="Members not in the Winter Run"><span class="in"><b>?</b></span></button>`:'';
  const rows=[]; for(let k=0;k<tiles.length;k+=per) rows.push(tiles.slice(k,k+per));
  /* Dec 22 (Dave): rows stacked evenly (no offset); the "?" sits in the bottom row, far right */
  /* Dec 22 (Dave): the bottom row runs to six, the "?" in the sixth spot on the far right */
  if(qt){ const last=rows[rows.length-1]; if(last) last.push(`<span class="uqsp"></span>`.repeat(Math.max(0,per-last.length))+qt); else rows.push([qt]); }
  const nm=String(u.m||''), nsz=Math.max(12,Math.min(26,Math.floor(170/Math.max(4,nm.length)))), dc=rvCase(u);
  return `<div class="usel"><div class="ugw"><div class="ugrid2 even">${rows.map(r=>`<div class="urow" style="--per:${per}">${r.join('')}</div>`).join('')}</div></div>
    <div class="ustage" id="ustage"><span class="u1p">${u.me?'1P':'CPU'}</span>
      <div class="uhero"><span class="av" data-ch="${u.ch}" data-tok="${u.tok||''}"></span></div>
      <div class="ubio"><div class="uname" style="font-size:${nsz}px">${nm}</div><div class="uteam">${String(u.team||'').toUpperCase()}</div><div class="urank">${rank?`FANTASY: ${ordinal(rank).toUpperCase()} OF ${st.length}`:(out.includes(u)?'NOT IN THE WINTER RUN':'WINTER RUN')}</div></div></div>
    <div class="ufold rv">
      <div class="ucol">
        ${stat('FANTASY', row?`${row.w}-${row.l}`:'—', rvWinterOn()?'WINTER RUN':'FALL RUN', 'var(--orange)')}
        ${stat('DUEL', d?(d[2]==='—'?'—':d[2]+'%'):'—', 'CORRECT', 'var(--pink)')}
        ${stat('CHALLENGE', c?c[4]:'—', 'WIN %', 'var(--gold)')}
      </div>
      <div class="udc"><div class="udcl">DISPLAY CASE<button class="qhelp dcq" aria-label="About the Display Case" onclick="dcHelp()">?</button></div><div class="udcc">${[0,1,2].map(k=>dc[k]?`<div class="dcs" data-n="${String(dc[k][0]).replace(/"/g,'&quot;')}" data-r="${dc[k][1]}" onclick="rvCardPop(this)">${pcard(dc[k][0],{noTap:1,r:dc[k][1],noinj:1})}</div>`:'<div class="dcs empty"></div>').join('')}</div>
        </div>
    </div></div>`;
};

/* ── STANDINGS hub ── */
const rvWinterOn = () => isLive() && LIVE.run>=2;
/* fantasy standings for one run, straight from the league (works for teams that aren't in the current run) */
function rvFantasy(runId){
  if(!isLive()){ const st=standings(); return [...st].sort((a,b)=>b.w-a.w||b.pf-a.pf).map(r=>({n:r.i===0?ME.name:(TEAMS[r.i]||{}).m, me:r.i===0, a:`${r.w}-${r.l}`, b:Math.round(r.pf), ch:r.i===0?S.active:chOf(TEAMS[r.i]||{})})); }
  const W=LIVE.W, ls=LIVE.E('leagueState')||{}, mid=String(LIVE.mid), P0=rvPeople(), all=[...P0.inn,...P0.out];
  let st=[]; try{ st=W.fantasyStandings(runId); }catch(e){}
  return st.map(r=>{ const u=all.find(x=>x.mid===String(r.id))||{}; const m=(ls.managers||[]).find(x=>String(x.id)===String(r.id))||{};
    return {n:u.m||(m.display_name||'?'), me:String(r.id)===mid, a:`${r.wins}-${r.losses}`, b:Math.round(r.fp), ch:u.ch}; });
}
function sdData(mode, run){
  if(run==='winter' && !rvWinterOn()) return null;
  if(run!=='fall' && run!=='season' && run!=='winter') return null;   // Spring and Summer later
  if(mode==='fantasy'){
    if(run!=='season') return rvFantasy(run==='winter'?2:1);
    const tot={}; for(const L of [rvFantasy(1), rvWinterOn()?rvFantasy(2):[]]) for(const r of L){ const [w,l]=r.a.split('-').map(Number), t=tot[r.n]||(tot[r.n]={...r,w:0,l:0,b:0}); t.w+=w; t.l+=l; t.b+=r.b; }
    return Object.values(tot).sort((x,y)=>y.w-x.w||y.b-x.b).map(t=>({...t, a:`${t.w}-${t.l}`})); }
  /* Dec 27 (Dave): Duel and Challenge split by run too (Fall = through Dec 27, Winter = from Dec 28) */
  const pc=v=>v==null||v==='—'?'—':v+'%', num=v=>v==='—'||v==null?-1:+v;
  if(mode==='duel'){ const ai=run==='fall'?5:run==='winter'?6:2, bi=run==='fall'?7:run==='winter'?8:3;
    return DSTAND.map(r=>({n:r[1]==null?ME.name:r[0], me:r[1]==null, a:pc(r.length>5?r[ai]:r[2]), b:(r.length>5?r[bi]:r[3])||0, s:num(r.length>5?r[ai]:r[2]), ch:r[1]==null?S.active:r[1]})).sort((x,y)=>run==='season'?0:(y.s-x.s)||(y.b-x.b)); }
  const C=(typeof LIVE!=='undefined'&&LIVE.cRun)||{};
  return CSTAND.map(r=>{ const t=C[r[6]]||{}, w=run==='fall'?[t.fw,t.fwk]:run==='winter'?[t.ww,t.wwk]:[t.wins,t.weeks];
    return {n:r[1]==null?ME.name:r[0], me:r[1]==null, a:run==='fall'?r[2]:run==='winter'?(r[5]??0):r[3], b:w[1]?Math.round(100*w[0]/w[1])+'%':(r.length>5?'—':r[4]), ch:r[1]==null?S.active:r[1]}; }).sort((x,y)=>(+y.a||0)-(+x.a||0));
}
const SD_COLS = {fantasy:['W-L','FP'], duel:['CORRECT','BEST STREAK'], challenge:['PTS','WIN %']};
const SD_MODES = [['fantasy','FANTASY','var(--orange)'],['duel','DUEL','var(--pink)'],['challenge','CHALLENGE','var(--gold)']];
function sdTable(mode, run){
  const L=sdData(mode, run), C=SD_COLS[mode];
  if(!L) return `<div class="sdnone">${run==='winter'?'THE WINTER RUN STARTS DEC 28':'THIS RUN HASN\'T STARTED YET'}</div>`;
  return `<div class="sdt"><div class="sdh"><span>#</span><span></span><span>NAME</span><span>${C[0]}</span><span>${C[1]}</span></div>${L.map((r,k)=>`<div class="sdr ${r.me?'me':''}"><span>${k+1}</span><span class="av" data-ch="${r.ch||''}"></span><span class="nm">${String(r.n||'').toUpperCase()}</span><span>${r.a}</span><span>${r.b}</span></div>`).join('')}</div>`;
}
const chip=(on,lbl,fn)=>`<button class="${on?'on':''}" onclick="${fn};render()">${lbl}</button>`;
function standingsHub(){
  RV.opt='A';   /* Dec 22: Dave picked Option A */
  const studio = false && (typeof STAFF==='function'&&STAFF()) ? `<div class="sdstudio"><span>STANDINGS STUDIO</span>${['A','B','C'].map(o=>`<button class="${RV.opt===o?'on':''}" onclick="RV.opt='${o}';try{localStorage.setItem('nx-stand-opt','${o}')}catch(e){};render()">${o}</button>`).join('')}<small>${({A:'SEASON ▸ RUN ▸ MODE',B:'MODE ▸ RUNS SIDE BY SIDE',C:'TROPHY ROOM'})[RV.opt]}</small></div>` : '';
  const season=`<div class="sdseason"><label>SEASON</label><select onchange="RV.season=this.value;render()"><option>2026-27</option></select></div>`;
  const modes=`<div class="sdmodes">${SD_MODES.map(([k,l,c])=>`<button style="--mc:${c}" class="${RV.mode===k?'on':''}" onclick="RV.mode='${k}';render()">${l}</button>`).join('')}</div>`;
  let body='';
  if(RV.opt==='A'){
    body = season + `<div class="sdruns">${chip(RV.run==='season','SEASON',"RV.run='season'")}${RUNS_ALL.map(([k,l])=>chip(RV.run===k,l,`RV.run='${k}'`)).join('')}</div>` + modes + sdTable(RV.mode, RV.run);
  } else if(RV.opt==='B'){
    const L=sdData(RV.mode,'fall')||[];
    body = season + modes + `<div class="sdt wide"><div class="sdh m"><span>#</span><span></span><span>NAME</span>${RUNS_ALL.map(([,l])=>`<span>${l}</span>`).join('')}<span>SEASON</span></div>${L.map((r,k)=>`<div class="sdr m ${r.me?'me':''}"><span>${k+1}</span><span class="av" data-ch="${r.ch||''}"></span><span class="nm">${String(r.n||'').toUpperCase()}</span><span>${r.a}</span><span>—</span><span>—</span><span>—</span><span>${r.a}</span></div>`).join('')}</div>
      <div class="sdnote">Each run's column fills in as the run is played. SEASON adds them up.</div>`;
  } else {
    const champ=(mode)=>{ const L=sdData(mode,'fall'); return L&&L[0]?L[0].n:'—'; };
    body = season + `<div class="sdtro">${RUNS_ALL.map(([k,l])=>{ const done=k==='fall'; return `<button class="trc ${RV.open===k?'on':''} ${done?'':'dim'}" onclick="RV.open=RV.open==='${k}'?null:'${k}';RV.run='${k}';render()">
        <div class="trh">${l} RUN<small>${done?'IN PROGRESS':k==='winter'?'STARTS DEC 28':'LATER THIS SEASON'}</small></div>
        ${SD_MODES.map(([m,ml,c])=>`<div class="trm" style="--mc:${c}"><span>${ml}</span><b>${done?String(champ(m)).toUpperCase():'—'}</b></div>`).join('')}</button>`; }).join('')}</div>
      ${RV.open?modes+sdTable(RV.mode, RV.open):'<div class="sdnote">Tap a run for its full standings.</div>'}`;
  }
  return studio + `<div class="sdbox">${body}</div>`;
}

stats = function(){
  const head=`<div class="mtabs rvtabs" style="--mc:var(--pink,#ff5fbf)"><button class="rvt-r ${RV.tab==='rivals'?'on':''}" onclick="RV.tab='rivals';render()">RIVALS</button><button class="rvt-s ${RV.tab==='stand'?'on':''}" onclick="RV.tab='stand';render()">STANDINGS</button></div>`;
  return topBar()+`<div class="screen"><div class="mode st">${head}${RV.tab==='rivals'?statsUsers():standingsHub()}</div></div>`;
};
SCREENS.stats = stats;
AFTER.stats = (prev=>()=>{ prev&&prev(); rvTilt(); document.querySelectorAll('.sdr .av[data-ch],.sdt .av[data-ch]').forEach(el=>{ if(!el.firstChild && el.dataset.ch && BB.CHARS[el.dataset.ch]) el.appendChild(ballerCv(el.dataset.ch,1)); }); })(AFTER.stats);

document.head.insertAdjacentHTML('beforeend',`<style>
.st .ptabs{display:flex;gap:18px;align-items:baseline}
.st .ptabs button{font:inherit;font-size:inherit;background:none;border:0;padding:0;color:var(--t3);cursor:pointer;letter-spacing:inherit}
.st .mhead .ptabs button{font-size:16px}.st .ptabs button.on{color:var(--pink,#ff5fbf);text-shadow:2px 2px 0 #000}
.st .ut .in{display:grid!important;place-items:center!important}.st .ut .in .av{display:grid;place-items:center;margin:0!important;transform:none!important}
.st .ut.uq .in b{font-size:22px;color:var(--gold)}
.uqlist{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0 12px}.uqlist small{width:100%;text-align:center;font-size:5.5px;color:var(--t3)}
.uqlist button{font:inherit;font-size:6.5px;padding:8px 10px;border:2px solid var(--edge);border-radius:6px;background:var(--card);color:var(--t1);cursor:pointer}.uqlist button.on{border-color:var(--gold);color:var(--gold)}
.ufold.rv{display:grid;grid-template-columns:34% 1fr;gap:10px;align-items:center;padding-bottom:30px}
.rvtabs{margin:2px 0 14px}.rvtabs button{font-size:10px!important;padding:14px 4px!important;font-family:inherit;letter-spacing:.04em}.rvtabs button.on{background:var(--mc);border-color:#000;color:#000}
.ugw{display:block}.ugrid2.even .urow{justify-content:flex-start;padding:0!important;gap:7px}.ugrid2.even{align-items:center}
.ugrid2.even{--tw:min(46px,calc((100vw - 64px - 7px * 5) / 6));width:calc(var(--tw) * 6 + 35px);max-width:100%;margin:0 auto;display:flex;flex-direction:column;align-items:flex-start!important}
.ugrid2.even .urow{--tw:inherit!important;width:auto;margin:0}.ugrid2.even .urow>*{width:var(--tw)!important;flex:none}.uqsp{width:var(--tw);flex:none}
.st .ugrid2 .ut{transform:none}.st .ugrid2 .ut .p1{transform:none}
.ugrid2 .ut.uq .in{display:grid;place-items:center}.ugrid2 .ut.uq b{transform:skewX(10deg);display:block;font-size:20px;color:var(--gold)}
.udct{position:absolute;left:0;right:0;bottom:calc(100% + 4px);font-size:5px;color:var(--t3);text-align:center;letter-spacing:.06em;margin-bottom:6px;opacity:.8}.ugw .ugrid2{flex:1;min-width:0}.ugrid2 .urow{--tw:min(46px,calc((100% - 7px * 4) / 5.5))!important}.ugrid2 .ut .av canvas{width:32px!important;height:32px!important}
.ugq{flex:none;width:48px;padding:8px 4px;background:#000;border:3px solid #000;box-shadow:0 0 0 2px var(--blue);border-radius:8px;display:grid;place-items:center}
.ugq .ut{position:relative;width:38px;aspect-ratio:1;border:0;padding:0;background:none;cursor:pointer;transform:skewX(-10deg);display:block}.ugq .ut .in{position:absolute;inset:0;border:2px solid #000;box-shadow:0 0 0 1px #2d2668;background:linear-gradient(160deg,#2a2370,#120d3a 70%)}
.ugq .ut.on .in{box-shadow:0 0 0 2px #ffd23d,0 0 12px #ffd23d}.ugq .ut b{transform:skewX(10deg);display:block}
.udc{position:relative}.udcc .dcs{cursor:pointer}.rvbig h3{text-align:center;padding-left:38px}.rvbh{width:min(230px,62vw);margin:6px auto 0;perspective:900px;touch-action:none}.rvbig p{font-size:6px;color:var(--t3);text-align:center;margin-top:10px}.udcl{position:absolute;left:0;right:0;top:100%}.udcc .dcs{touch-action:pan-y;perspective:700px}.udcc .kc6{transition:transform .35s}
.rvq p{font-size:6.5px;color:var(--t2);line-height:1.9;margin:0 0 12px}.rvq .uqlist{justify-content:flex-start}.rvq .uqlist button{display:flex;align-items:center;gap:6px}
.rvq .uqlist .av{width:22px;height:22px;display:grid;place-items:center}.rvq .uqlist canvas{width:20px;height:20px;image-rendering:pixelated}
.ufold.rv .ucol{display:flex;flex-direction:column;gap:8px;min-width:0}
.ufold.rv .ust{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:4px!important;padding:8px 10px!important;min-width:0}
.ufold.rv .ust b{font-size:14px!important;white-space:nowrap}.ufold.rv .ust span,.ufold.rv .ust small{font-size:5px!important;margin:0!important}
.udc{min-width:0}.udcc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.udcc .dcs.empty{aspect-ratio:5/7;border:2px dashed var(--edge);border-radius:6px}
.udcl{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:10px;font-size:7px;color:var(--t2);letter-spacing:.06em}.udcl .dcq{width:22px;height:22px;font-size:9px}
.sdstudio{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0 12px;padding:8px 10px;border:2px dashed var(--gold);border-radius:8px;font-size:6px;color:var(--gold)}
.sdstudio button{font:inherit;font-size:7px;width:28px;padding:6px 0;border:2px solid #000;border-radius:5px;background:#16224a;color:var(--t2);cursor:pointer}.sdstudio button.on{background:var(--gold);color:#000}.sdstudio small{font-size:5.5px;color:var(--t2);margin-left:4px}
.sdbox{display:flex;flex-direction:column;gap:10px}
.sdseason{display:flex;align-items:center;gap:8px;font-size:6px;color:var(--t3)}.sdseason select{font:inherit;font-size:7px;padding:6px 8px;background:#0a1226;color:#fff;border:2px solid var(--edge);border-radius:6px}
.sdruns,.sdmodes{display:flex;gap:5px;flex-wrap:wrap}.sdruns button,.sdmodes button{flex:1;font:inherit;font-size:6px;padding:8px 4px;border:2px solid var(--edge);border-radius:6px;background:#0a1226;color:var(--t2);cursor:pointer}
.sdruns button.on{border-color:#fff;color:#fff}.sdmodes button.on{border-color:var(--mc);color:var(--mc);background:#000}
.sdt{border:2px solid var(--edge);border-radius:8px;overflow:hidden}.sdh,.sdr{display:grid;grid-template-columns:22px 26px 1fr 64px 64px;align-items:center;gap:4px;padding:6px 8px;font-size:6px}
.sdt.wide{overflow-x:auto}.sdh.m,.sdr.m{grid-template-columns:22px 26px minmax(70px,1fr) repeat(5,46px);min-width:420px}
.sdh{color:var(--t3);background:#0a1226}.sdr{border-top:1px solid #ffffff10;color:var(--t1)}.sdr.me{color:var(--green);background:rgba(57,255,106,.06)}
.sdr .av{width:22px;height:22px;display:grid;place-items:center}.sdr .av canvas{width:20px;height:20px;image-rendering:pixelated}.sdr .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sdnone,.sdnote{text-align:center;font-size:6px;color:var(--t3);padding:20px 0;line-height:1.9}.sdnote{padding:4px 0}
.sdtro{display:grid;grid-template-columns:1fr 1fr;gap:8px}.trc{font:inherit;text-align:left;padding:10px;border:2px solid var(--edge);border-radius:10px;background:var(--card);color:var(--t1);cursor:pointer;display:flex;flex-direction:column;gap:6px}
.trc.on{border-color:var(--gold)}.trc.dim{opacity:.55}.trh{font-size:8px}.trh small{display:block;font-size:5px;color:var(--t3);margin-top:4px}
.trm{display:flex;justify-content:space-between;gap:6px;font-size:5px}.trm span{color:var(--mc)}.trm b{font-weight:normal;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>`);
/* Dec 22: the Winter card reset empties the Display Case; tell the league too, so others don't see Fall cards */
setInterval(()=>{ try{ if(!S.dcaseReset || !isLive()) return; const ls=LIVE.E('leagueState'), mid=LIVE.mid; if(!ls) return;
  ls.prefs=ls.prefs||{}; ls.prefs[mid]={...(ls.prefs[mid]||{}), dcase:[]}; delete S.dcaseReset; save(); LIVE.W.saveLeagueState(); }catch(e){} }, 15000);
/* Dec 29 (Dave): shorter stat tiles, a bigger Display Case and a bigger card pop-up with the name up top in Duel colours */
document.head.insertAdjacentHTML('beforeend',`<style>
.ufold.rv{grid-template-columns:26% 1fr!important;gap:8px!important}
.ufold.rv .ucol{gap:6px!important}
.ufold.rv .ust{padding:5px 7px!important;gap:2px!important}
.ufold.rv .ust b{font-size:11px!important}
.ufold.rv .ust span,.ufold.rv .ust small{font-size:4.5px!important}
.udcc{gap:5px!important}
.sheet.rvbig{padding-top:14px}
.rvbig h3.rvbn{padding:0 40px!important;margin:0 0 12px;font-size:12px;line-height:1.5;color:#ffe066;text-shadow:0 3px 0 #c4122f;text-wrap:balance;position:relative;z-index:6}
.rvbig .rvbh{width:min(86%,360px);margin:0 auto}
</style>`);
/* Dec 31 (Dave): RIVALS tab edged pink, STANDINGS edged green (solid green when on); DISPLAY CASE label above the cards */
document.head.insertAdjacentHTML('beforeend',`<style>
.rvtabs button.rvt-r:not(.on){border-color:var(--pink,#ff5fbf)}
.rvtabs button.rvt-s:not(.on){border-color:var(--green,#39ff6a)}
.rvtabs button.rvt-s.on{background:var(--green,#39ff6a);border-color:#000;color:#03210d;box-shadow:0 0 10px rgba(57,255,106,.4)}
.udc .udcl{position:static!important;margin:0 0 8px}
</style>`);

