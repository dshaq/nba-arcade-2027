/* ── PACK OPENING (Dec 9) ───────────────────────────────────────────────────
   RULE (Dave, Dec 9): Card Studio is the source of truth for packs. Whatever pack design, ripping/opening flow and
   reveal Dave settles on in Card Studio gets mirrored here AND anywhere else a pack is opened. This file is that one place.
   Pack Lab's SIGNATURE flow is now the real Cards pack opening (replaces the old foil + Baller pack):
   OPEN → spin the ring and pick a pack → swipe across the top to cut it → cards rise out and the wrapper drops
   → tap/swipe through them (hits glow, shake and burst) → results → cards fly into your collection.
   The pull itself is the NEXT one (pullPack + keep from collect.js); the cards are the real NEXT cards.
   Pack art: the one-colour pixel dither designs; the ring mixes all four colours. */
(function(){
let st=null, RUN=0;
const pfSnd=()=>false;   // Dec 10: sounds are off for now
const RUN_WORD=()=>(S.run==='winter'?'WINTER':'FALL');
const RUN_TXT=()=>`${RUN_WORD()} RUN '27`;
const pfColl=()=> (typeof met==='function') ? PL.filter(p=>p.n && met(p.n)).length : 0;
let AC=null;
function tone(f,{t=0,d=.08,type='square',v=.05,f2=null}={}){ if(!pfSnd()) return; try{ AC ||= new (window.AudioContext||window.webkitAudioContext)(); const T=AC.currentTime+t, o=AC.createOscillator(), g=AC.createGain(); o.type=type; o.frequency.setValueAtTime(f,T); if(f2) o.frequency.exponentialRampToValueAtTime(f2,T+d); g.gain.setValueAtTime(v,T); g.gain.exponentialRampToValueAtTime(.0001,T+d); o.connect(g); g.connect(AC.destination); o.start(T); o.stop(T+d+.02); }catch(e){} }
function noise(d=.3,f=800,f2=5000,v=.2){ if(!pfSnd()) return; try{ AC ||= new (window.AudioContext||window.webkitAudioContext)(); const T=AC.currentTime, b=AC.createBuffer(1,AC.sampleRate*d,AC.sampleRate), x=b.getChannelData(0); for(let i=0;i<x.length;i++) x[i]=Math.random()*2-1;
  const s=AC.createBufferSource(); s.buffer=b; const fl=AC.createBiquadFilter(); fl.type='bandpass'; fl.frequency.setValueAtTime(f,T); fl.frequency.exponentialRampToValueAtTime(f2,T+d); const g=AC.createGain(); g.gain.setValueAtTime(v,T); g.gain.exponentialRampToValueAtTime(.0001,T+d); s.connect(fl); fl.connect(g); g.connect(AC.destination); s.start(T); }catch(e){} }
const S_={ tick:()=>tone(1760,{d:.012,v:.03}), rip:()=>noise(.35), click:()=>{ tone(300,{d:.04,v:.08,type:'triangle'}); tone(180,{t:.05,d:.05,v:.08,type:'triangle'}); },
  drop:()=>{ tone(500,{f2:120,d:.35,type:'triangle',v:.12}); }, crack:()=>noise(.08,1500,3000,.3), pop:()=>{ noise(.3,500,4000,.15); [1047,1319,1568,2093].forEach((f,i)=>tone(f,{t:.15+i*.04,d:.4,type:'sine',v:.05})); },
  flip:()=>tone(500,{f2:1000,d:.06,type:'triangle',v:.1}), base:()=>tone(880,{d:.06,v:.04}), hit:()=>{ [784,1047,1319].forEach((f,i)=>tone(f,{t:i*.07,d:.2,v:.05})); tone(1568,{t:.22,d:.5,type:'triangle',v:.08}); },
  star:()=>{ [523,659,784,1047,1319,1568,2093].forEach((f,i)=>tone(f,{t:i*.045,d:.3,v:.05})); }, boot:()=>{ tone(1047,{d:.08}); tone(2093,{t:.09,d:.5}); }, insert:()=>{ tone(200,{f2:90,d:.15,type:'triangle',v:.12}); tone(1200,{t:.18,d:.04,v:.04}); } };

const el=(h)=>{ const d=document.createElement('div'); d.innerHTML=h.trim(); return d.firstChild; };
const hint=t=>{ st.querySelector('.q-hint')?.remove(); if(t) st.appendChild(el(`<div class="q-hint">${t}</div>`)); };
const flash=()=>{ const f=st.querySelector('.q-flash')||st.appendChild(el('<div class="q-flash"></div>')); f.classList.remove('q-go'); void f.offsetWidth; f.classList.add('q-go'); };
function burst(c,n=24){ const b=el('<div class="q-burst"></div>'); for(let i=0;i<n;i++){ const a=Math.random()*6.28, r=80+Math.random()*140; b.appendChild(el(`<i style="--c:${c};--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px"></i>`)); } st.appendChild(b); setTimeout(()=>b.remove(),1000); }

const DESIGNS={
  green:{name:'GREEN DITHER',dither:['#06140b','#1d4a2a','#4c9a4f','#b9ec8f']},
  amber:{name:'AMBER DITHER',dither:['#1a0a02','#6b2c06','#d9701c','#ffd08a']},
  blue:{name:'BLUE DITHER',dither:['#030a1f','#14306e','#3b78d8','#a9d4ff']},
  winter:{name:'WINTER ICE',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1},   // Dec 10: the standard Winter Run pack (blue, lighter and icier, ball turned 90°)
  /* Dec 15 · "special" packs for later rewards: Winter blue stays, the trim and lettering change (gold, silver, white…) */
  wgold:{name:'WINTER · GOLD',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1,lt:'linear-gradient(180deg,#fff6c2,#ffd93d 45%,#b8860b)',tint:'#d9a520',rule:'#ffd93d'},
  wsilver:{name:'WINTER · SILVER',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1,lt:'linear-gradient(180deg,#ffffff,#cfd6e2 45%,#7d8799)',tint:'#a7b0c0',rule:'#cfd6e2'},
  wwhite:{name:'WHITE · BLUE INK',dither:['#3f86c9','#a9d4ff','#e8f4ff','#ffffff'],rot:1,lt:'linear-gradient(180deg,#2b5bd2,#14306e)',sub:'#14306e',tint:'#ffffff',rule:'#14306e',shadow:'rgba(255,255,255,.6)'},
  wwgold:{name:'WHITE · GOLD',dither:['#7aa9d6','#cfe6fb','#f2f8ff','#ffffff'],rot:1,lt:'linear-gradient(180deg,#e7b52c,#a0700a)',sub:'#a0700a',tint:'#f5d061',rule:'#d9a520',shadow:'rgba(255,255,255,.6)'},
  wnavy:{name:'MIDNIGHT · GOLD',dither:['#020817','#0b2350','#1f5fae','#7fc1f2'],rot:1,lt:'linear-gradient(180deg,#fff6c2,#ffd93d 45%,#b8860b)',tint:'#1d2f5c',rule:'#ffd93d'},
  wplat:{name:'WINTER · PLATINUM',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1,lt:'linear-gradient(100deg,#ffffff,#dfe7f3 30%,#ffffff 50%,#b9c4d6 70%,#ffffff)',tint:'#e6ecf5',rule:'#ffffff',foil:1},
  purple:{name:'PURPLE DITHER',dither:['#0e0420','#3d1670','#8c4fd6','#e0c2ff']},
  classic:{name:'CLASSIC FOIL'}};
/* one-colour pixel art: a dithered glow coming off a pixel basketball in the middle, 4 shades only */
const _dart={};
function ditherArt(pal,rot){ const key=pal.join()+(rot?'r':''); if(_dart[key]) return _dart[key];
  const W=48,H=72,cx=24,cy=39,R=11, B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
  const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d');
  const pick=(v,x,y)=>{ const f=Math.max(0,Math.min(.999,v))*3, i=Math.floor(f); return pal[Math.min(3,i+((f-i)>B[(y&3)*4+(x&3)]?1:0))]; };
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const dx=x+.5-cx, dy=y+.5-cy, d=Math.hypot(dx,dy); let col;
    if(d<=R){ // the ball: lit from the top left, dark outline and seams
      const [ax,ay]=rot?[dy,dx]:[dx,dy], side=R*.42+R*.5*(ay/R)**2, seam=Math.abs(dx)<.6||Math.abs(dy)<.6||Math.abs(Math.abs(ax)-side)<.6;
      if(d>R-1.1||seam) col=pal[0]; else col=pick(1.3-((dx+dy*1.1)/R+1)*.3-(d/R)**3*.2,x,y); }
    else { const v=.85-Math.min(1,(d-R)/34)*1.0+.07*Math.sin((d-R)*.75)-(d-R<2.2?.5:d-R<4?.22:0); col=pick(Math.max(0,v),x,y); }
    g.fillStyle=col; g.fillRect(x,y,1,1); }
  // a few pixel sparkles in the lightest shade
  g.fillStyle=pal[3]; [[8,14],[39,20],[11,58],[37,62],[42,47]].forEach(([x,y])=>{ g.fillRect(x,y,1,1); g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); });
  return _dart[key]=c.toDataURL(); }
