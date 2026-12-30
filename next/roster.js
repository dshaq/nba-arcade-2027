/* NBA Arcade · new site · ROSTER as a 16-bit card select screen, plus the player lightbox.
   Cards: Pokémon-style collectibles drawn like Balatro (pixelated art, chunky frames, idle wobble).
   Tap a card → player lightbox. Press and hold → drag it onto another slot to swap.
   AUTO-SET TODAY / AUTO-SET WEEK sort your line-up and flag problems. */

const escA = s => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const rarity = f => f>=30 ? 'legend' : f>=24 ? 'gold' : f>=18 ? 'silver' : 'bronze';
const RARE_LBL = {legend:'★ LEGEND', gold:'GOLD', silver:'SILVER', bronze:'BRONZE'};

/* ── Pixel art: portraits redrawn small and posterized, then shown big with hard pixels ── */
const PIXIMG = new Map();
function pixLoad(src){
  if(PIXIMG.has(src)) return PIXIMG.get(src);
  const p = new Promise(res=>{ const a=new Image(); a.crossOrigin='anonymous'; a.onload=()=>res({im:a, cors:true});
    a.onerror=()=>{ const b=new Image(); b.onload=()=>res({im:b, cors:false}); b.onerror=()=>res(null); b.src=src; }; a.src=src; });
  PIXIMG.set(src,p); return p;
}
const pix = (team, name, w=40, h=48) => `<canvas class="pix" width="${w}" height="${h}" data-src="${escA(pimg(team,name))}" data-tc="${TC[team]||'#1e3258'}"></canvas>`;
function paintPix(root=document){
  root.querySelectorAll('canvas.pix:not([data-done])').forEach(async cv=>{
    cv.dataset.done=1; const g=cv.getContext('2d'), W=cv.width, H=cv.height, tc=cv.dataset.tc;
    // dithered team-colour backdrop
    g.fillStyle=tc; g.fillRect(0,0,W,H); g.fillStyle='rgba(0,0,0,.28)';
    for(let y=0;y<H;y++) for(let x=(y%2);x<W;x+=2) if(y>H*.45) g.fillRect(x,y,1,1);
    g.fillStyle='rgba(255,255,255,.10)'; for(let y=0;y<H*.35;y+=2) for(let x=(y/2)%2;x<W;x+=2) g.fillRect(x,y,1,1);
    const r = await pixLoad(cv.dataset.src);
    if(!r){ g.fillStyle='rgba(0,0,0,.45)'; g.beginPath(); g.arc(W/2,H*.42,W*.2,0,7); g.fill(); g.fillRect(W*.18,H*.66,W*.64,H*.34); return; }
    const {im}=r, s=Math.max(W/im.width, H/im.height), dw=im.width*s, dh=im.height*s;
    g.imageSmoothingEnabled=true; g.drawImage(im, (W-dw)/2, -(dh-H)*.08, dw, dh);
    if(r.cors){ try{ const d=g.getImageData(0,0,W,H), a=d.data;         // posterize → 16-bit palette feel
        for(let i=0;i<a.length;i+=4){ for(let k=0;k<3;k++){ const v=Math.min(255,a[i+k]*1.08); a[i+k]=Math.round(v/51)*51; } }
        g.putImageData(d,0,0); }catch(e){} }
  });
}

/* ── One card ── */
/* ── SMALL CARD (roster and every list/grid on the site): name on top, portrait, game + FP footer.
   It carries a simple version of the player's add-ons: silver by default, gold foil, holo, shine, jersey foil, stars. ── */
