/* ── REAL TRADES (Dec 28, Dave: "run that trade build") ───────────────────────────────────────────────────────────
   Trades between two teams on the real league, with the rules set Nov 24 / Dec 2 / Dec 17:
   · You ask for 1–3 of one team's players and send 1–3 of yours (max 3 from a team; rosters stay at the league max).
   · The other team ACCEPTS or DECLINES. You can WITHDRAW it while it's waiting.
   · Accepted → a 2-day league review. Any other manager can VETO; 3 vetoes cancel it.
   · After the review the trade goes through on the first visit by anyone in the league before noon ET (before games,
     so nobody's day is split). Players arriving go to the bench; the line-ups are then the managers' to set.
   · Checked again at that moment: every player still on the right team, rosters not over the max, nobody on IR moved
     while locked. If anything changed, the trade is marked FAILED instead.
   · Deadline: 3/5 of the way through the run (TRADE_DEADLINE in trades.js): no new trades or accepts after it.
   Stored in the league: leagueState.trades = [{id, from, to, give:[pid], get:[pid], status, at, acceptedAt, ends,
   vetoes:[mid], doneAt, why}]. from = who proposed, give = from's players going to `to`, get = to's players coming back. */
(function(){
const W = () => LIVE.W, LS = () => LIVE.E('leagueState') || {};
const ME_ID = () => String(LIVE.mid);
const idxOf = mid => TEAMS.findIndex(t => t.mid === String(mid));
const pname = pid => { const p = W().getPlayer(+pid) || W().getPlayer(pid); return p ? p.name : null; };
const pidOf = n => LIVE.pid.get(n);
const ymd = () => new Date().toLocaleDateString('en-CA', {timeZone:'America/New_York'});
const etHour = () => +new Date().toLocaleString('en-US', {timeZone:'America/New_York', hour:'numeric', hour12:false}) % 24;
const plus = (d, n) => { const x = new Date(d+'T12:00:00Z'); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
const mgrName = mid => { const m = (LS().managers||[]).find(x => String(x.id) === String(mid)); return (m?.display_name || '?').replace(' (CPU)',''); };
const rosterMax = mid => { try{ return +W().effectiveRosterSize(mid) || 13; }catch(e){ return 13; } };

async function commit(fn){
  const ls = LS();
  ls.trades ||= [];
  await W().withLineupWrites(async () => { fn(ls); await W().saveLeagueState(); });
  try{ await afterAction(); }catch(e){ try{ LIVE.sync?.(); render(); }catch(_){} }
}

/* the UI shape trades.js draws: teams as TEAMS indexes (0 = you), moves by name, vetoes by manager name */
function list(){
  const out = [];
  for(const t of (LS().trades || [])){
    const a = idxOf(t.from), b = idxOf(t.to); if(a < 0 || b < 0) continue;
    const moves = [...(t.give||[]).map(pid => ({n:pname(pid), from:a, to:b})), ...(t.get||[]).map(pid => ({n:pname(pid), from:b, to:a}))];
    if(moves.some(m => !m.n)) continue;
    const st = t.status === 'failed' || t.status === 'cancelled' ? 'declined' : t.status;
    out.push({id:t.id, teams:[a,b], moves, status:st, real:t.status, ends:t.ends, at:t.at, why:t.why,
      accepted: t.status === 'pending' ? [a] : [a,b], vetoes:(t.vetoes||[]).map(mgrName), mine:[String(t.from),String(t.to)].includes(ME_ID()), fromMe:String(t.from)===ME_ID()});
  }
  return out.sort((x,y) => x.id - y.id);
}

async function propose(parts, moves){
  if(pastDeadline()){ say('The trade deadline has passed'); return; }
  const other = parts.find(t => t !== 0), to = TEAMS[other]?.mid; if(!to){ say('Pick a team to trade with'); return; }
  const give = moves.filter(m => m.from === 0).map(m => pidOf(m.n)), get = moves.filter(m => m.from === other).map(m => pidOf(m.n));
  if(!give.length || !get.length || give.some(x => x == null) || get.some(x => x == null)){ say('Every team has to send someone'); return; }
  const open = (LS().trades||[]).find(t => t.status === 'pending' && String(t.from) === ME_ID() && String(t.to) === String(to));
  if(open){ say('You already have a trade waiting with this team'); return; }
  TZ.spin = true; render(); window.SFX?.('lock');
  await commit(ls => ls.trades.push({id:Date.now(), from:ME_ID(), to:String(to), give, get, status:'pending', at:new Date().toISOString(), vetoes:[]}));
  TZ.spin = false; TZ.dest = {}; TZ.teams = [0,null,null]; render(); window.SFX?.('saved');
  say(`Trade sent to ${TEAMS[other].team} · waiting on their answer`);
}

async function answer(id, yes){
  const t = (LS().trades||[]).find(x => x.id === id); if(!t || t.status !== 'pending') return;
  if(String(t.to) !== ME_ID()){ say('Only the other team can answer'); return; }
  if(yes && pastDeadline()){ say('The trade deadline has passed'); return; }
  if(yes){ const bad = check(t, true); if(bad){ say(bad); return; } }
  await commit(ls => { const x = ls.trades.find(y => y.id === id); if(!x || x.status !== 'pending') return;
    if(yes){ x.status = 'review'; x.acceptedAt = new Date().toISOString(); x.ends = plus(ymd(), REVIEW_DAYS); }
    else { x.status = 'declined'; x.doneAt = new Date().toISOString(); } });
  say(yes ? `Accepted · ${REVIEW_DAYS}-day league review` : 'Trade declined'); window.SFX?.(yes ? 'saved' : 'tap');
}

async function withdraw(id){
  await commit(ls => { const x = ls.trades.find(y => y.id === id); if(x && x.status === 'pending' && String(x.from) === ME_ID()){ x.status = 'cancelled'; x.why = 'Withdrawn'; x.doneAt = new Date().toISOString(); } });
  say('Trade withdrawn');
}

async function veto(id){
  const t = (LS().trades||[]).find(x => x.id === id); if(!t || t.status !== 'review') return;
  if([String(t.from), String(t.to)].includes(ME_ID())){ say("You can't veto your own trade"); return; }
  await commit(ls => { const x = ls.trades.find(y => y.id === id); if(!x || x.status !== 'review') return;
    const v = (x.vetoes ||= []).map(String), k = v.indexOf(ME_ID()); if(k >= 0) v.splice(k, 1); else v.push(ME_ID()); x.vetoes = v;
    if(v.length >= VETO_N){ x.status = 'vetoed'; x.doneAt = new Date().toISOString(); } });
  const x = (LS().trades||[]).find(y => y.id === id);
  say(x?.status === 'vetoed' ? `${VETO_N} vetoes · trade cancelled` : (x?.vetoes||[]).map(String).includes(ME_ID()) ? 'Veto counted' : 'Veto taken back');
}

/* is the trade still possible? (players on the right teams, rosters within the max) */
function check(t, quiet){
  const ls = LS(), R = ls.rosters || {}, A = (R[t.from]||[]).map(String), B = (R[t.to]||[]).map(String);
  if(!(t.give||[]).every(p => A.includes(String(p)))) return 'A player in this trade is no longer on that team';
  if(!(t.get||[]).every(p => B.includes(String(p)))) return 'A player in this trade is no longer on that team';
  const na = A.length - t.give.length + t.get.length, nb = B.length - t.get.length + t.give.length;
  if(na > rosterMax(t.from) || nb > rosterMax(t.to)) return `A roster would go over ${Math.max(rosterMax(t.from), rosterMax(t.to))} players`;
  return null;
}

/* after the review: move the players (before noon ET, so a day's games are never split between teams) */
let busy = false;
async function settle(){
  if(busy || !LIVE.on) return; const ls = LS(), today = ymd();
  const due = (ls.trades||[]).filter(t => t.status === 'review' && t.ends && today >= t.ends && (t.vetoes||[]).length < VETO_N);
  if(!due.length || etHour() >= 12) return;
  busy = true;
  try{
    await commit(ls => { for(const t of (ls.trades||[])){ if(t.status !== 'review' || !t.ends || today < t.ends || (t.vetoes||[]).length >= VETO_N) continue;
      const bad = check(t); if(bad){ t.status = 'failed'; t.why = bad; t.doneAt = new Date().toISOString(); continue; }
      const mv = (from, to, pids) => { const set = new Set(pids.map(String));
        ls.rosters[from] = (ls.rosters[from]||[]).filter(p => !set.has(String(p)));
        for(const k of ['active','inactive']) if(ls[k]?.[from]) ls[k][from] = ls[k][from].filter(p => !set.has(String(p)));
        if(ls.ir && ls.ir[from] != null && set.has(String(ls.ir[from]))) ls.ir[from] = null;
        ls.rosters[to] = [...(ls.rosters[to]||[]), ...pids];
        (ls.inactive ||= {})[to] = [...(ls.inactive[to]||[]), ...pids]; };   // arrivals start on the bench
      mv(t.from, t.to, t.give); mv(t.to, t.from, t.get);
      (ls.tradeLog ||= []).push({id:t.id, from:t.from, to:t.to, give:t.give, get:t.get, date:today.replace(/-/g,''), ts:new Date().toISOString()});
      t.status = 'done'; t.doneAt = new Date().toISOString(); } });
  }catch(e){ console.warn('[trades] settle', e); }
  busy = false;
}
setInterval(() => { try{ settle(); }catch(e){} }, 60000);
setTimeout(() => { try{ settle(); }catch(e){} }, 8000);

window.LT = {list, propose, answer, veto, withdraw, settle};

/* the trade card gets WITHDRAW (yours, waiting) and the reason a trade failed */
const _card = tradeCard;
tradeCard = function(tr){
  let h = _card(tr); if(!LTON() || !h) return h;
  if(tr.status === 'pending' && tr.fromMe) h = h.replace(/<\/div>\s*$/, `<div class="trans"><b>WAITING ON ${TEAMS[tr.teams[1]].team.toUpperCase()}</b><div><button onclick="LT.withdraw(${tr.id})">WITHDRAW</button></div></div></div>`);
  if(tr.real === 'failed' || tr.real === 'cancelled') h = h.replace('✗ DECLINED', tr.real === 'failed' ? `✗ DIDN'T GO THROUGH · ${String(tr.why||'').toUpperCase()}` : '✗ WITHDRAWN');
  return h;
};

/* Transactions: trades show up there too */
if(typeof txEntries === 'function'){ const _tx = txEntries; txEntries = function(){ const all = _tx(); if(!LIVE.on) return all;
  for(const e of (LS().tradeLog||[])){ const a = (TEAMS.find(x => x.mid === String(e.from))||{}).team || mgrName(e.from), b = (TEAMS.find(x => x.mid === String(e.to))||{}).team || mgrName(e.to);
    const when = new Date(e.ts).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase();
    for(const [pids, who] of [[e.give, b], [e.get, a]]) for(const pid of pids||[]) all.push({type:'trade', n:pname(pid)||('Player #'+pid), who, day:e.date, when, k:Date.parse(e.ts)}); }
  return all.sort((x,y) => y.k - x.k); }; }
})();

/* ── TRADE EVOLUTION BONUS (Dec 29, Dave: an incentive to trade) ──────────────────────────────────────────────────
   For every player you receive in a completed trade: his Starter card if you don't have it, then his card jumps to
   Level 2, which evolves it to NEON (the level-up animation, "Trade Evolution Bonus"). Already have him at Neon or
   higher: +30 Card EXP instead. Each trade pays once per person (S.tradeBonus, synced). */
(function(){
const TRADE_XP = 30;
function tradeBonus(){
  try{
    if(typeof LIVE==='undefined' || !LIVE.on || !window.CLOUD?.on || !CLOUD.pulledAt) return;
    const me=String(LIVE.mid), ls=LIVE.E('leagueState')||{}, seen=(S.tradeBonus ||= []); let any=false;
    for(const t of (ls.tradeLog||[])){
      if(seen.includes(t.id)) continue;
      const mine = String(t.to)===me ? (t.give||[]) : String(t.from)===me ? (t.get||[]) : null;
      if(!mine){ continue; }
      seen.push(t.id); any=true;
      mine.forEach((pid, i) => { const n=(LIVE.W.getPlayer(+pid)||{}).name; if(!n || !P(n).n) return;
        setTimeout(()=>{ if(!met(n)) collectStarter(n, true, 'Trade');
          const xp=pxXp(n), need=xpAt(2)-xp;
          pxGain(n, need>0 ? need : TRADE_XP, need>0 ? 'Trade Evolution Bonus' : 'Trade bonus'); }, 900 + i*400); });
    }
    if(any) save();
  }catch(e){ console.warn('[trade bonus]', e); }
}
setInterval(tradeBonus, 20000); setTimeout(tradeBonus, 9000);
window.tradeBonus = tradeBonus;
})();
