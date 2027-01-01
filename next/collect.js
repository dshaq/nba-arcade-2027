/* NBA Arcade · NEXT · cards (Dec 10 revamp).
   Every player has SIX cards, one per rarity, in order: STARTER · NEON · ICE · INK · MOSAIC · GOLD (THE SIX, drawn by Card Studio).
   · Collect his STARTER card by using him anywhere: draft him, pick him up, trade for him, pick him in a Duel or the Challenge.
   · Packs can hold any rarity. A rarity you don't have yet joins his cards; one you already have feeds his card +EXP.
   · Using him earns EXP (Fantasy starts, Duel picks, Challenge line-ups, pack duplicates). His card levels up to LV 50, and some
     levels EVOLVE it into the next rarity: NEON at LV 2 · ICE 7 · INK 13 · MOSAIC 20 · GOLD 30. (Dec 15: MOSAIC replaced FIRE; Dec 17: INK replaced BLACKOUT, same 'blackout' key.) Other level rewards come later.
   · You pick which of his unlocked cards is displayed; that card shows everywhere on the site.
   Stored on this device for the preview. */
const LV_MAX = 50, DUPE_XP = 15;   // Dec 28: Card EXP lowered everywhere (pack duplicate was 40)
/* Dec 22 (Dave): the OK button on card / EXP pop-ups says one of these */
const YAY = ['NICE','OKAY','DOPE','RAD','COOL','TIGHT'];
var yay = () => YAY[Math.floor(Math.random()*YAY.length)];
const CR = [                                                      // the six rarities (six = Card Studio design key)
  {k:'starter',  n:'STARTER',  six:'base',  lv:1,  c:'#cfd6e4'},
  {k:'neon',     n:'NEON',     six:'nsb',   lv:2,  c:'#39ff6a'},
  {k:'ice',      n:'ICE',      six:'icec',  lv:7,  c:'#9ad8ff'},
  {k:'blackout', n:'INK',      six:'ink',   lv:13, c:'#a99bff'},   // Dec 17: INK replaced BLACKOUT (key kept so saved cards carry over)
  {k:'mosaic',   n:'MOSAIC',   six:'mosaic',lv:20, c:'#3fe0c5'},
  {k:'gold',     n:'GOLD',     six:'gold',  lv:30, c:'#ffd93d'},
];
const CRK = Object.fromEntries(CR.map((r,i)=>[r.k,{...r,i}]));
/* Dec 30 (Dave): the six PACK-ONLY card types, each the rare twin of one of the six above (Card Studio's second design).
   They only come from packs, never by evolving, and they don't evolve. Each is its own card to show and customize.
   On the site they're just card types like Starter or Ink (never called "shiny"). */
const XR = [
  {k:'x_starter',  n:'ARCADE',    base:'starter',  c:'#ff5fbf'},
  {k:'x_neon',     n:'NIGHTCLUB', base:'neon',     c:'#ff3df2'},
  {k:'x_ice',      n:'BLACK ICE', base:'ice',      c:'#7fb2ff'},
  {k:'x_blackout', n:'MARBLE',    base:'blackout', c:'#e9e3ff'},
  {k:'x_mosaic',   n:'TAPESTRY',  base:'mosaic',   c:'#ff9d5c'},
  {k:'x_gold',     n:'PLATINUM',  base:'gold',     c:'#e6f0ff'},
];
XR.forEach((r,j)=>{ const b=CRK[r.base]; CRK[r.k]={...r, six:b.six, x:1, lv:999, i:b.i, j:CR.length+j}; });
const ALLR = [...CR, ...XR.map(r=>CRK[r.k])];          // every card type, in Card Studio order
const XR_P = 1/50;                                       // Dec 31 (Dave): chance a pulled card is the pack-only twin (was 1/25)
const XR_XP = 45;                                        // Card EXP for pulling one (new or again)
const xpAt = l => 20*(l-1) + 5*(l-1)*l;   // total EXP to reach level l · LV2 30 · LV7 330 · LV13 1,020 · LV20 2,280 · LV30 4,930 · LV50 13,230
S.px ||= {}; S.own ||= {};
// carry over cards pulled before packs used names
if(S.cards && !S.ownMigrated){ for(const [id,r] of Object.entries(S.cards)){ const c=SET[id-1]; if(!c) continue; const o=S.own[c.n] ||= {}; for(const [v,n] of Object.entries(r)) o[v]=(o[v]||0)+n; } S.ownMigrated=true; }
// one card per player now: fold any old version pulls (neon/holo/gold…) into his copy count
if(!S.ownV2){ for(const r of Object.values(S.own)){ const t=Object.entries(r).reduce((a,[k,v])=>a+(+v||0),0); for(const k in r) delete r[k]; r.base=t; } for(const v of Object.values(S.px)) delete v.show; S.ownV2=1; }
// starting EXP so the preview has something to look at (made up)
// Dec 21: never on the real site (this is what kept refilling everyone's EXP after each reset)
if(!S.pxSeed && !(window.LAUNCH && LAUNCH.look)){
  try{ myNames().forEach(n=>{ (S.px[n] ||= {}).xp = Math.round(25 + hsh(n+'xp')*560); }); }catch(e){}
  PL.slice().sort((a,b)=>b.f-a.f).slice(0,40).forEach(p=>{ if(!S.px[p.n] && hsh(p.n+'met')>.55) S.px[p.n]={xp:Math.round(hsh(p.n+'x2')*120)}; });
  S.pxSeed=1; save();
}

// Dec 10: anyone already in the collection keeps his STARTER card
if(!S.cardV3){ for(const n of new Set([...Object.keys(S.px), ...Object.keys(S.own)])){ if(((S.px[n]||{}).xp||0)>0 || ((S.own[n]||{}).base||0)>0) ((S.px[n] ||= {}).got ||= {}).starter=1; } S.cardV3=1; save(); }

// Dec 15: MOSAIC replaced FIRE. Anyone holding a Fire card moves up to Ice (Ice is now the LV 7 card).
if(!S.cardV4){ for(const v of Object.values(S.px)){ const g=v.got; if(g&&g.fire){ g.ice=1; delete g.fire; } if(v.show==='fire') v.show='ice'; } S.cardV4=1; save(); }

const pxXp = n => (S.px[n]||{}).xp||0;
function pxLv(n){ const x=pxXp(n); let lv=1; while(lv<LV_MAX && x>=xpAt(lv+1)) lv++;
  const max=lv>=LV_MAX, lo=xpAt(lv), hi=max?lo:xpAt(lv+1);
  return {lv, xp:x, lo, hi, max, pct:max?100:Math.round(100*(x-lo)/(hi-lo)), need:max?0:hi-x, evo:CR.find(r=>r.lv>lv)}; }
const got = n => (S.px[n]||{}).got||{};
const met = n => Object.keys(got(n)).length>0;
const hasR = (n,r) => !!got(n)[r] || (!!CRK[r] && !CRK[r].x && met(n) && pxLv(n).lv >= CRK[r].lv);
const xrOwned = n => XR.filter(r=>got(n)[r.k]).map(r=>r.k);
const rarities = n => CR.filter(r=>hasR(n,r.k)).map(r=>r.k);
/* Dec 16: which rarity a card shows. Yours everywhere; on another manager's Roster page, the one HE chose (shared via the league) */
const cardR = (n, mid) => { if(window.LAUNCH && LAUNCH.starterOnly()) return 'starter'; if(mid && typeof LIVE!=='undefined' && LIVE.on && String(mid)!==String(LIVE.mid)){ const r=(((LIVE.E('leagueState')||{}).cardShow||{})[mid]||{})[LIVE.pid.get(n)]; return CRK[r]?r:'starter'; } return shownR(n); };
const cardShowSet = (n, r) => { try{ if(typeof cardShowSync==='function') cardShowSync(n, r); }catch(e){} };
const shownR = n => { if(window.LAUNCH && LAUNCH.starterOnly()) return 'starter';   // launch: everyone saw Starter cards until Cards unlocked (Dec 27)
  return shownR0(n); };
const shownR0 = n => { const s=(S.px[n]||{}).show; if(s && hasR(n,s)) return s; const L=rarities(n); return L[L.length-1]||'starter'; };
function unlockR(n,r){ const g=((S.px[n] ||= {}).got ||= {}); if(g[r]) return false; g[r]=Date.now(); S.px[n].at=Date.now(); save(); return true; }   // Dec 29: when (for the Recent sort)
/* Dec 21 (Dave): Profile → Notifications. Cards = No hides new-card, card-EXP, level-up and evolution pop-ups;
   User Level = No hides user EXP and user level-up pop-ups. Everything still happens, just quietly. */
var notifOn = k => ((S.notif||{})[k] !== false);
/* Dec 22 (Dave): a new card from using a player gets its own pop-up saying why (same look as the level-up pop-up).
   Until Cards launch on Dec 28 cards are still collected, quietly. */
const NC_WHY = {roster:'ADDED TO FANTASY TEAM', 'Duel pick':'SELECTED IN DUEL', 'Team Duel pick':'TEAM DUEL GIFT', Trade:'RECEIVED IN A TRADE', 'Called the Duel':'SELECTED IN DUEL', 'Challenge line-up':'SELECTED IN CHALLENGE', 'Fantasy starter':'ADDED TO FANTASY TEAM'};
const NCQ = [];
function collectStarter(n, quiet, why){ if(!n || !P(n).n) return; if(!notifOn('cards') || (window.LAUNCH && LAUNCH.starterOnly())) quiet=true;
  if(unlockR(n,'starter') && !quiet){ NCQ.push([n, NC_WHY[why]||'NEW CARD']); setTimeout(ncNext, 500); } }
function ncNext(prev){
  if((!prev && document.querySelector('.ncpop')) || !NCQ.length) return;
  if(document.querySelector('.po,#pfx,.pxd,.pxlv,.greet,.vss')){ setTimeout(()=>ncNext(), 800); return; }
  /* Dec 22 (Dave): more than one new card → all of them on one screen */
  if(NCQ.length>1){ const L=NCQ.splice(0);
    const o=overlay(`<div class="pxlv lvnv ncpop ncmulti"><h3 class="ncmh">${L.length} NEW CARDS</h3>
      <div class="ncg">${L.map(([n,w])=>`<div class="nci"><div class="cw">${scard(n,{noTap:1,noinj:1})}</div><b>${(P(n).s||n).toUpperCase()}</b><small>${w}</small></div>`).join('')}</div>
      <p class="pxmsg"><small>THEY'RE IN YOUR CARDS NOW</small></p><div class="acts"><button class="btn" id="okx">${yay()} ▶</button></div></div>`, true);
    window.SFX?.('lvup'); o.querySelector('#okx').onclick=()=>{ o.remove(); render(); }; return; }
  const [n, why]=NCQ.shift(), p=P(n), more=NCQ.length;
  const o=overlay(`<div class="pxlv lvnv ncpop st-${PX_STAMP}">
    <div class="pxc" id="pxc"><div class="wbox">${pcard(n,{noTap:1,r:'starter'})}</div><div class="lvstamp"><small>NEW</small><b style="font-size:22px">CARD</b></div></div>
    <p class="pxmsg"><b style="color:#39ff6a">${why}</b><br>${p.n.toUpperCase()} · STARTER CARD<br><small>IT'S IN YOUR CARDS NOW</small></p>
    <div class="acts"><button class="btn" id="okx">${yay()} ▶</button>${more?`<button class="btn ghost" id="skx">SKIP · ${more} MORE</button>`:''}</div></div>`, true);
  if(prev){ o.style.animation='none'; prev.remove(); }
  const box=o.querySelector('.pxlv'); attachTilt(box, ()=>o.querySelector('#pxc .wbox'), .6);
  setTimeout(()=>{ box.classList.add('lvgo'); window.SFX?.('lvup'); }, 450);
  o.querySelector('#okx').onclick=()=>{ if(NCQ.length){ ncNext(o); return; } o.remove(); render(); };
  o.querySelector('#skx')?.addEventListener('click',()=>{ NCQ.length=0; o.remove(); render(); }); }
const copies = n => (S.own[n]||{}).base||0;
// the old add-on system is gone (each rarity is its own design now); these stay so older callers keep working
const VERS = [{k:'base', name:'CARD', lv:1}];
const owns = () => false, ownedVers = () => ['base'], addOn = () => false;

/* ── THE card. One design everywhere on the site (roster, waivers, duel, packs, collection, lightbox).
   Square portrait on top, uncropped. Name + team + run badge in the panel below.
   Anything situational (game time, FP, stats) goes UNDER the card, never on it.
   o.upTo = preview with every add-on up to that level switched on · o.ov = overlay html on the portrait ── */
