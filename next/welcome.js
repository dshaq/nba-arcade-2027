/* ════════════════════════════════════════════════════════════════════════════
   WELCOME MISSIONS · Dec 29 (Dave)
   Seven first-steps missions, each with its own reward, and +100 User EXP for clearing all seven.
   On top of the Missions list until they're all cleared and claimed, then at the very bottom.
   Gone after Jan 10 (ET).
   ════════════════════════════════════════════════════════════════════════════ */
(function(){
const WEL_END = new Date('2027-01-11T05:00:00Z');   // end of Jan 10, Eastern
const WEL = [
  //  key        title                         how                              reward    GO
  ['baller',   'Choose Your Baller',         'Change your Baller icon',       'BALLER', "welGo('baller')"],
  ['team',     'Name Your Team',             'Change your Team Name in Profile','FTX',  "welGo('team')"],
  ['profile',  'Review a Player Profile',    'Tap a player and view his profile','FPX', "welGo('profile')"],
  ['cards',    'Check Out Your Cards',       'Open the Cards page',           'RARE',   "go('cards')"],
  ['settings', 'View Notification Settings', 'Open your Profile page',        'THEME',  "go('settings')"],
  ['stats',    'Scout Your Rivals',          'Open the Rivals page',          'BACK',   "welGo('rivals')"],
  ['chat',     'Say Hi',                     'Send a message in League Chat', 'CHAT',   "openChat()"],
];
const WEL_XP = 100;
const on = () => Date.now() < +WEL_END;

window.welDo = function(k){ if(!on()) return; S.wel ||= {}; if(S.wel[k]) return; S.wel[k]=Date.now(); save(); };
window.welSet = function(){ if(!on()) return null;
  return {k:'welcome', n:'WELCOME', t:'Welcome', end:WEL_END, art:'m-welcome', items:WEL.map(([k,t])=>[t, (S.wel||{})[k]?1:0, 1, '']) }; };
window.welItem = function(it, i){ const w=WEL[i]; if(!w) return; it.wel=1; it.d=w[2]; it.go=w[4]; it.code=w[3]; it.r=(window.RW&&RW[w[3]]?RW[w[3]].l:w[3]); };

window.welGo = function(k){
  if(k==='baller'){ if(typeof openAvatarEditor==='function') openAvatarEditor(); else go('settings'); return; }
  if(k==='team'){ go('settings'); setTimeout(()=>{ const f=document.getElementById('pft'); if(f){ f.scrollIntoView({block:'center'}); f.focus(); } },350); return; }
  if(k==='profile'){ if(typeof FZ!=='undefined') FZ.tab='roster'; go('fantasy'); say('Tap any player to see his profile'); return; }
  if(k==='rivals'){ if(typeof RZ!=='undefined'&&RZ) RZ.tab='users'; go('stats'); return; }
};

window.welBonusPanel = function(set){
  const W=set.items, nd=W.filter(x=>x.a>=x.b).length, all=W.every(x=>x.done), got=!!S.welBonus;
  return `<div class="panel wbon"><div class="sec">WELCOME BONUS · UNTIL JAN 10</div><div class="bigbar"><div class="pbar">${W.map((x,i)=>`<span class="${i<nd?'on':''}"></span>`).join('')}</div>${typeof giftIc==='function'?giftIc(20):''}</div>
    <div class="reward">${got?`✓ CLAIMED<br><b>+${WEL_XP} USER EXP</b>`:all?`ALL CLEAR · YOUR BONUS IS READY<br><b>+${WEL_XP} USER EXP</b>`:nd===W.length?`ALL 7 DONE · COLLECT EACH REWARD ABOVE<br><b>+${WEL_XP} USER EXP</b>`:`COMPLETE ALL 7 WELCOME MISSIONS<br><b>+${WEL_XP} USER EXP</b>`}</div>
    ${all&&!got?`<div style="text-align:center;margin-top:12px"><button class="btn" onclick="welClaim()">CLAIM +${WEL_XP} USER EXP</button></div>`:''}</div>`;
};
window.welClaim = function(){
  const set=(window.welSet&&welSet()); if(!set||S.welBonus) return;
  const items=MSETS().find(s=>s.k==='welcome'); if(!items||!items.items.every(x=>x.done)) return;
  S.welBonus=Date.now(); save(); window.SFX?.('newcard'); render(); say(`Welcome Bonus · +${WEL_XP} User EXP`);
  if(typeof userExp==='function') setTimeout(()=>userExp(WEL_XP), 400);
};

/* ── tracking ── */
if(typeof go==='function'){ const g0=go; go=async function(k,...a){ const r=await g0.call(this,k,...a);
  if(k==='cards') welDo('cards'); else if(k==='settings'||k==='baller') welDo('settings'); else if(k==='stats') welDo('stats'); return r; }; }
if(typeof openPlayer==='function'){ const o0=openPlayer; openPlayer=function(...a){ const r=o0.apply(this,a); if(document.querySelector('.ov .pbox')) welDo('profile'); return r; }; }
if(typeof setActive==='function'){ const s0=setActive; setActive=function(...a){ const r=s0.apply(this,a); welDo('baller'); return r; }; }
if(typeof _saveAvatarChoice==='function'){ const a0=_saveAvatarChoice; _saveAvatarChoice=async function(mid,...a){ const r=await a0.call(this,mid,...a);
  try{ if(String(mid)===String(getMyId())) welDo('baller'); }catch(e){} return r; }; }
if(typeof saveProfile==='function'){ const p0=saveProfile; saveProfile=async function(...a){ const before=ME.team; const r=await p0.apply(this,a); if(ME.team && ME.team!==before) welDo('team'); return r; }; }
document.addEventListener('submit', e=>{ const f=e.target; if(f && f.id==='cform'){ const i=f.querySelector('#cin'); if(i && i.value.trim()) welDo('chat'); } }, true);

document.head.insertAdjacentHTML('beforeend',`<style>
.mgrid .mtile.m-welcome{grid-column:1/-1;min-height:86px}
.m-welcome{background:radial-gradient(circle at 18% 120%,#fff4 0 40px,#fff0 41px),repeating-linear-gradient(45deg,rgba(255,255,255,.12) 0 6px,transparent 6px 16px),linear-gradient(135deg,#ffb347,#ff5f8f 55%,#b84dff)}
.mis .tx em.wrw{font-style:normal;color:var(--gold)}.mis .tx em.wok{font-style:normal;color:var(--green)}
</style>`);
})();