function card16(n, pos, o={}){
  if(!n) return `<div class="rc16 empty ${pos&&pos[0]==='i'?'irs':''}" ${pos?`data-pos="${pos}"`:''}><div class="rc-in"><div class="rc-art"><span class="plus">${pos&&pos[0]==='i'?'IR':'+'}</span></div><div class="rc-bot"><b>${pos&&pos[0]==='i'?'EMPTY IR':'OPEN SLOT'}</b></div></div></div>`;
  const p=P(n), di=FZ.day, g = (()=>{ const sv=p.inj; if(sv!=='OUT') return dayGame(n,di); p.inj=null; try{ return dayGame(n,di); } finally{ p.inj=sv; } })(), off = g==='NO GAME';
  const fm = o.fm || fpMode(), fr = o.fm==='AVG' ? p.f : fpFor(p), fp = (o.fpv!=null ? String(o.fpv) : (fr==='—'||fr==null||fr==='') ? '—' : `${fm==='DAY'?fr:Math.ceil(parseFloat(fr))} FP`).replace(/ ?FP$/,'<small>FP</small>');
  /* footer: game on the left (start time, LIVE/FINAL, OFF), FP on the right (orange = FP/G, yellow = today) */
  const gl = off ? 'OFF' : /FINAL/i.test(g) ? 'FINAL' : /^\d/.test(g) ? g.split(' ')[0].replace(/P$/,'') : 'LIVE';
  const ups = typeof addOn==='function' ? VERS.filter(v=>addOn(n,v.k)).map(v=>'u-'+v.k).join(' ') : '';
  /* SNK vs. Capcom style: white sticker card, cut-out player popping out of the top, name bar under him, info box below */
  /* Dec 28 (Dave): once his game tips off, the start time becomes the live score (his team's first); FINAL keeps the final score */
  const gm = di===TODAY_I && !off ? GAMES[p.t] : null, lsc = gm && (gm.live||gm.final) && gm.score ? gm.score : '';
  const lq = gm && gm.live ? (+gm.per>4 ? 'OT' : gm.per ? 'Q'+gm.per : 'LIVE') : '';
  const lab = o.gl!=null ? o.gl : lsc ? (gm.final ? 'F' : lq) : /^\d/.test(gl) ? 'TIP' : gl, tv = o.gl!=null ? '' : lsc ? lsc : /^\d/.test(gl) ? gl : '';
  const fv = String(fp).replace(/<small>FP<\/small>/,'').trim(), fs = o.fpv!=null ? '' : fm==='DAY' ? 'TDY' : '/G';
  /* long surnames (Alexander-Walker, Antetokounmpo) would shrink until unreadable: cap at 10 characters with an ellipsis */
  const SC_MAX = 10, ln = p.s.length > SC_MAX ? p.s.slice(0, SC_MAX-1).replace(/[-' ]$/,'')+'…' : p.s, nsz = Math.min(8.4, 66/Math.max(4,ln.length)).toFixed(2);
  const cut = cutURL(p.t, p.n);
  /* Dec 16: THE SIX card (at the rarity on display) with the game/FP strip underneath */
  if(typeof sixHtml==='function' && !o.sticker){ const r = o.r || (typeof cardR==='function' ? cardR(n, o.mid) : 'starter');
    return `<div class="rc16 s6 cr-${r} ${pos==='i0'?'onir':''} ${p.inj==='OUT'?'out':''} ${off&&!o.nofoot?'idle':''} ${o.p1?'p1':''}" data-own="1" ${pos?`data-pos="${pos}"`:''} ${o.noTap?'':`data-pn="${escA(n)}"`}>
      <div class="s6c">${sixHtml(n, r, 'sm').replace(/<div class="ft"><div>[\s\S]*?<\/div><div>[\s\S]*?<\/div><\/div>/, `<div class="ft"><div><span class="r ${gl==='OFF'?'x':''}">${lab}</span>${tv}</div><div><span class="b ${fm==='DAY'?'d':''}">FP</span><span class="fpv">${fv}${fs?`<small>${fs==='TDY'?'TODAY':fs}</small>`:''}</span></div></div>`).replace(/<\/div>\s*$/, (p.inj&&!o.noinj?injTape(p.inj):'')+'</div>')}</div></div>`; }
  return `<div class="rc16 sk ${ups} ${pos==='i0'?'onir':''} ${p.inj==='OUT'?'out':''} ${off&&!o.nofoot?'idle':''} ${o.p1?'p1':''}" data-own="1" ${pos?`data-pos="${pos}"`:''} ${o.noTap?'':`data-pn="${escA(n)}"`} style="--tc:${p.c};--nmc:${window.TCOL?TCOL.small(p.t):p.c};--d:${(hsh(n)*-4).toFixed(2)}s">
    <div class="rc-in"><div class="rc-art">${face(p.t,p.n)}${o.p1?'<span class="p1t">P1</span>':''}<i class="stz"></i></div>
    <div class="pop"><img src="${cut}" alt="" draggable="false" onload="rcHead(this)" onerror="cutErr(this)"><i class="crt" style="--cutm:url('${cut}')"></i></div>
    <div class="rc-top"><span class="nm" style="font-size:${nsz}cqw" ${ln!==p.s?`title="${escA(p.s)}"`:''}>${ln}</span></div>
    <div class="rc-bot"><div class="r1"><b class="gm ${gl==='OFF'?'x':''}">${lab}</b><span>${tv}</span></div><div class="r2"><i class="fp ${fm==='DAY'?'d':'a'}">FP</i><span>${fv}</span><small>${fs}</small></div></div></div>${p.inj&&!o.noinj?injTape(p.inj):''}</div>`;
}
/* cut-out loaded: show it, and nudge it sideways so his head sits mid-card (some portraits are framed off-centre) */
const RC_HX={};
function rcHead(img){ const c=img.closest('.rc16'); if(!c) return; c.classList.add('cut'); const k=img.src;
  const put=v=>c.style.setProperty('--hx',v.toFixed(1)+'%');
  const fx=window.hxFix&&hxFix(k); if(fx!=null) return put(fx);
  if(RC_HX[k]!=null) return put(RC_HX[k]);
  try{ const S=96, cv=document.createElement('canvas'); cv.width=cv.height=S; const g=cv.getContext('2d'); g.drawImage(img,0,0,S,S); const d=g.getImageData(0,0,S,S).data;
    let top=-1; for(let y=0;y<S&&top<0;y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ top=y; break; }
    let sx=0,n=0; for(let y=top;y<Math.min(S,top+S*.3);y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ sx+=x; n++; }
    RC_HX[k]=Math.max(-14,Math.min(14,(.5-(n?sx/n/S:.5))*75)); }catch(e){ RC_HX[k]=0; }
  put(RC_HX[k]); }
/* small card for lists outside the roster (waivers, draft, challenge, home…) */
const scard = (n, o={}) => card16(n, null, o);

/* ── Line-up helpers (live.js swaps these for the real engine) ── */
var commitLineup = () => { save(); };            // write S.fl back
var commitPlan = (di, names) => { (S.plans ||= {})[di] = names; save(); };
var lockedN = n => false;                         // has this player's game started?
/* Dec 21 · EACH DAY HAS ITS OWN LINE-UP (Dave). Today's line-up is S.fl; a later day shows its saved plan (or, if it
   has none, today's line-up as the starting point). Editing a later day saves only that day's plan. Editing TODAY
   first pins every later day that has no plan yet to the line-up it was showing, so today's change stays on today.
   Past days are read-only. IR is shared (it's a roster spot, not a daily choice), so it's only changed on TODAY. */
var planExact = di => (S.plans||{})[di] || null;    // live.js reads the league's plans
/* like the league: a day without its own plan uses the latest plan before it (after today), else today's line-up */
function planFor(di){ for(let k=di;k>TODAY_I;k--){ const p=planExact(k); if(p) return p; } return null; }
function dayView(di){
  const pool=[...S.fl.act, ...S.fl.bench].filter(Boolean), plan=(planFor(di)||[]).filter(n=>pool.includes(n));
  const key=di+'|'+pool.join(',')+'|'+plan.join(',');
  if(FZ._dv && FZ._dv.key===key) return FZ._dv;
  const act = plan.length ? plan.slice(0,ACT_N) : S.fl.act.filter(Boolean);
  const A=[...act]; while(A.length<ACT_N) A.push(null);
  const B=pool.filter(n=>!act.includes(n)); while(B.length<BENCH_N) B.push(null);
  return FZ._dv={key, di, act:A, bench:B, ir:S.fl.ir};
}
function FL(){ return (typeof FZ!=='undefined' && FZ.view===0 && FZ.day>TODAY_I) ? dayView(FZ.day) : S.fl; }
function dayEditable(a,b){
  if(FZ.day<TODAY_I){ say('That day is over · its line-up is locked'); return false; }
  if(FZ.day>TODAY_I && (a[0]==='i'||b[0]==='i')){ say('IR moves happen on TODAY'); return false; }
  return true;
}
function dayAct(di){ const p=planFor(di); const pool=[...S.fl.act, ...S.fl.bench].filter(Boolean); return p ? p.filter(n=>pool.includes(n)) : S.fl.act.filter(Boolean); }
/* pin days after `from` that have no plan of their own to what they show now, so an edit stays on its own day */
function freezeLater(prev, from=TODAY_I){ const keep={}; for(let di=from+1; di<7; di++) if(!planExact(di)) keep[di]= from===TODAY_I ? (planFor(di)||prev) : dayAct(di);
  for(const di in keep) commitPlan(+di, keep[di]); }
function dayCommit(prevToday){
  if(FZ.day>TODAY_I){ const F=FL(), act=F.act.filter(Boolean); freezeLater(null, FZ.day); commitPlan(FZ.day, act); FZ._dv=null; return; }
  freezeLater(prevToday); commitLineup();
}
/* Dec 15 · injury tape (Dave & Dan picked "Caution Tape", solid colour): every status gets a band across the card,
   red OUT · orange DOUBTFUL · yellow QUESTIONABLE / DAY-TO-DAY · green PROBABLE. Used on small and large cards. */
function injCls(l){ l=String(l||'').toUpperCase(); return /OUT|INJ|SUSP/.test(l)?'t-out':/DOUBT/.test(l)?'t-dbt':/PROB/.test(l)?'t-prb':'t-q'; }
/* Dec 17: Dave picked the CORNER RIBBON: a diagonal band across the card's top-right corner, clipped to the card.
   It goes INSIDE the card (.k) so it tilts with it and sits on the card itself, not the box around it. */
const injShort = l => { const t=String(l||'').toUpperCase(); return /OUT|INJ/.test(t)?'OUT':/SUSP/.test(t)?'SUSP':/DOUBT/.test(t)?'DOUBT':/PROB/.test(t)?'PROB':/DAY/.test(t)?'DTD':(/QUEST/.test(t)||t==='Q')?'QUE':/GTD/.test(t)?'GTD':t.slice(0,5); };
function injTape(l){ const t=injShort(l); return `<span class="iribw"><span class="itape ${injCls(l)} ${t.length>4?'lng':''}"><i>${t}</i></span></span>`; }
function injIn(html, l){ if(!l) return html; const r=injTape(l); return /<\/div>\s*$/.test(html) ? html.replace(/<\/div>\s*$/, r+'</div>') : html+r; }
const playsOn = (n, di) => !!n && !isOut(n) && (di===TODAY_I ? plays(n) : dayGame(n, di)!=='NO GAME');
const lineupScore = (n, di) => (isOut(n)?-500:0) + (playsOn(n,di)?100:0) + P(n).f;

function bestFor(di, pool){
  const locked = pool.filter(n=>lockedN(n)), lockedAct = locked.filter(n=>S.fl.act.includes(n));
  const free = pool.filter(n=>!locked.includes(n)).sort((a,b)=>lineupScore(b,di)-lineupScore(a,di));
  const act = [...lockedAct, ...free.slice(0, Math.max(0, ACT_N-lockedAct.length))];
  return {act, bench: pool.filter(n=>!act.includes(n)), locked};
}
function lineupIssues(di=TODAY_I, pool){
  pool ||= [...S.fl.act, ...S.fl.bench].filter(Boolean);
  const out=[], playing=pool.filter(n=>playsOn(n,di)), outs=pool.filter(isOut);
  if(outs.length && !S.fl.ir[0]) out.push({w:'ir', t:`${nm(outs[0])} is OUT · move him to IR to free a spot`});
  if(outs.length>1 || (outs.length && S.fl.ir[0])) out.push({w:'inj', t:`${outs.filter(n=>n!==outs[0]||S.fl.ir[0]).map(nm).join(', ')} OUT · your IR spot is full`});
  if(S.fl.ir[0] && !isOut(S.fl.ir[0])) out.push({w:'ir2', t:`${nm(S.fl.ir[0])} is healthy but still on IR`});
  if(playing.length>ACT_N) out.push({w:'many', t:`${playing.length} players have games but only ${ACT_N} slots · ${bestFor(di,pool).bench.filter(n=>playsOn(n,di)).map(nm).join(' & ')} sit`});
  if(playing.length<ACT_N) out.push({w:'few', t:`Only ${playing.length} of your players have a game${di===TODAY_I?' today':''} · ${ACT_N-playing.length} slot${ACT_N-playing.length>1?'s':''} will score 0`});
  return out;
}
function autoDay(silent){
  const ch=[], before=new Set(S.fl.act.filter(Boolean));
  freezeLater(S.fl.act.filter(Boolean));
  if(!S.fl.ir[0]){ for(const k of ['act','bench']) S.fl[k].forEach((n,i)=>{ if(n && isOut(n) && !S.fl.ir[0] && !lockedN(n)){ S.fl.ir[0]=n; S.fl[k][i]=null; ch.push(`${nm(n)} → IR`); } }); }
  const pool=[...S.fl.act, ...S.fl.bench].filter(Boolean), b=bestFor(TODAY_I, pool);
  S.fl.act=[...b.act]; while(S.fl.act.length<ACT_N) S.fl.act.push(null);
  S.fl.bench=[...b.bench]; while(S.fl.bench.length<BENCH_N) S.fl.bench.push(null);
  b.act.filter(n=>!before.has(n)).forEach(n=>ch.push(`${nm(n)} IN`));
  [...before].filter(n=>!b.act.includes(n) && S.fl.ir[0]!==n).forEach(n=>ch.push(`${nm(n)} OUT`));
  commitLineup(); FZ.day=TODAY_I;
  if(!silent){ render(); lineupSheet('TODAY', ch, lineupIssues().filter(x=>x.w!=='ir'), b.locked); lineupCheck(); }
  return ch;
}
function autoWeek(){
  const ch=autoDay(true), rows=[];
  for(let di=TODAY_I; di<7; di++){
    const pool=[...S.fl.act, ...S.fl.bench].filter(Boolean), b=di===TODAY_I?{act:S.fl.act.filter(Boolean)}:bestFor(di,pool);
    if(di>TODAY_I) commitPlan(di, b.act);
    const n=b.act.filter(x=>playsOn(x,di)).length, games=pool.filter(x=>playsOn(x,di)).length;
    rows.push(`<div class="wkrow ${n<ACT_N?'warn':''}"><b>${DAYN[di]}</b><span>${n} of ${ACT_N} slots playing${games>ACT_N?` · ${games-ACT_N} sit`:''}</span><i>${n<ACT_N?'!':'✓'}</i></div>`);
  }
  render(); lineupCheck();
  overlay(`<div class="sheet" style="--c:var(--green)"><h3>📅 WEEK SET</h3><p>Every day from today to Sunday now starts your best available players. You can still change any day.</p>
    ${ch.length?`<div class="chg">${ch.map(c=>`<span>${c}</span>`).join('')}</div>`:''}<div class="wkrows">${rows.join('')}</div></div>`);
}
function lineupSheet(when, ch, issues, locked=[]){
  overlay(`<div class="sheet" style="--c:var(--green)"><h3>⚡ LINE-UP SET · ${when}</h3>
    ${ch.length?`<div class="chg">${ch.map(c=>`<span>${c}</span>`).join('')}</div>`:'<p>Already your best line-up. No changes needed.</p>'}
    ${locked.length?`<p class="lk">🔒 Left in place (game started): ${locked.map(nm).join(', ')}</p>`:''}
    ${issues.map(i=>`<div class="iss">! ${i.t}</div>`).join('')}</div>`);
}

/* ── The page ── */
function rosterStage(){
  const i=FZ.view, mine=i===0, T=TEAMS[i];
  const names = mine ? null : OTHER[i]||[], od = !mine && FZ.day!==TODAY_I && window.otherDay ? otherDay(i, FZ.day) : null;
  const act = mine ? FL().act : od ? od.act : names.slice(0,ACT_N), bench = mine ? FL().bench : od ? od.bench : names.slice(ACT_N);
  const oIr = mine ? null : (window.OTHER_IR||{})[i]||null;   /* Dec 30: their IR shows too */
  const selN = mine && FZ.pick ? getSlot(FZ.pick) : null;
  return `<div class="stage ${mine?'':'ro'}">
    <div class="sg-head"><button class="ar" onclick="FZ.view=(FZ.view+TEAMS.length-1)%TEAMS.length;render()">◀</button>
      <div class="sg-t"><small>${mine?'SELECT YOUR STARTERS':T.m.toUpperCase()+"'S ROSTER"}</small><b>${T.team.toUpperCase()}</b></div>
      <button class="ar" onclick="FZ.view=(FZ.view+1)%TEAMS.length;render()">▶</button></div>
    <div class="dstrip dmini">${DAYN.map((d,k)=>`<button class="${k===FZ.day?'on':''}" onclick="FZ.day=${k};FZ.fpm=null;FZ.pick=null;render()">${d}${k===TODAY_I&&!(typeof LIVE!=='undefined'&&LIVE.pre)?'<small>TODAY</small>':''}</button>`).join('')}</div>
    ${mine?`<div class="autos"><button onclick="autoDay()">AUTO-SET TODAY</button><button onclick="autoWeek()">AUTO-SET WEEK</button></div>`:''}
    <div class="sg-hint">${mine?(FZ.day<TODAY_I?'PAST DAY · LINE-UP LOCKED · TAP FOR PROFILE':'HOLD + DRAG TO SWAP · TAP FOR PROFILE'):'TAP A CARD FOR PROFILE'}</div>
    <div class="sg-lbl"><span>ACTIVE ${act.filter(Boolean).length}/${ACT_N}</span>${fpTog()}</div>
    <div class="cgrid fan act5">${act.map((n,k)=>card16(n, mine?'a'+k:null, {p1:mine&&FZ.pick==='a'+k&&!!n, mid:mine?null:T.mid})).join('')}</div>
    <div class="sg-lbl"><span style="color:var(--red)">BENCH</span></div>
    <div class="cgrid fan bn">${(mine?bench.slice(0,BENCH_N):bench).map((n,k)=>card16(n, mine?'b'+k:null, {p1:mine&&FZ.pick==='b'+k&&!!n, mid:mine?null:T.mid})).join('')}${mine?`<div class="irtray"><span>IR</span>${card16(S.fl.ir[0],'i0',{p1:FZ.pick==='i0'&&!!S.fl.ir[0]})}</div>`:`<div class="irtray"><span>IR</span>${card16(oIr,null,{mid:T.mid})}</div>`}</div>
  </div>`;
}

/* ── Hold & drag ── */
/* Tap a card for the player card. Hold a beat, then drag onto another card to swap. */
function stageDrag(){
  const stage=document.querySelector('.stage'); if(!stage) return;
  stage.querySelectorAll('.rc16[data-pn],.rc16[data-pos]').forEach(card=>{
    let t=null, held=false, sx=0, sy=0, moved=false, ghost=null, over=null, dx=0, dy=0;
    const canDrag = ()=> FZ.view===0 && !!card.dataset.pos && !!card.dataset.pn;
    const lift=()=>{ held=true; navigator.vibrate?.(12); window.SFX?.('lift'); const r=card.getBoundingClientRect(); dx=sx-r.left; dy=sy-r.top;
      ghost=card.cloneNode(true); ghost.classList.add('ghost'); ghost.style.width=r.width+'px'; ghost.style.height=r.height+'px'; ghost.style.left=r.left+'px'; ghost.style.top=r.top+'px';
      document.body.appendChild(ghost); card.classList.add('lifted'); window.RDRAG={drop:()=>{ over=null; drop(); }}; };
    const start=(x,y)=>{ held=false; moved=false; sx=x; sy=y; clearTimeout(t); if(canDrag()) t=setTimeout(lift, 280); };
    const move=(x,y)=>{
      if(!held){ if(Math.hypot(x-sx,y-sy)>10){ moved=true; clearTimeout(t); } return; }
      ghost.style.left=(x-dx)+'px'; ghost.style.top=(y-dy)+'px';
      const el=document.elementFromPoint(x,y)?.closest('.stage .rc16[data-pos]');
      const tgt = el && el!==card ? el : null;
      if(tgt!==over){ over?.classList.remove('over'); over=tgt; over?.classList.add('over'); }
    };
    const drop=()=>{ const a=card.dataset.pos, b=over?.dataset.pos; ghost?.remove(); ghost=null; card.classList.remove('lifted'); over?.classList.remove('over'); over=null; held=false;
      const pend=window.RDRAG&&window.RDRAG.pend; window.RDRAG=null; if(!(a&&b)&&pend) render();
      if(a&&b){ FZ.pick=null; if(swapPos(a,b)){ window.SFX?.('swap'); render(); say('Swapped'); lineupCheck(); } else render(); } };
    const end=()=>{ clearTimeout(t); if(held){ drop(); return; } if(moved) return;
      if(card.dataset.pn) openPlayer(card.dataset.pn, FZ.view===0&&card.dataset.pos?rosterActions(card.dataset.pos):[]); };
    card.addEventListener('touchstart', e=>{ const p=e.touches[0]; start(p.clientX,p.clientY); }, {passive:true});
    card.addEventListener('touchmove', e=>{ const p=e.touches[0]; if(held) e.preventDefault(); move(p.clientX,p.clientY); }, {passive:false});
    card.addEventListener('touchend', e=>{ e.preventDefault(); end(); });
    card.addEventListener('touchcancel', ()=>{ clearTimeout(t); if(held){ over=null; drop(); } });
    card.addEventListener('mousedown', e=>{ if(e.button) return; e.preventDefault(); start(e.clientX,e.clientY);
      const mm=ev=>move(ev.clientX,ev.clientY), mu=()=>{ removeEventListener('mousemove',mm); removeEventListener('mouseup',mu); end(); };
      addEventListener('mousemove',mm); addEventListener('mouseup',mu); });
    card.addEventListener('contextmenu', e=>e.preventDefault());
  });
}
/* Dec 17 PM: a red-cross "?" on the roster: what each injury status means and when a player can go on IR (from the Rules page) */
function injHelp(){
  const st=[['OUT','#e53e3e','Out','Will not play.',1],['DOUBT','#dd6b20','Doubtful','Unlikely to play.',0],['Q','#d69e2e','Questionable','Uncertain; decided close to tip-off.',0],['DTD','#d69e2e','Day-To-Day','Minor injury; may play any given day.',0],['PROB','#38a169','Probable','Expected to play.',0]];
  const o=overlay(`<div class="sheet injh"><h3><span class="injx"></span>INJURIES &amp; IR</h3>
    <div class="ihl">${st.map(([l,c,n,d,ok])=>`<div class="ihr"><span style="background:${c}">${l}</span><em><b>${n.toUpperCase()}</b> ${d}</em><i class="${ok?'y':''}">IR: ${ok?'YES':'NO'}</i></div>`).join('')}</div>
    <div class="ihn"><b>INJURED RESERVE</b><p>Each team has one IR slot, for a player listed <b>OUT</b> only. While he's on IR you can carry an extra player beyond the 13-player limit.</p>
    <p>To take a player off IR, you first need no more than 12 other players on your roster.</p>
    <p>If your IR player is no longer listed OUT, your roster locks (no adds, claims or trades) until you move him off IR.</p>
    <p class="dim">Statuses come from the official injury report and refresh every 15 minutes. Players without a tag are healthy.</p></div>
    <div class="acts"><button class="btn" onclick="this.closest('.ov').remove()">GOT IT</button></div></div>`);
}
window.injHelp=injHelp;
function tap(card){ if(card.dataset.pn) openPlayer(card.dataset.pn, FZ.view===0&&card.dataset.pos?rosterActions(card.dataset.pos):[]); }
/* Dec 17 PM (Dave: a held card got "stuck" until reload). A screen refresh mid-drag (live scores, cloud sync) used to rebuild the
   roster under your finger and leave the floating card behind. Now: no refresh while a card is held (it runs right after),
   leftover ghosts are cleared on every render, any lift-off anywhere ends the drag, and images can't start a native drag. */
function killGhosts(){ if(window.RDRAG) return; document.querySelectorAll('body>.rc16.ghost').forEach(g=>g.remove()); document.querySelectorAll('.rc16.lifted').forEach(c=>c.classList.remove('lifted')); }
if(!window._rdragWired){ window._rdragWired=1; const endAll=()=>{ if(window.RDRAG) setTimeout(()=>{ window.RDRAG?.drop(); },0); };
  ['touchend','touchcancel','mouseup','blur'].forEach(ev=>addEventListener(ev,endAll,true)); document.addEventListener('visibilitychange',endAll); }
function rosterActions(pos){
  const n=getSlot(pos); if(!n) return [];
  const a=[];
  if(isOut(n) && pos[0]!=='i' && !S.fl.ir[0]) a.push(['MOVE TO IR', ()=>{ if(swapPos(pos,'i0')){ render(); say(`${nm(n)} moved to IR`); lineupCheck(); } }]);
  if(pos[0]==='a') a.push(['MOVE TO BENCH', ()=>{ const b=FL().bench.findIndex(x=>x==null); if(b>=0){ if(swapPos(pos,'b'+b)){ render(); say('Benched'); } } else say('Bench is full · hold and drag him onto a bench card to swap'); }]);
  if(pos[0]==='b'){ const open=FL().act.findIndex(x=>x==null); a.push(['MOVE TO ACTIVE', ()=>{ const k=open>=0?open:FL().act.map((x,i)=>[x,i]).filter(([x])=>x).sort((p,q)=>lineupScore(p[0],TODAY_I)-lineupScore(q[0],TODAY_I))[0][1]; if(swapPos(pos,'a'+k)){ render(); say(`${nm(n)} is in`); lineupCheck(); } }]); }
  if(pos==='i0'){ a.push(['REMOVE FROM IR', ()=>{ const b=FL().bench.findIndex(x=>x==null); if(b>=0){ if(swapPos('i0','b'+b)){ render(); say(`${nm(n)} is back on the bench`); lineupCheck(); } return; }
    const ai=FL().act.findIndex(x=>x==null); if(ai>=0){ if(swapPos('i0','a'+ai)){ render(); say(`${nm(n)} is back in the lineup`); lineupCheck(); } return; }
    irDropPick(n); }]); }
  a.push(['DROP PLAYER', ()=>dropAsk(n,pos)]);
  return a;
}
/* Dec 16: drop straight from the player pop-up, with a confirm */
function dropAsk(n,pos){
  /* Dec 30 (Dan): drops are always allowed, even with a healthy player on IR: dropping is how you make room to bring him back */
  const o=overlay(`<div class="sheet dask" style="--c:var(--red)"><h3>DROP ${nm(n).toUpperCase()}?</h3><p>Are you sure you want to drop <b>${n}</b>? He goes back to the waiver pool. Drops don't use one of your add/drops.</p>
    <div class="dask-b"><button class="y">YES, DROP</button><button class="n">NO, CANCEL</button></div></div>`);
  o.querySelector('.n').onclick=()=>o.remove();
  o.querySelector('.y').onclick=async()=>{ o.remove(); const ok=await dropNow(n,pos); if(ok){ render(); say(`Dropped ${nm(n)}`); lineupCheck(); } };
}
async function dropNow(n,pos){ setSlot(pos,null); S.wv.log.unshift({t:'DROP',n,d:new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}); save(); return true; }

/* Roster is 13 (10 active + 3 bench): bringing someone back from IR means dropping one */
function irDropPick(n){
  /* Dec 30: this IS the fix for the IR lock, so it never gets blocked by it */
  const slots=[...FL().act.map((x,i)=>['a'+i,x]), ...FL().bench.map((x,i)=>['b'+i,x])].filter(x=>x[1]);
  const o=overlay(`<div class="sheet" style="--c:var(--red)"><h3>ROSTER FULL · DROP SOMEONE</h3><p>Your roster is at 13. To bring <b style="color:var(--green);font-weight:normal">${n}</b> back from IR, pick an Active or Bench player to drop.</p>
    <div class="dlist">${slots.map(([pos,x])=>{ const p=P(x); return `<button data-p="${pos}"><span class="mini" style="--tc:${p.c}">${cface(p.t,p.n)}</span><span>${p.n}<small>${p.t} · ${p.f} FP/G${p.inj?' · '+p.inj:''}</small></span><b>DROP</b></button>`; }).join('')}</div></div>`);
  o.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ o.remove(); const pos=b.dataset.p, dropped=getSlot(pos);
    setSlot(pos,n); setSlot('i0',null);
    S.wv.log.unshift({t:'DROP',n:dropped,d:new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})});
    save(); render(); say(`${nm(n)} is off IR · dropped ${nm(dropped)}`); lineupCheck(); });
}