const TEAM_FULL = {ATL:'Atlanta Hawks',BOS:'Boston Celtics',BKN:'Brooklyn Nets',CHA:'Charlotte Hornets',CHI:'Chicago Bulls',CLE:'Cleveland Cavaliers',DAL:'Dallas Mavericks',DEN:'Denver Nuggets',DET:'Detroit Pistons',GSW:'Golden State Warriors',HOU:'Houston Rockets',IND:'Indiana Pacers',LAC:'LA Clippers',LAL:'Los Angeles Lakers',MEM:'Memphis Grizzlies',MIA:'Miami Heat',MIL:'Milwaukee Bucks',MIN:'Minnesota Timberwolves',NOP:'New Orleans Pelicans',NYK:'New York Knicks',OKC:'Oklahoma City Thunder',ORL:'Orlando Magic',PHI:'Philadelphia 76ers',PHX:'Phoenix Suns',POR:'Portland Trail Blazers',SAC:'Sacramento Kings',SAS:'San Antonio Spurs',TOR:'Toronto Raptors',UTA:'Utah Jazz',WAS:'Washington Wizards'};
const fitCq = (t, max, room=84) => Math.min(max, room/Math.max(1,t.length)).toFixed(2)+'cqw';
function cardFace({src, name, team, tc, cls='', tap='', ov='', logo=false, lv=''}){
  const N=String(name||'').toUpperCase(), sp=N.lastIndexOf(' '), two=N.length>13 && sp>0;
  const nm = two ? `<b class="f1" style="font-size:${fitCq(N.slice(0,sp),5.5)}">${N.slice(0,sp)}</b><b style="font-size:${fitCq(N.slice(sp+1),8)}">${N.slice(sp+1)}</b>` : `<b style="font-size:${fitCq(N,8)}">${N}</b>`;
  const T=String(team||'').toUpperCase();
  return `<div class="tcard pc mini ${cls}" ${tap} style="--tc:${tc||'#1d428a'}"><div class="fr"></div><div class="in">
    <div class="art ${logo?'logo':''}">${img(src)}<div class="jf"></div><div class="sk"></div><div class="crt"></div>${ov}</div>
    <div class="nmp"><div class="hf"></div><div class="nt">${nm}<small style="font-size:${fitCq(T,4.6,78)}">${T}</small></div><img class="runb" src="img/leaf-fall.png" alt=""></div>
    <div class="gl"></div></div><div class="glare"></div>${lv}</div>`;
}
/* THE card: Card Studio's SIX design for the rarity he's displaying (or o.r). Drawn by the studio's own engine (six/six-bundle.js). */
const POSN = {G:'GUARD', F:'FORWARD', C:'CENTER'};
const SIXI = {};
/* Dec 16 fix: cache by name AND team. Cards drawn before the league loaded (no team yet) were cached team-less, so that
   player showed a blank card everywhere (Waivers, Cards page, packs) until the app was reopened. */
function sixIdx(p){ const key=p.n+'|'+(p.t||''); if(SIXI[key]!=null) return SIXI[key]; const N=p.n.trim(), sp=N.indexOf(' ');
  SC.PLAYERS.push([sp>0?N.slice(0,sp):'', sp>0?N.slice(sp+1):N, p.t, TEAM_FULL[p.t]||p.t, p.c||'#1d428a', '', String(Math.round(+p.f||0)), p.p||'']);
  return SIXI[key]=SC.PLAYERS.length-1; }
function sixHtml(n, r, size){ const p=P(n), R=CRK[r]||CRK.starter, d=SIX.DES.find(x=>x[0]===R.six); return SIX.build(R.x&&d[6]?d[6]:d[3], sixIdx(p), size); }
function pcard(n, o={}){
  const p=P(n); if(!p||!p.n) return '';
  const r=o.r||shownR(n);
  return `<div class="kc6 cr-${r}" ${o.noTap?'':`data-pn="${escA(p.n)}"`}>${p.inj&&!o.noinj&&typeof injIn==='function'?injIn(sixHtml(n,r,o.size),p.inj):sixHtml(n,r,o.size)}${o.ov?`<div class="kov">${o.ov}</div>`:''}</div>`;
}
/* per-player fit for cut-outs drawn too close (head fills the image and touches its top edge): shrink him and keep
   him inside the frame so the cropped top of his hair never shows. Dec 7: Brunson's head was covering the frame. */
const KC_FIT={};   // e.g. {'Name':{s:.86}} · Brunson tried and reverted Dec 7: his art needs re-drawing instead
/* centre his head in the card (same rule as Card Studio) */
const KC_HX={};
function kcHead(img){ const c=img.closest('.kc'); if(!c) return; const k=img.src, put=v=>c.style.setProperty('--hx',v.toFixed(1)+'%');
  const fx=window.hxFix&&hxFix(k); if(fx!=null) return put(fx);
  if(KC_HX[k]!=null) return put(KC_HX[k]);
  try{ const S=96, cv=document.createElement('canvas'); cv.width=cv.height=S; const g=cv.getContext('2d'); g.drawImage(img,0,0,S,S); const d=g.getImageData(0,0,S,S).data;
    let top=-1; for(let y=0;y<S&&top<0;y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ top=y; break; }
    let sx=0,m=0; for(let y=top;y<Math.min(S,top+S*.3);y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ sx+=x; m++; }
    KC_HX[k]=Math.max(-14,Math.min(14,(.5-(m?sx/m/S:.5))*75)); }catch(e){ KC_HX[k]=0; } put(KC_HX[k]); }
function kcCutErr(im){ if(!im._alts) im._alts=picAlts(im.src,'cut'); const nx=im._alts.shift(), c=im.closest('.kc');
  if(nx){ im.src=nx; if(c) c.style.setProperty('--cut',`url('${nx}')`); } else if(c) c.classList.add('nocut'); }
/* 16-bit roster cards keep their own look (no filters) */
const pxArt = n => '';

/* ── earning EXP ── */
const PXQ = [];   // level-ups waiting to be shown
/* Dec 21 (Dave): no EXP anywhere until Cards unlock with the Winter Run. Using a player still collects his Starter. */
const xpLocked = () => (window.LAUNCH && LAUNCH.look && LAUNCH.locked.includes('cards'));
function pxGain(n, xp, why, quiet){
  if(!n || !xp || !P(n).n) return;
  // Dec 22: until Dec 28 only players on your team collect cards (Dave: everyone starts the Winter Run with just their 13)
  if(xpLocked()){ if(!/^Pack/.test(why) && (!(window.LAUNCH && LAUNCH.look) || myNames().includes(n))) collectStarter(n, true); return; }
  const showIt = notifOn('cards');
  if(!/^Pack/.test(why)) collectStarter(n, false, why);          // using him collects his STARTER card (with its own pop-up)
  const before=pxLv(n).lv; if(before>=LV_MAX) return;
  const prevShown=shownR(n);
  (S.px[n] ||= {}).xp = pxXp(n)+xp; if(pxLv(n).lv>before) S.px[n].at=Date.now(); (S.px[n].log ||= []).unshift([TODAY, why, xp]); S.px[n].log.length=Math.min(S.px[n].log.length,12);
  const after=pxLv(n).lv;
  let evo=null;
  if(after>before){ const e=CR.filter(r=>r.lv>before && r.lv<=after).pop();
    if(e){ evo=e.k; if(!(CRK[prevShown]||{}).x && CRK[e.k].i > CRK[prevShown].i){ S.px[n].show=e.k; cardShowSet(n,e.k); } } }   // a new evolution goes on display (never a downgrade)
  save();
  if(!quiet && showIt) say(`+${xp} EXP · ${P(n).s||n}`);
  if(after>before && showIt){ PXQ.push({n, lv:after, evo, from:prevShown, xp, lv0:before, why}); setTimeout(pxNextLevel, quiet?50:900); }
}
/* Pixel Wash (Card Studio's level-up): the new card sits on top of the old one and is uncovered from the top down,
   a ragged band of bright pixels riding the edge. box = .wbox holding both cards, top = the new card's wrapper. */