let DES='winter'; const RING_DES=['green','amber','blue','purple'];
function packEl(w,des=DES){ const D=DESIGNS[des]||DESIGNS.classic, art=D.dither?`<div class="q-art a-dither" style="background-image:url(${ditherArt(D.dither,D.rot)})"></div><div class="q-wr"></div><i class="q-tb2"></i>`:D.p?`<div class="q-art a-${des}" style="--c1:${D.c1};--c2:${D.c2}">${D.p.map(([n,t],i)=>`<img class="p${i+1} ${D.p.length>1?'duo':''}" src="${pcut(t,n)}" alt="" onerror="this.remove()">`).join('')}</div><div class="q-wr"></div>`:'';
  const pk=_packEl(w); pk.classList.add('d-'+des); if(D.dither){ pk.classList.add('q-dith'); pk.style.setProperty('--tint',D.tint||D.dither[2]); }
  if(D.lt){ pk.classList.add('q-lt'); pk.style.setProperty('--lt',D.lt); pk.style.setProperty('--lsub',D.sub||'#fff'); pk.style.setProperty('--lrule',D.rule||'#fff'); if(D.shadow) pk.style.setProperty('--lsh',D.shadow); if(D.foil) pk.classList.add('q-foil'); } if(art){ pk.querySelector('.q-pb').insertAdjacentHTML('beforeend',art); pk.querySelector('.q-ball')?.remove(); } return pk; }