/* ── Player lightbox (opens from any portrait on the site) ── */
function openPlayer(n, actions=[]){
  const p=P(n); if(!p || !p.n) return;
  const owner = myNames().includes(n) ? 'ON YOUR TEAM' : (()=>{ const i=TEAMS.findIndex((t,k)=>k>0 && (OTHER[k]||[]).includes(n)); return i>0 ? `${TEAMS[i].team.toUpperCase()}` : 'FREE AGENT'; })();
  const sched = DAYN.map((d,di)=>{ const g = di===TODAY_I ? (GAMES[p.t] ? `${GAMES[p.t].home?'vs':'@'} ${GAMES[p.t].opp}` : '') : (()=>{ const s=dayGame(n,di); return s==='NO GAME'?'':s.replace(/^\S+ /,''); })();
    const fp = di<TODAY_I ? (()=>{ const v=(typeof LIVE!=='undefined'&&LIVE.on) ? (()=>{ const ymd=LIVE.W.ymd(new Date(+WEEK_START(MU.week)+di*864e5+432e5)); const e=(LIVE.byPid.get(String(p.id))||[]).find(x=>String(x.date)===ymd); return e?Math.round(e.fp||0):null; })() : (g?Math.round(p.f*(.6+hsh(n+'x'+di)*.9)):null); return v; })() : di===TODAY_I && gs()==='live' && g ? p.td : null;
    return `<div class="sd ${di===TODAY_I&&!(typeof LIVE!=='undefined'&&LIVE.pre)?'tdy':''} ${g?'':'off'}"><b>${d}</b><span>${g||'—'}</span><i>${fp!=null?fp:''}</i></div>`; }).join('');
  const log = gameLog(p).length;
  const o=overlay(`<div class="sheet pbox" style="--c:${({legend:'#ff5fbf',gold:'#ffd93d',silver:'#c8d0e0',bronze:'#d98a4e'})[rarity(p.f)]}">
    <div class="pb-top">${card16(n,null,{noinj:1})}<div class="pb-id"><h3>${p.n.toUpperCase()}</h3><p>${p.t} · ${p.p}${p.inj?` · <b style="color:${p.inj==='OUT'?'#ff3b5c':'var(--gold)'};font-weight:normal">${p.inj}</b>`:''}</p>
      <p class="tdg ${GAMES[p.t]&&GAMES[p.t].live?'tdlive':''}">${GAMES[p.t]?gameNow(p.t):'NO GAME TODAY'}</p>${p.inj?injReport(p):''}</div></div>
    ${p.inj&&(p.injd||{}).note?`<div class="ir-note" hidden>${String(p.injd.note).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])}</div>`:''}
    ${actions.length?`<div class="pb-acts">${actions.map((a,k)=>`<button class="${/^DROP/.test(a[0])?'dr':/SCOUT/.test(a[0])?'sc':/IR/.test(a[0])?'ir':''} ${a[1]?'':'off'}" data-k="${k}" ${a[1]?'':'disabled'}>${a[0]}</button>`).join('')}</div>`:''}
    <div class="pstats p3"><div><b>${p.f}</b>FP/G</div><div><b>${p.l5}</b>LAST 5</div><div><b>${winFp(p)}</b>WINTER FP</div></div>
    <div class="cap">BOX SCORES · WEEK ${MU.week}</div>${boxTable(weekBox(p))}
    ${log?`<div class="cap">LAST 5 GAMES</div>${boxTable(gameLog(p))}`:''}
</div>`);
  o.querySelector('.pb-top .rc16')?.classList.add('big');
  paintPix(o);
  o.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ const f=actions[+b.dataset.k][1]; if(!f) return; o.remove(); f(); });
}
const retTxt = r => /^\d{4}-\d\d-\d\d$/.test(r) ? new Date(r+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}) : String(r).replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s*/i,'');   // Dec 22: no weekday
/* Dec 21 (Dave): the injury report in the player profile — status, estimated return and the latest note */
/* Dec 22 (Dave): the injury report sits beside the card, under the name. Left: EST. RETURN over the date.
   Right: the status over "+ DETAILS", which opens the latest note under the card. */