function pxWash(box, top, done, o={dur:1300,band:4,jit:1.2,cols:['#ffffff','#fff2b0','#ffd93d','#d9a520'],spark:.15}){
  const cv=document.createElement('canvas'); cv.className='wc'; box.appendChild(cv);
  const W=box.clientWidth, H=box.clientHeight, C=22, cw=W/C, R=Math.ceil(H/cw), ch=cw, dpr=Math.min(2,devicePixelRatio||1);
  cv.width=W*dpr; cv.height=(H+cw*2)*dpr; cv.style.width=W+'px'; cv.style.height=(H+cw*2)+'px'; cv.style.top=(-cw)+'px';
  const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0); g.imageSmoothingEnabled=false;
  const off=[...Array(C)].map(()=>(Math.random()*2-1)*o.jit);
  const hash=(a,b,c)=>{ let h=a*374761393+b*668265263+c*2147483647; h=(h^(h>>13))*1274126177; return ((h^(h>>16))>>>0)/4294967296; };
  const t0=performance.now(), total=o.dur+400, rows=R+o.band+4; top.style.clipPath='polygon(0 0,0 0,0 0)';
  const frame=now=>{ const t=Math.min(1,(now-t0)/o.dur), f=Math.floor((now-t0)/60); g.clearRect(0,0,W,H+cw*2); const pts=[];
    for(let c=0;c<C;c++){ const head=t*rows-o.band+off[c], rev=Math.max(0,Math.floor(head-o.band)); pts.push([c*cw,rev*ch],[(c+1)*cw,rev*ch]);
      for(let r=Math.floor(head-o.band);r<=Math.floor(head);r++){ if(r<-1||r>R) continue; const d=(Math.floor(head)-r)/o.band;
        g.globalAlpha=1-d*.35; g.fillStyle=o.cols[Math.min(o.cols.length-1,Math.floor(d*o.cols.length+hash(c,r,f)*.8))]; g.fillRect(Math.round(c*cw),Math.round((r+1)*ch),Math.ceil(cw),Math.ceil(ch)); }
      if(hash(c,7,f)<o.spark){ const r=Math.floor(head)+2+Math.floor(hash(c,9,f)*3); g.globalAlpha=.9; g.fillStyle='#fff'; g.fillRect(Math.round(c*cw+cw*.25),Math.round((r+1)*ch+ch*.25),Math.ceil(cw*.5),Math.ceil(ch*.5)); } }
    g.globalAlpha=1;
    const poly=[[0,-H],[W,-H],[W,pts[pts.length-1][1]],...pts.slice().reverse(),[0,pts[0][1]]];
    top.style.clipPath='polygon('+poly.map(([x,y])=>`${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')+')';
    if(now-t0<total) requestAnimationFrame(frame); else { cv.remove(); top.style.clipPath='none'; done&&done(); } };
  requestAnimationFrame(frame); }
/* LEVEL UP · with an evolution: Pixel Wash from his old card to the new rarity, then a big LEVEL X stamp slams down.
   Without one: LEVEL X flies in and sticks onto his card like a sticker. */
function pxNextLevel(prev){
  if((!prev && document.querySelector('.pxlv')) || !PXQ.length) return;
  if(document.querySelector('.po,#pfx,.pxd')){ setTimeout(pxNextLevel, 600); return; }   // level-ups wait for the Daily EXP pop-up to close
  /* Dec 17 PM: two or more cards levelling up at once (a pack, a Fantasy Team EXP reward) → one Scoreboard summary instead of a
     level-up per card. A single card still gets its own animation. */
  /* Dec 28 (Dave): also when more level-ups are waiting after one card's animation (Dan saw one animation per card) */
  if(PXQ.length>1 && window.pxMulti){ const by=new Map();
    for(const q of PXQ.splice(0)){ const m=by.get(q.n); if(!m) by.set(q.n,{n:q.n, xp:q.xp||0, from:q.lv0||Math.max(1,q.lv-1), lv:q.lv, r:q.from, evo:q.evo||null, why:q.why});
      else { m.xp+=q.xp||0; m.lv=Math.max(m.lv,q.lv); if(q.evo) m.evo=q.evo; } }
    const L=[...by.values()];
    if(L.length>1){ pxMulti(L,'list'); return; }
    const m=L[0]; PXQ.push({n:m.n, lv:m.lv, evo:m.evo, from:m.r, why:m.why}); }
  const {n, lv, evo, from, why}=PXQ.shift(), p=P(n), E=evo?CRK[evo]:null, next=pxLv(n).evo;
  document.getElementById('pxbd')?.remove();
  const more=PXQ.length;
  const o=overlay(`<div class="pxlv ${evo?'lvev':'lvnv'} st-${PX_STAMP}">
    <div class="pxc" id="pxc"><div class="wbox">${pcard(n,{noTap:1,r:evo?from:shownR(n)})}${evo?`<div class="wtop">${pcard(n,{noTap:1,r:evo})}</div>`:''}</div>
      <div class="lvstamp"><small>LEVEL</small><b>${lv}</b></div></div>
    <p class="pxmsg">${why==='Trade Evolution Bonus'?'<span style="display:block;color:var(--gold);margin-bottom:6px">★ TRADE EVOLUTION BONUS ★</span>':''}${evo?`<b style="color:${E.c}">${p.n.toUpperCase()} EVOLVED!</b><br>NEW CARD: <b style="color:${E.c}">${E.n}</b>`:`${p.n.toUpperCase()} reached <b>LEVEL ${lv}</b>`}
      ${lv>=LV_MAX?'<br>MAX LEVEL':next?`<br><small>${next.n} AT LEVEL ${next.lv}</small>`:''}</p>
    <div class="acts"><button class="btn" id="okx">${evo?'SWEET ▶':yay()+' ▶'}</button>${more?`<button class="btn ghost" id="skx">SKIP ANIMATIONS · ${more} MORE</button>`:''}</div></div>`, true);
  /* Dec 16: the next level-up replaces this one in the same tick, so the page underneath never shows between them */
  if(prev){ o.style.animation='none'; o.style.background=getComputedStyle(prev).background; prev.remove(); }
  const box=o.querySelector('.pxlv'); attachTilt(box, ()=>o.querySelector('#pxc .wbox'), .6);
  const go=()=>box.classList.add('lvgo');
  if(evo){ const wb=o.querySelector('.wbox'), top=o.querySelector('.wtop'); setTimeout(()=>pxWash(wb, top, ()=>{ top.classList.add('pop'); go(); window.SFX?.('lvup'); }), 650); }
  else setTimeout(()=>{ go(); window.SFX?.('lvup'); }, 450);
  /* Dec 16: more level-ups waiting → keep the backdrop up in between, so the page doesn't flash through */
  o.querySelector('#okx').onclick=()=>{ if(PXQ.length){ pxNextLevel(o); return; } o.remove(); render(); };
  o.querySelector('#skx')?.addEventListener('click',()=>{ PXQ.length=0; o.remove(); render(); });
}
/* Dec 16 · LEVEL stamp options (Card Studio › LEVEL UP › TRY IT opens ?sample&pxdemo=<option>) */
const PX_STAMP = new URLSearchParams(location.search).get('pxdemo') || S.lvStamp || 'lift';   // Dec 16: Dave picked 2 · Slam, then Lift Off
if(/[?&]pxdemo=/.test(location.search)) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.tip,.dsplash').forEach(e=>e.remove());
  const ns=S.fl.act.filter(Boolean).slice(0,3); PXQ.push({n:ns[0],lv:7,evo:'ice',from:'neon'},{n:ns[1],lv:4,evo:null},{n:ns[2],lv:13,evo:'blackout',from:'ice'}); pxNextLevel(); }, 2200);

/* Dec 16: fill an EXP bar the right way. Gaining a level runs the bar to the end, starts it again from empty and fills
   to the new amount (never backwards), and a "+1 LV" pops up over the +EXP. */
function pxBarFill(r, L0, L1){ const i=r.querySelector('.xb i'), sm=r.querySelector('small'), up=L1.lv-L0.lv;
  const txt=()=>{ sm.textContent=`LV ${L1.lv} · ${L1.max?'MAX':`${L1.need} TO LV ${L1.lv+1}`}`; };
  r.classList.add('got');
  if(up<=0){ i.style.width=L1.pct+'%'; txt(); return; }
  i.style.transition='width .45s ease-in'; i.style.width='100%';
  setTimeout(()=>{ i.style.transition='none'; i.style.width='0%'; void i.offsetWidth; i.style.transition='width .5s ease-out'; i.style.width=(L1.max?100:L1.pct)+'%'; txt();
    const g=r.querySelector('.gx'); if(g && !r.querySelector('.plv')) g.insertAdjacentHTML('beforeend',`<em class="plv">+${up} LV</em>`); }, 470); }
window.pxBarFill = pxBarFill;
/* Fantasy: once a day, yesterday's starters collect their EXP */
function pxDaily(){ if(window.LAUNCH && LAUNCH.look && LAUNCH.locked.includes('cards')) return;
  if(S.pxDay===TODAY || !S.greeted || document.querySelector('#app>.ov,.greet,.vss')) return;
  const yest = (S.pxStarters||[]).filter(Boolean), sday = S.pxDay;
  S.pxDay=TODAY; S.pxStarters=(S.fl&&S.fl.act||[]).filter(Boolean); save();
  if(!yest.length) return;
  /* Dec 27: on the real league the EXP is half the Fantasy Points he really scored that day (players who didn't play get none) */
  let rows;
  if(typeof LIVE!=='undefined' && LIVE.on){ const ls=LIVE.E('leagueState')||{}, d=String(sday||'').replace(/-/g,''), fp={}, seen=new Set();
    for(const e of Object.values(ls.playerStats||{})){ if(String(e.date)!==d) continue; const k=e.pid+'_'+d; if(seen.has(k)) continue; seen.add(k); fp[String(e.pid)]=(+e.fp||0); }
    rows=yest.map(n=>{ const f=fp[String(LIVE.pid.get(n))]; return f==null?null:[n, Math.max(1, Math.round(f*.2))]; }).filter(Boolean);   // Dec 28: a fifth of his FP (was half)
    if(!rows.length) return; }
  else rows=yest.map(n=>[n, Math.max(4, Math.round((+P(n).f||8)*(.35+hsh(n+TODAY)*.3)))]);
  const o=overlay(`<div class="sheet pxd" style="--c:var(--green)"><h3>YESTERDAY'S STARTERS</h3><p>Every player you started yesterday earned EXP. Level them up to unlock add-ons for their cards.</p>
    <div class="pxrows">${rows.map(([n,x])=>{ const L=pxLv(n); return `<div class="pxr" data-n="${escA(n)}"><div class="cw">${scard(n,{noTap:1,noinj:1})}</div><div class="mid"><b>${P(n).n}</b>
      <div class="xb"><i style="width:${L.pct}%"></i></div><small>LV ${L.lv} · ${L.max?'MAX':`${L.need} TO LV ${L.lv+1}`}</small></div><span class="gx">+${x}</span></div>`; }).join('')}</div>
    <div class="acts"><button class="btn" id="col">COLLECT ${rows.reduce((a,r)=>a+r[1],0)} EXP ▶</button></div></div>`);
  o.querySelector('#col').onclick=()=>{
    rows.forEach(([n,x],i)=>{ const L0=pxLv(n); pxGain(n,x,'Fantasy starter',true); const r=o.querySelector(`.pxr[data-n="${CSS.escape(n)}"]`); if(r) pxBarFill(r, L0, pxLv(n)); });
    /* Dec 15: one press does it: the bars fill, then the pop-up closes by itself and any level-ups play after */
    const b=o.querySelector('#col'); b.textContent=yay()+'!'; b.disabled=true;
    setTimeout(()=>{ o.remove(); render(); pxNextLevel(); }, 1400);
  };
}

/* Duel: picking a player, and being right about him */
const cx_duelPick = duelPick;
duelPick = function(short, el){
  const had=S.done.duel; const r=cx_duelPick.apply(this, arguments);
  /* Dec 27: the real league's pick is saved first (async), so wait for it before checking */
  Promise.resolve(r).then(()=>setTimeout(()=>{ if(had || S.done.duel!==short) return; const d=[DUEL.a,DUEL.b].find(x=>x.short===short); if(!d) return;
    if(d.img || d.sub==='TEAM'){ teamDuelGift(d.team||d.short); return; }
    if(P(d.name).n) pxGain(d.name, 5, 'Duel pick'); }, 150));   // Dec 28: was 15
  return r;
};
/* Dec 27 (Dave): picking a team in a Team Duel gives you the Starter card of a player from that NBA team you don't have yet.
   Already have every player from that team → 40 Player EXP for one of them (you pick). */
const TEAM_DUEL_XP = 15;   // Dec 28: was 40
function teamDuelGift(t){
  if(!t || xpLocked()) return;
  const team = (typeof PL!=='undefined'?PL:[]).filter(p=>p.n && p.t===t), fresh = team.filter(p=>!met(p.n));
  if(fresh.length){ const pick = fresh[Math.floor(Math.random()*fresh.length)].n; collectStarter(pick, false, 'Team Duel pick'); return; }
  const names = team.slice().sort((a,b)=>(+b.f||0)-(+a.f||0)).map(p=>p.n).filter(n=>pxLv(n).lv<LV_MAX).slice(0,15);
  if(names.length && window.playerExpPick) setTimeout(()=>playerExpPick(TEAM_DUEL_XP, null, names, `You have every ${(TEAM_FULL[t]||t).toUpperCase()} card. <b class="pk1">TAP ONE PLAYER</b> from the team you picked. His card earns <b>${TEAM_DUEL_XP} EXP</b>.`, 'TEAM DUEL BONUS'), 600);
}
window.teamDuelGift = teamDuelGift;
const cx_ydSplash = ydSplash;
ydSplash = function(){
  const before=!!document.querySelector('.dsplash'); cx_ydSplash(); const g=document.querySelector('.dsplash');
  if(!before && g){ const hit=YDUEL.mine && YDUEL.mine===YDUEL.win.n, w=YDUEL.win.p||P(YDUEL.win.n);
    if(hit && w && w.n && !w.img){ const L=pxLv(w.n); g.querySelector('.yres').insertAdjacentHTML('afterend',`<div class="ybon">${w.s} +10 EXP · LV ${L.lv}</div>`);
      g.querySelector('#ygo').addEventListener('click',()=>pxGain(w.n, 10, 'Called the Duel'), {once:true}); } }
};
/* Challenge: everyone in a saved line-up */
const cx_lockedSplash = lockedSplash;
lockedSplash = function(picks){ cx_lockedSplash(picks); if(S.pxWlc!==WLC.pool+MU.week){ S.pxWlc=WLC.pool+MU.week; picks.forEach(n=>pxGain(n,5,'Challenge line-up',true)); save();
  if(!xpLocked()) document.querySelector('.lgl')?.insertAdjacentHTML('beforebegin',`<div class="lxp">+5 EXP TO EACH PLAYER</div>`); } };

/* (Dec 8: the 'who gets the EXP' daily reward is gone; the reward is just +1 card pack, see claim() in index.html) */

/* ── packs: any player, any rarity ── */
const PULL_ODDS = [['starter',62],['neon',20],['ice',10],['blackout',5],['mosaic',2.3],['gold',.7]];   // % per card
const PITY = 20;   // at most 20 packs between Mosaic/Gold pulls
const rollR = () => { let x=Math.random()*100; for(const [k,w] of PULL_ODDS){ if((x-=w)<0) return k; } return 'starter'; };
/* Dec 16 · three kinds of pack. STANDARD: 3 cards, normal odds (the daily pack). BIG: 5 cards, normal odds.
   RARE: 1 card, Neon or better guaranteed, with better odds of the top rarities. */
const RARE_ODDS = [['neon',55],['ice',25],['blackout',12],['mosaic',6],['gold',2]];
const rollRare = () => { let x=Math.random()*100; for(const [k,w] of RARE_ODDS){ if((x-=w)<0) return k; } return 'neon'; };
pullPack = function(type='std'){
  const N = type==='rare' ? 1 : type==='big' ? 5 : 3;
  const pool=PL.filter(p=>p.n), pick=()=>{ const top=pool.slice().sort((a,b)=>b.f-a.f); return Math.random()<.5 ? top[Math.floor(Math.random()*60)] : pool[Math.floor(Math.random()*pool.length)]; };
  const out=[];
  for(let i=0;i<N;i++){
    const p=pick(), x=!out.some(c=>c.x) && Math.random() < XR_P*(type==='rare'||type==='big'?2:1);   /* Dec 31 (Dan got two Arcades in one pack): never more than one pack-only card per pack */   /* Dec 30: Rare and Big packs find pack-only cards twice as often */
    out.push({v:'base', r:type==='rare'?rollRare():rollR(), x, c:{n:p.n, t:p.t, p:p.p, c:p.c, f:+p.f, id:0}}); }
  /* Dec 15 · the guarantee: 19 packs in a row without a Mosaic or Gold → this one has one (Gold 1 time in 4) */
  const HIT=['mosaic','gold'];
  if((S.dry||0) >= PITY-1 && !out.some(c=>HIT.includes(c.r))){ const lo=out.reduce((m,c,i)=>(CRK[c.r].i<CRK[out[m].r].i?i:m),0); out[lo].r = Math.random()<.25?'gold':'mosaic'; }
  return out.sort((a,b)=>(CRK[a.r]||{i:9}).i-(CRK[b.r]||{i:9}).i);
};
keep = function(pull){
  S.dry = pull.some(p=>p.r==='mosaic'||p.r==='gold') ? 0 : (S.dry||0)+1;
  return pull.map(p=>{ 
    const n=p.c.n, o=S.own[n] ||= {}; o.base=(o.base||0)+1;
    if(p.x){ const k='x_'+p.r, isNew=!got(n)[k]; if(isNew) unlockR(n,k); pxGain(n, XR_XP, isNew?'Pack Legend card':'Pack duplicate', true);
      if(typeof msNote==='function') try{ msNote('xr'); }catch(e){}
      return {...p, k, isNew, dupe:!isNew, copies:o.base}; }
    const isNew=!hasR(n,p.r);
    if(isNew) unlockR(n,p.r); else pxGain(n, DUPE_XP, 'Pack duplicate', true);
    return {...p, k:p.r, isNew, dupe:!isNew, copies:o.base}; });
};
cardHtml = (orig => function(c, v, extra={}){ return pcard(c.n,{r:extra.k||extra.r,noTap:1,noinj:1}).replace(/<\/div>$/, (extra.isNew?'<span class="newb">NEW</span>':'')+'</div>'); })(cardHtml);

/* ── CARDS help: the whole card system in one place (Cards page HELP button + Rules/Help CARDS tab) ── */
function cardHelpHtml(){
  const sec=(t,c,b)=>`<div class="rlsec"><div class="rlh" style="color:${c}">${t}</div>${b}</div>`;
  const row=(l,v)=>`<div class="rlr"><span>${l}</span><b>${v}</b></div>`;
  const note=t=>`<p class="rln">${t}</p>`;
  const who=myNames()[0]||PL.find(p=>p.n).n;
  return sec('HOW CARDS WORK','var(--gold)',`<p class="rln big">Every NBA player has twelve cards: six you evolve into, and six rare Legend cards found only in packs. Use a player anywhere in the app to collect his STARTER card. Open packs for any rarity. As he earns EXP his card levels up, and at certain levels it EVOLVES into the next rarity.</p>`)
   +sec('THE SIX RARITIES','var(--gold)',`<div class="ladder">${CR.map(r=>`<div><div class="cw">${pcard(who,{r:r.k,noTap:1})}</div><b style="color:${r.c}">${r.n}</b><small>${r.lv>1?'LV '+r.lv:'COLLECT'}</small></div>`).join('')}</div>`
      +CR.map(r=>row(r.n, r.lv>1?`Evolves at LV ${r.lv}`:'Use him anywhere')).join('')
      +note(`Cards level up to LV ${LV_MAX}. A rarity you pull from a pack is yours right away; if you already have it, evolving to it later just gives you nothing new.`))
   +sec('LEGEND CARDS','#ff5fbf',`<div class="ladder">${XR.map(x=>CRK[x.k]).map(r=>`<div><div class="cw">${pcard(who,{r:r.k,noTap:1})}</div><b style="color:${r.c}">${r.n}</b><small>PACKS</small></div>`).join('')}</div>`
      +note(`Each one is the rare twin of a card above (Arcade, Nightclub, Black Ice, Marble, Tapestry, Platinum). They're found only in packs, about 1 card in 50 (twice as often in Rare and Big packs, never more than one a pack), and they don't evolve. Each is its own card to show off and customize. Pulling one gives that player +${XR_XP} EXP, even if you already have it.`))
   +sec('COLLECT HIS STARTER CARD','var(--green)',`${row('Draft him','Fantasy')}${row('Pick him up or trade for him','Fantasy')}${row('Pick him','Duel')}${row('Put him in your line-up','Challenge')}`)
   +sec('EARNING EXP','var(--green)',`${row('Start him in Fantasy','EXP every day he plays')}${row('Pick him in a Duel','+5 EXP')}${row('Call the Duel right','+10 EXP')}${row('Put him in your Challenge line-up','+5 EXP')}${row('Pull a card you already have',`+${DUPE_XP} EXP`)}`)
   +sec('PACKS','var(--orange)',`${row('Cards per pack','5')}${row('Earn a pack','Daily Card Pack (holds 2) · Missions')}${PULL_ODDS.map(([k,w])=>row(CRK[k].n+' odds',w+'%')).join('')}${row('Guarantee','A Blackout or Gold at least every '+PITY+' packs')}${note('Every pack is printed with the run it came from.')}`);
}
function cardHelp(){ const o=overlay(`<div class="sheet chelp" style="--c:var(--gold)"><h3>ⓘ CARDS · HELP</h3><div class="rules">${cardHelpHtml()}</div><div class="acts"><button class="btn" id="hx">GOT IT</button></div></div>`); o.querySelector('#hx').onclick=()=>o.remove(); }

/* ── CARDS (the collection page) · search, filter and sort ── */
const CL_DEF = {q:'', col:'got', fan:'mine', sort:'rar', dir:-1, team:''};   // Dec 15: Collected · Rarity, highest first · Dec 19 (Dan): opens on My Fantasy so a phone isn't loaded with every card
const CL = {...CL_DEF};
const clRank = n => met(n) ? Math.max(...rarities(n).map(r=>CRK[r]?CRK[r].i:0)) : -1;   // Dec 17: the RAREST card he has (Gold › Mosaic › Ink › Ice › Neon › Starter), not the latest one
function clList(){
  const q=CL.q.trim().toLowerCase(), mine=new Set(myNames());
  let L=PL.filter(p=>p.n && (CL.fan!=='mine'||mine.has(p.n)) && (!CL.team||p.t===CL.team) && (!q||p.n.toLowerCase().includes(q))
    && (CL.col==='all' || (CL.col==='got') === met(p.n)));
  const last=p=>{ const t=p.n.trim(), i=t.indexOf(' '); return (i>0?t.slice(i+1):t).toLowerCase(); };
  const key={name:p=>last(p), fp:p=>+p.f||0, rar:p=>clRank(p.n)*1000+pxXp(p.n), tot:p=>(met(p.n)?rarities(p.n).length:0)*100000+clRank(p.n)*1000+pxXp(p.n), recent:p=>{ const x=S.px[p.n]||{}; return Math.max(+x.at||0, ...Object.values(x.got||{}).map(v=>+v||0)); }}[CL.sort];
  L.sort((a,b)=>{ const x=key(a), y=key(b); return (x<y?-1:x>y?1:0)*CL.dir || a.n.localeCompare(b.n); });
  return L.slice(0, 120);
}
function clGrid(){ const L=clList();
  return L.length ? L.map(p=>{ const m=met(p.n), L2=pxLv(p.n), have=new Set(rarities(p.n));
    return `<button class="cli ${m?'':'unmet'}" data-cp="${escA(p.n)}"><div class="cw lz"></div><b>${p.s}</b>
      <span class="rpips">${CR.map(r=>`<i style="${have.has(r.k)?`background:${r.c}`:''}" title="${r.n}"></i>`).join('')}</span>
      <small>${m?`LV ${L2.lv}${L2.max?' · MAX':''}`:'NOT YET'}</small></button>`; }).join('')
    : `<p class="clnone">No cards match. Try another filter.</p>`; }
/* Dec 19: Dan's iPhone drew the Cards page as broken tiles and froze: up to 120 full cards (each ~20 blended,
   filtered layers) were on the page at once and Safari ran out of graphics memory. Now a card is only drawn while
   it's near the screen, and taken down again once it's far away, so a big collection costs the same as a small one. */
/* card backs of players you haven't met: one picture shared by every tile, not a fresh copy of the drawing in each */
let _cbUrl=null, _cbSrc=null;
const cbImgUrl = () => { const svg=window.cbCur?cbCur():CARD_BACK; if(svg!==_cbSrc){ _cbSrc=svg; try{ _cbUrl && URL.revokeObjectURL(_cbUrl); _cbUrl=URL.createObjectURL(new Blob([svg.includes('xmlns=')?svg:svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"')],{type:'image/svg+xml'})); }catch(e){ _cbUrl=null; } } return _cbUrl; };
const clCardHtml = n => met(n) ? pcard(n,{noTap:1,noinj:1}) : (u=>u?`<div class="cbk"><img src="${u}" alt="" decoding="async"></div>`:`<div class="cbk">${window.cbCur?cbCur():CARD_BACK}</div>`)(cbImgUrl());
let _clIO=null, _clOut=null;
function clLazy(g){
  if(!g) return;
  _clIO && _clIO.disconnect(); _clOut && _clOut.disconnect();
  const cws=[...g.querySelectorAll('.cli .cw.lz')];
  if(!('IntersectionObserver' in window)){ cws.forEach(w=>{ w.innerHTML=clCardHtml(w.parentElement.dataset.cp); w.classList.remove('lz'); }); return; }
  const root=g.closest('.screen')||null;   // the page scrolls inside .screen: watch that, or the 500px head start is lost
  const mount=w=>{ if(!w.classList.contains('lz')) return; w.innerHTML=clCardHtml(w.parentElement.dataset.cp); w.classList.remove('lz'); w.style.height=''; };
  const unmount=w=>{ if(w.classList.contains('lz')) return; const h=w.offsetHeight; w.innerHTML=''; w.classList.add('lz'); if(h) w.style.height=h+'px'; };
  _clIO=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) mount(e.target); }), {root, rootMargin:'350px 0px'});
  _clOut=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting) unmount(e.target); }), {root, rootMargin:'1000px 0px'});
  cws.forEach(w=>{ _clIO.observe(w); _clOut.observe(w); });
}
function collection(){
  const all=PL.filter(p=>p.n), metN=all.filter(p=>met(p.n)).length, tot=all.length*CR.length, have=all.reduce((a,p)=>a+(met(p.n)?rarities(p.n).length:0),0);
  const sets=all.filter(p=>met(p.n) && rarities(p.n).length>=CR.length).length;   // Dec 14: a complete set = all 6 evolutions of one player
  const nf=clActive();
  return topBar()+`<div class="screen"><div class="mode cl" style="--mc:var(--gold)"><div class="mhead"><h1>CARDS</h1><span class="clp">${(100*have/tot).toFixed(1)}%</span><button class="qhelp" aria-label="Help" onclick="cardHelp()">?</button></div>
    <div class="panel clsum"><div class="clst c3"><div><b>${metN}</b><span>PLAYERS</span><small>OF ${all.length}</small></div><div><b>${have}</b><span>CARDS</span><small>OF ${tot.toLocaleString()}</small></div><div><b>${sets}</b><span>COMPLETE SETS</span><small>OF PLAYER CARDS</small></div></div>
      <div class="xb big"><i style="width:${100*have/tot}%"></i></div></div>
    <div class="panel packs2"><div class="minipack2">${(window.pfPackHtml&&pfPackHtml(150))||''}${S.packs?`<i class="pkn">${S.packs}</i>`:''}</div><div class="pk2t"><b>${S.packs?`${S.packs} PACK${S.packs>1?'S':''} TO OPEN`:'NO PACKS RIGHT NOW'}</b><small>${S.packs&&window.pkHeld?['rare','big','std'].filter(t=>pkHeld(t)).map(t=>`${pkHeld(t)} ${({rare:'RARE',big:'BIG',std:'STANDARD'})[t]}`).join(' · '):'Finish Missions to earn new packs.'}</small></div>
      ${S.packs?'<button class="btn" onclick="openPack()">OPEN ▶</button>':`<button class="go pv" onclick="S.packs=(S.packs||0)+1;save();render()">+1 (PREVIEW)</button>`}</div>
    <div class="cltool"><button class="clsbtn" onclick="clSearch()">⚙ FILTER${nf?'<i class="dot"></i>':''}</button>${typeof dcToggle==='function'?'<button class="clsbtn dcbtn" onclick="dcPop()">DISPLAY CASE</button>':''}<span>Tap Card To Customize</span></div>
    <div class="clg" id="clg">${clGrid()}</div>
  </div></div>`;
}
/* Dec 14: search + filters + sort live in a pop-up behind a small SEARCH button (like Waivers) */
function clActive(){ return ['q','col','fan','team'].filter(k=>CL[k]!==CL_DEF[k]).length; }   // how many filters differ from the default view
function clFiltersHtml(){
  const seg=(k,opts)=>`<div class="clseg">${opts.map(([v,l])=>`<button class="${CL[k]===v?'on':''}" data-f="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const sb=(v,l)=>`<button class="${CL.sort===v?'on':''}" data-s="${v}">${l}${CL.sort===v?(CL.dir>0?' ▲':' ▼'):''}</button>`;
  return `<input id="clq" type="search" placeholder="Search by name..." value="${escA(CL.q)}" autocomplete="off">
      <div class="clrow"><span>COLLECTION</span>${seg('col',[['got','COLLECTED'],['miss','MISSING'],['all','ALL']])}</div>
      <div class="clrow"><span>FANTASY</span>${seg('fan',[['mine','MY TEAM'],['all','ALL PLAYERS']])}</div>
      <div class="clrow"><span>SORT</span><div class="clseg">${sb('recent','RECENT')}${sb('name','NAME')}${sb('fp','FP/G')}${sb('rar','RARITY')}${sb('tot','# CARDS')}</div></div>
      <div class="clrow"><span>NBA TEAM</span><select id="clteam"><option value="">ALL 30 TEAMS</option>${Object.keys(TEAM_FULL).sort((a,b)=>TEAM_FULL[a].localeCompare(TEAM_FULL[b])).map(t=>`<option value="${t}" ${CL.team===t?'selected':''}>${TEAM_FULL[t].toUpperCase()}</option>`).join('')}</select></div>`;
}
function clSearch(){
  const o=overlay(`<div class="sheet clsheet" style="--c:var(--gold)"><h3>⚙ FILTER CARDS</h3><div class="clf" id="clfp">${clFiltersHtml()}</div>
    <div class="acts"><button class="btn alt" id="clreset">CLEAR</button><button class="btn" id="cldone">SHOW <span id="cln"></span> CARDS</button></div></div>`);
  const grid=()=>{ const g=document.getElementById('clg'); if(g){ g.innerHTML=clGrid(); clLazy(g); g.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>openCardProfile(b.dataset.cp)); }
    const n=o.querySelector('#cln'); if(n) n.textContent=document.querySelectorAll('#clg [data-cp]').length;
    const sb=document.querySelector('.clsbtn'); if(sb) sb.innerHTML=`⚙ FILTER${clActive()?`<i>${clActive()}</i>`:''}`; };
  const wire=()=>{ const p=o.querySelector('#clfp');
    const q=p.querySelector('#clq'); q.oninput=()=>{ CL.q=q.value; grid(); };
    p.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{ CL[b.dataset.f]=b.dataset.v; redo(); });
    p.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ const k=b.dataset.s; if(CL.sort===k) CL.dir*=-1; else { CL.sort=k; CL.dir=k==='name'?1:-1; } redo(); });
    const t=p.querySelector('#clteam'); t.onchange=()=>{ CL.team=t.value; redo(); }; };
  const redo=()=>{ o.querySelector('#clfp').innerHTML=clFiltersHtml(); wire(); grid(); };
  o.querySelector('#clreset').onclick=()=>{ Object.assign(CL,CL_DEF); redo(); };
  o.querySelector('#cldone').onclick=()=>o.remove();
  wire(); grid();
}
/* ── CARD BACKS (Dec 15) ─────────────────────────────────────────────────────────────────────────────────
   Default: Card Studio's blue & red STANDARD back on the parquet floor from the Celtics Team Series.
   One back for all your cards (shown when opening packs). The 30 Team Series backs come later as rewards:
   for now they're listed, locked. */
const CB_TEAMS = Object.keys(TEAM_FULL).sort();
const _cb = {};
function cbSvg(k){ if(_cb[k]) return _cb[k]; const B=window.BACKS2; if(!B) return typeof CARD_BACK!=='undefined'?CARD_BACK:'';
  return _cb[k] = k==='std' ? B.finalCourt({pal:B.FINAL_PAL, id:'cbstd', parquet:true, underlay:true})
                            : B.finalCourt({pal:B.teamPal(k), id:'cb'+k, parquet:k==='BOS', underlay:true}); }
const cbOwned = k => k==='std' || (S.backs||[]).includes(k);
window.cbCur = () => cbSvg(cbOwned(S.cardBack)?S.cardBack:'std');
function cardBackPick(){
  const cur=cbOwned(S.cardBack)?S.cardBack:'std';
  const tile=k=>{ const own=cbOwned(k); return `<button class="cbt ${k===cur?'on':''} ${own?'':'lk'}" data-k="${k}" ${own?'':'disabled'}><div class="cbi">${cbSvg(k)}${own?'':'<span class="cblock">🔒</span>'}</div><span>${k==='std'?'STANDARD':k}</span></button>`; };
  const o=overlay(`<div class="sheet cbsheet" style="--c:#3cf"><h3>🂠 CARD BACK</h3><p>Locked Card Backs are earned as Rewards.</p>
    <div class="cbg">${tile('std')}${CB_TEAMS.map(tile).join('')}</div><div class="acts"><button class="btn" id="cbok">DONE</button></div></div>`);
  o.querySelectorAll('.cbt:not(.lk)').forEach(b=>b.onclick=()=>{ S.cardBack=b.dataset.k; save(); o.querySelectorAll('.cbt').forEach(x=>x.classList.toggle('on',x===b)); say('Card back set');
    /* Dec 17: Profile behind the pop-up shows the new back straight away */
    const pi=document.querySelector('.cbprof .cbpi'); if(pi){ pi.innerHTML=cbCur()+'<i class="cbpen">✏️</i>'; const nb=document.querySelector('.cbprof b'); if(nb) nb.textContent=b.dataset.k==='std'?'STANDARD':b.dataset.k+' TEAM SERIES'; } });
  o.querySelector('#cbok').onclick=()=>{ o.remove(); render(); };   // Dec 17: Profile shows the new back straight away
}
SCREENS.cards = collection;
AFTER.cards = (prev => () => { prev && prev();
  const g=()=>document.getElementById('clg'), wire=()=>g()?.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>openCardProfile(b.dataset.cp));
  wire(); clLazy(g()); })(AFTER.cards);

/* ── CARD PROFILE (Cards page only) · the WORKBENCH from Card Customize: his card on a lit pod, flip through
   his six rarities with the arrows, DISPLAY the one you want. Locked ones show how to unlock them. ── */
function openCardProfile(n, start){
  const p=P(n); if(!p||!p.n) return;
  let i=ALLR.findIndex(r=>r.k===(start||shownR(n))); if(i<0) i=0;
  const o=overlay(`<div class="sheet cprof" style="--c:#3cc4ff"><div class="bench"><div class="bt">CARD STUDIO<span>${p.n.toUpperCase()}</span></div><div id="cpb"></div></div></div>`);
  const host=o.querySelector('#cpb');
  const draw=()=>{ const r=ALLR[i], ok=hasR(n,r.k), L=pxLv(n), on=shownR(n)===r.k;
    /* Dec 31 (Dave): the line under the card type is always there (★ CURRENT, a dash, or how to unlock), same size, so nothing shifts while you scroll; no emojis */
    const why = ok ? (on?'<span class="pk">★ CURRENT</span>':'<span class="pk dash">—</span>') : r.x ? `<span class="lkt">LEGEND CARD · FOUND ONLY IN PACKS</span>` : r.lv>1 ? `<span class="lkt">EVOLVES AT LEVEL ${r.lv}${met(n)?` · ${xpAt(r.lv)-L.xp} EXP TO GO`:''}</span>` : `<span class="lkt">USE HIM ANYWHERE TO COLLECT IT</span>`;
    host.innerHTML=`<div class="pod"><div class="cwrap" id="cpc" style="${ok?'':'filter:saturate(.35) brightness(.6)'}">${pcard(n,{r:r.k,noTap:1,noinj:1})}</div>${ok?'':'<div class="cplock" aria-label="Locked"><span>🔒</span></div>'}</div>
      <div class="cplv"><span>LV ${L.lv}</span><div class="xb"><i style="width:${L.pct}%"></i></div><small>${!met(n)?'NOT COLLECTED YET':L.max?'MAX LEVEL':`${L.need} EXP TO LV ${L.lv+1}${L.evo?` · ${L.evo.n} AT LV ${L.evo.lv}`:''}`}</small></div>
      <div class="bpick"><button class="ar" data-d="-1" aria-label="Previous">◀</button><div class="plate2"><small>CARD · ${i+1} / ${ALLR.length}</small><b style="color:${r.c}">${r.n}</b><p>${why}</p></div><button class="ar" data-d="1" aria-label="Next">▶</button></div>
      <div class="dots">${ALLR.map((x,j)=>`${j===CR.length?'<em class="dsep"></em>':''}<i class="${j===i?'on':hasR(n,x.k)?'':'lk'}" style="${j!==i&&hasR(n,x.k)?`background:${x.c}`:''}"></i>`).join('')}</div>
      <div class="bacts"><button id="cpp">CUSTOMIZE</button><button class="go ${ok?'':'lk'} ${on?'ondsp':''}" id="cpd">${!ok?'LOCKED':on?'✓ CURRENT':'SHOW THIS CARD'}</button></div>
      ${typeof dcToggle!=='function'?'':ok?`<button class="dcbtn ${dcHas(n)?'on':''}" id="cpx">${dcHas(n)?'IN YOUR DISPLAY CASE · TAP TO REMOVE':'ADD TO YOUR DISPLAY CASE<br>ON THE "RIVALS" PAGE'}</button>`:`<button class="dcbtn off" disabled>OBTAIN CARD TO DISPLAY</button>`}`;   /* Dec 31: the button stays for every card, greyed out until you own it */
    attachTilt(host.querySelector('.pod'), ()=>host.querySelector('#cpc .kc6'), .8);
    host.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{ i=(i+(+b.dataset.d)+ALLR.length)%ALLR.length; draw(); });
    host.querySelector('#cpx')&&(host.querySelector('#cpx').onclick=()=>{ if(dcHas(n)){ dcToggle(n); } else dcToggle(n, r.k); draw(); });
    host.querySelector('#cpd').onclick=()=>{ if(!ok||on) return; (S.px[n] ||= {}).show=r.k; save(); cardShowSet(n,r.k); say(`${p.s||n} · ${r.n} card on display`); draw(); const gg=document.getElementById('clg'); if(gg){ gg.innerHTML=clGrid(); AFTER.cards(); } };
    /* Dec 14: CUSTOMIZE replaces PLAYER. Later it opens Overlay · Border · Name Plate · Sticker · Sleeve for this card */
    host.querySelector('#cpp').onclick=()=>{ const c=overlay(`<div class="sheet" style="--c:#3cc4ff"><h3>CUSTOMIZE · COMING SOON</h3><p>Soon you'll dress up each card you own: pick its <b>Overlay</b>, <b>Border</b>, <b>Name Plate</b>, <b>Sticker</b> and <b>Sleeve</b>.</p><div class="custl">${['OVERLAY','BORDER','NAME PLATE','STICKER','SLEEVE'].map(x=>`<span>🔒 ${x}</span>`).join('')}</div><div class="acts"><button class="btn" id="cok">GOT IT</button></div></div>`); c.querySelector('#cok').onclick=()=>c.remove(); };
  };
  draw();
}

/* ── player profile: his displayed card, his six cards, and a way to the workbench ── */
const cx_openPlayer = openPlayer;
openPlayer = function(n, actions=[]){
  cx_openPlayer(n, actions);
  const box=[...document.querySelectorAll('.ov .pbox')].pop(); if(!box) return;
  const top=box.querySelector('.pb-top .rc16'); if(top) top.outerHTML=`<div class="pbc">${pcard(n,{noTap:1})}</div>`;
  const pc=box.querySelector('.pbc'); if(pc) attachTilt(pc, ()=>pc.querySelector('.kc6'), .8);
  const sec=document.createElement('div'); sec.className="pxsec";
  const draw=()=>{ const L=pxLv(n), sh=shownR(n);
    sec.innerHTML=`<div class="cap">CARD LEVEL</div><div class="pxlvrow"><span class="lvg big ${L.max?'max':''}">${L.lv}</span><div style="flex:1"><div class="xb"><i style="width:${L.pct}%"></i></div>
      <small>${!met(n)?'USE HIM ANYWHERE TO COLLECT HIS STARTER CARD':L.max?'MAX LEVEL':`${L.xp.toLocaleString()} / ${L.hi.toLocaleString()} EXP${L.evo?` · EVOLVES TO ${L.evo.n} AT LV ${L.evo.lv}`:''}`}</small></div></div>
      <div class="cap">CARD EVOLUTIONS <span style="color:var(--t3)">· TAP TO DISPLAY</span></div>
      <div class="evrow">${CR.map(r=>{ const ok=hasR(n,r.k); return ok
        ? `<button class="evc ${r.k===sh?'on':''}" data-r="${r.k}"><div class="cw">${pcard(n,{r:r.k,noTap:1,noinj:1})}</div><small style="color:${r.c}">${r.n}</small></button>`
        : `<div class="evc lk"><div class="evlk"><b>${r.n}</b><i>🔒</i><small>${r.lv>1?'LV '+r.lv:'COLLECT'}</small></div><small>${r.n}</small></div>`; }).join('')}</div>
      <div class="cap">LEGEND CARDS <span style="color:var(--t3)">· TAP TO DISPLAY</span></div>
      <div class="evrow">${XR.map(x=>CRK[x.k]).map(r=>{ const ok=hasR(n,r.k); return ok
        ? `<button class="evc ${r.k===sh?'on':''}" data-r="${r.k}"><div class="cw">${pcard(n,{r:r.k,noTap:1,noinj:1})}</div><small style="color:${r.c}">${r.n}</small></button>`
        : `<div class="evc lk xr"><div class="evlk"><b>${r.n}</b><i>🔒</i><small>PACKS</small></div><small>${r.n}</small></div>`; }).join('')}</div>
      <button class="btn cust" id="cust">🛠 CUSTOMIZE CARD ▶</button>`;
    sec.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ (S.px[n] ||= {}).show=b.dataset.r; save(); cardShowSet(n,b.dataset.r); if(pc){ pc.innerHTML=pcard(n,{noTap:1}); } draw(); render(); });
    sec.querySelector('#cust').onclick=()=>{ document.querySelectorAll('.ov').forEach(x=>x.remove()); go('cards'); setTimeout(()=>openCardProfile(n),120); };
  };
  draw(); box.appendChild(sec);
};