function _packEl(w){ return el(`<div class="q-pk" style="width:${w}px"><div class="q-pt"></div><div class="q-pb"><div class="q-ball"><svg viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="1.1"><circle cx="50" cy="50" r="48"/><path d="M2 50h96M50 2v96M16 16c18 16 18 52 0 68M84 16c-18 16-18 52 0 68"/></svg></div></div><div class="q-wm">NBA ARCADE</div><i class="q-rule"></i><div class="q-sub">${RUN_TXT()}</div><div class="q-stk q-rh">${(window.SC&&SC.EMB.find(e=>e[0]==='round'))?SC.EMB.find(e=>e[0]==='round')[3]('NYK'):`<span><b>'27</b><small>${RUN_WORD()} RUN</small></span>`}</div><div class="q-gl"></div></div>`); }
const S2={ whoosh:()=>noise(.35,250,1400,.12), swish:()=>noise(.14,1800,6000,.08), pip:(i=0)=>tone(1320+i*220,{t:i*.07,d:.05,v:.04}), thunk:()=>tone(160,{f2:80,d:.12,type:'triangle',v:.14}), cut:()=>tone(2400,{d:.01,v:.02}) };
const RANK={base:0,gold:1,holo:2,star:3}, PIPS={base:'◆',gold:'◆◆',holo:'◆◆◆',star:'★'}, PC={base:'#e8ecf2',gold:'#ffd93d',holo:'#b36bff',star:'#ff5fbf'};
function wo(then){ const w=st.appendChild(el('<div class="q-wo"></div>')); requestAnimationFrame(()=>w.style.opacity=1); S2.whoosh(); setTimeout(()=>{ then(); st.appendChild(w); requestAnimationFrame(()=>w.style.opacity=0); setTimeout(()=>w.remove(),400); },380); }
function clr(){ st.innerHTML=''; st.onclick=st.onpointermove=st.onpointerdown=st.onpointerup=st.onpointerleave=null; RUN++; }

function clr(){ st.innerHTML=''; st.onclick=st.onpointermove=st.onpointerdown=st.onpointerup=st.onpointerleave=null; RUN++; addX(); }
function addX(){ const x=el('<button class="ovx pfx-x" aria-label="Close">✕</button>'); x.onclick=e=>{ e.stopPropagation(); pfClose(); }; st.appendChild(x); }
function light(p,x,y){ p.style.setProperty('--lx',(50+x*120).toFixed(1)); p.style.setProperty('--ly',(40+y*110).toFixed(1)); }
function shop(){
  clr(); const W=st.clientWidth, H=st.clientHeight, pw=Math.min(210,W*.52,H*.5/1.6516), ph=pw*1.6516;
  /* Dec 14: no CHASE CARDS row; the pack's name sits on top, bigger; no PACKS/COLLECTION line under the button */
  const p=packEl(pw); p.classList.add('q-shopk'); p.style.left=(W/2-pw/2)+'px'; p.style.top=Math.max(80,(H-ph)/2-30)+'px';
  { const t=Math.max(80,(H-ph)/2-30), pad=22; st.appendChild(el(`<div class="q-win" style="left:${W/2-pw/2-pad}px;top:${t-pad}px;width:${pw+pad*2}px;height:${ph+pad*2}px"></div>`)); }
  st.appendChild(p);
  const by=Math.max(80,(H-ph)/2-30)+ph+48; const b=el(`<button class="q-btnp" style="top:${by+6}px">${S.packs>0||PF_DEMO?'OPEN':'NO PACKS LEFT'}</button>`); st.appendChild(b);
  { const t0=Math.max(80,(H-ph)/2-30); st.appendChild(el(`<div class="q-pcount q-ptitle" style="top:${Math.max(14,t0-22-62)}px">${S.welcome?'WELCOME PACK<small>5 CARDS INSIDE</small>':`${RUN_TXT()}<small>5 CARDS INSIDE</small>`}</div>`)); }
  const top0=Math.max(80,(H-ph)/2-30); const sh=el(`<div class="q-shd" style="left:${W/2-pw*.42}px;width:${pw*.84}px;top:${top0+ph+4}px"></div>`); st.insertBefore(sh,p);
  let tx=null, ty=0, cx=0, cy=0, my=RUN, t0=performance.now();
  st.onpointermove=e=>{ const r=st.getBoundingClientRect(); tx=(e.clientX-r.left)/r.width-.5; ty=(e.clientY-r.top)/r.height-.5; };
  st.onpointerleave=()=>{ tx=null; };
  (function sway(){ if(RUN!==my) return; const t=(performance.now()-t0)/1000, gx=tx===null?Math.sin(t*.7)*.28:tx, gy=tx===null?Math.sin(t*.9+1)*.18:ty; cx+=(gx-cx)*.08; cy+=(gy-cy)*.08;
    light(p,cx,cy); p.style.setProperty('--rx',(cx*26)+'deg'); p.style.setProperty('--ry',(-cy*18)+'deg'); p.style.translate=`0 ${Math.sin(t*2)*4}px`; sh.style.opacity=.75-Math.sin(t*2)*.15; requestAnimationFrame(sway); })();
  b.onclick=e=>{ e.stopPropagation(); if(S.packs<=0 && !PF_DEMO){ pfClose(); return; } b.remove(); st.querySelectorAll('.q-pcount,.q-prow').forEach(x=>x.remove()); RUN++; pfOpen(p); };
}
function ring(){
  clr(); const my=RUN, W=st.clientWidth, H=st.clientHeight, N=8, pw=Math.min(160,W*.4), ph=pw*1.6516, R=pw*1.7;
  const w=el(`<div class="q-ringw"><div class="q-floor"></div><div class="q-rot"></div></div>`), rot=w.querySelector('.q-rot'); st.appendChild(w);
  const ps=[...Array(N)].map((_,i)=>{ const p=packEl(pw, RING_DES[i%RING_DES.length]); p.dataset.des=RING_DES[i%RING_DES.length]; p.style.left=(-pw/2)+'px'; p.style.top=(-ph/2)+'px'; p.style.transform=`rotateY(${i*360/N}deg) translateZ(${R}px)`; rot.appendChild(p); return p; });
  hint('SWIPE TO SPIN · TAP TO PICK A PACK');
  let a=-360/N*3, v=-.25, drag=null, target=null, moved=0;
  const draw=()=>{ rot.style.transform=`translateZ(${-R}px) rotateY(${a}deg)`; ps.forEach((p,i)=>{ const ang=((i*360/N+a)%360+540)%360-180, c=Math.cos(ang*Math.PI/180); p.style.filter=`brightness(${.45+.55*Math.max(0,c)}) drop-shadow(0 14px 18px rgba(0,0,0,.5))`; light(p,-ang/90,-.05); }); };
  (function loop(){ if(RUN!==my) return; if(!drag){ if(target!==null){ a+=(target-a)*.16; if(Math.abs(target-a)<.3){ a=target; } } else a+=v; } draw(); requestAnimationFrame(loop); })();
  st.onpointerdown=e=>{ drag={x:e.clientX,a}; moved=0; target=null; };
  st.onpointermove=e=>{ if(!drag) return; const dx=e.clientX-drag.x; moved=Math.max(moved,Math.abs(dx)); a=drag.a+dx*.45; };
  st.onpointerup=e=>{ if(!drag) return; const was=drag; drag=null; const step=360/N; target=Math.round(a/step)*step;
    if(moved<8){ const fi=((Math.round(-target/step)%N)+N)%N; S_.click(); setTimeout(()=>{ if(RUN===my) choose(ps[fi]); },260); } else S2.whoosh(); };
  function choose(src){ const r=src.getBoundingClientRect(), sr=st.getBoundingClientRect(); hint('');
    const bw=Math.min(W*.66,H*.64/1.6516), big=packEl(r.width, src.dataset.des); big.classList.add('q-big'); big.style.left=(r.left-sr.left)+'px'; big.style.top=(r.top-sr.top)+'px'; st.appendChild(big);
    w.style.opacity=0; w.style.transform='scale(1.4)';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ big.style.width=bw+'px'; big.style.left=(W/2-bw/2)+'px'; big.style.top=(H*.14)+'px'; }));
    setTimeout(()=>{ w.remove(); cut(big,bw); },650); }
}
function cut(big,bw){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, bh=bw*1.6516, x0=W/2-bw/2, y0=H*.14, ly=y0+bh*.066;
  st.appendChild(el(`<div class="q-cutl" style="left:${x0}px;width:${bw}px;top:${ly}px"></div>`));
  const tr=el(`<div class="q-trail" style="left:${x0}px;top:${ly}px;width:0"></div>`); st.appendChild(tr);
  const fg=el(`<div class="q-finger" style="left:${x0}px;top:${ly+6}px;--fx:${bw}px">👆</div>`); st.appendChild(fg);
  hint('SWIPE ACROSS THE TOP TO OPEN ▶');
  (function br(){ if(RUN!==my || big.classList.contains('q-torn')) return; const t=performance.now()/1000; light(big,Math.sin(t*.8)*.3,Math.sin(t*.6)*.2-.1); requestAnimationFrame(br); })();
  let on=false, t=0, lt=0; const sr=()=>st.getBoundingClientRect();
  st.onpointerdown=e=>{ const x=e.clientX-sr().left; if(x<x0+bw*.4){ on=true; fg.remove(); } };
  st.onpointermove=e=>{ if(!on) return; const x=e.clientX-sr().left; t=Math.max(t,Math.min(1,(x-x0)/bw)); tr.style.width=(t*bw)+'px'; if(t-lt>.05){ lt=t; S2.cut(); }
    if(t>=.92){ on=false; st.onpointermove=st.onpointerdown=st.onpointerup=null; open(); } };
  st.onpointerup=()=>{ on=false; if(t<.92){ t=0; lt=0; tr.style.width='0'; } };
  function open(){ tr.style.width=bw+'px'; S_.rip(); hint(''); st.querySelector('.q-cutl')?.remove(); setTimeout(()=>tr.remove(),250);
    big.classList.add('q-torn'); flash();
    const cards=pfPull().sort((a,b)=>RANK[a.r]-RANK[b.r]);
    setTimeout(()=>{ if(RUN===my) deal(cards,big,bw); },450); }
}

