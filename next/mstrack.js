/* ── MISSION TRACKING (Dec 27) ──────────────────────────────────────────────────────────────────────────
   Real progress for the Weekly, Fantasy, Duel, Challenge, Run and Season missions on the real league (the preview
   keeps its sample numbers). msLive(id) answers the ids used in index.html's mission lists (MV('f0') …).
   · Read from the league: Fantasy results, waiver adds, Daily and Futures Duel picks, Challenge entries and results,
     drafts, Fantasy Points.
   · Kept in your synced progress (S.msLog), because the league doesn't record them: days you set your line-up,
     players added to your Scouting Report, players put on IR, packs opened.
   · Run missions count the current Run only (Winter from Dec 28); Weekly ones count Monday–Sunday; Season ones count
     the whole 2026-27 season.
   · "N in a row" missions that repeat (every 3 wins in a row …) count each full streak block: 3 in a row = 3, 6 in a row = 6.
   · Award missions (decided at the end of the Run) aren't counted here yet.                                        */
(function(){
const ON = () => typeof LIVE!=='undefined' && LIVE.on && LIVE.W && LIVE.mid!=null;
const dkey = d => d.toLocaleDateString('en-CA',{timeZone:'America/New_York'});
const today = () => dkey(new Date());
const ymd = s => String(s).replace(/-/g,'');
const L = () => (S.msLog ||= {});
const note = (k, v) => { const a = (L()[k] ||= []); const e = v || `${today()}#${Date.now()}`; if(!a.includes(e)){ a.push(e); if(a.length>400) a.splice(0, a.length-400); save(); } };
window.msNote = note;
const inR = (d, a, b) => { d = String(d).slice(0,10); return d >= a && d <= b; };
const blocks = (seq, N) => { let run=0, tot=0; for(const x of seq){ if(x){ run++; } else { tot += Math.floor(run/N)*N; run=0; } } return tot + Math.floor(run/N)*N; };
const best = seq => { let run=0, b=0; for(const x of seq){ run = x ? run+1 : 0; b = Math.max(b, run); } return b; };

function runRange(){
  const W=LIVE.W, R = (()=>{ try{ return LIVE.E('RUNS'); }catch(e){ return null; } })() || [];
  const id = Date.now() >= Date.parse('2026-12-28T05:00:00Z') ? 2 : 1;   // same switch as the missions' run (runId)
  const r = R.find(x=>x.id===id) || {start:'2026-12-28', end:'2027-02-21'};
  /* Duels and Challenges in the Fall Run went on until Dec 27 (the Fantasy Run ended Dec 20) */
  return {id, start: id===1 ? '2026-10-20' : r.start, end: id===1 ? '2026-12-27' : r.end};
}
/* Dec 27 (Dave): Missions start fresh for everyone with the Winter Run: nothing before Dec 28 counts */
const MS_FROM = '2026-12-28';
const fresh = rg => ({start: rg.start < MS_FROM ? MS_FROM : rg.start, end: rg.end});
function weekRange(){ const a = typeof weekKey==='function' ? weekKey() : today(); const d=new Date(a+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+6); return fresh({start:a, end:d.toISOString().slice(0,10)}); }
const SEASON = fresh({start:'2026-10-20', end:'2027-06-30'});

let CACHE = null, CAT = 0;
function compute(){
  const W=LIVE.W, ls=LIVE.E('leagueState')||{}, mid=String(LIVE.mid), R0=runRange(), R={...R0, ...fresh(R0)}, WK=weekRange(), V={};
  const log = L(), cnt = (k, rg) => (log[k]||[]).filter(e=>inR(e.split('#')[0], rg.start, rg.end)).length;
  /* ── Fantasy ── */
  const sched = ls.schedule||{};
  const fseq = runId => { const out=[]; for(const week of (sched[runId]||[])) for(const mu of week){ if(String(mu.home)!==mid && String(mu.away)!==mid) continue; if(!mu.winner) continue; out.push(String(mu.winner)===mid ? 1 : mu.winner==='tie' ? null : 0); } return out; };
  const fr = R.id>=2 ? fseq(R.id).filter(x=>x!==null) : [];   // Dec 27: Fall Fantasy results never count (fresh start)
  const adds = rg => ((ls.waiverLog||{})[mid]||[]).filter(e=>e.type==='add' && !e.comm && String(e.date)>=ymd(rg.start) && String(e.date)<=ymd(rg.end)).length;
  V.f0 = cnt('lineup', R); V.f1 = adds(R); V.f2 = cnt('scout', R); V.f3 = cnt('ir', R);
  V.f4 = fr.filter(x=>x===1).length; V.f5 = blocks(fr, 3); V.f6 = blocks(fr.map(x=>x===0), 3);
  /* ── Daily Duel ── */
  const duels = ls.duels||{}, dk = Object.keys(duels).sort();
  const dpicks = rg => dk.filter(d=>inR(d, rg.start, rg.end)).map(d=>{ const x=duels[d], p=(x.picks||{})[mid]; if(p==null || x.result==='void' || x.result==='push') return null;
    return {d, done: x.result!=null, win: x.result!=null && String(p)===String(x.result)}; }).filter(Boolean);
  const dr = dpicks(R), drDone = dr.filter(x=>x.done);
  V.d0 = dr.length; V.d1 = drDone.filter(x=>x.win).length; V.d2 = best(drDone.map(x=>x.win)); V.d5 = blocks(drDone.map(x=>!x.win), 5);
  /* ── Futures ── */
  const fut = Object.values(ls.futures||{}).filter(f=>f.picks && f.picks[mid]!=null && inR(String((f.pickedAt||{})[mid]||'').slice(0,10)||'0', R.start, R.end));
  V.d3 = fut.length; V.d4 = fut.filter(f=>f.result && f.result===f.picks[mid]).length;
  /* ── Challenge ── */
  const wl = ls.wlc||{}, weeks = wl.weeks||{}, res = wl.results||{}, lines = wl.lineups||{};
  const wks = rg => Object.keys(weeks).filter(w=>!weeks[w].testers && inR(w, rg.start, rg.end)).sort();
  const entered = rg => wks(rg).filter(w=>lines[w]?.[mid]?.saved).length;
  const fin = wks(R).filter(w=>weeks[w].status==='final' && res[w] && lines[w]?.[mid]?.saved).map(w=>{ const r=res[w], sc=Object.entries(r.scores||{}).map(([i,f])=>[String(i),+f||0]);
    const me=sc.find(x=>x[0]===mid), low=Math.min(...sc.map(x=>x[1])); return {w, win:(r.winners||[]).map(String).includes(mid), last: !!me && sc.length>1 && me[1]===low, picks:lines[w][mid].picks||[], pool:weeks[w].pool||[]}; });
  V.c0 = entered(R); V.c1 = fin.filter(x=>x.win).length; V.c2 = blocks(fin.map(x=>x.last), 3);   /* Dec 31: c1 = Challenges won (no longer "in a row") */
  /* ── Trades (Dec 31): proposed by you, and completed with you in them, this Run ── */
  V.f7 = (ls.trades||[]).filter(t=>String(t.from)===mid && String(t.at||'').slice(0,10) >= R.start).length;
  V.f8 = (ls.tradeLog||[]).filter(t=>(String(t.from)===mid||String(t.to)===mid) && String(t.date||'') >= ymd(R.start)).length;
  const sal = (x, n) => +((x.pool.find(p=>p.n===n)||{}).salary || (x.pool.find(p=>p.n===n)||{}).tier || 0);
  const team = (x, n) => (x.pool.find(p=>p.n===n)||{}).t || (typeof P==='function' ? P(n).t : '');
  const wins = fin.filter(x=>x.win);
  V.c3 = wins.some(x=>x.picks.filter(Boolean).length===3) ? 1 : 0;
  V.c4 = wins.some(x=>x.picks.filter(Boolean).length===4) ? 1 : 0;
  V.c5 = wins.some(x=>x.picks.filter(Boolean).reduce((a,n)=>a+sal(x,n),0) < 15) ? 1 : 0;
  V.c6 = wins.some(x=>x.picks.filter(Boolean).every(n=>sal(x,n)!==5)) ? 1 : 0;
  V.c7 = wins.filter(x=>{ const t=new Set(x.picks.filter(Boolean).map(n=>team(x,n))); return t.size===1; }).length;
  /* ── Weekly ── */
  const dw = dpicks(WK);
  V.w0 = cnt('lineup', WK); V.w1 = dw.filter(x=>x.win).length; V.w2 = entered(WK) ? 1 : 0; V.w3 = cnt('pack', WK);
  /* ── Run ── */
  const fp = runId => { try{ return Math.round(+W.seasonFP(Number(mid), runId) || +W.seasonFP(mid, runId) || 0); }catch(e){ return 0; } };
  V.r0 = V.f4; V.r1 = R.end < R.start ? 0 : fp(R.id); V.r2 = V.f1; V.r3 = V.d0; V.r4 = V.c0;
  /* ── Season ── */
  const runs = [2,3,4].filter(id=>(sched[id]||[]).some(w=>w.some(mu=>String(mu.home)===mid||String(mu.away)===mid)) && id<=R.id);
  V.s0 = runs.length;
  const dr2 = {}; for(const [id,d] of Object.entries(ls.drafts||{})) if(+id>=2) for(const p of (d.picks||[])) if(String(p.mid)===mid) (dr2[p.pid] ||= new Set()).add(id);
  V.s1 = Math.max(0, ...Object.values(dr2).map(x=>x.size));
  V.s2 = runs.reduce((a,id)=>a+fseq(id).filter(x=>x===1).length, 0);
  V.s3 = runs.reduce((a,id)=>a+fp(id), 0);
  V.s4 = adds(SEASON); V.s5 = dpicks(SEASON).length; V.s6 = entered(SEASON);
  return V;
}
window.msLive = id => { if(!ON()) return 0; if(!CACHE || Date.now()-CAT > 4000){ try{ CACHE = compute(); }catch(e){ console.warn('[missions]', e); CACHE = CACHE || {}; } CAT = Date.now(); } return CACHE[id] || 0; };
window.msLiveAll = () => { CAT = 0; msLive('f0'); return CACHE; };

/* things the league doesn't record: line-up days (the daily mission), packs opened, Scouting Report adds, IR moves */
if(typeof complete==='function'){ const _c = complete; complete = function(k){ const had = !!S.done[k]; const r = _c.apply(this, arguments);
  try{ if(!had && S.done[k] && k==='lineup') note('lineup', today()); }catch(e){} return r; }; }
if(typeof wvScout==='function'){ const _w = wvScout; wvScout = async function(n){ const was = S.wv.scouted.includes(n); const r = await _w.apply(this, arguments); try{ if(!was && S.wv.scouted.includes(n)) note('scout'); }catch(e){} return r; }; }
setInterval(()=>{ try{ if(!ON()) return; const ls=LIVE.E('leagueState')||{}, ir=(ls.ir||{})[LIVE.mid]; const lg=L();
  if(ir!=null && String(ir)!==String(lg.irLast??'')){ if(lg.irLast!==undefined) note('ir'); lg.irLast=String(ir); save(); }
  else if(ir==null && lg.irLast!==undefined && lg.irLast!==''){ lg.irLast=''; save(); }
  else if(lg.irLast===undefined){ lg.irLast = ir==null ? '' : String(ir); save(); } }catch(e){} }, 15000);
})();