/* hooks */
/* collecting STARTER cards: anyone on your roster (drafted, picked up, traded for) is collected quietly; a draft pick says so */
const cx_render = render;
render = function(){ const r=cx_render.apply(this, arguments); try{ for(const n of myNames()) if(n && !met(n)) collectStarter(n, !!(window.LAUNCH && LAUNCH.starterOnly()), 'roster'); }catch(e){} return r; };
if(typeof drPick==='function'){ const cx_drPick=drPick; drPick=function(n, auto){ const who=drOnClock(); const r=cx_drPick.apply(this, arguments); if(who===0) collectStarter(n); return r; }; }
AFTER.cards = (prev => () => { prev && prev(); setTimeout(()=>{ if(cur==="cards") pxDaily(); }, 400); })(AFTER.cards);

document.head.insertAdjacentHTML('beforeend', `<style>
.cl .mhead{align-items:center}.cl .mhead .clp{margin-left:auto}
.chbtn{font:inherit;font-size:5.5px;padding:6px 8px;border-radius:12px;border:2px solid var(--gold);background:var(--card);color:var(--t1);cursor:pointer;white-space:nowrap}
.packs2{display:flex;align-items:center;gap:12px;padding:10px 12px!important}
.packs2 .minipack2{flex:none;position:relative;width:52px;height:74px;margin:0 6px}.packs2 .minipack2 .pfmini{position:absolute;left:0;top:0;width:150px;transform:scale(.34) rotate(-6deg);transform-origin:0 0}.packs2 .minipack2 .q-pk{animation:none!important}.packs2 .minipack2 .pkn{position:absolute;right:-8px;top:-6px;background:var(--red);color:#fff;font:normal 9px var(--px,monospace);border-radius:10px;padding:4px 6px;box-shadow:0 2px 0 #0006;z-index:3}
.packs2 .pk2t{flex:1;min-width:0}.packs2 .pk2t b{display:block;font-weight:normal;font-size:7px;margin-bottom:6px}.packs2 .pk2t small{display:block;font-size:5px;line-height:1.8;color:var(--t2)}
.packs2 .btn{flex:none;width:auto;font-size:7px;padding:9px 10px}.packs2 .go.pv{flex:none;width:auto;max-width:30%;white-space:normal;line-height:1.6;font-size:5px;padding:7px 8px;background:var(--card);color:var(--t2);border-color:var(--edge)}
.chelp{max-height:min(84vh,calc(100% - 24px));overflow:auto}.chelp .rules{text-align:left;margin-top:6px}.chelp .ladder{margin:4px 0 10px}
/* the card at small sizes */
.tcard.pc{box-shadow:0 0 0 2px #000,0 4px 10px rgba(0,0,0,.45)}
.tcard.mini{padding:6%;border-radius:7%/5%}
.tcard.pc{height:auto!important;aspect-ratio:5/7}
.tcard.pc .in{position:absolute;left:5%;right:5%;top:3.6%;bottom:3.6%;height:auto}
.tcard.pc.mini .in{left:6%;right:6%;top:4.3%;bottom:4.3%}
.tcard.mini .in{border-radius:5%/3.6%}
.tcard .lvg{position:absolute;top:-1px;left:-1px;z-index:8}
.lvg{display:grid;place-items:center;min-width:15px;height:15px;padding:0 2px;font-size:6px;color:#000;background:#7dffa0;border:2px solid #000;border-radius:3px;font-family:var(--px)}
.lvg.max{background:linear-gradient(135deg,#ff5fbf,#ffd93d,#39ff6a,#4adfff);animation:holo 3s linear infinite;background-size:300% 300%}
.lvg.big{min-width:30px;height:30px;font-size:11px;border-radius:6px}
@keyframes spin{to{filter:hue-rotate(360deg)}}
/* wrapper that turns any portrait slot into a card slot */
.cw{position:relative;background:none!important;border:0!important;outline:0!important;height:auto!important;aspect-ratio:5/7!important;overflow:visible!important;border-radius:0!important;box-shadow:none!important;padding:0!important}
.cw>.tcard{width:100%;height:100%}
.cw>span:not(.lvg){z-index:9}
.rc16 .lvg{position:absolute;left:1px;top:1px;z-index:5;min-width:11px;height:11px;font-size:5px;border-width:1px}
.xb{position:relative;height:6px;background:#0a1226;border:1px solid #000;box-shadow:0 0 0 1px #2a3b64;overflow:hidden}
.xb i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#39ff6a,#7dffa0);transition:width 1s ease-out}
.xb em{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(90deg,#ffd93d 0 3px,#f5a623 3px 6px);opacity:.85;animation:blink 1s steps(2) infinite}
.xb.big{height:10px;margin-top:10px}.xb.big i{background:linear-gradient(90deg,#ffd93d,#f5a623)}
/* level up */
.pxlv{text-align:center;width:min(300px,86%)}
.ncmulti{width:min(360px,92%)}.ncmh{font-size:12px;color:#39ff6a;margin:0 0 12px;text-shadow:2px 2px 0 #000}.ncg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;max-height:60vh;overflow:auto;padding:4px}
.nci{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}.nci .cw{width:100%}.nci b{font-size:6px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.nci small{font-size:4.5px;line-height:1.6;color:#39ff6a}
#pxbd{position:absolute;inset:0;z-index:39;background:radial-gradient(circle at 50% 38%,#16205a,#060a1c 70%)}
/* Dec 16 · LEVEL stamp options */
.pxlv.st-corner .lvstamp{left:auto;top:auto;right:-6%;bottom:-4%;transform:rotate(-8deg) scale(.55);transform-origin:100% 100%}
.pxlv.st-corner.lvgo .lvstamp{animation:lvcorner .5s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes lvcorner{0%{opacity:0;transform:rotate(-8deg) scale(1.6)}100%{opacity:1;transform:rotate(-8deg) scale(.55)}}
.pxlv.st-lift.lvgo .lvstamp{animation:lvslam .5s cubic-bezier(.2,1.6,.4,1) forwards,lvlift .7s 1.5s cubic-bezier(.5,0,.8,.4) forwards}
@keyframes lvlift{0%{opacity:1;transform:translate(-50%,-50%) rotate(-8deg) scale(1)}100%{opacity:0;transform:translate(-50%,-260%) rotate(6deg) scale(1.25)}}
.pxlv.st-fade.lvgo .lvstamp{animation:lvslam .5s cubic-bezier(.2,1.6,.4,1) forwards,lvfade .6s 1.5s ease forwards}
@keyframes lvfade{0%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) rotate(-8deg) scale(1)}}
.pxlv.st-small .lvstamp{top:50%}.pxlv.st-small.lvgo .lvstamp{animation:lvsmall .5s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes lvsmall{0%{opacity:0;transform:translate(-50%,-50%) rotate(-8deg) scale(1.8)}100%{opacity:1;transform:translate(-50%,-50%) rotate(-8deg) scale(.5)}}
.pxlv.st-tag .lvstamp{left:-7%;top:4%;transform:rotate(-12deg);padding:5px 10px 6px;border-width:3px;border-radius:6px}.pxlv.st-tag .lvstamp b{font-size:20px;margin-top:3px}.pxlv.st-tag .lvstamp small{font-size:6px}
.pxlv.st-tag.lvgo .lvstamp{animation:lvtag .45s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes lvtag{0%{opacity:0;transform:translateX(-60%) rotate(-12deg)}100%{opacity:1;transform:rotate(-12deg)}}
.pxlv.st-under .lvstamp{top:auto;bottom:-25%;transform:translate(-50%,0) scale(.6)}
.pxlv.st-under.lvgo .lvstamp{animation:lvunder .5s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes lvunder{0%{opacity:0;transform:translate(-50%,-140%) scale(.6)}100%{opacity:1;transform:translate(-50%,0) scale(.6)}}
.pxlv.st-under .pxmsg{margin-top:44px}
/* Dec 15: solid backdrop so the level-up text reads cleanly over any page */
#app>.ov:has(.pxlv){background:radial-gradient(circle at 50% 38%,#16205a,#060a1c 70%)!important;backdrop-filter:none}
.pxlv .rib{font-size:14px;color:var(--gold);text-shadow:3px 3px 0 #000;margin-bottom:16px;animation:lisPop .5s steps(5) both}
.pxlv .pxc{width:62%;margin:0 auto;perspective:900px}
.pxlv p{font-size:7px;line-height:2;color:var(--t2);margin:16px 0}.pxlv p b{font-weight:normal;color:var(--t1)}
.pxlv .acts{display:flex;flex-direction:column;gap:8px}
/* starters sheet + reward */
.pxrows,.rlist{display:flex;flex-direction:column;gap:6px;max-height:46vh;overflow:auto;margin:10px 0}
.pxrows>*,.rlist>*{flex:none}
.pxr{display:grid;grid-template-columns:30px 1fr auto;gap:10px;align-items:center;padding:4px 6px;border-radius:6px;background:rgba(0,0,0,.25)}
.pxr .mid b{display:block;font-weight:normal;font-size:6.5px;margin-bottom:5px}.pxr small,.rp small{display:block;font-size:5px;color:var(--t3);margin-top:4px}
.pxr .gx{font-size:8px;color:var(--green)}.pxr.got .gx{animation:lisPop .4s steps(4)}
.rbtn,.rp{display:grid;align-items:center;gap:10px;width:100%;text-align:left;font:inherit;color:var(--t1);border:2px solid var(--edge);background:var(--card);border-radius:8px;padding:6px 8px;cursor:pointer}
.rbtn{grid-template-columns:44px 1fr auto;margin-top:12px;border-color:var(--gold)}.rbtn b,.rp b{display:block;font-weight:normal;font-size:7px;margin-bottom:5px}.rbtn small{font-size:5.5px;color:var(--t2)}
.rbtn .bv canvas{width:44px;height:44px}.rbtn i{font-style:normal;color:var(--gold)}
.rp{grid-template-columns:32px 1fr}.rp.up{border-color:var(--green)}.rp u{text-decoration:none;color:var(--green)}
.rwd .sec{font-size:6px;color:var(--t3);margin-top:14px}
/* lightbox additions */
.pbc{width:110px;flex:none}
.pxsec{margin-top:4px}
.pxlvrow{display:flex;align-items:center;gap:10px}.pxlvrow small{display:block;font-size:5.5px;color:var(--t2);margin-top:6px;line-height:1.6}
.aons{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}
.aons button{font:inherit;border:2px solid var(--edge);background:var(--card);border-radius:6px;padding:7px 2px;cursor:pointer;color:var(--t2);text-align:center}
.aons button b{display:block;font-weight:normal;font-size:4.5px;line-height:1.5}.aons button small{display:block;font-size:4px;margin-top:4px;color:var(--t3)}
.aons button.on{border-color:var(--gold);color:var(--gold);background:rgba(255,217,61,.08)}.aons button.on small{color:var(--green)}
.aons button[disabled]{opacity:.45;cursor:default}
.evr{display:flex;flex-direction:column;gap:7px}.evr small{font-size:5px;line-height:1.8;color:var(--t3)}.evr small b{font-weight:normal;color:#e6d4ff}.evr .go{align-self:flex-start;text-decoration:none;background:#b36bff;border-color:#b36bff;color:#fff}
.vrow{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
.vrow button{position:relative;font:inherit;background:none;border:2px solid transparent;border-radius:6px;padding:2px;cursor:pointer;color:var(--t2)}
.vrow button.on{border-color:var(--gold);color:var(--gold)}.vrow button small{display:block;font-size:4px;margin-top:4px;white-space:nowrap}
.vrow button[disabled]{cursor:default}.vrow button[disabled] .cw{filter:grayscale(1) brightness(.35)}
.vrow .lk{position:absolute;left:0;right:0;top:28%;font-size:5px;line-height:1.8;color:#fff;text-align:center;z-index:9}
.howxp{font-size:5px;line-height:1.9;color:var(--t3);margin-top:10px}
.xlog{margin-top:8px}.xlog div{display:flex;justify-content:space-between;font-size:5.5px;color:var(--t2);padding:3px 0;border-bottom:1px solid #16223c}.xlog b{font-weight:normal;color:var(--green)}
/* collection */
.cl .clp{font-size:10px;color:var(--gold)}
.clst{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}
.clst b{display:block;font-weight:normal;font-size:12px;color:var(--gold)}.clst span{display:block;font-size:5px;color:var(--t1);margin-top:6px}.clst small{font-size:4.5px;color:var(--t3)}
.ladder{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;text-align:center}
.ladder b{display:block;font-weight:normal;font-size:5.5px;margin-top:6px;color:var(--t1)}.ladder small{font-size:4.5px;color:var(--t3)}
.clg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.cli{text-align:center;min-width:0}.cli b{display:block;font-weight:normal;font-size:5.5px;margin:6px 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cli small{display:block;font-size:4.5px;color:var(--t3);margin-top:4px}
.cli.unmet .cw{opacity:.85}
.ybon{font-size:7px;color:var(--green)}
.lxp{font-size:7px;color:var(--green);margin:-6px 0 10px}
</style>`);
render();

