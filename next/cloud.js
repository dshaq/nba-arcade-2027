/* ── CLOUD PROGRESS (Dec 17) ────────────────────────────────────────────────────────────────────────────
   Everything NEXT used to keep only on the device (card levels and EXP, cards collected, rarity on display,
   packs, missions collected, User Level / Baller EXP, card backs, unlocks, theme…) is saved to the league,
   one save slot per manager, so the same person sees the same progress on every phone and computer.

   · Where: a row of its own in the league database, "<league>:next:<manager id>", so it never slows down or
     competes with roster moves, duels or challenges. If the database refuses that row, it goes into the league
     state instead (leagueState.nextProg[<manager id>]).
   · Load: on opening (once the league is on) and whenever the app comes back to the front.
   · Save: a couple of seconds after anything changes, and right away when the app goes to the background.
   · Two devices: copies are COMBINED, never overwritten. Card EXP, levels, mission steps and Baller EXP take the
     higher number; cards, backs and unlocks are joined; everything else (packs left, card on display, theme…)
     comes from whichever device changed last.
   · First time: whatever is already on this device is uploaded, so nobody loses progress.
   · A different league (e.g. the switch from the test league at launch) starts its own clean progress.          */
(function(){
const KEYS = ['px','own','ownV','ownMigrated','cards','packs','pkq','pkSel','dailyHeld','dpOpened','dailyNew','dry',
  'pxDay','pxSeed','pxStarters','pxWlc','msTier','done','day','bonus','gold','ballers','unlocked','unlocks',
  'backs','cardBack','themes','theme','chatSkin','cardV','cardV3','cardV4','featured','portraits','ulv','ballLooks','lvStamp','wbonus','progEpoch','notif',
  'ballerUnlocks','msLog','staffReset','msEpoch','msCardBase','lvPaid','fallAw','fallAw2','act','dpDay','bonusDay','msBase','tradeBonus','wel','welBonus'];   // Dec 27: reward Ballers, mission tracking, the staff reset mark
/* Dec 20 launch: everyone (Dave and Dan included) starts fresh: level 1, no cards, no card EXP. Progress saved before
   this mark is ignored, so the old copies can't merge back in. Bump EPOCH to reset everyone again. */
const EPOCH = 'winter-1222';   // Dec 22: cards reset for the Winter Run (everyone keeps only their 13 Winter players' cards)
const CARD_ONLY_FROM = ['launch-1222'];   // coming from these, only the cards reset; everything else carries over
/* Dec 27 (Dave): reset Dave's and Dan's collected cards, Card EXP and User EXP (they tested everything before launch).
   Only these managers; a copy saved before the mark (on any device or in the league) loses those parts. */
const STAFF_RESET = {tag:'staff-1227', mids:['1','2']};
const SR_CLEAR = { px:{}, own:{}, cards:{}, pxStarters:null, pxWlc:null, featured:null, ulv:null, packs:1, pkq:[], pkSel:null, dailyHeld:1, dpOpened:0, dailyNew:true, dry:0, msTier:{}, msLog:{}, unlocks:[] };
/* Dec 27 (Dave): Missions wiped for everyone (steps collected, logs, Weekly Bonus, card starting line) */
const MS_RESET = 'ms-1227';
const msNeeds = p => p && p.msEpoch !== MS_RESET;
const msApply = p => ({...p, msTier:{}, msLog:{}, wbonus:null, msCardBase:null, msEpoch:MS_RESET});
const srNeeds = p => STAFF_RESET.mids.includes(String(LIVE.mid)) && p && p.staffReset !== STAFF_RESET.tag;
const srApply = p => { const q={...p, ...JSON.parse(JSON.stringify(SR_CLEAR)), staffReset:STAFF_RESET.tag}; const bl={}; for(const [c,o] of Object.entries(p.ballers||{})) bl[c]={...o, exp:0}; q.ballers=bl; return q; };
const MAXNUM = (a,b) => Math.max(+a||0, +b||0);
const union = (a,b) => [...new Set([...(a||[]), ...(b||[])])];
const C = window.CLOUD = { on:false, row:null, mode:'row', pushing:false, lastJSON:'', lastPull:0, err:null };

const pick = () => { const o={}; for(const k of KEYS) if(S[k]!==undefined) o[k]=S[k]; return o; };
const clone = o => JSON.parse(JSON.stringify(o||{}));

/* combine two copies; `newer` decides plain values */
function merge(L, R, rNewer){
  const N = rNewer ? R : L, O = rNewer ? L : R, M = clone(N);
  // card progress: higher EXP, cards collected joined, the rest from the newer copy
  const px = M.px = clone(N.px);
  for(const [n,o] of Object.entries(O.px||{})){ const m = px[n] ||= {}; m.xp = MAXNUM(m.xp, o.xp); if(o.got) m.got = {...o.got, ...(m.got||{})}; if(m.show==null && o.show) m.show=o.show; if(o.lv!=null) m.lv = MAXNUM(m.lv, o.lv); }
  // old-style owned cards: higher counts
  const own = M.own = clone(N.own); for(const [n,o] of Object.entries(O.own||{})){ const m = own[n] ||= {}; for(const [v,c] of Object.entries(o||{})) m[v] = MAXNUM(m[v], c); }
  // missions: furthest step
  const ms = M.msTier = {...(N.msTier||{})}; for(const [k,v] of Object.entries(O.msTier||{})) ms[k] = MAXNUM(ms[k], v);
  // Dec 29: mission step starting lines (the higher wins) and trade bonuses paid (joined)
  if(N.msBase||O.msBase){ const b=M.msBase={...(O.msBase||{}),...(N.msBase||{})}; for(const [k,v] of Object.entries(O.msBase||{})) b[k]=MAXNUM(b[k],v); }
  if(N.tradeBonus||O.tradeBonus) M.tradeBonus=union(N.tradeBonus,O.tradeBonus);
  if(N.wel||O.wel) M.wel={...(O.wel||{}),...(N.wel||{})};   // Dec 29: Welcome missions done on either copy stay done
  if(N.welBonus||O.welBonus) M.welBonus=N.welBonus||O.welBonus;
  // Baller EXP: higher; looks from the newer copy
  const bl = M.ballers = clone(N.ballers); for(const [c,o] of Object.entries(O.ballers||{})){ const m = bl[c] ||= {}; m.exp = MAXNUM(m.exp, o.exp); for(const k in o) if(m[k]===undefined) m[k]=o[k]; }
  // lists that only grow
  // Dec 28: activity log, day by day; the bigger count wins for each field
  if(N.act||O.act){ const a=N.act||{}, b=O.act||{}; M.act={}; for(const d of new Set([...Object.keys(a),...Object.keys(b)])){ const x=a[d]||{}, y=b[d]||{}, r={};
    for(const k of new Set([...Object.keys(x),...Object.keys(y)])){ const u=x[k], v=y[k]; if(u&&typeof u==='object'||v&&typeof v==='object'){ r[k]={}; for(const kk of new Set([...Object.keys(u||{}),...Object.keys(v||{})])) r[k][kk]=Math.max(+(u||{})[kk]||0,+(v||{})[kk]||0); } else r[k]=Math.max(+u||0,+v||0); }
    M.act[d]=r; } }
  // Dec 29: dated daily rewards: the later date wins, so a stale copy can't reopen them; same for the weekly bonus
  for(const k of ['dpDay','bonusDay','wbonus']) if(N[k]||O[k]) M[k] = String(N[k]||'') >= String(O[k]||'') ? N[k] : O[k];
  if(N.lvPaid!=null||O.lvPaid!=null) M.lvPaid=Math.max(+N.lvPaid||0,+O.lvPaid||0);
  for(const k of ['unlocked','backs','themes','ballerUnlocks']) if(N[k]||O[k]) M[k] = union(N[k], O[k]);
  // Dec 27: mission tracking logs only grow (lists of dated entries); irLast from the newer copy
  if(N.msLog||O.msLog){ const a=N.msLog||{}, b=O.msLog||{}; M.msLog={...b,...a}; for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(Array.isArray(a[k])||Array.isArray(b[k])) M.msLog[k]=union(a[k],b[k]); }
  if(N.unlocks||O.unlocks){ const seen=new Set(); M.unlocks=[...(N.unlocks||[]),...(O.unlocks||[])].filter(u=>{ const id=u.code+':'+u.at; if(seen.has(id)) return false; seen.add(id); return true; }); }
  for(const k of ['gold','portraits']) if(N[k]||O[k]) M[k] = {...(O[k]||{}), ...(N[k]||{})};
  for(const k of Object.keys(M)) if(!KEYS.includes(k)) delete M[k];   // only progress keys, never anything else
  // today's daily missions: same day → join what's done; different day → the later day
  if(N.day && O.day && N.day===O.day) M.done = {...(O.done||{}), ...(N.done||{})};
  else if(O.day && (!N.day || O.day > N.day)){ M.day=O.day; M.done=clone(O.done); }
  return M;
}

async function client(){ const db = LIVE.E('db'); if(!db) throw new Error('no db'); return db; }
const rowId = () => `${LIVE.E('LEAGUE_KEY')}:next:${LIVE.mid}`;

/* read BOTH places a save can be (its own row, and the league-state fallback) and combine them */
async function readRemote(){
  const db = await client(); let row = null;
  try{ const {data, error} = await db.from('leagues').select('state').eq('id', rowId()).maybeSingle();
    if(error){ C.mode='ls'; C.err='read: '+error.message; } else { let st = data && data.state; if(typeof st==='string') st = JSON.parse(st); row = st || null; } }catch(e){ C.err='read: '+(e.message||e); }
  const ls = LIVE.E('leagueState'); let fb = ((ls && ls.nextProg) || {})[LIVE.mid] || null;
  C.seen = { row: !!(row&&row.p), ls: !!(fb&&fb.p) };
  const fix = x => { if(!x || !x.p || x.p.progEpoch===EPOCH) return x;
    if(CARD_ONLY_FROM.includes(x.p.progEpoch)){ const p={...x.p, px:{}, own:{}, cards:{}, pxStarters:null, pxWlc:null, featured:null, progEpoch:EPOCH}; return {...x, p}; }
    return null; };   // saved before a reset
  row = fix(row); fb = fix(fb);
  if(row && row.p && msNeeds(row.p)) row = {...row, p:msApply(row.p)};
  if(fb && fb.p && msNeeds(fb.p)) fb = {...fb, p:msApply(fb.p)};
  if(row && row.p && srNeeds(row.p)) row = {...row, p:srApply(row.p)};
  if(fb && fb.p && srNeeds(fb.p)) fb = {...fb, p:srApply(fb.p)};
  if(row && row.p && fb && fb.p){ const rn = (row.at||0) >= (fb.at||0); return { at: Math.max(row.at||0, fb.at||0), p: merge(fb.p, row.p, rn) }; }
  return (row && row.p) ? row : fb;
}
async function writeRemote(rec){
  const db = await client();
  if(C.mode==='row'){
    const {error} = await db.from('leagues').upsert({id: rowId(), state: JSON.stringify(rec)});
    if(!error){ C.where='own save slot'; C.okAt=Date.now(); return true; } C.mode='ls'; C.err='write: '+error.message;
  }
  const ls = LIVE.E('leagueState'); if(!ls) return false; (ls.nextProg ||= {})[LIVE.mid] = rec; await LIVE.W.saveLeagueState(); C.where='league state'; C.okAt=Date.now(); return true;
}

/* pull: combine the league copy into this device */
async function pull(){
  if(!C.on) return; C.lastPull = Date.now();
  let R; try{ R = await readRemote(); }catch(e){ C.err = String(e.message||e); return; }
  if(!R || !R.p){ C.pulledAt = Date.now(); return; }
  const L = pick(), M = merge(L, R.p, (R.at||0) > (S._progAt||0));
  const mj = JSON.stringify(M);
  C.lastJSON = JSON.stringify(R.p);   // what the league has; if this device has more, the next push sends it
  if(mj !== JSON.stringify(L)){ Object.assign(S, M); S.bonus = S.bonusDay===TODAY; S._progAt = Math.max(S._progAt||0, R.at||0); _save();
    if(!document.querySelector('#app>.ov, #pfx, .pxlv, .ulv')) try{ render(); }catch(e){} }
  C.pulledAt = Date.now();
}
/* push: read, combine, write (so another device's newer changes are never lost) */
let T = null;
async function push(fast){
  if(!C.on || C.pushing) return; const mine = JSON.stringify(pick()); if(mine === C.lastJSON) return;
  C.pushing = true;
  try{
    if(!fast){ const R = await readRemote().catch(()=>null); if(R && R.p){ const M = merge(pick(), R.p, (R.at||0) > (S._progAt||0)); Object.assign(S, M); _save(); } }
    const rec = { v:1, at: S._progAt || Date.now(), p: pick() };
    if(await writeRemote(rec)) C.lastJSON = JSON.stringify(rec.p);
  }catch(e){ C.err = String(e.message||e); }
  C.pushing = false;
}
C.merge = merge;
/* status line for Profile, and SYNC NOW */
C.status = () => { if(typeof LIVE==='undefined' || !LIVE.on) return 'Not signed in to the league: progress stays on this device.';
  if(!C.on) return 'Starting…'; const t = x => x ? new Date(x).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}) : '—';
  return `Last saved ${t(C.okAt)} (${C.where||'not yet'}) · last loaded ${t(C.pulledAt)}${C.err?` · ⚠ ${C.err}`:''}`; };
