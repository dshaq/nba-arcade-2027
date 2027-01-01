/* ── REWARDS (Dec 16) ─────────────────────────────────────────────────────────────────────────────────────
   One list of reward kinds, used by Missions and by User Level-ups.
   · Every Mission also gives User EXP (not shown on the mission; it shows in the pop-up when you collect).
     It grows as a mission escalates: +25 on the first step up to +150 on the last.
   · Every User Level-up also gives +50 Card EXP to every card on your Fantasy team, plus one reward from the
     level table below (rarer rewards at higher levels).
   Packs are real (Standard / Big / Rare). Card Back designs are real (a Team Series back you don't have yet).
   Card Element, Chat Theme, App Theme and New Baller are placeholders until the Reward Studio picks are in. */
(function(){
const TEAM_EXP = 15, PLAYER_EXP = 50;   // Dec 28 (Dave: progression too fast): were 50 and 150
const RW_THEMES = ['hardwood','icearena','steel','ocean'];                 // Reward Studio › APP THEMES › ★ REWARD (Dec 27)
const RW_CHATS = [['color','GB COLOR'],['dc','DREAMCAST']];                // Reward Studio › CHAT THEMES › KEEP (Dec 27)
const RW_BALLERS = ['karl','jack','lemon'];                                 // Fade first (Dave, Dec 27), then Jack, then Lemon
const RW = {
  STD:   {l:'+1 Standard Pack',  pk:['std',1]},
  STD2:  {l:'+2 Standard Packs', pk:['std',2]},
  BIG:   {l:'+1 Big Pack',       pk:['big',1]},
  BIG2:  {l:'+2 Big Packs',      pk:['big',2]},
  RARE:  {l:'+1 Rare Pack',      pk:['rare',1]},
  RARE2: {l:'+2 Rare Packs',     pk:['rare',2]},
  FPX:   {l:'+Fantasy Player EXP'},
  FTX:   {l:'+Fantasy Team EXP'},
  BACK:  {l:'+Card Back Design'},
  ELEM:  {l:'+Card Element',     soon:1},
  CHAT:  {l:'+Chat Theme'},
  THEME: {l:'+App Theme'},
  BALLER:{l:'+New Baller'},
  FCARD: {l:'Fantasy Card',      soon:1},
};
window.RW = RW;

/* Missions: the placeholder rewards, rarer from the top of each list to the bottom */
const MS_LADDER = ['STD','FPX','FTX','BACK','BIG','ELEM'];
try{ window.RW_PICKS = window.RW_PICKS || JSON.parse(localStorage.getItem('studio-rewards')||'null'); }catch(e){}
/* Dec 27: Dave's Reward Studio picks as of tonight, used until the shared picks load (and if they ever can't) */
const RW_MS0 = {"weekly:3": "FPX", "fantasy:5": "ELEM", "fantasy:4": "RARE", "duel:2": "RARE", "wlc:2": "BIG2", "wlc:7": "RARE2", "fantasy:0": "FPX", "fantasy:1": "STD", "duel:0": "FTX", "duel:1": "BIG", "duel:4": "RARE", "wlc:0": "RARE", "wlc:1": "RARE2", "wlc:3": "RARE", "wlc:6": "ELEM", "card:0": "FTX", "card:3": "FPX", "card:4": "FPX", "card:5": "FTX", "card:7": "RARE2", "run:0": "RARE2", "run:1": "RARE2", "run:2": "RARE2", "run:5": "BIG2", "run:6": "BIG2", "run:7": "STD2", "run:10": "RARE2", "run:11": "STD2", "card:9": "RARE"};
window.msReward = (k, i, N, old) => {
  const pk = (window.RW_PICKS && RW_PICKS.ms && RW_PICKS.ms[k+':'+i]) || (!window.RW_PICKS && RW_MS0[k+':'+i]); if(pk && RW[pk]) return pk;   // Reward Studio pick
  if(old==='FANTASY CARD') return 'FCARD';   // (Dec 17: Trophy removed as a reward)
  if(/\+3 PACKS/.test(old)) return 'RARE';
  if(/\+2 PACKS/.test(old)) return (k==='run'||k==='season') ? 'BIG' : 'STD2';
  if(old==='STICKER') return 'ELEM';
  return MS_LADDER[Math.min(MS_LADDER.length-1, Math.round((N>1?i/(N-1):0)*(MS_LADDER.length-1)))];
};
/* User EXP for a mission: +25 on the first step of an escalating mission up to +150 on its last */
window.msUserExp = (kind, step, steps, k) => {
  if(kind==='award') return k==='season' ? 200 : 150;
  if(kind==='esc'){ const f = steps>1 ? (step-1)/(steps-1) : 0; return Math.round((25 + 125*f)/5)*5; }
  if(k==='weekly') return 50;
  return 40;
};

/* User Level-up rewards by level (then levels 31–40 repeat) */
const LV_RW = {2:'STD',3:'STD',4:'BIG',5:'STD2',6:'CHAT',7:'STD',8:'BIG',9:'STD2',10:'RARE',11:'STD',12:'BALLER',13:'BIG',14:'STD2',15:'THEME',16:'STD',17:'BIG',18:'CHAT',19:'STD2',20:'RARE',
  21:'STD',22:'BIG2',23:'STD2',24:'BALLER',25:'THEME',26:'STD',27:'BIG',28:'CHAT',29:'STD2',30:'RARE2',31:'STD',32:'BIG',33:'STD2',34:'THEME',35:'BIG2',36:'BALLER',37:'STD',38:'CHAT',39:'BIG',40:'RARE2'};
window.lvReward = L => { const pk = (window.RW_PICKS && RW_PICKS.lv && RW_PICKS.lv[L]) || (!window.RW_PICKS && RW_LV0[L]); return (pk && RW[pk]) ? pk : (LV_RW[L] || LV_RW[31 + ((L-31)%10)] || 'STD'); };
window.LV_RW = LV_RW;
const RW_LV0 = {2:'BALLER',3:'RARE',4:'THEME',5:'CHAT',6:'BIG',8:'STD2',9:'FPX',10:'BALLER',12:'FTX',13:'THEME',20:'BALLER',23:'RARE',29:'RARE2',30:'BALLER'};   // Dave's Level-Up picks (Dec 27)

/* Give a reward. Returns the text for the pop-up. Fantasy EXP rewards open their own pop-up afterwards. */
/* Dec 31 (Dave): a reward that's a thing (Card Back, App Theme, Chat Theme, Baller) shows the thing itself in the pop-up */
const RWV=[]; const rwVis=h=>RWV.push(h);
function themeMini(t){ const v=(typeof THEMES!=='undefined'&&THEMES[t]?.v)||{}; const st=Object.entries(v).map(([k,x])=>`${k}:${x}`).join(';');
  return `<div class="rwv th" style="${st}"><i class="tb"></i><i class="tt"></i><i class="tc a"></i><i class="tc b"></i><i class="tc c"></i></div>`; }
function chatMini(k){ const P={color:['#0f380f','#8bac0f','#9bbc0f','#306230'],dc:['#f5f5f5','#ff7a1a','#e8e8e8','#1f63c9']}[k]||['#111','#3cf','#222','#ff4fd8'];
  return `<div class="rwv ch" style="--c0:${P[0]};--c1:${P[1]};--c2:${P[2]};--c3:${P[3]}"><i class="b1"></i><i class="b2"></i><i class="b3"></i></div>`; }
function give(code, after){
  const R = RW[code] || RW.STD;
  if(R.pk){ addPack(R.pk[0], R.pk[1]); return R.l; }
  if(code==='BACK'){ const left = (typeof CB_TEAMS!=='undefined'?CB_TEAMS:[]).filter(t=>!(S.backs||[]).includes(t));
    if(left.length){ const t = left[Math.floor(Math.random()*left.length)]; (S.backs ||= []).push(t); save(); rwVis(`<div class="rwv cb">${typeof cbSvg==='function'?cbSvg(t):''}</div>`); return `+Card Back Design · ${t} Team Series`; }
    addPack('std'); return '+1 Standard Pack (you have every Card Back)'; }
  /* Dec 27 (Dave): the Level-Up looks are real now. App Themes: the 4 marked ★ REWARD in Reward Studio. Chat Themes: the 2 KEPT.
     New Ballers: the three held back for rewards, Fade first. Once you have them all, a Big Pack instead. */
  if(code==='THEME'){ const left = RW_THEMES.filter(t=>!(S.themes||[]).includes(t));
    if(left.length){ const t = left[0]; (S.themes ||= []).push(t); save(); const nm=(typeof THEMES!=='undefined'&&THEMES[t]?.name)||t.toUpperCase(); rwVis(themeMini(t)); return `+App Theme · ${nm}<br><small>Pick it in Profile › App Theme</small>`; }
    addPack('big'); return '+1 Big Pack (you have every App Theme)'; }
  if(code==='CHAT'){ const left = RW_CHATS.filter(([k])=>!(S.unlocked||[]).includes('chat:'+k));
    if(left.length){ const [k,n] = left[0]; (S.unlocked ||= []).push('chat:'+k); save(); rwVis(chatMini(k)); return `+Chat Theme · ${n}<br><small>Pick it at the top of League Chat</small>`; }
    addPack('big'); return '+1 Big Pack (you have every Chat Theme)'; }
  if(code==='BALLER'){ const left = RW_BALLERS.filter(c=>!(S.ballerUnlocks||[]).includes(c) && (typeof BB==='undefined' || BB.CHARS[c]));
    if(left.length){ const c = left[0]; (S.ballerUnlocks ||= []).push(c); save(); rwVis(`<div class="rwv bl"><span class="av" data-ch="${c}"></span></div>`); const nm=(typeof BB!=='undefined'&&BB.CHARS[c]?.name)||c.toUpperCase(); return `+New Baller · ${String(nm).toUpperCase()}<br><small>Pick him in Profile › Your Baller</small>`; }
    addPack('big'); return '+1 Big Pack (you have every Baller)'; }
  if(code==='FTX'){ after.push(d=>teamExp(TEAM_EXP, 'FANTASY TEAM EXP', `Every card on your Fantasy team earned ${TEAM_EXP} EXP.`, d)); return `+${TEAM_EXP} EXP for every Fantasy team card`; }
  if(code==='FPX'){ after.push(d=>playerExpPick(PLAYER_EXP, d)); return `+${PLAYER_EXP} EXP for one Fantasy player`; }
  (S.unlocks ||= []).push({code, at:Date.now()}); save();
  return R.l + ' (coming soon)';
}
window.giveReward = give;
/* run pop-ups one after another */
function chain(list, end){ let j=0; const run=()=>{ const f=list[j++]; if(f) f(run); else end&&end(); }; run(); }

/* Fantasy Team EXP: the whole team's cards fill up, like Yesterday's Starters */
function teamExp(x, title, desc, done){
  const names = (typeof myNames==='function' ? myNames() : []).filter(Boolean);
  if(!names.length){ done&&done(); return; }
  const o = overlay(`<div class="sheet pxd" style="--c:var(--green)"><h3>${title}</h3><p>${desc}</p>
    <div class="pxrows">${names.map(n=>{ const L=pxLv(n); return `<div class="pxr" data-n="${escA(n)}"><div class="cw">${scard(n,{noTap:1,noinj:1})}</div><div class="mid"><b>${P(n).n}</b>
      <div class="xb"><i style="width:${L.pct}%"></i></div><small>LV ${L.lv} · ${L.max?'MAX':`${L.need} TO LV ${L.lv+1}`}</small></div><span class="gx">+${x}</span></div>`; }).join('')}</div>
    <div class="acts"><button class="btn" id="col">COLLECT ${x*names.length} EXP ▶</button></div></div>`);
  o.querySelector('#col').onclick = () => {
    names.forEach(n=>{ const L0=pxLv(n); pxGain(n, x, title, true); const r=o.querySelector(`.pxr[data-n="${CSS.escape(n)}"]`); if(r) pxBarFill(r, L0, pxLv(n)); });
    const b=o.querySelector('#col'); b.textContent=(typeof yay==='function'?yay():'NICE')+'!'; b.disabled=true;
    setTimeout(()=>{ o.remove(); render(); pxNextLevel(); done&&done(); }, 1400);
  };
}
window.teamExp = teamExp;
window.playerExpPick = (...a) => playerExpPick(...a);

/* Fantasy Player EXP: pick one player on your team */
function playerExpPick(x, done, list, msg, title){   // Dec 27: list/msg/title let the Team Duel bonus reuse it
  const names = (list || (typeof myNames==='function' ? myNames() : [])).filter(Boolean); if(!names.length){ done&&done(); return; }
  const o = overlay(`<div class="sheet pxd" style="--c:var(--gold)"><h3>${title||'FANTASY PLAYER EXP'}</h3><p>${msg||`<b class="pk1">TAP ONE PLAYER</b> on your Fantasy team. His card earns <b>${x} EXP</b>.`}</p>
    <div class="pxrows">${names.map(n=>{ const L=pxLv(n); return `<button class="pxr pick" data-n="${escA(n)}"><div class="cw">${scard(n,{noTap:1,noinj:1})}</div><div class="mid"><b>${P(n).n}</b>
      <div class="xb"><i style="width:${L.pct}%"></i></div><small>LV ${L.lv} · ${L.max?'MAX':`${L.need} TO LV ${L.lv+1}`}</small></div><span class="gx">+${x}</span></button>`; }).join('')}</div></div>`);
  o.querySelectorAll('.pxr.pick').forEach(r=>r.onclick=()=>{ if(o._done) return; o._done=1; const n=r.dataset.n, L0=pxLv(n); pxGain(n, x, title?'Team Duel bonus':'Fantasy Player EXP', true); pxBarFill(r, L0, pxLv(n));
    o.querySelectorAll('.pxr.pick').forEach(q=>{ if(q!==r) q.style.opacity=.35; });
    setTimeout(()=>{ o.remove(); render(); pxNextLevel(); done&&done(); }, 1300); });
}

/* User EXP: add it to your Baller; each level gained plays the Level-Up splash with its rewards */
function userExp(x){
  if((window.LAUNCH && LAUNCH.look && LAUNCH.locked.includes('cards'))) return;   // Dec 21: no EXP until Cards unlock
  const ch = S.active, b = userLv().lv; B(ch).exp += x; save();   // Dec 28: the level counts all your EXP (userLv)
  const a = userLv().lv, from = Math.max(b, S.lvPaid||0);   // Dec 28: a level is rewarded once, even after the curve got steeper
  if(a > from){ S.lvPaid = a; save(); if(!(typeof notifOn==='function' && !notifOn('user'))) setTimeout(()=>lvRewards(ch, from, a), 700); }
}
window.userExp = userExp;
/* Dec 28: Level-Up rewards are paid once per level; levels already reached under the old, faster curve stay paid */
if(S.lvPaid==null){ let x=uTotal(), l=1; while(x>=60+l*40){ x-=60+l*40; l++; } S.lvPaid=l; save(); }
function lvRewards(ch, from, to){
  const after = [], lines = [];
  for(let L=from+1; L<=to; L++) lines.push(give(lvReward(L), after));
  after.unshift(d=>teamExp(TEAM_EXP, 'LEVEL-UP BONUS', `You reached Level ${to}. Every card on your Fantasy team earned ${TEAM_EXP} EXP.`, d));
  const vis=RWV.splice(0);   /* Dec 31: show the Baller / Theme / Back itself on the Level-Up screen too */
  lvSplash(ch, from, to, [`+${TEAM_EXP} Card EXP<br><small class="lvsub">Fantasy Team</small>`, ...lines].join('<br>')+(vis.length?`<div class="rwvs">${vis.join('')}</div>`:''), () => chain(after));
  setTimeout(()=>document.querySelectorAll('.rwvs .av[data-ch]').forEach(el=>{ if(!el.firstChild) try{ el.appendChild(ballerCv(el.dataset.ch,5)); }catch(e){} }),60);
}
window.lvRewards = lvRewards;

/* Collecting Missions: one pop-up listing what you got, gone on its own after 4 seconds (Dec 17: was 2), no X; a tap anywhere closes it early.
   Fantasy EXP pop-ups and Level-Ups that the rewards cause follow it. */
function collect(list){   // list: [{k,i,code,xp}]
  const after=[], lines=[]; let xp=0;
  const SETS=MSETS();
  for(const m of list){ const it=((SETS.find(s=>s.k===m.k)||{}).items||[])[m.i], tm=it&&/ for one NBA team · /.test(it.t)?it.t.split(' · ').pop():'';   // Dec 17: team-collection rewards name the team
    if(it && it.raw!=null) (S.msBase ||= {})[msKey(m.k,m.i)] = it.raw;   // Dec 29: the next step counts from here
    (S.msTier ||= {})[msKey(m.k,m.i)] = msTier(m.k,m.i)+1; lines.push(give(m.code, after)+(tm?` · ${tm}`:'')); xp+=m.xp||0; }
  save();
  const vis=RWV.splice(0);
  const o = overlay(`<div class="sheet rwpop" style="--c:var(--gold)"><h3>${list.length>1?`${list.length} REWARDS COLLECTED`:'REWARD COLLECTED'}</h3>
    ${vis.length?`<div class="rwvs">${vis.join('')}</div>`:''}<div class="rwl">${lines.map(l=>`<b>${l}</b>`).join('')}<b class="ux">+${xp} User EXP</b></div><i class="rwt"></i></div>`);
  /* Dec 17 PM: a tap anywhere closes it early; otherwise it goes on its own after 4 seconds. Still no X. */
  o.querySelector('.ovx')?.remove(); let gone=false; const done=()=>{ if(gone) return; gone=true; o.remove(); render(); chain(after, ()=>userExp(xp)); };
  o.querySelectorAll('.rwv .av[data-ch]').forEach(el=>{ try{ el.appendChild(ballerCv(el.dataset.ch,5)); }catch(e){} });
  if(vis.length){ const t=o.querySelector('.rwt'); if(t) t.style.animationDuration='6.5s'; }
  o.onclick=null; o.addEventListener('click',e=>{ e.stopPropagation(); done(); },true); setTimeout(done, vis.length?6500:4000);   /* longer when there's something to look at */
}
window.msCollect = function(k, i, code, xp){ collect([{k,i,code,xp}]); };
window.msCollectAll = function(k){
  const set=MSETS().find(s=>s.k===k); if(!set) return;
  const list=(set.items||[]).map((x,i)=>({x,i})).filter(({x})=>!x.done&&!x.award&&x.a>=x.b).map(({x,i})=>({k,i,code:x.code||'STD',xp:x.xp||40}));
  if(list.length) collect(list);
};

document.head.insertAdjacentHTML('beforeend', `<style>
.rwvs{display:flex;justify-content:center;gap:14px;flex-wrap:wrap;margin:14px 0 4px}
.rwv{width:96px;border-radius:10px;overflow:hidden;box-shadow:0 0 0 2px #000,0 0 18px rgba(255,217,61,.35);animation:rwvin .5s cubic-bezier(.2,1.4,.4,1)}
@keyframes rwvin{from{transform:scale(.6) rotate(-6deg);opacity:0}}
.rwv.cb{aspect-ratio:5/7}.rwv.cb svg{width:100%;height:100%;display:block}
.rwv.bl{width:auto;padding:10px 14px;background:radial-gradient(circle,#2a3866,#0b1530)}.rwv.bl canvas{display:block;image-rendering:pixelated}
.rwv.th{height:150px;background:var(--bg);position:relative}.rwv.th i{position:absolute;border-radius:4px}
.rwv.th .tb{left:0;right:0;top:0;height:16px;border-radius:0;background:var(--bg2)}.rwv.th .tt{left:8px;top:24px;width:50%;height:8px;background:var(--t2)}
.rwv.th .tc{left:8px;right:8px;height:30px;background:var(--card);border:2px solid var(--edge)}.rwv.th .tc.a{top:40px}.rwv.th .tc.b{top:76px}.rwv.th .tc.c{top:112px;right:40%}
.rwv.ch{height:110px;background:var(--c0);position:relative}.rwv.ch i{position:absolute;height:20px;border-radius:9px}
.rwv.ch .b1{left:8px;top:12px;width:60%;background:var(--c2)}.rwv.ch .b2{right:8px;top:42px;width:55%;background:var(--c1)}.rwv.ch .b3{left:8px;top:72px;width:45%;background:var(--c3)}
.rwpop .rwl{display:flex;flex-direction:column;gap:10px;margin:12px 0 4px;text-align:center}
.rwpop .rwl b{font-weight:normal;font-size:9px;color:var(--gold);line-height:1.5}.rwpop .rwt{display:block;height:4px;margin-top:12px;background:var(--gold);transform-origin:0 50%;animation:rwt 4s linear forwards}@keyframes rwt{to{transform:scaleX(0)}}
.mcolw{display:flex;justify-content:center;margin:4px 0 14px}.colall{font:inherit;font-size:9px;padding:11px 18px;border-radius:8px;border:2px solid #000;background:#2fb8ff;color:#00131f;text-shadow:0 1px 0 rgba(255,255,255,.4);cursor:pointer;box-shadow:0 3px 0 #000;animation:colp 1.4s ease-in-out infinite}@keyframes colp{50%{transform:scale(1.05)}}.rwpop .rwl b.ux{color:#4adfff;font-size:9px}
.pxd .pk1{font-weight:normal;color:#39ff6a;text-shadow:0 0 6px rgba(57,255,106,.45)}
.pxr.pick{width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;background:none;border:0}
</style>`);
})();