document.head.insertAdjacentHTML('beforeend', `<style>
/* ═══ THE card ═══ */
.tcard.pc{container-type:inline-size;border-radius:7%/5%}
.tcard.pc .fr{background:linear-gradient(160deg,#eef1f6,#aab3c4 45%,#d8dee8 60%,#8e98ab)}
.tcard.pc .fr::after{content:'';position:absolute;inset:0;background:radial-gradient(circle at calc(var(--px,.5)*100%) calc(var(--py,.3)*100%),rgba(255,255,255,.5),transparent 45%);mix-blend-mode:overlay}
.tcard.pc .in,.tcard.pc.mini .in{position:absolute;left:4.5%;right:4.5%;top:3.2%;bottom:3.2%;height:auto;display:flex;flex-direction:column;background:#05070d;border-radius:3.5cqw;box-shadow:inset 0 0 0 1px #000}
.tcard.pc .art{position:relative;inset:auto;flex:none;width:100%;aspect-ratio:1/1;overflow:hidden;background:var(--tc);border-bottom:.8cqw solid color-mix(in srgb,var(--tc) 70%,#fff)}
.tcard.pc .art>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.tcard.pc .art.logo{background:radial-gradient(circle,#fff 0,#e8ecf5 60%,#c9d0de)}.tcard.pc .art.logo>img{object-fit:contain;padding:14%}
.tcard.pc .nmp{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:2cqw 5cqw;overflow:hidden}
.tcard.pc .nt{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:2.4cqw;max-width:100%}
.tcard.pc .nt b{display:block;font-weight:normal;color:#fff;line-height:1;white-space:nowrap;text-shadow:0 .6cqw 0 #000}
.tcard.pc .nt b.f1{color:#dfe6f5;margin-bottom:-.8cqw}
.tcard.pc .nt small{display:block;line-height:1;white-space:nowrap;color:color-mix(in srgb,var(--tc) 45%,#fff)}
.tcard.pc .runb{position:absolute;right:2.5cqw;bottom:2.5cqw;width:9cqw;height:9cqw;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 .5cqw 0 rgba(0,0,0,.6))}
.tcard.pc .hf,.tcard.pc .jf,.tcard.pc .gl,.tcard.pc .sk{position:absolute;inset:0;pointer-events:none;display:none}
.tcard.pc .crt{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.16) 0 1px,transparent 1px 3px)}
/* SHINE */
.tcard.pc.u-shine .gl{display:block;z-index:4;mix-blend-mode:soft-light;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.75) 48%,transparent 62%);background-size:240% 240%;background-position:calc(var(--px,.5)*100%) 50%}
.tcard.pc.u-shine .glare{opacity:calc(var(--go,.2) + .25)}
/* GOLD FOIL: frame */
.tcard.pc.u-gold .fr{background:repeating-linear-gradient(115deg,rgba(255,255,255,0) 0 3px,rgba(255,250,220,.22) 3px 4px),
  linear-gradient(125deg,#5a3a00,#c8901a 18%,#fff2b0 30%,#d9a520 42%,#7a5200 55%,#f5d061 68%,#fff8d6 76%,#b07a10 88%,#5a3a00);
  background-size:100% 100%,320% 320%;background-position:0 0,calc(var(--px,.5)*100%) calc(var(--py,.5)*100%)}
/* HOLO FOIL: the name panel */
.tcard.pc.u-holo .hf{display:block;opacity:.38;mix-blend-mode:screen;
  background:repeating-linear-gradient(105deg,#ff5fbf 0%,#ffd93d 6%,#39ff6a 12%,#4adfff 18%,#b36bff 24%,#ff5fbf 30%);background-size:300% 300%;background-position:calc(var(--px,.5)*100%) calc(var(--py,.5)*100%);animation:holo 6s linear infinite}
/* JERSEY FOIL: bottom of the portrait */
.tcard.pc.u-jersey .jf{display:block;mix-blend-mode:color-dodge;opacity:.5;
  background:repeating-linear-gradient(105deg,color-mix(in srgb,var(--tc) 70%,#fff) 0%,#fff 6%,var(--tc) 12%,color-mix(in srgb,var(--tc) 40%,#fff) 18%);background-size:260% 260%;background-position:calc(var(--px,.5)*100%) calc(var(--py,.5)*100%);
  -webkit-mask:linear-gradient(180deg,transparent 70%,#000 84%);mask:linear-gradient(180deg,transparent 70%,#000 84%)}
/* STARS: around the head, never on the face */
.tcard.pc.u-stars .sk{display:block;z-index:3;
  background:radial-gradient(circle,#fff 0 1px,transparent 1.6px) 0 0/19px 21px,radial-gradient(circle,#ffe9a0 0 1.2px,transparent 1.8px) 9px 11px/27px 25px,radial-gradient(circle,#7ef7ff 0 .9px,transparent 1.5px) 4px 15px/23px 31px;
  -webkit-mask:radial-gradient(ellipse 34% 40% at 50% 52%,transparent 72%,#000 100%);mask:radial-gradient(ellipse 34% 40% at 50% 52%,transparent 72%,#000 100%);animation:twk 2.4s ease-in-out infinite}
@keyframes twk{50%{opacity:.55}}

.tcard .kov .p1t,.tcard .art .p1t{position:absolute;left:3px;top:3px;z-index:6;font-size:6px;color:#fff;background:#e94560;padding:2px 3px;border:1px solid #000;animation:blink .7s steps(2) infinite}
.tcard .kov .injb,.tcard .art .injb{position:absolute;left:-12%;right:-12%;top:50%;z-index:5;transform:translateY(-50%) rotate(-14deg);text-align:center;font-size:6px;letter-spacing:.06em;color:#1a1200;background:repeating-linear-gradient(45deg,#ffd93d 0 6px,#f5b400 6px 12px);border-top:1px solid #000;border-bottom:1px solid #000;padding:2px 0;box-shadow:0 2px 0 rgba(0,0,0,.4)}
.tcard .kov .injb.o,.tcard .art .injb.o{color:#fff;background:repeating-linear-gradient(45deg,#ff3b5c 0 6px,#c4122f 6px 12px);text-shadow:1px 1px 0 #000}

/* ═══ Dec 10 · THE SIX cards in the app ═══ */
.kc6{position:relative;display:block;width:100%;--mx:.5;--my:.4;font-family:var(--px);transform-style:preserve-3d}
.kc6>.k{width:100%}
.kduel .kc6{width:100%}
.ftr.p1 .kduel .kc6>.k,.f.dc.pick .kduel .kc6>.k{box-shadow:0 0 0 2px #000,0 0 0 4px #3cf,0 0 18px rgba(51,204,255,.6)}
.dsplash .yf.win .kduel .kc6>.k{box-shadow:0 0 0 2px #000,0 0 0 4px var(--gold),0 0 24px rgba(255,217,61,.55)}
.cw>.kc6{width:100%;height:auto}
.clst.c3{grid-template-columns:repeat(3,1fr)!important}
.cprof .pod{position:relative}.cplock{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:30}
.cplock span{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:rgba(0,0,0,.72);border:3px solid #fff;font-size:30px;box-shadow:0 4px 0 #000,0 0 24px rgba(0,0,0,.6)}
.custl{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:10px 0 14px}.custl span{font-size:6px;padding:7px 9px;border-radius:6px;border:2px solid var(--edge);background:var(--card);color:var(--t2)}
/* Dec 14: shorter top so two rows of cards fit without scrolling */
.cl .clsum{padding:8px 10px!important}.cl .clsum .clst b{font-size:10px}.cl .clsum .clst span{margin-top:4px;font-size:4.6px}.cl .clsum .clst small{font-size:4px}.cl .clsum .xb{margin-top:7px;height:6px}
.cl .packs2{padding:6px 10px!important;gap:8px}.cl .packs2 .minipack2{width:36px;height:52px;margin:0 4px}.cl .packs2 .minipack2 .pfmini{transform:scale(.24) rotate(-6deg)}
.cl .packs2 .pk2t b{font-size:6.5px;margin-bottom:4px}.cl .packs2 .btn{padding:7px 10px;font-size:6.5px}
.cltool{display:flex;align-items:center;gap:10px;margin:0 0 10px}
.clsbtn{flex:none;position:relative;font-family:inherit;font-size:6px;padding:8px 11px;border-radius:8px;border:2px solid #3cf;background:#062033;color:#9ad8ff;cursor:pointer}
.pxlv .acts{display:flex;flex-direction:column;align-items:center;gap:8px}.pxlv .btn.ghost{background:transparent;color:var(--t2,#cfd8ea);border:2px solid rgba(255,255,255,.3);box-shadow:none;font-size:7px}
.bacts .go.ondsp{background:#2f6b45!important;color:#b9e8c8!important;border-color:#1d4a2e!important;box-shadow:none!important}
.pxr .gx{position:relative}.pxr .plv{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);font-style:normal;font-size:7px;color:#1a1200;background:var(--gold);padding:3px 5px;border-radius:4px;white-space:nowrap;box-shadow:0 2px 0 #000;animation:plv .4s cubic-bezier(.2,1.6,.4,1)}@keyframes plv{from{transform:translate(-50%,6px) scale(.4);opacity:0}}
.clsbtn i.dot{width:9px;height:9px;padding:0;border-radius:50%;top:-4px;right:-4px}
.cbprof .cbpi{position:relative}.cbprof .cbpen{position:absolute;right:4px;bottom:6px;width:22px;height:22px;border-radius:50%;background:#ffd93d;border:2px solid #000;display:grid;place-items:center;font-size:11px;box-shadow:0 2px 0 #000}
.cbprof{width:100%;display:flex;align-items:center;gap:10px;text-align:left;font:inherit;background:rgba(255,255,255,.04);border:2px solid var(--edge,#1e3258);border-radius:8px;padding:8px;color:inherit;cursor:pointer}
.cbprof .cbpi{width:64px;flex:none;aspect-ratio:5/7;border-radius:4px;overflow:hidden;display:block}.cbprof .cbpi svg{width:100%;height:100%;display:block}
.cbprof b{display:block;font-weight:normal;font-size:8px;color:#9fe7ff;margin-bottom:5px}.cbprof small{display:block;font-size:6px;line-height:1.6;color:var(--t3)}.cbprof em{font-style:normal;font-size:6px;color:var(--gold);flex:none}
.clsbtn i{position:absolute;top:-7px;right:-7px;font-style:normal;background:var(--gold);color:#000;border-radius:8px;font-size:5px;padding:3px 4px;border:1px solid #000}
.cltool span{margin-left:auto;text-align:right;font-size:5px;line-height:1.8;color:var(--t3)}
.cbbtn{border-color:#ffd93d!important;color:#ffd93d!important;background:#221a00!important}
.cbg{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:10px;margin:10px 0 14px;max-height:52vh;overflow:auto;padding:4px}
.cbt{font:inherit;font-size:5.5px;color:var(--t2);background:none;border:2px solid transparent;border-radius:8px;padding:4px;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer}
.cbt.on{border-color:#7dffa0;color:#7dffa0}.cbt.lk{cursor:default}.cbt .cbi{position:relative;width:100%;aspect-ratio:5/7}.cbt .cbi svg{width:100%;height:100%;display:block}
.cbt.lk .cbi svg{filter:grayscale(.6) brightness(.45)}.cblock{position:absolute;inset:0;display:grid;place-items:center;font-size:18px}
.clsheet .clf{margin:8px 0 12px;text-align:left}.clsheet .acts{display:flex;gap:8px}.clsheet .acts .btn{flex:1}
.clf{display:flex;flex-direction:column;gap:9px}
.clf input{font-family:var(--px);font-size:8px;padding:10px 12px;border-radius:8px;border:2px solid var(--edge);background:#06101f;color:#fff}
.clrow{display:flex;align-items:center;gap:8px}.clrow>span{flex:none;width:66px;font-size:5px;color:var(--t3);letter-spacing:.05em}
.clseg{display:flex;gap:4px;flex:1;min-width:0}.clseg button{flex:1;font-family:var(--px);font-size:5px;padding:7px 3px;border-radius:6px;border:2px solid var(--edge);background:var(--card);color:var(--t2);cursor:pointer;white-space:nowrap}
.clseg button.on{border-color:var(--gold);color:#000;background:var(--gold)}
.clf select{flex:1;min-width:0;font-family:var(--px);font-size:6px;padding:8px;border-radius:6px;border:2px solid var(--edge);background:var(--card);color:#fff}
.cl .clg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 10px}
.cl .cli{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}
.cl .cli .cw{width:100%}.cl .cli .cbk img{width:100%;height:auto;display:block}.cl .cli .cw.lz{aspect-ratio:188/282;border-radius:7%/4.7%;background:rgba(255,255,255,.05)}.cl .cli .cw.lz[style*=height]{aspect-ratio:auto}.cl .cli b{font-weight:normal;font-size:6px;margin-top:4px}.cl .cli small{font-size:4.5px;color:var(--t3)}
.cl .cli.unmet .cw{opacity:.55}
.rpips{display:flex;gap:2px}.rpips i{width:7px;height:4px;background:#1e3258;display:block}
.clnone{grid-column:1/-1;text-align:center;font-size:6px;color:var(--t3);padding:20px 0}
/* card profile · workbench */
.cprof{padding:0!important;overflow:auto}
.cprof>.ovx{position:absolute!important;top:8px!important;right:10px!important;float:none!important;margin:0!important;z-index:60}
.cprof .bench{border:0;border-radius:16px 16px 0 0;background:#02050c;position:relative;overflow:hidden}
.cprof .bench::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px);z-index:50}
.cprof .bt{display:flex;justify-content:space-between;align-items:center;padding:12px 50px 12px 14px;font-size:7px;color:#3cc4ff;border-bottom:2px solid #0e1f3a}.cprof .bt span{font-size:5px;color:var(--t3)}
.cprof .pod{position:relative;display:flex;justify-content:center;padding:54px 0 30px;perspective:900px;background:radial-gradient(50% 30% at 50% 92%,rgba(60,196,255,.35),transparent 70%),radial-gradient(60% 60% at 50% 45%,#0c1c3a,#02050c 75%)}
.cprof .pod .cwrap{width:min(210px,55vw)}
.cprof .pod::before{content:'';position:absolute;left:50%;bottom:16px;width:62%;height:14px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(#3cc4ff 0,rgba(60,196,255,.25) 50%,transparent 70%);filter:blur(1px)}
.cplv{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center;padding:0 14px 6px}.cplv span{font-size:8px;color:#fff}.cplv small{grid-column:1/-1;font-size:4.8px;color:var(--t2)}
.cprof .bpick{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:center;padding:12px 10px 8px}
.cprof .bpick .ar{height:64px;font-family:var(--px);font-size:16px;border:3px solid #000;border-radius:10px;background:#ffd93d;color:#1a1200;box-shadow:0 3px 0 #000;cursor:pointer}
.cprof .plate2{border:2px solid #1e3258;border-radius:10px;padding:10px;background:#06101f;min-height:64px;box-sizing:border-box;text-align:center}
.cprof .plate2 small{display:block;font-size:4.5px;color:#3cc4ff}.cprof .plate2 b{display:block;font-weight:normal;font-size:11px;margin:7px 0}
.cprof .plate2 p{margin:0;font-size:4.8px;line-height:1.9;color:var(--t2)}.cprof .lkt{color:#ff8fa0}.cprof .pk{color:#7dffa0}
.cprof .dots{display:flex;justify-content:center;gap:5px;padding:2px 12px 12px}.cprof .dots i{width:16px;height:6px;background:#1e3258;display:block}.cprof .dots i.on{background:#fff;box-shadow:0 0 6px #fff}.cprof .dots i.lk{background:#3a1520}
.cprof .dcbtn{display:block;width:100%;margin-top:8px;font:inherit;font-size:6.5px;line-height:1.7;padding:10px 8px;border:2px solid var(--gold);border-radius:8px;background:transparent;color:var(--gold);cursor:pointer}.cprof .dcbtn.on{background:var(--gold);color:#000}
.cprof .bacts{display:grid;grid-template-columns:1fr 1.6fr;gap:8px;padding:0 10px 16px}
.cprof .bacts button{font-family:var(--px);font-size:6px;padding:12px 4px;border-radius:8px;border:2px solid #1e3258;background:#06101f;color:var(--t2);cursor:pointer}
.cprof .bacts button.go{background:#2fd06a;color:#04240f;border-color:#000;box-shadow:0 3px 0 #000}.cprof .bacts button.go.lk{background:#2a2f3d;color:#8a93a8;box-shadow:none;border-color:#1e3258}
/* player profile · card evolutions */
.pbc{width:120px;flex:none;perspective:700px}
.evrow{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
.evc{font:inherit;color:var(--t2);background:none;border:2px solid transparent;border-radius:7px;padding:3px 2px 5px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px}
.evc .cw{width:100%}.evc.on{border-color:var(--gold);background:rgba(255,217,61,.08)}.evc small{font-size:3.8px;white-space:nowrap}
.evc.lk{cursor:default}.evlk{width:100%;aspect-ratio:5/7;border:2px dashed #2a3b64;border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;background:#06101f}
.evlk b{font-weight:normal;font-size:3.8px;color:var(--t2)}.evlk i{font-style:normal;font-size:10px}.evlk small{font-size:4px;color:var(--gold)}
.evc.lk>small{display:none}
.btn.cust{margin-top:12px;width:100%}
/* level up */
.pxlv .pxc{position:relative;width:62%;margin:0 auto;perspective:900px}
.pxlv .wbox{position:relative}.pxlv .wtop{position:absolute;inset:0;z-index:2;clip-path:polygon(0 0,0 0,0 0)}
.pxlv .wc{position:absolute;left:0;z-index:20;pointer-events:none;image-rendering:pixelated}
.pxlv .wtop.pop{animation:lvglow .6s ease-out}@keyframes lvglow{0%{filter:brightness(1.8)}100%{filter:none}}
.lvstamp{position:absolute;left:50%;top:44%;z-index:30;transform:translate(-50%,-50%) rotate(-8deg) scale(3);opacity:0;text-align:center;padding:10px 16px 12px;border:5px solid #ffd93d;border-radius:12px;background:rgba(0,0,0,.82);color:#ffd93d;box-shadow:0 0 0 3px #000,0 0 30px rgba(255,217,61,.6);pointer-events:none}
.lvstamp small{display:block;font-size:9px;letter-spacing:.2em}.lvstamp b{display:block;font-weight:normal;font-size:40px;line-height:1;margin-top:6px;text-shadow:4px 4px 0 #7a4b00}
.pxlv.lvgo .lvstamp{animation:lvslam .5s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes lvslam{0%{opacity:0;transform:translate(-50%,-50%) rotate(-8deg) scale(3)}60%{opacity:1;transform:translate(-50%,-50%) rotate(-8deg) scale(.9)}100%{opacity:1;transform:translate(-50%,-50%) rotate(-8deg) scale(1)}}
.pxlv.lvev.lvgo .wbox{animation:lvshake .35s .3s steps(4)}@keyframes lvshake{25%{transform:translate(-3px,2px)}50%{transform:translate(3px,-2px)}75%{transform:translate(-2px,-1px)}100%{transform:none}}
.lvstk{position:absolute;right:-12%;top:-8%;z-index:30;width:42%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff8c8,#ffd93d 45%,#e0a400);border:4px solid #fff;box-shadow:0 4px 0 rgba(0,0,0,.35),0 8px 14px rgba(0,0,0,.4);color:#3a2200;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:translate(60%,-90%) rotate(35deg) scale(2.2);opacity:0;pointer-events:none}
.lvstk small{font-size:5.5px;letter-spacing:.12em}.lvstk b{font-weight:normal;font-size:20px;line-height:1;margin-top:3px}
.pxlv.lvnv.lvgo .lvstk{animation:lvstick .6s cubic-bezier(.25,1.5,.45,1) forwards}
@keyframes lvstick{0%{opacity:0;transform:translate(60%,-90%) rotate(35deg) scale(2.2)}70%{opacity:1;transform:translate(0,0) rotate(-10deg) scale(.92)}85%{transform:rotate(-14deg) scale(1.03)}100%{opacity:1;transform:rotate(-12deg) scale(1)}}
.pxlv .pxmsg{font-size:7px;line-height:2;color:var(--t2);margin:18px 0}.pxlv .pxmsg b{font-weight:normal}.pxlv .pxmsg small{font-size:5.5px;color:var(--t3)}
</style>`);
/* Dec 29 (Dave): DISPLAY CASE on the Cards page: the 3 cards shown on Rivals, each with a REMOVE button; empty slots stay */
function dcPop(){
  const draw=()=>{ const L=(S.dcase||[]).filter(x=>P(x[0])&&P(x[0]).n);
    const slot=i=>{ const x=L[i]; if(!x) return `<div class="dcs empty" data-i="${i}"><div class="dce">EMPTY<small>TAP A CARD › ADD TO YOUR DISPLAY CASE</small></div></div>`;
      return `<div class="dcs" data-i="${i}"><div class="dcc">${pcard(x[0],{noTap:1,noinj:1,r:x[1]})}</div><button class="dcrm" data-n="${x[0].replace(/"/g,'&quot;')}">REMOVE</button></div>`; };
    return `<div class="sheet dcpop"><h3>🏆 YOUR DISPLAY CASE</h3><p>These 3 cards show on your Rivals page. Hold and drag a card to change the order.</p><div class="dcg">${slot(0)}${slot(1)}${slot(2)}</div></div>`; };
  const o=overlay(draw());
  const redraw=()=>{ o.querySelector('.sheet').outerHTML=draw(); wire(); render(); };
  /* Dec 31 (Dave): hold a card, drag it onto another slot, let go: they swap (same feel as the Roster) */
  const wire=()=>{ o.querySelectorAll('.dcrm').forEach(b=>b.onclick=()=>{ dcToggle(b.dataset.n); redraw(); });
    o.querySelectorAll('.dcs:not(.empty) .dcc').forEach(c=>{ let t=null, on=false, sx=0, sy=0;
      const slot=c.closest('.dcs'), from=+slot.dataset.i;
      const end=e=>{ clearTimeout(t); document.removeEventListener('pointermove',move); document.removeEventListener('pointerup',end); document.removeEventListener('pointercancel',end);
        if(!on) return; on=false; c.style.transform=''; c.classList.remove('dcdrag'); o.querySelectorAll('.dcs.dchov').forEach(x=>x.classList.remove('dchov'));
        c.style.pointerEvents='none'; const el=document.elementFromPoint(e.clientX,e.clientY); c.style.pointerEvents='';
        const to=el&&el.closest&&el.closest('.dcs'); if(!to) return; const j=+to.dataset.i; const L=(S.dcase||[]).filter(x=>P(x[0])&&P(x[0]).n);
        if(j===from||isNaN(j)) return; const k=Math.min(j,L.length-1); [L[from],L[k]]=[L[k],L[from]]; S.dcase=L; save(); window.SFX?.('tick'); redraw(); };
      const move=e=>{ if(!on){ if(Math.hypot(e.clientX-sx,e.clientY-sy)>8) clearTimeout(t); return; } e.preventDefault(); c.style.transform=`translate(${e.clientX-sx}px,${e.clientY-sy}px) scale(1.06)`;
        c.style.pointerEvents='none'; const el=document.elementFromPoint(e.clientX,e.clientY); c.style.pointerEvents='';
        o.querySelectorAll('.dcs').forEach(x=>x.classList.toggle('dchov', !!el&&x.contains(el)&&x!==slot)); };
      c.onpointerdown=e=>{ sx=e.clientX; sy=e.clientY; t=setTimeout(()=>{ on=true; c.classList.add('dcdrag'); navigator.vibrate?.(15); },220);
        document.addEventListener('pointermove',move,{passive:false}); document.addEventListener('pointerup',end); document.addEventListener('pointercancel',end); };
      c.style.touchAction='none'; c.oncontextmenu=e=>e.preventDefault(); }); };
  wire();
}
document.head.insertAdjacentHTML('beforeend',`<style>.cltool .clsbtn+.clsbtn{margin-left:6px}.cltool .clsbtn{line-height:1.2}.cltool .clsbtn.dcbtn{border-color:#ffd93d;background:#2a2206;color:#ffe066}
.dcpop p{font-size:6.5px;color:var(--t2);line-height:1.8}.dcg{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}
.dcs{display:flex;flex-direction:column;gap:8px;align-items:stretch;border-radius:10px;transition:box-shadow .15s}.dcs.dchov{box-shadow:0 0 0 2px #ffd93d,0 0 14px rgba(255,217,61,.5)}.dcc.dcdrag{position:relative;z-index:9;transition:none;filter:drop-shadow(0 8px 10px rgba(0,0,0,.6))}.dcc{transition:transform .2s}.dcc .tcard{width:100%}
.dcs.empty .dce{aspect-ratio:5/7;border:2px dashed #2a3866;border-radius:10px;display:grid;place-items:center;text-align:center;font-size:7px;color:var(--t3);padding:6px;align-content:center;gap:8px}
.dcs.empty small{display:block;font-size:4.5px;line-height:1.8;color:var(--t3)}
.dcrm{font:inherit;font-size:7px;padding:9px 4px;border-radius:8px;border:2px solid #000;background:#ff3d5a;color:#fff;cursor:pointer;box-shadow:0 3px 0 #000}</style>`);
document.head.insertAdjacentHTML('beforeend',`<style>.cprof .pk.dash{color:var(--t3)}.cprof .plate2 p{min-height:3.6em;margin:4px 0 0;display:flex;align-items:flex-start;justify-content:center}.cprof .pk,.cprof .lkt{display:block;line-height:1.7}
.dcbtn.off{opacity:.45;filter:grayscale(1);cursor:default}.cprof .dots em.dsep{display:inline-block;width:2px;height:8px;margin:0 4px;background:#3a4c80;vertical-align:middle}.evc.lk.xr .evlk{border-style:dotted}</style>`);