function injReport(p){
  const d=p.injd||{}, full=d.status||({OUT:'Out',DTD:'Day-To-Day',Q:'Questionable',DOUBT:'Doubtful',GTD:'Game-Time Decision',PROB:'Probable'})[p.inj]||p.inj;
  const esc=s=>String(s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  /* Dec 22 (Dave): three lines. STATUS: name · EST. RETURN: date · Tap for Details */
  return `<div class="injrep ${injCls(p.inj)}"><div class="ir-ln"><b>STATUS:</b> <span>${esc(full).toUpperCase()}</span></div>
    <div class="ir-ln"><b>EST. RETURN:</b> <span>${d.ret?esc(retTxt(d.ret)).toUpperCase():'NOT GIVEN'}</span></div>
    ${d.note?`<button class="ir-db" onclick="event.stopPropagation();const n=this.closest('.pbox').querySelector('.ir-note');n.hidden=!n.hidden;this.textContent=n.hidden?'TAP FOR DETAILS':'HIDE DETAILS'">TAP FOR DETAILS</button>`:''}</div>`;
}
/* A stat line with every number that moves Fantasy Points (same columns as the live NBA Arcade). */
/* Dec 29 (Dave): ESPN box score headings, then FP */
const BOX_COLS=[['fg','FG'],['tp','3PT'],['ft','FT'],['reb','REB'],['ast','AST'],['stl','STL'],['blk','BLK'],['to','TO'],['pts','PTS']];
const oppAbbr = o => String(o||'').replace(/^(vs|@)\s*/,'').trim().slice(0,3).toUpperCase();
function liveLine(e){ const n=v=>v==null?0:+v||0; return {pts:n(e.pts),reb:n(e.reb),ast:n(e.ast),stl:n(e.stl),blk:n(e.blk),mfg:Math.max(0,n(e.fga)-n(e.fgm)),mft:Math.max(0,n(e.fta)-n(e.ftm)),to:n(e.to??e.turnover),flg:n(e.flagrant),tech:n(e.technical),fg:e.fga!=null?`${n(e.fgm)}-${n(e.fga)}`:'—',tp:e.tpa!=null||e.fg3a!=null?`${n(e.tpm??e.fg3m)}-${n(e.tpa??e.fg3a)}`:'—',ft:e.fta!=null?`${n(e.ftm)}-${n(e.fta)}`:'—',fp:Math.round(e.fp||0)}; }
function fakeLine(p,key){ const f=Math.max(4,Math.round(p.f*(.55+hsh(p.n+key)*.95))), r=k=>hsh(p.n+key+k);
  const L={stl:Math.round(r('s')*2.4),blk:Math.round(r('b')*1.8),mfg:Math.round(2+r('m')*7),mft:Math.round(r('t')*3),to:Math.round(r('o')*4),flg:0,tech:r('x')<.08?1:0};
  const plus=f+L.mfg+L.mft+L.to+L.tech-L.stl-L.blk; L.pts=Math.max(0,Math.round(plus*.6)); L.reb=Math.max(0,Math.round(plus*.24)); L.ast=Math.max(0,plus-L.pts-L.reb);
  L.fp=L.pts+L.reb+L.ast+L.stl+L.blk-L.mfg-L.mft-L.to-L.flg-L.tech;
  { const fm=Math.round(L.pts/2.4), tm=Math.round(fm*.3), fa=fm+L.mfg, ftm=Math.max(0,L.pts-2*fm-tm); L.fg=`${fm}-${fa}`; L.tp=`${tm}-${tm+Math.round(L.mfg*.4)}`; L.ft=`${ftm}-${ftm+L.mft}`; }
  return L; }
function gameLog(p){
  if(typeof LIVE!=='undefined' && LIVE.on){
    const lines=(LIVE.byPid.get(String(p.id))||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5);
    // Dec 10: saved stat lines don't carry the opponent, so read it off the other team's lines from the same game
    const oppOf=e=>{ if(e.opp) return oppAbbr(e.opp); const W=LIVE.W;
      for(const x of (LIVE.byDate[String(e.date)]||[])){ if(!e.gameId || String(x.gameId)!==String(e.gameId)) continue; const t=x.team||W.getPlayer?.(+x.pid)?.team; if(t && t!==p.t) return t; }
      try{ const g=(W.teamWeekGames(p.t)||[]).find(x=>String(x.date).replace(/-/g,'')===String(e.date).replace(/-/g,'')); if(g) return g.opp; }catch(_){}
      return ''; };
    return lines.map(e=>{ const d=String(e.date).replace(/-/g,''); const o=oppOf(e); return {d:`${+d.slice(4,6)}/${+d.slice(6,8)}`, o, ...liveLine(e)}; });
  }
  return [...Array(5)].map((_,k)=>({d:`11/${12-k}`, o:Object.keys(TC)[Math.floor(hsh(p.n+'o'+k)*30)], ...fakeLine(p,'g'+k)}));
}
/* This week, Mon–Sun: every game, played or not. Unplayed games keep their stat columns blank. */
/* Dec 28 (Dave): today's game line once it has tipped off: "LIVE · Q3 · BOS 78-70 CLE" / "FINAL · BOS 110-104 CLE" */
function gameNow(t){ const g=GAMES[t]; if(!g) return null; if(!(g.live||g.final) || !g.score) return `TODAY ${g.time} ${g.home?'vs':'@'} ${g.opp}`;
  const [a,b]=g.score.split('-'), q=g.final?'FINAL':`LIVE · ${+g.per>4?'OT':g.per?'Q'+g.per:''}`.replace(/ · $/,'');
  return `${q} · ${t} ${a}-${b} ${g.opp}`; }
window.gameNow = gameNow;
function weekBox(p){
  const out=[];
  for(let di=0;di<7;di++){ const g=di===TODAY_I?(GAMES[p.t]?'x':''):dayGame(p.n,di); if(!g||g==='NO GAME') continue;
    const day=new Date(+WEEK_START(MU.week)+di*864e5+432e5), d=`${day.getMonth()+1}/${day.getDate()}`;
    const o=di===TODAY_I&&GAMES[p.t]?GAMES[p.t].opp:oppAbbr(String(g).replace(/^\S+\s+/,''));
    let line=null;
    const G=GAMES[p.t], started = di===TODAY_I && G && (G.live||G.final);
    if(di<TODAY_I || (di===TODAY_I && (gs()==='live' || started))){
      if(typeof LIVE!=='undefined' && LIVE.on){ const ymd=LIVE.W.ymd(day), e=(LIVE.byPid.get(String(p.id))||[]).find(x=>String(x.date).replace(/-/g,'')===ymd); if(e) line=liveLine(e);
        /* Dec 28: today's line comes from the live box score while the game is on (it's saved to the league afterwards) */
        if(!line && di===TODAY_I){ const pid=LIVE.pid.get(p.n), lv=(LIVE.E('livePlayerStats')||{})[pid]; if(lv && String(lv.dateStr)===ymd) line=liveLine(lv); } }
      else line=fakeLine(p,'w'+MU.week+'d'+di);
    }
    out.push({d:DAYN[di]+' '+d, o, ...(line||{}), up:!line, live:di===TODAY_I&&(gs()==='live'||!!(G&&G.live))});
  }
  return out;
}
/* Dec 29 (Dave): Winter Run FP and where it ranks among every player (ties share a rank) */
const winFp = p => p.win ?? p.fall ?? 0;
function winRank(p){ const v=winFp(p); if(!(v>0)) return '—'; const r=1+PL.filter(q=>winFp(q)>v).length; return ordinal(r).toUpperCase(); }
function boxTable(rows){
  if(!rows.length) return '<div class="bxnone">NO GAMES THIS WEEK</div>';
  return `<div class="bxw"><table class="glog bx"><tr><th>DATE</th><th>OPP</th>${BOX_COLS.map(([k,l,neg])=>`<th class="${neg?'neg':''}">${l}</th>`).join('')}<th class="fp">FP</th></tr>
    ${rows.map(r=>`<tr class="${r.up?'up':''} ${r.live?'lv':''}"><td>${r.d}</td><td>${r.o||''}</td>${BOX_COLS.map(([k,l,neg])=>`<td class="${neg?'neg':''}">${r.up?'':(r[k]??'')}</td>`).join('')}<td class="fp"><b>${r.up?'':(r.fp??'')}</b></td></tr>`).join('')}</table></div>`;
}
// Any portrait (img or card with data-pn) opens the lightbox, unless the tap is the game action there
document.addEventListener('click', e=>{
  // Dec 15: every player card opens the profile, except the Card page (its own Workbench) and the drag-and-drop roster stage
  const el=e.target.closest('[data-pn]'); if(!el || el.closest('[data-act],.stage [data-own],.ov,.pcard,.cl')) return;
  if(e.target.closest('[data-act],button')) return;   // Dec 23: a button inside the card (Duel SELECT) does its own job instead of opening the profile
  e.stopPropagation(); e.preventDefault(); openPlayer(el.dataset.pn);
}, true);

AFTER.fantasy = (prev => () => { prev && prev(); paintPix(); stageDrag(); })(AFTER.fantasy);
for(const k of ['home','wlc','duel']) AFTER[k] = (prev => () => { prev && prev(); paintPix(); })(AFTER[k]);

document.head.insertAdjacentHTML('beforeend', `<style>
/* ── 16-bit collectible cards ── */
.rc16{position:relative;aspect-ratio:5/7;border-radius:4px;padding:3px;background:#000;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  touch-action:pan-y;animation:wob 4.2s ease-in-out infinite;animation-delay:var(--d,0s);box-shadow:0 3px 0 #000,0 6px 10px rgba(0,0,0,.45);--fr:#b8702e;--fr2:#e8a35c}
.rc16.r-silver{--fr:#8d97ab;--fr2:#e4e9f2}.rc16.r-gold{--fr:#c9951a;--fr2:#ffe066}
.rc16.r-legend{--fr:#ff5fbf;--fr2:#7ef7ff}
.rc16 .rc-in{position:relative;height:100%;border-radius:2px;background:linear-gradient(180deg,var(--fr2),var(--fr));padding:3px;display:grid;grid-template-rows:auto 1fr auto;gap:2px;overflow:hidden;
  box-shadow:inset 0 0 0 1px rgba(0,0,0,.55),inset 2px 2px 0 rgba(255,255,255,.35)}
.rc16.r-legend .rc-in{background:linear-gradient(135deg,#ff5fbf,#ffd93d,#39ff6a,#4adfff,#b36bff,#ff5fbf);background-size:300% 300%;animation:holo 4s linear infinite}
.rc16 .rc-in::after{content:'';position:absolute;inset:-40%;background:linear-gradient(115deg,transparent 42%,rgba(255,255,255,.55) 50%,transparent 58%);transform:translateX(-120%);animation:glint 7s ease-in-out infinite;animation-delay:var(--d,0s);pointer-events:none}
.rc-top{display:flex;justify-content:center;align-items:center;gap:2px;background:#10162a;border:1px solid #000;padding:2px 3px;min-width:0}
.rc-top .nm{font-size:4.6px;letter-spacing:-.02em;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.rc-art .fpg{position:absolute;right:2px;top:2px;font-size:5px;color:#fff;background:#c4122f;border:1px solid #000;padding:1px 2px;box-shadow:1px 1px 0 #000}
.rc-art .fpn{position:absolute;right:2px;bottom:2px;font-size:4.5px;color:#1a1200;background:var(--gold);border:1px solid #000;padding:1px 2px}
.rc-art{position:relative;border:1px solid #000;background:var(--tc);overflow:hidden;min-height:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.rc-art img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;object-position:50% 8%}
.rc-art::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.28) 0 1px,transparent 1px 3px),radial-gradient(ellipse at 50% 45%,transparent 55%,rgba(0,0,0,.45));mix-blend-mode:multiply}
.rc-art>span{z-index:1}
.rc-art .pos{position:absolute;left:2px;bottom:2px;font-size:4.5px;background:#000;color:#fff;padding:1px 2px}
.rc-art .inj{position:absolute;left:2px;top:2px;font-size:4.5px;background:var(--gold);color:#1a1200;padding:1px 2px}.rc-art .inj.o{background:#ff3b5c;color:#fff}
.rc-art .plus{position:absolute;inset:0;display:grid;place-items:center;font-size:12px;color:rgba(255,255,255,.35)}
.rc-art .p1t{position:absolute;left:2px;top:2px;z-index:6;font-size:6px;color:#fff;background:#e94560;padding:2px 3px;border:1px solid #000;animation:blink .7s steps(2) infinite}
.rc-bot{display:flex;justify-content:space-between;align-items:center;gap:2px;background:#10162a;border:1px solid #000;padding:2px 3px;font-size:4.5px;min-width:0}
.rc-bot b{font-weight:normal;color:var(--green);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.rc-bot b.x{color:var(--t3)}.rc-bot b.o{color:#ff3b5c}
.rc-bot i{font-style:normal;white-space:nowrap}.rc-bot i.a{color:#ff9a1f}.rc-bot i.d{color:#4adfff}
.rc-art .fpg,.rc-art .pos,.rc-art .inj,.rc-art .irtag,.rc-art .fpn,.rc-art .lvg{display:none!important}
.rc16.held{transform:scale(.94)}
.rc16.idle .rc-bot b{color:var(--t3)}
.rc16.out .rc-bot b{color:#ff3b5c}
.rc16.empty{animation:none;background:transparent;box-shadow:none;border:2px dashed #3b4a66;padding:2px}.rc16.empty .rc-in{background:rgba(59,74,102,.15);box-shadow:none}
.rc16.empty .rc-in::after{display:none}.rc16.empty .rc-art{background:transparent;border:none;box-shadow:none}.rc16.empty .rc-bot{background:transparent;border:none;justify-content:center}.rc16.empty .rc-bot b{color:var(--t3)}
.rc16.irs{border-color:var(--violet)}
.rc-art .irtag{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-12deg);font-size:9px;color:#fff;background:var(--violet);border:2px solid #000;padding:2px 6px;box-shadow:2px 2px 0 #000}
.rc16.p1{box-shadow:0 0 0 3px #e94560,0 0 16px rgba(233,69,96,.7),0 3px 0 #000;transform:translateY(-3px)}
.rc16.lifted{opacity:.25;animation:none}
.rc16.over{outline:3px solid var(--gold);outline-offset:2px;animation:none;transform:scale(1.05)}
.rc-art img{-webkit-user-drag:none;user-select:none;-webkit-touch-callout:none}
.stage .rc16 img{-webkit-user-drag:none;user-drag:none}
.sg-lbl .injq{margin-left:8px;flex:none;width:24px;height:24px;border-radius:50%;border:2px solid #000;background:#fff;display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:0 2px 0 #000}
.sg-lbl .injq i,.injh .injx{display:block;width:12px;height:12px;background:linear-gradient(#e53e3e,#e53e3e) 50% 0/4px 100% no-repeat,linear-gradient(#e53e3e,#e53e3e) 0 50%/100% 4px no-repeat}
.injh h3{display:flex;align-items:center;justify-content:center;gap:8px}.injh .injx{width:14px;height:14px;background-color:#fff;border-radius:3px;box-shadow:0 0 0 3px #fff}
.injh .ihl{margin:22px 0 12px}.injh .ihr{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--edge)}
.injh .ihr span{color:#fff;font-size:6px;padding:3px 5px;border-radius:3px;min-width:40px;text-align:center}.injh .ihr em{flex:1;font-style:normal;font-size:6px;color:var(--t2);line-height:1.6}.injh .ihr em b{font-weight:normal;color:var(--t1)}
.injh .ihr i{font-style:normal;font-size:6px;color:var(--t3);white-space:nowrap}.injh .ihr i.y{color:var(--green)}
.injh .ihn b{font-weight:normal;font-size:7px;color:var(--blue)}.injh .ihn p{font-size:6px;line-height:1.8;color:var(--t2);margin:7px 0}.injh .ihn p b{font-size:6px;color:#e53e3e}
.rc16.ghost{position:fixed;z-index:80;pointer-events:none;animation:none;transform:rotate(-4deg) scale(1.12);box-shadow:0 0 0 2px var(--gold),0 18px 30px rgba(0,0,0,.6)}
.rc16.s6{aspect-ratio:auto;padding:0;background:transparent;box-shadow:none;border-radius:6px;display:flex;flex-direction:column;gap:2px}
.rc16.s6 .k.sm{margin-top:12%}
.rc16.s6 .s6c{position:relative}
.rc16.s6 .ft .r.x{color:#8a93a8!important}.rc16.s6 .ft .b.d{color:#ffd93d!important}
.rc16.s6.p1 .s6c{border-radius:6px;box-shadow:0 0 0 3px #e94560,0 0 16px rgba(233,69,96,.7)}.rc16.s6.p1{box-shadow:none}

.rc16.s6.onir .s6c{box-shadow:0 0 0 2px #a678ff;border-radius:6px}
.rc16.s6 .irtag6{position:absolute;right:3px;top:3px;z-index:60;font-size:6px;color:#fff;background:#7a3cff;padding:3px 5px;border:1px solid #000}

/* Dec 17: no season sticker on small cards */
.k.sm .emc{display:none!important}
/* Dec 16: small cards always use the standard name bar (team colour, white pixel name), whatever the rarity */
.rc16.s6 .k.sm .tb{background:linear-gradient(180deg,color-mix(in srgb,var(--tc) 80%,#fff) 0%,var(--tc) 45%,color-mix(in srgb,var(--tc) 70%,#000) 100%)!important;border-color:#111!important;color:#fff!important;text-shadow:.5cqw .5cqw 0 #000!important;-webkit-text-stroke:0!important;filter:none!important}
.rc16.s6 .ft .fpv{display:flex;align-items:baseline;gap:1.6cqw}.rc16.s6 .ft .fpv small{color:#999}
.rc16.big{width:116px;flex:none;animation:wob 4.2s ease-in-out infinite}
.rc16.big .rc-top .nm{font-size:7px!important}.rc16.big .fpg{font-size:8px}.rc16.big .fpn{font-size:6px}.rc16.big .rc-bot{font-size:6px}
@keyframes wob{}   /* Dec 17: no swaying anywhere */
@keyframes glint{0%,82%{transform:translateX(-120%)}92%,100%{transform:translateX(120%)}}
@keyframes holo{to{background-position:300% 0}}

/* ── Capcom-style select screen ── */
.stage{position:relative;border:3px solid #000;border-radius:12px;padding:10px 9px 12px;display:flex;flex-direction:column;gap:9px;overflow:hidden;
  background:linear-gradient(180deg,rgba(10,16,40,.2),rgba(2,6,18,.85)),repeating-linear-gradient(135deg,#14214a 0 14px,#101a3c 14px 28px);background-size:auto,40px 40px;animation:stripes 3s linear infinite;
  box-shadow:0 0 0 2px #4a9eff,0 0 26px rgba(74,158,255,.3),inset 0 0 40px rgba(0,0,0,.6)}
.stage::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 1px,transparent 1px 3px);pointer-events:none}
.stage>*{position:relative}
@keyframes stripes{to{background-position:0 0,40px 0}}
.sg-head{display:grid;grid-template-columns:30px 1fr 30px;align-items:center;gap:6px;text-align:center}
.sg-head .ar{height:30px;border:2px solid #000;border-radius:6px;background:#e94560;color:#fff;font-size:9px;cursor:pointer;box-shadow:0 3px 0 #7a1020}
.sg-t small{display:block;font-size:6px;color:#ffe066;letter-spacing:.14em;animation:blink 1.4s steps(2) infinite}
.sg-t b{display:block;font-weight:normal;font-size:10px;color:#fff;margin-top:5px;text-shadow:2px 2px 0 #e94560,-1px -1px 0 #4adfff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stage .dstrip.dmini button{padding:5px 0;font-size:5px}.stage .dstrip.dmini small{font-size:4px}
.autos{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.autos button{font-size:5.5px;padding:6px 4px;border-radius:8px;border:2px solid #000;background:var(--gold);color:#1a1200;cursor:pointer;box-shadow:0 3px 0 #000}
.autos button+button{background:var(--teal,#2ae8b8)}
.issues{display:flex;flex-direction:column;gap:5px}
.iss{font-size:6px;line-height:1.7;color:#ffd0d8;background:rgba(233,69,96,.14);border:1px solid #e94560;border-radius:6px;padding:6px 8px}
.okline.sm{padding:7px;font-size:6px}
.sg-hint{font-size:5.5px;color:var(--t3);text-align:center;letter-spacing:.06em;margin:2px 0 6px}
.sg-lbl{display:flex;justify-content:space-between;align-items:center;font-size:6px;color:var(--green)}.sg-lbl>span:last-child:not(:first-child):not(.fpt),.sg-lbl>span+span:not(.fpt){color:var(--t3);font-size:5px}.sg-lbl>span+span:has(+.injq){margin-left:auto}
.cgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px 8px}
.stage.ro .rc16{cursor:pointer}
/* lightbox */
.pbox .pb-top{display:flex;gap:14px;align-items:center}
.pbox .pb-id{min-width:0}.pbox .pb-id small{font-size:5.5px;color:var(--c)}.pbox h3{margin:6px 0;font-size:10px;line-height:1.5}
.pbox .pb-id p{margin:0;font-size:6.5px;color:var(--t2);line-height:1.8}.pbox .tdg.tdlive{color:#ff5f7a!important}.tdg{color:var(--green)!important}
.pstats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:12px 0 4px}
.pstats div{text-align:center;font-size:5px;color:var(--t3);border:2px solid var(--edge);border-radius:6px;padding:7px 2px;background:#0a1020}
.pstats b{display:block;font-weight:normal;font-size:11px;color:var(--gold);margin-bottom:4px}
.pbox .cap{font-size:6px;color:var(--orange);margin:10px 0 6px;letter-spacing:.08em}
.sched7{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}
.sd{text-align:center;border:1px solid var(--edge);border-radius:4px;padding:5px 1px;font-size:4.5px;color:var(--t2);background:#0a1020;min-width:0}
.sd b{display:block;font-weight:normal;font-size:5px;color:var(--t3);margin-bottom:3px}.sd span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd i{display:block;font-style:normal;color:var(--gold);font-size:6px;margin-top:3px;min-height:6px}
.sd.tdy{border-color:var(--gold)}.sd.off{opacity:.45}
.bxw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 -4px}.bxnone{font-size:5.5px;color:var(--t3);padding:6px 0}
.glog.bx{font-size:5px;min-width:350px;table-layout:fixed}.glog.bx th:nth-child(3),.glog.bx td:nth-child(3),.glog.bx th:nth-child(4),.glog.bx td:nth-child(4),.glog.bx th:nth-child(5),.glog.bx td:nth-child(5){width:36px}
.pstats.p3{grid-template-columns:repeat(3,1fr)!important}.pstats.p3>div{text-align:center}
.pbox .pb-id h3{padding-right:46px;line-height:1.45;text-wrap:balance;overflow-wrap:normal}   /* Dec 29: long names wrap clear of the X */.glog.bx th:first-child,.glog.bx td:first-child{width:62px}.glog.bx th:nth-child(2),.glog.bx td:nth-child(2){width:26px}.glog.bx th,.glog.bx td{padding:5px 2px;white-space:nowrap}.glog.bx .neg{color:#ff8fa0}.glog.bx th.neg{color:#c06070}.glog.bx tr.up td{color:var(--t3)}.glog.bx tr.lv td:first-child{color:var(--gold)}.glog.bx td:nth-child(2){text-align:left}.glog.bx th:nth-child(2){text-align:left}
.glog{width:100%;border-collapse:collapse;font-size:6px}.glog th{font-weight:normal;color:var(--t3);font-size:5px;text-align:right;padding:3px}
.glog td{text-align:right;padding:5px 3px;border-top:1px solid var(--edge)}.glog td:first-child,.glog th:first-child{text-align:left;color:var(--t3)}.glog b{font-weight:normal;color:var(--gold)}
.chg{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.chg span{font-size:6px;padding:5px 7px;border-radius:5px;background:rgba(57,255,106,.1);border:1px solid var(--green);color:var(--green)}
.sheet .lk{font-size:6px;color:var(--t3)}.sheet .iss{margin-top:6px}
.wkrows{display:flex;flex-direction:column;gap:4px;margin-top:8px}
.wkrow{display:grid;grid-template-columns:34px 1fr 14px;gap:8px;align-items:center;font-size:6.5px;padding:7px 8px;border-radius:6px;background:#0a1020;border:1px solid var(--edge)}
.wkrow b{font-weight:normal;color:var(--gold)}.wkrow i{font-style:normal;color:var(--green)}.wkrow.warn i{color:#ff3b5c}.wkrow.warn span{color:#ffd0d8}
.pbx{position:sticky;top:0;float:right;z-index:5;width:34px;height:34px;margin:-6px -4px 0 8px;border-radius:50%;border:2px solid #000;background:#e94560;color:#fff;font-size:12px;cursor:pointer;box-shadow:0 3px 0 #7a1020}
@media (prefers-reduced-motion: reduce){ .rc16,.stage,.rc16 .rc-in::after{animation:none!important} }
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* Nov 20 · roster cards */
.rc-bot i.d,.fpt button.on.day{color:#ffd93d}
.fpt button.on.day{background:#ffd93d!important;color:#1a1200!important}
.rc-art .injb{position:absolute;left:-12%;right:-12%;top:50%;z-index:5;transform:translateY(-50%) rotate(-14deg);text-align:center;font-size:6px;letter-spacing:.06em;color:#1a1200;background:repeating-linear-gradient(45deg,#ffd93d 0 6px,#f5b400 6px 12px);border-top:1px solid #000;border-bottom:1px solid #000;padding:2px 0;text-shadow:none;box-shadow:0 2px 0 rgba(0,0,0,.4)}
.rc-art .injb.o{color:#fff;background:repeating-linear-gradient(45deg,#ff3b5c 0 6px,#c4122f 6px 12px);text-shadow:1px 1px 0 #000}
.rc16.ghost{transition:none}
.stage .rc-bot{padding:2px 2px;gap:3px}.stage .rc-bot b.gm{overflow:visible;text-overflow:clip}.stage .rc-bot i{flex:none}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* ── small-card add-ons (simple versions of the big card's) ── */
.rc16:not(.empty){--fr:#8d97ab;--fr2:#e4e9f2}
.rc16 .rc-in::after{display:none}
.rc16.u-shine .rc-in::after{display:block}
.rc16.u-gold .rc-in{background:linear-gradient(125deg,#7a5200,#d9a520 22%,#fff2b0 34%,#c8901a 48%,#f5d061 66%,#fff8d6 76%,#b07a10 90%);background-size:260% 260%;animation:holo 5s linear infinite}
.rc16.u-holo .rc-top{background:linear-gradient(90deg,#ff5fbf,#ffd93d,#39ff6a,#4adfff,#b36bff,#ff5fbf);background-size:300% 100%;animation:holo 4s linear infinite}
.rc16.u-holo .rc-top .nm{color:#000;text-shadow:0 0 2px rgba(255,255,255,.7)}
.rc16.u-jersey .rc-art::before{content:'';position:absolute;left:0;right:0;bottom:0;height:26%;z-index:2;pointer-events:none;mix-blend-mode:color-dodge;opacity:.55;background:linear-gradient(100deg,transparent,color-mix(in srgb,var(--tc) 60%,#fff),#fff,var(--tc),transparent);background-size:300% 100%;animation:holo 3.5s linear infinite}
.rc16 .rc-art .stz{display:none}
.rc16.u-stars .rc-art .stz{display:block;position:absolute;inset:0;z-index:3;pointer-events:none;font-style:normal;
  background:radial-gradient(circle,#fff 0 .8px,transparent 1.3px) 2px 3px/13px 15px,radial-gradient(circle,#ffe9a0 0 1px,transparent 1.5px) 7px 9px/17px 19px;
  -webkit-mask:radial-gradient(ellipse 36% 42% at 50% 55%,transparent 70%,#000 100%);mask:radial-gradient(ellipse 36% 42% at 50% 55%,transparent 70%,#000 100%);animation:twk 2.4s ease-in-out infinite}
.cw>.rc16{width:100%;height:100%}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* ── fanned roster rows: 5 per row, each card tucked under the next; FP/time kept clear of the overlap ── */
.cgrid.fan{display:flex!important;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:12px 0!important;padding:4px 0 2px}
.cgrid.fan>.rc16{flex:0 0 21%;max-width:21%;margin-right:-2.5%;transform-origin:50% 120%}
.cgrid.fan.act5>.rc16:nth-child(5n),.cgrid.fan>.rc16:last-child{margin-right:0}
.cgrid.fan>.rc16:nth-child(5n+1){transform:rotate(-3deg)}.cgrid.fan>.rc16:nth-child(5n+2){transform:rotate(-1.5deg) translateY(-2px)}
.cgrid.fan>.rc16:nth-child(5n+3){transform:translateY(-3px)}.cgrid.fan>.rc16:nth-child(5n+4){transform:rotate(1.5deg) translateY(-2px)}.cgrid.fan>.rc16:nth-child(5n){transform:rotate(3deg)}
.cgrid.fan>.rc16:not(:nth-child(5n)):not(:last-child) .rc-bot{padding-right:9%}
.cgrid.fan>.rc16:not(:nth-child(5n)):not(:last-child) .rc-top{padding-right:12%}
.cgrid.fan>.rc16.lifted,.cgrid.fan>.rc16.over{z-index:20}
.cgrid.fan .rc-bot{font-size:3.9px;letter-spacing:-.04em;padding-left:2px;padding-right:2px}
.cgrid.fan .rc-bot b.gm{overflow:hidden!important}
/* IR card: violet frame, IR ribbon */
.rc16.onir .rc-in{background:linear-gradient(160deg,#c9a2ff,#7a3cff)!important}
.rc16 .rc-art .irtag{display:block!important;position:absolute;right:2px;top:2px;z-index:6;font-size:6px;color:#fff;background:#7a3cff;padding:3px 5px;border:1px solid #000;box-shadow:1px 1px 0 #000}
/* player pop-up: line-up moves sit at the top */
.pb-acts{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 2px}
.pb-acts button{font:inherit;font-size:6px;padding:7px 10px;border-radius:6px;border:2px solid var(--green);background:rgba(57,255,106,.1);color:var(--green);cursor:pointer}
.pb-acts button.dr{border-color:#ff3b5c;color:#ff6b84;background:rgba(255,59,92,.12)}.pb-acts button.sc{border-color:#ffd93d;color:#ffd93d;background:rgba(255,217,61,.12)}
.dask-b{display:flex;gap:8px;margin-top:12px}.dask-b button{flex:1;font:inherit;font-size:8px;padding:12px 8px;border-radius:8px;cursor:pointer;border:2px solid}
.dask-b .y{border-color:var(--green);color:var(--green);background:rgba(57,255,106,.12)}.dask-b .n{border-color:#ff3b5c;color:#ff6b84;background:rgba(255,59,92,.12)}
.pb-acts button.ir{border-color:#a678ff;color:#c9a2ff;background:rgba(122,60,255,.14)}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>.rc-bot i small{font-size:.68em;margin-left:1px;opacity:.9}</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* IR: its own dashed tray at the end of the bench row, card laid in at an angle (Dan's pick, option 4) */
.cgrid.fan.bn{justify-content:flex-start}
.cgrid.fan>.irtray{flex:0 0 24%;max-width:24%;margin-left:auto;position:relative;padding:8px 5px 6px;border:2px dashed #7a3cff;border-radius:8px;background:rgba(122,60,255,.1);align-self:center}
.cgrid.fan>.irtray>span{position:absolute;top:-8px;left:50%;transform:translateX(-50%);z-index:3;font-size:6px;color:#fff;background:#7a3cff;padding:2px 6px;border:1px solid #000}
.cgrid.fan>.irtray>.rc16{width:100%;max-width:none;margin:0;transform:none}
/* Dec 8: empty slots (active, bench, IR) sit straight, no slant; their text too */
.cgrid.fan>.rc16.empty,.cgrid.fan>.irtray>.rc16.empty{animation:none!important}
/* Dec 17 PM: an open slot is exactly the size, position and tilt of the card that would sit there (same box as a small SIX card) */
.rc16.empty{aspect-ratio:auto!important;padding:0!important;border:0!important;background:transparent!important;display:flex;flex-direction:column}
.rc16.empty .rc-in{position:relative;aspect-ratio:5/7;margin-top:12%;border:2px dashed #3b4a66;border-radius:6px;background:rgba(59,74,102,.15)!important;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:6%}
.rc16.empty.irs .rc-in{border:2px solid rgba(122,60,255,.45);background:rgba(122,60,255,.14)!important}
.rc16.empty .rc-art{flex:0 0 auto;height:auto!important;display:grid;place-items:center}.rc16.empty .rc-bot{flex:0 0 auto;height:auto!important;padding:0!important}
.rc16.empty .plus{font-size:12px;color:var(--t3)}.rc16.empty .rc-bot b{font-size:5px}
.rc16.empty .plus,.rc16.empty .rc-bot b{transform:none!important}
.cgrid.fan>.rc16:nth-last-child(2){margin-right:0}
</style>`);

document.head.insertAdjacentHTML('beforeend',`<style>
/* ═══ small card, SNK vs. Capcom style (Base Card Lab) ═══ */
.rc16.sk{container-type:inline-size;padding:0;background:none;border-radius:0;box-shadow:none;overflow:visible}
.rc16.sk .rc-in{display:block;padding:0;height:100%;border-radius:2.5cqw;overflow:visible;background:#f6f3ea;box-shadow:0 0 0 .7cqw #1a1a1a,.8cqw 1.4cqw 0 rgba(0,0,0,.35),0 3cqw 5cqw rgba(0,0,0,.4)}
.rc16.sk .rc-in::after{display:none!important}
/* SHINE add-on (Dec 7): a clean light streak passes across the background only, behind the player, crossing the whole window */
.rc16.sk.u-shine.cut .rc-art::after{display:block;content:'';position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;
  background:linear-gradient(115deg,transparent 41%,rgba(255,255,255,.25) 46%,rgba(255,255,255,.75) 50%,rgba(255,255,255,.25) 54%,transparent 59%) 160% 0/320% 100% no-repeat;animation:skg2 7s ease-in-out infinite;animation-delay:var(--d,0s)}
@keyframes skg2{0%,70%{background-position:160% 0}100%{background-position:-60% 0}}
@keyframes skg{0%,70%{background-position:160% 0}100%{background-position:-60% 0}}
/* art window: team colour + halftone; the old square portrait shows only when there's no cut-out */
.rc16.sk .rc-art{position:absolute;left:4.5%;right:4.5%;top:4.5%;height:58%;border:1.4cqw solid #111;border-bottom:0;box-shadow:none;
  background:radial-gradient(circle,rgba(255,255,255,.18) 0 .9cqw,transparent 1cqw) 0 0/4.5cqw 4.5cqw,linear-gradient(170deg,color-mix(in srgb,var(--tc) 60%,#fff),var(--tc) 55%,color-mix(in srgb,var(--tc) 40%,#000))}
.rc16.sk.cut .rc-art>img{display:none}
.rc16.sk.cut .rc-art::after{display:none}
/* the player: head over the top, shoulders cut at the inside of the border */
.rc16.sk .pop{position:absolute;left:4.5%;right:4.5%;bottom:33.5%;height:96%;z-index:2;pointer-events:none;
  clip-path:polygon(-30% -60%,130% -60%,130% 35.4%,calc(100% - 1.4cqw) 35.4%,calc(100% - 1.4cqw) 95.3%,1.4cqw 95.3%,1.4cqw 35.4%,-30% 35.4%)}
.rc16.sk .pop img{position:absolute;left:calc(-6% + var(--hx,0%))!important;width:112%!important;height:auto!important;top:auto!important;right:auto!important;bottom:0!important;object-fit:fill!important;border:0!important;border-radius:0!important;max-width:none!important;image-rendering:pixelated;filter:drop-shadow(1.2cqw 0 0 #111) drop-shadow(-1.2cqw 0 0 #111) drop-shadow(0 -1.2cqw 0 #111) drop-shadow(1cqw 1.6cqw 0 rgba(0,0,0,.35))}
.rc16.sk .pop .crt{position:absolute;left:calc(-6% + var(--hx,0%));width:112%;bottom:0;aspect-ratio:1;background:repeating-linear-gradient(0deg,rgba(0,0,0,.13) 0 1px,transparent 1px 3px);-webkit-mask:var(--cutm) 0 0/100% 100%;mask:var(--cutm) 0 0/100% 100%}
.rc16.sk:not(.cut) .pop{display:none}
/* name bar */
.rc16.sk .rc-top{--tc:var(--nmc);position:absolute;left:4.5%;right:4.5%;top:62%;height:12%;z-index:3;border-left:1.4cqw solid #111!important;border-right:1.4cqw solid #111!important;background:linear-gradient(180deg,color-mix(in srgb,var(--tc) 80%,#fff) 0%,var(--tc) 45%,color-mix(in srgb,var(--tc) 70%,#000) 100%);border:0;padding:0 5%;justify-content:flex-start}
.rc16.sk .rc-top .nm{color:#fff;text-shadow:.5cqw .5cqw 0 #000;letter-spacing:-.02em;overflow:visible;text-overflow:clip}
/* info box: TIP / FP rows */
.rc16.sk .rc-bot{position:absolute;left:4.5%;right:4.5%;top:74%;bottom:4.5%;z-index:3;display:grid;grid-template-rows:1fr 1fr;gap:0;padding:0 6%!important;background:#111;border:1.4cqw solid #111;border-top:.5cqw solid #333;font-size:7.5cqw;letter-spacing:0}
.rc16.sk .rc-bot>div{display:flex;align-items:center;gap:3%;min-width:0;color:#fff;white-space:nowrap}
.rc16.sk .rc-bot .r2{border-top:.5cqw solid #2c2c2c}
.rc16.sk .rc-bot b{margin-right:.7em;color:#ff4d5a;font-size:.92em;overflow:visible}.rc16.sk .rc-bot b.x{color:#777}
.rc16.sk .rc-bot>div>span{margin-left:auto}
.rc16.sk .rc-bot i.fp{color:#3cc4ff;font-size:.92em;margin-right:.45em}
.rc16.sk .rc-bot small{font-size:.62em;color:#999;margin-left:1%}
.rc16.sk .rc-art .injb{position:absolute;z-index:5;top:auto;bottom:4%;left:4%}
/* states */
/* the tape replaces the grey-out (Dec 15) */
.iribw{position:absolute;inset:0;overflow:hidden;border-radius:inherit;z-index:90;transform:translateZ(8px);pointer-events:none;container-type:size}
/* centre the band on the top-right corner, turn it 45°, then slide it in along its normal: it crosses the corner 24% of the card's width in */
.itape{position:absolute;left:auto;right:0;top:0;bottom:auto;width:100%;z-index:90;transform:translate(50%,-50%) rotate(45deg) translateY(24cqw);display:flex;justify-content:center;padding:.4em 0 .32em;font-size:max(5px,7.5cqw);border-top:1px solid #000;border-bottom:1px solid #000;box-shadow:0 3px 6px rgba(0,0,0,.55);pointer-events:none;font-family:'Press Start 2P',monospace;line-height:1}
.itape i{font-style:normal;letter-spacing:.04em}.itape.lng i{font-size:.8em;letter-spacing:0}
.itape.t-out{background:#ff3b5c;color:#fff;text-shadow:1px 1px 0 #7a0a1c}.itape.t-dbt{background:#ff8a1f;color:#1a0a00}.itape.t-q{background:#ffd93d;color:#1a1400}.itape.t-prb{background:#39d98a;color:#00210f}
/* Dec 21 (Dave): the injury tag is a tab on the card's top-left edge, above the border, tucked BEHIND the portrait
   (z 1 < the cut-out's 8), so it never covers a face. Replaces the corner ribbon. */
.k .iribw{inset:auto;left:7%;top:0;overflow:visible;z-index:1;transform:translateY(-100%);container-type:normal;border-radius:0}
.k .iribw .itape{position:static;transform:none;width:auto;display:inline-block;padding:.55em .8em .4em;font-size:max(5px,5.6cqw);border:2px solid #000;border-bottom:0;border-radius:.5em .5em 0 0;box-shadow:none;line-height:1}
.k .iribw .itape.lng i{font-size:1em}
.injrep{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin:10px 0 0;padding:8px 10px;border:2px solid #ff3b5c;border-radius:8px;background:#ff3b5c14}
.injrep.t-dbt{border-color:#ff8a1f;background:#ff8a1f14}.injrep.t-q{border-color:#ffd93d;background:#ffd93d12}.injrep.t-prb{border-color:#39d98a;background:#39d98a12}
.injrep .ir-l,.injrep .ir-rt{display:flex;flex-direction:column;gap:6px;font-size:6px;line-height:1.5;letter-spacing:.04em;min-width:0}
.injrep .ir-l span{color:var(--t3)}.injrep b{font-weight:normal;color:#fff;font-size:7px}.injrep .ir-rt{align-items:flex-end;text-align:right}
.injrep .ir-db{font:inherit;font-size:6px;color:#7fd4ff;background:none;border:0;padding:0;cursor:pointer;letter-spacing:.04em}
.pbox .ir-note{margin:10px 0 2px;padding:9px 11px;border-radius:8px;background:#ffffff0a;font-size:6.5px;line-height:2;color:var(--t1,#dfe6ff)}
.pbox .pb-top{align-items:flex-start!important}.pbox .pb-id{padding-top:6px}
.pbox .pb-top:has(.injrep){align-items:stretch!important}.pbox .pb-top:has(.injrep) .pb-id{display:flex;flex-direction:column}
.pbox .pb-id .injrep{flex:1;flex-direction:column;justify-content:center;align-items:flex-start;gap:10px}
.injrep .ir-ln{font-size:6.5px;line-height:1.6;color:#fff;letter-spacing:.04em}.injrep .ir-ln b{font-weight:normal;color:#fff;font-size:6.5px;text-shadow:.6px 0 0 currentColor}.injrep .ir-ln span{color:var(--t1,#dfe6ff);font-weight:normal}
.injrep .ir-db{font-size:6.5px}
.kc6 .itape{border-width:2px}.kduel .kc6 .itape,.evc .kc6 .itape{border-width:1px}
/* (Dec 7: players with no game that day are no longer greyed; only OUT players are) */
.rc16.sk.idle .rc-bot b{color:#999}
.rc16.sk.p1 .rc-in{box-shadow:0 0 0 .9cqw #e94560,0 0 16px rgba(233,69,96,.7)}
.rc16.sk.over .rc-in{box-shadow:0 0 0 1.2cqw var(--gold)}
/* add-ons on the sticker */
.rc16.sk:not(.empty){--fr:#f6f3ea;--fr2:#f6f3ea}
.rc16.sk.u-gold .rc-in{background:linear-gradient(125deg,#b07a10,#e9c25a 22%,#fff2b0 34%,#d9a520 48%,#f5d061 66%,#fff8d6 76%,#c8901a 90%);background-size:260% 260%}
.rc16.sk.u-holo .rc-top .nm{color:#000;text-shadow:0 0 2px rgba(255,255,255,.8)}
.rc16.sk.u-holo .rc-top{background:linear-gradient(90deg,#ff5fbf,#ffd93d,#39ff6a,#4adfff,#b36bff,#ff5fbf);background-size:300% 100%}
/* Dec 9 (v2): small cards. Border + name bar drift slowly and never stop, built from repeating gradients that are shifted by
   exactly one period per loop, so there is no visible jump. The Shine streak alone fires every 4s. */
.rc16.sk.u-gold .rc-in{background:repeating-linear-gradient(135deg,#b07a10 0,#e9c25a 12px,#fff2b0 20px,#d9a520 30px,#f5d061 42px,#fff8d6 50px,#c8901a 60px,#b07a10 70px);background-size:98.99px 98.99px;background-repeat:repeat;animation:skgold 9s linear infinite}
@keyframes skgold{from{background-position:0 0}to{background-position:98.99px 0}}
.rc16.sk.u-holo .rc-top{background:linear-gradient(90deg,#ff5fbf,#ffd93d,#39ff6a,#4adfff,#b36bff,#ff5fbf);background-size:120px 100%;background-repeat:repeat-x;animation:skholo 7s linear infinite}
@keyframes skholo{from{background-position:0 0}to{background-position:120px 0}}
.rc16.sk.u-shine.cut .rc-art::after{animation-duration:4s}
.rc16.sk.u-jersey .rc-art::before{animation:none;height:38%;opacity:.32;background:linear-gradient(0deg,color-mix(in srgb,var(--tc) 55%,#fff),transparent)}
.rc16.sk.onir .rc-in{background:linear-gradient(160deg,#e6d6ff,#b48cff)!important}
.rc16.sk.big{width:116px}
.rc16.sk.big .rc-top .nm{font-size:inherit}
/* rows need headroom for the heads */
.cgrid.fan{gap:30px 0!important;padding-top:22px!important}
.cgrid.fan>.rc16.sk .rc-bot,.cgrid.fan>.rc16.sk .rc-top{padding-right:6%!important}
.cgrid.fan .rc16.sk .rc-bot{font-size:7.5cqw;letter-spacing:-.02em}
.cgrid:not(.fan){row-gap:30px}
.tgrid,.qgrid{row-gap:24px!important;padding-top:14px}
/* Dec 16: SIX small cards: leave room for the head that pops out of the top, so a row never covers the FP strip of the row above */
.cw:has(>.rc16.s6){aspect-ratio:auto!important}
/* Dec 17: old portrait-box rules (.tt/.qt/.ct/.lc/.selp .ph img{height:100%;object-fit:cover}) were stretching the cut-out inside SIX cards and cropping wide heads at the sides (Bane) */
.ph .k .pl img,.ph .k .pl .crt{height:auto!important;object-fit:fill!important;object-position:50% 50%!important}
/* Dec 17: in the 3-across grids (Waivers, Trades…) small cards stay small on wide screens, and the page leaves headroom so heads aren't cut */
.tgrid .cw:has(>.rc16.s6),.qgrid .cw:has(>.rc16.s6){max-width:108px;margin-left:auto;margin-right:auto}.wpage:has(.rc16.s6){padding-top:16px!important;padding-left:14px!important;padding-right:14px!important}
.tgrid .rc16.s6 .k.sm,.qgrid .rc16.s6 .k.sm{margin-top:20%}.tgrid:has(.rc16.s6),.qgrid:has(.rc16.s6){row-gap:8px!important;padding-top:2px}.wpage{padding-bottom:10px!important}
.cw>.rc16.sk{height:auto!important;aspect-ratio:5/7}
.ct .ph.cw{margin-top:22%}
</style>`);

document.head.insertAdjacentHTML('beforeend','<style>.pb-acts button.off,.pb-acts button:disabled{opacity:.45;filter:grayscale(1);cursor:not-allowed;border-color:#5a6478!important;color:#8a97b5!important}</style>');
