/* ── USER ACTIVITY LOG (Dec 28, Dave: "after the first week, a daily overview of who used what") ───────────────────
   Starts recording now so a week of data exists when the Activity report is built. One row per day in your synced
   progress (S.act[YYYY-MM-DD]), never anything typed or private:
     open     times you opened the site          pages    page visits by screen {fantasy:3, duel:2, …}
     moves    league actions saved (line-up, waivers, picks, trades …)
     did      today's checklist done {lineup:1, duel:1, wlc:1 …}
     xp       User EXP gained                    packs    packs opened
     lv, cards, exp   end-of-day snapshot: User Level, cards owned, total Card EXP
   Kept for 60 days. */
(function(){
const day = () => new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
const A = () => { const a = (S.act ||= {}), d = day(); const r = (a[d] ||= {open:0, pages:{}, moves:0, did:{}, xp:0, packs:0});
  const ks = Object.keys(a).sort(); while(ks.length > 60) delete a[ks.shift()]; return r; };
const snap = () => { try{ const r = A(); r.lv = userLv().lv; r.cards = Object.values(S.px||{}).filter(x=>Object.keys(x.got||{}).length).length;
  r.exp = Object.values(S.px||{}).reduce((s,x)=>s+(+x.xp||0),0); }catch(e){} };
const bump = (f, k, n=1) => { try{ const r = A(); if(k) (r[f] ||= {})[k] = (r[f][k]||0) + n; else r[f] = (r[f]||0) + n; snap(); }catch(e){} };
window.actNote = bump;

try{ bump('open'); }catch(e){}
if(typeof go === 'function'){ const _go = go; go = function(k){ try{ if(k && k !== cur) bump('pages', String(k)); }catch(e){} return _go.apply(this, arguments); }; }
if(typeof afterAction === 'function'){ const _a = afterAction; afterAction = async function(){ try{ if(typeof LIVE!=='undefined' && LIVE.on) bump('moves'); }catch(e){} return _a.apply(this, arguments); }; }
if(typeof complete === 'function'){ const _c = complete; complete = function(k){ const had = !!S.done[k]; const r = _c.apply(this, arguments); try{ if(!had && S.done[k]) bump('did', k); }catch(e){} return r; }; }
if(typeof userExp === 'function'){ const _u = userExp; userExp = function(x){ const r = _u.apply(this, arguments); try{ bump('xp', null, +x||0); }catch(e){} return r; }; window.userExp = userExp; }
if(window.msNote){ const _m = msNote; window.msNote = function(k){ const r = _m.apply(this, arguments); try{ if(k==='pack') bump('packs'); }catch(e){} return r; }; }
setInterval(()=>{ try{ snap(); }catch(e){} }, 60000);
})();