/* the real pull: one pack used, cards kept. Rarity for the reveal: a NEW player glows, a duplicate is a plain card */
const PF_DEMO=new URLSearchParams(location.search).has('autopack');   // Card Studio preview: nothing is saved
function pfPull(){ let got; if(PF_DEMO){ got=pullPack().map(p=>({...p,isNew:Math.random()<.5})); } else { S.packs=Math.max(0,(S.packs||0)-1); if(S.dailyHeld>0){ S.dailyHeld--; S.dpOpened=(S.dpOpened||0)+1; } S.welcome=false; if(!S.done?.pack && typeof complete==='function') setTimeout(()=>complete('pack'),400); got=keep(pullPack()); save(); }
  const TIER={starter:'base',neon:'base',fire:'gold',ice:'gold',blackout:'holo',gold:'star'};   // how big a hit each rarity is in the reveal
  return got.map(p=>({p, r: TIER[p.r]||'base'})); }
function pfLabel(c){ const p=c.p; const R=(typeof CRK!=='undefined'&&CRK[p.r])||{n:''}, chip=`<b class="rch rc-${p.r}">${R.n}</b>`;
  return p.isNew ? `NEW ${chip} CARD!` : `${chip} DUPLICATE · +${typeof DUPE_XP!=='undefined'?DUPE_XP:40} EXP`; }
