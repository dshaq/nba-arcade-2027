/* ── TEAM COLOURS (Dec 10) ─────────────────────────────────────────────────────
   One place for every team's colours, set in Card Studio › TEAM COLORS and SMALL CARDS.
   Per team: p = primary, s = secondary, a = alternate (Dave/Dan pick it), n = which one sits under the
   last name on small cards ('p' | 's' | 'a'). Choices are shared through the studio row in Supabase
   (card-studio-picks → teamColors) and cached in this browser. Loaded by NEXT and by Card Studio. */
(function(){
const BASE_P={ATL:'#e03a3e',BOS:'#007a33',BKN:'#2a2a2a',CHA:'#1d1160',CHI:'#ce1141',CLE:'#860038',DAL:'#00538c',DEN:'#0e2240',DET:'#c8102e',GSW:'#1d428a',
  HOU:'#ce1141',IND:'#002d62',LAC:'#c8102e',LAL:'#552583',MEM:'#5d76a9',MIA:'#98002e',MIL:'#00471b',MIN:'#0c2340',NOP:'#0c2340',NYK:'#006bb6',
  OKC:'#007ac1',ORL:'#0077c0',PHI:'#006bb6',PHX:'#1d1160',POR:'#e03a3e',SAC:'#5a2d81',SAS:'#8a96a0',TOR:'#ce1141',UTA:'#002b5c',WAS:'#002b5c'}, BASE_S={ATL:'#fdb927',BOS:'#ba9653',BKN:'#777',CHA:'#00788c',CHI:'#000',CLE:'#fdbb30',DAL:'#b8c4ca',DEN:'#fec524',DET:'#1d42ba',GSW:'#ffc72c',HOU:'#000',IND:'#fdbb30',LAC:'#1d428a',LAL:'#fdb927',MEM:'#12173f',MIA:'#f9a01b',MIL:'#eee1c6',MIN:'#78be20',NOP:'#c8102e',NYK:'#f58426',OKC:'#ef3b24',ORL:'#c4ced4',PHI:'#ed174c',PHX:'#e56020',POR:'#000',SAC:'#63727a',SAS:'#000',TOR:'#000',UTA:'#f9a01b',WAS:'#e31837'};
/* Dave, Dec 10: NOP skeleton scheme (neon green / black), MIA Vice scheme (neon pink / Vice blue) */
const DEF={NOP:{p:'#39ff14',s:'#000000'}, MIA:{p:'#ff2fa8',s:'#41b6e6'}};
const KEY='studio-teamcolors';
let CH={}; try{ CH=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(e){}
const teams=()=>Object.keys(BASE_P);
const hx6=c=>{ c=String(c||''); return /^#[0-9a-f]{3}$/i.test(c)?'#'+[...c.slice(1)].map(x=>x+x).join(''):c.toLowerCase(); };
function get(t){ const d=DEF[t]||{}, c=CH[t]||{};
  return {p:hx6(c.p||d.p||BASE_P[t]||'#1e3258'), s:hx6(c.s||d.s||BASE_S[t]||'#ffffff'), a:hx6(c.a||d.a||''), n:c.n||d.n||'p', by:c.by||'', at:c.at||''}; }
function base(t){ return {p:hx6((DEF[t]||{}).p||BASE_P[t]), s:hx6((DEF[t]||{}).s||BASE_S[t])}; }
function small(t){ const g=get(t); return (g.n==='a'&&g.a)?g.a:g.n==='s'?g.s:g.p; }
function store(){ try{ localStorage.setItem(KEY,JSON.stringify(CH)); }catch(e){} }
function set(t,patch){ CH[t]={...(CH[t]||{}),...patch,at:new Date().toISOString()}; for(const k of Object.keys(CH[t])) if(CH[t][k]===''||CH[t][k]==null) delete CH[t][k]; store(); apply(); }
function merge(cloud){ if(!cloud||typeof cloud!=='object') return false; let ch=false;
  for(const [t,c] of Object.entries(cloud)){ const m=CH[t]; if(!m||!m.at||(c.at&&c.at>m.at)){ if(JSON.stringify(m)!==JSON.stringify(c)){ CH[t]=c; ch=true; } } }
  if(ch){ store(); apply(); } return ch; }
/* push the colours into whatever page loaded us: NEXT's TC + player list, the card engine's secondary table */
function apply(){
  try{ if(typeof TC!=='undefined') for(const t of teams()) TC[t]=get(t).p; }catch(e){}
  try{ if(typeof PL!=='undefined') for(const p of PL) if(p&&p.t&&BASE_P[p.t]) p.c=get(p.t).p; }catch(e){}
  try{ const T2=(window.BACKS2||{}).TC2; if(T2) for(const t of teams()) T2[t]=get(t).s; }catch(e){}
}
window.TCOL={get,set,small,base,merge,apply,teams,all:()=>CH,KEY};
apply();
})();