C.now = async () => { await pull(); C.lastJSON=''; await push(false); };
const later = () => { clearTimeout(T); T = setTimeout(()=>push(false), 2500); };

/* every save marks the time if progress changed, and schedules an upload */
if(S.claims && !Array.isArray(S.claims)) S.claims = Object.values(S.claims).filter(x=>x&&typeof x==='object');
const _save = window.save;
window.save = function(){ if(C.on){ const j = JSON.stringify(pick()); if(j !== C.lastJSON){ S._progAt = Date.now(); later(); } } _save(); };

/* start once the league is on */
C.start = async function(){
  if(C.on || typeof LIVE==='undefined' || !LIVE.on || LIVE.mid==null) return;
  const lk = LIVE.E('LEAGUE_KEY');
  // a different league than this device's progress came from (e.g. launch day): start clean for this league
  if(S.progLeague === lk && CARD_ONLY_FROM.includes(S.progEpoch)){
    // Dec 22: cards from the Fall Run go; the render loop gives back a Starter card for each of the 13 Winter players
    Object.assign(S, { px:{}, own:{}, cards:{}, pxStarters:null, pxWlc:null, featured:null, dcase:[] }); S._progAt = Date.now(); S.progEpoch = EPOCH; S.dcaseReset = 1; }
  else if((S.progLeague && S.progLeague !== lk) || S.progEpoch !== EPOCH){
    Object.assign(S, { px:{}, own:{}, cards:{}, packs:0, pkq:[], pkSel:null, dailyHeld:0, dpOpened:null, dailyNew:null, dry:0, pxDay:null, pxSeed:1, pxStarters:null, pxWlc:null,
      msTier:{}, done:{}, bonus:null, gold:{}, ballers:{}, unlocked:[], unlocks:[], backs:[], cardBack:'std', themes:[], featured:null, ulv:null });
    S._progAt = Date.now(); S.progEpoch = EPOCH; }
  S.progLeague = lk; S.progEpoch = EPOCH;
  if(msNeeds(S)){ Object.assign(S, msApply(S)); S._progAt = Date.now(); }
  if(srNeeds(S)){ Object.assign(S, srApply(S)); S.dcase=[]; S.dcaseReset=1; S._progAt = Date.now(); }
  _save();
  C.on = true;
  await pull();
  /* Dec 29: today's Daily Pack, once this device knows what you already got today */
  try{ S.bonus = S.bonusDay===TODAY; if(window.grantDaily && grantDaily()){ S._progAt = Date.now(); _save(); try{ render(); }catch(e){} } }catch(e){}
  await push(false);   // first time: uploads what this device already has
};
document.addEventListener('visibilitychange', ()=>{ if(!C.on) return; if(document.visibilityState==='hidden') push(true); else if(Date.now()-C.lastPull > 15000) pull(); });
addEventListener('pagehide', ()=>{ if(C.on) push(true); });
setInterval(()=>{ if(C.on && document.visibilityState==='visible') pull(); }, 60000);
})();