function cardEl(c){ const p=c.p, inner = pcard(p.c.n,{r:p.r,noTap:1});
  return el(`<div class="q-cd q-nx r-${c.r}"><div class="q-in"><div class="q-bk">${window.cbCur?cbCur():CARD_BACK}</div><div class="q-fc">${inner}</div></div></div>`); }
function stack(cards,big,bw){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, cw=Math.min(250,W*.64,H*.6/1.4), ch=cw*1.4, cx=W/2-cw/2, cy=H*.07;
  const bx=parseFloat(big.style.left), byy=parseFloat(big.style.top), bh=bw*1.6516;
  const els=cards.map((c,i)=>{ const e=cardEl(c); e.classList.add('q-sk'); if(RANK[c.r]<2) e.classList.add('q-up'); e.style.width=bw*.86+'px'; e.style.left=(bx+bw*.07)+'px'; e.style.top=(byy+bh*.08)+'px'; e.style.zIndex=15-i; st.insertBefore(e,big); return e; });
  big.style.zIndex=20;
  // cards peek out of the open top, then the wrapper drops away and the stack settles in the middle
  requestAnimationFrame(()=>requestAnimationFrame(()=>els.forEach(e=>e.style.top=(byy-bh*.18)+'px')));
  setTimeout(()=>{ big.classList.add('q-drop'); S2.whoosh(); els.forEach((e,i)=>{ e.style.width=cw+'px'; e.style.left=(cx+i*1.5)+'px'; e.style.top=(cy+i*1.5)+'px'; e.style.zIndex=30-i; }); },500);
  setTimeout(()=>big.remove(),1400);
  const pips=el(`<div class="q-pips" style="top:${cy+ch+16}px"></div>`); st.appendChild(pips);
  const ff=el('<button class="q-ffb">SKIP ⏩</button>'); ff.onclick=e=>{ e.stopPropagation(); done(); }; st.appendChild(ff);
  let k=0, down=null, busy=true, over=false;
  const show=()=>{ const c=cards[k], e=els[k]; if(!e) return; const n=PIPS[c.r];
    pips.innerHTML=[...n].map((s,i)=>`<i style="--pc:${PC[c.r]};animation-delay:${i*.08}s">${s}</i>`).join('')+`<small class="q-pfl" style="color:${PC[c.r]}">${pfLabel(c)}</small>`; [...n].forEach((_,i)=>S2.pip(i));
    if(c.r!=='base'){ e.style.setProperty('--tz',PC[c.r]); e.classList.add('q-hitglow'); }
    if(RANK[c.r]>=2 && !e.classList.contains('q-up')){ e.classList.add('q-tease','q-shake'); hint('A HIT! TAP TO FLIP'); }
    else { sparkle(e,c); hint(k===0?'TAP OR SWIPE FOR THE NEXT CARD':''); }
    busy=false; };
  function sparkle(e,c){ if(c.r==='base') return; const s=el(`<div class="q-spk" style="--sc:${PC[c.r]}">${[...Array(c.r==='star'?12:7)].map((_,i)=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;font-size:${10+Math.random()*12}px;animation-delay:${Math.random()*1.4}s">✦</i>`).join('')}</div>`); e.appendChild(s); }
  setTimeout(()=>{ if(RUN===my) show(); },1150);
  st.onpointerdown=e=>{ if(busy||over) return; down={x:e.clientX}; const t=els[k]; if(t){ t.style.transition='none'; } };
  st.onpointermove=e=>{ if(!down||busy) return; const dx=e.clientX-down.x, t=els[k]; if(t && t.classList.contains('q-up')) t.style.transform=`translateX(${dx}px) rotate(${dx*.06}deg)`; };
  st.onpointerup=e=>{ if(!down||busy) return; const dx=e.clientX-down.x; down=null; const t=els[k], c=cards[k]; if(!t) return; t.style.transition='';
    if(!t.classList.contains('q-up')){ busy=true; t.classList.remove('q-shake'); t.classList.add('q-up'); S_.flip(); setTimeout(()=>{ t.classList.remove('q-tease'); flash(); burst(PC[c.r],c.r==='star'?44:28); c.r==='star'?S_.star():S_.hit(); sparkle(t,c); hint('SWIPE FOR THE NEXT CARD'); busy=false; },300); return; }
    busy=true; const dir=dx>25?1:-1; t.style.transform=`translate(${dir*W*1.1}px,-30px) rotate(${dir*22}deg)`; t.classList.add('q-gone'); S2.swish(); pips.innerHTML='';
    setTimeout(()=>t.style.display='none',450); k++; if(k>=cards.length){ over=true; setTimeout(done,350); } else setTimeout(show,260); };
  function done(){ if(RUN!==my || done.d) return; done.d=1; wo(()=>results(cards)); }
}
/* ── Dec 15 · the deal: the wrapper dissolves away with the first card already sitting right under it (no movement),
   then each next card drops in from the top and stops in the middle. One card on screen at a time, so no heads poke out. ── */
function dissolve(pk, ms=750){ const r=pk.getBoundingClientRect(), W=Math.ceil(r.width), H=Math.ceil(r.height), B=Math.max(6,Math.round(W/26));
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d'), cols=Math.ceil(W/B), rows=Math.ceil(H/B);
  const order=[...Array(cols*rows).keys()].map(i=>[i, Math.random()+ (Math.floor(i/cols)/rows)*.6]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);   // top cells go a touch earlier
  g.fillStyle='#000'; g.fillRect(0,0,W,H); const steps=14; let k=0;
  const tick=()=>{ const n=Math.ceil(order.length*(k+1)/steps); for(let i=Math.floor(order.length*k/steps); i<n; i++){ const c=order[i]; g.clearRect((c%cols)*B,Math.floor(c/cols)*B,B,B); }
    const u=`url(${cv.toDataURL()})`; pk.style.webkitMaskImage=u; pk.style.maskImage=u; pk.style.webkitMaskSize=pk.style.maskSize='100% 100%';
    if(++k<steps) setTimeout(tick, ms/steps); else pk.remove(); };
  tick(); }
function deal(cards, pk, bw){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, cw=Math.min(250,W*.64,H*.6/1.4), ch=cw*1.4;
  const pr=pk.getBoundingClientRect(), sr=st.getBoundingClientRect();
  const pcx=pr.left-sr.left+pr.width/2, pcy=pr.top-sr.top+pr.height/2;
  const cx=W/2-cw/2, cy=Math.max(10, Math.min(H-ch-120, pcy-ch/2));
  const pips=el(`<div class="q-pips" style="top:${cy+ch+16}px"></div>`); st.appendChild(pips);
  const ff=el('<button class="q-ffb">SKIP ⏩</button>'); ff.onclick=e=>{ e.stopPropagation(); done(); }; st.appendChild(ff);
  let k=0, down=null, busy=true, over=false, e=null;
  const tease=c=>RANK[c.r]>=2;   // Blackout / Gold: face down until you flip it
  function make(i, fromTop){ const c=cards[i], x=cardEl(c); x.classList.add('q-sk','q-deal'); if(!tease(c)) x.classList.add('q-up');
    x.style.width=cw+'px'; x.style.left=cx+'px'; x.style.top=(fromTop? -ch-60 : cy)+'px'; x.style.zIndex=10;
    if(fromTop){ st.appendChild(x); requestAnimationFrame(()=>requestAnimationFrame(()=>{ x.style.top=cy+'px'; })); }
    else { x.style.opacity=0; st.insertBefore(x, pk); requestAnimationFrame(()=>{ x.style.transition='opacity .5s'; x.style.opacity=1; setTimeout(()=>x.style.transition='',520); }); }
    try{ attachTilt(x, ()=>x.querySelector('.kc6'), .55); }catch(_){}
    return x; }
  const show=()=>{ const c=cards[k]; if(!e) return; const n=PIPS[c.r];
    pips.innerHTML=[...n].map((s,i)=>`<i style="--pc:${PC[c.r]};animation-delay:${i*.08}s">${s}</i>`).join('')+(tease(c)?'':`<small class="q-pfl">${pfLabel(c)}</small>`); [...n].forEach((_,i)=>S2.pip(i));
    if(c.r==='holo'||c.r==='star'){ e.style.setProperty('--tz',PC[c.r]); }
    if(tease(c)){ e.style.setProperty('--tz',PC[c.r]); e.classList.add('q-tease','q-shake'); hint('A HIT! TAP TO FLIP'); }
    else { sparkle(e,c); hint(k===0?'TAP OR SWIPE FOR THE NEXT CARD':''); }
    busy=false; };
  function sparkle(x,c){ if(c.r==='base') return; const s=el(`<div class="q-spk" style="--sc:${PC[c.r]}">${[...Array(c.r==='star'?12:7)].map(()=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;font-size:${10+Math.random()*12}px;animation-delay:${Math.random()*1.4}s">✦</i>`).join('')}</div>`); x.appendChild(s); }
  // the first card is already in place under the wrapper; the wrapper dissolves off it
  pk.style.zIndex=20; e=make(0,false); dissolve(pk); S2.whoosh();
  setTimeout(()=>{ if(RUN===my) show(); }, 800);
  st.onpointerdown=ev=>{ if(busy||over||!e) return; down={x:ev.clientX}; e.style.transition='none'; };
  st.onpointermove=ev=>{ if(!down||busy||!e) return; const dx=ev.clientX-down.x; if(e.classList.contains('q-up')) e.style.transform=`translateX(${dx}px) rotate(${dx*.06}deg)`; };
  st.onpointerup=ev=>{ if(!down||busy||!e) return; const dx=ev.clientX-down.x; down=null; const t=e, c=cards[k]; t.style.transition='';
    if(!t.classList.contains('q-up')){ busy=true; t.classList.remove('q-shake'); t.classList.add('q-up'); S_.flip();
      setTimeout(()=>{ t.classList.remove('q-tease'); flash(); burst(PC[c.r],c.r==='star'?44:28); c.r==='star'?S_.star():S_.hit(); sparkle(t,c);
        pips.insertAdjacentHTML('beforeend',`<small class="q-pfl">${pfLabel(c)}</small>`); t.classList.add('q-hitglow'); hint('SWIPE FOR THE NEXT CARD'); busy=false; },300); return; }
    busy=true; const dir=dx>25?1:-1; t.style.transform=`translate(${dir*W*1.1}px,-30px) rotate(${dir*22}deg)`; t.classList.add('q-gone'); S2.swish(); pips.innerHTML='';
    setTimeout(()=>t.remove(),450); k++;
    if(k>=cards.length){ over=true; setTimeout(done,350); } else { e=make(k,true); setTimeout(()=>{ if(RUN===my) show(); },520); } };
  function done(){ if(RUN!==my || done.d) return; done.d=1; wo(()=>results(cards)); }
}
function results(cards){
  clr(); const my=RUN, W=st.clientWidth, H=st.clientHeight, rw=Math.min(104,W*.27), rh=rw*1.4, g=12, y1=H*.2, y2=y1+rh+30;
  st.appendChild(el(`<div class="q-res-t">PACK RESULTS</div>`));
  let COLL=pfColl()-cards.filter(c=>c.p.isNew).length;
  const pos=cards.map((c,i)=>i<3?[W/2-(rw*1.5+g)+i*(rw+g),y1]:[W/2-(rw+g/2)+(i-3)*(rw+g),y2]);
  const els=cards.map((c,i)=>{ const e=cardEl(c); e.classList.add('q-rc','q-up','q-pop'); e.style.width=rw+'px'; e.style.left=pos[i][0]+'px'; e.style.top=pos[i][1]+'px'; e.style.animationDelay=(.25+i*.09)+'s'; st.appendChild(e);
    const dupe=!c.p.isNew; const t=el(`<div class="q-rtag ${dupe?'q-d':'q-n'}" style="left:${pos[i][0]}px;width:${rw}px;right:auto;top:${pos[i][1]+rh+7}px">${dupe?`DUPE · +${typeof DUPE_XP!=='undefined'?DUPE_XP:40} EXP`:'★ NEW'}</div>`); st.appendChild(t);
    setTimeout(()=>{ if(RUN===my) S2.pip(0); },250+i*90); return e; });
  const by=y2+rh+34; const b=el(`<button class="q-btnp" style="top:${Math.min(by,H-150)}px">NEXT ▶</button>`); st.appendChild(b);
  const bd=el('<div class="q-binder">CARDS</div>'), tot=el(`<div class="q-tot">COLLECTION<b>${COLL.toLocaleString()}</b></div>`); st.appendChild(bd); st.appendChild(tot);
  b.onclick=e=>{ e.stopPropagation(); b.remove(); st.querySelectorAll('.q-rtag,.q-res-t').forEach(x=>x.style.opacity=0); tot.style.opacity=1;
    const tx=W/2-rw/2, ty=H-16-44/2-rh/2;
    els.forEach((c,i)=>setTimeout(()=>{ if(RUN!==my) return; c.classList.remove('q-pop'); c.style.left=tx+'px'; c.style.top=ty+'px'; c.style.transform='scale(.18) rotate(-8deg)'; c.style.opacity='.0';
      setTimeout(()=>{ bd.classList.add('bump'); S2.thunk(); if(cards[i].p.isNew) COLL++; tot.querySelector('b').textContent=COLL.toLocaleString(); setTimeout(()=>bd.classList.remove('bump'),140); },520); },i*130));
    setTimeout(()=>{ if(RUN!==my) return; if(PF_DEMO) wo(shop); else if(S.packs>0) wo(shop); else pfClose(true); },cards.length*130+1500); };
}


/* ── OPENING (Dec 10): one pack, no ring, no swipe. Tap OPEN and the pack opens itself with one of these
   video-game openers (chosen in Card Studio → PACKS; ?pk=<key> to try one). Then the cards rise as before. ── */
const OPENERS={
  boss:{n:'BOSS BLAST',d:'Mega Man: the pack flashes and shakes, then bursts into rings of pixel orbs and the cards are left behind.'},
  block:{n:'? BLOCK',d:'Mario: the pack gets bumped from below twice, flashes like a ? block, and the cards pop out the top.'},
  warp:{n:'WARP',d:'Zelda / Metroid: the pack dissolves upward in scanlines of light and the cards beam down in its place.'},
  chest:{n:'TREASURE',d:'Zelda chest: the pack lifts, light rays pour out from behind it, and it opens with a fanfare.'},
  charge:{n:'CHARGE SHOT',d:'Mega Man buster: the pack charges up through three colours, then fires and splits open.'},
};
const pkOpener=()=>{ const q=new URLSearchParams(location.search).get('pk'); return OPENERS[q]?q:'charge'; };   // Dec 15: CHARGE SHOT is the opener (then the wrapper dissolves)
function pfOpen(p){
  const my=RUN, k=pkOpener(), W=st.clientWidth, bw=parseFloat(p.style.width), r=p.getBoundingClientRect(), sr=st.getBoundingClientRect();
  const cx=r.left-sr.left+r.width/2, cy=r.top-sr.top+r.height/2;
  p.classList.add('q-op','q-op-'+k); st.querySelector('.q-shd')?.classList.add('q-gone'); st.querySelector('.q-win')?.classList.add('q-winoff');
  const fx=el(`<div class="q-opfx q-opfx-${k}" style="left:${cx}px;top:${cy}px"></div>`); st.appendChild(fx);
  const T={boss:1500,block:1300,warp:1500,chest:1700,charge:1700}[k];
  if(k==='boss'){ setTimeout(()=>{ flash(); S_.rip(); for(let ring=0;ring<2;ring++) for(let i=0;i<8;i++){ const a=i/8*Math.PI*2+ring*.39; const o=el(`<i class="q-orb" style="--x:${Math.cos(a)*(150+ring*90)}px;--y:${Math.sin(a)*(150+ring*90)}px;animation-delay:${ring*.12}s"></i>`); fx.appendChild(o); } },900); }
  if(k==='block'){ [0,420].forEach(t=>setTimeout(()=>S2.thunk(),t)); setTimeout(()=>{ flash(); S_.hit(); },850); }
  if(k==='warp'){ S2.whoosh(); setTimeout(()=>S_.star(),900); }
  if(k==='chest'){ setTimeout(()=>S_.star(),700); }
  if(k==='charge'){ [0,400,800].forEach((t,i)=>setTimeout(()=>tone(300+i*200,{f2:600+i*300,d:.35,v:.05}),t)); setTimeout(()=>{ flash(); S_.rip(); },1250); }
  setTimeout(()=>{ if(RUN!==my) return; fx.remove();
    const cards=pfPull().sort((a,b)=>RANK[a.r]-RANK[b.r]);
    if(k==='boss'||k==='warp'){ p.classList.add('q-gone2'); }
    p.classList.remove('q-op','q-op-'+k); deal(cards,p,bw); }, T);
}
function pfClose(toCards){ RUN++; if(st){ st.remove(); st=null; } if(toCards && cur!=='cards') go('cards'); else render(); }
openPack = function(){
  if((S.packs||0)<=0 && !PF_DEMO){ say('No packs yet · fill your Missions bar to earn one'); return; }
  document.getElementById('pfx')?.remove();
  st=document.createElement('div'); st.id='pfx'; st.className='q-stage pro'; document.getElementById('app').appendChild(st);
  RUN++; shop();
};
// static pack art for the Cards page panel (uses packflow.css via .pfmini)
window.pfPackHtml=(w=64)=>{ try{ const p=packEl(w); return `<div class="pfmini">${p.outerHTML}</div>`; }catch(e){ return ''; } };
// Card Studio › PACKS shows every pack design through ?sample&packgrid (the real pack art, side by side)
if(/[?&]packgrid/.test(location.search)) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.dsplash,.tip').forEach(e=>e.remove());
  const g=document.createElement('div'); g.id='pkgrid'; g.innerHTML=`<style>#pkgrid{position:fixed;inset:0;z-index:5000;overflow:auto;background:#0b1428;padding:16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:18px 12px;align-content:start}
    #pkgrid figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:8px}#pkgrid .pw{position:relative;width:110px;height:182px}#pkgrid .pfmini{position:absolute;left:0;top:0;width:150px;transform:scale(.733);transform-origin:0 0}
    #pkgrid .q-pk{animation:none!important}#pkgrid figcaption{font-family:'Press Start 2P',monospace;font-size:6px;color:#ffd93d;text-align:center;line-height:1.7}</style>`+
    Object.entries(DESIGNS).map(([k,D])=>{ const p=packEl(150,k); return `<figure><div class="pw"><div class="pfmini">${p.outerHTML}</div></div><figcaption>${D.name}${k==='winter'?'<br>(STANDARD)':''}</figcaption></figure>`; }).join('');
  document.body.appendChild(g); }, 2200);
// Card Studio's PACKS tab opens NEXT with ?sample&autopack&pk=<opener> to preview an opening
if(PF_DEMO) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.dsplash').forEach(e=>e.remove()); openPack(); setTimeout(()=>document.querySelector('#pfx .q-btnp')?.click(),1200); },2600);
})();
