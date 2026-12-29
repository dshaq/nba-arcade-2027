// NBA ARCADE 2026-27 — v1.0
// Fresh build for new season

// ── CONFIG ──────────────────────────────────────────────────────────────────
const SUPABASE_URL  = 'https://ipsngddnavymcmfbbcxu.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlwc25nZGRuYXZ5bWNtZmJiY3h1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyMDk3NDMsImV4cCI6MjA5MTc4NTc0M30.0MmQn49Y0FCn3r8GFI5XspZR12YwGWTcTbv765VoJEQ';
// ?league=next opens the TEST league (a separate copy used by the new site). Anything else is the real league.
const TEST_LEAGUES  = {next:'nba-arcade-next'};
const LEAGUE_KEY    = TEST_LEAGUES[new URLSearchParams(location.search).get('league')] || 'nba-arcade-2027';
const IS_TEST       = LEAGUE_KEY !== 'nba-arcade-2027';
const PORTRAITS_KEY = 'nba-portraits-2027';
const PORTRAITS_BUCKET_URL = `${SUPABASE_URL}/storage/v1/object/public/player-portraits`;
// Storage can't hold accented file names, so portrait files are saved without accents
// ("Kasparas Jakucionis.jpeg"). Strip accents from the name before building the URL.
function plainName(n){ return String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/ł/g,'l').replace(/Ł/g,'L').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/ø/g,'o'); }
// ?v= changes daily, so a portrait uploaded today shows even where a browser cached the "missing" answer
const PORTRAIT_V = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
// Stand-in portraits kept in the repo (portraits/TEAM/Name.jpeg) until the real one is in the bucket.
// Jordan Poole (traded NOP → BKN, Dec): his NOP portrait with the jersey trim recoloured to Nets white. Delete the entry once BKN/Jordan Poole.jpeg is uploaded.
const PORTRAIT_LOCAL = { 'BKN/Jordan Poole':1 };
function portraitUrl(team, name){ const pn = plainName(name);
  if(PORTRAIT_LOCAL[`${team}/${pn}`]) return `/portraits/${team}/${encodeURIComponent(pn)}.jpeg?v=1`;
  return `${PORTRAITS_BUCKET_URL}/${team}/${encodeURIComponent(pn)}.jpeg?v=${PORTRAIT_V}`; }
const INVITE_CODE   = 'HOOPTIME27';  // commissioner sets this
const COMMISSIONER_EMAIL = 'daveschachter@gmail.com';

// Roster rules
// The TEST league (NEXT) already plays the Winter Run format: 13 players, 10 active + 3 bench (Dec 14)
let ROSTER_SIZE   = IS_TEST ? 13 : 10;   // Dec 28: set by applyRunRules too (13 in the Winter Run); it stayed 10, so a 13-man roster always looked full, even with a player on IR
/* Dec 22: the Winter Run (run 2+) plays the NEXT rules in the real league too: 10 active, 3 inactive, 7 adds a week.
   applyRunRules() sets these from leagueState.currentRun every time the league loads. */
let ACTIVE_SIZE   = IS_TEST ? 10 : 8;
let INACTIVE_SIZE = IS_TEST ? 3 : 2;
let WAIVER_WEEKLY = IS_TEST ? 7 : 3;   // NEXT (test league) rule: 7 acquisitions per matchup; the live league stays at 3 until NEXT launches

// Runs / mini-seasons
const RUNS = [
  { id:1, name:'Fall',   start:'2026-10-20', end:'2026-12-20', color:'#ff6600' },   // Dec 22: Fall ended after Week 9 (Dave); Week 10 dropped
  { id:2, name:'Winter', start:'2026-12-28', end:'2027-02-21', color:'#4a9eff' },   // Dec 20: Winter Run ends Feb 21 (Dave)
  { id:3, name:'Spring', start:'2027-02-25', end:'2027-04-11', color:'#00d4aa' },
  { id:4, name:'Summer', start:'2027-04-13', end:'2027-06-30', color:'#fec419' },
];

// Avatar colors per manager
const AVATAR_COLORS = ['#00ff88','#fec419','#ff6600','#ff3366','#2cb50d','#cc44ff',
                       '#4a9eff','#e94560','#f5a623','#7b2fff'];

// ── SUPABASE CLIENT ─────────────────────────────────────────────────────────
// Two guards against requests that hang forever (seen as "connection stalled" on saves):
// 1) Supabase's sign-in bookkeeping uses a browser-wide lock; on a tab that slept or sat open
//    for hours that lock can get stuck, and then EVERY request waits on it. Use our own lock
//    that never waits more than a few seconds for a stuck holder.
// 2) Any single network call gives up after 20s (so a retry can go through) instead of hanging.
const _authLocks = {};
async function _authLock(name, acquireTimeout, fn){
  // Wait (at most 3s) only for whoever holds it right now — never for a whole chain of
  // earlier waiters, so one stuck holder can't slow every later request.
  const holder = _authLocks[name];
  if(holder) await Promise.race([holder, new Promise(r=>setTimeout(r, 3000))]);
  let release; const mine = new Promise(r=>release=r);
  _authLocks[name] = mine;
  try{ return await fn(); } finally { release(); if(_authLocks[name]===mine) delete _authLocks[name]; }
}
// Small calls (the "has anyone saved?" check, sign-in token refresh) give up after 8s and
// are tried again right away on a fresh request; a hung connection after a tab sleeps is the
// usual cause and a second try nearly always goes straight through. Big downloads get 25s.
let _lastNetHang = '', _lastNetOk = 0;
function _netKind(url){
  if(/\/auth\/v1\/token/.test(url)) return 'sign-in refresh';
  if(/select=updated_at(&|$)/.test(url)) return 'save check';
  if(/\/rpc\/league_apply/.test(url)) return 'save';
  return '';
}
async function _fetchWithTimeout(input, init={}){
  const url = typeof input==='string' ? input : (input?.url||''), small = _netKind(url);
  const tries = small ? 3 : 1, ms = small ? 8000 : 25000;
  for(let i=0; i<tries; i++){
    const ac = new AbortController(); let timedOut = false;
    const t = setTimeout(()=>{ timedOut = true; ac.abort(); }, ms);
    if(init.signal){ if(init.signal.aborted) ac.abort(); else init.signal.addEventListener('abort', ()=>ac.abort(), {once:true}); }
    try{ const res = await fetch(input, {...init, signal:ac.signal, ...(small && i>0 ? {cache:'no-store'} : {})}); _lastNetOk = Date.now(); return res; }
    catch(e){
      if(!timedOut || i===tries-1){ if(timedOut) _lastNetHang = small || 'download'; throw e; }
      console.warn(`[net] ${small} hung ${ms/1000}s, trying again (${i+2}/${tries})`);
    }
    finally{ clearTimeout(t); }
  }
}
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, { auth:{ lock:_authLock }, global:{ fetch:_fetchWithTimeout } });

// ── APP STATE ───────────────────────────────────────────────────────────────
let currentUser    = null;   // Supabase user object
let myProfile      = null;   // row from managers table
let leagueState    = null;   // main league data
let playerPortraits= {};     // {playerName: dataURL}
let liveStats      = {};     // {pid: {fp, pts, reb, ast, stl, blk, to, live}}
let livePolling    = null;
let liveActive     = false;
let currentScreen  = 'home';
let currentRun     = 1;
let draftPickInFlight = false; // prevents double-submit while async save is in progress
let scheduleWeekOffset = 0; // 0 = current week, -1 = prev week, +1 = next, etc.
let bdlKey         = null;   // BallDontLie API key (fetched from Supabase config)
let todayGamesCache = {}; // {teamAbbr: {opponent, time, isHome}} — populated by ticker fetch

// Runtime map of BDL season averages: playerName → {fpPG, gp, pts, reb, ast, stl, blk}
// Populated by applyBdlSeasonAverages(). Single source of truth for live stat-based projections.
const BDL_STATS = {};

// Runtime injury map: playerName → {status, description}
// Populated by applyBdlInjuries(). Stored here (not leagueState) so it's available
// before leagueState loads from Supabase.
const BDL_INJURIES = {};

// ── PLAYER DATABASE ─────────────────────────────────────────────────────────
// Seed roster — used as fallback only if BDL hasn't loaded yet.
// applyBdlPlayers() replaces/extends this array with live BDL active-player data.
// Format: {id, name, pos, team, ppg, rpg, apg, spg, bpg}
const PLAYERS = [
  // Atlanta Hawks
  {id:101,name:"Jalen Johnson",pos:"PF",team:"ATL",ppg:22.5,rpg:9.2,apg:4.8,spg:1.5,bpg:0.9},
  {id:102,name:"Dyson Daniels",pos:"SG",team:"ATL",ppg:17.8,rpg:5.1,apg:3.6,spg:2.8,bpg:0.4},
  {id:103,name:"Onyeka Okongwu",pos:"PF",team:"ATL",ppg:15.2,rpg:9.8,apg:1.9,spg:1.1,bpg:1.5},
  {id:104,name:"C.J. McCollum",pos:"G",team:"ATL",ppg:17.5,rpg:3.5,apg:5.0,spg:0.8,bpg:0.3},
  {id:105,name:"Luguentz Dort",pos:"SG",team:"ATL",ppg:13.5,rpg:4.0,apg:1.8,spg:1.3,bpg:0.4},
  {id:106,name:"Nickeil Alexander-Walker",pos:"SG",team:"ATL",ppg:12.0,rpg:3.2,apg:2.5,spg:0.9,bpg:0.3},
  {id:107,name:"Dorian Finney-Smith",pos:"SF",team:"ATL",ppg:9.5,rpg:4.2,apg:1.5,spg:0.8,bpg:0.3},
  {id:108,name:"Corey Kispert",pos:"SF",team:"ATL",ppg:11.0,rpg:3.0,apg:1.8,spg:0.5,bpg:0.2},
  {id:109,name:"Jalen Wilson",pos:"F",team:"ATL",ppg:8.5,rpg:4.5,apg:1.2,spg:0.6,bpg:0.3},
  {id:110,name:"Asa Newell",pos:"PF",team:"ATL",ppg:7.0,rpg:4.8,apg:0.8,spg:0.5,bpg:0.6},
  {id:111,name:"Zuby Ejifor",pos:"F",team:"ATL",ppg:5.5,rpg:3.8,apg:0.6,spg:0.4,bpg:0.7},
  {id:112,name:"Jock Landale",pos:"C",team:"ATL",ppg:6.0,rpg:3.5,apg:0.8,spg:0.2,bpg:0.4},
  {id:113,name:"Mouhamed Gueye",pos:"F",team:"ATL",ppg:4.5,rpg:3.0,apg:0.5,spg:0.4,bpg:0.5},
  {id:114,name:"Henri Veesaar",pos:"C",team:"ATL",ppg:4.0,rpg:3.2,apg:0.4,spg:0.2,bpg:0.8},
  {id:115,name:"Aaron Wiggins",pos:"F",team:"ATL",ppg:6.5,rpg:2.8,apg:1.0,spg:0.5,bpg:0.2},
  {id:116,name:"Keshon Gilbert",pos:"G",team:"ATL",ppg:5.0,rpg:1.8,apg:2.0,spg:0.6,bpg:0.1},
  {id:117,name:"Cam Corhen",pos:"PF",team:"ATL",ppg:4.0,rpg:3.0,apg:0.5,spg:0.3,bpg:0.4},
  {id:118,name:"Kingston Flemings",pos:"G",team:"ATL",ppg:3.5,rpg:1.5,apg:1.5,spg:0.4,bpg:0.1},
  {id:119,name:"RayJ Dennis",pos:"PG",team:"ATL",ppg:3.0,rpg:1.2,apg:2.0,spg:0.3,bpg:0.1},
  {id:120,name:"Kobe Johnson",pos:"G",team:"ATL",ppg:3.0,rpg:1.0,apg:1.2,spg:0.3,bpg:0.1},
  // Boston Celtics
  {id:201,name:"Jayson Tatum",pos:"SF",team:"BOS",ppg:28.5,rpg:9.0,apg:5.2,spg:1.1,bpg:0.7},
  {id:202,name:"Paul George",pos:"GF",team:"BOS",ppg:20.5,rpg:5.8,apg:4.2,spg:1.5,bpg:0.5},
  {id:203,name:"Derrick White",pos:"G",team:"BOS",ppg:15.2,rpg:4.5,apg:5.0,spg:1.4,bpg:1.2},
  {id:204,name:"Sam Hauser",pos:"SF",team:"BOS",ppg:14.5,rpg:4.2,apg:2.0,spg:0.5,bpg:0.3},
  {id:205,name:"Payton Pritchard",pos:"PG",team:"BOS",ppg:14.0,rpg:3.2,apg:4.5,spg:0.7,bpg:0.2},
  {id:206,name:"Mitchell Robinson",pos:"C",team:"BOS",ppg:8.5,rpg:9.5,apg:0.8,spg:0.5,bpg:1.8},
  {id:207,name:"Neemias Queta",pos:"C",team:"BOS",ppg:7.5,rpg:6.5,apg:0.8,spg:0.4,bpg:1.2},
  {id:208,name:"Mike Conley",pos:"PG",team:"BOS",ppg:9.0,rpg:2.5,apg:5.0,spg:0.8,bpg:0.2},
  {id:209,name:"Baylor Scheierman",pos:"PG",team:"BOS",ppg:8.5,rpg:3.5,apg:2.5,spg:0.5,bpg:0.2},
  {id:210,name:"Ron Harper Jr.",pos:"F",team:"BOS",ppg:7.0,rpg:3.2,apg:1.2,spg:0.5,bpg:0.2},
  {id:211,name:"Jordan Walsh",pos:"F",team:"BOS",ppg:5.5,rpg:3.0,apg:0.8,spg:0.6,bpg:0.5},
  {id:212,name:"Dillon Mitchell",pos:"F",team:"BOS",ppg:5.0,rpg:3.5,apg:0.5,spg:0.5,bpg:0.4},
  {id:213,name:"Devin Carter",pos:"G",team:"BOS",ppg:6.0,rpg:2.0,apg:2.0,spg:0.8,bpg:0.2},
  {id:214,name:"Tucker DeVries",pos:"F",team:"BOS",ppg:4.5,rpg:2.5,apg:0.8,spg:0.4,bpg:0.2},
  {id:215,name:"Hugo Gonzalez",pos:"F",team:"BOS",ppg:3.5,rpg:2.0,apg:0.5,spg:0.3,bpg:0.3},
  {id:216,name:"Chris Cenac Jr.",pos:"C",team:"BOS",ppg:3.0,rpg:2.5,apg:0.3,spg:0.2,bpg:0.5},
  {id:217,name:"Luka Garza",pos:"C",team:"BOS",ppg:4.5,rpg:3.0,apg:0.5,spg:0.2,bpg:0.3},
  {id:218,name:"Amari Williams",pos:"PF",team:"BOS",ppg:3.5,rpg:3.2,apg:0.4,spg:0.3,bpg:0.6},
  {id:219,name:"Gabe McGlothan",pos:"PF",team:"BOS",ppg:3.0,rpg:2.8,apg:0.3,spg:0.2,bpg:0.4},
  {id:220,name:"Milos Uzan",pos:"G",team:"BOS",ppg:3.0,rpg:1.0,apg:1.5,spg:0.3,bpg:0.1},
  {id:221,name:"Hayden Gray",pos:"G",team:"BOS",ppg:2.5,rpg:0.8,apg:1.0,spg:0.2,bpg:0.1},
  // Brooklyn Nets
  {id:301,name:"Julius Randle",pos:"PF",team:"BKN",ppg:22.5,rpg:9.5,apg:4.8,spg:0.8,bpg:0.5},
  {id:302,name:"Michael Porter Jr.",pos:"PF",team:"BKN",ppg:19.5,rpg:8.0,apg:2.5,spg:0.8,bpg:0.8},
  {id:303,name:"Terance Mann",pos:"SG",team:"BKN",ppg:14.5,rpg:4.8,apg:3.0,spg:0.9,bpg:0.3},
  {id:304,name:"Grant Nelson",pos:"F",team:"BKN",ppg:13.0,rpg:5.5,apg:2.5,spg:0.8,bpg:1.0},
  {id:305,name:"Egor Demin",pos:"PG",team:"BKN",ppg:11.5,rpg:4.0,apg:5.0,spg:0.8,bpg:0.3},
  {id:306,name:"Nolan Traore",pos:"F",team:"BKN",ppg:9.0,rpg:3.5,apg:2.5,spg:0.7,bpg:0.4},
  {id:307,name:"Day'Ron Sharpe",pos:"PF",team:"BKN",ppg:10.5,rpg:8.5,apg:1.5,spg:0.5,bpg:1.0},
  {id:308,name:"Noah Clowney",pos:"F",team:"BKN",ppg:8.5,rpg:5.0,apg:1.0,spg:0.6,bpg:0.8},
  {id:309,name:"Moe Wagner",pos:"PF",team:"BKN",ppg:11.0,rpg:5.5,apg:1.8,spg:0.4,bpg:0.5},
  {id:310,name:"Keon Ellis",pos:"F",team:"BKN",ppg:8.0,rpg:3.5,apg:1.5,spg:1.0,bpg:0.4},
  {id:311,name:"Ben Saraf",pos:"G",team:"BKN",ppg:7.5,rpg:2.5,apg:3.5,spg:0.6,bpg:0.2},
  {id:312,name:"Chaney Johnson",pos:"F",team:"BKN",ppg:5.0,rpg:3.8,apg:0.6,spg:0.4,bpg:0.6},
  {id:313,name:"Danny Wolf",pos:"C",team:"BKN",ppg:6.0,rpg:5.0,apg:1.5,spg:0.3,bpg:0.8},
  {id:314,name:"Joshua Jefferson",pos:"C",team:"BKN",ppg:5.5,rpg:4.5,apg:0.5,spg:0.3,bpg:1.0},
  {id:315,name:"Josh Minott",pos:"F",team:"BKN",ppg:4.5,rpg:2.8,apg:0.8,spg:0.5,bpg:0.4},
  {id:316,name:"Tyler Bilodeau",pos:"F",team:"BKN",ppg:4.0,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  {id:317,name:"Mikel Brown Jr.",pos:"G",team:"BKN",ppg:3.5,rpg:1.5,apg:1.8,spg:0.4,bpg:0.1},
  {id:318,name:"Ben Humrichaus",pos:"GF",team:"BKN",ppg:3.0,rpg:1.5,apg:1.0,spg:0.3,bpg:0.2},
  // Charlotte Hornets
  {id:401,name:"Coby White",pos:"PG",team:"CHA",ppg:22.0,rpg:4.2,apg:5.8,spg:1.0,bpg:0.3},
  {id:402,name:"Brandon Miller",pos:"F",team:"CHA",ppg:20.5,rpg:5.5,apg:3.2,spg:1.1,bpg:0.5},
  {id:403,name:"Naz Reid",pos:"C",team:"CHA",ppg:16.5,rpg:7.5,apg:2.5,spg:0.7,bpg:1.2},
  {id:404,name:"Dennis Schroder",pos:"PG",team:"CHA",ppg:15.5,rpg:3.5,apg:6.5,spg:1.0,bpg:0.2},
  {id:405,name:"Tidjane Salaun",pos:"F",team:"CHA",ppg:12.0,rpg:5.5,apg:1.8,spg:0.8,bpg:0.7},
  {id:406,name:"Kon Knueppel",pos:"F",team:"CHA",ppg:11.0,rpg:4.0,apg:2.0,spg:0.6,bpg:0.4},
  {id:407,name:"Grayson Allen",pos:"SG",team:"CHA",ppg:12.0,rpg:3.2,apg:2.0,spg:0.8,bpg:0.3},
  {id:408,name:"Royce O'Neale",pos:"SF",team:"CHA",ppg:9.5,rpg:4.8,apg:2.5,spg:1.0,bpg:0.4},
  {id:409,name:"Pat Connaughton",pos:"SF",team:"CHA",ppg:8.5,rpg:3.5,apg:1.5,spg:0.5,bpg:0.3},
  {id:410,name:"Grant Williams",pos:"SF",team:"CHA",ppg:9.0,rpg:4.5,apg:2.0,spg:0.6,bpg:0.5},
  {id:411,name:"Ryan Kalkbrenner",pos:"C",team:"CHA",ppg:8.0,rpg:5.5,apg:0.8,spg:0.4,bpg:1.5},
  {id:412,name:"Moussa Diabate",pos:"PF",team:"CHA",ppg:7.5,rpg:5.0,apg:0.8,spg:0.5,bpg:0.8},
  {id:413,name:"P.J. Hall",pos:"PF",team:"CHA",ppg:7.0,rpg:4.0,apg:0.8,spg:0.4,bpg:0.5},
  {id:414,name:"Liam McNeeley",pos:"F",team:"CHA",ppg:6.5,rpg:3.5,apg:1.0,spg:0.5,bpg:0.3},
  {id:415,name:"Sion James",pos:"PG",team:"CHA",ppg:5.5,rpg:2.5,apg:2.5,spg:0.7,bpg:0.2},
  {id:416,name:"Kylan Boswell",pos:"G",team:"CHA",ppg:5.0,rpg:1.8,apg:2.5,spg:0.5,bpg:0.1},
  {id:417,name:"Michael Ajayi",pos:"F",team:"CHA",ppg:4.5,rpg:2.8,apg:0.8,spg:0.4,bpg:0.3},
  {id:418,name:"Wyatt Fricks",pos:"F",team:"CHA",ppg:3.5,rpg:2.0,apg:0.5,spg:0.3,bpg:0.3},
  {id:419,name:"Jarkel Joiner",pos:"G",team:"CHA",ppg:4.0,rpg:1.5,apg:2.0,spg:0.4,bpg:0.1},
  {id:420,name:"Christian Anderson Jr.",pos:"G",team:"CHA",ppg:3.0,rpg:1.2,apg:1.5,spg:0.3,bpg:0.1},
  {id:421,name:"Hannes Steinbach",pos:"F",team:"CHA",ppg:2.5,rpg:1.8,apg:0.4,spg:0.2,bpg:0.2},
  // Chicago Bulls
  {id:501,name:"Josh Giddey",pos:"G",team:"CHI",ppg:18.5,rpg:7.8,apg:7.5,spg:1.2,bpg:0.4},
  {id:502,name:"Matas Buzelis",pos:"F",team:"CHI",ppg:17.5,rpg:6.0,apg:2.5,spg:1.0,bpg:0.8},
  {id:503,name:"Nicolas Claxton",pos:"C",team:"CHI",ppg:14.5,rpg:9.5,apg:2.0,spg:0.8,bpg:2.2},
  {id:504,name:"Norman Powell",pos:"SG",team:"CHI",ppg:17.0,rpg:3.5,apg:2.5,spg:0.9,bpg:0.3},
  {id:505,name:"Buddy Hield",pos:"G",team:"CHI",ppg:14.5,rpg:3.5,apg:2.8,spg:0.7,bpg:0.2},
  {id:506,name:"Patrick Williams",pos:"G",team:"CHI",ppg:13.0,rpg:5.0,apg:2.5,spg:1.0,bpg:0.6},
  {id:507,name:"Noa Essengue",pos:"F",team:"CHI",ppg:10.5,rpg:4.5,apg:1.8,spg:0.8,bpg:0.6},
  {id:508,name:"Zach Collins",pos:"C",team:"CHI",ppg:12.0,rpg:6.5,apg:2.0,spg:0.5,bpg:0.8},
  {id:509,name:"Tre Jones",pos:"PG",team:"CHI",ppg:11.5,rpg:3.0,apg:6.0,spg:1.0,bpg:0.2},
  {id:510,name:"Isaac Okoro",pos:"SG",team:"CHI",ppg:10.0,rpg:3.8,apg:1.8,spg:1.2,bpg:0.4},
  {id:511,name:"Jordan Hawkins",pos:"G",team:"CHI",ppg:9.5,rpg:2.5,apg:1.5,spg:0.6,bpg:0.2},
  {id:512,name:"B.J. Boston Jr.",pos:"SG",team:"CHI",ppg:9.0,rpg:3.0,apg:1.8,spg:0.7,bpg:0.3},
  {id:513,name:"Jalen Smith",pos:"C",team:"CHI",ppg:10.0,rpg:6.5,apg:1.0,spg:0.5,bpg:1.0},
  {id:514,name:"Jalen Bridges",pos:"F",team:"CHI",ppg:7.0,rpg:3.5,apg:1.0,spg:0.5,bpg:0.4},
  {id:515,name:"Leonard Miller",pos:"F",team:"CHI",ppg:6.5,rpg:4.0,apg:1.2,spg:0.5,bpg:0.5},
  {id:516,name:"Orlando Robinson",pos:"PF",team:"CHI",ppg:7.5,rpg:5.5,apg:1.0,spg:0.3,bpg:0.7},
  {id:517,name:"Drew Peterson",pos:"F",team:"CHI",ppg:5.5,rpg:3.0,apg:1.0,spg:0.5,bpg:0.3},
  {id:518,name:"Tobe Awaka",pos:"C",team:"CHI",ppg:5.0,rpg:4.0,apg:0.5,spg:0.3,bpg:0.8},
  {id:519,name:"Dailyn Swain",pos:"SF",team:"CHI",ppg:4.0,rpg:2.0,apg:0.8,spg:0.4,bpg:0.2},
  {id:520,name:"Jaylin Sellers",pos:"G",team:"CHI",ppg:3.5,rpg:1.5,apg:1.5,spg:0.3,bpg:0.1},
  {id:521,name:"Caleb Wilson",pos:"F",team:"CHI",ppg:3.0,rpg:1.8,apg:0.5,spg:0.2,bpg:0.2},
  // Cleveland Cavaliers
  {id:601,name:"Donovan Mitchell",pos:"SG",team:"CLE",ppg:27.5,rpg:4.5,apg:6.2,spg:1.5,bpg:0.4},
  {id:602,name:"Darius Garland",pos:"G",team:"LAC",ppg:22.0,rpg:3.5,apg:7.5,spg:1.2,bpg:0.3},
  {id:603,name:"Evan Mobley",pos:"PF",team:"CLE",ppg:20.5,rpg:10.5,apg:3.5,spg:1.0,bpg:2.5},
  {id:604,name:"Jarrett Allen",pos:"C",team:"CLE",ppg:14.5,rpg:11.0,apg:2.0,spg:0.7,bpg:1.2},
  {id:605,name:"James Harden",pos:"SG",team:"CLE",ppg:19.5,rpg:5.5,apg:8.5,spg:1.2,bpg:0.5},
  {id:606,name:"Craig Porter Jr.",pos:"PG",team:"CLE",ppg:11.5,rpg:3.5,apg:5.5,spg:1.0,bpg:0.2},
  {id:607,name:"Peyton Watson",pos:"GF",team:"CLE",ppg:10.0,rpg:4.5,apg:1.8,spg:1.2,bpg:0.8},
  {id:608,name:"Sam Merrill",pos:"G",team:"CLE",ppg:9.5,rpg:2.5,apg:2.0,spg:0.5,bpg:0.2},
  {id:609,name:"Khalifa Diop",pos:"C",team:"CLE",ppg:7.5,rpg:5.5,apg:0.8,spg:0.5,bpg:1.5},
  {id:610,name:"Thomas Bryant",pos:"C",team:"CLE",ppg:8.5,rpg:5.8,apg:0.8,spg:0.3,bpg:0.8},
  {id:611,name:"Mario Hezonja",pos:"SG",team:"CLE",ppg:8.0,rpg:3.5,apg:1.5,spg:0.6,bpg:0.3},
  {id:612,name:"Tyrese Proctor",pos:"PG",team:"CLE",ppg:7.0,rpg:2.5,apg:3.5,spg:0.7,bpg:0.2},
  {id:613,name:"Jaylon Tyson",pos:"F",team:"CLE",ppg:6.5,rpg:3.0,apg:1.2,spg:0.5,bpg:0.3},
  {id:614,name:"Nae'qwan Tomlin",pos:"F",team:"CLE",ppg:5.5,rpg:3.0,apg:0.8,spg:0.5,bpg:0.4},
  {id:615,name:"Meleek Thomas",pos:"G",team:"CLE",ppg:5.0,rpg:2.0,apg:1.5,spg:0.5,bpg:0.2},
  {id:616,name:"Ernest Udeh Jr.",pos:"C",team:"CLE",ppg:4.5,rpg:3.5,apg:0.5,spg:0.3,bpg:0.8},
  {id:617,name:"Riley Minix",pos:"SF",team:"CLE",ppg:4.0,rpg:2.0,apg:0.8,spg:0.4,bpg:0.2},
  {id:618,name:"Tristan Enaruna",pos:"PF",team:"CLE",ppg:3.5,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  {id:619,name:"Jax Robinson",pos:"F",team:"CLE",ppg:3.0,rpg:2.0,apg:0.5,spg:0.2,bpg:0.2},
  {id:620,name:"Zack Austin",pos:"F",team:"CLE",ppg:2.5,rpg:1.8,apg:0.4,spg:0.2,bpg:0.2},
  {id:621,name:"Noam Yaacov",pos:"G",team:"CLE",ppg:2.5,rpg:1.0,apg:1.2,spg:0.2,bpg:0.1},
  // Dallas Mavericks
  {id:701,name:"Kyrie Irving",pos:"G",team:"DAL",ppg:25.5,rpg:5.0,apg:6.5,spg:1.3,bpg:0.5},
  {id:702,name:"Cooper Flagg",pos:"F",team:"DAL",ppg:22.0,rpg:8.5,apg:4.5,spg:1.5,bpg:1.2},
  {id:703,name:"Daniel Gafford",pos:"C",team:"DAL",ppg:13.5,rpg:9.0,apg:1.5,spg:0.8,bpg:2.5},
  {id:704,name:"Dereck Lively II",pos:"C",team:"DAL",ppg:12.5,rpg:9.5,apg:2.0,spg:0.5,bpg:1.8},
  {id:705,name:"P.J. Washington",pos:"PF",team:"DAL",ppg:14.0,rpg:6.5,apg:2.5,spg:1.0,bpg:0.8},
  {id:706,name:"Max Christie",pos:"F",team:"DAL",ppg:12.5,rpg:4.0,apg:2.0,spg:0.9,bpg:0.4},
  {id:707,name:"Naji Marshall",pos:"SF",team:"DAL",ppg:10.5,rpg:4.5,apg:2.5,spg:1.0,bpg:0.4},
  {id:708,name:"Caleb Martin",pos:"G",team:"DAL",ppg:9.5,rpg:4.5,apg:2.2,spg:1.0,bpg:0.4},
  {id:709,name:"Jett Howard",pos:"GF",team:"DAL",ppg:10.0,rpg:3.0,apg:1.8,spg:0.6,bpg:0.3},
  {id:710,name:"Santi Aldama",pos:"C",team:"DAL",ppg:11.0,rpg:6.0,apg:2.0,spg:0.5,bpg:0.8},
  {id:711,name:"Zaccharie Risacher",pos:"F",team:"DAL",ppg:9.0,rpg:4.5,apg:1.5,spg:0.7,bpg:0.5},
  {id:712,name:"Dwight Powell",pos:"PF",team:"DAL",ppg:7.0,rpg:4.5,apg:1.0,spg:0.3,bpg:0.5},
  {id:713,name:"Marcus Sasser",pos:"G",team:"DAL",ppg:7.5,rpg:2.0,apg:2.5,spg:0.8,bpg:0.2},
  {id:714,name:"Tobi Lawal",pos:"F",team:"DAL",ppg:5.5,rpg:3.5,apg:0.8,spg:0.5,bpg:0.6},
  {id:715,name:"Moussa Cisse",pos:"F",team:"DAL",ppg:5.0,rpg:4.0,apg:0.5,spg:0.5,bpg:1.0},
  {id:716,name:"Seth Lundy",pos:"GF",team:"DAL",ppg:5.5,rpg:2.5,apg:0.8,spg:0.4,bpg:0.2},
  {id:717,name:"Tarik Biberovic",pos:"G",team:"DAL",ppg:4.5,rpg:2.0,apg:1.5,spg:0.4,bpg:0.2},
  {id:718,name:"John Poulakidas",pos:"GF",team:"DAL",ppg:3.5,rpg:1.5,apg:0.8,spg:0.3,bpg:0.2},
  {id:719,name:"Sergio De Larrea",pos:"F",team:"DAL",ppg:3.0,rpg:2.0,apg:0.5,spg:0.2,bpg:0.3},
  {id:720,name:"Jorge Diaz-Graham",pos:"C",team:"DAL",ppg:2.5,rpg:2.5,apg:0.3,spg:0.2,bpg:0.5},
  // Denver Nuggets
  {id:801,name:"Nikola Jokic",pos:"C",team:"DEN",ppg:27.0,rpg:13.0,apg:10.5,spg:1.4,bpg:0.9},
  {id:802,name:"Jamal Murray",pos:"SG",team:"DEN",ppg:22.5,rpg:5.0,apg:7.0,spg:1.1,bpg:0.3},
  {id:803,name:"Aaron Gordon",pos:"F",team:"DEN",ppg:15.5,rpg:7.5,apg:3.5,spg:1.0,bpg:0.8},
  {id:804,name:"DeMar DeRozan",pos:"GF",team:"DEN",ppg:22.0,rpg:4.5,apg:4.5,spg:0.8,bpg:0.4},
  {id:805,name:"Christian Braun",pos:"SF",team:"DEN",ppg:14.5,rpg:5.0,apg:2.5,spg:0.9,bpg:0.5},
  {id:806,name:"Cameron Johnson",pos:"G",team:"DEN",ppg:16.0,rpg:4.5,apg:2.5,spg:0.7,bpg:0.4},
  {id:807,name:"Cam Whitmore",pos:"F",team:"DEN",ppg:14.0,rpg:5.0,apg:1.8,spg:1.0,bpg:0.5},
  {id:808,name:"Ryan Nembhard",pos:"PG",team:"DEN",ppg:12.5,rpg:3.0,apg:5.5,spg:1.0,bpg:0.2},
  {id:809,name:"DaRon Holmes II",pos:"PF",team:"DEN",ppg:12.0,rpg:5.5,apg:1.5,spg:0.8,bpg:1.2},
  {id:810,name:"Tyus Jones",pos:"PG",team:"DEN",ppg:9.5,rpg:2.5,apg:5.5,spg:0.7,bpg:0.2},
  {id:811,name:"Marvin Bagley III",pos:"PF",team:"DEN",ppg:10.5,rpg:7.0,apg:1.0,spg:0.5,bpg:0.7},
  {id:812,name:"Alpha Diallo",pos:"SF",team:"DEN",ppg:8.5,rpg:4.5,apg:1.5,spg:0.8,bpg:0.4},
  {id:813,name:"Julian Strawther",pos:"GF",team:"DEN",ppg:9.0,rpg:3.5,apg:1.5,spg:0.6,bpg:0.3},
  {id:814,name:"Coleman Hawkins",pos:"SF",team:"DEN",ppg:7.0,rpg:4.0,apg:1.2,spg:0.5,bpg:0.5},
  {id:815,name:"Trevon Brazile",pos:"F",team:"DEN",ppg:6.5,rpg:4.5,apg:0.8,spg:0.5,bpg:0.8},
  {id:816,name:"Emanuel Miller",pos:"SF",team:"DEN",ppg:5.5,rpg:3.0,apg:0.8,spg:0.5,bpg:0.3},
  {id:817,name:"Spencer Jones",pos:"SF",team:"DEN",ppg:5.0,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:818,name:"Zeke Nnaji",pos:"PF",team:"DEN",ppg:6.0,rpg:4.0,apg:0.5,spg:0.3,bpg:0.4},
  {id:819,name:"Dane Goodwin",pos:"SG",team:"DEN",ppg:4.5,rpg:2.0,apg:0.8,spg:0.3,bpg:0.2},
  {id:820,name:"Bryce Hopkins",pos:"F",team:"DEN",ppg:3.5,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  // Detroit Pistons
  {id:901,name:"Cade Cunningham",pos:"SF",team:"DET",ppg:26.0,rpg:5.5,apg:7.5,spg:1.3,bpg:0.5},
  {id:902,name:"Ausar Thompson",pos:"G",team:"DET",ppg:18.5,rpg:6.0,apg:3.5,spg:2.0,bpg:0.8},
  {id:903,name:"Jalen Duren",pos:"PF",team:"DET",ppg:16.5,rpg:12.5,apg:2.0,spg:0.8,bpg:1.5},
  {id:904,name:"Ron Holland",pos:"F",team:"DET",ppg:14.5,rpg:6.0,apg:2.5,spg:1.5,bpg:0.8},
  {id:905,name:"John Collins",pos:"PF",team:"DET",ppg:16.5,rpg:8.0,apg:2.0,spg:0.8,bpg:0.7},
  {id:906,name:"Duncan Robinson",pos:"F",team:"DET",ppg:13.5,rpg:3.5,apg:2.5,spg:0.5,bpg:0.3},
  {id:907,name:"Taurean Prince",pos:"F",team:"DET",ppg:11.5,rpg:4.5,apg:1.8,spg:0.7,bpg:0.4},
  {id:908,name:"Kevin Huerter",pos:"SF",team:"DET",ppg:13.0,rpg:4.0,apg:3.0,spg:0.7,bpg:0.3},
  {id:909,name:"Isaiah Joe",pos:"SG",team:"DET",ppg:10.5,rpg:2.5,apg:1.8,spg:0.6,bpg:0.2},
  {id:910,name:"Paul Reed Jr.",pos:"F",team:"DET",ppg:9.5,rpg:7.0,apg:1.2,spg:0.7,bpg:1.0},
  {id:911,name:"Chaz Lanier",pos:"G",team:"DET",ppg:8.5,rpg:2.5,apg:2.0,spg:0.5,bpg:0.2},
  {id:912,name:"Daniss Jenkins",pos:"G",team:"DET",ppg:7.0,rpg:2.5,apg:3.5,spg:0.7,bpg:0.2},
  {id:913,name:"Isaac Jones",pos:"C",team:"DET",ppg:6.5,rpg:4.5,apg:0.5,spg:0.3,bpg:1.0},
  {id:914,name:"Ugonna Onyenso",pos:"C",team:"DET",ppg:5.5,rpg:4.0,apg:0.5,spg:0.3,bpg:1.2},
  {id:915,name:"Brice Williams",pos:"F",team:"DET",ppg:5.0,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:916,name:"Tolu Smith",pos:"F",team:"DET",ppg:4.5,rpg:3.0,apg:0.5,spg:0.3,bpg:0.4},
  {id:917,name:"E.J. Harkless",pos:"PG",team:"DET",ppg:4.0,rpg:1.5,apg:2.0,spg:0.4,bpg:0.1},
  {id:918,name:"Javonte Green",pos:"G",team:"DET",ppg:5.5,rpg:2.8,apg:1.2,spg:0.8,bpg:0.3},
  {id:919,name:"Ebuka Okorie",pos:"PG",team:"DET",ppg:3.5,rpg:1.5,apg:1.8,spg:0.4,bpg:0.1},
  {id:920,name:"John Ukomadu",pos:"F",team:"DET",ppg:3.0,rpg:2.0,apg:0.5,spg:0.2,bpg:0.3},
  {id:921,name:"Okorie Onyenso",pos:"C",team:"DET",ppg:2.5,rpg:2.0,apg:0.3,spg:0.2,bpg:0.5},
  // Golden State Warriors
  {id:1001,name:"Stephen Curry",pos:"G",team:"GSW",ppg:28.5,rpg:5.5,apg:7.0,spg:1.5,bpg:0.3},
  {id:1002,name:"Jimmy Butler III",pos:"GF",team:"GSW",ppg:22.5,rpg:6.5,apg:5.5,spg:1.8,bpg:0.5},
  {id:1003,name:"Draymond Green",pos:"F",team:"GSW",ppg:10.5,rpg:8.5,apg:7.5,spg:1.2,bpg:1.0},
  {id:1004,name:"Kristaps Porzingis",pos:"FC",team:"GSW",ppg:20.5,rpg:8.0,apg:2.5,spg:0.7,bpg:2.0},
  {id:1005,name:"Brandin Podziemski",pos:"SG",team:"GSW",ppg:16.5,rpg:5.5,apg:4.0,spg:1.0,bpg:0.4},
  {id:1006,name:"Moses Moody",pos:"SG",team:"GSW",ppg:14.5,rpg:3.5,apg:2.0,spg:0.8,bpg:0.4},
  {id:1007,name:"Al Horford",pos:"FC",team:"GSW",ppg:9.5,rpg:6.5,apg:3.0,spg:0.7,bpg:1.2},
  {id:1008,name:"Gary Payton II",pos:"G",team:"GSW",ppg:9.5,rpg:3.5,apg:2.5,spg:1.5,bpg:0.5},
  {id:1009,name:"De'Anthony Melton",pos:"SG",team:"GSW",ppg:11.0,rpg:3.5,apg:3.0,spg:1.2,bpg:0.4},
  {id:1010,name:"Dalen Terry",pos:"PG",team:"GSW",ppg:9.0,rpg:3.5,apg:4.0,spg:1.0,bpg:0.3},
  {id:1011,name:"Charles Bassey",pos:"PF",team:"GSW",ppg:8.5,rpg:6.0,apg:0.8,spg:0.5,bpg:1.2},
  {id:1012,name:"Georges Niang",pos:"F",team:"GSW",ppg:10.0,rpg:3.5,apg:2.0,spg:0.5,bpg:0.2},
  {id:1013,name:"Gui Santos",pos:"GF",team:"GSW",ppg:7.5,rpg:3.5,apg:1.5,spg:0.7,bpg:0.4},
  {id:1014,name:"Will Richard",pos:"F",team:"GSW",ppg:6.5,rpg:3.0,apg:1.0,spg:0.6,bpg:0.4},
  {id:1015,name:"Graham Ike",pos:"F",team:"GSW",ppg:6.0,rpg:4.0,apg:0.5,spg:0.3,bpg:0.6},
  {id:1016,name:"Steven Adams",pos:"C",team:"GSW",ppg:7.5,rpg:8.5,apg:1.5,spg:0.5,bpg:0.8},
  {id:1017,name:"L.J. Cryer",pos:"PG",team:"GSW",ppg:7.0,rpg:1.5,apg:2.5,spg:0.5,bpg:0.1},
  {id:1018,name:"Tyler Burton",pos:"SF",team:"GSW",ppg:5.0,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:1019,name:"Yaxel Lendeborg",pos:"F",team:"GSW",ppg:4.5,rpg:3.5,apg:0.5,spg:0.4,bpg:0.5},
  {id:1020,name:"Malevy Leons",pos:"PF",team:"GSW",ppg:3.5,rpg:2.8,apg:0.4,spg:0.3,bpg:0.4},
  {id:1021,name:"Brandon Williams",pos:"PG",team:"GSW",ppg:4.0,rpg:1.5,apg:2.0,spg:0.4,bpg:0.1},
  {id:1022,name:"Alex Toohey",pos:"F",team:"GSW",ppg:3.0,rpg:1.8,apg:0.5,spg:0.2,bpg:0.2},
  // Houston Rockets
  {id:1101,name:"Kevin Durant",pos:"SF",team:"HOU",ppg:27.5,rpg:7.5,apg:5.0,spg:0.9,bpg:1.5},
  {id:1102,name:"Alperen Sengun",pos:"C",team:"HOU",ppg:22.0,rpg:11.0,apg:5.5,spg:0.8,bpg:1.2},
  {id:1103,name:"Amen Thompson",pos:"G",team:"HOU",ppg:19.5,rpg:7.5,apg:5.5,spg:1.5,bpg:0.8},
  {id:1104,name:"Fred VanVleet",pos:"G",team:"HOU",ppg:16.5,rpg:3.5,apg:7.0,spg:1.3,bpg:0.3},
  {id:1105,name:"Jabari Smith Jr.",pos:"F",team:"HOU",ppg:16.0,rpg:7.5,apg:2.0,spg:1.0,bpg:1.2},
  {id:1106,name:"Marcus Smart",pos:"PG",team:"HOU",ppg:12.5,rpg:3.5,apg:5.5,spg:1.8,bpg:0.5},
  {id:1107,name:"Tari Eason",pos:"F",team:"HOU",ppg:13.0,rpg:6.0,apg:1.5,spg:1.5,bpg:0.7},
  {id:1108,name:"Reed Sheppard",pos:"G",team:"HOU",ppg:12.0,rpg:3.0,apg:4.5,spg:1.2,bpg:0.3},
  {id:1109,name:"Bogdan Bogdanovic",pos:"SG",team:"HOU",ppg:14.0,rpg:3.5,apg:3.5,spg:0.7,bpg:0.3},
  {id:1110,name:"Clint Capela",pos:"PF",team:"HOU",ppg:11.0,rpg:10.5,apg:1.5,spg:0.6,bpg:1.5},
  {id:1111,name:"Kobe Brown",pos:"GF",team:"HOU",ppg:10.5,rpg:4.5,apg:2.5,spg:0.8,bpg:0.4},
  {id:1112,name:"Julian Phillips",pos:"F",team:"HOU",ppg:8.5,rpg:4.0,apg:1.5,spg:0.8,bpg:0.5},
  {id:1113,name:"Jae'sean Tate",pos:"F",team:"HOU",ppg:9.0,rpg:4.5,apg:2.0,spg:0.9,bpg:0.4},
  {id:1114,name:"Bruce Thornton",pos:"G",team:"HOU",ppg:8.0,rpg:2.5,apg:3.5,spg:0.7,bpg:0.2},
  {id:1115,name:"Johnny Furphy",pos:"F",team:"HOU",ppg:6.5,rpg:3.5,apg:1.0,spg:0.5,bpg:0.3},
  {id:1116,name:"Sean Pedulla",pos:"G",team:"HOU",ppg:6.0,rpg:2.0,apg:3.0,spg:0.6,bpg:0.1},
  {id:1117,name:"Quadir Copeland",pos:"F",team:"HOU",ppg:5.5,rpg:2.5,apg:1.0,spg:0.5,bpg:0.3},
  {id:1118,name:"Isaiah Crawford",pos:"GF",team:"HOU",ppg:5.0,rpg:2.5,apg:0.8,spg:0.5,bpg:0.3},
  {id:1119,name:"Oscar Tshiebwe",pos:"F",team:"HOU",ppg:6.0,rpg:5.5,apg:0.5,spg:0.4,bpg:0.5},
  // Indiana Pacers
  {id:1201,name:"Tyrese Haliburton",pos:"PG",team:"IND",ppg:23.5,rpg:4.5,apg:11.5,spg:1.5,bpg:0.4},
  {id:1202,name:"Pascal Siakam",pos:"F",team:"IND",ppg:22.5,rpg:8.0,apg:4.5,spg:1.2,bpg:0.8},
  {id:1203,name:"Myles Turner",pos:"FC",team:"IND",ppg:15.5,rpg:7.5,apg:2.0,spg:0.8,bpg:2.5},
  {id:1204,name:"Obi Toppin",pos:"F",team:"IND",ppg:14.0,rpg:5.5,apg:1.8,spg:0.8,bpg:0.5},
  {id:1205,name:"Andrew Nembhard",pos:"PG",team:"IND",ppg:13.5,rpg:3.5,apg:5.5,spg:1.0,bpg:0.3},
  {id:1206,name:"Kelly Oubre Jr.",pos:"SF",team:"IND",ppg:15.5,rpg:5.0,apg:2.0,spg:1.2,bpg:0.5},
  {id:1207,name:"Braden Smith",pos:"PG",team:"IND",ppg:12.5,rpg:4.5,apg:6.0,spg:1.5,bpg:0.3},
  {id:1208,name:"Ben Sheppard",pos:"G",team:"IND",ppg:11.5,rpg:3.5,apg:2.5,spg:0.7,bpg:0.3},
  {id:1209,name:"Aaron Nesmith",pos:"F",team:"IND",ppg:11.0,rpg:4.5,apg:1.5,spg:1.0,bpg:0.5},
  {id:1210,name:"T.J. McConnell",pos:"G",team:"IND",ppg:9.5,rpg:2.5,apg:5.5,spg:1.2,bpg:0.2},
  {id:1211,name:"Larry Nance Jr.",pos:"SF",team:"IND",ppg:9.5,rpg:6.0,apg:2.5,spg:0.8,bpg:0.6},
  {id:1212,name:"Ivica Zubac",pos:"C",team:"IND",ppg:11.5,rpg:9.5,apg:1.5,spg:0.5,bpg:1.2},
  {id:1213,name:"Jarace Walker",pos:"G",team:"IND",ppg:8.5,rpg:4.5,apg:2.0,spg:0.9,bpg:0.5},
  {id:1214,name:"Keba Keita",pos:"C",team:"IND",ppg:6.5,rpg:5.0,apg:0.8,spg:0.4,bpg:1.0},
  {id:1215,name:"Quenton Jackson",pos:"GF",team:"IND",ppg:6.0,rpg:2.5,apg:1.5,spg:0.7,bpg:0.3},
  {id:1216,name:"James Huff",pos:"C",team:"IND",ppg:5.5,rpg:4.0,apg:0.5,spg:0.3,bpg:1.0},
  {id:1217,name:"James Johnson",pos:"F",team:"IND",ppg:5.0,rpg:3.0,apg:1.2,spg:0.5,bpg:0.4},
  {id:1218,name:"Jalen Slawson",pos:"F",team:"IND",ppg:4.5,rpg:2.8,apg:0.8,spg:0.4,bpg:0.4},
  {id:1219,name:"Rienk Mast",pos:"C",team:"IND",ppg:4.0,rpg:3.5,apg:0.5,spg:0.2,bpg:0.6},
  // LA Clippers
  {id:1301,name:"Bradley Beal",pos:"SG",team:"LAC",ppg:23.5,rpg:4.5,apg:5.5,spg:1.1,bpg:0.3},
  {id:1302,name:"Brandon Ingram",pos:"SF",team:"LAC",ppg:24.0,rpg:6.5,apg:5.5,spg:1.0,bpg:0.6},
  {id:1304,name:"Brook Lopez",pos:"C",team:"LAC",ppg:14.5,rpg:6.0,apg:2.5,spg:0.5,bpg:2.2},
  {id:1305,name:"Rui Hachimura",pos:"F",team:"LAC",ppg:15.5,rpg:6.0,apg:2.0,spg:0.7,bpg:0.6},
  {id:1306,name:"Gradey Dick",pos:"GF",team:"LAC",ppg:14.5,rpg:4.5,apg:2.5,spg:0.7,bpg:0.3},
  {id:1307,name:"Kris Dunn",pos:"SG",team:"LAC",ppg:12.5,rpg:4.5,apg:4.5,spg:2.0,bpg:0.5},
  {id:1308,name:"Isaiah Jackson",pos:"PF",team:"LAC",ppg:10.5,rpg:7.5,apg:1.0,spg:0.6,bpg:1.8},
  {id:1309,name:"Derrick Jones",pos:"SF",team:"LAC",ppg:9.5,rpg:4.5,apg:1.5,spg:1.0,bpg:0.8},
  {id:1310,name:"Max Strus",pos:"G",team:"LAC",ppg:11.0,rpg:3.5,apg:3.0,spg:0.7,bpg:0.2},
  {id:1311,name:"Cameron Christie",pos:"SG",team:"LAC",ppg:9.0,rpg:2.5,apg:2.0,spg:0.6,bpg:0.2},
  {id:1312,name:"Baba Miller",pos:"C",team:"LAC",ppg:7.0,rpg:5.0,apg:0.8,spg:0.4,bpg:1.2},
  {id:1313,name:"Jahmyl Telfort",pos:"SF",team:"LAC",ppg:7.0,rpg:3.0,apg:1.2,spg:0.6,bpg:0.4},
  {id:1314,name:"Yanic Konan Niederhauser",pos:"F",team:"LAC",ppg:5.5,rpg:3.5,apg:0.8,spg:0.4,bpg:0.6},
  {id:1315,name:"Fletcher Loyer",pos:"GF",team:"LAC",ppg:6.5,rpg:2.0,apg:2.0,spg:0.5,bpg:0.2},
  {id:1316,name:"Jordan Miller",pos:"G",team:"LAC",ppg:5.5,rpg:2.5,apg:1.5,spg:0.5,bpg:0.2},
  {id:1317,name:"Nick Martinelli",pos:"F",team:"LAC",ppg:4.5,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:1318,name:"Blake Wesley",pos:"SG",team:"LAC",ppg:5.0,rpg:2.0,apg:1.5,spg:0.5,bpg:0.2},
  {id:1319,name:"Kobe Sanders",pos:"G",team:"LAC",ppg:4.0,rpg:1.5,apg:1.8,spg:0.4,bpg:0.1},
  {id:1320,name:"Jalen Pickett",pos:"F",team:"LAC",ppg:3.5,rpg:1.8,apg:1.2,spg:0.3,bpg:0.1},
  {id:1321,name:"Keaton Wagler",pos:"SG",team:"LAC",ppg:3.0,rpg:1.2,apg:0.8,spg:0.3,bpg:0.1},
  // Los Angeles Lakers
  {id:1401,name:"Luka Doncic",pos:"SF",team:"LAL",ppg:29.5,rpg:9.5,apg:8.5,spg:1.4,bpg:0.5},
  {id:1402,name:"Austin Reaves",pos:"PG",team:"LAL",ppg:20.5,rpg:5.5,apg:6.5,spg:1.0,bpg:0.4},
  {id:1403,name:"Dalton Knecht",pos:"F",team:"LAL",ppg:17.5,rpg:5.0,apg:2.5,spg:0.8,bpg:0.5},
  {id:1404,name:"Walker Kessler",pos:"C",team:"LAL",ppg:13.5,rpg:11.0,apg:1.5,spg:0.8,bpg:3.0},
  {id:1405,name:"Collin Sexton",pos:"PG",team:"LAL",ppg:17.0,rpg:3.0,apg:5.0,spg:0.9,bpg:0.2},
  {id:1406,name:"Matisse Thybulle",pos:"SF",team:"LAL",ppg:10.0,rpg:4.0,apg:1.8,spg:2.0,bpg:0.8},
  {id:1407,name:"Jarred Vanderbilt",pos:"PF",team:"LAL",ppg:8.5,rpg:6.5,apg:2.0,spg:1.0,bpg:0.5},
  {id:1408,name:"Quentin Grimes",pos:"SG",team:"LAL",ppg:12.5,rpg:3.5,apg:2.5,spg:0.9,bpg:0.3},
  {id:1409,name:"Jake LaRavia",pos:"F",team:"LAL",ppg:10.5,rpg:4.5,apg:2.0,spg:0.8,bpg:0.5},
  {id:1410,name:"Jaden Hardy",pos:"SG",team:"LAL",ppg:11.0,rpg:2.5,apg:2.5,spg:0.6,bpg:0.2},
  {id:1411,name:"Kevon Looney",pos:"PF",team:"LAL",ppg:7.5,rpg:7.5,apg:1.5,spg:0.5,bpg:0.5},
  {id:1412,name:"Arthur Kaluma",pos:"F",team:"LAL",ppg:7.0,rpg:3.5,apg:1.2,spg:0.6,bpg:0.4},
  {id:1413,name:"Ziaire Williams",pos:"F",team:"LAL",ppg:9.0,rpg:3.5,apg:1.8,spg:0.7,bpg:0.5},
  {id:1414,name:"Bronny James",pos:"G",team:"LAL",ppg:6.5,rpg:2.5,apg:2.5,spg:0.6,bpg:0.3},
  {id:1415,name:"Sandro Mamukelashvili",pos:"F",team:"LAL",ppg:5.5,rpg:3.0,apg:1.0,spg:0.3,bpg:0.3},
  {id:1416,name:"AK Okereke",pos:"F",team:"LAL",ppg:5.0,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:1417,name:"Cole Swider",pos:"F",team:"LAL",ppg:4.5,rpg:2.0,apg:0.8,spg:0.3,bpg:0.2},
  {id:1418,name:"Adou Thiero",pos:"G",team:"LAL",ppg:4.0,rpg:2.0,apg:1.2,spg:0.4,bpg:0.2},
  {id:1419,name:"Rafael Castro",pos:"C",team:"LAL",ppg:3.5,rpg:3.0,apg:0.4,spg:0.2,bpg:0.5},
  {id:1420,name:"Chris Manon",pos:"G",team:"LAL",ppg:3.0,rpg:1.2,apg:1.5,spg:0.3,bpg:0.1},
  {id:1421,name:"Cameron Carr",pos:"G",team:"LAL",ppg:2.5,rpg:1.0,apg:1.2,spg:0.2,bpg:0.1},
  // Memphis Grizzlies
  {id:1501,name:"Ja Morant",pos:"F",team:"MEM",ppg:25.5,rpg:6.0,apg:8.0,spg:1.5,bpg:0.5},
  {id:1502,name:"Jerami Grant",pos:"SF",team:"MEM",ppg:19.5,rpg:5.5,apg:2.5,spg:1.0,bpg:1.0},
  {id:1503,name:"Zach Edey",pos:"C",team:"MEM",ppg:16.5,rpg:12.5,apg:2.0,spg:0.6,bpg:2.0},
  {id:1504,name:"Desmond Bane",pos:"SG",team:"MEM",ppg:20.5,rpg:5.0,apg:4.5,spg:1.0,bpg:0.4},
  {id:1505,name:"Taylor Hendricks",pos:"F",team:"MEM",ppg:14.5,rpg:7.5,apg:2.0,spg:1.0,bpg:1.2},
  {id:1506,name:"G.G. Jackson",pos:"PF",team:"MEM",ppg:16.5,rpg:6.5,apg:2.0,spg:0.8,bpg:0.5},
  {id:1507,name:"Ty Jerome",pos:"PG",team:"MEM",ppg:13.0,rpg:3.0,apg:5.5,spg:0.8,bpg:0.2},
  {id:1508,name:"Jaylen Wells",pos:"F",team:"MEM",ppg:12.0,rpg:4.5,apg:1.8,spg:1.0,bpg:0.4},
  {id:1509,name:"Scotty Pippen Jr.",pos:"G",team:"MEM",ppg:11.5,rpg:3.0,apg:5.5,spg:0.8,bpg:0.2},
  {id:1510,name:"Cam Spencer",pos:"SG",team:"MEM",ppg:10.5,rpg:3.0,apg:2.5,spg:0.7,bpg:0.2},
  {id:1511,name:"Kris Murray",pos:"F",team:"MEM",ppg:9.5,rpg:4.5,apg:1.5,spg:0.7,bpg:0.5},
  {id:1512,name:"Olivier-Maxence Prosper",pos:"F",team:"MEM",ppg:9.0,rpg:4.0,apg:1.2,spg:0.8,bpg:0.5},
  {id:1513,name:"Micah Peavy",pos:"SF",team:"MEM",ppg:7.5,rpg:3.5,apg:1.5,spg:0.7,bpg:0.4},
  {id:1514,name:"Isaiah Stewart II",pos:"C",team:"MEM",ppg:8.5,rpg:6.5,apg:1.0,spg:0.5,bpg:0.8},
  {id:1515,name:"Cameron Boozer",pos:"F",team:"MEM",ppg:7.0,rpg:5.0,apg:1.0,spg:0.5,bpg:0.5},
  {id:1516,name:"Javon Small",pos:"G",team:"MEM",ppg:6.5,rpg:2.0,apg:2.5,spg:0.6,bpg:0.2},
  {id:1517,name:"Quinten Post",pos:"C",team:"MEM",ppg:7.0,rpg:5.5,apg:1.0,spg:0.3,bpg:0.7},
  {id:1518,name:"Walter Clayton Jr.",pos:"G",team:"MEM",ppg:7.5,rpg:2.0,apg:3.5,spg:0.7,bpg:0.2},
  {id:1519,name:"Jahmai Mashack",pos:"F",team:"MEM",ppg:5.0,rpg:2.5,apg:1.0,spg:0.5,bpg:0.3},
  {id:1520,name:"Cedric Coward",pos:"F",team:"MEM",ppg:4.5,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:1521,name:"Zach Cleveland",pos:"F",team:"MEM",ppg:3.5,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  {id:1522,name:"Carson Cooper",pos:"C",team:"MEM",ppg:3.0,rpg:2.8,apg:0.3,spg:0.2,bpg:0.5},
  // Miami Heat
  {id:1601,name:"Bam Adebayo",pos:"C",team:"MIA",ppg:22.5,rpg:11.0,apg:4.5,spg:1.2,bpg:1.0},
  {id:1602,name:"Giannis Antetokounmpo",pos:"F",team:"MIA",ppg:30.5,rpg:12.5,apg:6.5,spg:1.2,bpg:1.3},
  {id:1603,name:"Klay Thompson",pos:"G",team:"MIA",ppg:18.5,rpg:4.0,apg:2.5,spg:0.8,bpg:0.5},
  {id:1604,name:"Andrew Wiggins",pos:"F",team:"MIA",ppg:17.5,rpg:5.5,apg:2.5,spg:1.0,bpg:0.7},
  {id:1605,name:"Nikola Jovic",pos:"F",team:"MIA",ppg:14.5,rpg:6.5,apg:4.0,spg:0.7,bpg:0.5},
  {id:1606,name:"Tim Hardaway Jr.",pos:"SG",team:"MIA",ppg:14.0,rpg:3.5,apg:2.0,spg:0.7,bpg:0.2},
  {id:1607,name:"Davion Mitchell",pos:"PG",team:"MIA",ppg:12.5,rpg:3.5,apg:6.0,spg:1.5,bpg:0.3},
  {id:1608,name:"Bobby Portis",pos:"PF",team:"MIA",ppg:14.0,rpg:8.5,apg:1.5,spg:0.6,bpg:0.5},
  {id:1609,name:"Simone Fontecchio",pos:"SF",team:"MIA",ppg:12.0,rpg:4.5,apg:2.0,spg:0.7,bpg:0.5},
  {id:1610,name:"Pelle Larsson",pos:"SG",team:"MIA",ppg:9.5,rpg:3.0,apg:2.0,spg:0.6,bpg:0.2},
  {id:1611,name:"Keshad Johnson",pos:"SF",team:"MIA",ppg:8.5,rpg:4.0,apg:1.2,spg:0.7,bpg:0.4},
  {id:1612,name:"Nick Richards",pos:"C",team:"MIA",ppg:8.0,rpg:6.5,apg:0.8,spg:0.4,bpg:1.0},
  {id:1613,name:"Vladislav Goldin",pos:"C",team:"MIA",ppg:7.0,rpg:5.0,apg:0.8,spg:0.3,bpg:0.8},
  {id:1614,name:"Dru Smith",pos:"SG",team:"MIA",ppg:7.5,rpg:2.5,apg:2.5,spg:0.8,bpg:0.2},
  {id:1615,name:"Gabe Madsen",pos:"F",team:"MIA",ppg:5.5,rpg:2.5,apg:1.0,spg:0.4,bpg:0.3},
  {id:1616,name:"Kylor Kelley",pos:"C",team:"MIA",ppg:4.5,rpg:3.5,apg:0.5,spg:0.3,bpg:1.0},
  {id:1617,name:"Bez Mbeng",pos:"G",team:"MIA",ppg:4.0,rpg:1.5,apg:2.0,spg:0.5,bpg:0.1},
  {id:1618,name:"Ian Scheffelin",pos:"F",team:"MIA",ppg:3.5,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  {id:1619,name:"Myron Gardner",pos:"G",team:"MIA",ppg:3.0,rpg:1.2,apg:1.5,spg:0.3,bpg:0.1},
  {id:1620,name:"Ryan Conwell",pos:"G",team:"MIA",ppg:3.0,rpg:1.0,apg:1.5,spg:0.3,bpg:0.1},
  {id:1621,name:"Tre Donaldson",pos:"G",team:"MIA",ppg:2.5,rpg:0.8,apg:1.2,spg:0.2,bpg:0.1},
  // Milwaukee Bucks
  {id:1702,name:"Tyler Herro",pos:"SG",team:"MIL",ppg:24.5,rpg:5.5,apg:5.5,spg:1.0,bpg:0.4},
  {id:1704,name:"Gary Trent Jr.",pos:"SG",team:"MIL",ppg:17.5,rpg:3.5,apg:2.5,spg:0.8,bpg:0.2},
  {id:1705,name:"Kyle Kuzma",pos:"F",team:"MIL",ppg:17.0,rpg:7.0,apg:3.0,spg:0.7,bpg:0.5},
  {id:1706,name:"Khris Middleton",pos:"SF",team:"MIL",ppg:14.0,rpg:5.0,apg:4.0,spg:1.0,bpg:0.4},
  {id:1707,name:"Jaime Jaquez Jr.",pos:"GF",team:"MIL",ppg:13.5,rpg:5.0,apg:3.0,spg:0.8,bpg:0.4},
  {id:1708,name:"Kel'el Ware",pos:"PF",team:"MIL",ppg:12.5,rpg:7.5,apg:1.8,spg:0.5,bpg:1.2},
  {id:1709,name:"Johni Broome",pos:"C",team:"MIL",ppg:11.5,rpg:8.0,apg:2.0,spg:0.7,bpg:1.0},
  {id:1710,name:"Kevin Porter Jr.",pos:"SF",team:"MIL",ppg:12.0,rpg:4.0,apg:4.0,spg:1.0,bpg:0.4},
  {id:1711,name:"Caris LeVert",pos:"G",team:"MIL",ppg:11.0,rpg:3.5,apg:3.5,spg:0.8,bpg:0.3},
  {id:1712,name:"Ousmane Dieng",pos:"SG",team:"MIL",ppg:9.5,rpg:3.5,apg:2.0,spg:0.6,bpg:0.4},
  {id:1713,name:"Kasparas Jakucionis",pos:"G",team:"MIL",ppg:9.0,rpg:3.0,apg:4.0,spg:0.7,bpg:0.2},
  {id:1714,name:"Jericho Sims",pos:"C",team:"MIL",ppg:7.0,rpg:6.5,apg:0.8,spg:0.4,bpg:1.0},
  {id:1715,name:"A.J. Green",pos:"PG",team:"MIL",ppg:8.5,rpg:2.5,apg:2.5,spg:0.5,bpg:0.2},
  {id:1716,name:"Brayden Burries",pos:"GF",team:"MIL",ppg:6.5,rpg:2.5,apg:1.5,spg:0.5,bpg:0.3},
  {id:1717,name:"Kam Jones",pos:"F",team:"MIL",ppg:5.5,rpg:2.5,apg:1.0,spg:0.4,bpg:0.3},
  {id:1718,name:"Cormac Ryan",pos:"SG",team:"MIL",ppg:6.0,rpg:2.0,apg:1.5,spg:0.4,bpg:0.2},
  {id:1719,name:"Bogoljub Markovic",pos:"PF",team:"MIL",ppg:4.5,rpg:3.0,apg:0.8,spg:0.3,bpg:0.4},
  {id:1720,name:"Ryan Rollins",pos:"G",team:"MIL",ppg:5.0,rpg:1.8,apg:2.0,spg:0.5,bpg:0.1},
  {id:1721,name:"Pete Nance",pos:"PF",team:"MIL",ppg:4.0,rpg:3.0,apg:0.8,spg:0.3,bpg:0.4},
  {id:1722,name:"Jake Stephens",pos:"C",team:"MIL",ppg:3.0,rpg:2.5,apg:0.3,spg:0.2,bpg:0.4},
  // Minnesota Timberwolves
  {id:1801,name:"Anthony Edwards",pos:"SF",team:"MIN",ppg:28.5,rpg:6.5,apg:5.5,spg:1.5,bpg:0.7},
  {id:1802,name:"LaMelo Ball",pos:"G",team:"MIN",ppg:24.5,rpg:5.5,apg:9.5,spg:1.5,bpg:0.4},
  {id:1803,name:"Rudy Gobert",pos:"C",team:"MIN",ppg:13.5,rpg:13.5,apg:2.0,spg:0.8,bpg:2.5},
  {id:1804,name:"Jaden McDaniels",pos:"F",team:"MIN",ppg:16.5,rpg:5.5,apg:2.5,spg:1.2,bpg:0.8},
  {id:1805,name:"Jonathan Kuminga",pos:"F",team:"MIN",ppg:18.5,rpg:5.5,apg:3.0,spg:0.9,bpg:0.6},
  {id:1806,name:"Donte DiVincenzo",pos:"SG",team:"MIN",ppg:15.0,rpg:4.5,apg:4.0,spg:1.0,bpg:0.3},
  {id:1807,name:"Terrence Shannon Jr.",pos:"F",team:"MIN",ppg:14.0,rpg:5.0,apg:2.0,spg:1.0,bpg:0.4},
  {id:1808,name:"Ayo Dosunmu",pos:"PG",team:"MIN",ppg:12.5,rpg:3.5,apg:5.0,spg:1.2,bpg:0.3},
  {id:1809,name:"K.J. Martin",pos:"F",team:"MIN",ppg:11.0,rpg:5.0,apg:1.5,spg:0.9,bpg:0.7},
  {id:1810,name:"Trey Lyles",pos:"SF",team:"MIN",ppg:10.5,rpg:5.0,apg:2.0,spg:0.5,bpg:0.5},
  {id:1811,name:"Bones Hyland",pos:"G",team:"MIN",ppg:11.5,rpg:3.0,apg:4.5,spg:0.8,bpg:0.2},
  {id:1812,name:"Jaylen Clark",pos:"G",team:"MIN",ppg:9.0,rpg:3.5,apg:2.5,spg:1.5,bpg:0.4},
  {id:1813,name:"Zyon Pullin",pos:"PG",team:"MIN",ppg:8.0,rpg:2.5,apg:4.0,spg:0.8,bpg:0.2},
  {id:1814,name:"Norchad Omier",pos:"F",team:"MIN",ppg:7.5,rpg:5.5,apg:0.8,spg:0.5,bpg:0.5},
  {id:1815,name:"Antonio Reeves",pos:"GF",team:"MIN",ppg:9.0,rpg:2.5,apg:1.5,spg:0.5,bpg:0.2},
  {id:1816,name:"Saddiq Bey",pos:"F",team:"MIN",ppg:8.5,rpg:4.0,apg:1.5,spg:0.6,bpg:0.4},
  {id:1817,name:"Isaiah Evans",pos:"G",team:"MIN",ppg:6.0,rpg:2.0,apg:1.5,spg:0.5,bpg:0.2},
  {id:1818,name:"Enrique Freeman",pos:"F",team:"MIN",ppg:5.5,rpg:4.5,apg:0.8,spg:0.4,bpg:0.4},
  {id:1819,name:"Drew Timme",pos:"F",team:"MIN",ppg:6.5,rpg:4.5,apg:1.0,spg:0.3,bpg:0.4},
  {id:1820,name:"Cody Williams",pos:"F",team:"MIN",ppg:5.5,rpg:3.0,apg:1.2,spg:0.5,bpg:0.3},
  {id:1821,name:"Rocco Zikarsky",pos:"C",team:"MIN",ppg:3.5,rpg:3.0,apg:0.3,spg:0.2,bpg:0.6},
  {id:1822,name:"Joan Beringer",pos:"C",team:"MIN",ppg:3.0,rpg:2.5,apg:0.3,spg:0.2,bpg:0.5},
  // New Orleans Pelicans
  {id:1901,name:"Zion Williamson",pos:"PF",team:"NOP",ppg:26.5,rpg:9.5,apg:5.5,spg:1.0,bpg:0.8},
  {id:1902,name:"Dejounte Murray",pos:"SG",team:"PHX",ppg:22.0,rpg:6.0,apg:7.0,spg:2.0,bpg:0.5},
  {id:1903,name:"Trey Murphy III",pos:"G",team:"NOP",ppg:19.5,rpg:5.0,apg:3.5,spg:1.0,bpg:0.5},
  {id:1904,name:"Jordan Poole",pos:"SG",team:"NOP",ppg:18.5,rpg:3.5,apg:5.5,spg:1.0,bpg:0.3},
  {id:1905,name:"Herb Jones",pos:"SF",team:"NOP",ppg:13.0,rpg:5.5,apg:3.5,spg:1.8,bpg:0.8},
  {id:1906,name:"Yves Missi",pos:"C",team:"NOP",ppg:12.5,rpg:9.5,apg:1.5,spg:0.7,bpg:1.8},
  {id:1907,name:"Bennedict Mathurin",pos:"GF",team:"NOP",ppg:15.5,rpg:5.0,apg:2.5,spg:0.8,bpg:0.4},
  {id:1908,name:"Derik Queen",pos:"C",team:"NOP",ppg:10.5,rpg:7.5,apg:2.0,spg:0.5,bpg:1.2},
  {id:1909,name:"Karlo Matkovic",pos:"PF",team:"NOP",ppg:9.5,rpg:5.5,apg:1.5,spg:0.5,bpg:0.8},
  {id:1910,name:"Jeremiah Fears",pos:"G",team:"NOP",ppg:9.0,rpg:3.0,apg:4.5,spg:1.0,bpg:0.2},
  {id:1911,name:"Kobe Bufkin",pos:"G",team:"NOP",ppg:8.5,rpg:2.5,apg:3.0,spg:0.7,bpg:0.2},
  {id:1912,name:"Malik Dia",pos:"F",team:"NOP",ppg:8.0,rpg:4.0,apg:1.2,spg:0.7,bpg:0.5},
  {id:1913,name:"Bryce McGowens",pos:"GF",team:"NOP",ppg:8.5,rpg:3.0,apg:1.5,spg:0.6,bpg:0.3},
  {id:1914,name:"A.J. Johnson",pos:"G",team:"NOP",ppg:7.5,rpg:2.5,apg:3.5,spg:0.7,bpg:0.2},
  {id:1915,name:"Trendon Watford",pos:"SF",team:"NOP",ppg:8.0,rpg:4.5,apg:2.0,spg:0.7,bpg:0.4},
  {id:1916,name:"DeAndre Jordan",pos:"C",team:"NOP",ppg:5.5,rpg:6.0,apg:0.8,spg:0.3,bpg:0.8},
  {id:1917,name:"Julian Reese",pos:"F",team:"NOP",ppg:5.0,rpg:4.5,apg:0.5,spg:0.3,bpg:0.6},
  {id:1918,name:"Jaron Pierre Jr.",pos:"F",team:"NOP",ppg:4.5,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:1919,name:"Jalon Moore",pos:"F",team:"NOP",ppg:4.0,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:1920,name:"Jalen Pierre Jr.",pos:"F",team:"NOP",ppg:3.5,rpg:2.0,apg:0.5,spg:0.3,bpg:0.2},
  // New York Knicks
  {id:2001,name:"Jalen Brunson",pos:"PG",team:"NYK",ppg:28.0,rpg:3.5,apg:7.5,spg:0.9,bpg:0.2},
  {id:2002,name:"Karl-Anthony Towns",pos:"C",team:"NYK",ppg:24.0,rpg:11.5,apg:3.5,spg:0.7,bpg:0.8},
  {id:2003,name:"OG Anunoby",pos:"SF",team:"NYK",ppg:18.5,rpg:6.0,apg:2.5,spg:1.8,bpg:0.8},
  {id:2004,name:"Mikal Bridges",pos:"SG",team:"NYK",ppg:20.0,rpg:4.5,apg:3.5,spg:1.0,bpg:0.5},
  {id:2005,name:"Josh Hart",pos:"SG",team:"NYK",ppg:13.5,rpg:8.5,apg:4.5,spg:1.2,bpg:0.5},
  {id:2006,name:"Jordan Clarkson",pos:"G",team:"NYK",ppg:16.5,rpg:3.5,apg:4.5,spg:0.7,bpg:0.3},
  {id:2007,name:"Pacome Dadiet",pos:"SF",team:"NYK",ppg:13.5,rpg:5.0,apg:2.0,spg:0.9,bpg:0.5},
  {id:2008,name:"Ochai Agbaji",pos:"SF",team:"NYK",ppg:12.5,rpg:4.0,apg:1.8,spg:0.9,bpg:0.4},
  {id:2009,name:"Jaden Akins",pos:"G",team:"NYK",ppg:10.5,rpg:3.0,apg:2.5,spg:0.7,bpg:0.3},
  {id:2010,name:"Bruce Brown Jr.",pos:"SG",team:"NYK",ppg:11.0,rpg:4.5,apg:3.0,spg:1.0,bpg:0.4},
  {id:2011,name:"Miles McBride",pos:"G",team:"NYK",ppg:12.0,rpg:3.0,apg:4.0,spg:1.0,bpg:0.3},
  {id:2012,name:"Andre Drummond",pos:"C",team:"NYK",ppg:10.5,rpg:10.5,apg:1.0,spg:0.5,bpg:1.2},
  {id:2013,name:"Tyler Kolek",pos:"G",team:"NYK",ppg:9.5,rpg:3.0,apg:5.5,spg:0.8,bpg:0.2},
  {id:2014,name:"Jose Alvarado",pos:"G",team:"NYK",ppg:9.0,rpg:2.5,apg:3.5,spg:1.5,bpg:0.2},
  {id:2015,name:"Kevin McCullar Jr.",pos:"PG",team:"NYK",ppg:8.5,rpg:3.0,apg:3.0,spg:1.0,bpg:0.3},
  {id:2016,name:"Drew Eubanks",pos:"C",team:"NYK",ppg:8.0,rpg:6.5,apg:0.8,spg:0.4,bpg:0.8},
  {id:2017,name:"Tony Bradley",pos:"C",team:"NYK",ppg:6.5,rpg:5.5,apg:0.5,spg:0.3,bpg:0.7},
  {id:2018,name:"Landry Shamet",pos:"PG",team:"NYK",ppg:8.0,rpg:2.0,apg:2.5,spg:0.4,bpg:0.1},
  {id:2019,name:"James Wiseman",pos:"C",team:"NYK",ppg:7.5,rpg:6.0,apg:0.8,spg:0.4,bpg:1.0},
  {id:2020,name:"Mohamed Diawara",pos:"PF",team:"NYK",ppg:5.5,rpg:4.0,apg:0.8,spg:0.4,bpg:0.5},
  {id:2021,name:"Tyler Nickel",pos:"F",team:"NYK",ppg:4.5,rpg:2.5,apg:0.8,spg:0.3,bpg:0.3},
  {id:2022,name:"Brooks Barnhizer",pos:"SF",team:"NYK",ppg:4.0,rpg:2.0,apg:1.0,spg:0.4,bpg:0.2},
  // Oklahoma City Thunder
  {id:2101,name:"Shai Gilgeous-Alexander",pos:"PG",team:"OKC",ppg:32.5,rpg:5.5,apg:7.0,spg:2.0,bpg:0.8},
  {id:2102,name:"Jalen Williams",pos:"G",team:"OKC",ppg:24.5,rpg:5.5,apg:5.5,spg:1.2,bpg:0.7},
  {id:2103,name:"Chet Holmgren",pos:"C",team:"OKC",ppg:18.5,rpg:8.5,apg:2.5,spg:0.8,bpg:2.8},
  {id:2104,name:"Isaiah Hartenstein",pos:"PF",team:"OKC",ppg:14.5,rpg:11.5,apg:3.5,spg:1.0,bpg:1.5},
  {id:2105,name:"Alex Caruso",pos:"G",team:"OKC",ppg:11.5,rpg:4.0,apg:4.5,spg:2.2,bpg:0.5},
  {id:2106,name:"Cason Wallace",pos:"G",team:"OKC",ppg:13.5,rpg:4.0,apg:4.0,spg:1.5,bpg:0.5},
  {id:2107,name:"Jared McCain",pos:"G",team:"OKC",ppg:15.0,rpg:4.0,apg:4.0,spg:1.0,bpg:0.3},
  {id:2108,name:"Nikola Topic",pos:"PG",team:"OKC",ppg:12.5,rpg:4.5,apg:6.0,spg:0.9,bpg:0.3},
  {id:2109,name:"Ajay Mitchell",pos:"PG",team:"OKC",ppg:11.0,rpg:3.5,apg:4.5,spg:0.8,bpg:0.2},
  {id:2110,name:"Kenrich Williams",pos:"SF",team:"OKC",ppg:9.5,rpg:4.5,apg:2.5,spg:1.0,bpg:0.4},
  {id:2111,name:"Jaylin Williams",pos:"C",team:"OKC",ppg:9.0,rpg:7.0,apg:2.5,spg:0.7,bpg:0.8},
  {id:2112,name:"Otega Oweh",pos:"SG",team:"OKC",ppg:8.5,rpg:2.5,apg:1.5,spg:0.7,bpg:0.2},
  {id:2113,name:"Josh Dix",pos:"SG",team:"OKC",ppg:8.0,rpg:2.5,apg:2.0,spg:0.6,bpg:0.2},
  {id:2114,name:"Aday Mara",pos:"F",team:"OKC",ppg:6.5,rpg:4.5,apg:0.8,spg:0.4,bpg:0.8},
  {id:2115,name:"Thomas Sorber",pos:"FC",team:"OKC",ppg:6.0,rpg:4.5,apg:0.8,spg:0.4,bpg:0.8},
  {id:2116,name:"Bennett Stirtz",pos:"G",team:"OKC",ppg:5.5,rpg:2.0,apg:2.5,spg:0.5,bpg:0.1},
  {id:2118,name:"Andrew Holifield",pos:"C",team:"OKC",ppg:4.5,rpg:3.5,apg:0.5,spg:0.3,bpg:0.7},
  {id:2119,name:"Anthony Pritchard",pos:"G",team:"OKC",ppg:3.5,rpg:1.5,apg:2.0,spg:0.4,bpg:0.1},
  {id:2120,name:"Christoph Tilly",pos:"C",team:"OKC",ppg:3.0,rpg:2.5,apg:0.3,spg:0.2,bpg:0.5},
  // Orlando Magic
  {id:2201,name:"Paolo Banchero",pos:"C",team:"ORL",ppg:26.5,rpg:8.5,apg:5.5,spg:1.0,bpg:0.9},
  {id:2202,name:"Franz Wagner",pos:"SF",team:"ORL",ppg:23.5,rpg:6.0,apg:5.0,spg:1.0,bpg:0.8},
  {id:2203,name:"Jalen Suggs",pos:"SG",team:"ORL",ppg:17.5,rpg:5.0,apg:5.5,spg:1.8,bpg:0.6},
  {id:2205,name:"Wendell Carter Jr.",pos:"PF",team:"ORL",ppg:14.0,rpg:9.5,apg:2.5,spg:0.8,bpg:1.2},
  {id:2206,name:"Tristan Da Silva",pos:"F",team:"ORL",ppg:13.5,rpg:5.5,apg:2.5,spg:0.8,bpg:0.5},
  {id:2207,name:"Anthony Black",pos:"G",team:"ORL",ppg:12.5,rpg:4.5,apg:4.5,spg:1.2,bpg:0.5},
  {id:2208,name:"Jonathan Isaac",pos:"SF",team:"ORL",ppg:12.0,rpg:6.0,apg:2.0,spg:1.5,bpg:2.0},
  {id:2209,name:"Nikola Vucevic",pos:"PF",team:"ORL",ppg:15.5,rpg:10.5,apg:3.5,spg:0.7,bpg:0.8},
  {id:2210,name:"Goga Bitadze",pos:"C",team:"ORL",ppg:10.5,rpg:7.5,apg:2.0,spg:0.5,bpg:1.5},
  {id:2211,name:"Malaki Branham",pos:"GF",team:"ORL",ppg:11.0,rpg:3.5,apg:2.5,spg:0.7,bpg:0.3},
  {id:2212,name:"Jase Richardson",pos:"G",team:"ORL",ppg:9.5,rpg:2.5,apg:4.0,spg:0.8,bpg:0.2},
  {id:2213,name:"Jevon Carter",pos:"PG",team:"ORL",ppg:8.5,rpg:3.0,apg:3.5,spg:1.5,bpg:0.3},
  {id:2214,name:"Jamal Cain",pos:"F",team:"ORL",ppg:7.5,rpg:4.0,apg:1.0,spg:0.6,bpg:0.4},
  {id:2215,name:"J.D. Davison",pos:"F",team:"ORL",ppg:7.0,rpg:3.0,apg:2.0,spg:0.6,bpg:0.3},
  {id:2216,name:"Colin Castleton",pos:"PF",team:"ORL",ppg:7.5,rpg:5.5,apg:1.0,spg:0.4,bpg:0.8},
  {id:2217,name:"Kevin Knox II",pos:"SF",team:"ORL",ppg:6.5,rpg:2.5,apg:1.0,spg:0.4,bpg:0.2},
  {id:2218,name:"Noah Penda",pos:"F",team:"ORL",ppg:5.5,rpg:3.0,apg:0.8,spg:0.5,bpg:0.4},
  {id:2219,name:"Alex Morales",pos:"G",team:"ORL",ppg:5.0,rpg:2.0,apg:1.5,spg:0.4,bpg:0.2},
  {id:2220,name:"Izaiyah Nelson",pos:"C",team:"ORL",ppg:4.5,rpg:3.5,apg:0.5,spg:0.3,bpg:0.7},
  // Philadelphia 76ers
  {id:2301,name:"Joel Embiid",pos:"C",team:"PHI",ppg:29.5,rpg:12.0,apg:4.5,spg:1.0,bpg:1.8},
  {id:2302,name:"LeBron James",pos:"F",team:"PHI",ppg:24.0,rpg:8.0,apg:7.5,spg:1.2,bpg:0.6},
  {id:2303,name:"Tyrese Maxey",pos:"PG",team:"PHI",ppg:26.5,rpg:4.0,apg:7.0,spg:1.0,bpg:0.3},
  {id:2304,name:"Jaylen Brown",pos:"SF",team:"PHI",ppg:23.5,rpg:5.5,apg:3.5,spg:1.0,bpg:0.5},
  {id:2305,name:"Anfernee Simons",pos:"SG",team:"PHI",ppg:20.5,rpg:3.5,apg:5.5,spg:0.8,bpg:0.3},
  {id:2306,name:"Kentavious Caldwell-Pope",pos:"SG",team:"PHI",ppg:12.5,rpg:3.5,apg:2.0,spg:1.0,bpg:0.3},
  {id:2307,name:"V.J. Edgecombe",pos:"F",team:"PHI",ppg:12.0,rpg:4.5,apg:2.5,spg:1.2,bpg:0.5},
  {id:2308,name:"Justin Edwards",pos:"SF",team:"PHI",ppg:11.5,rpg:4.0,apg:2.0,spg:0.9,bpg:0.5},
  {id:2309,name:"Dillon Jones",pos:"PG",team:"PHI",ppg:10.0,rpg:4.5,apg:4.0,spg:1.0,bpg:0.4},
  {id:2310,name:"Adem Bona",pos:"C",team:"PHI",ppg:9.5,rpg:7.0,apg:1.0,spg:0.5,bpg:1.5},
  {id:2311,name:"Dean Wade",pos:"PF",team:"PHI",ppg:8.5,rpg:4.0,apg:1.5,spg:0.6,bpg:0.4},
  {id:2312,name:"Tacko Fall",pos:"C",team:"PHI",ppg:6.5,rpg:5.5,apg:0.8,spg:0.3,bpg:1.5},
  {id:2313,name:"Ariel Hukporti",pos:"F",team:"PHI",ppg:6.0,rpg:5.0,apg:0.5,spg:0.4,bpg:1.0},
  {id:2314,name:"Rayan Rupert",pos:"G",team:"PHI",ppg:7.5,rpg:2.5,apg:1.5,spg:0.7,bpg:0.3},
  {id:2315,name:"Caleb Love",pos:"GF",team:"PHI",ppg:8.0,rpg:2.5,apg:2.5,spg:0.6,bpg:0.2},
  {id:2316,name:"Duke Miles",pos:"G",team:"PHI",ppg:5.5,rpg:1.5,apg:2.5,spg:0.5,bpg:0.1},
  {id:2317,name:"Jameer Nelson Jr.",pos:"G",team:"PHI",ppg:5.0,rpg:1.5,apg:2.5,spg:0.4,bpg:0.1},
  {id:2318,name:"Jabari Walker",pos:"F",team:"PHI",ppg:5.5,rpg:4.0,apg:0.8,spg:0.4,bpg:0.4},
  {id:2319,name:"Labaron Philon Jr.",pos:"G",team:"PHI",ppg:4.5,rpg:1.5,apg:2.0,spg:0.4,bpg:0.1},
  {id:2320,name:"Saint Thomas",pos:"F",team:"PHI",ppg:3.5,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  {id:2321,name:"Dominick Barlow",pos:"F",team:"PHI",ppg:4.0,rpg:2.5,apg:0.5,spg:0.3,bpg:0.4},
  // Phoenix Suns
  {id:2401,name:"Devin Booker",pos:"SG",team:"PHX",ppg:27.5,rpg:5.5,apg:7.0,spg:1.0,bpg:0.4},
  {id:2402,name:"Jalen Green",pos:"SG",team:"NOP",ppg:23.0,rpg:4.5,apg:4.5,spg:0.9,bpg:0.3},
  {id:2403,name:"Miles Bridges",pos:"SF",team:"PHX",ppg:21.5,rpg:7.5,apg:3.5,spg:1.0,bpg:0.6},
  {id:2404,name:"Mark Williams",pos:"C",team:"PHX",ppg:16.5,rpg:10.5,apg:1.5,spg:0.6,bpg:2.0},
  {id:2405,name:"Kennedy Chandler",pos:"PG",team:"PHX",ppg:15.5,rpg:4.0,apg:7.5,spg:1.8,bpg:0.4},
  {id:2406,name:"Dillon Brooks",pos:"F",team:"PHX",ppg:14.5,rpg:4.5,apg:2.5,spg:1.0,bpg:0.5},
  {id:2407,name:"Luke Kennard",pos:"SG",team:"PHX",ppg:13.5,rpg:3.0,apg:3.0,spg:0.7,bpg:0.2},
  {id:2408,name:"Haywood Highsmith",pos:"F",team:"PHX",ppg:11.5,rpg:4.5,apg:2.0,spg:0.8,bpg:0.4},
  {id:2409,name:"Duop Reath",pos:"C",team:"PHX",ppg:10.5,rpg:7.0,apg:1.5,spg:0.4,bpg:0.8},
  {id:2410,name:"Khaman Maluach",pos:"C",team:"PHX",ppg:9.5,rpg:7.5,apg:0.8,spg:0.5,bpg:1.5},
  {id:2411,name:"Koa Peat",pos:"F",team:"PHX",ppg:9.0,rpg:5.0,apg:1.5,spg:0.7,bpg:0.6},
  {id:2412,name:"Ryan Dunn",pos:"G",team:"PHX",ppg:10.0,rpg:3.5,apg:2.5,spg:1.2,bpg:0.5},
  {id:2413,name:"Koby Brea",pos:"GF",team:"PHX",ppg:8.5,rpg:3.0,apg:1.5,spg:0.5,bpg:0.2},
  {id:2414,name:"Jamaree Bouyea",pos:"G",team:"PHX",ppg:7.5,rpg:2.5,apg:3.0,spg:0.8,bpg:0.2},
  {id:2415,name:"Jordan Goodwin",pos:"SG",team:"PHX",ppg:7.0,rpg:3.0,apg:2.0,spg:0.8,bpg:0.2},
  {id:2416,name:"Collin Gillespie",pos:"PG",team:"PHX",ppg:6.5,rpg:2.0,apg:3.0,spg:0.5,bpg:0.1},
  {id:2417,name:"Rasheer Fleming",pos:"F",team:"PHX",ppg:5.5,rpg:3.5,apg:0.8,spg:0.4,bpg:0.4},
  {id:2418,name:"Oso Ighodaro",pos:"F",team:"PHX",ppg:5.0,rpg:3.5,apg:0.8,spg:0.4,bpg:0.5},
  {id:2419,name:"Pat Spencer",pos:"G",team:"PHX",ppg:4.5,rpg:1.5,apg:2.0,spg:0.4,bpg:0.1},
  {id:2420,name:"C.J. Huntley",pos:"F",team:"PHX",ppg:3.5,rpg:2.5,apg:0.5,spg:0.3,bpg:0.3},
  {id:2421,name:"Phillip Wheeler",pos:"F",team:"PHX",ppg:3.0,rpg:2.0,apg:0.4,spg:0.2,bpg:0.2},
  // Portland Trail Blazers
  {id:2501,name:"Damian Lillard",pos:"PG",team:"POR",ppg:26.5,rpg:4.5,apg:8.5,spg:1.0,bpg:0.3},
  {id:2502,name:"Scoot Henderson",pos:"G",team:"POR",ppg:22.5,rpg:5.5,apg:8.5,spg:1.5,bpg:0.5},
  {id:2503,name:"Donovan Clingan",pos:"C",team:"POR",ppg:14.5,rpg:11.5,apg:2.0,spg:0.7,bpg:3.0},
  {id:2504,name:"Shaedon Sharpe",pos:"F",team:"POR",ppg:21.5,rpg:5.5,apg:3.5,spg:1.0,bpg:0.5},
  {id:2505,name:"Deni Avdija",pos:"SG",team:"POR",ppg:18.5,rpg:6.5,apg:4.0,spg:1.0,bpg:0.6},
  {id:2506,name:"Jrue Holiday",pos:"G",team:"POR",ppg:16.5,rpg:5.0,apg:6.5,spg:1.8,bpg:0.5},
  {id:2507,name:"Jeremy Sochan",pos:"SG",team:"POR",ppg:14.5,rpg:6.0,apg:4.5,spg:1.0,bpg:0.5},
  {id:2508,name:"Toumani Camara",pos:"SF",team:"POR",ppg:13.0,rpg:5.5,apg:2.5,spg:1.2,bpg:0.6},
  {id:2509,name:"Robert Williams",pos:"PF",team:"POR",ppg:10.5,rpg:9.0,apg:1.5,spg:0.7,bpg:2.0},
  {id:2510,name:"Branden Carlson",pos:"PF",team:"POR",ppg:10.5,rpg:6.5,apg:1.5,spg:0.5,bpg:1.2},
  {id:2511,name:"Vit Krejci",pos:"PG",team:"POR",ppg:9.5,rpg:3.5,apg:4.5,spg:0.8,bpg:0.3},
  {id:2512,name:"John Tonje",pos:"GF",team:"POR",ppg:9.0,rpg:3.0,apg:2.0,spg:0.7,bpg:0.3},
  {id:2513,name:"Sidy Cissoko",pos:"GF",team:"POR",ppg:8.5,rpg:3.5,apg:1.8,spg:0.8,bpg:0.3},
  {id:2514,name:"Jayson Kent",pos:"SG",team:"POR",ppg:7.5,rpg:2.5,apg:2.0,spg:0.6,bpg:0.2},
  {id:2515,name:"Micah Potter",pos:"C",team:"POR",ppg:7.0,rpg:5.0,apg:1.0,spg:0.3,bpg:0.6},
  {id:2516,name:"Chris Youngblood",pos:"SG",team:"POR",ppg:6.5,rpg:2.5,apg:1.5,spg:0.5,bpg:0.2},
  {id:2517,name:"Yang Hansen",pos:"C",team:"POR",ppg:5.0,rpg:3.5,apg:0.5,spg:0.3,bpg:0.7},
  {id:2518,name:"Karim Lopez",pos:"F",team:"POR",ppg:4.5,rpg:2.5,apg:0.8,spg:0.3,bpg:0.3},
  // Sacramento Kings
  {id:2601,name:"De'Aaron Fox",pos:"PG",team:"SAC",ppg:26.5,rpg:4.5,apg:7.5,spg:1.5,bpg:0.4},
  {id:2602,name:"Domantas Sabonis",pos:"PF",team:"SAC",ppg:22.5,rpg:13.5,apg:8.0,spg:1.0,bpg:0.5},
  {id:2603,name:"Zach LaVine",pos:"SG",team:"SAC",ppg:24.0,rpg:5.0,apg:5.5,spg:0.9,bpg:0.5},
  {id:2604,name:"De'Andre Hunter",pos:"PF",team:"SAC",ppg:17.5,rpg:5.5,apg:2.5,spg:1.0,bpg:0.6},
  {id:2605,name:"Keegan Murray",pos:"F",team:"SAC",ppg:16.5,rpg:5.5,apg:2.0,spg:0.7,bpg:0.5},
  {id:2606,name:"Malik Monk",pos:"SG",team:"SAC",ppg:15.5,rpg:3.5,apg:5.5,spg:1.0,bpg:0.2},
  {id:2607,name:"Harrison Barnes",pos:"SF",team:"SAC",ppg:14.5,rpg:5.5,apg:2.5,spg:0.7,bpg:0.5},
  {id:2608,name:"Precious Achiuwa",pos:"SF",team:"SAC",ppg:12.5,rpg:7.0,apg:2.0,spg:0.8,bpg:0.8},
  {id:2609,name:"Maxime Raynaud",pos:"C",team:"SAC",ppg:11.0,rpg:8.0,apg:1.5,spg:0.5,bpg:1.2},
  {id:2610,name:"Ben Simmons",pos:"PF",team:"SAC",ppg:11.0,rpg:7.5,apg:6.5,spg:1.5,bpg:0.8},
  {id:2611,name:"Jonathan Mogbo",pos:"F",team:"SAC",ppg:10.0,rpg:6.0,apg:1.5,spg:0.7,bpg:0.6},
  {id:2612,name:"Tristen Newton",pos:"SG",team:"SAC",ppg:9.5,rpg:3.0,apg:5.5,spg:0.9,bpg:0.2},
  {id:2613,name:"Darius Acuff Jr.",pos:"G",team:"SAC",ppg:9.0,rpg:3.0,apg:3.5,spg:0.8,bpg:0.2},
  {id:2614,name:"Dylan Cardwell",pos:"PF",team:"SAC",ppg:7.5,rpg:5.5,apg:1.0,spg:0.5,bpg:0.8},
  {id:2615,name:"Leaky Black",pos:"SF",team:"SAC",ppg:7.0,rpg:4.0,apg:2.0,spg:0.8,bpg:0.4},
  {id:2616,name:"Alex Karaban",pos:"F",team:"SAC",ppg:7.5,rpg:3.5,apg:1.5,spg:0.4,bpg:0.4},
  {id:2617,name:"Elfrid Payton",pos:"G",team:"SAC",ppg:6.5,rpg:3.0,apg:4.5,spg:0.8,bpg:0.2},
  {id:2618,name:"Viktor Lakhin",pos:"F",team:"SAC",ppg:5.5,rpg:4.0,apg:0.8,spg:0.3,bpg:0.6},
  {id:2619,name:"Nique Clifford",pos:"F",team:"SAC",ppg:6.0,rpg:3.5,apg:1.2,spg:0.5,bpg:0.3},
  {id:2620,name:"Emanuel Sharp",pos:"PG",team:"SAC",ppg:5.0,rpg:1.8,apg:2.5,spg:0.5,bpg:0.1},
  {id:2621,name:"Daeqwon Plowden",pos:"GF",team:"SAC",ppg:4.5,rpg:2.5,apg:0.8,spg:0.4,bpg:0.3},
  {id:2622,name:"Adam Flagler",pos:"G",team:"SAC",ppg:4.0,rpg:1.5,apg:2.0,spg:0.3,bpg:0.1},
  // San Antonio Spurs
  {id:2701,name:"Victor Wembanyama",pos:"F",team:"SAS",ppg:27.5,rpg:11.5,apg:4.0,spg:1.5,bpg:3.5},
  {id:2702,name:"Dylan Harper",pos:"GF",team:"SAS",ppg:21.5,rpg:6.0,apg:5.5,spg:1.2,bpg:0.6},
  {id:2703,name:"Stephon Castle",pos:"G",team:"SAS",ppg:18.5,rpg:5.0,apg:5.0,spg:1.5,bpg:0.5},
  {id:2704,name:"Devin Vassell",pos:"SG",team:"SAS",ppg:19.5,rpg:4.5,apg:3.5,spg:1.2,bpg:0.5},
  {id:2705,name:"Jayden Quaintance",pos:"FC",team:"SAS",ppg:14.5,rpg:9.5,apg:2.5,spg:1.0,bpg:1.8},
  {id:2706,name:"Keldon Johnson",pos:"SF",team:"SAS",ppg:15.5,rpg:6.0,apg:2.5,spg:1.0,bpg:0.5},
  {id:2707,name:"Tobias Harris",pos:"F",team:"SAS",ppg:14.5,rpg:6.5,apg:2.5,spg:0.7,bpg:0.5},
  {id:2708,name:"Tarris Reed Jr.",pos:"PF",team:"SAS",ppg:12.0,rpg:7.5,apg:1.0,spg:0.6,bpg:1.5},
  {id:2709,name:"De'Anthony Fox",pos:"PG",team:"SAS",ppg:11.5,rpg:3.5,apg:6.0,spg:1.2,bpg:0.3},
  {id:2710,name:"Ja'Kobi Gillespie",pos:"SG",team:"SAS",ppg:11.0,rpg:3.0,apg:4.0,spg:1.0,bpg:0.2},
  {id:2711,name:"Julian Champagnie",pos:"F",team:"SAS",ppg:10.5,rpg:4.0,apg:1.5,spg:0.7,bpg:0.4},
  {id:2712,name:"Carter Bryant",pos:"F",team:"SAS",ppg:9.5,rpg:4.5,apg:1.5,spg:0.8,bpg:0.6},
  {id:2713,name:"Malik Williams",pos:"C",team:"SAS",ppg:8.5,rpg:6.0,apg:1.5,spg:0.5,bpg:0.8},
  {id:2714,name:"Maliq Brown",pos:"PF",team:"SAS",ppg:8.0,rpg:5.0,apg:1.2,spg:0.7,bpg:0.5},
  {id:2715,name:"Luke Kornet",pos:"F",team:"SAS",ppg:7.5,rpg:5.0,apg:1.5,spg:0.4,bpg:1.0},
  {id:2716,name:"David Jones-Garcia",pos:"SF",team:"SAS",ppg:7.0,rpg:3.5,apg:1.0,spg:0.6,bpg:0.4},
  {id:2717,name:"Jordan McLaughlin",pos:"G",team:"SAS",ppg:6.0,rpg:2.0,apg:4.0,spg:0.7,bpg:0.1},
  {id:2718,name:"Jon Elmore",pos:"G",team:"SAS",ppg:5.5,rpg:1.8,apg:2.5,spg:0.4,bpg:0.1},
  {id:2719,name:"Taelon Peter",pos:"G",team:"SAS",ppg:4.0,rpg:1.5,apg:1.5,spg:0.3,bpg:0.1},
  {id:2720,name:"Kyle Anderson",pos:"PF",team:"SAS",ppg:8.5,rpg:5.5,apg:3.5,spg:0.8,bpg:0.5},
  // Toronto Raptors
  {id:2801,name:"Scottie Barnes",pos:"SF",team:"TOR",ppg:24.5,rpg:9.5,apg:6.5,spg:1.5,bpg:0.8},
  {id:2802,name:"Kawhi Leonard",pos:"F",team:"TOR",ppg:22.5,rpg:7.0,apg:4.0,spg:1.8,bpg:0.8},
  {id:2803,name:"R.J. Barrett",pos:"SG",team:"TOR",ppg:22.0,rpg:6.5,apg:4.5,spg:1.0,bpg:0.5},
  {id:2804,name:"Immanuel Quickley",pos:"PG",team:"TOR",ppg:19.5,rpg:4.5,apg:7.5,spg:1.0,bpg:0.3},
  {id:2805,name:"Jakob Poeltl",pos:"C",team:"TOR",ppg:14.5,rpg:10.5,apg:3.0,spg:0.8,bpg:1.5},
  {id:2806,name:"Trayce Jackson-Davis",pos:"F",team:"TOR",ppg:13.5,rpg:8.0,apg:2.0,spg:0.8,bpg:1.5},
  {id:2807,name:"Jamison Battle",pos:"SF",team:"TOR",ppg:12.5,rpg:5.0,apg:2.0,spg:0.7,bpg:0.4},
  {id:2808,name:"Alijah Martin",pos:"PG",team:"TOR",ppg:11.5,rpg:3.5,apg:4.5,spg:0.9,bpg:0.2},
  {id:2810,name:"Jaden Bradley",pos:"SG",team:"TOR",ppg:10.0,rpg:3.5,apg:3.5,spg:0.9,bpg:0.3},
  {id:2811,name:"Ja'Kobe Walter",pos:"F",team:"TOR",ppg:9.5,rpg:3.5,apg:1.8,spg:0.7,bpg:0.4},
  {id:2812,name:"Collin Murray-Boyles",pos:"F",team:"TOR",ppg:9.0,rpg:5.0,apg:1.5,spg:0.7,bpg:0.5},
  {id:2813,name:"Nate Bittle",pos:"C",team:"TOR",ppg:8.5,rpg:6.0,apg:1.0,spg:0.4,bpg:1.2},
  {id:2814,name:"Tyreke Key",pos:"G",team:"TOR",ppg:7.5,rpg:2.5,apg:2.0,spg:0.5,bpg:0.2},
  {id:2815,name:"Tyson Degenhart",pos:"F",team:"TOR",ppg:7.0,rpg:4.0,apg:1.2,spg:0.5,bpg:0.4},
  {id:2816,name:"Malachi Smith",pos:"G",team:"TOR",ppg:6.5,rpg:2.0,apg:2.5,spg:0.5,bpg:0.2},
  {id:2817,name:"Jamal Shead",pos:"G",team:"TOR",ppg:6.0,rpg:2.5,apg:3.5,spg:0.7,bpg:0.1},
  {id:2818,name:"Nimari Burnett",pos:"G",team:"TOR",ppg:5.5,rpg:2.0,apg:1.8,spg:0.5,bpg:0.2},
  {id:2819,name:"Jamarion Sharp",pos:"C",team:"TOR",ppg:5.0,rpg:4.0,apg:0.5,spg:0.3,bpg:0.8},
  {id:2820,name:"Trey Jemison",pos:"PF",team:"TOR",ppg:4.5,rpg:4.0,apg:0.5,spg:0.2,bpg:0.6},
  {id:2821,name:"Allen Graves",pos:"G",team:"TOR",ppg:3.5,rpg:1.5,apg:1.8,spg:0.3,bpg:0.1},
  // Utah Jazz
  {id:2901,name:"Lauri Markkanen",pos:"SF",team:"UTA",ppg:24.5,rpg:9.0,apg:2.5,spg:0.8,bpg:0.8},
  {id:2902,name:"Jaren Jackson Jr.",pos:"PF",team:"UTA",ppg:22.5,rpg:9.5,apg:2.5,spg:1.0,bpg:3.5},
  {id:2903,name:"Ace Bailey",pos:"SF",team:"UTA",ppg:19.5,rpg:7.5,apg:3.5,spg:1.2,bpg:0.8},
  {id:2904,name:"Isaiah Collier",pos:"G",team:"UTA",ppg:17.5,rpg:4.5,apg:8.5,spg:1.5,bpg:0.4},
  {id:2905,name:"Keyonte George",pos:"G",team:"UTA",ppg:16.5,rpg:4.0,apg:6.5,spg:1.0,bpg:0.3},
  {id:2906,name:"Deandre Ayton",pos:"C",team:"UTA",ppg:17.5,rpg:11.0,apg:2.0,spg:0.7,bpg:1.2},
  {id:2907,name:"Jusuf Nurkic",pos:"FC",team:"UTA",ppg:13.5,rpg:10.0,apg:3.5,spg:0.7,bpg:1.0},
  {id:2908,name:"Josh Green",pos:"SG",team:"UTA",ppg:14.0,rpg:5.0,apg:3.0,spg:1.2,bpg:0.5},
  {id:2909,name:"Trey Alexander",pos:"SG",team:"UTA",ppg:12.5,rpg:4.0,apg:3.5,spg:0.9,bpg:0.3},
  {id:2910,name:"Kyle Filipowski",pos:"C",team:"UTA",ppg:12.0,rpg:7.5,apg:2.5,spg:0.6,bpg:1.0},
  {id:2911,name:"Darryn Peterson",pos:"G",team:"UTA",ppg:11.5,rpg:3.5,apg:4.0,spg:1.0,bpg:0.3},
  {id:2912,name:"Reece Beekman",pos:"PG",team:"UTA",ppg:11.0,rpg:3.5,apg:5.5,spg:1.5,bpg:0.3},
  {id:2913,name:"Harrison Ingram",pos:"F",team:"UTA",ppg:10.5,rpg:6.0,apg:2.5,spg:0.8,bpg:0.5},
  {id:2914,name:"Jaxson Hayes",pos:"PF",team:"UTA",ppg:11.5,rpg:7.5,apg:1.5,spg:0.5,bpg:1.8},
  {id:2915,name:"Bub Carrington",pos:"G",team:"UTA",ppg:10.0,rpg:3.0,apg:4.5,spg:0.9,bpg:0.2},
  {id:2916,name:"Mo Bamba",pos:"C",team:"UTA",ppg:9.5,rpg:7.5,apg:1.5,spg:0.6,bpg:1.8},
  {id:2917,name:"Brice Sensabaugh",pos:"F",team:"UTA",ppg:10.0,rpg:4.0,apg:1.5,spg:0.6,bpg:0.3},
  {id:2918,name:"Blake Hinson",pos:"SG",team:"UTA",ppg:9.0,rpg:3.5,apg:1.5,spg:0.5,bpg:0.2},
  {id:2919,name:"Josh Okogie",pos:"SG",team:"UTA",ppg:9.5,rpg:4.0,apg:2.0,spg:1.2,bpg:0.5},
  {id:2920,name:"Taylor Funk",pos:"PF",team:"UTA",ppg:7.0,rpg:4.5,apg:1.0,spg:0.4,bpg:0.4},
  {id:2921,name:"Tamar Bates",pos:"G",team:"UTA",ppg:7.5,rpg:2.5,apg:2.0,spg:0.5,bpg:0.2},
  {id:2922,name:"Svi Mykhailiuk",pos:"SF",team:"UTA",ppg:8.0,rpg:2.5,apg:1.5,spg:0.4,bpg:0.2},
  {id:2923,name:"Jonas Aldoo",pos:"C",team:"UTA",ppg:4.5,rpg:4.0,apg:0.5,spg:0.3,bpg:0.7},
  // Washington Wizards
  {id:3001,name:"Trae Young",pos:"PG",team:"WAS",ppg:27.5,rpg:3.5,apg:11.5,spg:1.0,bpg:0.2},
  {id:3002,name:"Anthony Davis",pos:"PF",team:"WAS",ppg:24.5,rpg:12.5,apg:3.5,spg:1.2,bpg:2.5},
  {id:3003,name:"Alex Sarr",pos:"FC",team:"WAS",ppg:18.5,rpg:10.5,apg:2.5,spg:1.0,bpg:2.8},
  {id:3004,name:"A.J. Dybantsa",pos:"GF",team:"WAS",ppg:17.5,rpg:6.5,apg:3.5,spg:1.2,bpg:0.7},
  {id:3005,name:"Bilal Coulibaly",pos:"GF",team:"WAS",ppg:15.5,rpg:6.0,apg:3.5,spg:1.8,bpg:0.7},
  {id:3007,name:"Tre Mann",pos:"PG",team:"WAS",ppg:15.0,rpg:3.5,apg:5.5,spg:0.9,bpg:0.2},
  {id:3008,name:"Tre Johnson",pos:"SG",team:"WAS",ppg:14.5,rpg:3.5,apg:3.0,spg:0.8,bpg:0.3},
  {id:3009,name:"Will Riley",pos:"F",team:"WAS",ppg:12.5,rpg:5.0,apg:2.5,spg:0.8,bpg:0.5},
  {id:3010,name:"Kyshawn George",pos:"F",team:"WAS",ppg:12.0,rpg:5.5,apg:3.0,spg:1.0,bpg:0.5},
  {id:3012,name:"Felix Okpara",pos:"C",team:"WAS",ppg:9.5,rpg:8.0,apg:1.0,spg:0.5,bpg:2.0},
  {id:3013,name:"Anthony Gill",pos:"PF",team:"WAS",ppg:9.0,rpg:5.0,apg:1.0,spg:0.5,bpg:0.5},
  {id:3014,name:"Trevor Keels",pos:"PG",team:"WAS",ppg:9.5,rpg:3.0,apg:4.0,spg:0.8,bpg:0.2},
  {id:3015,name:"Justin Champagnie",pos:"F",team:"WAS",ppg:9.0,rpg:4.5,apg:1.5,spg:0.7,bpg:0.4},
  {id:3016,name:"Jamir Watkins",pos:"F",team:"WAS",ppg:8.0,rpg:4.0,apg:1.5,spg:0.7,bpg:0.4},
  {id:3017,name:"Chris Livingston",pos:"F",team:"WAS",ppg:7.5,rpg:3.5,apg:1.5,spg:0.6,bpg:0.3},
  {id:3018,name:"Tristan Vukcevic",pos:"F",team:"WAS",ppg:7.0,rpg:4.5,apg:1.2,spg:0.4,bpg:0.6},
  {id:3019,name:"Alondes Williams",pos:"G",team:"WAS",ppg:5.5,rpg:2.0,apg:2.5,spg:0.4,bpg:0.1},
];


// NBA team abbreviations
const NBA_TEAMS = {
  ATL:'Hawks', BOS:'Celtics', BKN:'Nets', CHA:'Hornets', CHI:'Bulls',
  CLE:'Cavaliers', DAL:'Mavericks', DEN:'Nuggets', DET:'Pistons', GSW:'Warriors',
  HOU:'Rockets', IND:'Pacers', LAC:'Clippers', LAL:'Lakers', MEM:'Grizzlies',
  MIA:'Heat', MIL:'Bucks', MIN:'Timberwolves', NOP:'Pelicans', NYK:'Knicks',
  OKC:'Thunder', ORL:'Magic', PHI:'76ers', PHX:'Suns', POR:'Trail Blazers',
  SAC:'Kings', SAS:'Spurs', TOR:'Raptors', UTA:'Jazz', WAS:'Wizards',
};

// ESPN team IDs for all 30 franchises.
const ESPN_TEAM_IDS = {
  ATL:1, BOS:2, BKN:17, CHA:30, CHI:4, CLE:5, DAL:6, DEN:7, DET:8, GSW:9,
  HOU:10, IND:11, LAC:12, LAL:13, MEM:29, MIA:14, MIL:15, MIN:16, NOP:3, NYK:18,
  OKC:25, ORL:19, PHI:20, PHX:21, POR:22, SAC:23, SAS:24, TOR:28, UTA:26, WAS:27,
};
// Team logos: NBA Jam 2000-style tiles in /logos/jam (30 teams), one source for the whole app
const JAM_LOGOS = new Set('ATL BKN BOS CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS'.split(' '));
const LOGO_ALIAS = {GS:'GSW', NO:'NOP', NOR:'NOP', SA:'SAS', NY:'NYK', UTAH:'UTA', WSH:'WAS', PHO:'PHX', BRK:'BKN', CHO:'CHA'};
function getTeamLogoUrl(abbr){
  const a = String(abbr||'').toUpperCase(), k = LOGO_ALIAS[a] || a;
  return JAM_LOGOS.has(k) ? `/logos/jam/${k}.png` : null;
}
function duelLogoUrl(abbr){ return getTeamLogoUrl(abbr) || ''; }

// ── PLAYER BIO LOOKUP (from 2026-27 Rosters PDF) ─────────────────────────────
const PLAYER_INFO = {
"Nickeil Alexander-Walker":{pos:"SG",ht:"6-5",wt:205,age:28,yrs:7,college:"Virginia Tech",draft:"2019 R1 P17",nat:"Canada"},
"Jalen Johnson":{pos:"PF",ht:"6-8",wt:219,age:24,yrs:5,college:"Duke",draft:"2021 R1 P20",nat:"United States"},
"Kobe Johnson":{pos:"G",ht:"6-6",wt:200,age:23,yrs:0,college:"UCLA",draft:"2025 Undrafted",nat:"United States"},
"Corey Kispert":{pos:"SF",ht:"6-6",wt:224,age:27,yrs:5,college:"Gonzaga",draft:"2021 R1 P15",nat:"United States"},
"Trae Young":{pos:"PG",ht:"6-2",wt:164,age:28,yrs:8,college:"Oklahoma",draft:"2018 R1 P5",nat:"United States"},
"Devin Carter":{pos:"G",ht:"6-2",wt:199,age:24,yrs:2,college:"Providence",draft:"2024 R1 P13",nat:"United States"},
"Jayson Tatum":{pos:"SF",ht:"6-8",wt:229,age:28,yrs:9,college:"Duke",draft:"2017 R1 P3",nat:"United States"},
"Luka Garza":{pos:"C",ht:"6-10",wt:252,age:27,yrs:5,college:"Iowa",draft:"2021 R2 P52",nat:"United States"},
"Payton Pritchard":{pos:"PG",ht:"6-1",wt:212,age:28,yrs:6,college:"Oregon",draft:"2020 R1 P26",nat:"United States"},
"Sam Hauser":{pos:"SF",ht:"6-7",wt:217,age:28,yrs:5,college:"Virginia",draft:"2021 NBA Undrafted",nat:"United States"},
"Jaylen Brown":{pos:"SF",ht:"6-6",wt:223,age:29,yrs:9,college:"California",draft:"2016 R1 P3",nat:"United States"},
"Jayson Tatum":{pos:"SF",ht:"6-8",wt:229,age:28,yrs:9,college:"Duke",draft:"2017 R1 P3",nat:"United States"},
"Mikal Bridges":{pos:"SG",ht:"6-6",wt:209,age:28,yrs:8,college:"Villanova",draft:"2018 R1 P10",nat:"United States"},
"Jalen Brunson":{pos:"PG",ht:"6-2",wt:190,age:28,yrs:8,college:"Villanova",draft:"2018 R2 P33",nat:"United States"},
"OG Anunoby":{pos:"SF",ht:"6-7",wt:240,age:27,yrs:9,college:"Indiana",draft:"2017 R1 P23",nat:"United States"},
"Karl-Anthony Towns":{pos:"C",ht:"7-0",wt:248,age:30,yrs:11,college:"Kentucky",draft:"2015 R1 P1",nat:"Dominican Republic"},
"Josh Hart":{pos:"SG",ht:"6-5",wt:215,age:29,yrs:9,college:"Villanova",draft:"2017 R1 P30",nat:"United States"},
"Andre Drummond":{pos:"C",ht:"6-11",wt:279,age:33,yrs:14,college:"UConn",draft:"2012 R1 P9",nat:"United States"},
"Shai Gilgeous-Alexander":{pos:"PG",ht:"6-6",wt:195,age:28,yrs:8,college:"Kentucky",draft:"2018 R1 P11",nat:"Canada"},
"Chet Holmgren":{pos:"C",ht:"7-1",wt:195,age:22,yrs:4,college:"Gonzaga",draft:"2022 R1 P2",nat:"United States"},
"Josh Giddey":{pos:"G",ht:"6-8",wt:214,age:22,yrs:5,college:"Adelaide (Australia)",draft:"2021 R1 P6",nat:"Australia"},
"Luguentz Dort":{pos:"PG",ht:"6-4",wt:220,age:26,yrs:7,college:"Arizona State",draft:"2019 Undrafted",nat:"Canada"},
"Isaiah Hartenstein":{pos:"PF",ht:"7-0",wt:250,age:27,yrs:8,college:"Zalgiris (Lithuania)",draft:"2017 R2 P43",nat:"Germany"},
"Nikola Jokic":{pos:"C",ht:"6-10",wt:284,age:31,yrs:11,college:"KK Mega Bemax (Serbia)",draft:"2014 R2 P41",nat:"Serbia"},
"Aaron Gordon":{pos:"F",ht:"6-8",wt:235,age:31,yrs:12,college:"Arizona",draft:"2014 R1 P4",nat:"United States"},
"Jamal Murray":{pos:"SG",ht:"6-4",wt:215,age:29,yrs:10,college:"Kentucky",draft:"2016 R1 P7",nat:"Canada"},
"Zeke Nnaji":{pos:"PF",ht:"6-10",wt:240,age:25,yrs:6,college:"Arizona",draft:"2020 R1 P22",nat:"United States"},
"Christian Wood":{pos:"PF",ht:"6-9",wt:214,age:29,yrs:7,college:"UNLV",draft:"2015 Undrafted",nat:"United States"},
"Cade Cunningham":{pos:"PG",ht:"6-6",wt:220,age:23,yrs:5,college:"Oklahoma State",draft:"2021 R1 P1",nat:"United States"},
"Jalen Duren":{pos:"PF",ht:"6-10",wt:250,age:21,yrs:4,college:"Memphis",draft:"2022 R1 P13",nat:"United States"},
"Ausar Thompson":{pos:"G",ht:"6-7",wt:205,age:23,yrs:3,college:"Overtime Elite (Georgia)",draft:"2023 R1 P5",nat:"United States"},
"Kevin Huerter":{pos:"SF",ht:"6-6",wt:190,age:28,yrs:8,college:"Maryland",draft:"2018 R1 P19",nat:"United States"},
"Donovan Mitchell":{pos:"SG",ht:"6-2",wt:228,age:29,yrs:9,college:"Louisville",draft:"2017 R1 P13",nat:"United States"},
"Evan Mobley":{pos:"PF",ht:"6-11",wt:230,age:25,yrs:5,college:"USC",draft:"2021 R1 P3",nat:"United States"},
"Darius Garland":{pos:"G",ht:"6-1",wt:192,age:26,yrs:7,college:"Vanderbilt",draft:"2019 R1 P5",nat:"United States"},
"Jarrett Allen":{pos:"C",ht:"6-9",wt:250,age:27,yrs:9,college:"Texas",draft:"2017 R1 P22",nat:"United States"},
"James Harden":{pos:"SG",ht:"6-4",wt:220,age:37,yrs:17,college:"Arizona State",draft:"2009 R1 P3",nat:"United States"},
"Luka Doncic":{pos:"SF",ht:"6-8",wt:230,age:27,yrs:8,college:"Real Madrid (Spain)",draft:"2018 R1 P3",nat:"Slovenia"},
"Kyrie Irving":{pos:"G",ht:"6-2",wt:195,age:34,yrs:15,college:"Duke",draft:"2011 R1 P1",nat:"United States"},
"Cooper Flagg":{pos:"F",ht:"6-10",wt:205,age:19,yrs:1,college:"Duke",draft:"2025 R1 P1",nat:"United States"},
"Daniel Gafford":{pos:"C",ht:"6-10",wt:265,age:27,yrs:7,college:"Arkansas",draft:"2019 R2 P38",nat:"United States"},
"Dereck Lively II":{pos:"C",ht:"7-1",wt:230,age:21,yrs:3,college:"Duke",draft:"2023 R1 P12",nat:"United States"},
"P.J. Washington":{pos:"PF",ht:"6-6",wt:230,age:27,yrs:7,college:"Kentucky",draft:"2019 R1 P12",nat:"United States"},
"Alperen Sengun":{pos:"C",ht:"6-11",wt:271,age:22,yrs:5,college:"Besiktas Icrypex (Turkiye)",draft:"2021 R1 P16",nat:"Turkiye"},
"Kevin Durant":{pos:"SF",ht:"6-11",wt:234,age:38,yrs:19,college:"Texas",draft:"2007 R1 P2",nat:"United States"},
"Amen Thompson":{pos:"F",ht:"6-7",wt:239,age:22,yrs:3,college:"Overtime Elite (Georgia)",draft:"2023 R1 P4",nat:"United States"},
"Fred VanVleet":{pos:"G",ht:"6-0",wt:213,age:32,yrs:10,college:"Wichita State",draft:"2016 Undrafted",nat:"United States"},
"Jabari Smith Jr.":{pos:"F",ht:"6-11",wt:231,age:23,yrs:4,college:"Auburn",draft:"2022 R1 P3",nat:"United States"},
"Pascal Siakam":{pos:"PF",ht:"6-9",wt:245,age:32,yrs:10,college:"New Mexico State",draft:"2016 R1 P27",nat:"Cameroon"},
"Tyrese Haliburton":{pos:"PG",ht:"6-5",wt:185,age:27,yrs:6,college:"Iowa State",draft:"2020 R1 P12",nat:"United States"},
"Myles Turner":{pos:"FC",ht:"6-11",wt:250,age:30,yrs:11,college:"Texas",draft:"2015 R1 P11",nat:"United States"},
"Buddy Hield":{pos:"G",ht:"6-5",wt:220,age:33,yrs:10,college:"Oklahoma",draft:"2016 R1 P6",nat:"Bahamas"},
"LeBron James":{pos:"F",ht:"6-9",wt:250,age:41,yrs:23,college:"St. Vincent St. Mary HS (Ohio)",draft:"2003 R1 P1",nat:"United States"},
"Joel Embiid":{pos:"C",ht:"7-0",wt:270,age:32,yrs:12,college:"Kansas",draft:"2014 R1 P3",nat:"Cameroon"},
"Tyrese Maxey":{pos:"PG",ht:"6-2",wt:200,age:25,yrs:6,college:"Kentucky",draft:"2020 R1 P21",nat:"United States"},
"Paul George":{pos:"GF",ht:"6-8",wt:230,age:36,yrs:16,college:"Fresno State",draft:"2010 R1 P10",nat:"United States"},
"Stephen Curry":{pos:"G",ht:"6-2",wt:185,age:38,yrs:17,college:"Davidson",draft:"2009 R1 P7",nat:"United States"},
"Draymond Green":{pos:"F",ht:"6-6",wt:230,age:36,yrs:14,college:"Michigan State",draft:"2012 R2 P35",nat:"United States"},
"Klay Thompson":{pos:"SG",ht:"6-5",wt:220,age:36,yrs:15,college:"Washington State",draft:"2011 R1 P11",nat:"United States"},
"Jimmy Butler III":{pos:"GF",ht:"6-6",wt:230,age:37,yrs:15,college:"Marquette",draft:"2011 R1 P30",nat:"United States"},
"Al Horford":{pos:"FC",ht:"6-8",wt:240,age:40,yrs:19,college:"Florida",draft:"2007 R1 P3",nat:"Dominican Republic"},
"Kristaps Porzingis":{pos:"FC",ht:"7-2",wt:240,age:30,yrs:11,college:"Real Betis Baloncesto (Spain)",draft:"2015 R1 P4",nat:"Latvia"},
"Bam Adebayo":{pos:"C",ht:"6-9",wt:255,age:27,yrs:9,college:"Kentucky",draft:"2017 R1 P14",nat:"United States"},
"Giannis Antetokounmpo":{pos:"F",ht:"6-11",wt:250,age:31,yrs:13,college:"Filathlitikos Div II Greece",draft:"2013 R1 P15",nat:"Greece"},
"Nikola Jovic":{pos:"F",ht:"6-10",wt:215,age:23,yrs:4,college:"KK Mega Bemax (Serbia)",draft:"2022 R1 P27",nat:"Serbia"},
"Damion Lee":{pos:"SG",ht:"6-5",wt:210,age:32,yrs:7,college:"Louisville",draft:"2016 Undrafted",nat:"United States"},
"Dru Smith":{pos:"SG",ht:"6-2",wt:200,age:27,yrs:4,college:"Missouri",draft:"2021 R1 P1",nat:"United States"},
"Kyle Kuzma":{pos:"F",ht:"6-8",wt:221,age:31,yrs:9,college:"Utah",draft:"2017 R1 P27",nat:"United States"},
"Giannis Antetokounmpo":{pos:"F",ht:"6-11",wt:250,age:31,yrs:13,college:"Filathlitikos Div II Greece",draft:"2013 R1 P15",nat:"Greece"},
"Khris Middleton":{pos:"SF",ht:"6-7",wt:222,age:33,yrs:14,college:"Texas A&M",draft:"2012 R2 P39",nat:"United States"},
"Damian Lillard":{pos:"G",ht:"6-2",wt:195,age:36,yrs:14,college:"Weber State",draft:"2012 R1 P6",nat:"United States"},
"Brook Lopez":{pos:"C",ht:"7-1",wt:282,age:36,yrs:18,college:"Stanford",draft:"2008 R1 P10",nat:"United States"},
"Bobby Portis":{pos:"PF",ht:"6-9",wt:250,age:31,yrs:11,college:"Arkansas",draft:"2015 R1 P22",nat:"United States"},
"LaMelo Ball":{pos:"G",ht:"6-7",wt:180,age:25,yrs:6,college:"Illawarra (Australia)",draft:"2020 R1 P3",nat:"United States"},
"Anthony Edwards":{pos:"SF",ht:"6-5",wt:225,age:25,yrs:6,college:"Georgia",draft:"2020 R1 P1",nat:"United States"},
"Rudy Gobert":{pos:"C",ht:"7-1",wt:258,age:32,yrs:13,college:"Cholet Basket (France)",draft:"2013 R1 P27",nat:"France"},
"Karl-Anthony Towns":{pos:"C",ht:"7-0",wt:248,age:30,yrs:11,college:"Kentucky",draft:"2015 R1 P1",nat:"Dominican Republic"},
"Julius Randle":{pos:"PF",ht:"6-9",wt:250,age:31,yrs:12,college:"Kentucky",draft:"2014 R1 P7",nat:"United States"},
"Zion Williamson":{pos:"PF",ht:"6-6",wt:277,age:25,yrs:7,college:"Duke",draft:"2019 R1 P1",nat:"United States"},
"CJ McCollum":{pos:"G",ht:"6-2",wt:190,age:34,yrs:13,college:"Lehigh",draft:"2013 R1 P10",nat:"United States"},
"Herb Jones":{pos:"SF",ht:"6-7",wt:210,age:27,yrs:5,college:"Alabama",draft:"2021 R2 P35",nat:"United States"},
"Ja Morant":{pos:"G",ht:"6-2",wt:174,age:27,yrs:7,college:"Murray State",draft:"2019 R1 P2",nat:"United States"},
"Desmond Bane":{pos:"SG",ht:"6-6",wt:215,age:27,yrs:6,college:"TCU",draft:"2020 R1 P30",nat:"United States"},
"Jaren Jackson Jr.":{pos:"PF",ht:"6-10",wt:242,age:27,yrs:8,college:"Michigan State",draft:"2018 R1 P4",nat:"United States"},
"Victor Wembanyama":{pos:"F",ht:"7-4",wt:210,age:22,yrs:3,college:"Boulogne-Levallois (France)",draft:"2023 R1 P1",nat:"France"},
"Devin Booker":{pos:"SG",ht:"6-5",wt:206,age:28,yrs:11,college:"Kentucky",draft:"2015 R1 P13",nat:"United States"},
"Kevin Durant":{pos:"SF",ht:"6-11",wt:234,age:38,yrs:19,college:"Texas",draft:"2007 R1 P2",nat:"United States"},
"Bradley Beal":{pos:"SG",ht:"6-4",wt:207,age:32,yrs:14,college:"Florida",draft:"2012 R1 P3",nat:"United States"},
"Deni Avdija":{pos:"SG",ht:"6-8",wt:228,age:25,yrs:6,college:"Maccabi Tel Aviv U18 (Israel)",draft:"2020 R1 P9",nat:"Israel"},
"Jrue Holiday":{pos:"G",ht:"6-4",wt:220,age:36,yrs:17,college:"UCLA",draft:"2009 R1 P17",nat:"United States"},
"Anfernee Simons":{pos:"SG",ht:"6-3",wt:181,age:25,yrs:8,college:"IMG Academy (Florida)",draft:"2018 R1 P24",nat:"United States"},
"Domantas Sabonis":{pos:"PF",ht:"6-10",wt:240,age:30,yrs:10,college:"Gonzaga",draft:"2016 R1 P11",nat:"Lithuania"},
"De'Aaron Fox":{pos:"PG",ht:"6-3",wt:185,age:27,yrs:9,college:"Kentucky",draft:"2017 R1 P5",nat:"United States"},
"Zach LaVine":{pos:"SG",ht:"6-5",wt:200,age:31,yrs:12,college:"UCLA",draft:"2014 R1 P13",nat:"United States"},
"Harrison Barnes":{pos:"SF",ht:"6-7",wt:225,age:34,yrs:14,college:"North Carolina",draft:"2012 R1 P7",nat:"United States"},
"Ben Simmons":{pos:"PF",ht:"6-10",wt:245,age:30,yrs:9,college:"LSU",draft:"2016 R1 P1",nat:"Australia"},
"Kawhi Leonard":{pos:"F",ht:"6-6",wt:225,age:35,yrs:15,college:"San Diego State",draft:"2011 R1 P15",nat:"United States"},
"James Harden":{pos:"SG",ht:"6-4",wt:220,age:37,yrs:17,college:"Arizona State",draft:"2009 R1 P3",nat:"United States"},
"Tobias Harris":{pos:"F",ht:"6-8",wt:226,age:34,yrs:15,college:"Tennessee",draft:"2011 R1 P19",nat:"United States"},
"Keldon Johnson":{pos:"SF",ht:"6-6",wt:220,age:26,yrs:7,college:"Kentucky",draft:"2019 R1 P29",nat:"United States"},
"Demar DeRozan":{pos:"GF",ht:"6-6",wt:220,age:37,yrs:17,college:"USC",draft:"2009 R1 P9",nat:"United States"},
"Nikola Vucevic":{pos:"PF",ht:"6-9",wt:265,age:35,yrs:15,college:"USC",draft:"2011 R1 P16",nat:"Montenegro"},
"Anthony Davis":{pos:"F",ht:"6-10",wt:253,age:32,yrs:14,college:"Kentucky",draft:"2012 R1 P1",nat:"United States"},
"Brandon Ingram":{pos:"SF",ht:"6-8",wt:190,age:27,yrs:10,college:"Duke",draft:"2016 R1 P2",nat:"United States"},
"Trae Young":{pos:"PG",ht:"6-2",wt:164,age:28,yrs:8,college:"Oklahoma",draft:"2018 R1 P5",nat:"United States"},
"Jonathan Kuminga":{pos:"F",ht:"6-7",wt:225,age:22,yrs:5,college:"NBA G League Ignite",draft:"2021 R1 P7",nat:"Democratic Republic of Congo"},
"Scottie Barnes":{pos:"SF",ht:"6-8",wt:230,age:25,yrs:5,college:"Florida State",draft:"2021 R1 P4",nat:"United States"},
"RJ Barrett":{pos:"SG",ht:"6-6",wt:214,age:24,yrs:7,college:"Duke",draft:"2019 R1 P3",nat:"Canada"},
"Scottie Barnes":{pos:"SF",ht:"6-8",wt:230,age:25,yrs:5,college:"Florida State",draft:"2021 R1 P4",nat:"United States"},
"Immanuel Quickley":{pos:"PG",ht:"6-2",wt:190,age:27,yrs:6,college:"Kentucky",draft:"2020 R1 P25",nat:"United States"},
"Kawhi Leonard":{pos:"F",ht:"6-6",wt:225,age:35,yrs:15,college:"San Diego State",draft:"2011 R1 P15",nat:"United States"},
"Trey Lyles":{pos:"SF",ht:"6-9",wt:234,age:30,yrs:10,college:"Kentucky",draft:"2015 R1 P12",nat:"Canada"},
"Jonas Aldoo":{pos:"C",ht:"6-11",wt:240,age:23,yrs:0,college:"Arkansas",draft:"2025 R1 P22",nat:"United States"},
};

// ── PLAYER CARD MODAL ─────────────────────────────────────────────────────────
let openPlayerCardName = null; // track for BDL refresh

// ── USER PROFILE ─────────────────────────────────────────────────────────────
function teamLabel(m){ return m ? (m.team_name || m.display_name || '') : ''; }

// Wrap a name so tapping it opens that manager's User Profile.
// stopPropagation: many rows (e.g. matchup cards) have their own click handlers.
// Tapping a team's avatar or name in a match-up opens that team's full roster (Rosters tab).
// Someone who isn't in the current run has no roster, so they get their User Profile instead.
function openTeamRoster(mid){
  const m = runManagers(currentRun).find(x=>String(x.id)===String(mid));
  if(!m){ showUserProfile(mid); return; }
  ['matchup-detail-modal','user-profile-modal','week-results-modal'].forEach(id=>document.getElementById(id)?.remove());
  rostersViewId = m.id; rostersDropMode = false; rostersMovePid = null;
  currentFantasyTab = 'roster';
  if(currentScreen!=='fantasy') showScreen('fantasy');
  switchFantasyTab('roster');
  appScrollTop();
  // bring that team's pill into view in the team picker
  setTimeout(()=>{ const on=[...document.querySelectorAll('#rosters-manager-tabs button')].find(b=>b.style.background.includes('accent1')); on?.scrollIntoView({block:'nearest', inline:'center'}); }, 30);
}
function rosterLink(mid, html){
  if(mid===undefined || mid===null) return html;
  return `<span class="user-link" onclick="event.stopPropagation();openTeamRoster('${mid}')" style="cursor:pointer">${html}</span>`;
}
function userLink(mid, text){
  if(mid===undefined || mid===null) return text;
  return `<span class="user-link" onclick="event.stopPropagation();showUserProfile('${mid}')" style="cursor:pointer">${text}</span>`;
}

// ── FANTASY SIGN-UPS for a future run ──
// leagueState.fantasySignups = { [runId]: { [mid]: {at} } }. Someone who isn't in the current
// run can save a spot for the next one; the commissioner sees the list (Home notice + panel).
function nextDraftAfter(runId){ return DRAFT_WINDOWS.find(d=>d.run>runId && new Date(d.end)>new Date()) || null; }
function fantasySignupCardHtml(runNow, mid){
  const run = RUNS.find(r=>r.id===runNow), next = nextDraftAfter(runNow);
  const nextRun = next && RUNS.find(r=>r.id===next.run);
  const when = next ? new Date(next.start).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'America/New_York'}).toUpperCase() : '';
  const signed = next && leagueState.fantasySignups?.[next.run]?.[mid];
  const body = !next
    ? `The ${run?.name||'current'} fantasy run is underway with the teams from its draft.`
    : signed
      ? `<span style="color:var(--accent2)">✓ You're on the list for the ${nextRun?.name} run.</span> The commissioner will see it before the ${next.label} (${when}).
         <div style="margin-top:8px"><button type="button" onclick="fantasySignup(${next.run}, false)" style="background:none;border:none;color:var(--text3);font-family:var(--pixel);font-size:5px;text-decoration:underline;cursor:pointer">TAKE ME OFF THE LIST</button></div>`
      : `The ${run?.name||'current'} run is underway with the teams from its draft. Want a team in the ${nextRun?.name} run? The ${next.label} is ${when}.
         <div style="margin-top:10px"><button type="button" class="btn btn-sm btn-primary" onclick="fantasySignup(${next.run}, true)" style="font-size:6px;padding:8px 14px">SAVE MY SPOT</button></div>`;
  return `<div class="card" style="margin:10px 14px;padding:14px;text-align:center;font-family:var(--pixel);line-height:1.9">
    <div style="font-size:7px;color:var(--accent3);margin-bottom:6px">🏀 NBA FANTASY</div>
    <div style="font-size:5.5px;color:var(--text2)">${body}</div>
    <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border)"><button type="button" class="btn btn-sm btn-secondary" onclick="showScreen('fantasy');switchFantasyTab('waivers');appScrollTop()" style="font-size:5.5px;padding:7px 12px">👀 BROWSE ALL PLAYERS</button>
      <div style="font-size:4.5px;color:var(--text3);margin-top:6px">Open any player's card and start your Scouting Report.</div></div>
  </div>`;
}
async function fantasySignup(runId, on){
  const mid = getMyId(); if(!mid) return;
  if(!leagueState.fantasySignups) leagueState.fantasySignups = {};
  const list = leagueState.fantasySignups[runId] ||= {};
  if(on) list[mid] = {at:new Date().toISOString()}; else delete list[mid];
  await saveLeagueState();
  if(!_lastSaveOk){ toast('Not saved. Try again.'); return; }
  toast(on ? 'Spot saved! The commissioner will see it.' : 'Taken off the list');
  renderHomeScreen();
}
// Commissioner: Home notice for sign-ups they haven't seen yet
function renderSignupNotice(){
  let el = document.getElementById('home-signup-notice');
  if(!bbIsComm()){ if(el) el.remove(); return; }
  const seen = new Set(leagueState.prefs?.[getMyId()]?.seenSignups || []);
  const fresh = [];
  for(const [run, list] of Object.entries(leagueState.fantasySignups||{}))
    for(const [mid] of Object.entries(list||{})) if(!seen.has(`${run}:${mid}`)) fresh.push({run:+run, mid});
  if(!fresh.length){ if(el) el.remove(); return; }
  if(!el){ const anchor = document.getElementById('duel-card-container'); if(!anchor) return;
    anchor.insertAdjacentHTML('beforebegin','<div id="home-signup-notice"></div>'); el = document.getElementById('home-signup-notice'); }
  const nm = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id))?.display_name || 'Someone';
  el.innerHTML = `<div class="card" style="margin:8px 14px;padding:10px 12px;display:flex;align-items:center;gap:10px;font-family:var(--pixel);border-color:var(--accent3)">
    <div style="flex:1;min-width:0;font-size:5.5px;line-height:1.9;color:var(--text2)"><span style="color:var(--accent3)">📝 FANTASY SIGN-UP${fresh.length>1?'S':''}</span><br>
      ${fresh.map(f=>`${escHtmlBB(nm(f.mid))} wants a team in the ${RUNS.find(r=>r.id===f.run)?.name||''} run`).join('<br>')}</div>
    <button type="button" class="btn btn-sm btn-secondary" style="font-size:5.5px;padding:6px 10px;flex-shrink:0" onclick="markSignupsSeen()">GOT IT</button>
  </div>`;
}
async function markSignupsSeen(){
  const me = getMyId(); if(!me) return;
  const all = []; for(const [run, list] of Object.entries(leagueState.fantasySignups||{})) for(const mid of Object.keys(list||{})) all.push(`${run}:${mid}`);
  if(!leagueState.prefs) leagueState.prefs = {};
  leagueState.prefs[me] = {...(leagueState.prefs[me]||{}), seenSignups: all};
  document.getElementById('home-signup-notice')?.remove();
  await saveLeagueState();
}
function renderAdminSignupsSection(){
  const nm = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id))?.display_name || id;
  const runs = RUNS.filter(r=>Object.keys(leagueState.fantasySignups?.[r.id]||{}).length);
  return `<div class="section-label" style="padding:12px 0 8px">FANTASY SIGN-UPS (FUTURE RUNS)</div>
  <div class="card" style="margin:0;font-family:var(--pixel);font-size:6px;line-height:2;color:var(--text2)">
    ${runs.length ? runs.map(r=>`<div><span style="color:var(--accent3)">${r.name.toUpperCase()}:</span> ${Object.entries(leagueState.fantasySignups[r.id]).map(([id,v])=>`${escHtmlBB(nm(id))} <span style="color:var(--text3)">(${new Date(v.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})})</span>`).join(', ')}</div>`).join('')
      : '<span style="color:var(--text3)">Nobody yet. People who aren\'t in the current run can tap SAVE MY SPOT on their Home screen.</span>'}
  </div>`;
}
// Managers playing a fantasy run = the teams in its schedule. Someone who signs up mid-run
// (e.g. Ben Powell during the Fall run) plays Duels and the Weekly Challenge until the next draft.
function runManagers(runId=currentRun){
  const all = leagueState?.managers||[];
  const sched = (leagueState?.schedule||{})[runId];
  if(!Array.isArray(sched) || !sched.length) return all;
  const ids = new Set(sched.flat().flatMap(mu=>[mu?.home, mu?.away]).filter(x=>x!=null).map(String));
  return ids.size ? all.filter(m=>ids.has(String(m.id))) : all;
}
const inFantasyRun = (mid, runId=currentRun) => runManagers(runId).some(m=>String(m.id)===String(mid));
function fantasyStandings(runId){
  fillMatchupResults();
  const schedule = (leagueState.schedule||{})[runId] || [];
  return runManagers(runId).map(m=>{
    let wins=0, losses=0, ties=0;
    schedule.forEach(week=>week.forEach(mu=>{
      if(!mu.winner || (mu.home!==m.id && mu.away!==m.id)) return;
      if(mu.winner===m.id) wins++; else if(mu.winner==='tie') ties++; else losses++;
    }));
    // Dec 22: Winter has byes (most teams play 7, one plays 6), so the order is win %, then wins, then run FP.
    // With equal games played (the Fall Run) this is the same order as wins, then fewest losses.
    const g=wins+losses+ties, pct=g?(wins+ties/2)/g:0;
    return {id:m.id, wins, losses, ties, pct, fp:seasonFP(m.id, runId), weekFp:managerFP(m.id)};
  }).sort((a,b)=> (b.pct-a.pct) || (b.wins-a.wins) || (a.losses-b.losses) || (b.fp-a.fp));
}

// Every player relevant to a team this week, with the FP he's contributed to it.
// Same rules as managerFP: saved games count only if he was Active that day;
// live points count only while he's Active now. Sum of fp === managerFP(mid).
// Every player relevant to a team for a date range [from,to] (YYYYMMDD), with the
// FP he contributed: saved games count only if he was Active that day; live points
// count only for the current week while he's Active now. Sum of fp === team total.
function teamRowsForRange(mid, from, to, includeLive){
  const roster = ((leagueState.rosters||{})[mid]||[]).map(String);
  const active = ((leagueState.active||{})[mid] || autoActiveFor(mid)).map(String);
  const ir = String(getIrSlot(mid) ?? '');
  const fpBy = new Map(), gpBy = new Map(), seen = new Set();
  for(const e of Object.values(leagueState.playerStats||{})){
    const d = e.date ? String(e.date) : '';
    if(d.length!==8 || d<from || d>to) continue;
    const k=`${e.pid}_${d}`; if(seen.has(k)) continue; seen.add(k);
    if(!activeLineupOnDate(mid, d).map(String).includes(String(e.pid))) continue;
    fpBy.set(String(e.pid), (fpBy.get(String(e.pid))||0) + (e.fp||0));
    gpBy.set(String(e.pid), (gpBy.get(String(e.pid))||0) + 1);
  }
  const pids = new Set([...roster, ...fpBy.keys()]);
  const rows = [...pids].map(pid=>{
    const p = getPlayer(Number(pid)) || getPlayer(pid);
    if(!p) return null;
    let fp = fpBy.get(pid)||0, gp = gpBy.get(pid)||0, isLive = false;
    const live = livePlayerStats[p.id];
    if(includeLive && live && active.includes(pid) && !liveAlreadySaved(p.id, live)){ fp += live.fp||0; gp += 1; isLive = !!live.live; }
    const status = !roster.includes(pid) ? 'dropped' : pid===ir ? 'ir' : active.includes(pid) ? 'active' : 'bench';
    return {p, fp:+fp.toFixed(1), gp, status, isLive};
  }).filter(Boolean);
  const order = {active:0, bench:1, ir:2, dropped:3};
  return rows.sort((a,b)=> order[a.status]-order[b.status] || b.fp-a.fp);
}
function teamWeekRows(mid){
  const ws = currentWeekStart(), we = new Date(ws); we.setDate(ws.getDate()+6);
  return teamRowsForRange(mid, ymd(ws), ymd(we), true);
}

function ordinal(n){ const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); }

// ── WEEKLY RESULTS POP-UP ────────────────────────────────────────────────────
// The most recent finished matchup week across runs: {runId, idx, range} or null
function latestFinishedWeek(today){
  today = today || ymd(etWallNow());
  let best = null;
  for(const run of RUNS){
    const sched = (leagueState?.schedule||{})[run.id]||[];
    sched.forEach((week, idx)=>{
      const r = runWeekRange(run.id, idx);
      if(r.to < today && week.length) best = {runId:run.id, idx, range:r};
    });
  }
  return best;
}
function weekResultsData(runId, idx){
  fillMatchupResults();
  const week = ((leagueState.schedule||{})[runId]||[])[idx] || [];
  const r = runWeekRange(runId, idx);
  const mgr = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id)) || {id, display_name:'?'};
  let team = null, player = null;
  for(const mu of week){
    for(const [id, fp] of [[mu.home, mu.homeFP||0],[mu.away, mu.awayFP||0]]){
      if(!team || fp > team.fp) team = {m:mgr(id), fp};
      const rows = teamRowsForRange(id, r.from, r.to, false);
      for(const row of rows) if(row.fp>0 && (!player || row.fp > player.fp)) player = {p:row.p, fp:row.fp, m:mgr(id)};
    }
  }
  // Best waiver pick-up: a player added off waivers during this week, by the FP he earned
  // for that team (while Active) from the day he was added through Sunday
  const pickups = [];
  const ids = new Set(week.flatMap(mu=>[mu.home, mu.away]).map(String));
  for(const [mid, log] of Object.entries(leagueState.waiverLog||{})){
    if(!ids.has(String(mid))) continue;
    for(const e of log||[]){
      const d = String(e.date||'');
      if(e.type!=='add' || d<r.from || d>r.to) continue;
      const row = teamRowsForRange(mid, d, r.to, false).find(x=>String(x.p.id)===String(e.pid));
      if(row && row.fp>0 && !pickups.some(x=>String(x.p.id)===String(row.p.id) && String(x.m.id)===String(mid))) pickups.push({p:row.p, fp:row.fp, m:mgr(mid)});
    }
  }
  pickups.sort((a,b)=>b.fp-a.fp);
  // Biggest Letdown (a 20+ FP/G player who fell furthest below his season average this week)
  // and Nicest Surprise (an under-15 FP/G player who rose furthest above it).
  // Season average = every game through the end of this week.
  let letdown = null, surprise = null;
  for(const [pid, lines] of statsByPid()){
    const season = lines.filter(x=>String(x.date)<=r.to), wk = season.filter(x=>String(x.date)>=r.from);
    if(!wk.length || season.length < 3) continue;
    const p = getPlayer(+pid) || getPlayer(pid); if(!p) continue;
    const sAvg = season.reduce((a,x)=>a+(+x.fp||0),0)/season.length, wAvg = wk.reduce((a,x)=>a+(+x.fp||0),0)/wk.length, diff = wAvg - sAvg;
    const own = rosterOwnerOf(p.id);
    if(sAvg >= 20 && diff < 0 && (!letdown || diff < letdown.diff)) letdown = {p, sAvg, wAvg, diff, gp:wk.length, m:own};
    if(sAvg < 15 && diff > 0 && (!surprise || diff > surprise.diff)) surprise = {p, sAvg, wAvg, diff, gp:wk.length, m:own};
  }
  return {week, r, team, player, pickup:pickups[0]||null, pickups:pickups.slice(0,2), letdown, surprise, mgr};
}
// ── WEEKLY LINE-UP CHALLENGE RESULTS (second tab of the Results screen) ──
// Winner, the winning line-up, the most-picked player, and the best line-up anyone could
// have built under the $15 cap (5 players), all by each player's FP per game that week.
function wlcResultsData(wk){
  const week = (leagueState.wlc?.weeks||{})[wk]; if(!week) return null;
  const me = String(getMyId());
  if(week.testers && !week.testers.map(String).includes(me) && !bbIsComm()) return null;
  const lineups = Object.entries((leagueState.wlc?.lineups||{})[wk]||{}).filter(([,l])=>l?.picks?.length);
  if(!lineups.length) return null;
  const mgr = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id)) || {id, display_name:'?'};
  const scores = lineups.map(([id,l])=>({m:mgr(id), id, fp:computeWlcFP(l.picks, l.swaps, wk)})).sort((a,b)=>b.fp-a.fp);
  const top = scores[0].fp, winners = top>0 ? scores.filter(x=>x.fp===top) : [];
  // Popular kid: the player on the most line-ups (original picks)
  const count = {};
  for(const [,l] of lineups) for(const n of l.picks) count[n] = (count[n]||0) + 1;
  const [popName, popN] = Object.entries(count).sort((a,b)=>b[1]-a[1])[0] || [];
  // Optimal line-up: best 5 under the cap, by FP/G this week
  const [ws, we] = wlcWeekRange(wk), pool = week.pool||[];
  const val = pool.map(p=>{ const pl = wlcFindPlayer(p.n), g = pl ? Object.values(wlcGameLines(pl, ws, we)) : [];
    return {n:p.n, salary:p.salary||0, tier:p.tier||p.salary||1, gp:g.length, avg: g.length ? g.reduce((a,b)=>a+b,0)/g.length : 0}; });
  let best = null; const n = val.length, pick = [];
  (function go(i, cost, sum){
    if(pick.length===WLC_TEAM_SIZE){ if(!best || sum>best.sum) best = {sum, list:pick.map(k=>val[k])}; return; }
    for(let k=i; k<n; k++){ if(cost+val[k].salary>WLC_SALARY_CAP) continue; pick.push(k); go(k+1, cost+val[k].salary, sum+val[k].avg); pick.pop(); }
  })(0, 0, 0);
  // Overlooked: the best $1-$2 player (by FP/G) nobody picked
  // (no $1-$2 player qualifies? try $3, then $4, then $5, so someone is always listed)
  const unpicked = val.filter(v=>v.gp && !count[v.n]).sort((a,b)=>b.avg-a.avg);
  const overlooked = unpicked.find(v=>v.salary<=2) || unpicked.find(v=>v.salary===3) || unpicked.find(v=>v.salary===4) || unpicked[0] || null;
  // Biggest Game: the winning line-up's best single game
  let bigGame = null;
  for(const w of winners){ const l = lineups.find(([id])=>String(id)===String(w.id))?.[1]; if(!l) continue;
    for(const sl of wlcSlots(l.picks, l.swaps, wk)) for(const g of sl.games){ const fp = +g.st.fp||0;
      if(!bigGame || fp > bigGame.fp) bigGame = {name:g.player, date:g.date, fp}; } }
  return {week, wk, scores, winners, pop: popName ? {name:popName, n:popN, of:lineups.length, info:val.find(v=>v.n===popName)} : null, best, overlooked, bigGame};
}
function wlcResultCardsHtml(list){
  return `<div class="we-cards">${list.map(x=>{ const pl = wlcFindPlayer(x.n), nm = pl?.name || x.n;
    return `<div class="wc-wrap"><div class="wc t${x.tier||1}${x.gp?'':' dim'}" onclick="${pcardOnclick(nm)}">
      <div class="pt"><img src="${portraitUrl(pl?.team, nm)}" loading="lazy" onerror="this.style.visibility='hidden'"><span class="pr">$${x.salary||'?'}</span></div>
      <div class="ln">${playerShortName(nm)}</div><div class="fp">${x.gp?x.avg.toFixed(1):'—'}</div><div class="gp">${x.gp?`${x.gp} GP · FP/G`:'NO GAMES'}</div></div></div>`; }).join('')}</div>`;
}
function wlcResultsHtml(D){
  if(!D) return '<div class="empty-state" style="padding:36px 16px"><div class="icon">🔮</div><div class="label">NO LINE-UP CHALLENGE THIS WEEK</div></div>';
  const W = D.winners[0], pl = n => wlcFindPlayer(n), pName = n => pl(n)?.name || n;
  const img = n => `<img src="${portraitUrl(pl(n)?.team, pName(n))}" onerror="this.style.visibility='hidden'">`;
  const dShort = d => statDateObj(d).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}).toUpperCase();
  const pct = W && D.best?.sum ? Math.round(100*W.fp/D.best.sum) : null;
  // Row 1: Winner | % of Optimal | Biggest Game
  const row1 = W ? `<div class="wlr-winbox"><div class="wlr-wintag">🏆 THIS WEEK'S WINNER</div><div class="wlr-top">
      <div class="wlr-cell"><div class="wr-award-title">${D.winners.length>1?'WINNERS':'WINNER'}</div>
        <div class="wlr-wins">${D.winners.map(w=>`<span title="${escHtmlBB(w.m.display_name)}">${avatarEl(w.m.display_name, w.m.color||'#4a9eff', D.winners.length>1?34:48, 12, w.m.icon||null, w.m.photo||null)}</span>`).join('')}</div>
        <div class="wlr-cname">${D.winners.map(w=>escHtmlBB(w.m.display_name)).join(' & ')}</div>
        <div class="wlr-big">${W.fp.toFixed(1)}<small>FP/G</small></div></div>
      <div class="wlr-cell"><div class="wr-award-title">% OF OPTIMAL LINEUP</div>
        <div class="wlr-ring" style="--p:${pct||0}"><b>${pct==null?'—':pct+'%'}</b></div>
        <div class="wlr-csub">${W.fp.toFixed(1)} OF ${D.best ? D.best.sum.toFixed(1)+' FP/G' : '—'}</div></div>
      <div class="wlr-cell"><div class="wr-award-title">BIGGEST GAME</div>
        ${D.bigGame ? `<div class="wlr-gimg" onclick="${pcardOnclick(pName(D.bigGame.name))}">${img(D.bigGame.name)}</div>
        <div class="wlr-cname">${escHtmlBB(playerShortName(pName(D.bigGame.name)))}</div>
        <div class="wlr-csub">${dShort(D.bigGame.date)}</div>
        <div class="wlr-big">${fpT(D.bigGame.fp)}<small>FP</small></div>` : '<div class="wlr-csub">—</div>'}</div>
    </div>__WINLINEUP__</div>` : '';
  const wl = W ? ((leagueState.wlc?.lineups||{})[D.wk]||{})[W.id] : null;
  const head = (t, sub, c) => `<div class="wlr-head" style="--ac:${c}"><span>${t}</span>${sub?`<b>${sub}</b>`:''}</div>`;
  // Row 3: Popular Kid | Overlooked
  const kid = (title, c, n, big, sub) => `<div class="wr-award" style="--ac:${c}">
      <div class="wr-award-title">${title}</div>
      <div class="wlr-pop-art" onclick="${pcardOnclick(pName(n))}">${img(n)}<span>${big}</span></div>
      <div class="wr-award-name">${escHtmlBB(pName(n))}</div><div class="wr-award-sub">${sub}</div></div>`;
  const row3 = (D.pop || D.overlooked) ? `<div class="wr-awards" style="margin-top:14px">
      ${D.pop ? kid('POPULAR KID', '#ff5fbf', D.pop.name, `${Math.round(100*D.pop.n/D.pop.of)}%`, `PICKED BY ${D.pop.n} OF ${D.pop.of}${D.pop.info?.gp?` · ${D.pop.info.avg.toFixed(1)} FP/G`:''}`) : '<div></div>'}
      ${D.overlooked ? kid('OVERLOOKED', '#39ff6a', D.overlooked.n, D.overlooked.avg.toFixed(1), `$${D.overlooked.salary} · FP/G · NOBODY PICKED HIM`) : ''}
    </div>` : '';
  const winLineup = wl ? `<div class="wlr-sub"><span>WINNING LINE-UP</span><b>${W.fp.toFixed(1)} FP/G</b></div>` + wlcCardsGridHtml(W.id, D.wk, false) : '';
  return `${row1.replace('__WINLINEUP__', winLineup)}
    ${row3}
    ${D.best ? head('OPTIMAL LINE-UP', `${D.best.sum.toFixed(1)} FP/G · $${WLC_SALARY_CAP} CAP`, '#b36bff') + wlcResultCardsHtml([...D.best.list].sort((a,b)=>b.salary-a.salary)) + '<div class="wlr-note">The best 5 anyone could have picked under the cap this week.</div>' : ''}
    ${head('FINAL STANDINGS', 'FP/G · PTS EARNED', '#4adfff')}
    <div class="card" style="padding:0;overflow:hidden;margin:0">${D.scores.map(x=>{ const pts = D.scores.filter(y=>y.fp<x.fp).length + (D.winners.includes(x) ? WLC_WIN_BONUS : 0);
      return `<div class="wlr-row${D.winners.includes(x)?' w':''}"><span class="wlr-rk">${ordinal(1+D.scores.filter(y=>y.fp>x.fp).length)}</span>${avatarEl(x.m.display_name, x.m.color||'#4a9eff', 22, 7, x.m.icon||null, x.m.photo||null)}<span class="wlr-nm">${escHtmlBB(x.m.display_name)}</span><span class="wlr-fp">${x.fp.toFixed(1)}</span><span class="wlr-pts${pts?'':' z'}">+${pts}<small> PTS</small></span></div>`; }).join('')}</div>
    <div class="wlr-note">1 pt for every line-up you beat · +${WLC_WIN_BONUS} for the win</div>`;
}
function showWeekResults(runId, idx, onClose, opts={}){
  const run = RUNS.find(x=>x.id===runId);
  const {week, r, team, player, pickups, letdown, surprise, mgr} = weekResultsData(runId, idx);
  // The Line-up Challenge week that matches this fantasy week (preview: falls back to this week so far)
  const keyOf = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  let wlcWk = keyOf(r.mon), wlcD = wlcResultsData(wlcWk), wlcSoFar = false;
  if(!wlcD && opts.preview){ wlcWk = wlcWeekKey(); wlcD = wlcResultsData(wlcWk); wlcSoFar = !!wlcD; }
  const fmt = d => d.toLocaleDateString('en-US',{month:'short',day:'numeric'}).toUpperCase();
  document.getElementById('week-results-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'week-results-modal'; m.className = 'top-sheet-overlay';
  const port = pl => portraitUrl(pl.team, pl.name);
  const award = (title, color, art, name, sub, fp, wide) => `<div class="wr-award${wide?' wide':''}" style="--ac:${color}">
      <div class="wr-award-title">${title}</div>
      <div class="wr-award-art">${art}</div>
      <div class="wr-award-name">${name}</div>
      <div class="wr-award-sub">${sub}</div>
      <div class="wr-award-fp">${fpT(fp)}<span> FP</span></div>
    </div>`;
  // Season average vs. this week, for the Letdown / Surprise cards
  const swing = (title, color, x) => `<div class="wr-award wr-swing" style="--ac:${color}">
      <div class="wr-award-title">${title}</div>
      <div class="wr-award-art" onclick="${pcardOnclick(x.p.name)}"><img src="${port(x.p)}" onerror="this.style.visibility='hidden'"></div>
      <div class="wr-award-name">${x.p.name}</div>
      <div class="wr-award-sub">${x.m ? escHtmlBB(teamLabel(x.m)) : 'FREE AGENT'}</div>
      <div class="wr-swing-nums"><span>SEASON<b>${x.sAvg.toFixed(1)}</b></span><i>→</i><span>WEEK<b>${x.wAvg.toFixed(1)}</b></span></div>
      <div class="wr-award-fp">${x.diff>0?'+':''}${x.diff.toFixed(1)}<span> FP/G</span></div>
    </div>`;
  m.innerHTML = `<div class="top-sheet">
    <div class="top-sheet-body" style="padding-top:16px">
      <div class="wr-head">
        <div class="wr-trophy">🏆</div>
        <div class="wr-title">WEEK ${idx+1} RESULTS</div>
        <div class="wr-sub">${(run?.name||'').toUpperCase()} RUN · ${fmt(r.mon)} – ${fmt(r.sun)}</div>
        ${opts.preview ? '<div class="wr-sub" style="color:#ffd93d;margin-top:6px">🧪 PREVIEW · ONLY YOU SEE THIS</div>' : ''}
      </div>
      ${wlcD ? `<div class="wr-tabs" role="tablist"><button type="button" class="on" data-wrt="fan">⚔️ FANTASY</button><button type="button" data-wrt="wlc">🔮 LINE-UP CHALLENGE</button></div>` : ''}
      <div data-wrp="wlc" hidden>
        <div class="wr-sub" style="text-align:center;margin:-2px 0 10px;color:#ffd93d">${wlcD ? escHtmlBB(wlcThemeName(wlcD.week, wlcWk).toUpperCase()) : ''}${wlcSoFar ? ' · THIS WEEK SO FAR' : ''}</div>
        ${wlcD ? wlcResultsHtml(wlcD) : ''}
      </div>
      <div data-wrp="fan">
      <div class="wr-awards">
        ${team ? award('TEAM OF THE WEEK', '#ffd93d', avatarEl(team.m.display_name, team.m.color||'#4a9eff', 72, 20, team.m.icon||null, team.m.photo||null), teamLabel(team.m), team.m.display_name, team.fp) : ''}
        ${player ? award('PLAYER OF THE WEEK', '#39ff6a', `<img src="${port(player.p)}" onerror="this.style.visibility='hidden'">`, player.p.name, teamLabel(player.m), player.fp) : ''}
      </div>
      <div class="section-label" style="padding:16px 0 6px">FINAL SCORES</div>
      <div class="card" style="padding:0;overflow:hidden;margin:0">
        ${week.map(mu=>{ const h=mgr(mu.home), a=mgr(mu.away); const hw=mu.winner===mu.home, aw=mu.winner===mu.away;
          return `<div class="wr-row" onclick="showMatchupDetail('${mu.home}','${mu.away}',${runId},${idx})">
            <span class="wr-team${hw?' w':''}">${teamLabel(h)}</span>
            <span class="wr-score${hw?' w':''}">${fpT(mu.homeFP)}</span>
            <span class="wr-dash">–</span>
            <span class="wr-score${aw?' w':''}">${fpT(mu.awayFP)}</span>
            <span class="wr-team r${aw?' w':''}">${teamLabel(a)}</span>
          </div>`; }).join('')}
      </div>
      <div style="font-family:var(--pixel);font-size:4.5px;color:var(--text3);margin-top:8px;text-align:center">TAP A MATCH-UP FOR ITS BOX SCORE</div>
      ${letdown || surprise ? `<div class="wr-awards" style="margin-top:16px">
        ${letdown ? swing('BIGGEST LETDOWN', '#ff5c6c', letdown) : ''}
        ${surprise ? swing('MISSED OPPORTUNITY', '#39ff6a', surprise) : ''}
      </div>` : ''}
      ${pickups.length ? `<div class="wr-rowhead" style="--ac:#4adfff">${pickups.length>1?'BEST PICK-UPS':'BEST PICK-UP'}</div>
      <div class="wr-awards">${pickups.map((x,i)=>award(`#${i+1} PICK-UP`, '#4adfff', `<img src="${port(x.p)}" onerror="this.style.visibility='hidden'">`, x.p.name, `ADDED BY ${escHtmlBB(teamLabel(x.m)).toUpperCase()}`, x.fp, pickups.length===1)).join('')}</div>` : ''}
      </div>
    </div>
    <div class="top-sheet-actions"><button class="btn btn-primary btn-full" id="wr-continue">CONTINUE ▶</button></div>
  </div>`;
  m.querySelectorAll('[data-wrt]').forEach(b=>b.onclick = ()=>{
    m.querySelectorAll('[data-wrt]').forEach(x=>x.classList.toggle('on', x===b));
    m.querySelectorAll('[data-wrp]').forEach(p=>p.hidden = p.dataset.wrp!==b.dataset.wrt);
    m.querySelector('.top-sheet-body').scrollTop = 0;
  });
  document.body.appendChild(m);
  document.getElementById('wr-continue').onclick = () => { m.remove(); onClose && onClose(); };
}
// Commissioner: open the Results screen for the latest finished week without marking it seen
function previewWeekResults(){
  const w = latestFinishedWeek(); if(!w){ toast('No finished week yet'); return; }
  if(typeof closeAdminPanel==='function') closeAdminPanel();
  showWeekResults(w.runId, w.idx, null, {preview:true});
}
// Show the newest finished week's results once per manager
let _weekResultsShowing = false;
async function maybeShowWeekResults(){
  const mid = getMyId(); if(!mid || _weekResultsShowing || !leagueState) return;
  const w = latestFinishedWeek(); if(!w) return;
  const key = `${w.runId}-${w.idx}`;
  if(((leagueState.resultsSeen||{})[mid]) === key) return;
  _weekResultsShowing = true;
  showWeekResults(w.runId, w.idx, async ()=>{
    _weekResultsShowing = false;
    if(!leagueState.resultsSeen) leagueState.resultsSeen = {};
    leagueState.resultsSeen[mid] = key;
    await saveLeagueState();
  });
}

// Season FP for a run: finished weeks' recorded totals + this week so far
function seasonFP(mid, runId){
  fillMatchupResults();
  let t=0;
  for(const week of ((leagueState.schedule||{})[runId]||[])) for(const mu of week){
    if(mu.winner===undefined) continue;
    if(String(mu.home)===String(mid)) t+=mu.homeFP||0; else if(String(mu.away)===String(mid)) t+=mu.awayFP||0;
  }
  const cur=getCurrentWeekIndex(runId), wkCount=((leagueState.schedule||{})[runId]||[]).length;
  if(cur>=0 && cur<wkCount) t+=managerFP(mid);
  return +t.toFixed(1);
}

function showUserProfile(mid, tab='profile'){
  const m = (leagueState.managers||[]).find(x=>String(x.id)===String(mid));
  if(!m) return;
  document.getElementById('user-profile-modal')?.remove();

  const st = fantasyStandings(currentRun);
  const idx = st.findIndex(x=>String(x.id)===String(m.id));
  const me = st[idx] || {wins:0, losses:0, ties:0, fp:seasonFP(m.id, currentRun), weekFp:managerFP(m.id)};
  const record = `${me.wins}-${me.losses}${me.ties?'-'+me.ties:''}`;
  const run = RUNS.find(r=>r.id===currentRun);
  const wlc = (leagueState.wlc?.standings||{})[m.id] || {wins:0,totalFP:0};
  const ds = (leagueState.duelStreaks||{})[m.id] || (leagueState.duelStreaks||{})[String(m.id)] || {};
  const longest = ds.longest || ds.streak || 0;
  const curStreak = liveDuelStreak(ds);
  // Current Weekly Challenge FP: only visible once picks are locked (or for yourself)
  const wk = wlcWeekKey(), wweek = wlcVisibleWeek(wk);
  const isMe = String(m.id)===String(getMyId());
  const wl = ((leagueState.wlc?.lineups||{})[wk]||{})[m.id];
  const wlcCur = (!wweek || wweek.testers) ? 'No active week' : !wl ? 'No lineup' : (!isMe && !isWlcLocked(wk)) ? 'Hidden until lock' : computeWlcFP(wl.picks, wl.swaps, wk).toFixed(1)+' FP';
  const days = n => `${n} day${n===1?'':'s'}`;

  const tabBtn = (id, label) => `<button onclick="showUserProfile('${m.id}','${id}')" style="flex:1;padding:8px 0;font-family:var(--pixel);font-size:5.5px;border:none;cursor:pointer;border-bottom:2px solid ${tab===id?'var(--accent1)':'transparent'};background:transparent;color:${tab===id?'var(--accent1)':'var(--text3)'}">${label}</button>`;
  const statusTag = {
    active:'<span style="color:var(--accent2)">ACTIVE</span>',
    bench:'<span style="color:var(--accent4)">BENCH</span>',
    ir:'<span style="color:#805ad5">IR</span>',
    dropped:'<span style="color:var(--text3)">DROPPED</span>',
  };
  const section = (title, rows) => `
    <div class="section-label" style="padding:14px 0 6px">${title}</div>
    <div class="card" style="padding:0;overflow:hidden;margin:0">
      ${rows.map(([l,v],i)=>`<div class="settings-row" style="padding:10px 14px;${i===rows.length-1?'border-bottom:none':''}"><span class="label">${l}</span><span class="value">${v}</span></div>`).join('')}
    </div>`;

  const profileTabHtml = () => `
    ${section('FANTASY STANDINGS', [
      ['Record', record],
      ['Standing', idx>=0 ? `${ordinal(idx+1)} of ${st.length}${run?' · '+run.name+' Run':''}` : '—'],
      ['Current Week FP', fpT(me.weekFp)+' FP'],
      [`Total ${run?.name||'Run'} FP`, fpT(me.fp)+' FP'],
    ])}
    ${section('WEEKLY LINE-UP CHALLENGE STATS', [
      ['Current Challenge FP', wlcCur],
      ['Total Wins', `${wlc.wins||0} win${wlc.wins===1?'':'s'}`],
      ['Total FP', fpT(wlc.totalFP)+' FP'],
    ])}
    ${section('DAILY DUEL STATS', [
      ['Current Streak', days(curStreak)],
      ['Longest Streak', days(longest)],
    ])}`;

  const rosterTabHtml = () => {
    const rows = teamWeekRows(m.id);
    return `
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:12px 0 10px;border-bottom:2px solid var(--border);margin-bottom:2px">
      <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">WEEK OF ${getWeekLabel().toUpperCase()}</span>
      <span style="font-family:var(--pixel);font-size:10px;color:var(--accent2)">${fpT(managerFP(m.id))}<span style="font-size:5px;color:var(--text3)"> FP TOTAL</span></span>
    </div>
    ${rows.length ? fpColsHead('THIS WEEK') : ''}
    ${rows.length ? rows.map(r=>`
    <div onclick="showPlayerCard(${JSON.stringify(r.p.name).replace(/"/g,'&quot;')})" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);cursor:pointer">
      <div style="min-width:0">
        <div style="font-family:var(--pixel);font-size:6.5px;color:var(--text1)">${r.p.name}${injuryBadgeHtml(r.p.name)}</div>
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">${r.p.pos} · ${r.p.team} · ${statusTag[r.status]}</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;white-space:nowrap">
        ${r.isLive?'<span class="live-badge" style="font-size:4px;padding:1px 4px">LIVE</span>':''}
        ${fpColsHtml(r.fp, r.gp)}
      </div>
    </div>`).join('') : '<div style="text-align:center;padding:24px 0;font-family:var(--pixel);font-size:5.5px;color:var(--text3)">NO ROSTER YET</div>'}
    <div style="font-family:var(--pixel);font-size:4.5px;color:var(--text3);line-height:1.8;margin-top:10px">FP shown is what each player has earned for this team this week while Active.</div>`;
  };

  const modal = document.createElement('div');
  modal.id = 'user-profile-modal';
  modal.className = 'top-sheet-overlay';
  modal.onclick = e => { if(e.target===modal) modal.remove(); };
  modal.innerHTML = `
  <div class="top-sheet">
    <div style="position:relative;background:var(--bg3);margin:12px 16px 0;border-radius:12px;padding:20px 0 14px;display:flex;flex-direction:column;align-items:center;gap:10px;flex-shrink:0">
      ${avatarEl(m.display_name, m.color||'#4a9eff', 120, 32, m.icon||null, m.photo||null)}
      <div style="text-align:center">
        <div style="font-family:var(--pixel);font-size:9px;color:var(--text1)">${m.team_name||m.display_name}</div>
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin-top:5px">${m.display_name}</div>
      </div>
      ${bbIsComm() ? `<button type="button" onclick="document.getElementById('user-profile-modal').remove();openAvatarEditor('${m.id}')" style="font-family:var(--pixel);font-size:5.5px;padding:6px 10px;border-radius:5px;border:1px solid var(--accent3);background:transparent;color:var(--accent3);cursor:pointer">🎨 SET BALLER</button>` : ''}
      <button onclick="document.getElementById('user-profile-modal').remove()" style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.2);border-radius:50%;width:28px;height:28px;color:#fff;font-size:14px;display:flex;align-items:center;justify-content:center;cursor:pointer">✕</button>
    </div>
    <div style="display:flex;border-bottom:1px solid var(--border);margin:8px 16px 0;flex-shrink:0">
      ${tabBtn('profile','USER PROFILE')}
      ${tabBtn('roster','FANTASY ROSTER')}
    </div>
    <div class="top-sheet-body">
      ${tab==='roster' ? rosterTabHtml() : profileTabHtml()}
    </div>
  </div>`;
  document.body.appendChild(modal);
}

// ── THIS WEEK'S NBA SCHEDULE (BDL /games, Mon–Sun) ──────────────────────────
// WEEK_GAMES: {YYYYMMDD: [{home, away, time}]} — used for upcoming-game rows.
let WEEK_GAMES = {};
let _weekGamesFor = null;
const _weekGamesTries = {};
async function loadWeekGames(){
  const ws = currentWeekStart(), key = ymd(ws);
  if(_weekGamesFor === key && Object.keys(WEEK_GAMES).length) return;
  const dates = [...Array(7)].map((_,i)=>{ const d=new Date(ws); d.setDate(ws.getDate()+i);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; });
  try{
    const rows = await bdlFetchAll('/games', {'dates[]': dates}).catch(()=>[]);
    const map = {};
    for(const g of rows||[]){
      const dk = String(g.date||'').slice(0,10).replace(/-/g,'');
      const iso = g.datetime || (/^\d{4}-\d{2}-\d{2}T/.test(g.status||'') ? g.status : null);
      const time = iso ? new Date(iso).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) : '';
      (map[dk] ||= []).push({home:g.home_team?.abbreviation, away:g.visitor_team?.abbreviation, time});
    }
    /* Dec 16: BDL is rate-limited while the app boots (season stats page through it at the same time), so it often
       answers with part of the week or nothing. Fill every day it left out from ESPN's scoreboard for that date,
       and keep the finished week in this browser so a reload never starts from empty again. */
    try{ const kept = JSON.parse(localStorage.getItem('weekGames:'+key)||'null'); if(kept) for(const [d,g] of Object.entries(kept)) if(!map[d]) map[d]=g; }catch(e){}
    const gaps = dates.map(d=>d.replace(/-/g,'')).filter(d=>!map[d]);
    await Promise.all(gaps.map(async d=>{ try{
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?seasontype=2&dates=${d}`); const js = await r.json();
      const ab = t => { const a=(t?.team?.abbreviation||'').toUpperCase(); return LOGO_ALIAS[a]||a; };
      const list = (js?.events||[]).map(e=>{ const c=e.competitions?.[0]?.competitors||[], h=c.find(x=>x.homeAway==='home'), a=c.find(x=>x.homeAway==='away');
        const time = e.date ? new Date(e.date).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) : '';
        return {home:ab(h), away:ab(a), time}; }).filter(g=>g.home&&g.away);
      if(list.length) map[d] = list; }catch(e){} }));
    if(!Object.keys(map).length){ setTimeout(loadWeekGames, 2*60*1000); return; }   // BDL hiccup: try again soon, not in an hour
    try{ localStorage.setItem('weekGames:'+key, JSON.stringify(map)); }catch(e){}
    WEEK_GAMES = map;
    // Dec 14: BDL sometimes answers with only part of the week (e.g. today and nothing after), which then
    // stuck for the whole session. Only lock the week in once every day left in it has games (or after a
    // few tries, for real off days like Christmas Eve); until then keep what we have and ask again shortly.
    const today = ymd(new Date()).replace(/-/g,'');
    const missing = dates.map(d=>d.replace(/-/g,'')).filter(d => d > today && !map[d]);
    if(missing.length && (_weekGamesTries[key] = (_weekGamesTries[key]||0) + 1) <= 6){
      console.warn('[loadWeekGames] no games yet for', missing.join(','), '· retrying');
      _weekGamesFor = null; setTimeout(loadWeekGames, 3*60*1000);
    } else _weekGamesFor = key;
  }catch(e){ console.warn('[loadWeekGames]', e); }
}
// This week's games for an NBA team: [{date, opp, isHome, time}]
function teamWeekGames(team){
  const out=[];
  for(const [d,games] of Object.entries(WEEK_GAMES)){
    for(const g of games){
      if(g.home===team) out.push({date:d, opp:g.away, isHome:true, time:g.time});
      else if(g.away===team) out.push({date:d, opp:g.home, isHome:false, time:g.time});
    }
  }
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}

// Which fantasy team rosters a player (incl. IR), or null
function rosterOwnerOf(pid){
  if(pid==null) return null;
  return (leagueState.managers||[]).find(m=>
    ((leagueState.rosters||{})[m.id]||[]).map(String).includes(String(pid)) ||
    String((leagueState.ir||{})[m.id]??'')===String(pid)) || null;
}

// opts.actions: [{label, js, kind:'primary'|'danger'|'secondary'}] → button bar
// at the bottom (used by the Weekly Challenge Add/Drop prompt). Kept across tab switches.
let playerCardOpts = {};
// ‹ › on the player card step through the list the card was opened from
// (roster, waivers, box score…): every player link in the same list, in order.
let pcardList = null;
function _pcardNamesNear(el){
  const re = /showPlayerCard\(("(?:[^"\\]|\\.)*")/;
  for(let n = el; n && n !== document.body; n = n.parentElement){
    // A list can name its own players (the Challenge pool), so ‹ › never wander off to other screens
    if(n.dataset?.pcards){ try{ const own = JSON.parse(n.dataset.pcards); if(own.length >= 2) return own; }catch(e){} }
    const links = [...n.querySelectorAll('[onclick*="showPlayerCard("]')];
    if(links.length >= 2){
      const names = [];
      for(const a of links){ const m = (a.getAttribute('onclick')||'').match(re); if(m){ try{ const nm = JSON.parse(m[1]); if(!names.includes(nm)) names.push(nm); }catch(e){} } }
      if(names.length >= 2) return names;
    }
  }
  return null;
}
function pcardNav(dir){
  if(!pcardList || !openPlayerCardName) return;
  const i = pcardList.indexOf(openPlayerCardName);
  const next = pcardList[(i + dir + pcardList.length) % pcardList.length];
  const tab = document.getElementById('pcard-tab-profile')?.style.color==='var(--accent1)' ? 'profile' : 'stats';
  showPlayerCard(next, tab);
}
function showPlayerCard(playerName, initialTab, opts) {
  const ev = window.event;
  if(ev && ev.type==='click' && ev.target && !ev.target.closest?.('#player-card-modal')){
    const names = _pcardNamesNear(ev.target);
    pcardList = names && names.includes(playerName) ? names : null;
  }
  if(opts !== undefined) playerCardOpts = {name:playerName, ...opts};
  else if(playerCardOpts.name !== playerName) playerCardOpts = {};
  const actions = playerCardOpts.actions || [];
  // Remove the old card first: its remove() clears openPlayerCardName when it matches,
  // which broke the ‹ › arrows whenever the same card was redrawn (OPP column, live refresh)
  document.getElementById('player-card-modal')?.remove();
  openPlayerCardName = playerName;

  // PLAYERS is BDL-driven (current-season teams/positions). Use it as primary source.
  const pArr  = PLAYERS.find(pl=>pl.name===playerName) || PLAYERS.find(pl=>normName(pl.name)===normName(playerName));
  const pDb   = PLAYERS_DB.find(pl=>pl.n===playerName) || PLAYERS_DB.find(pl=>normName(pl.n)===normName(playerName));
  const pLeague = (leagueState.players||[]).find(pl=>pl.name===playerName);
  const p = pArr || pDb || pLeague;
  const info = PLAYER_INFO[playerName] || PLAYER_INFO[pArr?.name] || {};
  const fpVal = seasonFpPG(playerName, null) ?? pDb?.fpPG ?? (p ? estimateFpPG(p) : null);
  const teamAbbr = pArr?.team || pDb?.t || pLeague?.team || '';
  const teamFull = NBA_TEAMS[teamAbbr] || teamAbbr;
  const portraitName = pArr?.name || playerName;
  const portrait = teamAbbr
    ? portraitUrl(teamAbbr, portraitName)
    : (playerPortraits[portraitName] || '');
  const pid = p?.id ?? p?.pid;
  const owner = rosterOwnerOf(pid);
  const ownerLine = owner ? `${owner.team_name||owner.display_name} (${owner.display_name})` : 'Unrostered';

  // Saved games, one per date; today's live line if not saved yet
  const byDate = {};
  if(pid!=null) for(const st of Object.values(leagueState.playerStats||{})){
    if(String(st.pid)===String(pid) && !byDate[String(st.date)]) byDate[String(st.date)] = st;
  }
  const todayKey2 = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
  const liveStat = pid!=null ? livePlayerStats[pid] : null;
  if(liveStat && (liveStat.live || String(liveStat.dateStr)===todayKey2) && !byDate[todayKey2] && !liveAlreadySaved(pid, liveStat)){
    byDate[todayKey2] = {...liveStat, date:todayKey2, _live:!!liveStat.live};
  }
  // This matchup week (Mon–Sun): played games + placeholders for the rest
  const wsKey = ymd(currentWeekStart());
  const weKey = ymd(new Date(currentWeekStart().getTime()+6*86400000));
  const sched = teamWeekGames(teamAbbr).filter(g=>g.date>=wsKey && g.date<=weKey);   // this week only (WEEK_GAMES may still hold last week on Monday)
  const weekRows = sched.map(g=>({...(byDate[g.date]||{}), date:g.date, _sched:g, _pending:!byDate[g.date]}));
  for(const d of Object.keys(byDate)) if(d>=wsKey && !sched.some(g=>g.date===d)) weekRows.push({...byDate[d]});
  // One list, latest date on top: games still to come first, then what's been played, going back
  weekRows.sort((a,b)=> String(b.date).localeCompare(String(a.date)));
  const earlier = Object.values(byDate).filter(g=>String(g.date)<wsKey).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const hasGames = weekRows.length + earlier.length > 0;
  const activeTab = initialTab || (hasGames ? 'stats' : 'profile');

  const profileRow = (label, val) => val ? `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
    <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);text-transform:uppercase;letter-spacing:.05em">${label}</span>
    <span style="font-family:var(--pixel);font-size:7px;color:var(--text1)">${val}</span>
  </div>` : '';

  const fmtD = d => statDateObj(d).toLocaleDateString('en-US',{month:'short',day:'2-digit'}).toUpperCase();
  const td = (v, color) => `<td style="padding:6px 1px;text-align:center;color:${color||'var(--text1)'}">${v}</td>`;
  // Opponent for a row: this week's schedule, else the team's ESPN results (loaded on demand)
  const needSched = new Set();
  const oppOf = g => {
    if(g._sched) return (g._sched.isHome?'vs. ':'@ ')+g._sched.opp;
    const t = String(g.team || teamAbbr); if(!t) return '—';
    const sd = _teamSchedCache[t]?._val;
    if(!sd){
      if(_teamSchedCache[t] || !_oppSchedTried.has(t)){ needSched.add(t); return `<span data-opp-team="${t}" data-opp-date="${g.date}">…</span>`; }
      return '—';
    }
    return oppFromSched(sd, g.date);
  };
  const gameRow = (g, i) => {
    const pending = g._pending && !g._live;
    const past = String(g.date) < todayKey2;
    const sub = g._sched && pending && !past && g._sched.time ? `<div style="font-size:4.5px;color:var(--text3);margin-top:2px">${g._sched.time}</div>` : '';
    const dateCell = `<td style="padding:6px 2px;color:${g._live?'#f6ad55':'var(--text2)'};white-space:nowrap">${fmtD(g.date)}${g._live?' (LIVE)':''}${sub}</td>`
      + `<td style="padding:6px 3px;color:var(--text2);white-space:nowrap">${oppOf(g)}</td>`;
    if(pending){
      const label = past ? 'DNP' : '—';
      return `<tr style="background:${i%2===0?'transparent':'rgba(255,255,255,0.02)'};opacity:.6">${dateCell}${[...Array(10)].map(()=>td(label,'var(--text3)')).join('')}<td style="padding:6px 4px;text-align:right;color:var(--text3)">${label}</td></tr>`;
    }
    const neg = 'var(--accent4)';
    return `<tr style="background:${g._live?'rgba(246,173,85,0.08)':i%2===0?'transparent':'rgba(255,255,255,0.02)'}">${dateCell}
      ${td(g.pts??'—')}${td(g.reb??'—')}${td(g.ast??'—')}${td(g.stl??'—')}${td(g.blk??'—')}
      ${td((g.fga!=null&&g.fgm!=null)?g.fga-g.fgm:'—',neg)}${td((g.fta!=null&&g.ftm!=null)?g.fta-g.ftm:'—',neg)}${td(g.to??'—',neg)}${td(g.flagrant??0,neg)}${td(g.technical??0,neg)}
      <td style="padding:6px 4px;text-align:right;color:var(--accent3);font-size:7px">${typeof g.fp==='number'?fpT(g.fp):'—'}</td></tr>`;
  };
  const th = (t, title) => `<th style="padding:6px 1px;color:var(--text3);font-weight:normal"${title?` title="${title}"`:''}>${t}</th>`;
  const sectionRow = t => `<tr><td colspan="13" style="padding:8px 4px 4px;color:var(--accent1);font-size:5px;letter-spacing:.08em">${t}</td></tr>`;
  const statsTabHtml = hasGames ? `
    <div style="overflow-x:auto;-webkit-overflow-scrolling:touch">
      <table style="width:100%;border-collapse:collapse;font-family:var(--pixel);font-size:5px">
        <thead><tr style="background:var(--bg3)">
          <th style="text-align:left;padding:6px 2px;color:var(--text3);font-weight:normal;white-space:nowrap">DATE</th>
          <th style="text-align:left;padding:6px 3px;color:var(--text3);font-weight:normal">OPP</th>
          ${th('PTS')}${th('REB')}${th('AST')}${th('STL')}${th('BLK')}${th('MFG','Missed field goals')}${th('MFT','Missed free throws')}${th('TO')}${th('FLG','Flagrant fouls')}${th('TECH','Technical fouls')}
          <th style="padding:6px 4px;color:var(--accent3);font-weight:normal">FP</th>
        </tr></thead>
        <tbody>
          ${weekRows.length ? sectionRow(`<span style="color:#ffd93d">CURRENT MATCH-UP</span> <span style="color:#fff">WEEK · ${getWeekLabel().toUpperCase()}</span>`) + weekRows.map(gameRow).join('') : ''}
          ${earlier.length ? sectionRow('PREVIOUS') + earlier.map(gameRow).join('') : ''}
        </tbody>
      </table>
    </div>` : `<div style="text-align:center;padding:24px 0 8px;font-family:var(--pixel);font-size:5.5px;color:var(--text3)">NO GAMES PLAYED YET</div>`;

  const profileTabHtml = `
    ${fpVal ? `<div style="text-align:center;padding:12px 0 8px">
      <div style="font-family:var(--pixel);font-size:22px;color:var(--accent3)">${typeof fpVal==='number'?fpVal.toFixed(1):fpVal}</div>
      <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">ACTUAL FP/GAME</div>
    </div>` : ''}
    ${profileRow('Fantasy Team', ownerLine)}
    ${profileRow('Height', info.ht)}
    ${profileRow('Weight', info.wt ? info.wt + ' lbs' : null)}
    ${profileRow('Age', info.age)}
    ${profileRow('NBA Experience', info.yrs !== undefined && info.yrs !== null ? info.yrs + (info.yrs===1?' year':' years') : null)}
    ${profileRow('College / Pre-Draft', info.college)}
    ${profileRow('Draft', info.draft)}
    ${profileRow('Nationality', info.nat)}`;

  const modal = document.createElement('div');
  modal.id = 'player-card-modal';
  modal.className = 'top-sheet-overlay';
  modal.onclick = e => { if(e.target===modal) modal.remove(); };

  const jsName = playerName.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  const tabBtn = (id, label) => `<button id="pcard-tab-${id}" onclick="showPlayerCard('${jsName}','${id}')" style="flex:1;padding:8px 0;font-family:var(--pixel);font-size:5.5px;border:none;cursor:pointer;border-bottom:2px solid ${activeTab===id?'var(--accent1)':'transparent'};background:transparent;color:${activeTab===id?'var(--accent1)':'var(--text3)'}">${label}</button>`;
  const initials2 = (playerName||'?').split(' ').map(w=>w[0]).join('').slice(0,2);
  const btnStyle = k => k==='primary' ? 'background:var(--accent2);color:#000;border:1px solid var(--accent2)'
    : k==='danger' ? 'background:rgba(255,217,61,0.15);color:#ffd93d;border:1px solid #ffd93d'
    : 'background:var(--bg3);color:var(--text2);border:1px solid var(--border)';

  modal.innerHTML = `
  <div class="top-sheet">
    <div class="player-card-portrait">
      <div style="position:absolute;inset:0;pointer-events:none;z-index:2;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,.18) 2px,rgba(0,0,0,.18) 4px);mix-blend-mode:multiply"></div>
      ${portrait
        ? `<img src="${portrait}" onerror="this.nextElementSibling.style.display='flex';this.remove()"><div class="card-initials" style="display:none">${initials2}</div>`
        : `<div class="card-initials" style="display:flex">${initials2}</div>`}
      <div style="position:absolute;bottom:0;left:0;right:0;z-index:3;padding:10px 14px;background:linear-gradient(transparent,rgba(0,0,0,.88))">
        <div style="font-family:var(--pixel);font-size:9px;color:#fff">${playerName}${injuryBadgeHtml(pArr?.name||playerName)}</div>
        <div style="font-family:var(--pixel);font-size:6px;color:rgba(255,255,255,.75);margin-top:4px">${info.pos||pArr?.pos||''} · ${teamFull}${teamAbbr?' ('+teamAbbr+')':''}</div>
        <div style="font-family:var(--pixel);font-size:6px;color:${owner?'#ffd93d':'rgba(255,255,255,.55)'};margin-top:4px">${ownerLine}</div>
      </div>
      ${pcardList && pcardList.length>1 && pcardList.includes(playerName) ? `<button class="pcard-nav l" onclick="event.stopPropagation();pcardNav(-1)" aria-label="Previous player">‹</button><button class="pcard-nav r" onclick="event.stopPropagation();pcardNav(1)" aria-label="Next player">›</button>
      <div class="pcard-count">${pcardList.indexOf(playerName)+1} / ${pcardList.length}</div>` : ''}
      <button onclick="document.getElementById('player-card-modal').remove()" style="position:absolute;top:10px;right:10px;z-index:4;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.2);border-radius:50%;width:28px;height:28px;color:#fff;font-size:14px;display:flex;align-items:center;justify-content:center;cursor:pointer">✕</button>
    </div>
    <div style="display:flex;border-bottom:1px solid var(--border);margin:8px 16px 0;flex-shrink:0">
      ${tabBtn('stats','PLAYER STATISTICS')}
      ${tabBtn('profile','PLAYER PROFILE')}
    </div>
    <div class="top-sheet-body">
      ${activeTab==='stats' ? statsTabHtml : profileTabHtml}
    </div>
    ${actions.length ? `<div class="top-sheet-actions">
      ${actions.map(a=>`<button class="btn" style="flex:1;font-size:7px;${btnStyle(a.kind)}" onclick="${a.js}">${a.label}</button>`).join('')}
    </div>` : ''}
  </div>`;

  const origRemove = modal.remove.bind(modal);
  modal.remove = ()=>{ if(openPlayerCardName===playerName) openPlayerCardName=null; origRemove(); };
  document.body.appendChild(modal);
  // This week's schedule not loaded yet (just opened the site, or a new week began):
  // load it, then redraw so the remaining games show as rows
  if(_weekGamesFor !== ymd(currentWeekStart()) && !_pcardWeekRetry.has(playerName)){
    _pcardWeekRetry.add(playerName);
    loadWeekGames().then(()=>{ if(openPlayerCardName===playerName && _weekGamesFor===ymd(currentWeekStart())) showPlayerCard(playerName, activeTab); });
  }
  // Older games need the team's schedule for the OPP column: fetch, then redraw this card
  // Fill those cells in place when the schedule arrives (no redraw, so taps aren't lost)
  if(activeTab==='stats' && needSched.size){
    for(const t of needSched){
      _oppSchedTried.add(t);
      Promise.resolve(getTeamSchedule(t)).then(sd=>{
        if(!document.body.contains(modal)) return;
        modal.querySelectorAll(`[data-opp-team="${t}"]`).forEach(c=>{ c.textContent = sd ? oppFromSched(sd, c.dataset.oppDate) : '—'; });
      }).catch(()=>{});
    }
  }
}
const _oppSchedTried = new Set(), _pcardWeekRetry = new Set();
function oppFromSched(sd, date){
  const m = sd?.games?.find(x => new Date(x.date).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'')===String(date));
  return m ? (m.home?'vs. ':'@ ')+m.opp : '—';
}

// ── ESPN TEAM ID MAP ─────────────────────────────────────────────────────────
const ESPN_TO_ABBR = {
  ATL:'ATL',BOS:'BOS',BKN:'BKN',BRK:'BKN',CHA:'CHA',CHI:'CHI',CLE:'CLE',
  DAL:'DAL',DEN:'DEN',DET:'DET',GS:'GSW',GSW:'GSW',HOU:'HOU',IND:'IND',
  LAC:'LAC',LAL:'LAL',MEM:'MEM',MIA:'MIA',MIL:'MIL',MIN:'MIN',NO:'NOP',
  NOP:'NOP',NY:'NYK',NYK:'NYK',OKC:'OKC',ORL:'ORL',PHI:'PHI',PHX:'PHX',
  PHX:'PHX',POR:'POR',SAC:'SAC',SA:'SAS',SAS:'SAS',TOR:'TOR',UTA:'UTA',
  UTAH:'UTA',WAS:'WAS',WSH:'WAS',
};
function espnToAbbr(s){ return ESPN_TO_ABBR[s] || s; }
const ABBR_TO_ESPN_SLUG = {NYK:'ny', GSW:'gs', SAS:'sa', NOP:'no', UTA:'utah', WAS:'wsh'};

// Team schedule + record from ESPN, cached per session: {record, games:[{date, opp, home, my, their, won}]}
const _teamSchedCache = {};
function getTeamSchedule(abbr){
  if(_teamSchedCache[abbr]) return _teamSchedCache[abbr];
  const slug = ABBR_TO_ESPN_SLUG[abbr] || abbr.toLowerCase();
  _teamSchedCache[abbr] = fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${slug}/schedule`)
    .then(r=>r.ok?r.json():null).then(j=>{
      if(!j) return null;
      const games = (j.events||[]).filter(e=>e.competitions?.[0]?.status?.type?.completed).map(e=>{
        const cs = e.competitions[0].competitors||[];
        const me = cs.find(c=>espnToAbbr((c.team?.abbreviation||'').toUpperCase())===abbr), op = cs.find(c=>c!==me);
        if(!me || !op) return null;
        const sc = c => +(c.score?.displayValue ?? c.score?.value ?? c.score ?? 0);
        return {date:e.date, opp:espnToAbbr((op.team?.abbreviation||'').toUpperCase()), home:me.homeAway==='home', my:sc(me), their:sc(op), won:!!me.winner};
      }).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date));
      const w = games.filter(g=>g.won).length;
      const out = {record: j.team?.recordSummary || `${w}-${games.length-w}`, games};
      if(_teamSchedCache[abbr]) _teamSchedCache[abbr]._val = out;
      return out;
    }).catch(()=>{ delete _teamSchedCache[abbr]; return null; });
  return _teamSchedCache[abbr];
}
// Pop-up: a team's results so far this season
async function showTeamResults(abbr){
  document.getElementById('team-results-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'team-results-modal'; m.className = 'modal-overlay'; m.style.display = 'flex';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  const box = body => `<div class="modal-box" style="max-width:360px;width:calc(100% - 32px);max-height:80vh;overflow-y:auto">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
      <div style="display:flex;align-items:center;gap:10px">${getTeamLogoUrl(abbr)?`<img src="${duelLogoUrl(abbr)}" data-fallback="${getTeamLogoUrl(abbr)}" style="width:56px;height:56px;object-fit:contain" onerror="if(this.dataset.fallback){this.src=this.dataset.fallback;this.dataset.fallback='';this.style.width=this.style.height='32px';}else this.remove()">`:''}
        <div><div style="font-family:var(--pixel);font-size:8px;color:var(--text1)">${(NBA_TEAMS[abbr]||abbr).toUpperCase()}</div>
        <div id="team-results-rec" style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-top:4px">${abbr}</div></div></div>
      <button onclick="document.getElementById('team-results-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
    </div>${body}</div>`;
  m.innerHTML = box('<div style="padding:20px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">LOADING…</div>');
  document.body.appendChild(m);
  const d = await getTeamSchedule(abbr);
  if(!document.body.contains(m)) return;
  const fmt = iso => new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/New_York'});
  const rows = (d?.games||[]).map(g=>`<div style="display:grid;grid-template-columns:52px 1fr 18px 64px;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid var(--border);font-family:var(--pixel);font-size:6px">
      <span style="color:var(--text3)">${fmt(g.date)}</span>
      <span style="color:var(--text1)">${g.home?'vs':'@'} ${g.opp}</span>
      <span style="color:${g.won?'var(--accent2)':'var(--accent4)'}">${g.won?'W':'L'}</span>
      <span style="color:var(--text2);text-align:right">${g.my}–${g.their}</span></div>`).join('');
  m.innerHTML = box(`<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:4px">RESULTS · ${d?.record||'—'}</div>`
    + (rows || `<div style="padding:20px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">${d?'NO GAMES PLAYED YET':'RESULTS UNAVAILABLE RIGHT NOW'}</div>`));
}

// ── FP SCORING ───────────────────────────────────────────────────────────────
// ESPN standard: pts + reb + ast + stl + blk - missed FG - missed FT - TO - flagrant - technical
function calcFP(stats){
  const {pts=0,reb=0,ast=0,stl=0,blk=0,fgm=0,fga=0,ftm=0,fta=0,to=0,flagrant=0,technical=0} = stats;
  return pts + reb + ast + stl + blk - (fga-fgm) - (fta-ftm) - to - flagrant - technical;
}

// Estimate projected FP/G from a PLAYERS entry using league-average efficiency assumptions.
// Used for players not in PLAYERS_DB (no BDL history — e.g. rookies, low-usage vets).
// Assumes: ~38% FG miss rate on attempts (~pts/2.5 * 0.38), ~18% FT miss rate, ~1.5 TO/15pts
function estimateFpPG(p){
  const pts=p.ppg||0, reb=p.rpg||0, ast=p.apg||0, stl=p.spg||0, blk=p.bpg||0;
  const estFGA = pts / 2.5;           // ~2.5 pts per FGA at league avg efficiency
  const missedFG = estFGA * 0.38;     // ~38% of attempts missed
  const estFTA = pts * 0.25;          // FTAs roughly 25% of points
  const missedFT = estFTA * 0.18;     // ~82% FT% league average
  const estTO = pts * 0.10;           // roughly 1 TO per 10 pts
  const fp = pts + reb + ast + stl + blk - missedFG - missedFT - estTO;
  return Math.round(fp * 10) / 10;
}

// This season's (2026-27) FP per game for a pool/projection name: real average once he
// has 3+ games (BDL_STATS), else an estimate from his current per-game stats, else the
// preseason projection. All on the league's FP formula.
// FP/G from the league's own game log (the same games and FP everyone sees on player cards):
// one line per game date, tonight's game only once it's final. 0 games → null.
function leagueFpPG(pid, team){
  if(pid==null) return null;
  const lines = statsByPid().get(String(pid)) || []; if(!lines.length) return null;
  const today = todayStr(), byDate = new Map();
  for(const v of lines){ const d = String(v.date||v.dateStr||''); if(d) byDate.set(d, v); }
  let sum = 0, gp = 0;
  for(const [d, v] of byDate){
    if(d > today) continue;
    if(d === today && !todayGamesCache?.[(team||'').toUpperCase()]?.isFinal) continue;
    sum += +v.fp || 0; gp++;
  }
  return gp ? {fpPG: Math.round(sum/gp*10)/10, gp} : null;
}
function seasonFpPG(name, fallback){
  const cur = wlcFindPlayer(name), b = BDL_STATS[cur?.name||name];
  const own = cur ? leagueFpPG(cur.id, cur.team) : null;
  if(own) return own.fpPG;
  if(b?.fpPG != null) return +b.fpPG;
  if(cur){ const e = estimateFpPG(cur); if(e) return Math.round(e*10)/10; }
  return fallback ?? null;
}
// Get the best available projected FP/G for a player (PLAYERS entry).
// Priority: BDL live season averages (BDL_STATS) → PLAYERS_DB curated fpPG → estimated from stats
function getPlayerProjFP(player){
  const own = leagueFpPG(player.id, player.team); if(own) return own.fpPG;
  if(BDL_STATS[player.name]?.fpPG) return BDL_STATS[player.name].fpPG;
  const db = PLAYERS_DB.find(x => x.n === player.name);
  if(db?.fpPG) return db.fpPG;
  return estimateFpPG(player);
}

// ── HELPERS ──────────────────────────────────────────────────────────────────
function getPlayer(id){ return PLAYERS.find(p=>p.id===id) || _retiredIdPlayer(id); }
// The live player feed rebuilds PLAYERS and some built-in names don't match its spelling ("Alex Sarr" vs
// "Alexandre Sarr"), so that player gets a new id and the old one vanishes. Anything saved with the old id
// (Dec 3: a Duel generated before the feed loaded) then showed no name or picture. Find him again by name,
// or by last name + team.
const _BASE_BY_ID = {};
function _retiredIdPlayer(id){
  const b = _BASE_BY_ID[id]; if(!b) return undefined;
  // Dec 20: last name skips Jr./Sr./II–V (it matched "Jabari Smith Jr." to "Jaren Jackson Jr.")
  const lastOf = n => normName(n).split(' ').filter(w=>!/^(jr|sr|ii|iii|iv|v)\.?$/.test(w)).pop();
  const nb = normName(b.name), last = lastOf(b.name);
  return PLAYERS.find(p=>normName(p.name)===nb)
      || PLAYERS.find(p=>p.team===b.team && lastOf(p.name)===last)
      || PLAYERS.find(p=>lastOf(p.name)===last && normName(p.name)[0]===nb[0]);
}
function getPlayerByName(name){ return PLAYERS.find(p=>p.name.toLowerCase()===name.toLowerCase()); }
function initials(n){ return n.split(' ').filter(Boolean).map(w=>w[0]).join('').slice(0,2).toUpperCase(); }
function fmtFP(v){ return v===0 ? '0' : (v>0?'+':'')+v.toFixed(1).replace('.0',''); }
// Total FP: whole number with thousands commas ("1,118"). Averages keep 1 decimal elsewhere.
function fpT(v){ return Math.round(+v||0).toLocaleString('en-US'); }
// Parse a YYYY-MM-DD date string as local (not UTC) to avoid off-by-one in US timezones
function parseLocalDate(s){ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); }
function fmtRunDate(s){ return parseLocalDate(s).toLocaleDateString('en-US',{month:'short',day:'numeric'}); }
function todayStr(){ return new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,''); } // ET date, YYYYMMDD
// ── MATCHUP WEEKS: Monday–Sunday ─────────────────────────────────────────────
// One definition used everywhere: FP totals, the schedule, records, profiles.
// ── LEAGUE CLOCK ─────────────────────────────────────────────────────────────
// The league runs on US Eastern time: match-up weeks, lineup days, lock times and the
// Weekly Challenge all turn over by the Eastern calendar, wherever someone is. Never use a
// device's own date for league logic: use etWallNow() (a Date whose year/month/day/hour read
// as Eastern wall-clock time) or the YYYYMMDD Eastern date helpers (todayYmd, etDateStr).
function etWallNow(){ return new Date(new Date().toLocaleString('en-US',{timeZone:'America/New_York'})); }
function mondayOf(d){
  const x=new Date(d); x.setHours(0,0,0,0);
  const dow=x.getDay(); x.setDate(x.getDate()-(dow===0?6:dow-1));
  return x;
}
function ymd(d){ return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`; }
function runStartDate(run){ const [y,m,d]=run.start.split('-').map(Number); return new Date(y,m-1,d,12); }
function runEndDate(run){ const [y,m,d]=run.end.split('-').map(Number); return new Date(y,m-1,d,23,59,59); }
// Week idx of a run (0 = the week containing the run's first day)
function runWeekRange(runId, idx){
  const run=RUNS.find(r=>r.id===runId);
  const mon=mondayOf(runStartDate(run)); mon.setDate(mon.getDate()+idx*7);
  const sun=new Date(mon); sun.setDate(mon.getDate()+6);
  return {mon, sun, from:ymd(mon), to:ymd(sun)};
}
function runWeekCount(runId){
  const run=RUNS.find(r=>r.id===runId);
  return Math.round((mondayOf(runEndDate(run))-mondayOf(runStartDate(run)))/(7*864e5))+1;
}
function currentWeekStart(){ return mondayOf(etWallNow()); }

// A team's FP over a date range from saved stats (only games he was Active for)
function teamFPForDates(mid, from, to, byDate){
  let total=0;
  for(const [d, entries] of Object.entries(byDate)){
    if(d<from || d>to) continue;
    const act=activeLineupOnDate(mid, d).map(String);
    for(const e of entries) if(act.includes(String(e.pid))) total+=e.fp||0;
  }
  return +total.toFixed(1);
}
// Fill homeFP/awayFP/winner on every finished matchup week. Recomputed from saved
// stats each time, so late stat corrections and lineup fixes flow into records.
function fillMatchupResults(){
  const byDate={}, seen=new Set();
  for(const e of Object.values(leagueState?.playerStats||{})){
    const k=`${e.pid}_${e.date}`; if(seen.has(k)) continue; seen.add(k);
    (byDate[String(e.date)] ||= []).push(e);
  }
  const today=ymd(etWallNow());
  for(const run of RUNS){
    const sched=(leagueState?.schedule||{})[run.id]||[];
    sched.forEach((week,idx)=>{
      const r=runWeekRange(run.id, idx);
      if(r.to >= today) return; // week not over yet
      for(const mu of week){
        mu.homeFP=teamFPForDates(mu.home, r.from, r.to, byDate);
        mu.awayFP=teamFPForDates(mu.away, r.from, r.to, byDate);
        mu.winner = mu.homeFP>mu.awayFP ? mu.home : mu.awayFP>mu.homeFP ? mu.away : 'tie';
      }
    });
  }
}
function avatarColor(idx){ return AVATAR_COLORS[idx % AVATAR_COLORS.length]; }
// onclick attribute value that opens a player's card (safe for names with ' or ")
function pcardOnclick(name){ return 'showPlayerCard('+JSON.stringify(String(name)).replace(/"/g,'&quot;')+')'; }

// Avatar that opens that manager's User Profile when tapped
function userAvatar(m, size=22, fontSize=7){
  return userLink(m.id, avatarEl(m.display_name, m.color||'#4a9eff', size, fontSize, m.icon||null, m.photo||null));
}
function avatarEl(name,color,size=22,fontSize=7,icon=null,photo=null){
  // Pixel ball characters stand on their own: no circle, no background color
  if(window.BB && BB.isBall(photo)){
    const u = BB.url(photo);
    // Characters with a crown/horns are drawn bigger so every body matches; the extras
    // reach above the box without taking more room in the row
    const pc = BB.parse(photo)?.ch, k = pc ? BB.fit(pc) : 1, s = Math.round(size*k), d = s - size;
    if(u) return `<img src="${u}" alt="" class="av-ball" style="width:${s}px;height:${s}px;${d?`margin:${-d}px ${-Math.round(d/2)}px 0;`:''}">`;
    photo = null;
  }
  if(photo){
    return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color} url(${photo}) center/cover;flex-shrink:0"></div>`;
  }
  const inner=icon
    ? `<span style="font-size:${Math.round(size*0.54)}px;line-height:1">${icon}</span>`
    : `<span style="font-family:var(--pixel);font-size:${fontSize}px;color:#000">${initials(name)}</span>`;
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;flex-shrink:0">${inner}</div>`;
}
function toast(msg, duration=2200){
  const el=document.getElementById('toast');
  el.textContent=msg;el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),duration);
}
function parseSplit(s){ const p=(s||'0-0').split('-'); return [parseInt(p[0])||0,parseInt(p[1])||0]; }

// ── SUPABASE AUTH ────────────────────────────────────────────────────────────
async function doSignIn(){
  const email=document.getElementById('signin-email').value.trim();
  const pass =document.getElementById('signin-password').value;
  setLoginMsg('Signing in…','');
  const {data,error}=await db.auth.signInWithPassword({email,password:pass});
  if(error){
    if(/confirm/i.test(error.message)){
      setLoginMsg('Your email isn\'t confirmed yet. Tap the link in the email we sent, or resend it below.','error');
      showResendConfirm(email);
    } else setLoginMsg(error.message,'error');
    return;
  }
  // onAuthStateChange handles the rest
}
// The confirmation email's link must come back to this site (not Supabase's default page)
const SITE_URL = 'https://nba-arcade.vercel.app/';
function confirmRedirectUrl(){ return /^https?:/.test(location.origin) && !/localhost|127\.0\.0\.1/.test(location.origin) ? location.origin + '/' : SITE_URL; }
function showResendConfirm(email){
  const msg = document.getElementById('login-msg'); if(!msg || !email) return;
  document.getElementById('resend-confirm')?.remove();
  msg.insertAdjacentHTML('afterend', `<button id="resend-confirm" type="button" class="btn btn-secondary btn-full" style="margin-top:8px;font-size:6px">RESEND CONFIRMATION EMAIL</button>`);
  document.getElementById('resend-confirm').onclick = async ()=>{
    const {error} = await db.auth.resend({type:'signup', email, options:{emailRedirectTo:confirmRedirectUrl()}});
    setLoginMsg(error ? error.message : 'Sent! Check your email (and spam) for the new link.', error?'error':'success');
  };
}
// Arriving from the confirmation email: supabase-js signs you in from the link itself.
// If the link was bad or expired, say so instead of a blank page.
function handleAuthLinkArrival(){
  const p = new URLSearchParams((location.hash||'').replace(/^#/,'') + '&' + (location.search||'').replace(/^\?/,''));
  if(p.get('error') || p.get('error_code')){
    const expired = /expired|otp/i.test(p.get('error_code')+' '+p.get('error_description'));
    setTimeout(()=>{ try{
      switchLoginTab('signin');
      setLoginMsg(expired && /recovery/.test(location.hash+location.search) ? 'That reset link expired. Type your email and tap FORGOT PASSWORD? for a new one.' : expired ? 'That confirmation link expired. Enter your email and password, then tap RESEND below.' : 'That link didn\'t work: ' + (p.get('error_description')||'').replace(/\+/g,' '), 'error');
      const em = document.getElementById('signin-email');
      if(em) em.addEventListener('change', ()=>showResendConfirm(em.value.trim()), {once:true});
    }catch(e){} }, 300);
    history.replaceState(null, '', location.pathname);
    return;
  }
  if(p.get('type')==='recovery'){ window._pwRecovery = true; return; }   // Dec 28: password-reset link → choose a new password first
  if(p.get('type')==='signup' || p.get('access_token')) window._justConfirmed = true;
}
/* ── FORGOT PASSWORD (Dec 28, Dan) ── Supabase emails a reset link that comes back to this site, signed in for that
   one purpose; showApp() then asks for a new password before going on to NBA Arcade. */
async function doForgotPassword(){
  const email = (document.getElementById('signin-email')?.value||'').trim();
  if(!/^\S+@\S+\.\S+$/.test(email)){ setLoginMsg('Type your email above, then tap FORGOT PASSWORD? again.', 'error'); document.getElementById('signin-email')?.focus(); return; }
  setLoginMsg('Sending…','');
  const {error} = await db.auth.resetPasswordForEmail(email, {redirectTo: confirmRedirectUrl()});
  if(error) setLoginMsg(/rate|seconds|too many/i.test(error.message) ? 'Too many tries · wait a few minutes and try again.' : error.message, 'error');
  else setLoginMsg('If that email has a profile, a reset link is on its way. Check your email (and spam), then tap the link on this device.', 'success');
}
function showNewPassword(){
  document.getElementById('login-screen').style.display='flex';
  document.getElementById('app') && (document.getElementById('app').style.display='none');
  document.querySelector('.login-tab-bar')?.style.setProperty('display','none');
  for(const id of ['signin-form','signup-form']){ const el=document.getElementById(id); if(el) el.style.display='none'; }
  document.getElementById('newpw-form').style.display='block';
  setLoginMsg('Choose a new password for '+(currentUser?.email||'your profile')+'.', '');
  hideLoading?.();
}
async function doSetNewPassword(){
  const a=document.getElementById('newpw-1').value, b=document.getElementById('newpw-2').value;
  if(a.length<6) return setLoginMsg('Use at least 6 characters.', 'error');
  if(a!==b) return setLoginMsg("Those two don't match.", 'error');
  setLoginMsg('Saving…','');
  const {error} = await db.auth.updateUser({password:a});
  if(error) return setLoginMsg(error.message, 'error');
  window._pwRecovery = false; history.replaceState(null, '', location.pathname);
  setLoginMsg('Password saved! Opening NBA Arcade…', 'success');
  setTimeout(()=>showApp(), 900);
}
handleAuthLinkArrival();

async function doSignUp(){
  const name  =document.getElementById('signup-name').value.trim();
  const email =document.getElementById('signup-email').value.trim();
  const pass  =document.getElementById('signup-password').value;
  const invite=document.getElementById('signup-invite').value.trim().toUpperCase();

  if(!name){ setLoginMsg('Enter your display name','error'); return; }
  if(invite !== INVITE_CODE){ setLoginMsg('Invalid invite code','error'); return; }
  setLoginMsg('Creating account…','');

  const {data,error}=await db.auth.signUp({
    email, password:pass,
    options:{ data:{ display_name:name }, emailRedirectTo: confirmRedirectUrl() }
  });
  if(error){ setLoginMsg(error.message,'error'); return; }
  setLoginMsg('Account created! Check your email to confirm.','success');
}

async function doSignOut(){
  await db.auth.signOut();
}

function setLoginMsg(msg,type=''){
  const el=document.getElementById('login-msg');
  el.textContent=msg;
  el.className=type;
}

function switchLoginTab(tab){
  document.getElementById('signin-form').style.display = tab==='signin' ? '' : 'none';
  document.getElementById('signup-form').style.display = tab==='signup' ? '' : 'none';
  document.getElementById('tab-signin').classList.toggle('active',tab==='signin');
  document.getElementById('tab-signup').classList.toggle('active',tab==='signup');
  setLoginMsg('');
}

// ── DATA LAYER ───────────────────────────────────────────────────────────────
// Enforce one saved stat line per player per date. Extra lines for the same
// game (e.g. saved under two different game IDs) would double his FP.
// Keeps the line with the most detail (foul counts merged in), else the first.
// Stat lines saved under a player's old id move to his real id (then de-duplicated)
const PID_REMAP = { 1058160888: 2903 }; // "Airious Bailey" (feed id) → Ace Bailey
function dedupePlayerStats(){
  const ps = leagueState?.playerStats; if(!ps) return;
  for(const k of Object.keys(ps)){
    const v = ps[k], to = PID_REMAP[v?.pid];
    if(to == null) continue;
    const nk = `${to}_${String(k).split('_').slice(1).join('_')}`;
    delete ps[k];
    if(!ps[nk]) ps[nk] = {...v, pid:to, name:getPlayer(to)?.name || NAME_ALIASES[v.name] || v.name};
  }
  const keep = {};
  const removed = [];
  for(const k of Object.keys(ps).sort()){
    const v = ps[k]; const id = `${v.pid}_${v.date}`;
    const cur = keep[id];
    if(!cur){ keep[id] = k; continue; }
    const score = x => (x.flagrant!=null?1:0) + (x.technical!=null?1:0) + (x.fga!=null?1:0);
    if(score(v) > score(ps[cur])){ removed.push(cur); keep[id] = k; } else removed.push(k);
  }
  for(const k of removed){ console.warn('[dedupePlayerStats] removing duplicate', k, ps[k]?.name, ps[k]?.fp); delete ps[k]; }
}

// ── SAFE SAVING ──────────────────────────────────────────────────────────────
// The whole league lives in one JSON blob. Every open copy of the app holds its
// own copy, so a plain "write my copy" save would overwrite everything other
// people changed since this copy loaded (e.g. undo a lineup swap made hours ago).
// Instead, every save is a 3-way merge:
//   base   = the blob as this copy last loaded/saved it
//   local  = this copy now (base + my changes)
//   remote = the blob in the database right now (base + everyone else's changes)
// Keys only I changed take my value; keys only others changed take theirs; if both
// changed the same key, mine wins. Arrays (e.g. an active lineup) are one value.
let _leagueBaseJson = null;
let _leagueStateQueue = Promise.resolve(); // serializes saves and pulls
// Run a save/pull in the queue, but never let one stuck network call block the queue: a phone
// that wakes from the background can leave a request hanging forever, and every save after it
// would silently wait behind it. After `ms` the queue moves on (the stuck call is abandoned).
let _saveTimedOut = false, _lastStallStep = '';
function queueLeagueOp(fn, ms, label){
  _leagueStateQueue = _leagueStateQueue.then(()=>{
    let timer;
    const timeout = new Promise(res=>{ timer = setTimeout(()=>{ console.warn(`[${label}] timed out after ${ms/1000}s, moving on${label==='saveLeagueState'?` — stuck while ${_saveStep} for ${((Date.now()-_saveStepAt)/1000).toFixed(0)}s`:''}`); if(label==='saveLeagueState'){ _lastSaveOk = false; _saveTimedOut = true; _lastStallStep = _saveStep; } res(); }, ms); });
    return Promise.race([Promise.resolve().then(fn).finally(()=>clearTimeout(timer)), timeout]);
  }).catch(e=>console.warn(`[${label}]`, e));
  return _leagueStateQueue;
}

function _isPlainObj(x){ return x!==null && typeof x==='object' && !Array.isArray(x); }
function _jsonEq(a,b){ return a===b || JSON.stringify(a)===JSON.stringify(b); }
// Lists where two devices can each add or remove items (a scouting list): merge them as
// sets, so an add on one device and an add on another both survive
const SET_MERGE_KEYS = new Set(['scout']);
function _setMerge3(base, local, remote){
  const b = new Set((base||[]).map(String)), l = (local||[]), r = (remote||[]);
  const removed = new Set([...b].filter(x=>!l.map(String).includes(x) || !r.map(String).includes(x)));
  const out = [], seen = new Set();
  for(const v of [...l, ...r]){ const k = String(v); if(seen.has(k) || (removed.has(k))) continue; seen.add(k); out.push(v); }
  return out;
}
function merge3(base, local, remote, key){
  if(_jsonEq(local, base)) return remote;   // I didn't touch it
  if(_jsonEq(remote, base)) return local;   // nobody else touched it
  if(base === undefined && remote !== undefined && local !== undefined && _isPlainObj(remote)) return remote;   // both created it: the one already saved wins (keeps everyone's picks)
  if(key && SET_MERGE_KEYS.has(key) && Array.isArray(local) && Array.isArray(remote)) return _setMerge3(base, local, remote);
  if(_isPlainObj(local) && _isPlainObj(remote)){
    const b = _isPlainObj(base) ? base : {};
    const out = {};
    for(const k of new Set([...Object.keys(b), ...Object.keys(local), ...Object.keys(remote)])){
      const v = merge3(b[k], local[k], remote[k], k);
      if(v !== undefined) out[k] = v;       // undefined = deleted
    }
    return out;
  }
  return local;                             // both changed the same value: mine wins
}
function _replaceLeagueState(next){
  _statsIdx = null;
  if(!leagueState){ leagueState = next; applyRunRules(); return; }
  for(const k of Object.keys(leagueState)) if(!(k in next)) delete leagueState[k];
  Object.assign(leagueState, next);
  applyRunRules();
}
/* Dec 22: which run the league is playing comes from the league itself (leagueState.currentRun), so the
   Winter switch flips every phone at once. Someone viewing another run in the old run picker keeps it until the league's run changes. */
let _runSeen = null;
function applyRunRules(){
  const r = Number(leagueState?.currentRun) || 1;
  if(r !== _runSeen){ _runSeen = r; currentRun = r; }
  const nx = IS_TEST || r >= 2;
  ACTIVE_SIZE = nx ? 10 : 8; INACTIVE_SIZE = nx ? 3 : 2; WAIVER_WEEKLY = nx ? 7 : 3; ROSTER_SIZE = ACTIVE_SIZE + INACTIVE_SIZE;
}
// Build number of this code. Every save stamps state.minBuild with the newest build that
// has saved; a tab running older code sees a higher minBuild, stops saving and reloads.
// Bump this whenever a deploy changes how league data is written.
const APP_BUILD = 2026122902;
// Dec 20 draft night: when an old NEXT page (draft code before v7) hosts this updated engine, reload the
// whole page so everyone gets the new draft without closing the tab themselves. At most once per 2 min.
try{ if(window.top!==window && window.top.LIVE && !(window.top.WD_VER>=9)){
  const k='nx-autoreload', last=+sessionStorage.getItem(k)||0;
  if(Date.now()-last>120000){ sessionStorage.setItem(k, String(Date.now())); window.top.location.reload(); }
} }catch(e){}
let _staleReloading = false;
const PENDING_MERGE_KEY = 'nba-pending-merge' + (IS_TEST ? ':'+LEAGUE_KEY : '');
// After an update reload: put back the changes the old tab couldn't save (merged over whatever
// everyone else saved since), then save them.
async function restorePendingMerge(){
  let p = null; try{ p = JSON.parse(localStorage.getItem(PENDING_MERGE_KEY)||'null'); }catch(e){}
  if(!p) return;
  try{ localStorage.removeItem(PENDING_MERGE_KEY); }catch(e){}
  if(!leagueState || Date.now()-(p.at||0) > 6*3600*1000 || (p.uid && p.uid!==currentUser?.id)) return;
  try{
    const merged = merge3(JSON.parse(p.base), JSON.parse(p.local), JSON.parse(JSON.stringify(leagueState)));
    if(JSON.stringify(merged) === JSON.stringify(leagueState)) return;
    _replaceLeagueState(merged);
    await saveLeagueState();
    if(_lastSaveOk){ await syncManagersToState(); toast('Your changes from before the update were saved'); }
  }catch(e){ console.warn('[build] restoring unsaved changes failed', e); }
}
function handleStaleClient(remote){
  if(!remote || !(remote.minBuild > APP_BUILD)) return false;
  if(!_staleReloading){
    _staleReloading = true;
    console.warn('[build] this tab runs old code (', APP_BUILD, '<', remote.minBuild, ') — reloading');
    // Keep any change this tab hasn't saved yet; the updated code merges it back in after the reload
    try{
      const local = JSON.stringify(leagueState);
      if(_leagueBaseJson && local !== _leagueBaseJson)
        localStorage.setItem(PENDING_MERGE_KEY, JSON.stringify({base:_leagueBaseJson, local, at:Date.now(), uid:currentUser?.id||null}));
    }catch(e){ console.warn('[build] could not keep unsaved changes', e); }
    try{ toast('NBA Arcade was updated — reloading…'); }catch(e){}
    setTimeout(()=>location.reload(), 1200);
  }
  return true;
}
// updated_at of the league row as of _leagueBaseJson. Lets pulls and saves skip
// downloading the whole league when nobody has saved since (a tiny check instead).
let _leagueTs = null;
async function fetchRemoteLeagueTs(){
  const {data, error} = await db.from('leagues').select('updated_at').eq('id',LEAGUE_KEY).maybeSingle();
  return (error || !data) ? null : data.updated_at;
}
async function fetchRemoteLeagueStateWithTs(){
  const {data, error} = await db.from('leagues').select('state,updated_at').eq('id',LEAGUE_KEY).maybeSingle();
  if(error || !data?.state) return null;
  try{ return {state: typeof data.state==='string' ? JSON.parse(data.state) : data.state, ts: data.updated_at}; }catch(e){ return null; }
}
// Same as above, but reuses our copy when the row hasn't changed since we last read it
async function fetchRemoteLeagueStateIfChanged(){
  if(_leagueTs && _leagueBaseJson){
    const ts = await fetchRemoteLeagueTs();
    if(ts && ts === _leagueTs) return {state: JSON.parse(_leagueBaseJson), ts, same:true};
  }
  return await fetchRemoteLeagueStateWithTs();
}
async function fetchRemoteLeagueState(){
  return (await fetchRemoteLeagueStateWithTs())?.state || null;
}

// Bring in everyone else's saved changes without losing my unsaved ones.
function pullLeagueState(){
  return queueLeagueOp(async ()=>{
    if(!leagueState || !_leagueBaseJson) return;
    const startJson = JSON.stringify(leagueState);
    const r = await fetchRemoteLeagueStateIfChanged();
    if(!r || r.same) return;          // nobody saved since our last read
    const remote = r.state;
    if(handleStaleClient(remote)) return;
    const oldBase = JSON.parse(_leagueBaseJson);
    const merged = merge3(oldBase, JSON.parse(startJson), remote);
    // Keep anything changed locally while the fetch was in flight
    _replaceLeagueState(merge3(JSON.parse(startJson), leagueState, merged));
    if(_shadowJson) _shadowJson = JSON.stringify(merge3(oldBase, JSON.parse(_shadowJson), remote));
    _leagueBaseJson = JSON.stringify(remote);
    _leagueTs = r.ts;
  }, 15000, 'pullLeagueState');
}

async function loadLeagueState(){
  await _leagueStateQueue; // let any in-flight save finish first
  let rr = await fetchRemoteLeagueStateWithTs();
  // Dec 20: a failed read (busy database) used to fall through to an EMPTY default league, whose first save
  // wiped the real one. Retry; if it still fails, stop instead of ever starting from empty.
  for(let i=0;i<4 && !rr && !IS_TEST;i++){ await new Promise(r=>setTimeout(r, 2000*(i+1))); rr = await fetchRemoteLeagueStateWithTs(); }
  if(!rr && !IS_TEST){ window._leagueLoadFailed = true; throw new Error('could not load the league — reload'); }
  const remote = rr?.state || null;
  if(remote && handleStaleClient(remote)) return;
  // Test league not created yet: stop here so nothing gets saved under its name by accident
  if(IS_TEST && !remote){ window._testMissing = true; throw new Error('test league not set up yet'); }
  if(remote) leagueState = remote;
  if(!leagueState){ leagueState = defaultLeagueState(); }
  applyRunRules();
  _leagueBaseJson = JSON.stringify(leagueState);
  _leagueTs = rr?.ts || null;
  dedupePlayerStats();
  // Always sync live manager profiles so names/colors are never stale
  await syncManagersToState();
  // No league row yet (brand-new league): the first save creates it the old way
  _shadowJson = remote ? _leagueBaseJson : null;
  if(_shadowJson) replayOutbox();
}

// Default avatars (no photo, no icon) were often the same red. Any default color too
// close in hue to one already taken gets the palette color farthest from all taken
// ones; people with a photo or icon always keep theirs.
const AVATAR_PALETTE = ['#e94560','#f97316','#ffd93d','#84cc16','#22c55e','#00d4aa','#06b6d4','#4a9eff','#6366f1','#b36bff','#ec4899','#94a3b8'];
function _hue(hex){
  const h = String(hex||'').replace('#',''); if(h.length<6) return null;
  const r=parseInt(h.slice(0,2),16)/255, g=parseInt(h.slice(2,4),16)/255, b=parseInt(h.slice(4,6),16)/255;
  const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn;
  if(d<0.15) return -1;                     // greyish: its own bucket
  let hu = mx===r ? ((g-b)/d)%6 : mx===g ? (b-r)/d+2 : (r-g)/d+4;
  return (hu*60+360)%360;
}
function _hueDist(a,b){ if(a===-1||b===-1) return a===b?0:180; const d=Math.abs(a-b); return Math.min(d,360-d); }
function uniqueManagerColors(mgrs){
  const custom = m => !!(m.photo || m.icon || m._customAvatar);
  const sorted = [...mgrs].sort((a,b)=>(custom(b)?1:0)-(custom(a)?1:0) || String(a.id).localeCompare(String(b.id), undefined, {numeric:true}));
  const taken = [];
  const near = h => taken.length ? Math.min(...taken.map(t=>_hueDist(t,h))) : 999;
  const needs = [];
  for(const m of sorted){
    const h = _hue(m.color);
    if(custom(m) || (h!=null && near(h) >= 24)){ if(h!=null) taken.push(h); }
    else needs.push(m);
  }
  for(const m of needs){
    // Prefer real colors; grey only once every hue is crowded
    let best = AVATAR_PALETTE.filter(c=>_hue(c)!==-1).map(c=>({c, d:near(_hue(c))})).sort((x,y)=>y.d-x.d)[0];
    if(best.d < 15 && near(-1) > 0) best = {c:'#94a3b8'};
    m.color = best.c; taken.push(_hue(best.c));
  }
}

// One-time: an avatar saved before it lived in the league data only exists in the
// browser it was picked on. Copy that pick into the league so every device matches.
// Avatar photos live in the league data that every device downloads, so keep them small:
// 160px JPEG (a few KB) on the avatar's color. A full-size photo made every load and save slow.
function shrinkPhoto(dataUrl, bg){
  return new Promise(res=>{
    if(!dataUrl || !/^data:image\//.test(dataUrl)) return res(dataUrl);
    const img = new Image();
    img.onload = ()=>{
      const S = 160, c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d'); x.fillStyle = bg || '#1a1a2e'; x.fillRect(0,0,S,S);
      const k = Math.max(S/img.width, S/img.height), w = img.width*k, h = img.height*k;
      x.drawImage(img, (S-w)/2, (S-h)/2, w, h);
      try{ res(c.toDataURL('image/jpeg', 0.85)); }catch(e){ res(dataUrl); }
    };
    img.onerror = ()=>res(dataUrl);
    img.src = dataUrl;
  });
}
async function shrinkLeaguePhotos(){
  const BIG = 40*1024; let changed = false;
  for(const [id, p] of Object.entries(leagueState?.prefs||{})){
    const ph = p?.avatar?.photo;
    if(ph && ph.length > BIG){ const sm = await shrinkPhoto(ph, p.avatar.color); if(sm && sm.length < ph.length){ p.avatar = {...p.avatar, photo:sm}; changed = true; } }
  }
  for(const m of (leagueState?.managers||[])){
    if(m.photo && m.photo.length > BIG){
      const pref = leagueState.prefs?.[m.id]?.avatar?.photo;
      const sm = (pref && pref.length <= BIG) ? pref : await shrinkPhoto(m.photo, m.color);
      if(sm && sm.length < m.photo.length){ m.photo = sm; changed = true; }
    }
  }
  if(myProfile?.photo && myProfile.photo.length > BIG){
    const me = (leagueState.managers||[]).find(x=>String(x.id)===String(myProfile.id)); if(me?.photo) myProfile.photo = me.photo;
    try{ const k=`avatar-${myProfile.id}`, c=JSON.parse(localStorage.getItem(k)||'null'); if(c?.photo){ c.photo = myProfile.photo; localStorage.setItem(k, JSON.stringify(c)); } }catch(e){}
  }
  if(changed) await saveLeagueState();
}
// A team that never touched its lineup had no saved Active 8, so the site re-ranked its
// roster by FP every time and the "Active" players shifted on their own. Save whatever the
// team shows right now as its lineup, once; from then on only the manager changes it.
async function freezeDefaultLineups(){ return withLineupWrites(_freezeDefaultLineups); }
async function _freezeDefaultLineups(){
  if(!leagueState?.rosters) return;
  let changed = false;
  for(const m of (leagueState.managers||[])){
    const roster = (leagueState.rosters||{})[m.id] || [];
    if(!roster.length || Array.isArray((leagueState.active||{})[m.id])) continue;
    const act = autoActiveFor(m.id), ir = getIrSlot(m.id);
    if(!leagueState.active) leagueState.active = {};
    if(!leagueState.inactive) leagueState.inactive = {};
    leagueState.active[m.id] = act;
    leagueState.inactive[m.id] = roster.filter(p=>!act.map(String).includes(String(p)) && String(p)!==String(ir??''));
    changed = true;
  }
  if(changed) await saveLeagueState();
}
async function migrateAvatarFromDevice(){
  const mid = getMyId(); if(!mid || leagueState.prefs?.[mid]?.avatar) return;
  let cached = null; try{ cached = JSON.parse(localStorage.getItem(`avatar-${mid}`)||'null'); }catch(e){}
  if(!cached || !(cached.photo || cached.icon || cached.color)) return;
  const m = (leagueState.managers||[]).find(x=>String(x.id)===String(mid));
  const photo = cached.photo || m?.photo || null;
  if(!leagueState.prefs) leagueState.prefs = {};
  leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), avatar:{photo, icon:photo?null:(cached.icon||null), color:cached.color||m?.color||'#4a9eff', at:new Date().toISOString()}};
  await saveLeagueState();
  await syncManagersToState();
}

async function syncManagersToState(){
  if(IS_TEST) return;   // the test league keeps its own list (Dave, Dan and bots)
  // Preserve photos from leagueState (they're stored in the leagues JSON blob, not in the managers table)
  const prevPhotoMap={};
  (leagueState.managers||[]).forEach(m=>{ if(m.photo) prevPhotoMap[m.id]=m.photo; });
  const {data, error} = await db.from('managers').select('id,user_id,display_name,color,icon,team_name,is_commissioner').order('created_at');
  if(error) console.error('[syncManagers] error:', error.message, error.code);
  if(data){
    console.log('[syncManagers] got', data.length, 'managers');
    // Merge photos back in from the JSON blob
    leagueState.managers = data.map(m=>prevPhotoMap[m.id]?{...m,photo:prevPhotoMap[m.id]}:m);
    // Avatar picks saved in the league (same on every device) win over the managers table
    for(const m of leagueState.managers){
      const av = leagueState.prefs?.[m.id]?.avatar;
      if(av?.ball){ m.photo = av.ball; m.icon = null; m._customAvatar = true; }
      else if(av){ m.photo = av.photo||null; m.icon = av.photo ? null : (av.icon||null); if(av.color) m.color = av.color; m._customAvatar = true; }
    }
    // Dec 23: team names the commissioner set (stored in the league, since the managers table only lets people change
    // their own row). It holds until that person renames their team themselves (their name then differs from 'from').
    for(const m of leagueState.managers){ const o=leagueState.teamNames?.[m.id]; if(o?.name && (!o.from || m.team_name===o.from)) m.team_name=o.name; }
    uniqueManagerColors(leagueState.managers);
    if(myProfile){
      const me = leagueState.managers.find(m=>String(m.id)===String(myProfile.id));
      if(me){ myProfile.color = me.color; myProfile.photo = me.photo||null; myProfile.icon = me.icon||null; }
    }
  } else console.warn('[syncManagers] data is null/undefined');
}

// Append to activeLog whenever a manager's active list differs from their last
// logged entry. Runs on every save, so no lineup-changing path can skip history.
function logActiveChanges(){
  if(!leagueState) return;
  if(!leagueState.activeLog) leagueState.activeLog = {};
  const now = new Date().toISOString();
  // Only my own team. Every path that changes someone else's lineup (plans, commissioner tools)
  // logs it itself. Logging everyone here let a device holding an old copy write that old lineup
  // into other teams' history (Nov 19: two teams' planned lineups reverted to the day before).
  const mine = myProfile?.id != null ? String(myProfile.id) : null;
  for(const [mid, act] of Object.entries(leagueState.active||{})){
    if(!Array.isArray(act)) continue;
    if(!_lineupWriteOK && mid !== mine) continue;
    const log = leagueState.activeLog[mid] || (leagueState.activeLog[mid] = []);
    const last = log[log.length-1]?.active || null;
    const same = last && last.length===act.length && [...last].map(String).sort().join()===[...act].map(String).sort().join();
    if(!same) log.push({ts: now, active: [...act]});
  }
}

let _lastSaveOk = false; // did the most recent saveLeagueState() land? (true / 'pending' / false)

// ── INSTANT SAVES ──────────────────────────────────────────────────────────────
// A tap no longer re-uploads the whole league (~600 KB) and retries when someone else saved
// first. The change is turned into a few small "ops" (set this pick, add this chat line) that
// the database applies atomically (league_apply, sql/league_apply.sql). They go out at once,
// outside the sync queue, and wait in an outbox kept in this browser until the server confirms,
// so closing the tab or losing signal never drops a change: it's sent on the next open.
// If the database function isn't installed yet, saves fall back to the old whole-league save.
let _rpcMode = null;          // null = not tried yet, true = works, false = not installed
let _shadowJson = null;       // league as of the last commit / pull (what's already been sent)
const OUTBOX_KEY = 'nba-outbox-v1' + (IS_TEST ? ':'+LEAGUE_KEY : '');   // test league keeps its own queue
let _outbox = [], _flushing = null, _opSeq = 0, _wakeFlush = null;
const _waiters = new Map();   // outbox id -> resolve()

function _sameJson(a,b){ return a===b || JSON.stringify(a)===JSON.stringify(b); }
// Smallest set of ops that turns `a` into `b`. Objects are walked; arrays are one value,
// except an array that only grew at the end, which becomes pushes (so two people adding chat
// lines at once both keep theirs).
function diffOps(a, b, path=[], out=[]){
  if(!_isPlainObj(a) || !_isPlainObj(b)){ if(path.length && !_sameJson(a,b)) out.push({op:'set', path, value:b}); return out; }
  const merge = {};
  for(const k of Object.keys(b)){
    const av = a[k], bv = b[k];
    if(av === bv || _sameJson(av, bv)) continue;
    if(_isPlainObj(av) && _isPlainObj(bv)){ diffOps(av, bv, [...path, k], out); continue; }
    // Something brand new (today's Duel, a new week...): only create it if nobody else already has.
    // Without this, a save that sat in a phone's queue for hours could replace the real one, picks and all.
    if(av === undefined && _isPlainObj(bv) && path.length){ out.push({op:'set', path:[...path, k], value:bv, ifMissing:true}); continue; }
    if(Array.isArray(av) && Array.isArray(bv) && bv.length > av.length && av.every((x,i)=>_sameJson(x, bv[i]))){
      for(const v of bv.slice(av.length)) out.push({op:'push', path:[...path, k], value:v});
      continue;
    }
    if(bv === undefined) continue;
    merge[k] = bv;
  }
  const keys = Object.keys(merge);
  if(keys.length === 1 || (keys.length && !path.length)) for(const k of keys) out.push({op:'set', path:[...path, k], value:merge[k]});
  else if(keys.length) out.push({op:'merge', path, value:merge});
  for(const k of Object.keys(a)) if(!(k in b)) out.push({op:'del', path:[...path, k]});
  return out;
}
// Same rules as the database function, for our own copy
function applyOps(obj, ops){
  for(const o of ops){
    const p = o.path; if(!p?.length) continue;
    let t = obj;
    for(let i=0; i<p.length-1; i++){ if(!_isPlainObj(t[p[i]])) t[p[i]] = {}; t = t[p[i]]; }
    const k = p[p.length-1];
    if(o.op==='del') delete t[k];
    else if(o.op==='set'){ if(o.ifMissing && t[k] !== undefined) continue; t[k] = JSON.parse(JSON.stringify(o.value)); }
    else if(o.op==='merge'){ if(!_isPlainObj(t[k])) t[k] = {}; Object.assign(t[k], JSON.parse(JSON.stringify(o.value))); }
    else if(o.op==='push'){ if(!Array.isArray(t[k])) t[k] = []; if(!t[k].some(x=>_sameJson(x, o.value))) t[k].push(JSON.parse(JSON.stringify(o.value))); }
  }
  return obj;
}
// ── LINEUP GUARD ──
// A device may only change its OWN team's lineup, unless it's doing one of the jobs that
// legitimately touch other teams (applying plans, ghost-starter cleanup, commissioner tools,
// test-league bots). Anything else is an old copy talking, and is dropped before it's sent.
let _lineupWriteOK = 0;
async function withLineupWrites(fn){ _lineupWriteOK++; try{ return await fn(); } finally { _lineupWriteOK--; } }
const _LINEUP_KEYS = new Set(['active','inactive','activeLog']);
function _othersLineupPath(path){
  if(!path?.length || !_LINEUP_KEYS.has(path[0])) return false;
  if(IS_TEST || _lineupWriteOK) return false;
  const mine = myProfile?.id != null ? String(myProfile.id) : null;
  if(path.length === 1) return true;            // replacing the whole map
  return String(path[1]) !== mine;
}
// Put other teams' lineups back to what we last had from the server, so they're never sent
function _restoreOthersLineups(target, from){
  if(IS_TEST || _lineupWriteOK || !target || !from) return 0;
  const mine = myProfile?.id != null ? String(myProfile.id) : null;
  let n = 0;
  for(const k of _LINEUP_KEYS){
    const t = target[k], f = from[k] || {};
    if(!_isPlainObj(t)) continue;
    for(const mid of new Set([...Object.keys(t), ...Object.keys(f)])){
      if(mid === mine) continue;
      if(!_jsonEq(t[mid], f[mid])){ if(f[mid] === undefined) delete t[mid]; else t[mid] = JSON.parse(JSON.stringify(f[mid])); n++; }
    }
  }
  if(n) console.warn('[lineup guard] kept', n, "other teams' lineup value(s) from being overwritten by this device");
  return n;
}
function _saveOutbox(){ try{ localStorage.setItem(OUTBOX_KEY, JSON.stringify({uid:currentUser?.id||null, items:_outbox})); }catch(e){ console.warn('[outbox] could not store', e); } }
function commitLeague(){
  if(_leagueLooksEmpty(leagueState)){ console.error('[commit] refused: league has no rosters'); return Promise.resolve(); }
  if(_staleReloading) return Promise.resolve();
  logActiveChanges();
  leagueState.minBuild = Math.max(+leagueState.minBuild||0, APP_BUILD);
  let ops, shadow;
  try{ shadow = JSON.parse(_shadowJson); _restoreOthersLineups(leagueState, shadow); ops = diffOps(shadow, leagueState).filter(o=>!_othersLineupPath(o.path)); }
  catch(e){ console.warn('[commit] diff failed, using a full save', e); return _saveLeagueBlob(); }
  // Remember what each value was when this change was made. If the change has to be re-sent
  // later (tab closed, no signal) and someone else has changed that value since, it's dropped
  // instead of overwriting their newer change.
  for(const o of ops) if(o.op!=='push' && o.path[0]!=='playerStats'){ const w = _getPath(shadow, o.path); o.was = w === undefined ? '__none__' : JSON.parse(JSON.stringify(w)); }
  if(!ops.length){ _lastSaveOk = _outbox.length ? 'pending' : true; return Promise.resolve(); }
  _shadowJson = JSON.stringify(leagueState);
  const id = `${Date.now().toString(36)}-${(++_opSeq).toString(36)}`;
  _outbox.push({id, ops, at:Date.now()});
  _saveOutbox();
  _lastSaveOk = 'pending';
  if(!_saveErr) setSavePill('saving');
  const done = new Promise(res=>_waiters.set(id, res));
  flushOutbox();
  // Callers wait for the server's OK, but never more than a few seconds: the outbox keeps it safe
  return Promise.race([done.then(()=>{ _lastSaveOk = true; }), new Promise(r=>setTimeout(r, 4000))]);
}
const _withTimeout = (p, ms, what) => Promise.race([p, new Promise((_,rej)=>setTimeout(()=>rej(new Error(`${what} timed out after ${ms/1000}s`)), ms))]);
let _saveErr = null;   // last reason a save didn't go through (shown when the light is tapped)
async function flushOutbox(){
  if(_flushing) return _flushing;
  _flushing = (async ()=>{
    let backoff = 1000;
    while(_outbox.length){
      // Your own changes go first; background stat lines never hold them up
      const ui = _outbox.findIndex(x=>!_isStatsItem(x));
      if(ui > 0) _outbox.unshift(..._outbox.splice(ui,1));
      const it = _outbox[0];
      it.tries = (it.tries||0) + 1;
      let error = null;
      // Hard cap on the whole call (sign-in refresh included), so nothing can hang the outbox
      try{ ({error} = await _withTimeout(db.rpc('league_apply', {p_id:LEAGUE_KEY, p_ops:it.ops.map(({was, ...o})=>o)}), 15000, 'save')); }
      catch(e){ error = {message:String(e?.message||e)}; }
      if(!error){
        _outbox.shift(); _saveOutbox();
        try{ _leagueBaseJson = JSON.stringify(applyOps(JSON.parse(_leagueBaseJson), it.ops)); }catch(e){}
        _leagueTs = null;   // our copy no longer matches a known server version; next pull downloads
        _rpcMode = true; _saveErr = null;
        _waiters.get(it.id)?.(); _waiters.delete(it.id);
        backoff = 1000;
        continue;
      }
      const msg = `${error.code||''} ${error.message||''}`.trim();
      _saveErr = {msg, at:new Date().toISOString(), tries:it.tries};
      console.warn('[save] not confirmed yet', msg, it.ops);
      try{ const log = JSON.parse(localStorage.getItem('nba-save-errors')||'[]'); log.push(_saveErr); localStorage.setItem('nba-save-errors', JSON.stringify(log.slice(-15))); }catch(e){}
      // A change that also carried stat lines: send the change on its own, without them
      if(!_isStatsItem(it) && it.ops.some(o=>o.path[0]==='playerStats') && !/PGRST202|Could not find the function/i.test(msg)){
        it.ops = it.ops.filter(o=>o.path[0]!=='playerStats'); it.tries = 0; _saveOutbox();
        console.info('[save] retrying without the background stats');
        continue;
      }
      // Stat lines are saved by every open app; if ours doesn't go through, someone else's will
      if(_isStatsItem(it) && !/PGRST202|Could not find the function/i.test(msg)){
        _outbox.shift(); _saveOutbox(); _waiters.get(it.id)?.(); _waiters.delete(it.id);
        console.info('[save] skipped a background stats save (others will save it)');
        if(!_outbox.length) _saveErr = null;
        continue;
      }
      const missing = /PGRST202|Could not find the function/i.test(msg) && _rpcMode !== true;
      // Not installed, or this change keeps failing: send everything the old (whole-league) way
      if(missing || it.tries >= 3){
        if(missing){ console.warn('[save] league_apply missing — using whole-league saves'); _rpcMode = false; }
        setSavePill('saving');
        await _saveLeagueBlob();
        if(_lastSaveOk === true){
          const done = _outbox.map(x=>x.id); _outbox = []; _saveOutbox(); _saveErr = null;
          done.forEach(id=>{ _waiters.get(id)?.(); _waiters.delete(id); });
          if(_rpcMode === false){ setSavePill('saved'); break; }
          continue;
        }
      }
      if(/JWT|sign in required|401|403|42501/i.test(msg)){ try{ await _withTimeout(db.auth.refreshSession(), 10000, 'sign-in refresh'); }catch(e){} }
      setSavePill(navigator.onLine===false ? 'offline' : 'retry');
      await new Promise(r=>{ _wakeFlush = r; setTimeout(r, backoff); });   // back online / tab shown / tapped → try right away
      _wakeFlush = null;
      backoff = Math.min(backoff*2, 15000);
    }
    if(!_outbox.length) setSavePill('saved');
  })().catch(e=>{ console.warn('[save] outbox stopped', e); _saveErr = {msg:String(e?.message||e), at:new Date().toISOString()}; setSavePill('retry'); })
    .finally(()=>{ _flushing = null; if(_outbox.length) setTimeout(flushOutbox, 3000); });
  return _flushing;
}
function _getPath(o, p){ for(const k of p){ if(o==null || typeof o!=='object') return undefined; o = o[k]; } return o; }
function _isStatsItem(it){ return it.ops.every(o=>o.path[0]==='playerStats'); }
function retrySavesNow(){ _wakeFlush?.(); flushOutbox(); }
// Changes this browser never got confirmed (tab closed, phone lost signal): put them back
// over the fresh league and send them again. Every op is safe to send twice.
function replayOutbox(){
  let saved = null; try{ saved = JSON.parse(localStorage.getItem(OUTBOX_KEY)||'null'); }catch(e){}
  if(!saved?.items?.length) return;
  if(saved.uid && currentUser?.id && saved.uid !== currentUser.id){ try{ localStorage.removeItem(OUTBOX_KEY); }catch(e){} return; }
  const fresh = saved.items.filter(x=>Date.now()-(x.at||0) < 3*24*3600*1000);
  if(!fresh.length){ try{ localStorage.removeItem(OUTBOX_KEY); }catch(e){} return; }
  // These were queued in an earlier session; the league we just loaded is the truth. Anything they
  // meant to *create* that now already exists (e.g. today's Duel) is skipped, never overwritten.
  for(const it of fresh) it.ops = it.ops.filter(o=>!(o.ifMissing && _getPath(leagueState, o.path) !== undefined));
  // A queued change only goes out if nobody has changed that value since it was made. This is what
  // made a phone's picks vanish on a computer that still had an old, unsent change queued: on reload
  // the old change was re-sent over the newer one. Old-format items (no record) only if under 30 min old.
  let dropped = 0;
  for(const it of fresh){
    const n0 = it.ops.length, n0Roster = it.ops.some(o=>o.path[0]==='rosters');
    // A lineup change that's still going out keeps its own log line, with the time it was really made.
    // Dropping that line (Dec 1: a phone's save got stuck and went out the next morning) put the change
    // on the wrong day, and a player moved in before his game didn't score.
    const keepLog = new Set(it.ops.filter(o=>o.path[0]==='active' && o.path.length===2 && 'was' in o && _jsonEq(_getPath(leagueState, o.path)===undefined?'__none__':_getPath(leagueState, o.path), o.was)).map(o=>String(o.path[1])));
    it.ops = it.ops.filter(o=>{
      if(o.op==='push') return !_othersLineupPath(o.path) && (o.path[0]!=='activeLog' || Date.now()-(it.at||0) < 30*60*1000 || (keepLog.has(String(o.path[1])) && o.value?.ts));
      if(_othersLineupPath(o.path)) return false;
      if(!('was' in o)) return Date.now()-(it.at||0) < 30*60*1000 || o.path[0]==='playerStats';
      const now = _getPath(leagueState, o.path);
      return _jsonEq(now === undefined ? '__none__' : now, o.was);
    });
    // A roster move is all-or-nothing: if its roster change can't go out, its log lines and
    // weekly-add count don't either (Dec 6: a log said "ADDED Kuminga" but the roster never changed)
    if(it.ops.length < n0 && n0Roster && !it.ops.some(o=>o.path[0]==='rosters')) it.ops = it.ops.filter(o=>!['waiverLog','waiverWeekCount','active','inactive','activeLog'].includes(o.path[0]));
    dropped += n0 - it.ops.length;
    // Check the next queued change against the league WITH this one in it. Two moves made back to
    // back (drop Reid for Braun, then Fox for Kuminga) were both checked against the league from
    // before the first, so the second one's roster change looked stale and was thrown away.
    if(it.ops.length) applyOps(leagueState, it.ops);
  }
  if(dropped) console.warn(`[outbox] skipped ${dropped} queued change(s) that newer saves had already replaced`);
  for(let i=fresh.length-1;i>=0;i--) if(!fresh[i].ops.length) fresh.splice(i,1);
  if(!fresh.length){ try{ localStorage.removeItem(OUTBOX_KEY); }catch(e){} return; }
  _shadowJson = JSON.stringify(leagueState);
  _outbox = fresh; _saveOutbox();
  console.info(`[outbox] re-sending ${fresh.length} change(s) from last time`);
  setSavePill('saving');
  flushOutbox();
}
// Little status light: SAVING… → ✓ SAVED, or a warning while it keeps retrying
let _pillTimer = null;
function setSavePill(state){
  let el = document.getElementById('save-pill');
  if(!el){ el = document.createElement('div'); el.id = 'save-pill'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite'); document.body.appendChild(el); }
  clearTimeout(_pillTimer);
  const txt = {saving:'SAVING…', saved:'✓ SAVED', retry:'⚠ NOT SAVED YET · RETRYING', offline:'⚠ OFFLINE · WILL SAVE WHEN BACK', error:'⚠ NOT SAVED'}[state] || '';
  el.className = 'sp-'+state; el.textContent = txt; el.hidden = !txt;
  el.onclick = (state==='retry'||state==='offline'||state==='error') ? showSaveDetails : null;
  if(state==='retry' && _outbox.length) el.textContent = `⚠ NOT SAVED YET · RETRYING (${_outbox.length}) · TAP`;
  if(state==='saved') _pillTimer = setTimeout(()=>{ el.hidden = true; }, 1600);
}
function showSaveDetails(){
  document.getElementById('save-detail-modal')?.remove();
  const m = document.createElement('div'); m.id='save-detail-modal'; m.className='modal-overlay'; m.style.display='flex';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  const items = _outbox.filter(x=>!_isStatsItem(x)).map(x=>`${x.ops.map(o=>o.path.join(' › ')).join(', ')} · ${Math.max(1,Math.round(JSON.stringify(x.ops).length/1024))} KB · ${Math.round((Date.now()-x.at)/60000)} min ago`).slice(0,5);
  const statsN = _outbox.filter(_isStatsItem).length;
  if(statsN) items.push(`+ ${statsN} background stat update(s)`);
  items.push(`last reply from the league: ${_lastNetOk ? Math.round((Date.now()-_lastNetOk)/1000)+'s ago' : 'none yet'}`);
  m.innerHTML = `<div class="modal-box" style="max-width:360px;width:calc(100% - 32px)">
    <div style="font-family:var(--pixel);font-size:8px;color:#ff3b5c;margin-bottom:10px">⚠ WAITING TO SAVE</div>
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.9;color:var(--text2);margin-bottom:10px">${_outbox.length} change(s) are kept safe on this device and will keep retrying, even if you close the app. Screenshot this for the commissioner if it doesn't clear.</div>
    <div style="font-family:monospace;font-size:10px;line-height:1.5;color:var(--text3);background:var(--bg3);border-radius:6px;padding:8px;word-break:break-word;margin-bottom:12px">${escHtmlBB(_saveErr?.msg||'no error yet')}<br>${escHtmlBB(_saveErr?.at||'')}<br>${items.map(escHtmlBB).join('<br>')}</div>
    <button class="btn btn-primary btn-full" onclick="retrySavesNow();document.getElementById('save-detail-modal').remove()">TRY AGAIN NOW</button>
    ${/timed out|hung|Failed to fetch|NetworkError|Load failed/i.test(_saveErr?.msg||'') ? `<div style="font-family:var(--pixel);font-size:6px;line-height:1.9;color:var(--text2);margin:12px 0 8px">Still stuck? The phone's connection to the league can go stale. Restarting the app opens a fresh one — your change(s) above are kept and sent right after.</div>
    <button class="btn btn-secondary btn-full" onclick="restartForSave()">RESTART APP &amp; SEND</button>` : ''}
  </div>`;
  document.body.appendChild(m);
}
window.addEventListener('online', ()=>{ if(_outbox.length){ _wakeFlush?.(); flushOutbox(); } });
let _restartingForSave = false;
function restartForSave(){ _saveOutbox(); _restartingForSave = true; location.reload(); }
window.addEventListener('beforeunload', e=>{ if(_outbox.length && !_restartingForSave){ e.preventDefault(); e.returnValue = ''; } });

// Merge-safe AND race-safe: the write only lands if nobody else saved since we read
// (updated_at must still match). If someone did, re-read, re-merge and try again.
// What the current save is doing, for the "didn't save" message and the console
let _saveStep = '', _saveStepAt = 0;
const _setSaveStep = st => { _saveStep = st; _saveStepAt = Date.now(); };
// Dec 20: never save a league that has lost its rosters (that is how the real league got wiped)
function _leagueLooksEmpty(st){ return !IS_TEST && !!st && Object.keys(st.rosters||{}).length===0 && (st.managers||[]).length>2; }
function saveLeagueState(){
  if(_leagueLooksEmpty(leagueState)){ console.error('[save] refused: league has no rosters'); return Promise.resolve(); }
  if(_rpcMode !== false && _shadowJson) return commitLeague();
  return _saveLeagueBlob();
}
function _saveLeagueBlob(){
  _setSaveStep('waiting for an earlier sync to finish');
  return queueLeagueOp(async ()=>{
    _lastSaveOk = false; _saveTimedOut = false; const _t0 = Date.now();
    if(_staleReloading) return;
    logActiveChanges();
    if(_leagueBaseJson){ try{ _restoreOthersLineups(leagueState, JSON.parse(_leagueBaseJson)); }catch(e){} }
    for(let attempt=0; attempt<6; attempt++){
      const startJson = JSON.stringify(leagueState);
      _setSaveStep(`checking for others' changes (try ${attempt+1})`);
      const r = await fetchRemoteLeagueStateIfChanged();
      if(r && handleStaleClient(r.state)) return;
      _setSaveStep('merging');
      const toWrite = (r && _leagueBaseJson)
        ? merge3(JSON.parse(_leagueBaseJson), JSON.parse(startJson), r.state)
        : JSON.parse(startJson);
      toWrite.minBuild = Math.max(+toWrite.minBuild||0, APP_BUILD);
      const json = JSON.stringify(toWrite);
      let error, landed = true, newTs = null;
      _setSaveStep(`uploading ${Math.round(json.length/1024)} KB (try ${attempt+1})`);
      if(r && r.ts){
        const res = await db.from('leagues').update({state:json}).eq('id',LEAGUE_KEY).eq('updated_at', r.ts).select('updated_at');
        error = res.error; landed = !error && (res.data||[]).length > 0;
        if(landed) newTs = res.data[0].updated_at;
      } else {
        error = (await db.from('leagues').upsert({id:LEAGUE_KEY, state:json})).error;
      }
      if(error){ console.warn('[saveLeagueState] failed', error); showSaveFailed(error.message); return; }
      if(!landed && r){
        // No row came back: either someone saved first, or the row landed but wasn't returned
        const chk = await fetchRemoteLeagueStateWithTs();
        if(chk && JSON.stringify(chk.state)===json){ landed = true; newTs = chk.ts; }
        else if(chk && chk.ts === r.ts){
          // Nobody else saved, yet our write didn't land: the database refused it
          // (usually an expired sign-in on a long-open tab). Refresh the session once.
          if(attempt===0){ try{ await db.auth.refreshSession(); }catch(e){} continue; }
          console.warn('[saveLeagueState] write refused'); showSaveFailed('refused'); return;
        }
      }
      if(!landed){ console.info('[saveLeagueState] someone saved first — re-merging (attempt', attempt+1, ')'); continue; }
      // Adopt the merged result, keeping anything changed locally during the save
      _replaceLeagueState(merge3(JSON.parse(startJson), leagueState, toWrite));
      _leagueBaseJson = json;
      if(_rpcMode !== false) _shadowJson = JSON.stringify(leagueState);
      _leagueTs = newTs;   // null (unknown) → next pull/save downloads the row
      _lastSaveOk = true;
      console.info(`[saveLeagueState] saved in ${((Date.now()-_t0)/1000).toFixed(1)}s (try ${attempt+1}, ${Math.round(json.length/1024)} KB)`);
      return;
    }
    console.warn('[saveLeagueState] gave up after repeated conflicts');
    showSaveFailed('conflict');
  }, 45000, 'saveLeagueState');
}
// Loud warning when a change didn't reach the server, so nobody thinks it saved
function showSaveFailed(why){
  if(document.getElementById('save-failed-modal')) return;
  const m = document.createElement('div');
  m.id = 'save-failed-modal'; m.className = 'modal-overlay'; m.style.display = 'flex'; m.style.zIndex = '10050';
  m.innerHTML = `<div class="modal-box" style="max-width:340px;width:calc(100% - 32px);text-align:center">
    <div style="font-family:var(--pixel);font-size:9px;color:#ff3b5c;margin-bottom:12px">⚠ NOT SAVED</div>
    <div style="font-family:var(--pixel);font-size:6.5px;line-height:1.9;color:var(--text2);margin-bottom:16px">Your last change didn't reach the league. Tap RELOAD (sign in again if asked), then make the change again.</div>
    <button class="btn btn-primary btn-full" onclick="location.reload()">RELOAD</button>
  </div>`;
  document.body.appendChild(m);
  console.warn('[saveLeagueState] not saved:', why);
}

// A phone tab can sleep for days. When it wakes, pull right away (this also catches old code).
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState==='visible' && typeof currentUser!=='undefined' && currentUser && leagueState){ if(_outbox.length){ _wakeFlush?.(); flushOutbox(); } pullLeagueState(); }
});

// ── BALLDONTLIE INTEGRATION ──────────────────────────────────────────────────
const BDL_BASE = 'https://api.balldontlie.io/v1';
const BDL_CACHE_KEY = 'bdl_players_cache_v6'; // v6: name aliases (Ace Bailey, Mouhamed Gueye)
const BDL_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

async function loadBdlKey(){
  try{
    const {data} = await db.from('config').select('value').eq('key','bdl_api_key').maybeSingle();
    if(data?.value) bdlKey = data.value;
  }catch(e){ console.warn('BDL key fetch failed',e); }
}

// Endpoints our BDL plan isn't authorized for (401/403). Once refused, we stop
// calling them for the rest of the session — callers fall back to ESPN.
const bdlDeniedPaths = new Set();

async function bdlFetch(path, params={}){
  if(!bdlKey) return null;
  if(bdlDeniedPaths.has(path)) return null;
  const url = new URL(`${BDL_BASE}${path}`);
  Object.entries(params).forEach(([k,v])=>{
    if(Array.isArray(v)) v.forEach(i=>url.searchParams.append(k,i));
    else url.searchParams.set(k,v);
  });
  const res = await fetch(url, { headers:{ Authorization: bdlKey } });
  if(res.status === 401 || res.status === 403){
    bdlDeniedPaths.add(path);
    console.info(`[BDL] ${path} not included in current plan — using ESPN instead`);
    return null;
  }
  if(!res.ok){ console.warn('BDL error', res.status, path); return null; }
  return res.json();
}

async function bdlFetchAll(path, params={}){
  // Paginate through all results using cursor
  let cursor = 0;
  const all = [];
  while(true){
    const data = await bdlFetch(path, {...params, per_page:100, cursor});
    if(!data){ if(path==='/players/active' || path==='/player_injuries') return null; break; }   // Dec 22: a failed page = no partial injury report either   // Dec 20: a page failed (rate limit etc.) → no partial list (it wiped real players from PLAYERS for 24h)
    if(!data.data?.length) break;
    all.push(...data.data);
    cursor = data.meta?.next_cursor;
    if(!cursor) break;
  }
  return all;
}

// Convert BDL position string to short abbr
function bdlPos(p){ return (p||'').split('-')[0].toUpperCase()||'F'; }

// Convert BDL team abbreviation to our app abbr (they mostly match)
function bdlTeam(t){ return t?.abbreviation || ''; }

// Build a full name from BDL player object
function bdlName(p){ const n = `${p.first_name} ${p.last_name}`; return NAME_ALIASES[n] || n; }

// Load active players from BDL; cache in localStorage for 24h
async function loadBdlPlayers(){
  if(!bdlKey) return;

  // Check cache
  try{
    const cached = JSON.parse(localStorage.getItem(BDL_CACHE_KEY)||'null');
    if(cached && (Date.now()-cached.ts) < BDL_CACHE_TTL && (cached.players||[]).length >= BDL_MIN_PLAYERS){
      applyBdlPlayers(cached.players);
      loadBdlSeasonAverages(); // chain season stats load
      return;
    }
  }catch(e){}

  // Fetch fresh
  const raw = await bdlFetchAll('/players/active');
  if(!raw?.length || raw.length < BDL_MIN_PLAYERS){ if(raw) console.warn('[BDL] only', raw.length, 'active players came back; keeping the built-in list'); loadBdlSeasonAverages(); return; }

  const players = raw.map(p=>({
    bdlId: p.id,
    name: bdlName(p),
    pos: bdlPos(p.position),
    team: bdlTeam(p.team),
    ht: p.height||'',
    wt: p.weight ? parseInt(p.weight) : null,
    college: p.college||'',
    country: p.country||'United States',
    draftYear: p.draft_year||null,
    draftRound: p.draft_round||null,
    draftNumber: p.draft_number||null,
    yearsExp: p.years_experience ?? null, // 0 = true rookie this season
  }));

  try{
    localStorage.setItem(BDL_CACHE_KEY, JSON.stringify({ts:Date.now(), players}));
  }catch(e){}

  applyBdlPlayers(players);
  // Season averages need the player ID map — safe to kick off now that cache is written
  loadBdlSeasonAverages();
}

// Normalize a name for fuzzy matching: lowercase, remove punctuation, collapse spaces
// Names players actually go by (the data feed uses legal first names)
const NAME_ALIASES = { 'Airious Bailey':'Ace Bailey', 'Mouhamad Gueye':'Mouhamed Gueye' };
const _NAME_ALIAS_NORM = {};
function normName(n){
  const k = String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.\-']/g,'').replace(/\s+/g,' ').trim();
  if(!Object.keys(_NAME_ALIAS_NORM).length) for(const [a,b] of Object.entries(NAME_ALIASES)) _NAME_ALIAS_NORM[a.toLowerCase()] = b.toLowerCase();
  return _NAME_ALIAS_NORM[k] || k;
}

// Returns a short display name for a player — last name, stripping name suffixes (Jr., Sr., II, III, IV)
// e.g. "Michael Porter Jr." → "PORTER", "Jaren Jackson Jr." → "JACKSON"
const NAME_SUFFIXES = new Set(['jr','sr','ii','iii','iv','v']);
function playerShortName(fullName){
  const parts = (fullName||'').trim().split(/\s+/);
  // Strip trailing suffixes
  while(parts.length > 1 && NAME_SUFFIXES.has(parts[parts.length-1].replace(/\./g,'').toLowerCase())){
    parts.pop();
  }
  return (parts[parts.length-1]||fullName).toUpperCase();
}

// Dec 20: the active-player feed is ~530 players. Anything much smaller is a partial download and must never
// replace PLAYERS (it dropped Cade, Jabari Smith Jr. & co. from a phone, and ids fell back to the wrong "Jr.").
const BDL_MIN_PLAYERS = 400;
function applyBdlPlayers(bdlPlayers){
  if(!Array.isArray(bdlPlayers) || bdlPlayers.length < BDL_MIN_PLAYERS){ console.warn('[BDL] partial player list ignored', bdlPlayers&&bdlPlayers.length); return; }
  // BDL is the single source of truth for the active player pool.
  // We rebuild PLAYERS from bdlPlayers, preserving existing numeric IDs where possible
  // so that leagueState.rosters (which store IDs) keep working.

  // Build lookup of current PLAYERS by name → id (to preserve roster-safe IDs)
  const existingIdByName = {};
  const existingIdByNorm = {};
  PLAYERS.forEach(p=>{
    existingIdByName[p.name] = p.id;
    existingIdByNorm[normName(p.name)] = p.id;
  });

  // Assign an ID: preserve old static ID if name matches, otherwise generate from bdlId
  let maxId = PLAYERS.reduce((m,p)=>Math.max(m,p.id||0),0);
  const bdlIdOffset = 900000; // keep BDL-sourced IDs out of static range

  const newPlayers = bdlPlayers.map(bdl=>{
    const existId = existingIdByName[bdl.name] ?? existingIdByNorm[normName(bdl.name)];
    const id = existId ?? (bdl.bdlId ? bdl.bdlId + bdlIdOffset : ++maxId);

    // Preserve existing ppg/rpg/apg/spg/bpg — these get updated by applyBdlSeasonAverages
    const existing = PLAYERS.find(p=>p.id===existId);

    // Update PLAYER_INFO while we're here
    const draft = bdl.draftYear
      ? `${bdl.draftYear} R${bdl.draftRound||'?'} P${bdl.draftNumber||'?'}`
      : 'Undrafted';
    PLAYER_INFO[bdl.name] = {
      pos: bdl.pos || existing?.pos || 'F',
      ht: bdl.ht || PLAYER_INFO[bdl.name]?.ht || '',
      wt: bdl.wt || PLAYER_INFO[bdl.name]?.wt || null,
      age: PLAYER_INFO[bdl.name]?.age || null,
      yrs: bdl.yearsExp ?? PLAYER_INFO[bdl.name]?.yrs ?? null, // BDL years_experience wins
      college: bdl.college || PLAYER_INFO[bdl.name]?.college || '',
      draft,
      nat: bdl.country || PLAYER_INFO[bdl.name]?.nat || 'United States',
    };

    return {
      id,
      bdlId: bdl.bdlId ?? existing?.bdlId ?? null,
      name: bdl.name,
      pos:  bdl.pos  || existing?.pos  || 'F',
      team: bdl.team || existing?.team || '',
      yearsExp: bdl.yearsExp ?? existing?.yearsExp ?? null,
      draftYear: bdl.draftYear ?? existing?.draftYear ?? null,
      // stats preserved from existing PLAYERS entry; will be updated by season averages
      ppg: existing?.ppg ?? 0,
      rpg: existing?.rpg ?? 0,
      apg: existing?.apg ?? 0,
      spg: existing?.spg ?? 0,
      bpg: existing?.bpg ?? 0,
    };
  });

  if(!Object.keys(_BASE_BY_ID).length) PLAYERS.forEach(p=>{ _BASE_BY_ID[p.id] = {name:p.name, team:p.team}; });
  // Replace the PLAYERS array in-place (splice preserves references held by other code)
  PLAYERS.splice(0, PLAYERS.length, ...newPlayers);

  console.log(`BDL: rebuilt PLAYERS pool with ${PLAYERS.length} active players`);
  // Re-render draft/waiver lists now that yearsExp (rookie flag) is populated
  if(document.getElementById('draft-player-list')) renderDraftPlayerList();
  if(document.getElementById('waiver-player-list')) renderWaiverPlayerList();

  // If a player card is open, refresh it with updated data
  if(openPlayerCardName){
    const bdlEntry = bdlPlayers.find(p=>p.name===openPlayerCardName||normName(p.name)===normName(openPlayerCardName));
    if(bdlEntry) showPlayerCard(openPlayerCardName);
  }

  // Refresh portraits map with the updated team data
  loadPortraits();
}

// ── BDL SEASON AVERAGES → projected FP ───────────────────────────────────────
const BDL_AVG_CACHE_KEY = 'bdl_avgs_cache_v4'; // v4: name aliases (Mouhamed Gueye)
const BDL_AVG_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours (new days' box scores are added on the next load)

// This season's per-game averages for every player, built from BDL box scores.
// (BDL's /season_averages now takes one player per call, so a list of ids just errors.)
// Running totals are kept on the device and only the days since the last load are fetched,
// so a normal day costs a few requests. Averages need 3+ games before they replace projections.
const BDL_SEASON = 2026, BDL_SEASON_START = '2026-10-20';
const BDL_TOTALS_KEY = 'bdl_totals_2026_v1';
async function loadBdlSeasonAverages(){
  if(!bdlKey) return;
  try{
    const cached = JSON.parse(localStorage.getItem(BDL_AVG_CACHE_KEY)||'null');
    if(cached && cached.season===BDL_SEASON && (Date.now()-cached.ts) < BDL_AVG_CACHE_TTL){
      applyBdlSeasonAverages(cached.averages);
      return;
    }
  }catch(e){}

  // BDL player id → PLAYERS name
  const bdlIdMap = {};
  try{
    const pc = JSON.parse(localStorage.getItem(BDL_CACHE_KEY)||'null');
    if(pc && pc.players){
      const byName = {}, byNorm = {};
      pc.players.forEach(p=>{ byName[p.name]=p; byNorm[normName(p.name)]=p; });
      PLAYERS.forEach(p=>{
        const bdl = byName[p.name] || byNorm[normName(p.name)];
        if(bdl) bdlIdMap[bdl.bdlId ?? bdl.id] = p.name;
      });
    }
  }catch(e){}
  if(Object.keys(bdlIdMap).length === 0){
    console.warn('BDL season avgs: no player IDs available yet, skipping');
    _bdlAvgsResolve?.();
    return;
  }

  // Only finished days: everything through yesterday (ET)
  // (before 4 AM ET the previous night's late games may still be on, so count back one more day)
  const etYmd = d => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(d);
  const yesterday = etYmd(new Date(Date.now() - 28*3600*1000));
  let store = null;
  try{ store = JSON.parse(localStorage.getItem(BDL_TOTALS_KEY)||'null'); }catch(e){}
  if(!store || store.season!==BDL_SEASON) store = {season:BDL_SEASON, through:null, totals:{}};
  const nextDay = d => { const x = new Date(d+'T12:00:00Z'); x.setUTCDate(x.getUTCDate()+1); return x.toISOString().slice(0,10); };
  const from = store.through ? nextDay(store.through) : BDL_SEASON_START;
  if(from <= yesterday){
    const fresh = {}; let cursor = 0, ok = true;
    try{
      for(let page=0; page<200; page++){
        const params = {'seasons[]':BDL_SEASON, start_date:from, end_date:yesterday, per_page:100};
        if(cursor) params.cursor = cursor;
        const res = await bdlFetch('/stats', params);
        if(!res?.data){ ok = false; break; }
        for(const r of res.data){
          if(r.game?.postseason) continue;
          const [mm,ss] = String(r.min||'0').split(':'); const min = (+mm||0)+((+ss||0)/60);
          if(min<=0) continue;
          const id = r.player?.id ?? r.player_id; if(id==null) continue;
          const t = fresh[id] ||= {gp:0,min:0,pts:0,reb:0,ast:0,stl:0,blk:0,fgm:0,fga:0,ftm:0,fta:0,fg3m:0,to:0};
          t.gp++; t.min+=min; t.pts+=r.pts||0; t.reb+=r.reb||0; t.ast+=r.ast||0; t.stl+=r.stl||0; t.blk+=r.blk||0;
          t.fgm+=r.fgm||0; t.fga+=r.fga||0; t.ftm+=r.ftm||0; t.fta+=r.fta||0; t.fg3m+=r.fg3m||0; t.to+=r.turnover||0;
        }
        cursor = res.meta?.next_cursor; if(!cursor) break;
      }
    }catch(e){ ok = false; console.warn('BDL season avgs: stats fetch failed', e); }
    // All-or-nothing, so a half-loaded day is never counted twice
    if(ok){
      for(const [id,t] of Object.entries(fresh)){
        const T = store.totals[id] ||= {gp:0,min:0,pts:0,reb:0,ast:0,stl:0,blk:0,fgm:0,fga:0,ftm:0,fta:0,fg3m:0,to:0};
        for(const k of Object.keys(t)) T[k] += t[k];
      }
      store.through = yesterday;
      try{ localStorage.setItem(BDL_TOTALS_KEY, JSON.stringify(store)); }catch(e){}
    }
  }

  const averages = {};
  for(const [id,T] of Object.entries(store.totals)){
    const playerName = bdlIdMap[String(id)]; if(!playerName || !T.gp) continue;
    const g = T.gp, avg = k => T[k]/g;
    const fp = calcFP({pts:avg('pts'),reb:avg('reb'),ast:avg('ast'),stl:avg('stl'),blk:avg('blk'),fgm:avg('fgm'),fga:avg('fga'),ftm:avg('ftm'),fta:avg('fta'),to:avg('to'),flagrant:0,technical:0});
    averages[playerName] = {
      fpPG: Math.round(fp*10)/10, gp: g,
      pts: avg('pts'), reb: avg('reb'), ast: avg('ast'), stl: avg('stl'), blk: avg('blk'),
      fg3m: avg('fg3m'), ftm: avg('ftm'), min: avg('min'),
    };
  }
  if(!Object.keys(averages).length){ _bdlAvgsResolve?.(); return; }
  try{ localStorage.setItem(BDL_AVG_CACHE_KEY, JSON.stringify({ts: Date.now(), season:BDL_SEASON, averages})); }catch(e){}
  applyBdlSeasonAverages(averages);
}

let _bdlAvgsResolve; const bdlAvgsReady = new Promise(r=>_bdlAvgsResolve=r); // themed duels (3PM/FTM) wait on this
function applyBdlSeasonAverages(averages){
  // Populate BDL_STATS — the single source of truth for live FP projections.
  // Also update ppg/rpg/apg/spg/bpg on PLAYERS entries so duel subtitles and
  // estimateFpPG() work off real numbers.
  let updated = 0;
  for(const [name, avg] of Object.entries(averages)){
    if(avg.gp < 3) continue;  // only trust averages with meaningful sample size
    BDL_STATS[name] = avg;

    // Update the PLAYERS entry's raw stats so all per-game displays are current
    const p = PLAYERS.find(x=>x.name===name);
    if(p){
      p.ppg = avg.pts  ?? p.ppg;
      p.rpg = avg.reb  ?? p.rpg;
      p.apg = avg.ast  ?? p.apg;
      p.spg = avg.stl  ?? p.spg;
      p.bpg = avg.blk  ?? p.bpg;
      if(avg.fg3m!=null) p.tpg = avg.fg3m;
      if(avg.ftm!=null)  p.ftpg = avg.ftm;
    }
    updated++;
  }
  _bdlAvgsResolve?.();
  console.log(`BDL season avgs: loaded FP projections for ${updated} players (total pool: ${PLAYERS.length})`);
  // Re-render Draft page if it's open so sorting reflects new data
  if(document.getElementById('draft-screen')?.classList.contains('active')){
    renderFantasyDraftPane();
  }
}

// ── BDL INJURY STATUS ────────────────────────────────────────────────────────
// Fetches current injury report from BDL /player_injuries endpoint.
// Populates module-level BDL_INJURIES: { playerName → {status, description} }
// Status values from BDL: "Out", "Day-To-Day", "Questionable", etc.
// Cached in localStorage for 1 hour (injury status changes throughout the day).
const BDL_INJURY_CACHE_KEY = 'bdl-injuries-2027-v3'; // bumped to force fresh fetch
let bdlInjuriesReady = null; // promise for the first injury load (Duel generation waits on it)
const BDL_INJURY_CACHE_TTL = 15 * 60 * 1000; // 15 min — game-day OUT calls come late

/* Dec 22: share a freshly fetched report once someone is signed in (the first fetch happens before sign-in) */
function shareInjuries(){ const f=window._injFresh; if(!f || f.shared || !currentUser) return;
  f.shared=true; db.from('leagues').upsert({id:f.id, state:JSON.stringify({ts:f.ts, injuries:f.injuries})},{onConflict:'id'}).then(r=>{ if(r&&r.error){ f.shared=false; window._injShareErr=r.error.message; } },e=>{ f.shared=false; window._injShareErr=String(e); }); }
setInterval(shareInjuries, 20000);
async function loadBdlInjuries(){
  if(!bdlKey){ window._injErr='no feed key yet'; clearTimeout(loadBdlInjuries._t); loadBdlInjuries._t=setTimeout(loadBdlInjuries, 5000); }   // Dec 22: key not loaded yet → try again shortly (it used to wait 15 min)
  // Check cache
  try{
    const cached = JSON.parse(localStorage.getItem(BDL_INJURY_CACHE_KEY)||'null');
    if(cached && (Date.now()-cached.ts) < BDL_INJURY_CACHE_TTL && Object.keys(cached.injuries||{}).length >= 15){
      applyBdlInjuries(cached.injuries);
      return;
    }
  }catch(e){}
  // Dec 22: shared copy in the league database. Desktop browsers that can't reach the feed (blocked or rate-limited)
  // read the copy any phone saved in the last 30 min; whoever fetches a fresh report saves it for everyone.
  const SHARED_ID = (typeof LEAGUE_KEY!=='undefined'?LEAGUE_KEY:'nba-arcade-2027')+':injuries';
  let shared = null;
  try{
    const {data} = await db.from('leagues').select('state').eq('id',SHARED_ID).maybeSingle();
    shared = data?.state ? (typeof data.state==='string' ? JSON.parse(data.state) : data.state) : null;
    if(shared && Date.now()-shared.ts < 30*60*1000 && Object.keys(shared.injuries||{}).length >= 15){
      window._injSrc='shared'; applyBdlInjuries(shared.injuries);
      try{ localStorage.setItem(BDL_INJURY_CACHE_KEY, JSON.stringify({ts:shared.ts, injuries:shared.injuries})); }catch(e){}
      return;
    }
  }catch(e){ window._injErr='shared: '+(e.message||e); }
  try{
    const raw = await bdlFetchAll('/player_injuries');
    if(!raw?.length || raw.length < 15){ window._injErr='feed: '+(raw?`only ${raw.length} players`:'no answer'); if(shared?.injuries && Object.keys(shared.injuries).length>=15){ window._injSrc='shared (old)'; applyBdlInjuries(shared.injuries); } }
    // Dec 20: a rate-limited/partial report (the feed is ~100 players) wiped everyone's injury tags; keep the old one, retry soon
    if(!raw?.length || raw.length < 15){ console.warn('[injuries] partial report', raw&&raw.length); setTimeout(loadBdlInjuries, 90000); return; }
    const injuries = {};
    for(const item of raw){
      const name = item.player ? bdlName(item.player) : null;
      if(!name) continue;
      injuries[name] = {
        status: item.status || 'Out',
        description: item.return_date ? `Est. return ${item.return_date}` : (item.description||''),
        returnDate: item.return_date || '',          // Dec 21: kept for the player profile's injury report
        note: item.description || item.short_comment || item.long_comment || '',
      };
    }
    try{ localStorage.setItem(BDL_INJURY_CACHE_KEY, JSON.stringify({ts:Date.now(), injuries})); }catch(e){}
    window._injSrc='feed'; window._injErr=''; applyBdlInjuries(injuries);
    window._injFresh={id:SHARED_ID, ts:Date.now(), injuries, shared:false}; shareInjuries();
  }catch(e){ window._injErr='feed: '+(e.message||e); console.warn('[loadBdlInjuries] failed:', e);
    if(shared?.injuries && Object.keys(shared.injuries).length>=15){ window._injSrc='shared (old)'; applyBdlInjuries(shared.injuries); } }
}

function applyBdlInjuries(injuries){
  window._injAt = Date.now(); window._injN = Object.keys(injuries||{}).length;   // Dec 22: shown to Dave/Dan in Profile
  // Write into module-level BDL_INJURIES (no leagueState dependency — fires before auth)
  Object.keys(BDL_INJURIES).forEach(k => delete BDL_INJURIES[k]);
  Object.assign(BDL_INJURIES, injuries);
  // Re-render any open screens that show injury badges
  if(document.getElementById('draft-player-list')) renderDraftPlayerList();
  if(document.getElementById('waiver-player-list')) renderWaiverPlayerList();
  if(document.getElementById('rosters-content')) renderRostersScreen();
  renderLineupPreview();
  renderMyRosterList();
  renderNewsBanner();
  maybeSwapInjuredDuel();
}

// Returns injury info for a player name, or null
function getInjuryStatus(playerName){
  return BDL_INJURIES[playerName] || null;
}

// Single source of truth for interpreting a BDL injury status.
// BDL statuses seen: "Out", "Doubtful", "Questionable", "Probable", "Day-To-Day".
function injuryInfo(playerName){
  const inj = getInjuryStatus(playerName);
  if(!inj) return null;
  const s = (inj.status||'').toLowerCase();
  if(/^available/.test(s)) return null; // "Available" = cleared to play, not an injury
  let label, color;
  if(s.includes('out'))            { label='OUT';  color='#e53e3e'; }
  else if(s.includes('doubt'))     { label='DOUBT';color='#dd6b20'; }
  else if(s.includes('question'))  { label='Q';    color='#d69e2e'; }
  else if(s.includes('probable'))  { label='PROB'; color='#38a169'; }
  else if(s.includes('day'))       { label='DTD';  color='#d69e2e'; }
  else                             { label=(inj.status||'INJ').toUpperCase().slice(0,5); color='#d69e2e'; }
  return { label, color, isOut: label==='OUT', title: (inj.description||inj.status||'').replace(/"/g,"'") };
}

// Daily Duel eligibility: anyone on the injury report is excluded unless Probable
// (OUT, Doubtful, Questionable and Day-To-Day players might not play).
function isDuelInjuryRisk(playerName){
  const i = injuryInfo(playerName);
  return !!i && i.label !== 'PROB';
}

// Small colored badge for player rows. Empty string if healthy.
function injuryBadgeHtml(playerName){
  const i = injuryInfo(playerName);
  if(!i) return '';
  return `<span title="${i.title}" style="background:${i.color};color:#fff;font-family:var(--pixel);font-size:4.5px;padding:1px 4px;border-radius:3px;margin-left:4px;cursor:help">${i.label}</span>`;
}

async function loadPortraits(){
  // Build portrait URLs from Supabase Storage.
  // URL pattern: /player-portraits/{TEAM}/{Player Name}.jpeg
  // PLAYERS is now BDL-driven so team abbreviations are current-season accurate.
  // Images that don't exist in Storage 404 silently (img onerror falls back to initials).
  playerPortraits = {};
  for(const p of PLAYERS){
    if(!p.team) continue;
    playerPortraits[p.name] = portraitUrl(p.team, p.name);
  }
}

// savePortraits() removed — portraits now served directly from Supabase Storage URLs

async function loadManagerProfile(){
  if(!currentUser) return;
  const {data}=await db.from('managers').select('*').eq('user_id',currentUser.id).maybeSingle();
  myProfile=data||null;
  // Restore avatar from localStorage cache in case Supabase photo is missing
  if(myProfile){
    try{
      const cached=JSON.parse(localStorage.getItem(`avatar-${myProfile.id}`)||'null');
      if(cached){
        if(cached.photo && !myProfile.photo) myProfile.photo=cached.photo;
        if(cached.icon && !myProfile.icon) myProfile.icon=cached.icon;
        if(cached.color) myProfile.color=cached.color;
      }
    }catch(e){}
  }
  // If no profile row yet and auto-seeded from invite signup, create one
  if(!myProfile){
    const name=currentUser.user_metadata?.display_name||currentUser.email.split('@')[0];
    const color=avatarColor(Math.floor(Math.random()*10));
    const {data:newRow}=await db.from('managers').insert({
      user_id:currentUser.id, email:currentUser.email,
      display_name:name, color, team_name:randomTeamName(),
      is_commissioner:currentUser.email===COMMISSIONER_EMAIL
    }).select().single();
    myProfile=newRow||null;
  }
}

const DEFAULT_TEAM_NAMES=[
  'Ankle Breakers','Rim Runners','Bucket Getters','Court Jesters',
  'Alley-Oop Squad','Fast Break FC','Triple Threat','Buzzer Beaters',
  'Paint Dominators','Dunk Dynasty','Full Court Press','Steal & Deal',
  'The Bricklayers','Pick & Roll Posse','Swish Factory'
];
function randomTeamName(){
  return DEFAULT_TEAM_NAMES[Math.floor(Math.random()*DEFAULT_TEAM_NAMES.length)];
}

function defaultLeagueState(){
  return {
    season:'2026-27',
    currentRun:1,
    rosters:{},         // {managerId: [pid,...]}
    active:{},          // {managerId: [pid,...]}  — 8 active players
    inactive:{},        // {managerId: [pid,...]}  — 2 inactive
    playerStats:{},     // {key: {pid,date,gameId,fp,...}}
    activeSnapshots:{}, // {dateStr: {managerId: [pids]}} — daily snapshot of active lineups when stats saved
    activeLog:{},       // {managerId: [{ts:ISO, active:[pids]}]} — append-only log of every lineup change
    waiverLog:{},       // {managerId: [{pid,date,type:'add'|'drop'},...]}
    waiverWeekCount:{}, // {managerId_weekStart: count}
    matchups:{},        // {runId: [{week,home,away,homeFP,awayFP,winner},...]}
    schedule:{},        // {runId: [[{home,away},...],...]}
    duelHistory:{},     // legacy — kept for migration
    duels:{},           // {dateKey: {pid1,pid2,stat,prompt,result,score1,score2,picks}}
    duelStreaks:{},     // {managerId: {streak,lastDate,totalCorrect}}
    superlatives:{},    // weekly/run winners
    // Weekly Line-Up Challenge
    wlc:{
      weeks:{},         // {weekKey: {theme,pool,tipoffTime,status:'pending'|'active'|'locked'|'final'}}
      lineups:{},       // {weekKey: {managerId: {picks:[name,...], swaps:[{from,to,time},...]}}}
      results:{},       // {weekKey: {scores:{managerId:fp}, winner:[id,...], best5:[name,...], bestUser:{name,fp}}}
      standings:{},     // {managerId: {wins:0, totalFP:0}}
    },
  };
}

function getMyId(){ return myProfile?.id; }
function getMyRoster(){ return (leagueState.rosters||{})[getMyId()] || []; }
function getMyActive(){ return (leagueState.active||{})[getMyId()] || []; }
function getIrSlot(mid){ return (leagueState.ir||{})[mid] || null; } // single player id or null
function effectiveRosterSize(mid){ return ROSTER_SIZE + (getIrSlot(mid) ? 1 : 0); } // 11 if IR occupied
function getMyInactive(){ return (leagueState.inactive||{})[getMyId()] || []; }
function allManagers(){
  // Returns list of manager rows from leagueState (populated by admin)
  return leagueState.managers || [];
}

// ── FP SCORING HELPERS ───────────────────────────────────────────────────────
let livePlayerStats = {};  // {pid: {fp, pts, reb, ast, stl, blk, to, live, gameId}}
let liveGamesActive = false;

// Saved stat lines grouped by player, rebuilt only when playerStats changes (new object or
// new lines). Before this, every lookup scanned all ~1,200 lines, and default lineups sorted
// rosters with those lookups thousands of times per screen — seconds of frozen page.
let _statsIdx = null;
function statsByPid(){
  const ps = leagueState?.playerStats || {};
  const n = Object.keys(ps).length;
  if(_statsIdx && _statsIdx.obj === ps && _statsIdx.n === n) return _statsIdx.map;
  const map = new Map();
  for(const v of Object.values(ps)){ const k = String(v.pid); let a = map.get(k); if(!a) map.set(k, a = []); a.push(v); }
  _statsIdx = {obj:ps, n, map};
  return map;
}
function playerSavedFP(pid){
  return (statsByPid().get(String(pid))||[])
    .filter(s=>s.pid===pid)
    .reduce((sum,s)=>sum+(s.fp||0),0);
}

// Rule: at most ONE saved stat line per player per date, whichever source
// (BDL or ESPN) saved it first. Game IDs differ between sources, so we key on pid+date.
function savedPidDateSet(){
  const set = new Set();
  for(const v of Object.values(leagueState.playerStats||{})) set.add(`${v.pid}_${v.date}`);
  return set;
}

// Is this live/finished game line already counted in saved stats?
function liveAlreadySaved(pid, live){
  return (statsByPid().get(String(pid))||[]).some(s =>
    ((s.gameId && String(s.gameId)===String(live.gameId)) || (live.dateStr && String(s.date)===String(live.dateStr))));
}

function playerTotalFP(pid){
  const saved = playerSavedFP(pid);
  const live  = livePlayerStats[pid];
  if(live && !liveAlreadySaved(pid, live)) return +(saved + (live.fp||0)).toFixed(1);
  return +saved.toFixed(1);
}

// Games behind playerTotalFP: saved stat lines plus tonight's unsaved live game
function playerGamesPlayed(pid){
  let n = (statsByPid().get(String(pid))||[]).filter(s=>s.pid===pid).length;
  const live = livePlayerStats[pid];
  if(live && !liveAlreadySaved(pid, live)) n++;
  return n;
}
// Compact FP columns: TOT (bright) and AVG per game (dim), fixed widths so rows line up.
// fpColsHead() goes once above a list, right-aligned over the same columns.
function fpColsHtml(tot, gp, size){
  const avg = gp ? (tot/gp).toFixed(1) : '—';
  return `<div class="fpc${size==='sm'?' sm':''}"><span class="fpc-tot${tot>0?'':' zero'}">${fpT(tot)}</span><span class="fpc-avg">${avg}</span></div>`;
}
// Match-up box: FP this week + the player's FULL-SEASON average per game
function fpColsPairSmHtml(weekFp, pid){
  const gp = playerGamesPlayed(pid), avg = gp ? playerTotalFP(pid)/gp : null;
  return `<div class="fpc sm"><span class="fpc-tot${weekFp>0?'':' zero'}">${fpT(weekFp)}</span><span class="fpc-avg">${avg==null?'—':avg.toFixed(1)}</span></div>`;
}
// Value + per-game average given explicitly (WEEK mode: week FP + season avg)
function fpColsPairHtml(val, avg){
  return `<div class="fpc"><span class="fpc-tot${val>0?'':' zero'}">${fpT(val)}</span><span class="fpc-avg">${avg==null?'—':(+avg).toFixed(1)}</span></div>`;
}
// Rosters: WEEK | FALL switch over the FP columns (remembered per browser)
let rostersFpMode = (()=>{ try{ return localStorage.getItem('nba-fpmode')||'week'; }catch(e){ return 'week'; } })();
function setRostersFpMode(m){ rostersFpMode = m; try{ localStorage.setItem('nba-fpmode', m); }catch(e){} renderRostersScreen(); }
function fpToggleHead(){
  const b = (m,l) => `<button class="fpt${rostersFpMode===m?' on':''}" onclick="setRostersFpMode('${m}')">${l}</button>`;
  return `<div class="fpc fpc-head"><span class="fpc-lbl"><span class="fpt-wrap">${b('day','DAY')}${b('week','WEEK')}${b('fall','FALL')}</span></span><span class="fpc-tot">${rostersFpMode==='day'?'DAY':rostersFpMode==='week'?'WEEK':'TOT'}</span><span class="fpc-avg">FP/G</span></div>`;
}
function fpColsHead(label, size){
  return `<div class="fpc fpc-head${size==='sm'?' sm':''}">${label?`<span class="fpc-lbl">${label}</span>`:''}<span class="fpc-tot">TOT</span><span class="fpc-avg">FP/G</span></div>`;
}

function rosterFP(pids){
  return pids.reduce((s,pid)=>s+playerTotalFP(pid),0);
}

// Snapshot the active lineup for every manager on a given dateStr (YYYYMMDD).
// Called once per date the first time stats for that date are saved.
function snapshotActiveLineups(dateStr){
  if(!leagueState.activeSnapshots) leagueState.activeSnapshots = {};
  if(leagueState.activeSnapshots[dateStr]) return; // already snapshotted
  const snap = {};
  for(const m of (leagueState.managers||[])){
    const mid = m.id;
    snap[mid] = [...((leagueState.active||{})[mid] || autoActiveFor(mid))];
  }
  leagueState.activeSnapshots[dateStr] = snap;
}

// Return the active lineup for a manager at a given game date (YYYYMMDD).
// Uses activeLog (most accurate), falls back to activeSnapshots, then
// falls back to current active/inactive (for pre-log data).
const _etDayCache = new Map();
function _etDayOfTs(ts){
  let d = _etDayCache.get(ts); if(d) return d;
  d = new Date(ts).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
  _etDayCache.set(ts, d); return d;
}
// A player this manager dropped before that day can't score for him, even if a stale save
// left him in the lineup list (a "ghost" starter).
function _droppedBefore(mid, dateStr){
  const out = new Set(), wl = (leagueState.waiverLog||{})[mid] || [];
  const last = {};
  // Same-day pickups count (a player re-added that day is his again); same-day drops don't (dropped after his game)
  // (from Dec 1 on; earlier weeks are already settled and stay as they were scored)
  const sameDayAdds = dateStr >= '20261201';
  /* Dec 29 (Dave: Maxey Lads showed 0 FP): a new run starts from its draft, so drops from an earlier run don't count.
     Pritchard and Barrett had been dropped in the Fall; re-drafted for the Winter, they were still treated as dropped
     and their FP never counted. Trades count too: a player traded away is gone, one traded in is his. */
  const run = RUNS.find(r => dateStr >= r.start.replace(/-/g,'') && dateStr <= r.end.replace(/-/g,'')) || [...RUNS].reverse().find(r => r.start.replace(/-/g,'') <= dateStr);
  const runStart = run ? run.start.replace(/-/g,'') : '0';
  const tl = (leagueState.tradeLog||[]).flatMap(t => [...(String(t.from)===String(mid)?(t.give||[]).map(pid=>({pid, type:'drop'})):[]), ...(String(t.from)===String(mid)?(t.get||[]).map(pid=>({pid, type:'add'})):[]),
    ...(String(t.to)===String(mid)?(t.get||[]).map(pid=>({pid, type:'drop'})):[]), ...(String(t.to)===String(mid)?(t.give||[]).map(pid=>({pid, type:'add'})):[])].map(x=>({...x, date:t.date, ts:t.ts})));
  for(const e of [...wl, ...tl]){ if(!e || e.date==null || e.undone) continue;   /* a move the commissioner undid never happened */ const d = String(e.date); if(d < runStart) continue; if(d > dateStr || (d === dateStr && !(sameDayAdds && e.type === 'add'))) continue;
    const k = String(e.pid), t = e.ts || d; if(!last[k] || t >= last[k].t) last[k] = {type:e.type, t}; }
  for(const [k, v] of Object.entries(last)) if(v.type==='drop') out.add(k);
  return out;
}
function activeLineupOnDate(mid, dateStr){
  const list = _activeLineupOnDateRaw(mid, dateStr);
  const gone = _droppedBefore(mid, dateStr);
  return gone.size ? list.filter(id=>!gone.has(String(id))) : list;
}
function _activeLineupOnDateRaw(mid, dateStr){
  // Commissioner-confirmed lineup for this date always wins (used to repair history)
  const ov = (leagueState.lineupOverrides||{})[dateStr]?.[mid];
  if(ov) return ov;
  // Try the append-only log first — find last entry on or before game date
  const log = (leagueState.activeLog||{})[mid];
  if(log && log.length > 0){
    // A log entry belongs to the Eastern-time day it was made on. Compare ET dates, not the
    // device's own clock: on a phone in Central or Pacific time, "11:59 PM that day" lands after
    // the next midnight-ET lineup and every day picked up the NEXT day's lineup.
    // The latest entry by time, not by place in the list: a save that arrived late is added at the end
    // but keeps the time the change was made.
    let best = null;
    for(let i = log.length-1; i >= 0; i--){
      if(_etDayOfTs(log[i].ts) <= dateStr && (!best || log[i].ts > best.ts)) best = log[i];
    }
    if(best) return best.active;
    // All log entries are after game date — lineup hadn't been touched yet,
    // so use the very first log entry as the "original" lineup
    return log[0].active;
  }
  // Fall back to snapshot if available
  const snap = (leagueState.activeSnapshots||{})[dateStr]?.[mid];
  if(snap) return snap;
  // Last resort: use current active/inactive. This is only accurate if the
  // manager never changed their lineup — acceptable for the first week only.
  return (leagueState.active||{})[mid] || autoActiveFor(mid);
}

// Total FP a manager has earned this week, correctly accounting for lineup changes.
// A player earns FP only if they were ACTIVE on the day their game was played.
function managerFP(mid){
  const weekStart = currentWeekStart();
  const today = todayKey().replace(/-/g,''); // YYYYMMDD
  const stats = leagueState.playerStats || {};
  const currentActive = (leagueState.active||{})[mid] || autoActiveFor(mid);

  let total = 0;
  // Sum saved stats from this week
  for(const entry of Object.values(stats)){
    const entryDate = entry.date ? String(entry.date) : null;
    if(!entryDate || entryDate.length !== 8) continue;
    const y = parseInt(entryDate.slice(0,4)), mo = parseInt(entryDate.slice(4,6))-1, dy = parseInt(entryDate.slice(6,8));
    const entryDateObj = new Date(y, mo, dy);
    if(entryDateObj < weekStart) continue; // before this week
    // Get the lineup that was active on the day this player's game was played
    const activeThatDay = activeLineupOnDate(mid, entryDate);
    const pid = entry.pid;
    if(!activeThatDay.includes(pid) && !activeThatDay.map(Number).includes(pid)) continue;
    total += entry.fp || 0;
  }

  // Add live stats for players active right now (today, game in progress, not yet saved)
  for(const pid of currentActive){
    const live = livePlayerStats[pid];
    if(!live) continue;
    if(!liveAlreadySaved(pid, live)) total += live.fp || 0;
  }

  return +total.toFixed(1);
}

// Auto-select top 8 by season FP if user hasn't set lineup (excludes IR player)
const _autoActiveMemo = new Map();
function autoActiveFor(mid){
  const roster=(leagueState.rosters||{})[mid]||[];
  const irPid=getIrSlot(mid);
  statsByPid();
  const key = `${mid}|${roster.join(',')}|${irPid}`, c = _autoActiveMemo.get(key);
  if(c && c.idx === _statsIdx && c.live === livePlayerStats) return [...c.v];
  const tot = new Map(roster.map(p=>[p, playerTotalFP(p)]));
  const v = [...roster].filter(p=>p!==irPid).sort((a,b)=>tot.get(b)-tot.get(a)).slice(0,ACTIVE_SIZE);
  _autoActiveMemo.set(key, {idx:_statsIdx, live:livePlayerStats, v});
  return [...v];
}

// ── LIVE STATS (BallDontLie primary, ESPN fallback) ──────────────────────────
const NBA_SEASON_START = new Date('2026-10-20');
const NBA_SEASON_END   = new Date('2027-07-01');

// Match a BDL player name + team to our PLAYERS array
function matchBdlPlayer(firstName, lastName, teamAbbr){
  const full = `${firstName} ${lastName}`.toLowerCase();
  const last = lastName.toLowerCase();
  return PLAYERS.find(p=>p.name.toLowerCase()===full) ||
    PLAYERS.find(p=>p.team===teamAbbr && p.name.toLowerCase()===full) ||
    PLAYERS.find(p=>p.team===teamAbbr && p.name.split(' ').pop().toLowerCase()===last &&
      PLAYERS.filter(x=>x.team===teamAbbr&&x.name.split(' ').pop().toLowerCase()===last).length===1);
}

// Parse BDL /stats rows (one row per player per game) for FINAL games only.
// Returns { [pid]: {fp, pts, reb, ..., gameId, dateStr} }. Matches by BDL player ID.
function parseBdlStatRows(rows){
  const byBdlId = {};
  for(const p of PLAYERS) if(p.bdlId) byBdlId[p.bdlId] = p;
  const stats = {};
  for(const r of rows){
    if(r.game?.status !== 'Final') continue;
    const min = String(r.min ?? '');
    if(!min || /^0+(:0+)?$/.test(min)) continue; // DNP
    const bp = r.player || {};
    const matched = byBdlId[bp.id] || matchBdlPlayer(bp.first_name||'', bp.last_name||'', r.team?.abbreviation||'');
    if(!matched) continue;
    const pts=r.pts||0, reb=r.reb||0, ast=r.ast||0, stl=r.stl||0, blk=r.blk||0;
    const to=r.turnover||0, fgm=r.fgm||0, fga=r.fga||0, ftm=r.ftm||0, fta=r.fta||0;
    const tpm=r.fg3m||0, tpa=r.fg3a||0, flagrant=0, technical=0;
    const fp = calcFP({pts,reb,ast,stl,blk,fgm,fga,ftm,fta,to,flagrant,technical});
    stats[matched.id] = {fp,pts,reb,ast,stl,blk,to,tpm,tpa,fgm,fga,ftm,fta,flagrant,technical,
      name: matched.name, gameId: String(r.game.id), dateStr: String(r.game.date||'').split('T')[0].replace(/-/g,''), source:'bdl'};
  }
  return stats;
}

// ESPN fallback box score fetch (unchanged logic)
// Finished games barely change: re-read each at most every 30 minutes, not every minute
const _finalBoxCache = {};
async function fetchBoxScoreESPNCached(eventId, isFinal){
  const c = _finalBoxCache[eventId];
  if(isFinal && c && Date.now() - c.at < 30*60*1000) return c.stats;
  const stats = await fetchBoxScoreESPN(eventId);
  if(isFinal && stats && Object.keys(stats).length) _finalBoxCache[eventId] = {stats, at:Date.now()};
  return stats;
}
async function fetchBoxScoreESPN(eventId){
  const res=await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${eventId}`);
  const data=await res.json();
  const box=data?.boxscore;
  if(!box) return {};
  const stats={};
  const espnIdToPid={}; // ESPN athlete id → our pid, for play-by-play foul attribution
  for(const teamData of (box.players||[])){
    const teamAbbr=espnToAbbr(teamData?.team?.abbreviation||'');
    for(const grp of (teamData.statistics||[])){
      // Read columns by their labels — ESPN has reordered them before
      const L=(grp.labels||[]).map(x=>String(x).toUpperCase());
      const col=(lbl,fallback)=>{ const i=L.indexOf(lbl); return i>=0?i:fallback; };
      const iP=col('PTS',1), iFG=col('FG',2), i3=col('3PT',3), iFT=col('FT',4), iR=col('REB',5), iA=col('AST',6), iTO=col('TO',7), iS=col('STL',8), iB=col('BLK',9);
      for(const a of (grp.athletes||[])){
        const name=a?.athlete?.displayName||'';
        const s=a?.stats||[];
        if(!s.length||/^DN[PD]/i.test(String(s[0]))) continue;
        const pts=parseInt(s[iP])||0;
        const [fgm,fga]=parseSplit(s[iFG]);
        const [ftm,fta]=parseSplit(s[iFT]);
        const reb=parseInt(s[iR])||0;
        const ast=parseInt(s[iA])||0;
        const to =parseInt(s[iTO])||0;
        const stl=parseInt(s[iS])||0;
        const blk=parseInt(s[iB])||0;
        const [tpm,tpa]=parseSplit(s[i3]);
        const flagrant=0, technical=0;
        const fp=calcFP({pts,reb,ast,stl,blk,fgm,fga,ftm,fta,to,flagrant,technical});
        const nameLow=name.toLowerCase();
        const matched=
          PLAYERS.find(p=>p.team===teamAbbr && p.name.toLowerCase()===nameLow) ||
          PLAYERS.find(p=>{
            if(p.team!==teamAbbr) return false;
            const [pF,pL]=[p.name.split(' ')[0].toLowerCase(),p.name.split(' ').pop().toLowerCase()];
            const [eF,eL]=[nameLow.split(' ')[0],nameLow.split(' ').pop()];
            return pF===eF && pL===eL;
          }) ||
          PLAYERS.find(p=>{
            if(p.team!==teamAbbr) return false;
            const pL=p.name.split(' ').pop().toLowerCase();
            const eL=nameLow.split(' ').pop();
            const sameTeamLast=PLAYERS.filter(x=>x.team===teamAbbr&&x.name.split(' ').pop().toLowerCase()===pL);
            return pL===eL && sameTeamLast.length===1;
          });
        if(matched){
          stats[matched.id]={fp,pts,reb,ast,stl,blk,fgm,fga,ftm,fta,to,flagrant,technical,tpm,tpa,name:matched.name};
          if(a?.athlete?.id) espnIdToPid[String(a.athlete.id)]=matched.id;
        }
      }
    }
  }
  // Box scores don't include flagrant/technical fouls — count them from play-by-play
  const fouls = countFoulsFromPlays(data?.plays||[], espnIdToPid);
  for(const [pid,f] of Object.entries(fouls)){
    if(!stats[pid]) continue;
    stats[pid].flagrant = f.flagrant;
    stats[pid].technical = f.technical;
    stats[pid].fp = calcFP(stats[pid]);
  }
  return stats;
}

// Count player flagrant and technical fouls from ESPN play-by-play.
// Excludes free-throw plays ("Free Throw - Flagrant 1 of 2") and team/admin
// technicals (defensive 3 seconds, delay of game, excess timeout, too many players).
// The player committing the foul is the first participant; a double technical
// charges every participant.
function countFoulsFromPlays(plays, espnIdToPid){
  const out={};
  for(const play of plays){
    const t=((play?.type?.text||'')+' | '+(play?.text||'')).toLowerCase();
    if(t.includes('free throw')) continue;
    const isFlagrant = t.includes('flagrant');
    const isTech = !isFlagrant && t.includes('technical') &&
      !/defensive 3|3[- ]?sec|delay|excess timeout|too many players|team technical/.test(t);
    if(!isFlagrant && !isTech) continue;
    const parts = (play.participants||[]).map(x=>String(x?.athlete?.id||'')).filter(Boolean);
    const charged = (isTech && t.includes('double')) ? parts : parts.slice(0,1);
    for(const id of charged){
      const pid = espnIdToPid[id];
      if(!pid) continue;
      if(!out[pid]) out[pid]={flagrant:0, technical:0};
      if(isFlagrant) out[pid].flagrant++; else out[pid].technical++;
    }
  }
  return out;
}

let _lastBdlStatsFetch = 0;
let _dayRolled = null;
async function refreshLiveStats(){
  // Dec 25: one refresh at a time. A slow pull used to let the next tick start on top of it, piling up and freezing live scores.
  if(refreshLiveStats._busy && Date.now()-refreshLiveStats._busy < 90000) return;
  refreshLiveStats._busy = Date.now();
  try{ return await _refreshLiveStats(); } finally { refreshLiveStats._busy = 0; }
}
async function _refreshLiveStats(){
  await pullLeagueState(); // see other managers' changes; keeps mine
  await applyLineupPlans(); // a planned day has arrived → make it the lineup
  maybeShowWeekResults();
  // An app left open overnight rolls over at 12:00 AM ET like a fresh open would
  if(_dayRolled !== todayKey()){
    const first = _dayRolled == null; _dayRolled = todayKey();
    if(!first){ ensureTodaysDuel().then(()=>{ renderDuelCard?.(); }); autoFinalizeWlcWeeks().then(autoOpenWlcWeek).then(ensureWlcTipoff); }
  }
  const now=new Date();
  if(now<NBA_SEASON_START || now>NBA_SEASON_END) return;

  // ── BDL /stats: authoritative FINAL stats, matched by player ID (All-Star plan) ──
  // Throttled to every 3 min; ESPN below handles live in-game scoring every poll.
  if(bdlKey && Date.now() - _lastBdlStatsFetch > 3*60*1000){
    _lastBdlStatsFetch = Date.now();
    try{
      const todayET = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
      const yesterdayET = new Date(Date.now()-86400000).toLocaleDateString('en-CA',{timeZone:'America/New_York'});
      const rows = await bdlFetchAll('/stats', {'dates[]':[yesterdayET, todayET]});
      const finals = parseBdlStatRows(rows||[]);
      if(Object.keys(finals).length){
        if(!leagueState.playerStats) leagueState.playerStats={};
        const have = savedPidDateSet();
        let changed=false;
        for(const [pid,stat] of Object.entries(finals)){
          if(have.has(`${pid}_${stat.dateStr}`)) continue; // already saved (by ESPN or earlier)
          snapshotActiveLineups(stat.dateStr); // lock in who was active this date
          leagueState.playerStats[`${pid}_${stat.dateStr}_${stat.gameId}`]={...stat,pid:parseInt(pid),date:stat.dateStr};
          have.add(`${pid}_${stat.dateStr}`);
          changed=true;
        }
        if(changed) await saveLeagueState();
      }
    }catch(e){ console.warn('BDL stats error:', e); }
  }
  const bdlHandledLive = false; // live scoring always comes from ESPN

  // ── ESPN: always fetch for live box scores if BDL didn't cover them ──
  // Also used as the sole source when bdlKey is absent.
  if(!bdlHandledLive){
    try{
      // ET calendar dates (UTC dates flip at 8 PM ET and mislabel tonight's games)
      const fmt=d=>d.toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
      const today=new Date(), yesterday=new Date(Date.now()-86400000);
      let allEvents=[];
      for(const dateStr of [fmt(today),fmt(yesterday)]){
        try{
          const res=await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?seasontype=2&dates=${dateStr}`);
          const data=await res.json();
          allEvents=allEvents.concat((data?.events||[]).map(e=>({...e,_dateStr:dateStr})));
        }catch(e){}
      }
      try{
        const res=await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard');
        const data=await res.json();
        const todayStr2=fmt(today);
        const live=(data?.events||[]).map(e=>({...e,_dateStr:todayStr2}));
        const existIds=new Set(allEvents.map(e=>e.id));
        live.forEach(e=>{ if(!existIds.has(e.id)) allEvents.push(e); });
      }catch(e){}

      const newLive={};
      let hasLive=false;
      const toSave=[];
      for(const event of allEvents){
        const st=event.status?.type;
        // ESPN pre-game false-live: period=0 or displayClock is ISO string → skip
        const period = event.competitions?.[0]?.status?.period || 0;
        const clock  = event.competitions?.[0]?.status?.displayClock || '';
        const clockIsIso = /^\d{4}-\d{2}-\d{2}T/.test(clock);
        const isLive=!st?.completed && st?.state==='in' && period > 0 && !clockIsIso;
        const isDone=st?.completed;
        if(!isLive && !isDone) continue;
        try{
          const gs=await fetchBoxScoreESPNCached(event.id, isDone);
          // One line per player: his game in progress, else his most recent game.
          // (Never add games together — on a back-to-back that merged yesterday's
          // final into tonight's live line.)
          for(const [pid,stat] of Object.entries(gs)){
            const cand={fp:stat.fp,pts:stat.pts,reb:stat.reb,ast:stat.ast,stl:stat.stl,blk:stat.blk,to:stat.to,
              fgm:stat.fgm||0,fga:stat.fga||0,ftm:stat.ftm||0,fta:stat.fta||0,tpm:stat.tpm||0,tpa:stat.tpa||0,
              flagrant:stat.flagrant||0,technical:stat.technical||0,live:isLive,gameId:event.id,dateStr:event._dateStr};
            const cur=newLive[pid];
            if(!cur || (isLive && !cur.live) || (!cur.live && !isLive && String(event._dateStr) > String(cur.dateStr))) newLive[pid]=cand;
          }
          if(isLive) hasLive=true;
          // Finished games always go through the save step: new lines get saved, and lines
          // saved earlier (by BDL or ESPN) get ESPN's flagrant/technical counts merged in
          if(isDone) toSave.push({event,stats:gs,dateStr:event._dateStr});
        }catch(e){}
      }
      livePlayerStats=newLive;
      liveGamesActive=hasLive;

      if(toSave.length>0){
        if(!leagueState.playerStats) leagueState.playerStats={};
        let changed=false;
        const have = savedPidDateSet();
        const byPidDate = {};
        for(const v of Object.values(leagueState.playerStats)) byPidDate[`${v.pid}_${v.date}`] = v;
        for(const {event,stats,dateStr} of toSave){
          snapshotActiveLineups(dateStr); // lock in who was active this date
          for(const [pid,stat] of Object.entries(stats)){
            const key=pid+'_'+dateStr+'_'+event.id;
            if(have.has(`${pid}_${dateStr}`)){
              // Already saved (usually by BDL, which has no foul data): merge ESPN's fouls in
              const ex = byPidDate[`${pid}_${dateStr}`];
              if(ex && ((ex.flagrant||0)!==(stat.flagrant||0) || (ex.technical||0)!==(stat.technical||0))){
                ex.flagrant = stat.flagrant||0; ex.technical = stat.technical||0;
                ex.fp = calcFP(ex);
                changed = true;
              }
              continue;
            }
            if(!leagueState.playerStats[key]){
              have.add(`${pid}_${dateStr}`);
              leagueState.playerStats[key]={...stat,pid:parseInt(pid),date:dateStr,gameId:event.id,...(stat.team?{}:{team:getPlayer(parseInt(pid))?.team})};
              changed=true;
            }
          }
        }
        if(changed) await saveLeagueState();
      }
    }catch(e){ console.warn('refreshLiveStats ESPN error:',e); }
  }

  // ── Auto-settle any unsettled duels once final stats are in ──
  try {
    const todayK = todayKey();
    const yesterdayK = getPrevDateKey(todayK);
    for(const dk of [todayK, yesterdayK]){
      const d = (leagueState.duels||{})[dk];
      if(d && (d.result===null || d.result===undefined)){
        const settled = await autoSettleDuelFromStats(dk, false);
        if(settled) renderAdminContent(); // refresh admin panel if open
      }
    }
  } catch(e){ console.warn('Auto-settle duel error:', e); }

  // Adjust polling speed based on live game activity
  const targetInterval = liveGamesActive ? 30000 : 60000;
  if(livePolling && ((liveGamesActive && livePolling._interval!==30000) || (!liveGamesActive && livePolling._interval!==60000))){
    clearInterval(livePolling);
    livePolling = setInterval(refreshLiveStats, targetInterval);
    livePolling._interval = targetInterval;
  }
  render();
}

function startPolling(){
  refreshLiveStats();
  if(livePolling) clearInterval(livePolling);
  livePolling=setInterval(refreshLiveStats,60000);
  livePolling._interval=60000;
}

// ── ROSTER HELPERS ───────────────────────────────────────────────────────────
// Add/drops used in the current Mon–Sun match-up week, counted from the
// transaction log. Only ADDS count toward the weekly limit; drops are free.
function waiverUsedThisWeek(mid){
  const ws=currentWeekStart(), we=new Date(ws); we.setDate(ws.getDate()+6);
  const from=ymd(ws), to=ymd(we);
  const since = leagueState.runSwitchAt || '';   // Dec 22: adds made on the Fall roster before the Winter switch don't count
  return ((leagueState.waiverLog||{})[mid]||[]).filter(e=>e.type==='add' && !e.comm && String(e.date)>=from && String(e.date)<=to && !(since && String(e.ts||'')<since)).length;
}

function canWaiver(mid){
  return waiverUsedThisWeek(mid) < WAIVER_WEEKLY;
}

// Full-screen list of every add and drop in the league, newest first
let txlogTab = 'current';
function showTransactionLog(tab){
  if(tab) txlogTab = tab;
  const all=[];
  for(const [mid,log] of Object.entries(leagueState.waiverLog||{})){
    const m=(leagueState.managers||[]).find(x=>String(x.id)===String(mid));
    for(const e of log||[]) all.push({...e, team: m?teamLabel(m):'?'});
  }
  // Newest first. Older entries have only a date: treat them as noon that day
  const key = e => e.ts || (/^\d{8}$/.test(String(e.date)) ? `${String(e.date).slice(0,4)}-${String(e.date).slice(4,6)}-${String(e.date).slice(6,8)}T16:00:00.000Z` : '');
  all.sort((a,b)=> key(b).localeCompare(key(a)));
  // Current Match-up = this Monday–Sunday; everything before moves to Previous
  const ws = ymd(currentWeekStart());
  const dayOf = e => e.ts ? new Date(e.ts).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'') : String(e.date);
  const rows = all.filter(e => txlogTab==='current' ? dayOf(e)>=ws : dayOf(e)<ws);
  const tabBtn = (id,label,n) => `<button onclick="showTransactionLog('${id}')" style="flex:1;padding:9px 0;font-family:var(--pixel);font-size:6px;border:none;background:transparent;cursor:pointer;border-bottom:2px solid ${txlogTab===id?'var(--accent1)':'transparent'};color:${txlogTab===id?'var(--accent1)':'var(--text3)'}">${label} (${n})</button>`;
  const nCur = all.filter(e=>dayOf(e)>=ws).length;
  const fmt = e => e.ts ? new Date(e.ts).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})
                        : statDateObj(e.date).toLocaleDateString('en-US',{month:'short',day:'numeric'});
  document.getElementById('txlog-modal')?.remove();
  const m=document.createElement('div');
  m.id='txlog-modal'; m.className='top-sheet-overlay';
  m.onclick=e=>{ if(e.target===m) m.remove(); };
  m.innerHTML=`<div class="top-sheet" style="max-height:none">
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--border);flex-shrink:0">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--accent1)">TRANSACTION LOG</div>
      <button onclick="document.getElementById('txlog-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
    </div>
    <div style="display:flex;border-bottom:1px solid var(--border);margin:0 16px;flex-shrink:0">${tabBtn('current','CURRENT MATCH-UP',nCur)}${tabBtn('previous','PREVIOUS',all.length-nCur)}</div>
    <div class="top-sheet-body" style="padding-top:0">
      ${rows.length ? `<table style="width:100%;border-collapse:collapse;font-family:var(--pixel);font-size:5.5px">
        <thead><tr style="position:sticky;top:0;background:var(--bg2)">
          <th style="text-align:left;padding:8px 4px;color:var(--text3);font-weight:normal">DATE</th>
          <th style="text-align:left;padding:8px 4px;color:var(--text3);font-weight:normal">TEAM</th>
          <th style="text-align:left;padding:8px 4px;color:var(--text3);font-weight:normal">MOVE</th>
          <th style="text-align:left;padding:8px 4px;color:var(--text3);font-weight:normal">PLAYER</th>
        </tr></thead>
        <tbody>${rows.map((e,i)=>{ const p=getPlayer(e.pid);
          // Previous tab: a line + label at the start of each match-up week (Mon–Sun)
          const monOf = d => { const t = statDateObj(d); t.setDate(t.getDate() - ((t.getDay()+6)%7)); return t; };
          const wk = monOf(dayOf(e)), prevWk = i ? monOf(dayOf(rows[i-1])) : null;
          const sep = txlogTab==='previous' && (!prevWk || +prevWk !== +wk)
            ? `<tr><td colspan="4" style="padding:${i?14:8}px 4px 6px;color:var(--accent1);font-size:5px;letter-spacing:.08em;border-top:${i?'2px solid var(--border)':'none'}">MATCH-UP WEEK OF ${wk.toLocaleDateString('en-US',{month:'short',day:'numeric'}).toUpperCase()}</td></tr>` : '';
          return sep + `<tr style="background:${i%2?'rgba(255,255,255,0.02)':'transparent'}">
          <td style="padding:8px 4px;color:var(--text3);white-space:nowrap">${fmt(e)}</td>
          <td style="padding:8px 4px;color:var(--text1)">${e.team}</td>
          <td style="padding:8px 4px;color:${e.type==='add'?'var(--accent2)':'#ffd93d'}">${e.type==='add'?'ADDED':'DROPPED'}${e.comm?' <span style="color:var(--text3)">(COMM)</span>':''}</td>
          <td style="padding:8px 4px;color:var(--text1);cursor:pointer" onclick="${p?pcardOnclick(p.name):''}">${p?p.name:'Player #'+e.pid}</td>
        </tr>`; }).join('')}</tbody></table>`
      : `<div style="padding:32px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">${txlogTab==='current'?'NO TRANSACTIONS THIS MATCH-UP YET':'NO EARLIER TRANSACTIONS'}</div>`}
    </div></div>`;
  document.body.appendChild(m);
}

/* Dec 29 (Dave): two teams added Gillespie two hours apart. The "already taken" check only looked at this phone's copy of
   the league, which can be hours old if the app was left open. Check the saved league right before any waiver add. */
async function takenFresh(pid, mid){
  try{ const rr = await fetchRemoteLeagueStateWithTs(); if(!rr?.state?.rosters) return null;
    for(const [id, r] of Object.entries(rr.state.rosters)) if(String(id)!==String(mid) && (r||[]).map(String).includes(String(pid))){
      try{ await loadLeagueState(); }catch(e){}   // bring this phone up to date so the list shows him taken
      return id; } }catch(e){}
  return null;
}
async function addPlayer(mid, pid){
  if(!inFantasyRun(mid)){ toast('You join fantasy at the next run\'s draft'); return false; }
  if(!canWaiver(mid)){ toast('No add/drops remaining this week!'); return false; }
  const roster=(leagueState.rosters||{})[mid]||[];
  if(roster.includes(pid)){ toast('Already on roster'); return false; }
  if(roster.length>=effectiveRosterSize(mid)){ toast('Drop a player first (roster full)'); return false; }
  if(rosterOwnerOf(pid) || await takenFresh(pid, mid)){ toast(`${getPlayer(pid)?.name||'He'} was just picked up by another team`); return false; }
  // Add
  if(!leagueState.rosters[mid]) leagueState.rosters[mid]=[];
  leagueState.rosters[mid].push(pid);
  // Log waiver
  const ws=currentWeekStart().getTime().toString();
  const key=mid+'_'+ws;
  leagueState.waiverWeekCount[key]=(leagueState.waiverWeekCount[key]||0)+1;
  if(!leagueState.waiverLog[mid]) leagueState.waiverLog[mid]=[];
  leagueState.waiverLog[mid].push({pid,date:todayStr(),type:'add',ts:new Date().toISOString()});
  await saveLeagueState();
  return true;
}

async function dropPlayer(mid, pid){
  // Drops don't use an add/drop, so they're allowed even with none left
  const roster=(leagueState.rosters||{})[mid]||[];
  if(!roster.includes(pid)){ return false; }
  // Check if top FP player (locked from dropping)
  const topFP=Math.max(...roster.map(id=>playerTotalFP(id)));
  if(playerTotalFP(pid)>=topFP && roster.length>1){ toast('Top FP player is locked from dropping!'); return false; }
  leagueState.rosters[mid]=roster.filter(id=>id!==pid);
  // Remove from active/inactive
  leagueState.active[mid]=(leagueState.active[mid]||[]).filter(id=>id!==pid);
  leagueState.inactive[mid]=(leagueState.inactive[mid]||[]).filter(id=>id!==pid);
  const ws=currentWeekStart().getTime().toString();
  const key=mid+'_'+ws;
  leagueState.waiverWeekCount[key]=(leagueState.waiverWeekCount[key]||0)+1;
  if(!leagueState.waiverLog[mid]) leagueState.waiverLog[mid]=[];
  leagueState.waiverLog[mid].push({pid,date:todayStr(),type:'drop',ts:new Date().toISOString()});
  await saveLeagueState();
  return true;
}

// Toggle active/inactive
// A player is locked (can't be benched/activated) once his game has tipped off today.
function isPlayerLocked(p){
  const g = p && todayGamesCache[(p.team||'').toUpperCase()];
  return !!(g && (g.isLive || g.isFinal));
}

async function toggleActiveStatus(mid, pid){
  // Lock: prevents both losing earned FP and activating a player after a big night.
  const lp = getPlayer(pid);
  if(isPlayerLocked(lp)){
    toast(`🔒 ${lp.name}'s game has started — locked until tomorrow`);
    return;
  }
  const active=(leagueState.active||{})[mid]||autoActiveFor(mid);
  const inactive=(leagueState.inactive||{})[mid]||[];
  const isActive=active.includes(pid);
  const isInactive=inactive.includes(pid);

  if(isActive){
    // Move to bench — only restriction is keeping at least 1 active player
    if(active.length<=1){ toast('Need at least 1 active player'); return; }
    leagueState.active[mid]=active.filter(id=>id!==pid);
    leagueState.inactive[mid]=[...(leagueState.inactive[mid]||[]),pid];
  } else {
    // Move to active — can't exceed ACTIVE_SIZE
    if(active.length>=ACTIVE_SIZE){
      toast(`Active roster full (${ACTIVE_SIZE} max). Bench someone first.`);
      return;
    }
    leagueState.active[mid]=[...active,pid];
    leagueState.inactive[mid]=(leagueState.inactive[mid]||[]).filter(id=>id!==pid);
  }
  // Append to activeLog so we can reconstruct who was active at any point in time
  if(!leagueState.activeLog) leagueState.activeLog = {};
  if(!leagueState.activeLog[mid]) leagueState.activeLog[mid] = [];
  leagueState.activeLog[mid].push({ts: new Date().toISOString(), active: [...leagueState.active[mid]]});
  renderRostersScreen();
  renderLineupPreview();
  toast((isActive ? 'Moved to Bench' : 'Moved to Active') + ' · saving…');
  await saveLeagueState();
  renderHomeScreen();
  toast(_lastSaveOk===true ? (isActive ? '✓ Saved: moved to Bench' : '✓ Saved: moved to Active') : _lastSaveOk==='pending' ? '⏳ Still sending… it will save on its own, even if you leave' : '⚠ That move did NOT save. Check your connection and try again.');
}

// ── DAY-BY-DAY LINEUPS ──────────────────────────────────────────────────────
// leagueState.lineupPlans[mid][YYYYMMDD] = active list planned for that future day.
// A day with no plan carries forward the day before (just like today's lineup does).
// When a planned day arrives, applyLineupPlans() makes it the active lineup and logs it
// as of 12:00 AM ET that day, so scoring uses it no matter who opens the app first.
function ymdKey(d){ return d.toISOString().slice(0,10).replace(/-/g,''); }
function todayYmd(){ return todayKey().replace(/-/g,''); }
function weekDaysYmd(){
  const ws = currentWeekStart();
  return [...Array(7)].map((_,i)=>{ const d=new Date(ws.getFullYear(), ws.getMonth(), ws.getDate()+i, 12); return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`; });
}
function etMidnightIso(ymd){
  const y=ymd.slice(0,4), m=ymd.slice(4,6), d=ymd.slice(6,8);
  for(const off of ['-04:00','-05:00']){
    const t = new Date(`${y}-${m}-${d}T00:00:00${off}`);
    if(t.toLocaleString('en-US',{timeZone:'America/New_York',hour:'2-digit',hour12:false}).replace(/\D/g,'')%24===0) return t.toISOString();
  }
  return new Date(`${y}-${m}-${d}T00:00:00-05:00`).toISOString();
}
function planEligible(mid, list){
  const roster = ((leagueState.rosters||{})[mid]||[]).map(String), ir = String(getIrSlot(mid)??'');
  return list.filter(id=>roster.includes(String(id)) && String(id)!==ir).slice(0, ACTIVE_SIZE);
}
// A saved plan can name a player who has since been dropped (plans are made days ahead).
// Each departed player's slot goes to someone in the current Active lineup who isn't in the
// plan, newest waiver pickups first, so a pickup doesn't sit on the bench by accident.
function fillPlan(mid, list){
  const ids = list.map(x=>isNaN(x)?x:Number(x));
  const out = planEligible(mid, ids);
  const want = Math.min(ACTIVE_SIZE, ids.length);
  if(out.length >= want) return out;
  // This week's pickups (newest first), then the current Active lineup
  const weekAgo = new Date(Date.now()-7*86400000).toISOString();
  const adds = ((leagueState.waiverLog||{})[mid]||[]).filter(e=>e.type==='add' && (e.ts||'') >= weekAgo).reverse().map(e=>isNaN(e.pid)?e.pid:Number(e.pid));
  const cur = ((leagueState.active||{})[mid]||[]).map(x=>isNaN(x)?x:Number(x));
  for(const id of planEligible(mid, [...new Set([...adds, ...cur])]).concat(planEligible(mid, cur))){
    if(out.length >= want) break;
    if(!out.map(String).includes(String(id))) out.push(id);
  }
  return out;
}
// The lineup that will be active on a FUTURE day (latest plan on or before it, else today's)
function plannedLineup(mid, ymd){
  const plans = (leagueState.lineupPlans||{})[mid] || {};
  const t = todayYmd();
  const key = Object.keys(plans).filter(k=>k>t && k<=ymd).sort().pop();
  if(key) return fillPlan(mid, plans[key]);
  const base = (leagueState.active||{})[mid] || autoActiveFor(mid);
  return planEligible(mid, base.map(x=>isNaN(x)?x:Number(x)));
}
async function savePlan(mid, ymd, list){
  if(!leagueState.lineupPlans) leagueState.lineupPlans = {};
  if(!leagueState.lineupPlans[mid]) leagueState.lineupPlans[mid] = {};
  leagueState.lineupPlans[mid][ymd] = planEligible(mid, list);
  await saveLeagueState();
  return _lastSaveOk;
}
// Was this day's plan read back from the league (i.e. it's really saved)?
function planConfirmed(mid, ymd){
  const mine = (leagueState.lineupPlans||{})[mid]?.[ymd];
  if(!mine) return null;
  try{ const base = JSON.parse(_leagueBaseJson||'{}'); return JSON.stringify(base.lineupPlans?.[mid]?.[ymd]||null) === JSON.stringify(mine); }catch(e){ return false; }
}
async function planSwap(mid, ymd, a, b){
  rostersMovePid = null;
  const cur = plannedLineup(mid, ymd);
  const inA = cur.includes(a), inB = cur.includes(b);
  if(inA===inB){ renderRostersScreen(); return; }
  const [goingIn, goingOut] = inA ? [b, a] : [a, b];
  const ok = await savePlan(mid, ymd, cur.map(id=>id===goingOut?goingIn:id));
  renderRostersScreen();
  if(ok) toast(`${dayLabel(ymd)}: ${playerShortName(getPlayer(goingIn).name)} IN · ${playerShortName(getPlayer(goingOut).name)} OUT ✓`);
}
async function planToggle(mid, ymd, pid){
  rostersMovePid = null;
  const cur = plannedLineup(mid, ymd);
  let next;
  if(cur.includes(pid)){ if(cur.length<=1){ toast('Need at least 1 active player'); return; } next = cur.filter(x=>x!==pid); }
  else { if(cur.length>=ACTIVE_SIZE){ toast(`Active is full (${ACTIVE_SIZE})`); return; } next = [...cur, pid]; }
  const ok = await savePlan(mid, ymd, next);
  renderRostersScreen();
  if(ok) toast(`${dayLabel(ymd)} lineup saved ✓`);
}
function dayLabel(ymd){
  const d = new Date(+ymd.slice(0,4), +ymd.slice(4,6)-1, +ymd.slice(6,8), 12);
  return d.toLocaleDateString('en-US',{weekday:'short'}).toUpperCase();
}
// Game info for a team on a given day (from the cached schedule; loads it if needed)
function dayGameInfo(team, ymd){
  const dk = `${ymd.slice(0,4)}-${ymd.slice(4,6)}-${ymd.slice(6,8)}`;
  const sc = _schedCache[dk];
  if(!sc){ if(!_schedLoading[dk]){ _schedLoading[dk]=1; fetchTeamsPlayingOn(dk).then(()=>{ if(currentScreen==='fantasy') renderRostersScreen(); }); } return ''; }
  const t = (team||'').toUpperCase(), o = sc.oppByTeam?.[t];
  if(!o) return '<span style="color:var(--text3)">No game</span>';
  const tip = sc.tipByTeam?.[t] ? new Date(sc.tipByTeam[t]).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) : '';
  return `<span style="color:var(--accent2)">${o.home?'vs':'@'} ${o.opp}${tip?', '+tip:''}</span>`;
}
const _schedLoading = {};
// Turn any plan whose day has arrived into the real lineup (run on every load / pull)
let _applyingPlans = false;
// Remove "ghost" starters: players in someone's Active/Bench list who are no longer on their
// roster (a stale save can put a dropped player back). A ghost silently used up an Active slot.
function removeGhostStarters(){
  let changed = false;
  for(const [mid, act] of Object.entries(leagueState?.active||{})){
    const roster = new Set(((leagueState.rosters||{})[mid]||[]).map(String));
    if(!roster.size || !Array.isArray(act)) continue;
    const keep = act.filter(id=>roster.has(String(id)));
    if(keep.length !== act.length){
      console.warn('[lineup] removed ghost starter(s) for', mid, act.filter(id=>!roster.has(String(id))));
      leagueState.active[mid] = keep;
      ((leagueState.activeLog ||= {})[mid] ||= []).push({ts:new Date().toISOString(), active:[...keep], fix:'ghost'});
      changed = true;
    }
    const ina = (leagueState.inactive||{})[mid];
    if(Array.isArray(ina) && ina.some(id=>!roster.has(String(id)))){ leagueState.inactive[mid] = ina.filter(id=>roster.has(String(id))); changed = true; }
  }
  return changed;
}
async function applyLineupPlans(){ return withLineupWrites(_applyLineupPlans); }
async function _applyLineupPlans(){
  // Work on a fresh copy: a device that slept through midnight must not apply yesterday's view
  try{ if(_leagueBaseJson) await pullLeagueState(); }catch(e){}
  if(removeGhostStarters()) await saveLeagueState();
  if(_applyingPlans || !leagueState?.lineupPlans) return;
  const t = todayYmd();
  let changed = false;
  for(const [mid, plans] of Object.entries(leagueState.lineupPlans)){
    const due = Object.keys(plans||{}).filter(k=>k<=t).sort();
    if(!due.length) continue;
    const day = due[due.length-1], list = fillPlan(mid, plans[day]);
    const since = etMidnightIso(day);
    if(!leagueState.activeLog) leagueState.activeLog = {};
    const log = leagueState.activeLog[mid] || (leagueState.activeLog[mid] = []);
    // A lineup change already made on that day wins over the plan
    if(!log.some(e=>e.ts >= since)){
      // Keep earlier days scoring with the lineup they really had: if the log has no
      // entry before this day, record the pre-plan lineup first
      if(!log.some(e=>e.ts < since)){
        const prev = (leagueState.active||{})[mid] || autoActiveFor(mid);
        log.push({ts:'2000-01-01T00:00:00.000Z', active:[...prev]});
      }
      if(!leagueState.active) leagueState.active = {};
      if(!leagueState.inactive) leagueState.inactive = {};
      leagueState.active[mid] = list;
      leagueState.inactive[mid] = ((leagueState.rosters||{})[mid]||[]).filter(id=>!list.map(String).includes(String(id)) && String(id)!==String(getIrSlot(mid)??''));
      log.push({ts: since, active:[...list], plan:true});
      log.sort((a,b)=>String(a.ts).localeCompare(String(b.ts)));
    }
    due.forEach(k=>delete plans[k]);
    changed = true;
  }
  // Oct 28: plans applied overnight before the rule above left a team one short (a dropped
  // player's slot sat empty). Fill it once, unless the manager has changed the lineup since.
  if(t==='20261028'){
    const since = etMidnightIso(t);
    for(const [mid, log] of Object.entries(leagueState.activeLog||{})){
      const last = log[log.length-1], act = (leagueState.active||{})[mid];
      if(!last?.plan || last.ts !== since || !Array.isArray(act) || act.length >= ACTIVE_SIZE) continue;
      const prev = [...log].reverse().find(e=>e.ts < since && !e.plan);
      if(!prev || prev.active.length < ACTIVE_SIZE) continue;
      const saveActive = leagueState.active[mid];
      leagueState.active[mid] = prev.active;            // fill from the lineup they had going into today
      const next = fillPlan(mid, [...act, '__departed__']);
      leagueState.active[mid] = saveActive;
      if(next.length <= act.length) continue;
      leagueState.active[mid] = next;
      leagueState.inactive[mid] = ((leagueState.rosters||{})[mid]||[]).filter(id=>!next.map(String).includes(String(id)) && String(id)!==String(getIrSlot(mid)??''));
      log.push({ts:new Date().toISOString(), active:[...next], repair:true});
      changed = true;
    }
  }
  if(changed){ _applyingPlans = true; try{ await saveLeagueState(); } finally { _applyingPlans = false; } }
}

// ESPN-style swap: one active player and one bench player trade places in a single save
async function swapActiveBench(mid, a, b){
  rostersMovePid = null; lineupMovePid = null;
  const pa = getPlayer(a), pb = getPlayer(b);
  if([pa,pb].some(p=>isPlayerLocked(p))){ toast('🔒 A player in this swap has already tipped off'); renderRostersScreen(); return; }
  const active = [...((leagueState.active||{})[mid]||autoActiveFor(mid))];
  let inA = active.includes(a), inB = active.includes(b);
  if(inA===inB){ renderRostersScreen(); return; }
  const [goingIn, goingOut] = inA ? [b, a] : [a, b];
  if(!leagueState.active) leagueState.active = {};
  if(!leagueState.inactive) leagueState.inactive = {};
  leagueState.active[mid] = active.map(id=>id===goingOut ? goingIn : id);
  leagueState.inactive[mid] = [...(leagueState.inactive[mid]||[]).filter(id=>id!==goingIn && id!==goingOut), goingOut];
  if(!leagueState.activeLog) leagueState.activeLog = {};
  if(!leagueState.activeLog[mid]) leagueState.activeLog[mid] = [];
  leagueState.activeLog[mid].push({ts:new Date().toISOString(), active:[...leagueState.active[mid]]});
  // Show the swap right away; the save runs behind it (a slow connection used to look like a dead button)
  renderRostersScreen();
  if(typeof renderLineupPreview==='function') renderLineupPreview();
  toast(`⇄ ${playerShortName(getPlayer(goingIn).name)} IN · ${playerShortName(getPlayer(goingOut).name)} TO BENCH · SAVING…`);
  await saveLeagueState();
  renderHomeScreen();
  toast(_lastSaveOk===true ? `✓ Saved: ${playerShortName(getPlayer(goingIn).name)} is Active` : _lastSaveOk==='pending' ? '⏳ Still sending… it will save on its own, even if you leave' : '⚠ That swap did NOT save. Check your connection and try again.');
}

// ── CURRENT RUN LOGIC ────────────────────────────────────────────────────────
function getCurrentRun(){
  const today=etWallNow();
  for(const run of RUNS){
    if(today>=runStartDate(run) && today<=runEndDate(run)) return run;
  }
  // Return nearest upcoming run
  const upcoming=RUNS.find(r=>parseLocalDate(r.start)>today);
  return upcoming || RUNS[RUNS.length-1];
}

function getWeekLabel(){
  const ws=currentWeekStart();
  const we=new Date(ws); we.setDate(we.getDate()+6);
  const fmt=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  return `${fmt(ws)} – ${fmt(we)}`;
}

// ── SCREEN NAVIGATION ────────────────────────────────────────────────────────
function showScreen(screen){
  currentScreen=screen;
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  const el=document.getElementById(screen+'-screen');
  if(el) el.classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  const nb=document.getElementById('nav-'+screen);
  if(nb) nb.classList.add('active');
  // Re-render active screen
  if(screen==='home') renderHomeScreen();
  else if(screen==='fantasy'){ if(fantasyNav()==='hub') fantasyHubOpen = true; renderFantasyScreen(); }
  else if(screen==='roster') renderRosterScreen();
  else if(screen==='wlc') renderWlcScreen();
  else if(screen==='duel') renderDuelScreen();
  else if(screen==='profile') renderProfileScreen();
}

// ── HOME SCREEN ──────────────────────────────────────────────────────────────
// ── HOMEPAGE SCOREBOARD: 16-bit gym-style LED board, one game, dropdown ──────
let SB_EVENTS = [], sbEventId = null, SB_LAST_NIGHT = [];  // SB_LAST_NIGHT: last night's finals (picker only)
function setScoreboardEvents(evs){
  const seen=new Set(); evs=evs.filter(e=>!seen.has(e.id)&&seen.add(e.id));
  const order = ev => { const st=ev.competitions?.[0]?.status?.type?.state; return st==='in'?0:st==='pre'?1:2; };
  const today = [...evs].sort((a,b)=> order(a)-order(b) || String(a.date).localeCompare(String(b.date)));
  const ids = new Set(today.map(e=>e.id));
  // Last night's finals ride along at the end so they can still be picked from the menu
  SB_EVENTS = [...today, ...SB_LAST_NIGHT.filter(e=>!ids.has(e.id)).map(e=>({...e, _lastNight:true}))];
  if(!SB_EVENTS.some(e=>e.id===sbEventId)) sbEventId = SB_EVENTS[0]?.id || null;
  renderScoreboard();
}
function selectScoreboardGame(id){
  if(id==='dyk'){ sbUserPicked = false; renderScoreboard(); return; }
  sbEventId = id; sbUserPicked = true; renderScoreboard();
}
let sbUserPicked = false;

// ── "DID YOU KNOW?" board: fills the scoreboard spot until the first tip-off ──────────
// A neon pixel basketball lights up in 4 spots, left → right → back, like an old
// ballpark sign; tips about site features rotate underneath. Tap a tip to go there.
const DYK_TIPS = [
  {t:'NEW! Build your Baller: pick a pixel character, then a style, your team\'s colors or your own. Profile → tap ✏️ on your avatar.', go:()=>dykGoProfile(null, true)},
  {t:'Pick your color theme! Profile → Color Theme includes Arcade Night, Hardwood, Pocket Green and Neon Lights. More will be added throughout the season.', go:()=>dykGoProfile('theme-picker')},
  {t:'Set your lineup for the whole week: on Rosters, tap a day at the top to plan ahead. Remember to monitor for injuries!', go:()=>{ showScreen('fantasy'); switchFantasyTab('roster'); }},
  {t:'Tap any player\'s name to open his card, then use ‹ › to flip through the list of players in that section.', go:()=>{ showScreen('fantasy'); switchFantasyTab('roster'); }},
  {t:'A player\'s card shows every game this season, with the opponent for each.', go:()=>{ showScreen('fantasy'); switchFantasyTab('roster'); }},
  {t:'Flip the Rosters\' FP columns to alternate between totals for the CURRENT WEEK and the entire FALL RUN.', go:()=>{ showScreen('fantasy'); switchFantasyTab('roster'); }},
  {t:'Waivers: the Hide Out/Inj button hides players who are hurt.', go:()=>{ showScreen('fantasy'); switchFantasyTab('waivers'); }},
  {t:'The TRANSACTION LOG on the Waivers page lists every add and drop across the Fantasy League.', go:()=>{ showScreen('fantasy'); switchFantasyTab('waivers'); }},
  {t:'Daily Duel picks lock when the game tips off. Get yours in early!', go:()=>showScreen('duel')},
  {t:'Daily Duel: to help inform your pick, tap the player or team icon to view their recent statistics and results.', go:()=>showScreen('duel')},
  {t:'Tap NBA STANDINGS up top to view the current NBA standings.', go:()=>showNbaStandings()},
  {t:'Talk trash in the league chat: the 💬 button at the top.', go:()=>openChat()},
  {t:'Tap a match-up under Current Match-ups for its box score.', go:()=>document.getElementById('home-matchups-container')?.scrollIntoView({behavior:'smooth',block:'start'})},
  {t:'Everything can be clicked! Select player icons, user icons, scores, etc. to access more information about each.', go:()=>document.getElementById('home-matchups-container')?.scrollIntoView({behavior:'smooth',block:'start'})},
  {t:'The FALL RUN ends on December 27. In the preceding week, there will be another draft and you will pick a brand new team for the WINTER RUN.', go:()=>{ showScreen('fantasy'); switchFantasyTab('draft'); }},
];
let dykIdx = 0, _dykTimer = null;
function dykGoProfile(id, avatar){
  showScreen('profile');
  if(avatar){ openAvatarEditor(); return; }
  if(id) setTimeout(()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'center'}), 60);
}
function dykTap(){ try{ DYK_TIPS[dykIdx].go(); }catch(e){} }
function dykStep(d){ dykIdx = (dykIdx + d + DYK_TIPS.length) % DYK_TIPS.length; const el=document.getElementById('scoreboard-container'); if(el) renderDykBoard(el, true); }
function stopDykTimer(){ if(_dykTimer){ clearInterval(_dykTimer); _dykTimer = null; } }
// Pixel basketball (15×15): round outline, center seams, two curved side seams
const DYK_BALL = (()=>{
  const g = [
    '.....#####.....',
    '...##..#..##...',
    '..#....#....#..',
    '.#.#...#...#.#.',
    '.#..#..#..#..#.',
    '#...#..#..#...#',
    '#....#.#.#....#',
    '###############',
    '#....#.#.#....#',
    '#...#..#..#...#',
    '.#..#..#..#..#.',
    '.#.#...#...#.#.',
    '..#....#....#..',
    '...##..#..##...',
    '.....#####.....'];
  const px = [];
  g.forEach((row,y)=>[...row].forEach((ch,x)=>{ if(ch==='#') px.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`); }));
  return `<svg viewBox="-0.5 -0.5 16 16" shape-rendering="crispEdges">${px.join('')}</svg>`;
})();
function renderDykBoard(el, keepTimer){
  const tip = DYK_TIPS[dykIdx];
  el.innerHTML = `
  <div class="dyk" onclick="dykTap()" role="button" aria-label="Did you know: ${tip.t.replace(/"/g,'&quot;')}">
    <div class="dyk-balls" aria-hidden="true">${[1,2,3,4].map(i=>`<span class="dyk-ball b${i}">${DYK_BALL}</span>`).join('')}</div>
    <div class="dyk-floor" aria-hidden="true"></div>
    <div class="dyk-head">DID YOU KNOW?</div>
    <div class="dyk-tip" key="${dykIdx}">${tip.t}</div>
    <div class="dyk-foot">
      <button class="dyk-nav" onclick="event.stopPropagation();dykStep(-1)" aria-label="Previous tip">‹</button>
      <span>TAP TO TRY IT · ${dykIdx+1}/${DYK_TIPS.length}</span>
      <button class="dyk-nav" onclick="event.stopPropagation();dykStep(1)" aria-label="Next tip">›</button>
    </div>
  </div>${SB_MIN_BTN('-MIN')}`;
  if(keepTimer) stopDykTimer();
  if(!_dykTimer) _dykTimer = setInterval(()=>{
    if(currentScreen!=='home' || document.hidden) return;
    const c = document.getElementById('scoreboard-container');
    if(!c?.querySelector('.dyk')){ stopDykTimer(); return; }
    dykIdx = (dykIdx + 1) % DYK_TIPS.length; renderDykBoard(c);
  }, 9000);
}

// Seven-segment LED digit as inline SVG. Unlit segments stay faintly visible,
// like a real gym scoreboard. Supports 0-9, '-', ' ' (blank) and ':'.
const SEG_MAP = {'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','-':'g',' ':''};
const SEG_PTS = {
  a:'12,4 48,4 54,10 48,16 12,16 6,10',   b:'44,16 50,10 56,16 56,42 50,48 44,42',
  c:'44,58 50,52 56,58 56,84 50,90 44,84', d:'12,84 48,84 54,90 48,96 12,96 6,90',
  e:'4,58 10,52 16,58 16,84 10,90 4,84',   f:'4,16 10,10 16,16 16,42 10,48 4,42',
  g:'12,44 48,44 54,50 48,56 12,56 6,50' };
function ledText(str, color, h){
  return `<span class="led" style="--led:${color};height:${h}px">${[...String(str)].map(ch=>{
    if(ch===':') return `<svg viewBox="0 0 20 100" style="height:${h}px;width:${h*.2}px"><rect x="6" y="28" width="9" height="9" class="on"/><rect x="6" y="64" width="9" height="9" class="on"/></svg>`;
    const lit = SEG_MAP[ch] ?? '';
    return `<svg viewBox="0 0 60 100" style="height:${h}px;width:${h*.6}px">${Object.entries(SEG_PTS).map(([k,pts])=>`<polygon points="${pts}" class="${lit.includes(k)?'on':'off'}"/>`).join('')}</svg>`;
  }).join('')}</span>`;
}

// Score digits: a "1"-only hundreds digit (faint unless the score is 100+), like
// real gym boards, then two always-lit digits ("00" before tip-off).
function scoreLed(n, color, h){
  const v = Math.max(0, Math.floor(+n||0));
  const hund = `<svg viewBox="40 0 20 100" style="height:${h}px;width:${h*.2}px">${['b','c'].map(k=>`<polygon points="${SEG_PTS[k]}" class="${v>=100?'on':'off'}"/>`).join('')}</svg>`;
  const two = ledText(String(v%100).padStart(2,'0'), color, h);
  const cut = two.indexOf('>')+1;          // insert the hundreds digit inside the same LED span
  return two.slice(0,cut) + hund + two.slice(cut);
}

// Clock text for the LED: "12:00" before tip, "00:24" under a minute, " 3:12" otherwise
function boardClock(g){
  if(g.final) return '00:00';
  if(!g.live) return '12:00';
  if(g.half) return '00:00';
  const c = String(g.st.displayClock||'').trim();
  if(/^\d+(\.\d+)?$/.test(c)) return '00:' + String(Math.floor(+c)).padStart(2,'0'); // sub-minute: whole seconds
  const m = c.match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}`.padStart(5,' ') : '00:00';
}

function scoreboardInfo(ev){
  const comp = ev.competitions?.[0]||{}, st = comp.status||ev.status||{};
  const cs = comp.competitors||[];
  const home = cs.find(c=>c.homeAway==='home')||cs[0]||{}, away = cs.find(c=>c.homeAway==='away')||cs[1]||{};
  const state = st.type?.state;
  const live = state==='in' && (st.period||0)>0 && !/^\d{4}-\d{2}-\d{2}T/.test(st.displayClock||'');
  const final = state==='post';
  const tip = new Date(comp.date||ev.date).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
  const per = st.period>4 ? 'OT' : String(st.period||'');
  const half = live && /half/i.test(st.type?.shortDetail||st.type?.detail||'');
  const ab = c => espnToAbbr((c?.team?.abbreviation||'').toUpperCase());
  return {comp, st, home, away, live, final, tip, per, half, homeAb:ab(home), awayAb:ab(away)};
}

// Highest-FP player tonight for an NBA team in this game (from live stats)
function topFantasyPlayer(eventId, team){
  let best=null;
  for(const [pid,st] of Object.entries(livePlayerStats||{})){
    if(String(st.gameId)!==String(eventId)) continue;
    const p = getPlayer(Number(pid)) || getPlayer(pid);
    if(!p || p.team!==team) continue;
    if(!best || (st.fp||0) > best.fp) best = {name:p.name, fp:st.fp||0};
  }
  return best;
}

function renderScoreboard(){
  const el = document.getElementById('scoreboard-container'); if(!el) return;
  const sel = document.getElementById('sb-select-wrap');
  const todayEvs = SB_EVENTS.filter(e=>!e._lastNight), lastNight = SB_EVENTS.filter(e=>e._lastNight);
  // Before the day's first tip-off the board shows "Did You Know?" tips, unless a game was picked
  const anyStarted = todayEvs.some(e=>{ const st=e.competitions?.[0]?.status?.type?.state; return st==='in'||st==='post'; });
  // Game picker: today's games, then last night's finals
  const opt = ev => { const g=scoreboardInfo(ev);
    const sc = g.final ? ` ${g.away?.score??''}-${g.home?.score??''}` : '';
    const status = g.live ? (g.half?'HALFTIME':`${g.per==='OT'?'OT':'Q'+g.per} ${boardClock(g).trim()}`) : g.final ? 'FINAL'+sc : g.tip;
    return `<option value="${ev.id}">${g.awayAb} @ ${g.homeAb} · ${status}</option>`; };
  if(sel) sel.innerHTML = `<select class="sb-select" aria-label="Select NBA Scoreboard" onchange="if(this.value){selectScoreboardGame(this.value);}this.value='';">
    <option value="" selected>VIEW TODAY'S NBA SCORES/SCHEDULE</option>
    ${todayEvs.length ? `<optgroup label="TODAY">${todayEvs.map(opt).join('')}</optgroup>` : `<option value="" disabled>NO NBA GAMES TODAY</option>`}
    ${lastNight.length ? `<optgroup label="LAST NIGHT">${lastNight.map(opt).join('')}</optgroup>` : ''}
    ${!anyStarted ? `<option value="dyk">★ DID YOU KNOW?</option>` : ''}
  </select>`;
  const showDyk = !SB_EVENTS.length || (!anyStarted && !sbUserPicked);
  if(sbMin){
    stopDykTimer();
    let txt = 'DID YOU KNOW?';
    if(!showDyk){ const e0 = SB_EVENTS.find(e=>e.id===sbEventId) || SB_EVENTS[0], g0 = scoreboardInfo(e0);
      txt = (g0.live||g0.final) ? `${g0.awayAb} ${g0.away?.score??0} · ${g0.homeAb} ${g0.home?.score??0} · ${g0.final?'FINAL':g0.half?'HALF':(g0.per==='OT'?'OT':'Q'+g0.per)}`
        : `${g0.awayAb} @ ${g0.homeAb} · TIP ${g0.tip} ET`; }
    el.innerHTML = `<div class="sb-mini${showDyk?' dyk-mini':''}" onclick="sbToggleMin()" role="button" aria-label="Expand scoreboard"><span>${txt}</span></div>${SB_MIN_BTN('+MAX')}`;
    return;
  }
  if(showDyk){
    renderDykBoard(el);
    return;
  }
  stopDykTimer();
  const ev = SB_EVENTS.find(e=>e.id===sbEventId) || SB_EVENTS[0];
  const g = scoreboardInfo(ev);
  const RED = '#ff3b30', AMBER = '#ffb000';
  const statusTag = g.live ? (g.half ? '<span class="gym-tag">HALFTIME</span>' : '<span class="gym-tag live"><span class="live-dot"></span>LIVE</span>')
    : g.final ? '<span class="gym-tag final">FINAL</span>' : `<span class="gym-tag">TIP ${g.tip} ET</span>`;
  const marquee = team => {
    let txt;
    if(!g.live && !g.final) txt = '';  // pregame: blank (tip time is under the period)
    else { const t = topFantasyPlayer(ev.id, team);
      txt = t ? `${playerShortName(t.name)} ${(+t.fp).toFixed(0)} FP` : 'NO FP YET'; }
    const scroll = txt.length > 16;
    return `<div class="gym-marquee"><div class="gym-marquee-text${scroll?' scroll':''}">${txt}</div></div>`;
  };
  const homeWin = g.final && +g.home.score > +g.away.score, awayWin = g.final && +g.away.score > +g.home.score;
  const score = c => (g.live||g.final) ? +c.score||0 : 0;

  el.innerHTML = `
  <div class="gym" onclick="showNbaBoxScore('${ev.id}')" role="button" aria-label="Open box score">
    <div class="gym-row">
      <div class="gym-team">
        <div class="gym-label${awayWin?' win':''}">${g.awayAb}</div>
        <div class="gym-win">${scoreLed(score(g.away), RED, 46)}</div>
        ${marquee(g.awayAb)}
      </div>
      <div class="gym-center">
        <div class="gym-win clock${g.live&&!g.half?' ticking':''}">${ledText(boardClock(g), AMBER, 34)}</div>
        <div class="gym-label sm">PERIOD</div>
        <div class="gym-win small">${g.per==='OT' ? '<span class="gym-ot">OT</span>' : ledText((g.live||g.final)?g.per:' ', AMBER, 30)}</div>
        ${statusTag}
      </div>
      <div class="gym-team">
        <div class="gym-label${homeWin?' win':''}">${g.homeAb}</div>
        <div class="gym-win">${scoreLed(score(g.home), RED, 46)}</div>
        ${marquee(g.homeAb)}
      </div>
    </div>
    <div class="gym-hint">TAP FOR BOX SCORE</div>
  </div>${SB_MIN_BTN('-MIN')}`;
}
// "-MIN" shrinks the Did You Know?/scoreboard panel to a one-line strip; "+MAX" restores it (remembered per device)
let sbMin = (()=>{ try{ return localStorage.getItem('sbMin')==='1'; }catch(e){ return false; } })();
function SB_MIN_BTN(lbl){ return `<button class="sb-min-btn" onclick="event.stopPropagation();sbToggleMin()" aria-label="${lbl==='+MAX'?'Expand':'Minimize'} scoreboard">${lbl}</button>`; }
function sbToggleMin(){ sbMin = !sbMin; try{ localStorage.setItem('sbMin', sbMin?'1':'0'); }catch(e){} renderScoreboard(); }

// NBA standings by conference (ESPN), in a pop-up from the Home scoreboard row
let _nbaStandingsConf = 'Eastern Conference';
async function showNbaStandings(conf){
  if(conf) _nbaStandingsConf = conf;
  let m = document.getElementById('nba-standings-modal');
  if(!m){
    m = document.createElement('div'); m.id='nba-standings-modal'; m.className='top-sheet-overlay';
    m.onclick = e=>{ if(e.target===m) m.remove(); };
    document.body.appendChild(m);
  }
  const head = `<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--border);flex-shrink:0">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--text1)">🏆 NBA STANDINGS</div>
      <button onclick="document.getElementById('nba-standings-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button></div>
    <div style="display:flex;border-bottom:1px solid var(--border);margin:0 16px;flex-shrink:0">${['Eastern Conference','Western Conference'].map(c=>`<button onclick="showNbaStandings('${c}')" style="flex:1;padding:9px 0;font-family:var(--pixel);font-size:6px;border:none;background:transparent;cursor:pointer;border-bottom:2px solid ${_nbaStandingsConf===c?'var(--accent1)':'transparent'};color:${_nbaStandingsConf===c?'var(--accent1)':'var(--text3)'}">${c.split(' ')[0].toUpperCase()}</button>`).join('')}</div>`;
  m.innerHTML = `<div class="top-sheet">${head}<div class="top-sheet-body" id="nba-standings-body"><div style="padding:32px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">LOADING…</div></div></div>`;
  try{
    if(!window._nbaStandingsData || Date.now()-window._nbaStandingsAt > 10*60*1000){
      window._nbaStandingsData = await fetch('https://site.api.espn.com/apis/v2/sports/basketball/nba/standings').then(r=>r.json());
      window._nbaStandingsAt = Date.now();
    }
    const conf = (window._nbaStandingsData.children||[]).find(c=>c.name===_nbaStandingsConf);
    const stat = (e,n) => (e.stats||[]).find(x=>x.name===n);
    const rows = (conf?.standings?.entries||[]).map(e=>({abbr:espnToAbbr((e.team?.abbreviation||'').toUpperCase()), name:e.team?.shortDisplayName||e.team?.displayName||'',
      seed:+(stat(e,'playoffSeed')?.value||99), w:stat(e,'wins')?.displayValue||'0', l:stat(e,'losses')?.displayValue||'0',
      pct:stat(e,'winPercent')?.displayValue||'—', gb:stat(e,'gamesBehind')?.displayValue||'—', strk:stat(e,'streak')?.displayValue||'—'}))
      .sort((a,b)=>a.seed-b.seed);
    const c = 'padding:7px 2px;text-align:center';
    document.getElementById('nba-standings-body').innerHTML = `<table style="width:100%;border-collapse:collapse;font-family:var(--pixel);font-size:6px">
      <thead><tr style="color:var(--text3);background:var(--bg3)"><th style="${c}">#</th><th style="${c};text-align:left">TEAM</th><th style="${c}">W</th><th style="${c}">L</th><th style="${c}">PCT</th><th style="${c}">GB</th><th style="${c}">STRK</th></tr></thead>
      <tbody>${rows.map((r,i)=>`<tr style="border-bottom:1px solid var(--border);${i===5||i===9?'border-bottom:2px dashed var(--text3);':''}">
        <td style="${c};color:var(--text3)">${i+1}</td>
        <td style="${c};text-align:left;color:var(--text1);white-space:nowrap">${r.abbr} <span style="color:var(--text3)">${r.name.toUpperCase()}</span></td>
        <td style="${c};color:var(--text1)">${r.w}</td><td style="${c};color:var(--text1)">${r.l}</td>
        <td style="${c};color:var(--text2)">${r.pct}</td><td style="${c};color:var(--text2)">${r.gb}</td>
        <td style="${c};color:${/^W/.test(r.strk)?'var(--accent2)':/^L/.test(r.strk)?'var(--accent4)':'var(--text2)'}">${r.strk}</td></tr>`).join('')}</tbody></table>
      <div style="font-family:var(--pixel);font-size:4.5px;color:var(--text3);margin-top:8px;line-height:1.8">TOP 6: PLAYOFFS · 7–10: PLAY-IN</div>`;
  }catch(e){
    document.getElementById('nba-standings-body').innerHTML = '<div style="padding:32px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">STANDINGS UNAVAILABLE RIGHT NOW</div>';
  }
}

// Full ESPN box score for one NBA game, both teams, with FP per player
async function showNbaBoxScore(eventId){
  const ev = SB_EVENTS.find(e=>e.id===eventId); if(!ev) return;
  const g = scoreboardInfo(ev);
  document.getElementById('nba-box-modal')?.remove();
  const m = document.createElement('div');
  m.id='nba-box-modal'; m.className='top-sheet-overlay';
  m.onclick=e=>{ if(e.target===m) m.remove(); };
  const head = `<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--border);flex-shrink:0">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--text1)">${g.awayAb} ${(g.live||g.final)?(+g.away.score||0):''} <span style="color:var(--text3)">@</span> ${g.homeAb} ${(g.live||g.final)?(+g.home.score||0):''}
        <div style="font-family:var(--pixel);font-size:5.5px;color:${g.live?'var(--accent4)':'var(--text3)'};margin-top:5px">${g.live?(g.half?'HALFTIME':`${g.per==='OT'?'OT':'Q'+g.per} · ${boardClock(g).trim()}`):g.final?'FINAL':'TIP-OFF '+g.tip+' ET'}</div></div>
      <button onclick="document.getElementById('nba-box-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
    </div>`;
  m.innerHTML = `<div class="top-sheet">${head}<div class="top-sheet-body" id="nba-box-body"><div style="padding:32px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">LOADING BOX SCORE…</div></div></div>`;
  document.body.appendChild(m);
  const body = document.getElementById('nba-box-body');
  if(!g.live && !g.final){ body.innerHTML = '<div style="padding:32px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">BOX SCORE AVAILABLE AT TIP-OFF</div>'; return; }
  try{
    const res = await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${eventId}`);
    const data = await res.json();
    const teams = data?.boxscore?.players || [];
    if(!teams.length) throw new Error('no box');
    const num = v => parseInt(v)||0;
    const split = v => String(v||'0-0').split('-').map(num);
    body.innerHTML = teams.map(t=>{
      const abbr = espnToAbbr((t.team?.abbreviation||'').toUpperCase());
      const grp = (t.statistics||[])[0] || {};
      const L = (grp.labels||[]).map(x=>String(x).toUpperCase());
      const at = (row, lbl) => row[L.indexOf(lbl)];
      const rows = (grp.athletes||[]).map(a=>{
        const r = a.stats||[]; const name = plainName(a.athlete?.displayName||'');
        if(!r.length || /^DN[PD]/i.test(r[0]||'')) return {name, dnp:true, starter:a.starter};
        const [fgm,fga] = split(at(r,'FG')), [ftm,fta] = split(at(r,'FT'));
        const st = {pts:num(at(r,'PTS')), reb:num(at(r,'REB')), ast:num(at(r,'AST')), stl:num(at(r,'STL')), blk:num(at(r,'BLK')), to:num(at(r,'TO')), fgm,fga,ftm,fta};
        return {name, starter:a.starter, min:at(r,'MIN')||'', ...st, fp:calcFP(st)};
      });
      const tr = x => { const pl = PLAYERS.find(p=>normName(p.name)===normName(x.name));
        const nm = pl ? `<span onclick="${pcardOnclick(pl.name)}" style="cursor:pointer;color:${rosterOwnerOf(pl.id)?'#ffd93d':'var(--text1)'}">${x.name}</span>` : x.name;
        return x.dnp ? `<tr style="opacity:.5"><td style="padding:6px 2px">${nm}</td><td colspan="8" style="padding:6px 2px;color:var(--text3)">DNP</td></tr>`
          : `<tr><td style="padding:6px 2px;white-space:nowrap;max-width:110px;overflow:hidden;text-overflow:ellipsis">${nm}</td><td>${x.min}</td><td>${x.pts}</td><td>${x.reb}</td><td>${x.ast}</td><td>${x.stl}</td><td>${x.blk}</td><td style="color:var(--accent4)">${x.to}</td><td style="color:var(--accent3)">${x.fp}</td></tr>`; };
      return `<div style="font-family:var(--pixel);font-size:7px;color:var(--accent1);margin:14px 0 6px">${abbr}</div>
        <table style="width:100%;border-collapse:collapse;font-family:var(--pixel);font-size:5px;text-align:center">
          <thead><tr style="background:var(--bg3);color:var(--text3)"><th style="text-align:left;padding:6px 2px;font-weight:normal">PLAYER</th><th style="font-weight:normal">MIN</th><th style="font-weight:normal">PTS</th><th style="font-weight:normal">REB</th><th style="font-weight:normal">AST</th><th style="font-weight:normal">STL</th><th style="font-weight:normal">BLK</th><th style="font-weight:normal">TO</th><th style="font-weight:normal;color:var(--accent3)">FP</th></tr></thead>
          <tbody>${rows.sort((a,b)=>(b.starter?1:0)-(a.starter?1:0)||(b.fp||-99)-(a.fp||-99)).map(tr).join('')}</tbody>
        </table>`;
    }).join('') + `<div style="font-family:var(--pixel);font-size:4.5px;color:var(--text3);margin-top:10px;line-height:1.8"><span style="color:#ffd93d">YELLOW</span> = ON A FANTASY ROSTER · TAP A NAME FOR HIS PLAYER CARD</div>`;
  }catch(e){
    body.innerHTML = '<div style="padding:32px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">BOX SCORE UNAVAILABLE RIGHT NOW</div>';
  }
}

// Faster refresh for the scoreboard while a game is live and Home is open
setInterval(async ()=>{
  if(currentScreen!=='home' || !SB_EVENTS.some(e=>e.competitions?.[0]?.status?.type?.state==='in')) return;
  try{
    const d = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d.replace(/-/g,'')}`);
    if(res.ok){ const data = await res.json(); if(data.events?.length) setScoreboardEvents(data.events); }
  }catch(e){}
}, 20000);

// Monday banner: picks are open for this week's Weekly Line-up Challenge
function renderWlcHomeBanner(){
  const el = document.getElementById('wlc-home-banner'); if(!el) return;
  const wk = wlcWeekKey(), w = wlcVisibleWeek(wk);
  const mine = ((leagueState?.wlc?.lineups||{})[wk]||{})[getMyId()];
  const show = w && w.status==='active' && !w.testers && !isWlcLocked(wk) && !mine?.saved;
  if(!show){ el.style.display='none'; el.innerHTML=''; return; }
  const lock = w.tipoffTime ? new Date(w.tipoffTime).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) + ' ET' : '';
  el.style.display='block';
  el.innerHTML = `<div class="wlc-home-banner" onclick="showScreen('wlc')">
    <div class="whb-title">🔮 ${wk==='2026-10-26' ? 'Tap here to access the first Weekly Line-up Challenge!' : 'Tap here to make your Weekly Line-up Challenge picks!'}</div>
    <div class="whb-sub">ONLY AVAILABLE EACH MONDAY PRIOR TO TIP-OFF${lock?` · PICKS LOCK ${lock}`:''}</div>
  </div>`;
}

// "OPTIMIZE LINE-UP!": a bench player has a game today (not started yet) while an Active
// player has no game today. Tapping it opens my roster.
function lineupNeedsOptimizing(mid){
  if(!mid || !leagueState) return false;
  const games = todayGamesCache || {}; if(!Object.keys(games).length) return false;
  const roster = ((leagueState.rosters||{})[mid]||[]).map(String), ir = String(getIrSlot(mid)??'');
  const active = ((leagueState.active||{})[mid] || autoActiveFor(mid)).map(String);
  const plays = id => { const p=getPlayer(+id)||getPlayer(id); return p && games[(p.team||'').toUpperCase()]; };
  const out = id => { const p=getPlayer(+id)||getPlayer(id); return p && injuryInfo(p.name)?.isOut; };
  const benchReady = roster.some(id=>id!==ir && !active.includes(id) && plays(id) && !plays(id).isLive && !plays(id).isFinal && !out(id));
  const activeIdle = active.some(id=>roster.includes(id) && !plays(id));
  return benchReady && activeIdle;
}
// Open IR spot + a player listed OUT on the roster: he could go on IR, freeing a spot for a pickup
function irSuggestion(mid){
  if(!mid || !leagueState || getIrSlot(mid)) return null;
  const roster = (leagueState.rosters||{})[mid]||[];
  for(const id of roster){ const p = getPlayer(id); if(p && injuryInfo(p.name)?.isOut) return p; }
  return null;
}
function lineupAlertText(mid){
  const opt = lineupNeedsOptimizing(mid), ir = irSuggestion(mid);
  return opt && ir ? '⚠ OPTIMIZE LINE-UP + IR!' : opt ? '⚠ OPTIMIZE LINE-UP!' : ir ? '⚠ OPEN IR SPOT!' : '';
}
function renderOptimizeAlert(outOfRun){
  const el = document.getElementById('optimize-alert'); if(!el) return;
  const mid = getMyId(), txt = outOfRun ? '' : lineupAlertText(mid), ir = !outOfRun && irSuggestion(mid);
  el.hidden = !txt; el.textContent = txt;
  el.title = ir ? `${ir.name} is OUT and your IR spot is open. Move him to IR and pick up someone.` : '';
}
function renderHomeScreen(){
  renderWlcHomeBanner();
  renderScoreboard();
  renderNewsBanner();
  renderDuelRecap();
  renderDuelCard();
  renderFuturesDuel();
  // Someone who joined mid-run isn't in the fantasy league yet: no match-ups or fantasy stats
  const runNow = getCurrentRun()?.id, mid = getMyId();
  const outOfRun = !!(mid && runNow && !inFantasyRun(mid, runNow));
  const blk = document.getElementById('home-fantasy-block'), wait = document.getElementById('home-fantasy-wait');
  if(blk) blk.style.display = outOfRun ? 'none' : '';
  if(wait){
    wait.style.display = outOfRun ? '' : 'none';
    if(outOfRun) wait.innerHTML = fantasySignupCardHtml(runNow, mid);
  }
  renderSignupNotice();
  if(!outOfRun){ renderHomeMatchups(); renderQuickStats(); }
  renderOptimizeAlert(outOfRun);
}

// ── DUEL SCREEN ──────────────────────────────────────────────────────────────
function renderDuelScreen(){
  const el = document.getElementById('duel-screen-content');
  if(!el) return;

  const duel = getTodaysDuel();
  const managers = leagueState.managers || [];
  const streaks = leagueState.duelStreaks || {};
  const today = todayKey();
  const yesterday = getPrevDateKey(today);

  // Build leaderboard table
  const rows = managers.map(m=>{
    const s = streaks[m.id] || {streak:0, totalCorrect:0, lastDate:null};
    const live = liveDuelStreak(s);
    return {...m, streak:live, totalCorrect:s.totalCorrect||0};
  }).sort((a,b)=>b.streak!==a.streak?b.streak-a.streak:b.totalCorrect-a.totalCorrect);
  const myId = getMyId();

  const seasonLive = new Date() >= NBA_SEASON_START;
  const seasonNote = !seasonLive
    ? `<div style="background:rgba(74,158,255,.1);border:1px solid rgba(74,158,255,.3);border-radius:var(--radius);padding:8px 12px;margin:0 14px 12px;font-family:var(--pixel);font-size:5.5px;color:var(--accent1)">⚡ STREAKS & LEADERBOARD COUNT STARTING OCT 20 WHEN THE SEASON TIPS OFF</div>`
    : '';

  const lbRows = (leagueState.managers||[]).length ? duelLeaderboardHtml(14) : '';

  // Two tabs like the Weekly Challenge: Current (today's duel + yesterday's recap) and Standings
  if(!window._duelTab) window._duelTab = 'current';
  const tab = window._duelTab;
  const tabBtn = (id,label) => `<button onclick="window._duelTab='${id}';renderDuelScreen()" style="flex:1;padding:9px;background:none;border:none;font-family:var(--pixel);font-size:6px;cursor:pointer;color:${tab===id?'var(--accent2)':'var(--text3)'};border-bottom:${tab===id?'2px solid var(--accent2)':'none'}">${label}</button>`;
  const recap = duelRecapHtml(yesterday);
  el.innerHTML = `
    <div style="padding:12px 0 80px">
      <div style="display:flex;border-bottom:1px solid var(--border);margin:0 14px 12px">${tabBtn('current','CURRENT')}${tabBtn('standings','STANDINGS')}</div>
      ${tab==='current' ? `
        <div class="dt-slot" style="padding:0 14px"></div>
        <div id="duel-card-container-screen" style="padding:0 14px 4px"></div>
        <div class="fd-slot" style="padding:0 14px"></div>
        ${recap ? `<div class="section-label" style="margin-top:14px">YESTERDAY'S DUEL</div><div style="padding:0 14px">${recap}</div>` : ''}` : `
        ${seasonNote}
        <div class="dt-tabs" style="margin:0 14px 10px"><button type="button" class="${(window._duelLb||'daily')==='daily'?'on':''}" onclick="window._duelLb='daily';renderDuelScreen()">⚡ DAILY DUEL</button><button type="button" class="${window._duelLb==='futures'?'on':''}" onclick="window._duelLb='futures';renderDuelScreen()">🔮 FUTURES DUEL</button></div>
        <div class="card" style="padding:0;overflow:hidden">
          <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);padding:8px 14px;border-bottom:1px solid var(--border)">${window._duelLb==='futures' ? 'RANKED BY CURRENT STREAK · TIEBREAK: % CORRECT · TAP ANYONE FOR THEIR FUTURES PICKS' : 'RANKED BY CURRENT STREAK · TIEBREAK: % CORRECT · TAP ANYONE FOR THEIR FUTURES PICKS'}</div>
          ${window._duelLb==='futures' ? futuresLeaderboardHtml(14) : (lbRows || '<div style="padding:20px;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">NO PICKS YET</div>')}
        </div>`}
    </div>`;

  renderFuturesDuel();
  // Render duel card into screen container using shared renderDuelCard logic
  const screenCardEl = document.getElementById('duel-card-container-screen');
  if(screenCardEl){
    // Temporarily point renderDuelCard at the screen container
    const orig = document.getElementById('duel-card-container');
    if(orig) orig.id = '_duel-card-container-tmp';
    screenCardEl.id = 'duel-card-container';
    renderDuelCard();
    screenCardEl.id = 'duel-card-container-screen';
    if(orig) orig.id = 'duel-card-container';
  }
}

// ── NEWS BANNER ───────────────────────────────────────────────────────────────
// Shows contextual info above the Daily Duel card:
//   • During draft window → draft schedule + who's on the clock
//   • During season → top fantasy scorer headlines
//   • Off-season / nothing → hidden

// Draft windows per run (inclusive start/end, ET)
const DRAFT_WINDOWS = [
  { run:1, label:'FALL DRAFT',   start:'2026-10-18T20:30:00-04:00', end:'2026-10-19T23:59:00-04:00' },
  // Dec 20: the Winter draft runs in NEXT (drafts['2'], picks kept apart from the Fall rosters until Dec 28), so the old draft code must never act on run 2
  { run:2, label:'WINTER DRAFT', start:'2026-12-01T00:00:00-05:00', end:'2026-12-01T00:01:00-05:00' },
  { run:3, label:'SPRING DRAFT', start:'2027-03-29T20:30:00-04:00', end:'2027-03-31T12:00:00-04:00' },
  { run:4, label:'SUMMER DRAFT', start:'2027-06-21T20:30:00-04:00', end:'2027-06-23T12:00:00-04:00' },
];

function renderNewsBanner(){
  const el = document.getElementById('news-banner');
  if(!el) return;

  const now = new Date();
  const rows = [];

  // ── Check draft windows ──────────────────────────────────────────────────
  DRAFT_WINDOWS.forEach(dw => {
    const s = new Date(dw.start), e = new Date(dw.end);
    const isLive = now >= s && now <= e;
    const isSoon = !isLive && now < s && (s - now) < 7 * 24 * 60 * 60 * 1000; // within 7 days

    if(isLive || isSoon){
      const fmtDT = d => d.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/New_York'}) + ' · ' +
        d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York',timeZoneName:'short'}).replace('EDT','EST');

      const draft = (leagueState?.drafts||{})[dw.run];
      const isDraftComplete = draft?.status === 'complete';
      if(isDraftComplete){
        rows.push({
          label:'live', labelText:'✓ DONE',
          text: `${dw.label} is complete — all rosters set!`
        });
      } else if(isLive){
        // Who's on the clock?
        const onClock = getDraftOnClock(dw.run);
        rows.push({
          label:'live', labelText:'LIVE',
          text: onClock
            ? `${dw.label} is live · On the clock: <strong>${onClock}</strong>`
            : `${dw.label} is underway · Ends ${fmtDT(e)}`
        });
      } else {
        rows.push({
          label:'draft', labelText:'DRAFT',
          text:`${dw.label} · ${fmtDT(s)} – ${fmtDT(e)}`
        });
      }
    }
  });

  // ── Top scorers from this week (during season) ───────────────────────────
  if(!rows.length){
    const top = getTopScorerHeadlines();
    top.forEach(h => rows.push({ label:'top', labelText:'TOP', text: h }));
  }

  // ── Voided Daily Duel notice (always first) ─────────────────────────────
  const voidNotice = getDuelVoidNotice();
  if(voidNotice) rows.unshift({ label:'duel', labelText:'DUEL', text: voidNotice });

  if(!rows.length){ el.style.display='none'; return; }

  const fmtDateEST = d => d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'America/New_York'});
  const fmtTimeEST = d => d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York',timeZoneName:'short'}).replace('EDT','EST');

  // Find next upcoming draft for sub-header
  const nextDraft = DRAFT_WINDOWS.find(dw=>{
    const s=new Date(dw.start); return now<s;
  });

  let html = '';
  // header with EST date + draft time on second row
  html += `<div class="news-banner-header"><span>📋 LEAGUE NEWS</span><span style="color:var(--text3)">${fmtDateEST(now)}</span></div>`;
  rows.forEach(r=>{
    html += `<div class="news-banner-row">
      <span class="news-banner-label ${r.label}">${r.labelText}</span>
      <span>${r.text}</span>
    </div>`;
  });

  el.innerHTML = html;
  el.style.display = 'block';
}

// Returns the randomized manager order for a draft run, generating+storing it if needed.
// order is an array of manager IDs shuffled once when the draft starts, then frozen.
function ensureDraftRecord(runId){
  // Creates and saves a draft record the first time a live draft needs one.
  // Also generates the shuffled order if not yet set.
  if(!leagueState.drafts) leagueState.drafts={};
  if(!leagueState.drafts[runId]) leagueState.drafts[runId]={status:'active',currentPick:0};
  const draft = leagueState.drafts[runId];
  if(!draft.status) draft.status='active';
  if(!draft.order?.length){
    const managers = [...(leagueState.managers||[])];
    for(let i=managers.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [managers[i],managers[j]]=[managers[j],managers[i]];
    }
    draft.order = managers.map(m=>m.id);
    // Order will be persisted by the caller's saveLeagueState
  }
  return draft;
}

function getDraftOrder(runId){
  const dw = DRAFT_WINDOWS.find(d=>d.run===runId);
  const now = new Date();
  const isLive = dw && now >= new Date(dw.start) && now <= new Date(dw.end);
  if(!leagueState?.managers?.length) return [];
  const existing = (leagueState.drafts||{})[runId];
  // If order already stored, return it
  if(existing?.order?.length) return existing.order.map(id=>(leagueState.managers||[]).find(m=>m.id===id)).filter(Boolean);
  // If draft is live and no order yet, create it now
  if(isLive){
    const draft = ensureDraftRecord(runId);
    return draft.order.map(id=>(leagueState.managers||[]).find(m=>m.id===id)).filter(Boolean);
  }
  // Pre-draft: just show signup order as preview
  return leagueState.managers||[];
}

function getDraftOnClock(runId){
  const dw = DRAFT_WINDOWS.find(d=>d.run===runId);
  const now = new Date();
  if(!dw || now < new Date(dw.start) || now > new Date(dw.end)) return null;
  const draft = (leagueState.drafts||{})[runId];
  if(draft?.status === 'complete') return null; // draft is done
  const pick = draft?.currentPick || 0;
  const managers = getDraftOrder(runId);
  if(!managers.length) return null;
  const round = Math.floor(pick / managers.length);
  const posInRound = pick % managers.length;
  const idx = round % 2 === 0 ? posInRound : (managers.length - 1 - posInRound);
  return teamLabel(managers[idx]) || null;
}

function getTopScorerHeadlines(){
  // Pull top 3 FP scorers from current week's rosters
  const managers = leagueState.managers || [];
  if(!managers.length) return [];

  const lines = [];
  const allRosters = managers.flatMap(m => {
    const roster = (m.rosters || {})[currentRun] || [];
    return roster.map(pid => ({ mid: m.id, mname: teamLabel(m), pid }));
  });

  // Score each by projected PPG as proxy (no live stats yet)
  const scored = allRosters.map(r => {
    const p = getPlayer(r.pid);
    return p ? { ...r, fp: p.ppg + p.rpg*1.2 + p.apg*1.5 + p.spg*3 + p.bpg*3, player: p } : null;
  }).filter(Boolean).sort((a,b)=>b.fp-a.fp);

  scored.slice(0,3).forEach((s,i) => {
    const medal = ['🥇','🥈','🥉'][i];
    lines.push(`${medal} <strong>${s.player.name}</strong> · ${s.fp.toFixed(1)} proj FP (${s.mname})`);
  });
  return lines;
}

// ── DAILY DUEL ───────────────────────────────────────────────────────────────
// Duel stored in leagueState.duels:
// {
//   [dateKey]: {
//     pid1, pid2,          // player IDs
//     stat,                // 'pts'|'reb'|'ast'|'fp'|'reb+ast'|'stl+blk'
//     prompt,              // display question
//     result: null | 1 | 2 | 'tie',  // set after games finish
//     score1, score2,      // actual stat values (filled when result set)
//     picks: { [managerId]: 1|2 }
//   }
// }
// leagueState.duelStreaks: { [managerId]: { streak, lastDate, totalCorrect } }
// STREAK RULE: you must vote in every Daily Duel. Skipping one breaks the streak.
// Days with no Duel (no NBA games) don't count either way, so "previous day"
// always means the previous day that HAD a Duel.
function prevDuelDateKey(dk){
  const keys = Object.keys(leagueState.duels||{}).filter(k=>k<dk).sort();
  return keys.length ? keys[keys.length-1] : getPrevDateKey(dk);
}

// Streak as it stands right now, for display.
function liveDuelStreak(s){
  if(!s) return 0;
  const today = todayKey();
  if(s.lastDate === today) return s.streak || 0;
  // Today's Duel already settled and this person wasn't in it -> they skipped
  const td = (leagueState.duels||{})[today];
  if(td && td.result !== null && td.result !== undefined) return 0;
  return s.lastDate === prevDuelDateKey(today) ? (s.streak || 0) : 0;
}

const DUEL_STAT_TEMPLATES = [
  // maxDiff = max allowed difference in the featured stat
  // maxPpgDiff = max PPG gap between the two players (usage/role proxy — keeps matchups competitive)
  { stat:'pts',     label:'PTS',     statKey:'ppg',     maxDiff:4,  maxPpgDiff:5 },
  { stat:'reb',     label:'REB',     statKey:'rpg',     maxDiff:2,  maxPpgDiff:6 },
  { stat:'ast',     label:'AST',     statKey:'apg',     maxDiff:2,  maxPpgDiff:6 },
  { stat:'fp',      label:'FP',      statKey:'fp',      maxDiff:5,  maxPpgDiff:5 },
  { stat:'reb+ast', label:'REB+AST', statKey:'reb+ast', maxDiff:3,  maxPpgDiff:6 },
  { stat:'stl+blk', label:'STL+BLK', statKey:'stl+blk', maxDiff:1, maxPpgDiff:7 },
  { stat:'pts',     label:'PTS',     statKey:'ppg',     maxDiff:4,  maxPpgDiff:5 },
  { stat:'fp',      label:'FP',      statKey:'fp',      maxDiff:5,  maxPpgDiff:5 },
];

// ── DAILY THEMES ── starting Mon Oct 26 every weekday has its own duel type.
// Before that date: player duels only (no team duels until the custom logos are ready).
const DUEL_THEMES_START = '2026-10-26';
// Hand-picked player duels by date: [pid1, pid2] (PLAYERS ids)
const DUEL_PLAYER_PLANS = {
  '2026-10-28': [601, 1402],   // Wet Wednesday: Donovan Mitchell vs Austin Reaves, both 3.0 3PM/game this season
  '2026-12-03': [3001, 1501],  // Thorough Thursday, only 3 games: Trae Young vs Ja Morant (neither featured yet)
};
const TEAM_DUELS_START = '2026-10-27';
const DUEL_THEMES = {
  1:{ name:'MONSTER MONDAY',        stat:'pra',     prompt:'Who has more points + rebounds + assists tonight?' },
  2:{ name:'TEAMS TUESDAY',         stat:'team',    prompt:'Who wins tonight?' },
  3:{ name:'WET WEDNESDAY 💦',      stat:'tpm',     prompt:'Who makes more 3-pointers tonight?' },
  4:{ name:'THOROUGH THURSDAY',     stat:'fp',      prompt:'Who earns more Fantasy Points?' },
  5:{ name:'FREE THROW FRIDAY',     stat:'ftm',     prompt:'Who makes more free throws tonight?' },
  6:{ name:'STOCKS SATURDAY 📈',    stat:'stl+blk', prompt:'Who records the most steals + blocks today?' },
  0:{ name:'SWISH SUNDAY',          stat:'pts',     prompt:'Who scores the most points today?' },
};
// NBA Cup nights: the duel is a team pick from one of that night's games
const NBA_CUP_DAYS = ['2026-11-06','2026-11-13','2026-11-20','2026-11-24','2026-11-25','2026-11-27',   // group stage
                      '2026-12-04','2026-12-05',   // quarterfinals
                      '2026-12-08',                // semifinals
                      '2026-12-11'];               // final
const NBA_CUP_THEME = { name:'NBA CUP DUEL 🏆', stat:'team', prompt:'Which team will win?' };
function duelThemeFor(dateKey){
  if(dateKey < DUEL_THEMES_START) return null;
  if(NBA_CUP_DAYS.includes(dateKey)) return NBA_CUP_THEME;
  return DUEL_THEMES[new Date(dateKey+'T12:00:00Z').getUTCDay()];
}
// This season's (2026-27) 3PM / FTM per game for the duel pool. Players with 3+ games
// use this season's rate; everyone else keeps last season's average.
let _curSeasonLoaded = false;
async function loadCurrentSeasonShooting(players){
  if(!bdlKey || !players.length) return;
  const byNorm = {};
  try{ const pc = JSON.parse(localStorage.getItem(BDL_CACHE_KEY)||'null'); (pc?.players||[]).forEach(p=>{ byNorm[normName(p.name)] = p; }); }catch(e){}
  const idMap = {};
  players.forEach(p=>{ const b = byNorm[normName(p.name)]; const id = b && (b.bdlId ?? b.id); if(id!=null) idMap[id] = p; });
  const ids = Object.keys(idMap);
  const mins = v => { if(v==null) return 0; if(typeof v==='number') return v; const [m,sec]=String(v).split(':'); return (+m||0)+((+sec||0)/60); };
  // BDL's /season_averages only takes ONE player per call now (a list returns an error, which
  // left every themed 3PM/FTM duel with no data). Add up this season's box scores instead.
  const agg = {}; let gotAny = false;
  for(let i=0;i<ids.length;i+=100){
    const chunk = ids.slice(i,i+100); let cursor = 0, ok = true;
    try{
      for(let page=0; page<30; page++){
        const params = {'seasons[]':2026, per_page:100, 'player_ids[]':chunk}; if(cursor) params.cursor = cursor;
        const res = await bdlFetch('/stats', params);
        if(!res?.data){ ok = false; break; }
        for(const r of res.data){
          if(r.game?.postseason) continue;
          const m = mins(r.min); if(m<=0) continue;
          const a = agg[r.player?.id ?? r.player_id] ||= {gp:0, min:0, tpm:0, ftm:0};
          a.gp++; a.min += m; a.tpm += r.fg3m||0; a.ftm += r.ftm||0;
        }
        cursor = res.meta?.next_cursor; if(!cursor) break;
      }
    }catch(e){ ok = false; console.warn('[duel] current-season stats fetch failed', e); }
    if(!ok) continue;                 // couldn't load this batch → don't judge these players
    gotAny = true;
    chunk.forEach(id=>{ const p = idMap[id], a = agg[id];
      p.gpNow = a ? a.gp : 0; p.minNow = a ? a.min/a.gp : 0;
      p.tpgNow = a ? a.tpm/a.gp : 0; p.ftpgNow = a ? a.ftm/a.gp : 0; });
  }
  if(gotAny) _curSeasonLoaded = true;
}
// Duel players must be in the rotation THIS season: played and averaging 22+ minutes.
// (Last season's scoring alone picked Tre Mann, who now barely plays.) If this season's
// numbers couldn't be loaded, nobody is excluded.
const DUEL_MIN_MINUTES = 22;
const inDuelRotation = p => (!_curSeasonLoaded || p.gpNow==null) ? true : (p.gpNow>=1 && p.minNow>=DUEL_MIN_MINUTES);
const duelTpg  = p => (p.gpNow>=3 ? p.tpgNow  : p.tpg)  || 0;
const duelFtpg = p => (p.gpNow>=3 ? p.ftpgNow : p.ftpg) || 0;

// Parlay line: his scoring average rounded down to a multiple of 5 (27.3 → 25+)
function parlayLine(p){ return Math.max(10, Math.floor((p.ppg||0)/5)*5); }
// Double-double check on a stat line
function isDoubleDouble(st){ return ['pts','reb','ast','stl','blk'].filter(k=>(st?.[k]||0)>=10).length >= 2; }

// Two players from different teams, close on 'val' and on scoring average
function pickDuelPair(seed, pool, val, maxDiff, maxPpgDiff){
  const shuffled = [...pool].sort((a,b)=>((seed*a.id)%997)-((seed*b.id)%997));
  for(let i=0;i<shuffled.length;i++){
    const a = shuffled[i], va = val(a);
    for(let j=i+1;j<shuffled.length;j++){
      const b = shuffled[j];
      if(a.team===b.team) continue;
      if(Math.abs(a.ppg-b.ppg) > maxPpgDiff) continue;
      if(Math.abs(va-val(b)) <= maxDiff) return [a,b];
    }
  }
  return null;
}

// Themed duel for a date (Monday–Sunday), or null to fall back to a classic points duel
function themedDuel(dateKey, theme, seed, eligible, matchups){
  const base = { theme: theme.name, stat: theme.stat, prompt: theme.prompt,
                 result:null, score1:null, score2:null, picks:{}, generatedAt:new Date().toISOString() };
  if(theme.stat==='team'){
    if(!matchups.length) return null;
    const plan = duelPlanFor(dateKey);
    if(plan && matchups.some(m=>m.includes(plan[0]) && m.includes(plan[1])))
      return {...base, type:'team', team1:plan[0], team2:plan[1], pid1:null, pid2:null};
    const [away, home] = matchups[seed % matchups.length];
    return {...base, type:'team', team1:away, team2:home, pid1:null, pid2:null};
  }
  if(theme.stat==='parlay'){
    // Same-game parlay: each side is "<star> scores his line AND his team wins".
    // Both can't hit (only one team wins); if neither hits it's a push.
    const order = matchups.map((m,i)=>({m, k:(seed*(i+7))%101})).sort((a,b)=>a.k-b.k).map(x=>x.m);
    for(const [away, home] of order){
      const star = t => eligible.filter(p=>(p.team||'').toUpperCase()===t && p.ppg>=18).sort((a,b)=>b.ppg-a.ppg)[0];
      const a = star(away), h = star(home);
      if(a && h) return {...base, type:'player', pid1:a.id, pid2:h.id, team1:away, team2:home, line1:parlayLine(a), line2:parlayLine(h)};
    }
    return null;
  }
  // Commissioner-picked players for this date (both must be eligible today)
  const pp = DUEL_PLAYER_PLANS[dateKey];
  const planned = pp && pp.map(id=>eligible.find(p=>String(p.id)===String(id)));
  const cfg = {
    pra:      { pool:p=>p.ppg>=18,                         val:p=>p.ppg+p.rpg+p.apg, maxDiff:4,   maxPpg:6 },
    tpm:      { pool:p=>duelTpg(p)>=1.8 && p.ppg>=14,     val:duelTpg,          maxDiff:0.4, maxPpg:8 },
    'stl+blk':{ pool:p=>(p.spg+p.bpg)>=1.5 && p.ppg>=14,  val:p=>p.spg+p.bpg,       maxDiff:0.4, maxPpg:10 },
    ftm:      { pool:p=>duelFtpg(p)>=3 && p.ppg>=18,      val:duelFtpg,         maxDiff:0.7, maxPpg:6 },
    dd:       { pool:p=>p.rpg>=7.5 && p.ppg>=14,          val:p=>p.ppg+p.rpg,       maxDiff:4,   maxPpg:8 },
    fp:       { pool:p=>p.ppg>=18,                         val:p=>+(seasonFpPG(p.name) ?? getPlayerProjFP(p))||0, maxDiff:4, maxPpg:6 },
    pts:      { pool:p=>p.ppg>=18,                         val:p=>p.ppg,             maxDiff:3,   maxPpg:3 },
  }[theme.stat];
  if(!cfg) return null;
  const pair = (planned && planned.every(Boolean) ? planned : null) || pickDuelPair(seed, eligible.filter(cfg.pool), cfg.val, cfg.maxDiff, cfg.maxPpg)
            || pickDuelPair(seed, eligible.filter(cfg.pool), cfg.val, cfg.maxDiff*2.5, cfg.maxPpg*2);
  if(!pair) return null;
  const avgs = (theme.stat==='tpm'||theme.stat==='ftm') ? {avg1:+cfg.val(pair[0]).toFixed(1), avg2:+cfg.val(pair[1]).toFixed(1)} : {};
  return {...base, type:'player', pid1:pair[0].id, pid2:pair[1].id, ...avgs};
}
// Team Pick'em duel type — just needs two NBA teams
const DUEL_TEAM_TEMPLATES = [
  { stat:'team', prompt:'Who wins tonight?' },
];

// Scroll the app to the top (phones scroll inside #app, desktop scrolls the page)
function appScrollTop(){ const a=document.getElementById('app'); if(a) a.scrollTop=0; window.scrollTo(0,0); }
function todayKey(){
  // Use ET (UTC-4 in EDT, UTC-5 in EST) and shift back 2 hours so the duel
  // rolls over at 2:00 AM ET instead of midnight — accommodates West Coast users.
  // e.g. 1:30 AM ET on Oct 19 → treated as Oct 18 (previous day's duel still active).
  const now = new Date();
  const shifted = new Date(now.getTime() - 2 * 60 * 60 * 1000); // subtract 2 hrs
  const et = new Date(shifted.toLocaleString('en-US', {timeZone:'America/New_York'}));
  const y = et.getFullYear();
  const m = String(et.getMonth()+1).padStart(2,'0');
  const d = String(et.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}

function getTodaysDuel(){
  const today = todayKey();
  return (leagueState.duels||{})[today] || null;
}

// Fetch NBA schedule for a given date (YYYY-MM-DD).
// Returns { teams: Set<string>, matchups: Array<[awayAbbr, homeAbbr]> }, or null on failure.
const _schedCache = {};
async function fetchTeamsPlayingOn(dateKey){
  if(_schedCache[dateKey]) return _schedCache[dateKey];
  try {
    const fmt = dateKey.replace(/-/g,'');
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${fmt}`);
    if(!res.ok) return null;
    const data = await res.json();
    const teams = new Set();
    const matchups = [];
    const tipByTeam = {}, oppByTeam = {};
    for(const ev of (data.events||[])){
      for(const comp of (ev.competitions||[])){
        const tip = comp.date || ev.date;
        const competitors = comp.competitors||[];
        // ESPN: homeAway field distinguishes home vs away
        let home = null, away = null;
        for(const c of competitors){
          const raw = c.team?.abbreviation?.toUpperCase();
          if(!raw) continue;
          const abbr = espnToAbbr(raw); // normalize ESPN abbrs (e.g. NY → NYK)
          teams.add(abbr);
          if(tip) tipByTeam[abbr] = tip;
          if(c.homeAway === 'home') home = abbr;
          else away = abbr;
        }
        if(home && away){ matchups.push([away, home]); oppByTeam[home] = {opp:away, home:true}; oppByTeam[away] = {opp:home, home:false}; }
      }
    }
    // A day the league is dark (e.g. Election Day) comes back as {empty:true}, not null (null = fetch failed)
    const out = teams.size > 0 ? { teams, matchups, tipByTeam, oppByTeam } : { empty:true, teams, matchups, tipByTeam, oppByTeam };
    _schedCache[dateKey] = out;
    return out;
  } catch(e){
    console.warn('[autoGenerateDuel] schedule fetch failed:', e);
    return null;
  }
}

// Auto-generate today's duel (called by boot or commissioner)
// Every 4th day (by seed) generates a Team Pick'em; otherwise a player stat duel
// with players matched within the stat's maxDiff threshold.
// Players are filtered to only those whose team plays on dateKey.
// Every duel gets lockAt = the earliest tip-off among the games involved; no picks after that.
// Variety: nobody who was in a duel in the last DUEL_REPEAT_DAYS days. If that leaves no fit for
// the day's theme, fall back to only sitting out yesterday's two players.
const DUEL_REPEAT_DAYS = 30;
function duelRecentPids(dateKey, days, extra){
  const [y,m,d] = dateKey.split('-').map(Number), from = new Date(y,m-1,d-days,12);
  const fromKey = `${from.getFullYear()}-${String(from.getMonth()+1).padStart(2,'0')}-${String(from.getDate()).padStart(2,'0')}`;
  const list = Object.entries(leagueState?.duels||{}).filter(([k])=>k>=fromKey && k<dateKey).map(([,v])=>v).concat(extra||[]);
  return new Set(list.filter(Boolean).flatMap(x=>[x.pid1, x.pid2]).filter(x=>x!=null).map(String));
}
async function autoGenerateDuel(forDate, extraRecent){
  const dateKey = forDate || todayKey();
  // Spread the spotlight: first try players who haven't been in a duel at all this season,
  // then anyone not featured in the last DUEL_REPEAT_DAYS days, then the loose 1-day rule below.
  let d = await _autoGenerateDuel(dateKey, extraRecent, 365);
  if(!d || (duelThemeFor(dateKey) && !d.theme && d.type!=='team')) d = await _autoGenerateDuel(dateKey, extraRecent, DUEL_REPEAT_DAYS);
  if(!d || (duelThemeFor(dateKey) && !d.theme && d.type!=='team')){
    const loose = await _autoGenerateDuel(dateKey, (extraRecent||[]).slice(-1), 1);
    if(loose && (!d || loose.theme)) d = loose;
  }
  if(d){
    const sched = await fetchTeamsPlayingOn(dateKey);
    const teams = d.type==='team' ? [d.team1, d.team2] : [getPlayer(d.pid1)?.team, getPlayer(d.pid2)?.team];
    const tips = teams.map(t=>sched?.tipByTeam?.[(t||'').toUpperCase()]).filter(Boolean).map(x=>new Date(x).getTime());
    if(tips.length) d.lockAt = new Date(Math.min(...tips)).toISOString();
  }
  return d;
}
async function _autoGenerateDuel(forDate, extraRecent, repeatDays=1){
  const dateKey = forDate || todayKey();
  const seed = dateKey.split('-').reduce((a,b)=>a*100+parseInt(b),0);
  const injured = new Set(leagueState?.injuredPlayers || []);
  // Wait for the BDL injury report so we never pick an OUT/DTD player
  if(bdlInjuriesReady){ try{ await bdlInjuriesReady; }catch(e){} }
  // Dec 14: never build a duel blind. An empty report means the injury feed didn't load (it is never
  // empty in season): try once more, and if it's still empty make nothing, so the next visit retries.
  if(!Object.keys(BDL_INJURIES).length){
    try{ localStorage.removeItem(BDL_INJURY_CACHE_KEY); }catch(e){}
    try{ await loadBdlInjuries(); }catch(e){}
    if(!Object.keys(BDL_INJURIES).length){ console.warn(`[autoGenerateDuel] ${dateKey}: injury report not loaded, not building a duel yet`); return null; }
  }
  // Fetch which teams are playing today — filter players to active game participants
  const scheduleData = await fetchTeamsPlayingOn(dateKey);
  if(scheduleData?.empty){ console.info(`[autoGenerateDuel] ${dateKey}: no NBA games, no duel`); return null; }
  let teamsPlaying = scheduleData?.teams || null;  // Set<string> for player filter
  let matchups = scheduleData?.matchups || [];     // Array<[away, home]> for Pick'em
  // Dec 26 (Dave): people play from all over the country, so the Duel uses the later games: tip at 7 PM ET or later
  // when there are at least two such games, else 6 PM or later, else whatever the day has (an all-afternoon slate).
  try{
    const tipH = t => { const x=scheduleData?.tipByTeam?.[t]; if(!x) return 24; return +new Date(x).toLocaleString('en-US',{timeZone:'America/New_York',hour:'numeric',hour12:false})%24; };
    for(const h of [19,18]){ const late=matchups.filter(([a,b])=>Math.min(tipH(a),tipH(b))>=h);
      if(late.length>=2){ if(late.length<matchups.length) console.info(`[autoGenerateDuel] ${dateKey}: using the ${late.length} games from ${h}:00 ET`); matchups=late; teamsPlaying=new Set(late.flat()); break; } }
  }catch(e){ console.warn('[autoGenerateDuel] tip filter', e); }

  // This season's minutes (and 3PM/FTM) for everyone who could be picked
  await Promise.race([bdlAvgsReady, new Promise(r=>setTimeout(r,10000))]);
  await loadCurrentSeasonShooting(PLAYERS.filter(p=>p.ppg>=10 && (!teamsPlaying || teamsPlaying.has((p.team||'').toUpperCase()))));
  // No repeats: anyone in a duel in the last repeatDays days sits this one out
  const recent = duelRecentPids(dateKey, repeatDays, extraRecent);
  const unavailable = p => injured.has(p.id) || injured.has(p.name) || isDuelInjuryRisk(p.name) || !inDuelRotation(p) || recent.has(String(p.id));

  // ── Daily theme (from Oct 26) ─────────────────────────────────────────────
  const theme = duelThemeFor(dateKey);
  if(theme){
    const eligible = PLAYERS.filter(p=>!unavailable(p) && (!teamsPlaying || teamsPlaying.has((p.team||'').toUpperCase())));
    const d = themedDuel(dateKey, theme, seed, eligible, matchups);
    if(d) return d;
    console.warn(`[autoGenerateDuel] ${theme.name}: no fit today — classic points duel instead`);
  }

  // (Old every-4th-day team rotation retired: team duels are Tuesdays only.)
  if(false){
    // Pick a real matchup (two teams playing EACH OTHER) using today's schedule
    if(matchups.length > 0){
      const matchup = matchups[seed % matchups.length];
      const [away, home] = matchup;
      console.log(`[autoGenerateDuel] Team Pick'em: ${away} @ ${home} (matchup ${seed % matchups.length} of ${matchups.length})`);
      return {
        type: 'team',
        team1: away, team2: home,
        pid1: null, pid2: null,
        stat: 'team',
        prompt: `Who wins tonight?`,
        result: null, score1: null, score2: null,
        picks: {},
        generatedAt: new Date().toISOString(),
      };
    }
    // Fallback: no schedule available, pick from known teams list
    console.warn('[autoGenerateDuel] No matchups from schedule — using fallback team list');
    const allTeams = NBA_TEAMS_LIST || Object.keys(NBA_TEAMS||{});
    const teams = teamsPlaying ? allTeams.filter(t=>teamsPlaying.has(t.toUpperCase())) : allTeams;
    if(teams.length >= 2){
      let t1i = seed % teams.length;
      let t2i = (seed * 17 + 3) % teams.length;
      let att = 0;
      while(t1i===t2i && att<20){ t2i=(t2i+1)%teams.length; att++; }
      if(t1i !== t2i){
        return {
          type: 'team',
          team1: teams[t1i], team2: teams[t2i],
          pid1: null, pid2: null,
          stat: 'team',
          prompt: `Who wins tonight?`,
          result: null, score1: null, score2: null,
          picks: {},
          generatedAt: new Date().toISOString(),
        };
      }
    }
  }

  // ── Player stat duel ──────────────────────────────────────────────────────
  const tmpl = theme ? DUEL_STAT_TEMPLATES[0] : DUEL_STAT_TEMPLATES[seed % DUEL_STAT_TEMPLATES.length];
  const maxDiff    = tmpl.maxDiff    ?? 5;
  const maxPpgDiff = tmpl.maxPpgDiff ?? 6;

  // Helper: get the relevant average for a player given a stat template
  const statVal = (p) => {
    switch(tmpl.statKey){
      case 'ppg':      return p.ppg;
      case 'rpg':      return p.rpg;
      case 'apg':      return p.apg;
      case 'reb+ast':  return p.rpg + p.apg;
      case 'stl+blk':  return p.spg + p.bpg;
      case 'fp': {
        const d = PLAYERS_DB?.find(x=>x.n===p.name);
        return d?.fpPG || (p.ppg + p.rpg + p.apg + p.spg + p.bpg);
      }
      default: return p.ppg;
    }
  };

  // Filter to stars: min 15 PPG, not injured, and (if schedule available) team playing today
  let stars = PLAYERS.filter(p=>{
    if(p.ppg < 15) return false;
    if(unavailable(p)) return false;
    if(teamsPlaying && !teamsPlaying.has((p.team||'').toUpperCase())) return false;
    return true;
  });
  // Fallback: if schedule filtered too aggressively (rest day / schedule fetch failed), drop schedule filter
  if(stars.length < 2){
    console.warn('[autoGenerateDuel] <2 eligible stars with schedule filter — falling back to all stars');
    stars = PLAYERS.filter(p=>p.ppg>=15 && !unavailable(p));
    if(stars.length < 2) return null;
  }

  // Shuffle deterministically with the seed
  const shuffled = [...stars].sort((a,b)=>{
    const ha = (seed * a.id) % 997, hb = (seed * b.id) % 997;
    return ha - hb;
  });

  // Find a pair whose stat values are within maxDiff and on different teams
  let p1 = null, p2 = null;
  outer: for(let i=0; i<shuffled.length; i++){
    const a = shuffled[i];
    const va = statVal(a);
    for(let j=i+1; j<shuffled.length; j++){
      const b = shuffled[j];
      if(a.team === b.team) continue;
      if(Math.abs(a.ppg - b.ppg) > maxPpgDiff) continue; // similar usage/role
      if(Math.abs(va - statVal(b)) <= maxDiff){
        p1 = a; p2 = b;
        break outer;
      }
    }
  }
  // Fallback: two stars on different teams within PPG window
  if(!p1){
    const i1 = seed % stars.length;
    let i2 = (seed * 13 + 7) % stars.length;
    let attempts = 0;
    while(attempts < 30){
      if(i1 !== i2 && stars[i1].team !== stars[i2].team &&
         Math.abs(stars[i1].ppg - stars[i2].ppg) <= maxPpgDiff) break;
      i2 = (i2 + 1) % stars.length; attempts++;
    }
    // Last resort: drop PPG proximity if no match found
    if(attempts >= 30){
      i2 = (seed * 13 + 7) % stars.length; attempts = 0;
      while((i1===i2 || stars[i1].team===stars[i2].team) && attempts < 30){
        i2 = (i2 + 1) % stars.length; attempts++;
      }
    }
    if(i1===i2) return null;
    p1 = stars[i1]; p2 = stars[i2];
  }

  // Build context-aware prompt with the players' stats
  const buildPrompt = () => {
    switch(tmpl.stat){
      case 'pts':     return `Who has more points tonight?`;
      case 'reb':     return `Who has more rebounds tonight?`;
      case 'ast':     return `Who has more assists tonight?`;
      case 'fp':      return `Who has more fantasy points tonight?`;
      case 'reb+ast': return `Who has more rebounds and assists tonight?`;
      case 'stl+blk': return `Who has more steals and blocks tonight?`;
      default:        return `Who performs better tonight?`;
    }
  };

  return {
    type: 'player',
    pid1: p1.id, pid2: p2.id,
    stat: tmpl.stat, prompt: buildPrompt(),
    result: null, score1: null, score2: null,
    picks: {},
    generatedAt: new Date().toISOString(),
  };
}

// Make sure today's duel exists; auto-create if not
// Session-level lock prevents duplicate creation on concurrent calls
let _duelEnsureInProgress = false;
// Commissioner's chosen Teams Tuesday match-ups: [left team, right team] (right side is mirrored)
const DUEL_TEAM_PLANS = { '2026-10-27':['NYK','DET'], '2026-11-10':['BOS','PHI'], '2026-11-20':['HOU','DEN'], '2026-11-24':['DEN','DAL'], '2026-11-25':['MIN','OKC'], '2026-12-25':['OKC','MIN'] };   // Dec 20: Christmas Day Team Duel, Thunder @ Wolves 8 PM ET (Dave)
function duelPlanFor(dk){ return (leagueState?.duelPlans||{})[dk] || DUEL_TEAM_PLANS[dk] || null; }
// Make the date's duel match its plan (if it's open and the two teams play that day).
// Picks carry over by team; picks for a team no longer in the duel are cleared.
async function applyDuelPlan(dk, save=true){
  const plan = duelPlanFor(dk); const cur = (leagueState.duels||{})[dk];
  if(!plan || !cur || (cur.result!==null && cur.result!==undefined)) return false;
  if(cur.type==='team' && cur.team1===plan[0] && cur.team2===plan[1]) return false;
  if(cur.lockAt && Date.now() >= new Date(cur.lockAt).getTime()) return false;
  const sched = await fetchTeamsPlayingOn(dk);
  if(!sched?.matchups?.some(m=>m.includes(plan[0]) && m.includes(plan[1]))) return false;
  const oldTeams = cur.type==='team' ? [cur.team1, cur.team2] : [];
  const picks = {}, pickedAt = {};
  for(const [m, side] of Object.entries(cur.picks||{})){
    const t = oldTeams[side-1]; const ns = plan.indexOf(t);
    if(ns>=0){ picks[m] = ns+1; if(cur.pickedAt?.[m]) pickedAt[m] = cur.pickedAt[m]; }
  }
  const tips = plan.map(t=>sched.tipByTeam?.[t]).filter(Boolean).map(x=>new Date(x).getTime());
  const theme = duelThemeFor(dk);
  leagueState.duels[dk] = {...cur, type:'team', stat:'team', team1:plan[0], team2:plan[1], pid1:null, pid2:null,
    // Dec 27 (Dave): a player-theme title (e.g. FREE THROW FRIDAY) never stays on a Duel that became a Team Duel
    ...(theme?.stat==='team' ? {theme:theme.name, prompt:theme.prompt} : {theme:null, prompt:'Which team wins today?'}),
    picks, pickedAt, ...(tips.length ? {lockAt:new Date(Math.min(...tips)).toISOString()} : {})};
  if(save) await saveLeagueState();
  return true;
}
async function ensureTodaysDuel(){
  const today = todayKey();
  // Before team duels launch, replace a team duel nobody has voted on yet with a player duel
  const ex = (leagueState.duels||{})[today];
  if(ex && ex.type==='team' && today < TEAM_DUELS_START && !Object.keys(ex.picks||{}).length && !_duelEnsureInProgress){
    _duelEnsureInProgress = true;
    try{
      const duel = await autoGenerateDuel(today);
      const cur = leagueState.duels[today];
      if(duel && duel.type!=='team' && cur && cur.type==='team' && !Object.keys(cur.picks||{}).length){
        leagueState.duels[today] = duel;
        await saveLeagueState();
        if(typeof renderHomeScreen==='function' && currentScreen==='home') renderHomeScreen();
      }
    } finally { _duelEnsureInProgress = false; }
    return;
  }
  // A theme day that fell back to a plain points duel (e.g. this season's 3PM numbers
  // didn't load): rebuild it as the themed duel while nobody has picked and it's before lock.
  if(ex && !ex.theme && ex.type!=='team' && duelThemeFor(today) && ex.result==null && !Object.keys(ex.picks||{}).length
     && !(ex.lockAt && Date.now() >= new Date(ex.lockAt).getTime()) && !_duelEnsureInProgress){
    _duelEnsureInProgress = true;
    try{
      const duel = await autoGenerateDuel(today);
      const cur = leagueState.duels[today];
      if(duel?.theme && cur && !cur.theme && !Object.keys(cur.picks||{}).length){
        leagueState.duels[today] = duel;
        await saveLeagueState();
        if(typeof renderHomeScreen==='function' && currentScreen==='home') renderHomeScreen();
        if(currentScreen==='duel') renderDuelScreen();
      }
    } finally { _duelEnsureInProgress = false; }
    return;
  }
  // A Duel record that lost its body (only picks survived a bad save): rebuild it, keep the picks
  if(ex && !ex.pid1 && !ex.team1 && !_duelEnsureInProgress){
    _duelEnsureInProgress = true;
    try{
      const duel = await autoGenerateDuel(today);
      const cur = leagueState.duels[today];
      if(duel && cur && !cur.pid1 && !cur.team1){
        leagueState.duels[today] = {...duel, picks:{...(cur.picks||{})}, pickedAt:{...(cur.pickedAt||{})}};
        await saveLeagueState();
        if(typeof renderHomeScreen==='function' && currentScreen==='home') renderHomeScreen();
        if(currentScreen==='duel') renderDuelScreen();
      }
    } finally { _duelEnsureInProgress = false; }
    return;
  }
  // Already exists — just make sure it follows the commissioner's plan
  if(ex){
    if(duelPlanFor(today) && await applyDuelPlan(today)){
      if(typeof renderHomeScreen==='function' && currentScreen==='home') renderHomeScreen();
      if(currentScreen==='duel') renderDuelScreen();
    }
    return;
  }
  // Lock: another call is in flight — bail out
  if(_duelEnsureInProgress) return;
  _duelEnsureInProgress = true;
  try {
    const duel = await autoGenerateDuel(today);
    // Dec 27: a day with games but no Duel yet (e.g. the injury report hadn't loaded when the app opened) tries again
    // every 2 minutes, up to 15 times, instead of waiting for someone to reopen the app tomorrow
    if(!duel){ const n=(ensureTodaysDuel._tries||0)+1; ensureTodaysDuel._tries=n;
      if(n<=15 && currentUser) setTimeout(()=>ensureTodaysDuel().then(()=>{ try{ renderDuelCard?.(); }catch(e){} }), 120000);
      return; }
    ensureTodaysDuel._tries=0;
    if(!leagueState.duels) leagueState.duels = {};
    // Re-check after potential async gap
    if(!leagueState.duels[today]){
      leagueState.duels[today] = duel;
      await saveLeagueState();
    }
  } finally {
    _duelEnsureInProgress = false;
  }
}

// Auto-swap today's player duel if one of its players lands on the injury report.
// Only when: nobody has picked yet, and neither player's game has tipped off.
// Runs after every injury refresh and after today's duel is ensured.
// Safe if several clients run it at once: generation is deterministic per date,
// so they all produce the same replacement.
let _duelSwapInProgress = false;
async function maybeSwapInjuredDuel(){
  if(_duelSwapInProgress || !currentUser || !leagueState?.duels) return;
  const today = todayKey();
  const needsSwap = d => {
    if(!d || d.type === 'team' || d.stat === 'team') return null;
    if(d.result !== null && d.result !== undefined) return null;
    const p1 = getPlayer(d.pid1), p2 = getPlayer(d.pid2);
    if(!p1 || !p2) return null;
    // Picks made: only an OUT player forces a swap (that duel can't be played); Q/DTD stays put
    if(Object.keys(d.picks||{}).length > 0 && ![p1,p2].some(p => injuryInfo(p.name)?.isOut)) return null;
    // Need to know the games haven't started: today's schedule, or failing that the duel's own lock time
    if(!Object.keys(todayGamesCache).length){ if(!(d.lockAt && Date.now() < new Date(d.lockAt).getTime())) return null; }
    const started = p => { const g = todayGamesCache[(p.team||'').toUpperCase()]; return !!(g && (g.isLive || g.isFinal)); };
    if(started(p1) || started(p2)) return null;
    const hurt = [p1, p2].filter(p => isDuelInjuryRisk(p.name));
    return hurt.length ? hurt : null;
  };
  if(!needsSwap(leagueState.duels[today])) return;
  _duelSwapInProgress = true;
  try {
    // Re-check against fresh saved state so we never wipe a pick made on another device
    await loadLeagueState();
    const hurt = needsSwap((leagueState.duels||{})[today]);
    if(!hurt) return;
    const fresh = await autoGenerateDuel(today);
    if(!fresh) return;
    const hadPicks = Object.keys(leagueState.duels[today]?.picks||{}).length > 0;
    leagueState.duels[today] = fresh;   // a fresh duel starts with no picks: everyone picks again
    await saveLeagueState();
    const names = hurt.map(p => `${p.name} (${injuryInfo(p.name)?.label})`).join(' & ') + (hadPicks ? ' · pick again' : '');
    console.log(`[maybeSwapInjuredDuel] swapped out ${names}`);
    toast(`Daily Duel updated: ${names} on injury report`);
    renderDuelCard();
    if(currentScreen === 'duel') renderDuelScreen();
  } catch(e){
    console.warn('[maybeSwapInjuredDuel] failed:', e);
  } finally {
    _duelSwapInProgress = false;
  }
}

// Picks close when the first of the duel's games tips off
function duelTeams(duel){
  return duel.type==='team' ? [duel.team1, duel.team2] : [getPlayer(duel.pid1)?.team, getPlayer(duel.pid2)?.team];
}
function isDuelLocked(duel){
  if(!duel) return false;
  if(duel.result!==null && duel.result!==undefined) return true;
  if(duel.lockAt && Date.now() >= new Date(duel.lockAt).getTime()) return true;
  if(getTodaysDuel()===duel){
    return duelTeams(duel).some(t=>{ const g = todayGamesCache[(t||'').toUpperCase()]; return !!(g && (g.isLive || g.isFinal)); });
  }
  return false;
}

// Submit a pick (1 or 2)
async function makeDuelPick(side){
  const mid = String(getMyId());
  if(!mid || mid==='undefined'){ toast('Sign in to play!'); return; }
  const today = todayKey();
  const duel = (leagueState.duels||{})[today];
  if(!duel){ toast('No duel today'); return; }
  if(duel.picks[mid] !== undefined || duel.picks[Number(mid)] !== undefined){ toast('Already picked today!'); return; }
  if(duel.result !== null){ toast('Duel already settled'); return; }
  if(isDuelLocked(duel)){ toast('🔒 Picks are locked — the game has tipped off'); renderDuelCard(); return; }
  duel.picks[mid] = side;
  if(!duel.pickedAt) duel.pickedAt = {};
  duel.pickedAt[mid] = new Date().toISOString();
  // Show it right away; the save goes out behind it (the SAVING… / ✓ SAVED light shows progress)
  renderDuelCard();
  if(currentScreen==='duel') renderDuelScreen();
  toast(`LOCKED IN! Check back after games for the result. 🔥`);
  await saveLeagueState();
  if(_lastSaveOk===false) toast('⚠ Your pick did NOT save. Check your connection and pick again.');
}

// Recalculate all duel streaks from scratch by replaying every settled duel in order.
// Fixes any double-counted streaks from duplicate settlements.
async function recalcDuelStreaks(){
  // Always reload fresh from Supabase first so we work on the real saved state
  await loadLeagueState();
  const duels = leagueState.duels || {};
  const settledDates = Object.keys(duels).filter(dk => {
    const d = duels[dk];
    return d.result !== null && d.result !== undefined;
  }).sort();
  console.log('[recalcDuelStreaks] settled duels:', settledDates);
  console.log('[recalcDuelStreaks] raw duels object:', JSON.stringify(duels));
  // Reset all streaks
  leagueState.duelStreaks = {};
  for(const dateKey of settledDates){
    const duel = duels[dateKey];
    const countsForStreak = new Date(dateKey) >= NBA_SEASON_START;
    console.log(`[recalcDuelStreaks] ${dateKey}: result=${duel.result}, picks=`, duel.picks, 'counts=', countsForStreak);
    if(!countsForStreak) continue;
    const prevDate = prevDuelDateKey(dateKey);
    if(duel.result === 'void' || duel.result === 'push'){
      for(const mid of Object.keys(duel.picks||{})){
        const s = leagueState.duelStreaks[mid] || (leagueState.duelStreaks[mid] = {streak:0, lastDate:null, totalCorrect:0});
        if(s.lastDate !== prevDate) s.streak = 0;
        s.lastDate = dateKey;
      }
      continue;
    }
    for(const [mid, pick] of Object.entries(duel.picks||{})){
      // pick and result may be stored as number or string; coerce for comparison
      const correct = duel.result === 'tie' ? true : (String(pick) === String(duel.result));
      if(!leagueState.duelStreaks[mid]) leagueState.duelStreaks[mid] = {streak:0, lastDate:null, totalCorrect:0};
      const s = leagueState.duelStreaks[mid];
      if(correct){
        s.streak = (s.lastDate === prevDate ? s.streak : 0) + 1;
        s.totalCorrect = (s.totalCorrect||0) + 1;
        if(s.streak > (s.longest||0)) s.longest = s.streak;
      } else {
        s.streak = 0;
      }
      s.lastDate = dateKey;
    }
  }
  console.log('[recalcDuelStreaks] computed duelStreaks:', JSON.stringify(leagueState.duelStreaks));
  await saveLeagueState();
  console.log('[recalcDuelStreaks] saved successfully');
  toast(`Streaks recalculated — ${settledDates.length} duel(s) replayed ✓`);
  renderDuelCard();
  if(currentScreen==='duel') renderDuelScreen();
  renderAdminContent();
}

// Commissioner: set the result and update streaks
async function settleDuel(dateKey, result, score1, score2){
  const duel = (leagueState.duels||{})[dateKey];
  if(!duel){ toast('No duel for that date'); return; }
  // Guard: never settle twice — streaks would be double-counted
  if(duel.result !== null && duel.result !== undefined){ return; }
  if(result === 'tie') result = 'push'; // ties are a push: nobody wins or loses
  duel.result = result; // 1, 2, 'push', or 'void'
  duel.score1 = score1;
  duel.score2 = score2;
  if(result === 'void' || result === 'push'){
    // Voided / pushed duel doesn't count: no wins, no losses, and it doesn't break anyone's streak
    if(!leagueState.duelStreaks) leagueState.duelStreaks = {};
    // Only people who voted keep their streak; skipping still breaks it
    const prev = prevDuelDateKey(dateKey);
    for(const mid of Object.keys(duel.picks||{})){
      const s = leagueState.duelStreaks[mid] || (leagueState.duelStreaks[mid] = {streak:0, lastDate:null, totalCorrect:0});
      if(s.lastDate !== prev) s.streak = 0;
      s.lastDate = dateKey;
    }
    await saveLeagueState();
    renderDuelCard();
    if(currentScreen==='duel') renderDuelScreen();
    renderNewsBanner();
    return;
  }
  // Streaks and leaderboard only count once the regular season begins (Oct 20)
  const countsForStreak = new Date(dateKey) >= NBA_SEASON_START;
  // Update streaks for all managers who picked
  if(!leagueState.duelStreaks) leagueState.duelStreaks = {};
  const prevDate = prevDuelDateKey(dateKey);
  for(const [mid, pick] of Object.entries(duel.picks)){
    const correct = result === 'tie' ? true : (pick === result);
    if(!leagueState.duelStreaks[mid]) leagueState.duelStreaks[mid] = {streak:0, lastDate:null, totalCorrect:0};
    const s = leagueState.duelStreaks[mid];
    // Streaks and totalCorrect only count once the regular season begins (Oct 20)
    if(countsForStreak){
      if(correct){
        s.streak = (s.lastDate === prevDate ? s.streak : 0) + 1;
        s.totalCorrect = (s.totalCorrect||0) + 1;
        if(s.streak > (s.longest||0)) s.longest = s.streak;
      } else {
        s.streak = 0;
      }
      s.lastDate = dateKey;
    }
  }
  // Anyone who had a streak going but didn't pick today — their streak is already "dead"
  // (the getDuelStreak function handles the miss-a-day case live)
  await saveLeagueState();
  toast(countsForStreak ? 'Duel settled! Streaks updated.' : 'Duel settled! (Pre-season — streaks count from Oct 20)');
  renderDuelCard();
  if(currentScreen==='duel') renderDuelScreen();
}

function getPrevDateKey(dateKey){
  // Pure calendar math in UTC (local-time math broke across the DST change)
  const d = new Date(dateKey + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().split('T')[0];
}

// Get my current streak (handles miss-a-day reset)
function getMyDuelStreak(){
  const mid = String(getMyId());
  if(!mid || mid==='undefined') return 0;
  const s = (leagueState.duelStreaks||{})[mid] || (leagueState.duelStreaks||{})[Number(mid)];
  if(!s) return 0;
  return liveDuelStreak(s);
}

function getMyDuelPick(){
  const mid = String(getMyId());
  if(!mid || mid==='undefined') return null;
  const duel = getTodaysDuel();
  if(!duel) return null;
  // Support both string and number keys (JSON round-trip always produces string keys)
  return duel.picks[mid] ?? duel.picks[Number(mid)] ?? null;
}

// Get the relevant stat display string for a player based on the duel stat type
function getDuelStatDisplay(p, statType, duel, side){
  if(!p) return '—';
  const f1 = v => (+(v||0)).toFixed(1);
  switch(statType){
    case 'pra':     return `${f1((p.ppg||0)+(p.rpg||0)+(p.apg||0))} PTS+REB+AST · ${p.team}`;
    case 'tpm':     return `${f1(duel?.[side===1?'avg1':'avg2'] ?? duelTpg(p))} 3PM · ${p.team}`;
    case 'ftm':     return `${f1(duel?.[side===1?'avg1':'avg2'] ?? duelFtpg(p))} FTM · ${p.team}`;
    case 'dd':      return `${f1(p.ppg)} PTS ${f1(p.rpg)} REB · ${p.team}`;
    case 'parlay':  return `${side===1?duel.line1:duel.line2}+ PTS & ${side===1?duel.team1:duel.team2} WIN`;
    // Uppercase, with a space between every number and its label: "1 STL 0.2 BLK · SAC"
    case 'pts':     return `${f1(p.ppg)} PPG · ${p.team}`;
    case 'reb':     return `${f1(p.rpg)} RPG · ${p.team}`;
    case 'ast':     return `${f1(p.apg)} APG · ${p.team}`;
    case 'reb+ast': return `${f1(p.rpg)} REB ${f1(p.apg)} AST · ${p.team}`;
    case 'stl+blk': return `${f1(p.spg)} STL ${f1(p.bpg)} BLK · ${p.team}`;
    case 'fp':      return `${(+(seasonFpPG(p.name) ?? getPlayerProjFP(p))).toFixed(1)} FP/G · ${p.team}`;
    default:        return `${f1(p.ppg)} PPG · ${p.team}`;
  }
}

// ── Duel card pieces ──
// CSS state for a duel side: your pick (gold frame + ribbon) vs the other side (faded);
// after settling the ribbon shows the outcome.
function duelSideState(side, myPick, duel){
  if(myPick===null || myPick===undefined) return {cls:'', ribbon:''};
  if(String(myPick)!==String(side)) return {cls:'not-pick', ribbon:''};
  const settled = duel.result!==null && duel.result!==undefined;
  if(!settled) return {cls:'is-pick', ribbon:'<div class="pick-ribbon">YOUR PICK</div>'};
  if(duel.result==='void') return {cls:'is-pick', ribbon:'<div class="pick-ribbon">NO CONTEST</div>'};
  if(duel.result==='push') return {cls:'is-pick', ribbon:'<div class="pick-ribbon">= PUSH</div>'};
  const won = duel.result==='tie' || String(duel.result)===String(side);
  return {cls:'is-pick '+(won?'won':'lost'), ribbon:`<div class="pick-ribbon">${duel.result==='tie'?'= TIE':won?'✓ WIN':'✗ MISS'}</div>`};
}
// Tonight's value of the duel stat for a player (live or final), or null before tip
function duelTonightValue(p, stat){
  const today = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
  let st = findSavedStat(p.id, today);
  const live = livePlayerStats[p.id];
  if(!st && live && (live.live || String(live.dateStr)===today)) st = live;
  const v = getDuelStatValue(st, stat==='fp'?'fp':stat);
  return v===null || v===undefined ? null : +(+v).toFixed(1);
}
const DUEL_STAT_LABEL = {pts:'PTS', reb:'REB', ast:'AST', fp:'FP', 'reb+ast':'REB+AST', 'stl+blk':'STL+BLK', pra:'PRA', tpm:'3PM', ftm:'FTM', dd:'PRA', parlay:'PTS'};
// Tonight's full stat line for a player (saved final, else live), or null
function duelTonightEntry(p){
  const today = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
  const st = findSavedStat(p.id, today); if(st) return st;
  const live = livePlayerStats[p.id];
  return live && (live.live || String(live.dateStr)===today) ? live : null;
}

// Render the duel card on the home screen
// ── FUTURES DUEL ────────────────────────────────────────────────────────────
// A second, longer-range pick next to the Daily Duel ("who wins the Cup group / title / MVP").
// Results come later: NBA Cup groups settle on their own from the group games; anything else
// the commissioner marks in the Commissioner Panel. Picks: leagueState.futures[id] = {picks, pickedAt, result, resultAt}.
const CUP_GROUPS = {   // 2026 Emirates NBA Cup (ESPN, Oct 2026)
  'WEST A':['DEN','HOU','PHX','DAL','UTA'], 'WEST B':['OKC','MIN','LAC','NOP','MEM'], 'WEST C':['SAS','LAL','POR','GSW','SAC'],
  'EAST A':['DET','TOR','ORL','MIL','BKN'], 'EAST B':['NYK','CLE','PHI','MIA','IND'], 'EAST C':['BOS','ATL','CHA','CHI','WAS'],
};
const CUP_GROUP_DATES = ['2026-10-30','2026-11-06','2026-11-13','2026-11-20','2026-11-24','2026-11-25','2026-11-27'];
const FUTURES_DUELS = ['WEST A','WEST B','WEST C','EAST A','EAST B','EAST C'].map((g,i)=>({
  id:'cup26-'+g.toLowerCase().replace(' ','-'), open:`2026-11-0${i+1}`, lockAt:`2026-11-0${i+1}T23:59:59-05:00`,  // one per day; really locks at that day's first tip-off
  title:`NBA CUP · ${g.replace(' ',' GROUP ')}`, question:`Who will win NBA Cup ${g[0]+g.slice(1,4).toLowerCase()} Group ${g.slice(-1)}?`,
  options:CUP_GROUPS[g], cupGroup:g }));
// Dec 4: who wins the whole Cup, from the eight teams in the knockout round (set by Dan). The commissioner marks the winner after the final.
FUTURES_DUELS.push({ id:'cup26-champ', open:'2026-12-04', lockAt:'2026-12-04T23:59:59-05:00', title:'NBA CUP · CHAMPION',
  question:'Who will win the NBA Cup?', options:['PHI','ATL','BOS','DET','SAS','DAL','MEM','POR'], won:'WON THE NBA CUP', decided:'WHEN THE CUP FINAL IS PLAYED' });
function futureState(f){ return ((leagueState.futures||{})[f.id]) || {}; }
// Each futures question is a one-day thing, like the Daily Duel: open on its day, locked at that day's first tip-off
function futLockTime(f){
  if(f.open===todayKey()){
    const tips = (SB_EVENTS||[]).filter(e=>!e._lastNight).map(e=>Date.parse(e.date)).filter(t=>!isNaN(t) && _etDayOfTs(t)===f.open.replace(/-/g,''));
    if(tips.length) return Math.min(...tips);
  }
  return new Date(f.lockAt).getTime();
}
const futLocked = f => { const today = todayKey();
  if(today > f.open) return true;
  if(today === f.open && Object.values(todayGamesCache||{}).some(g=>g && (g.isLive || g.isFinal))) return true;
  return Date.now() >= futLockTime(f); };
function futureOptLabel(o){ return (NBA_TEAMS?.[o] ? `${NBA_TEAMS[o]}` : o); }
// Futures to show now: open for picks (testers see them early), or settled in the last 3 days
function futuresNow(){
  const today = todayKey(), pv = isFnavTester();
  const list = FUTURES_DUELS.filter(f=>{ const st = futureState(f);
    if(st.result) return Date.now() - new Date(st.resultAt||0) < 3*864e5;
    return f.open===today; });
  // Testers also get an early look at the next one
  const next = pv && FUTURES_DUELS.filter(f=>f.open>today).sort((a,b)=>a.open.localeCompare(b.open))[0];
  if(next && !list.includes(next)) list.push(next);
  return list
    .sort((a,b)=> (b.open<=today) - (a.open<=today) || b.open.localeCompare(a.open));
}
const futuresOpenNow = () => futuresNow().some(f=>!futureState(f).result && !futLocked(f));
function futureCardHtml(f){
  const st = futureState(f), me = String(getMyId()), mine = (st.picks||{})[me];
  const today = todayKey(), preview = today < f.open, locked = futLocked(f), settled = !!st.result;
  const picks = Object.entries(st.picks||{}), pct = o => picks.length ? Math.round(100*picks.filter(([,v])=>v===o).length/picks.length) : 0;
  const logo = o => { const u = getTeamLogoUrl(o); return u ? `<img src="${u}" alt="${o}" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${o}'}))">` : `<b>${o}</b>`; };
  const lockTxt = f.open===today ? new Date(futLockTime(f)).toLocaleString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase()+' ET TONIGHT' : 'AT FIRST TIP-OFF THAT DAY';
  const showPct = settled || locked || mine;
  // Like the Daily Duel: tap a team to pick it; once picked, your team is highlighted and every team shows its %
  const tiles = f.options.map(o=>{
    const cls = [settled && o===st.result ? 'win' : '', settled && o!==st.result ? 'out' : '', o===mine ? 'mine' : ''].join(' ');
    const can = !settled && !locked && !mine;
    return `<button type="button" class="fd-tile ${cls}" ${can?`onclick="futuresPick('${f.id}','${o}')"`:'disabled'} title="${escHtmlBB(futureOptLabel(o))}">
      <span class="fd-logo">${logo(o)}</span><span class="fd-ab">${o}</span>${showPct?`<span class="fd-pc">${pct(o)}%</span>`:''}${o===mine?'<span class="fd-you">YOU</span>':''}</button>`;
  }).join('');
  const mgr = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id));
  let foot;
  if(settled){
    const right = picks.filter(([,v])=>v===st.result).map(([id])=>mgr(id)).filter(Boolean);
    foot = `<div class="fd-note" style="color:#ffd93d">🏆 ${escHtmlBB(futureOptLabel(st.result)).toUpperCase()} ${f.won||'WON THE GROUP'}</div>
      <div class="fd-lab">CALLED IT · ${right.length}</div><div class="fd-row">${right.length ? right.map(m=>`<span title="${escHtmlBB(m.display_name)}">${avatarEl(m.display_name, m.color||'#4a9eff', 24, 7, m.icon||null, m.photo||null)}</span>`).join('') : '<em>Nobody saw it coming.</em>'}</div>`;
  } else if(mine){
    // Like the Daily Duel, a pick is locked in the moment you make it
    foot = `<div class="fd-note">🔒 LOCKED IN: ${escHtmlBB(futureOptLabel(mine)).toUpperCase()} · RESULT POSTS ${f.decided||'WHEN THE GROUP IS DECIDED'}</div>`;
  } else if(locked){
    foot = `<div class="fd-note">🔒 PICKS LOCKED · YOU DIDN'T PICK</div>`;
  } else {
    foot = `<select class="fd-sel" onchange="if(this.value) futuresPick('${f.id}', this.value)"><option value="">Or choose from the list…</option>${f.options.map(o=>`<option value="${o}">${escHtmlBB(futureOptLabel(o))}</option>`).join('')}</select>
      <div class="fd-note">${preview ? `🧪 PREVIEW · OPENS ${new Date(f.open+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).toUpperCase()} FOR EVERYONE · YOUR TEST PICK COUNTS` : `TAP A TEAM · YOUR PICK IS FINAL · LOCKS ${lockTxt}`}</div>`;
  }
  return `<div class="fd-card">
    <div class="fd-head"><span>🔮 FUTURES DUEL</span><span>${escHtmlBB(f.title)}</span></div>
    <div class="fd-q">${escHtmlBB(f.question)}</div>
    <div class="fd-tiles">${tiles}</div>
    ${foot}
  </div>`;
}
function futuresDuelHtml(){ return futuresNow().map(futureCardHtml).join(''); }
function futuresChange(id){ const st = (leagueState.futures||{})[id]; if(st?.picks) delete st.picks[String(getMyId())]; renderFuturesDuel(); }
async function futuresPick(id, v){
  const f = FUTURES_DUELS.find(x=>x.id===id), mid = String(getMyId());
  if(!f || !mid || !v) return;
  if(futLocked(f)){ toast('🔒 Picks are locked'); renderFuturesDuel(); return; }
  if(!leagueState.futures) leagueState.futures = {};
  const st = leagueState.futures[id] ||= {picks:{}, pickedAt:{}};
  st.picks = {...(st.picks||{}), [mid]: v}; st.pickedAt = {...(st.pickedAt||{}), [mid]: new Date().toISOString()};
  renderFuturesDuel();
  toast(`Locked in: ${futureOptLabel(v)}`);
  await saveLeagueState();
  if(_lastSaveOk===false) toast('⚠ Your pick did NOT save. Check your connection and pick again.');
}
async function commSetFutureResult(id, v){
  if(!bbIsComm()) return;
  if(!leagueState.futures) leagueState.futures = {};
  const st = leagueState.futures[id] ||= {picks:{}, pickedAt:{}};
  st.result = v || null; st.resultAt = v ? new Date().toISOString() : null; st.resultBy = v ? 'commissioner' : null;
  await saveLeagueState(); toast(v ? `Winner set: ${futureOptLabel(v)}` : 'Result cleared');
  renderAdminContent?.(); renderFuturesDuel();
}
// ── Daily Duel / Futures Duel tabs (Home and the Duel page) ──
let _duelSection = 'daily';
function duelTabsHtml(){
  const any = futuresNow().length > 0, open = futuresOpenNow();
  if(!any && _duelSection==='futures') _duelSection = 'daily';
  return `${open ? '<div class="dt-blink">▶ CLICK TAB TO ACCESS A SECOND DUEL! ◀</div>' : ''}
    <div class="dt-tabs"><button type="button" class="${_duelSection==='daily'?'on':''}" onclick="setDuelSection('daily')">⚡ DAILY DUEL</button>
    <button type="button" class="${_duelSection==='futures'?'on':''}${any?'':' off'}" ${any?`onclick="setDuelSection('futures')"`:'disabled title="No Futures Duel today"'}>🔮 FUTURES DUEL${open?' <i>NEW</i>':''}</button></div>`;
}
function setDuelSection(id){ _duelSection = id; renderFuturesDuel(); }
function renderFuturesDuel(){
  const html = futuresDuelHtml();
  document.querySelectorAll('.dt-slot').forEach(el=>{ el.innerHTML = duelTabsHtml(); });
  const fut = _duelSection==='futures';
  document.querySelectorAll('.fd-slot').forEach(el=>{ el.innerHTML = fut ? html : ''; el.hidden = !fut; });
  ['duel-card-container','duel-card-container-screen'].forEach(id=>{ const el = document.getElementById(id); if(el) el.hidden = fut; });
}
// ── Futures standings + each manager's Futures summary ──
function futuresRecords(){
  const out = {};
  const done = FUTURES_DUELS.filter(f=>futureState(f).result).sort((a,b)=>a.lockAt.localeCompare(b.lockAt) || a.open.localeCompare(b.open));
  for(const m of (leagueState.managers||[])){
    const r = out[m.id] = {picked:0, correct:0, run:0, best:0};
    for(const f of done){ const st = futureState(f), p = (st.picks||{})[m.id];
      if(!p){ r.run = 0; continue; }
      r.picked++; if(p===st.result){ r.correct++; r.run++; r.best = Math.max(r.best, r.run); } else r.run = 0; }
  }
  return out;
}
function futuresLeaderboardHtml(padX){
  const recs = futuresRecords(), myId = getMyId();
  const rows = (leagueState.managers||[]).map(m=>{ const r = recs[m.id]; return {m, cur:r.run, best:r.best, pct:r.picked ? r.correct/r.picked : null}; })
    .sort((a,b)=> b.cur-a.cur || (b.pct??-1)-(a.pct??-1) || b.best-a.best);
  const cell = (v, hot) => `<div class="dlb-c${hot?' hot':''}">${v}</div>`;
  return `<div class="dlb-head" style="padding:8px ${padX}px"><span></span><span></span><span>USER</span><span>% CORRECT</span><span>ALL-TIME STREAK</span><span>CURRENT STREAK</span></div>` +
    rows.map((x,i)=>`<div class="dlb-row${String(x.m.id)===String(myId)?' me':''}" style="padding:9px ${padX}px;cursor:pointer" onclick="showFuturesSummary('${x.m.id}')">
      <span class="dlb-rk">${i+1}</span>${avatarEl(x.m.display_name, x.m.color||'#4a9eff', 26, 8, x.m.icon||null, x.m.photo||null)}
      <div class="dlb-nm">${escHtmlBB(x.m.display_name)}${String(x.m.id)===String(myId)?' ★':''}</div>
      ${cell(x.pct==null?'—':Math.round(x.pct*100)+'%')}${cell(x.best||'—')}${cell(x.cur>0?'🔥 '+x.cur:'—', x.cur>0)}
    </div>`).join('');
}
function showFuturesSummary(mid){
  const m = (leagueState.managers||[]).find(x=>String(x.id)===String(mid)); if(!m) return;
  const me = String(mid)===String(getMyId());
  const rows = FUTURES_DUELS.filter(f=>todayKey()>=f.open || futureState(f).picks?.[mid]).map(f=>{
    const st = futureState(f), p = (st.picks||{})[mid];
    // Someone else's open pick stays hidden until picks lock
    const hide = !me && p && !futLocked(f) && !st.result;
    const status = !p ? (futLocked(f) ? ['NO PICK','#8d86c4'] : ['NOT PICKED YET','#8d86c4'])
      : st.result ? (p===st.result ? ['✓ CORRECT','var(--accent2)'] : ['✗ INCORRECT','#ff5c6c']) : ['⏳ PENDING','#ffd93d'];
    return `<div class="fs-row"><div class="fs-q">${escHtmlBB(f.question)}</div>
      <div class="fs-a"><span>${p ? (hide ? '🔒 HIDDEN UNTIL LOCK' : escHtmlBB(futureOptLabel(p)).toUpperCase()) : '—'}</span><b style="color:${status[1]}">${status[0]}</b></div>
      ${st.result && p!==st.result ? `<div class="fs-w">WINNER: ${escHtmlBB(futureOptLabel(st.result)).toUpperCase()}</div>` : ''}</div>`;
  }).join('') || '<div class="fs-row"><div class="fs-q">No Futures Duels yet.</div></div>';
  const r = futuresRecords()[mid] || {};
  document.getElementById('fs-modal')?.remove();
  const md = document.createElement('div'); md.id = 'fs-modal'; md.className = 'modal-overlay'; md.style.display = 'flex';
  md.onclick = e=>{ if(e.target===md) md.remove(); };
  md.innerHTML = `<div class="modal-box fs-box">
    <div class="fs-top">${avatarEl(m.display_name, m.color||'#4a9eff', 56, 16, m.icon||null, m.photo||null)}<div><div class="fs-title">🔮 FUTURES DUEL SUMMARY</div><div class="fs-name">${escHtmlBB(m.display_name)}</div>
      <div class="fs-rec">${r.correct||0} CORRECT OF ${r.picked||0} DECIDED</div></div></div>
    ${rows}
    <button type="button" class="btn btn-secondary btn-full" style="margin-top:12px;font-size:6px" onclick="document.getElementById('fs-modal').remove()">CLOSE</button></div>`;
  document.body.appendChild(md);
}
// ── NBA Cup groups settle themselves: once all 10 group games are final, rank the group by
// record, then head-to-head among tied teams, then point differential, then points scored.
// A tie that's still unbroken is left for the commissioner.
let _cupSettleTried = false;
async function settleCupGroups(){
  if(_cupSettleTried || !leagueState || !bdlKey) return;
  const pending = FUTURES_DUELS.filter(f=>f.cupGroup && !futureState(f).result && futLocked(f));
  if(!pending.length || todayKey() < CUP_GROUP_DATES[CUP_GROUP_DATES.length-1]) return;
  _cupSettleTried = true;
  let games; try{ games = await bdlFetchAll('/games', {'dates[]': CUP_GROUP_DATES}); }catch(e){ return; }
  let changed = false;
  for(const f of pending){
    const teams = CUP_GROUPS[f.cupGroup];
    const gs = (games||[]).filter(g=>teams.includes(g.home_team?.abbreviation) && teams.includes(g.visitor_team?.abbreviation) && /final/i.test(g.status||''));
    if(gs.length < 10) continue;
    const winner = cupGroupWinner(teams, gs.map(g=>({h:g.home_team.abbreviation, a:g.visitor_team.abbreviation, hs:+g.home_team_score, as:+g.visitor_team_score})));
    if(!winner) continue;
    if(!leagueState.futures) leagueState.futures = {};
    const st = leagueState.futures[f.id] ||= {picks:{}, pickedAt:{}};
    st.result = winner; st.resultAt = new Date().toISOString(); st.resultBy = 'auto'; changed = true;
  }
  if(changed){ await saveLeagueState(); renderFuturesDuel(); }
}
function cupGroupWinner(teams, games){
  const rec = Object.fromEntries(teams.map(t=>[t,{w:0,pd:0,pts:0}]));
  for(const g of games){ const hw = g.hs > g.as;
    rec[g.h].w += hw?1:0; rec[g.a].w += hw?0:1; rec[g.h].pd += g.hs-g.as; rec[g.a].pd += g.as-g.hs; rec[g.h].pts += g.hs; rec[g.a].pts += g.as; }
  const top = Math.max(...teams.map(t=>rec[t].w));
  let tied = teams.filter(t=>rec[t].w===top);
  if(tied.length===1) return tied[0];
  const h2h = t => games.filter(g=>tied.includes(g.h) && tied.includes(g.a) && ((g.h===t && g.hs>g.as) || (g.a===t && g.as>g.hs))).length;
  const key = t => [h2h(t), rec[t].pd, rec[t].pts];
  tied.sort((x,y)=>{ const a=key(x), b=key(y); for(let i=0;i<3;i++) if(a[i]!==b[i]) return b[i]-a[i]; return 0; });
  const k0 = key(tied[0]).join(), k1 = key(tied[1]).join();
  return k0===k1 ? null : tied[0];
}
function renderAdminFuturesSection(){
  return `<div style="margin-top:16px"><div style="font-family:var(--pixel);font-size:8px;color:var(--accent3);margin-bottom:6px">🔮 FUTURES DUELS</div>
    <div style="font-family:var(--pixel);font-size:5px;line-height:1.8;color:var(--text3);margin-bottom:10px">Cup groups set their winner on their own after Nov 27 once all group games are final. You can set or change any winner here.</div>
    ${FUTURES_DUELS.map(f=>{ const st = futureState(f), n = Object.keys(st.picks||{}).length;
      return `<div style="font-family:var(--pixel);font-size:5.5px;line-height:1.9;color:var(--text2);margin-bottom:8px">${escHtmlBB(f.question)}<br><span style="color:var(--text3)">OPENS ${f.open} · ${n} PICK${n===1?'':'S'}${st.resultBy?` · SET BY ${st.resultBy.toUpperCase()}`:''}</span>
        <select onchange="commSetFutureResult('${f.id}', this.value)" style="display:block;margin-top:4px;background:var(--bg3);color:var(--text1);border:1px solid var(--border);border-radius:5px;padding:6px;font-size:12px">
          <option value="">— winner not decided —</option>${f.options.map(o=>`<option value="${o}" ${st.result===o?'selected':''}>${escHtmlBB(futureOptLabel(o))}</option>`).join('')}</select></div>`; }).join('')}</div>`;
}

// ── DUEL RECAP: yesterday's duel — the winner and who called it (Duel tab › Current) ──
function duelRecapHtml(dateKey){
  const duel = (leagueState.duels||{})[dateKey];
  if(!duel || duel.result===null || duel.result===undefined) return '';
  const mgr = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id));
  const picks = Object.entries(duel.picks||{}).filter(([,v])=>v===1||v===2);
  const push = duel.result==='tie' || duel.result==='push';
  const right = picks.filter(([,v])=>!push && v===duel.result).map(([id])=>mgr(id)).filter(Boolean);
  const wrong = picks.filter(([,v])=>!push && v!==duel.result).map(([id])=>mgr(id)).filter(Boolean);
  const n1 = picks.filter(([,v])=>v===1).length, n2 = picks.length - n1, pc1 = picks.length ? Math.round(100*n1/picks.length) : 0;
  const statLbl = (typeof DUEL_STAT_LABEL!=='undefined' && DUEL_STAT_LABEL[duel.stat]) || String(duel.stat||'').toUpperCase();
  const isTeam = duel.type==='team';
  const side = n => {
    const won = !push && duel.result===n, score = n===1 ? duel.score1 : duel.score2;
    let art, name;
    if(isTeam){ const ab = n===1?duel.team1:duel.team2; name = ab; art = `<div class="dr-team">${ab}</div>`; }
    else { const p = getPlayer(n===1?duel.pid1:duel.pid2); name = p ? playerShortName(p.name).toUpperCase() : '?';
      art = p ? `<img src="${portraitUrl(p.team, p.name)}" onerror="this.style.visibility='hidden'">` : ''; }
    return `<div class="dr-side${won?' win':''}${!push&&!won?' lose':''}">
      ${won?'<div class="dr-crown">👑 WINNER</div>':''}
      <div class="dr-art">${art}</div>
      <div class="dr-name">${escHtmlBB(name)}</div>
      <div class="dr-score">${score ?? '—'}<small>${statLbl}</small></div>
    </div>`;
  };
  const me = String(getMyId()), myPick = (duel.picks||{})[me];
  const ds = id => (leagueState.duelStreaks||{})[id] || {};
  const mine = myPick==null ? `<div class="dr-you">You sat this one out.</div>`
    : push ? `<div class="dr-you">Push: streaks hold.</div>`
    : myPick===duel.result ? `<div class="dr-you ok">✓ YOU CALLED IT${ds(me).streak?` · 🔥 ${ds(me).streak} IN A ROW`:''}</div>`
    : `<div class="dr-you no">✗ NOT THIS TIME · STREAK RESET</div>`;
  const who = (list, cls) => list.length ? list.map(m=>`<span class="dr-who ${cls}" title="${escHtmlBB(m.display_name)}" style="cursor:pointer" onclick="showUserProfile('${m.id}')">${avatarEl(m.display_name, m.color||'#4a9eff', 28, 8, m.icon||null, m.photo||null)}<b>${escHtmlBB(m.display_name)}</b>${cls==='ok'&&ds(m.id).streak>1?`<i>🔥${ds(m.id).streak}</i>`:''}</span>`).join('') : `<span class="dr-none">${cls==='ok'?'NOBODY. OUCH.':'NOBODY!'}</span>`;
  const day = new Date(dateKey+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).toUpperCase();
  return `<div class="dr-card">
    <div class="dr-head"><span>⚡ DUEL RECAP</span><span>${day}</span></div>
    <div class="dr-theme">${escHtmlBB(duel.theme||'')}</div>
    <div class="dr-vs">${side(1)}<div class="dr-mid">VS</div>${side(2)}</div>
    ${picks.length ? `<div class="dr-split"><span style="width:${pc1}%"></span></div><div class="dr-splitlbl"><span>${pc1}% PICKED</span><span>${100-pc1}% PICKED</span></div>` : ''}
    ${mine}
    ${push ? '' : `<div class="dr-lab ok">GOT IT RIGHT · ${right.length}</div><div class="dr-row">${who(right,'ok')}</div>
    <div class="dr-lab no">MISSED · ${wrong.length}</div><div class="dr-row">${who(wrong,'no')}</div>`}
  </div>`;
}
function renderDuelRecap(){
  const el = document.getElementById('duel-recap-container'); if(el) el.innerHTML = '';   // the recap lives on the Duel tab
}
function renderDuelCard(){
  _renderDuelCard();
  // Home only: one line with the Ballers who called yesterday's duel (the Duel tab has the full recap)
  const el = document.getElementById('duel-card-container'), card = el?.querySelector('.duel-card');
  if(!card || el.closest('#duel-screen-content')) return;
  const y = getPrevDateKey(todayKey()), d = (leagueState.duels||{})[y];
  if(!d || d.result===null || d.result===undefined || d.result==='void' || d.result==='push' || d.result==='tie') return;
  const right = Object.entries(d.picks||{}).filter(([,v])=>String(v)===String(d.result)).map(([id])=>(leagueState.managers||[]).find(m=>String(m.id)===String(id))).filter(Boolean);
  const day = new Date(y+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  card.insertAdjacentHTML('beforeend', `<div class="duel-yday" onclick="event.stopPropagation();window._duelTab='current';showScreen('duel')" title="See yesterday's recap">
    <span>✓ Yesterday:</span>${right.length ? right.map(m=>`<span class="dy-av" title="${escHtmlBB(m.display_name)}">${avatarEl(m.display_name, m.color||'#4a9eff', 20, 6, m.icon||null, m.photo||null)}</span>`).join('') : '<em>nobody got it</em>'}<i>›</i></div>`);
}
function _renderDuelCard(){
  const el=document.getElementById('duel-card-container');
  if(!el) return;

  const duel = getTodaysDuel();
  if(!duel){
    const dark = _schedCache[todayKey()]?.empty;   // no NBA games today (e.g. Election Day)
    if(!_schedCache[todayKey()]) fetchTeamsPlayingOn(todayKey()).then(s=>{ if(s?.empty) renderDuelCard(); });
    el.innerHTML = dark
      ? `<div class="duel-card"><div class="duel-empty"><div class="icon">💤</div><div>NO NBA GAMES TODAY<br/><span style="font-size:5px;color:var(--text3)">NO DUEL · STREAKS ARE SAFE · BACK TOMORROW</span></div></div></div>`
      : `<div class="duel-card"><div class="duel-empty"><div class="icon">⚡</div><div>DUEL COMING SOON<br/><span style="font-size:5px;color:var(--text3)">CHECK BACK TONIGHT</span></div></div></div>`;
    return;
  }

  const isTeamDuel = duel.type === 'team';

  // ── Team Pick'em rendering ──────────────────────────────────────────────
  if(isTeamDuel){
    const myPick = getMyDuelPick();
    const streak = getMyDuelStreak();
    const settled = duel.result !== null;
    const winColor = 'var(--accent2)', loseColor = 'var(--accent4)', tieColor = 'var(--accent3)';

    let pct1='', pct2='';
    if(myPick !== null || settled){
      const allPicks = Object.values(duel.picks||{}).filter(v=>v!==null);
      const n1=allPicks.filter(v=>v===1).length, n2=allPicks.filter(v=>v===2).length, tot=n1+n2;
      if(tot>0){ pct1=`<div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:4px">${Math.round(n1/tot*100)}%</div>`; pct2=`<div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:4px">${Math.round(n2/tot*100)}%</div>`; }
    }

    let resultBanner='';
    if(settled){
      const stat1txt = duel.score1 !== null ? duel.score1 : '—';
      const stat2txt = duel.score2 !== null ? duel.score2 : '—';
      if(duel.result==='tie' || duel.result==='push') resultBanner=`<div class="duel-result-banner" style="color:${tieColor}">PUSH — STREAKS HOLD</div>`;
      else{
        const myCorrect = myPick!==null && myPick===duel.result;
        const winnerAbbr = duel.result===1 ? duel.team1 : duel.team2;
        resultBanner = myPick===null
          ? `<div class="duel-result-banner" style="color:var(--text3)">${winnerAbbr} WINS — YOU DIDN'T PICK</div>`
          : myCorrect ? `<div class="duel-result-banner" style="color:${winColor}">✓ CORRECT! STREAK: ${streak} 🔥</div>`
          : `<div class="duel-result-banner" style="color:${loseColor}">✗ WRONG — STREAK RESET</div>`;
      }
    }

    const pickedStyle=(s)=>{
      if(!settled && myPick===s) return `box-shadow:0 0 0 2px var(--accent2);`;
      if(settled){ const won=duel.result===s||duel.result==='tie'; return myPick===s?`box-shadow:0 0 0 2px ${won?winColor:loseColor};`:''; }
      return '';
    };
    // Records load from ESPN; re-render once they arrive
    [duel.team1, duel.team2].forEach(t=>{ const c=_teamSchedCache[t]; if(!c) getTeamSchedule(t).then(d=>{ if(d) renderDuelCard(); }); });
    const recOf = t => { const c=_teamSchedCache[t]; return (c && c._val) ? c._val.record : null; };
    const teamBox=(abbr,side)=>{
      const full = NBA_TEAMS?.[abbr] || abbr;
      const logoUrl = getTeamLogoUrl(abbr);
      // Team duel art: the NBA Jam tile logo
      const custom = duelLogoUrl(abbr);
      const logoEl = logoUrl
        ? `<img class="duel-art" src="${custom}" data-fallback="${logoUrl}" style="width:120px;height:120px;max-width:100%;object-fit:contain;border-radius:8px;display:block;margin:0 auto 4px;" onerror="if(this.dataset.fallback){this.src=this.dataset.fallback;this.dataset.fallback='';this.style.transform='none';this.classList.remove('duel-art');this.style.width=this.style.height='64px';}else{this.style.display='none';document.getElementById('logo-fb-${abbr}-${side}').style.display='flex'}">`
          + `<div id="logo-fb-${abbr}-${side}" style="display:none;width:64px;height:64px;border-radius:8px;background:var(--bg3);align-items:center;justify-content:center;font-family:var(--pixel);font-size:14px;color:var(--text1);margin:0 auto 6px">${abbr}</div>`
        : `<div style="width:64px;height:64px;border-radius:8px;background:var(--bg3);display:flex;align-items:center;justify-content:center;font-family:var(--pixel);font-size:14px;color:var(--text1);margin:0 auto 6px">${abbr}</div>`;
      const ps = duelSideState(side, myPick, duel);
      return `<div class="duel-player duel-team ${ps.cls}" onclick="event.stopPropagation();showTeamResults('${abbr}')" style="cursor:pointer"><div style="position:relative;display:inline-block">
        ${logoEl}${ps.ribbon}</div>
        <div class="dstat">${recOf(abbr) || '&nbsp;'}</div>
        <div class="dname">${abbr}</div>
        ${side===1?pct1:pct2}
      </div>`;
    };

    el.innerHTML=`
    <div class="duel-card">
      <div class="duel-header">
        <span>⚡ DAILY DUEL</span>
        <div style="display:flex;align-items:center;gap:10px">
          <button onclick="event.stopPropagation();showDuelRules()" style="background:none;border:none;font-family:var(--pixel);font-size:5.5px;color:var(--accent1);cursor:pointer;padding:0">RULES ›</button>
          <span class="duel-streak-chip">${streak > 0 ? `<span class="fire">🔥</span><span>${streak}</span>` : '—'}</span>
        </div>
      </div>
      ${duel.theme?`<div class="duel-theme">${duel.theme}</div>`:''}
      <div class="duel-prompt">${duel.prompt}</div>
      <div class="duel-body">
        ${teamBox(duel.team1, 1)}
        <div class="duel-vs">VS</div>
        ${teamBox(duel.team2, 2)}
      </div>
      ${!myPick && !settled && isDuelLocked(duel) ? `<div class="duel-result-banner" style="color:var(--text3)">🔒 PICKS LOCKED — GAME HAS TIPPED OFF</div>` : ''}
      ${!myPick && !settled && !isDuelLocked(duel) ? `
      <div class="duel-btns">
        <button class="duel-pick-btn" onclick="event.stopPropagation();makeDuelPick(1)">${(NBA_TEAMS[duel.team1]||duel.team1).toUpperCase()}</button>
        <span class="duel-vs" style="visibility:hidden">VS</span>
        <button class="duel-pick-btn" onclick="event.stopPropagation();makeDuelPick(2)">${(NBA_TEAMS[duel.team2]||duel.team2).toUpperCase()}</button>
      </div>` : ''}
      ${resultBanner}
    </div>`;
    return;
  }

  // ── Player stat duel rendering ──────────────────────────────────────────
  const p1=getPlayer(duel.pid1), p2=getPlayer(duel.pid2);
  if(!p1||!p2){ el.innerHTML=''; return; }

  const myPick = getMyDuelPick();
  const streak = getMyDuelStreak();
  const settled = duel.result !== null;
  const statType = duel.stat || 'pts';

  const portHtml=(p)=>{
    // PLAYERS is BDL-driven so team abbreviations are current-season accurate
    const pArr = PLAYERS.find(pl=>pl.name===p.name);
    const teamAbbr = pArr?.team || p.team || '';
    const port = teamAbbr
      ? portraitUrl(teamAbbr, p.name)
      : (playerPortraits[p.name] || '');
    const fallback=`this.style.display='none';this.nextSibling.style.display='flex'`;
    return `<img src="${port}" style="width:100%;height:100%;object-fit:cover;object-position:center top" onerror="${fallback}"/><div style="display:none;width:100%;height:100%;align-items:center;justify-content:center;font-family:var(--pixel);font-size:9px;color:var(--text3)">${initials(p.name)}</div>`;
  };

  // Result state colors
  const winColor  = 'var(--accent2)';
  const loseColor = 'var(--accent4)';
  const tieColor  = 'var(--accent3)';

  let resultBanner='', statLine='';

  // Compute pick percentages (shown after user has picked)
  let pct1='', pct2='';
  if(myPick !== null || settled){
    const picks = duel.picks || {};
    const allPicks = Object.values(picks).filter(v=>v!==null);
    const n1 = allPicks.filter(v=>v===1).length;
    const n2 = allPicks.filter(v=>v===2).length;
    const total = n1 + n2;
    if(total > 0){
      pct1 = `<div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:4px">${Math.round(n1/total*100)}%</div>`;
      pct2 = `<div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:4px">${Math.round(n2/total*100)}%</div>`;
    }
  }

  if(settled){
    const stat1txt = duel.score1 !== null ? duel.score1 : '—';
    const stat2txt = duel.score2 !== null ? duel.score2 : '—';
    statLine = `<div class="duel-scores"><span>${stat1txt}</span><span style="font-size:6px;color:var(--text3)">${statType.toUpperCase()}</span><span>${stat2txt}</span></div>`;
    if(duel.result === 'void'){
      statLine = '';
      resultBanner = `<div class="duel-result-banner" style="color:var(--text3)">NO CONTEST — ${(duel.voidReason||'PLAYER DID NOT PLAY').toUpperCase()} · STREAKS HOLD</div>`;
    } else if(duel.result === 'push'){
      resultBanner = `<div class="duel-result-banner" style="color:${tieColor}">PUSH — ${statType==='parlay'?'NEITHER PARLAY HIT':statType==='dd'?'NO WINNING DOUBLE-DOUBLE':'DEAD EVEN'} · STREAKS HOLD</div>`;
    } else if(duel.result === 'tie'){
      resultBanner = `<div class="duel-result-banner" style="color:${tieColor}">TIE GAME — BOTH STREAKS HOLD ✓</div>`;
    } else {
      const myCorrect = myPick !== null && myPick === duel.result;
      resultBanner = myPick === null
        ? `<div class="duel-result-banner" style="color:var(--text3)">PLAYER ${duel.result} WINS — YOU DIDN'T PICK</div>`
        : myCorrect
          ? `<div class="duel-result-banner" style="color:${winColor}">✓ CORRECT! STREAK: ${streak} 🔥</div>`
          : `<div class="duel-result-banner" style="color:${loseColor}">✗ WRONG — STREAK RESET</div>`;
    }
  }

  // Tonight's duel stat, shown once a player's game has started (leader in green)
  // Settled duels show the official result values; otherwise tonight's live/final stat
  const official = settled && duel.result!=='void' && duel.score1!=null && duel.score2!=null;
  const tv1 = official ? +duel.score1 : duelTonightValue(p1, statType), tv2 = official ? +duel.score2 : duelTonightValue(p2, statType);
  if(official) statLine = ''; // values now shown under each player
  const duelLiveHtml = side => {
    // Tonight's stat sits above the portrait: one size, one color, no glow.
    // Once either game starts both sides get a line (a dash until his game tips).
    const v = side===1 ? tv1 : tv2;
    if(tv1===null && tv2===null) return '';
    const label = DUEL_STAT_LABEL[statType] || statType.toUpperCase();
    if(v===null) return `<div class="dlive">— ${statType==='parlay'?'PTS':statType==='dd'?'P/R/A':label}</div>`;
    if(statType==='parlay'){
      const line = side===1 ? duel.line1 : duel.line2;
      return `<div class="dlive">${v} PTS${v>=line?' ✓':''}</div>`;
    }
    if(statType==='dd'){
      const st = official ? null : duelTonightEntry(side===1?p1:p2);
      const dd = official ? (side===1?duel.dd1:duel.dd2) : isDoubleDouble(st);
      return `<div class="dlive">${st ? `${st.pts||0}/${st.reb||0}/${st.ast||0}` : v + ' PRA'}${dd?' DD':''}</div>`;
    }
    return `<div class="dlive">${v} ${label}</div>`;
  };
  const pickedStyle = (side) => {
    if(!settled && myPick===side) return `box-shadow:0 0 0 2px var(--accent2);`;
    if(settled && duel.result==='void') return myPick===side ? `box-shadow:0 0 0 2px var(--text3);` : '';
    if(settled){
      const won = duel.result===side || duel.result==='tie';
      return myPick===side ? `box-shadow:0 0 0 2px ${won?winColor:loseColor};` : '';
    }
    return '';
  };

  const showBtns = !myPick && !settled && !isDuelLocked(duel);
  el.innerHTML=`
  <div class="duel-card">
    <div class="duel-header">
      <span>⚡ DAILY DUEL</span>
      <div style="display:flex;align-items:center;gap:10px">
        <button onclick="event.stopPropagation();showDuelRules()" style="background:none;border:none;font-family:var(--pixel);font-size:5.5px;color:var(--accent1);cursor:pointer;padding:0">RULES ›</button>
        <span class="duel-streak-chip">${streak > 0 ? `<span class="fire">🔥</span><span>${streak}</span>` : '—'}</span>
      </div>
    </div>
    ${duel.theme?`<div class="duel-theme">${duel.theme}</div>`:''}
    <div class="duel-prompt">${duel.prompt}</div>
    ${statLine}
    <div class="duel-body">
      <div class="duel-player ${duelSideState(1,myPick,duel).cls}">
        ${duelLiveHtml(1)}
        <div class="portrait-wrap" onclick="event.stopPropagation();${pcardOnclick(p1.name)}" style="cursor:pointer"><div style="width:100%;height:100%;background:var(--bg3)">${portHtml(p1)}</div>${duelSideState(1,myPick,duel).ribbon}</div>
        ${showBtns ? '' : `<div class="dname">${playerShortName(p1.name)}</div>`}
        <div class="dstat">${getDuelStatDisplay(p1, statType, duel, 1)}</div>
        <div class="dgame">${getTodayGameInfo(p1.team) || '<span style="color:var(--text3)">No game today</span>'}</div>
        ${pct1}
      </div>
      <div class="duel-vs">VS</div>
      <div class="duel-player ${duelSideState(2,myPick,duel).cls}">
        ${duelLiveHtml(2)}
        <div class="portrait-wrap" onclick="event.stopPropagation();${pcardOnclick(p2.name)}" style="cursor:pointer"><div style="width:100%;height:100%;background:var(--bg3)">${portHtml(p2)}</div>${duelSideState(2,myPick,duel).ribbon}</div>
        ${showBtns ? '' : `<div class="dname">${playerShortName(p2.name)}</div>`}
        <div class="dstat">${getDuelStatDisplay(p2, statType, duel, 2)}</div>
        <div class="dgame">${getTodayGameInfo(p2.team) || '<span style="color:var(--text3)">No game today</span>'}</div>
        ${pct2}
      </div>
    </div>
    ${!myPick && !settled && isDuelLocked(duel) ? `<div class="duel-result-banner" style="color:var(--text3)">🔒 PICKS LOCKED — GAME HAS TIPPED OFF</div>` : ''}
    ${!myPick && !settled && !isDuelLocked(duel) ? `
    <div class="duel-btns">
      <button class="duel-pick-btn" onclick="event.stopPropagation();makeDuelPick(1)">${playerShortName(p1.name)}</button>
      <span class="duel-vs" style="visibility:hidden">VS</span>
      <button class="duel-pick-btn" onclick="event.stopPropagation();makeDuelPick(2)">${playerShortName(p2.name)}</button>
    </div>` : ''}
    ${resultBanner}
  </div>`;
}


// Every manager's Duel record, replayed from the settled duels (same rules as the streaks):
// picked = decided duels they picked (voids/pushes don't count), best = longest streak ever
function duelRecords(){
  const duels = leagueState.duels || {}, out = {};
  const dates = Object.keys(duels).filter(d=>{ const r=duels[d]?.result; return r!==null && r!==undefined && new Date(d) >= NBA_SEASON_START; }).sort();
  for(const d of dates){
    const duel = duels[d], prev = prevDuelDateKey(d);
    for(const [mid, pick] of Object.entries(duel.picks||{})){
      const r = out[mid] ||= {picked:0, correct:0, run:0, best:0, last:null};
      if(duel.result==='void' || duel.result==='push'){ if(r.last!==prev) r.run = 0; r.last = d; continue; }
      r.picked++;
      if(String(pick)===String(duel.result)){ r.correct++; r.run = (r.last===prev ? r.run : 0) + 1; r.best = Math.max(r.best, r.run); }
      else r.run = 0;
      r.last = d;
    }
  }
  return out;
}
// Leaderboard rows: # · avatar · name · % CORRECT · ALL-TIME STREAK · CURRENT STREAK
function duelLeaderboardHtml(padX, futuresTap){
  const recs = duelRecords(), streaks = leagueState.duelStreaks || {}, myId = getMyId();
  const rows = (leagueState.managers||[]).map(m=>{
    const r = recs[m.id] || {picked:0, correct:0, best:0};
    const cur = liveDuelStreak(streaks[m.id]);
    return {m, cur, best:Math.max(r.best, cur, streaks[m.id]?.longest||0), pct: r.picked ? r.correct/r.picked : null, picked:r.picked};
  }).sort((a,b)=> b.cur-a.cur || (b.pct??-1)-(a.pct??-1) || b.best-a.best);
  const cell = (v, hot) => `<div class="dlb-c${hot?' hot':''}">${v}</div>`;
  return `<div class="dlb-head" style="padding:8px ${padX}px"><span></span><span></span><span>USER</span><span>% CORRECT</span><span>ALL-TIME STREAK</span><span>CURRENT STREAK</span></div>` +
    rows.map((x,i)=>`<div class="dlb-row${String(x.m.id)===String(myId)?' me':''}" style="padding:9px ${padX}px${futuresTap?';cursor:pointer':''}" ${futuresTap?`onclick="showFuturesSummary('${x.m.id}')"`:''}>
      <span class="dlb-rk">${i+1}</span>${futuresTap ? avatarEl(x.m.display_name, x.m.color||'#4a9eff', 26, 8, x.m.icon||null, x.m.photo||null) : userAvatar(x.m,26,8)}
      <div class="dlb-nm">${futuresTap ? escHtmlBB(x.m.display_name) : userLink(x.m.id, escHtmlBB(x.m.display_name))}${String(x.m.id)===String(myId)?' ★':''}</div>
      ${cell(x.pct==null?'—':Math.round(x.pct*100)+'%')}${cell(x.best||'—')}${cell(x.cur>0?'🔥 '+x.cur:'—', x.cur>0)}
    </div>`).join('');
}
// Duel leaderboard modal
function showDuelLeaderboard(){
  const rowsHtml = (leagueState.managers||[]).length ? duelLeaderboardHtml(0) : '';
  let modal = document.getElementById('duel-lb-modal');
  if(modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'duel-lb-modal';
  modal.className = 'modal-overlay';
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-box" style="max-width:380px;width:calc(100% - 32px);max-height:80vh;overflow-y:auto;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
        <div style="font-family:var(--pixel);font-size:8px;color:var(--accent3)">⚡ DUEL LEADERBOARD</div>
        <button onclick="document.getElementById('duel-lb-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:6px;">RANKED BY CURRENT STREAK · TIEBREAK: % CORRECT</div>
      ${rowsHtml || '<div style="padding:20px;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">NO PICKS YET</div>'}
    </div>`;
  document.body.appendChild(modal);
}

// Admin: render duel section
function renderAdminDuelSection(){
  const today = todayKey();
  const duel = (leagueState.duels||{})[today];
  const p1 = duel ? getPlayer(duel.pid1) : null;
  const p2 = duel ? getPlayer(duel.pid2) : null;
  const settled = duel?.result !== null && duel?.result !== undefined;
  return `
    <div style="margin-top:16px">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--accent3);margin-bottom:10px">⚡ DAILY DUEL</div>
      ${duel ? (()=>{
        const isTeam = duel.stat === 'team';
        const label1 = isTeam ? (duel.team1||'?') : (p1?.name||'?');
        const label2 = isTeam ? (duel.team2||'?') : (p2?.name||'?');
        const short1 = isTeam ? label1 : playerShortName(label1);
        const short2 = isTeam ? label2 : playerShortName(label2);
        return `
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text2);margin-bottom:6px">${label1} vs ${label2}</div>
        <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:8px">"${duel.prompt||''}"</div>
        <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:10px">PICKS: ${Object.keys(duel.picks||{}).length} · STATUS: ${settled?'SETTLED ✓':'OPEN'}</div>
        ${!settled ? `
          <div style="display:flex;gap:6px;margin-bottom:8px">
            <input id="duel-score1" placeholder="${short1} score" type="number" step="0.1" style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);font-family:var(--pixel);font-size:6px;padding:6px"/>
            <input id="duel-score2" placeholder="${short2} score" type="number" step="0.1" style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);font-family:var(--pixel);font-size:6px;padding:6px"/>
          </div>
          <button class="btn btn-full btn-primary" onclick="adminSettleDuel('${today}')">🏁 SETTLE TODAY'S DUEL</button>
        ` : `<div style="font-family:var(--pixel);font-size:6px;color:var(--accent2)">${duel.result==='void' ? `VOID · ${duel.voidReason||'player did not play'}` : `WINNER: ${duel.result==='tie'||duel.result==='push'?'PUSH':duel.result===2?label2:label1} · ${duel.score1} vs ${duel.score2}`}</div>`}
        ${adminDuelTeamPickerHtml(today, duel)}
        <button class="btn btn-full btn-secondary" style="margin-top:6px" onclick="adminRegenerateDuel()">↺ REGENERATE TODAY'S DUEL</button>
        <button class="btn btn-full btn-secondary" style="margin-top:6px" onclick="showWeekPreview()">👀 PREVIEW THE WEEK AHEAD</button>
        <button class="btn btn-full btn-secondary" style="margin-top:6px" onclick="recalcDuelStreaks()">🔁 RECALC ALL STREAKS</button>`;
      })()
      : `
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin-bottom:8px">NO DUEL YET TODAY</div>
        <button class="btn btn-full btn-primary" onclick="adminRegenerateDuel()">⚡ GENERATE TODAY'S DUEL</button>
      `}
      ${(()=>{
        // Show yesterday's duel section always (settled or not)
        const yesterday = getPrevDateKey(today);
        const yDuel = (leagueState.duels||{})[yesterday];
        if(!yDuel) return '';
        const ySettled = yDuel.result !== null && yDuel.result !== undefined;
        const isTeamDuel = yDuel.stat === 'team';
        const yLabel1 = isTeamDuel ? (yDuel.team1||'?') : (getPlayer(yDuel.pid1)?.name||'?');
        const yLabel2 = isTeamDuel ? (yDuel.team2||'?') : (getPlayer(yDuel.pid2)?.name||'?');
        const yShort1 = isTeamDuel ? yLabel1 : playerShortName(yLabel1);
        const yShort2 = isTeamDuel ? yLabel2 : playerShortName(yLabel2);
        const yPickCount = Object.keys(yDuel.picks||{}).length;
        return `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
          <div style="font-family:var(--pixel);font-size:7px;color:${ySettled?'var(--accent2)':'var(--accent4)'};margin-bottom:6px">${ySettled?'✓ YESTERDAY SETTLED':'⚠ YESTERDAY UNSETTLED'}</div>
          <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);margin-bottom:4px">${yLabel1} vs ${yLabel2} · ${(yDuel.stat||'').toUpperCase()}</div>
          <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-bottom:4px">"${yDuel.prompt||''}"</div>
          <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-bottom:8px">PICKS: ${yPickCount} · RESULT: ${ySettled?`${yDuel.result} (${yDuel.score1} vs ${yDuel.score2})`:'NONE'}</div>
          ${!ySettled ? `<button class="btn btn-full btn-primary" style="margin-bottom:6px" onclick="adminAutoSettleDuel('${yesterday}')">⚡ AUTO-SETTLE FROM SAVED STATS</button>` : ''}
          <div style="display:flex;gap:6px;margin-bottom:6px">
            <input id="duel-yscore1" placeholder="${yShort1} score" type="number" step="0.1" style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);font-family:var(--pixel);font-size:6px;padding:6px"/>
            <input id="duel-yscore2" placeholder="${yShort2} score" type="number" step="0.1" style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);font-family:var(--pixel);font-size:6px;padding:6px"/>
          </div>
          <button class="btn btn-full btn-secondary" onclick="adminForceSettleYesterdayDuel('${yesterday}')">${ySettled?'🔄 RE-SETTLE (OVERRIDE)':'🏁 SETTLE MANUALLY'}</button>
        </div>`;
      })()}
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin-bottom:6px">🚑 INJURED / INACTIVE (excluded from Duel pool)</div>
        <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);margin-bottom:8px;line-height:1.8">
          ${(leagueState.injuredPlayers||[]).length
            ? (leagueState.injuredPlayers||[]).map(n=>`<span style="display:inline-block;background:var(--accent4);color:#fff;border-radius:3px;padding:2px 6px;margin:2px;font-size:5px">${n} <span onclick="adminRemoveInjured('${n.replace(/'/g,"\\'")}');event.stopPropagation()" style="cursor:pointer;opacity:0.8">✕</span></span>`).join('')
            : '<span style="color:var(--text3)">NONE</span>'}
        </div>
        <div style="display:flex;gap:6px">
          <input id="injured-name-input" placeholder="Player name or ID" style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);font-family:var(--pixel);font-size:6px;padding:6px"/>
          <button class="btn btn-secondary" style="font-size:6px;padding:6px 10px" onclick="adminAddInjured()">+ ADD</button>
        </div>
      </div>
    </div>`;
}

async function adminSettleDuel(dateKey){
  const s1 = parseFloat(document.getElementById('duel-score1')?.value);
  const s2 = parseFloat(document.getElementById('duel-score2')?.value);
  if(isNaN(s1)||isNaN(s2)){ toast('Enter both scores'); return; }
  const result = s1>s2 ? 1 : s2>s1 ? 2 : 'tie';
  await settleDuel(dateKey, result, s1, s2);
  renderAdminContent();
}

async function adminSettleYesterdayDuel(dateKey){
  const s1 = parseFloat(document.getElementById('duel-yscore1')?.value);
  const s2 = parseFloat(document.getElementById('duel-yscore2')?.value);
  if(isNaN(s1)||isNaN(s2)){ toast('Enter both scores'); return; }
  const result = s1>s2 ? 1 : s2>s1 ? 2 : 'tie';
  await settleDuel(dateKey, result, s1, s2);
  renderAdminContent();
}

// Force re-settle a duel even if already settled — clears old result first,
// rebuilds duelStreaks from scratch, then settles with the given scores.
async function adminForceSettleYesterdayDuel(dateKey){
  const s1 = parseFloat(document.getElementById('duel-yscore1')?.value);
  const s2 = parseFloat(document.getElementById('duel-yscore2')?.value);
  if(isNaN(s1)||isNaN(s2)){ toast('Enter both scores for ' + dateKey); return; }
  // Reload fresh from Supabase
  await loadLeagueState();
  const duel = (leagueState.duels||{})[dateKey];
  if(!duel){ toast('No duel found for ' + dateKey); return; }
  // Clear the old result so the guard in settleDuel allows re-settlement
  duel.result = null;
  duel.score1 = null;
  duel.score2 = null;
  // Also wipe duelStreaks so we start fresh — recalcDuelStreaks will rebuild after
  leagueState.duelStreaks = {};
  // Now settle normally (guard will pass since result is null)
  const result = s1>s2 ? 1 : s2>s1 ? 2 : 'tie';
  await settleDuel(dateKey, result, s1, s2);
  renderAdminContent();
}

// Find the best saved stat entry for a player on a given date (dateStr = YYYYMMDD)
function findSavedStat(pid, dateStr){
  const saved = leagueState.playerStats || {};
  // Keys are pid_dateStr_gameId — find any entry matching this pid + date
  const prefix = `${pid}_${dateStr}_`;
  for(const [k,v] of Object.entries(saved)){
    if(k.startsWith(prefix) || (v.pid===parseInt(pid) && v.date===dateStr)) return v;
  }
  return null;
}

// Extract the relevant stat value from a saved stat entry
function getDuelStatValue(statEntry, statType){
  if(!statEntry) return null;
  if(statType==='stl+blk') return (statEntry.stl||0)+(statEntry.blk||0);
  if(statType==='reb+ast') return (statEntry.reb||0)+(statEntry.ast||0);
  if(statType==='pra' || statType==='dd') return (statEntry.pts||0)+(statEntry.reb||0)+(statEntry.ast||0);
  if(statType==='parlay') return statEntry.pts ?? null;
  const val = statEntry[statType];
  return val !== undefined && val !== null ? val : null;
}

// Auto-settle a duel. Handles both team-win duels and player-stat duels.
// Returns true if settled, false if data not yet available.
// A player "sat out" a date if his team's completed game has persisted stats
// (teammates saved) but he has none. Stats are only saved for final games.
function playerSatOut(pid, dateStr){
  const p = getPlayer(pid); if(!p) return false;
  if(findSavedStat(pid, dateStr)) return false;
  const team = (p.team||'').toUpperCase();
  for(const v of Object.values(leagueState.playerStats||{})){
    if(String(v.date) !== dateStr || String(v.pid) === String(p.id)) continue;
    if((getPlayer(v.pid)?.team||'').toUpperCase() === team) return true;
  }
  return false;
}

// Banner text when today's duel is (or is about to be) voided, else null.
function getDuelVoidNotice(){
  const duel = getTodaysDuel();
  if(!duel || duel.type === 'team' || duel.stat === 'team') return null;
  if(duel.result === 'void') return `Due to ${duel.voidReason || 'a player not playing'}, today's Daily Duel will not count.`;
  if(duel.result !== null && duel.result !== undefined) return null;
  const out = [duel.pid1, duel.pid2].map(getPlayer).filter(p => p && injuryInfo(p.name)?.isOut);
  if(!out.length) return null;
  return `Due to ${out.map(p=>`${p.name}'s status (OUT)`).join(' and ')}, today's Daily Duel will not count.`;
}

// Final scores for a date from ESPN: {TEAM: {score, opp, oppScore, final}} (cached once all final)
const _finalsCache = {};
async function fetchGameFinals(dateKey){
  if(_finalsCache[dateKey]) return _finalsCache[dateKey];
  try{
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${dateKey.replace(/-/g,'')}`);
    if(!res.ok) return null;
    const data = await res.json(); const out = {}; let allFinal = true;
    for(const ev of (data.events||[])) for(const comp of (ev.competitions||[])){
      const final = !!comp.status?.type?.completed || !!ev.status?.type?.completed;
      if(!final) allFinal = false;
      const cs = (comp.competitors||[]).map(c=>({t:espnToAbbr((c.team?.abbreviation||'').toUpperCase()), s:+c.score||0}));
      if(cs.length===2){ out[cs[0].t]={score:cs[0].s, opp:cs[1].t, oppScore:cs[1].s, final}; out[cs[1].t]={score:cs[1].s, opp:cs[0].t, oppScore:cs[0].s, final}; }
    }
    if(allFinal && Object.keys(out).length) _finalsCache[dateKey] = out;
    return out;
  }catch(e){ return null; }
}

async function autoSettleDuelFromStats(dateKey, silent=false){
  const duel = (leagueState.duels||{})[dateKey];
  if(!duel) return false;
  if(duel.result !== null && duel.result !== undefined) return true; // already done
  const stat = duel.stat || 'pts';

  // ── Team win duel ──
  if(stat === 'team'){
    const t1 = duel.team1; // e.g. 'PHI'
    const t2 = duel.team2; // e.g. 'NYK'
    let g1 = dateKey===todayKey() ? todayGamesCache[t1] : null;
    if(!g1 || !g1.isFinal){
      const f = (await fetchGameFinals(dateKey))?.[t1];
      g1 = f && f.final ? {isFinal:true, myScore:f.score, oppScore:f.oppScore} : null;
    }
    // Need a final game between these two teams
    if(!g1 || !g1.isFinal) return false;
    const score1 = parseFloat(g1.myScore);
    const score2 = parseFloat(g1.oppScore);
    if(isNaN(score1) || isNaN(score2)) return false;
    const result = score1 > score2 ? 1 : score2 > score1 ? 2 : 'tie';
    await settleDuel(dateKey, result, score1, score2);
    if(!silent){
      const winName = result==='tie' ? 'TIE' : (result===1 ? t1 : t2);
      toast(`🏁 Duel auto-settled: ${winName} wins (${score1}–${score2})`);
    }
    return true;
  }

  // ── Player stat duel ──
  const dateStr = dateKey.replace(/-/g,'');
  // Void if either player's game finished without him (DNP) — doesn't count for streaks
  const satOut = [duel.pid1, duel.pid2].filter(pid => playerSatOut(pid, dateStr)).map(getPlayer).filter(Boolean);
  if(satOut.length){
    duel.voidReason = satOut.map(p => `${p.name} not playing`).join(' and ');
    await settleDuel(dateKey, 'void', null, null);
    if(!silent) toast(`Daily Duel voided: ${duel.voidReason}`);
    return true;
  }
  const st1 = findSavedStat(duel.pid1, dateStr);
  const st2 = findSavedStat(duel.pid2, dateStr);
  if(!st1 || !st2) return false; // not enough data yet
  const v1 = getDuelStatValue(st1, stat);
  const v2 = getDuelStatValue(st2, stat);
  if(v1===null || v2===null) return false;
  let result = v1>v2 ? 1 : v2>v1 ? 2 : 'push';
  if(stat==='dd'){
    // Must post a double-double to win; both → bigger PTS+REB+AST; neither → push
    const d1 = isDoubleDouble(st1), d2 = isDoubleDouble(st2);
    duel.dd1 = d1; duel.dd2 = d2;
    result = (d1 && d2) ? result : d1 ? 1 : d2 ? 2 : 'push';
  } else if(stat==='parlay'){
    // Each leg: scores his line AND his team wins. Neither hits → push.
    const f = await fetchGameFinals(dateKey);
    const g = f?.[duel.team1];
    if(!g || !g.final) return false;
    const won1 = g.score > g.oppScore, won2 = g.oppScore > g.score;
    const hit1 = v1 >= duel.line1 && won1, hit2 = v2 >= duel.line2 && won2;
    duel.hit1 = hit1; duel.hit2 = hit2; duel.teamScore1 = g.score; duel.teamScore2 = g.oppScore;
    result = hit1 ? 1 : hit2 ? 2 : 'push';
  }
  await settleDuel(dateKey, result, v1, v2);
  if(!silent){
    const p1 = getPlayer(duel.pid1);
    const p2 = getPlayer(duel.pid2);
    const winName = result==='push' ? 'PUSH' : (result===1 ? p1?.name : p2?.name);
    toast(`🏁 Duel auto-settled: ${winName} wins (${v1} vs ${v2} ${stat.toUpperCase()})`);
  }
  return true;
}

// Admin manual auto-settle button handler
// ── COMMISSIONER: CHANGE A PAST DUEL RESULT ─────────────────────────────────
// Re-score any day's duel (e.g. a bad matchup that ended as No Contest), then
// replay every duel so streaks and all-time correct picks are rebuilt.
let adminDuelEditDate = null;
function renderAdminDuelResultEditSection(){
  if(!adminDuelEditDate) adminDuelEditDate = getPrevDateKey(todayKey());
  const d = (leagueState.duels||{})[adminDuelEditDate];
  const lab = side => !d ? '?' : d.type==='team' ? (side===1?d.team1:d.team2) : (getPlayer(side===1?d.pid1:d.pid2)?.name || '?');
  const who = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id))?.display_name || id;
  const picks = d ? Object.entries(d.picks||{}).map(([id,v])=>`${who(id)} → ${playerShortName(lab(+v))||lab(+v)}`).join(' · ') : '';
  const cur = !d ? '' : d.result==null ? 'OPEN' : d.result==='void' ? `NO CONTEST${d.voidReason?' ('+d.voidReason+')':''}` : (d.result==='push'||d.result==='tie') ? 'PUSH' : `${lab(+d.result)} WON`;
  const b = (label, res) => `<button class="btn btn-secondary btn-full" style="margin-top:6px" onclick="adminSetDuelResult('${adminDuelEditDate}', ${typeof res==='string'?`'${res}'`:res})">${label}</button>`;
  return `
  <div class="section-label" style="padding:12px 0 8px">✏️ CHANGE A PAST DUEL RESULT</div>
  <div class="card" style="margin:0">
    <input type="date" value="${adminDuelEditDate}" onchange="adminDuelEditDate=this.value;renderAdminContent()" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);padding:6px;margin-bottom:8px"/>
    ${!d ? '<div style="font-family:var(--pixel);font-size:6px;color:var(--text3)">NO DUEL THAT DAY</div>' : `
      <div style="font-family:var(--pixel);font-size:6px;color:var(--text1);line-height:1.8">${lab(1)} vs ${lab(2)} · ${(d.stat||'').toUpperCase()}</div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);line-height:1.8">NOW: ${cur}</div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);line-height:1.8;margin-bottom:4px">PICKS: ${picks||'none'}</div>
      ${b(`${lab(1).toUpperCase()} WINS`, 1)}${b(`${lab(2).toUpperCase()} WINS`, 2)}${b('PUSH (STREAKS HOLD)', 'push')}${b('NO CONTEST', 'void')}`}
  </div>`;
}
// ── COMMISSIONER: PREVIEW THE WEEK'S DUELS (Dec 13) ───────────────────────────
// Runs the same generator each morning uses for the next 7 days, in order (each day's picks count as
// "recent" for the days after it). Saves nothing. The real duel is still made on the day, with that
// morning's injury report, so a player ruled out later gets swapped.
let adminDuelPreview = null;
function renderAdminDuelWeekPreviewSection(){
  const P = adminDuelPreview;
  const who = pid => { const p = getPlayer(pid); return p ? `${p.name} (${(p.team||'').toUpperCase()})` : '?'; };
  const row = x => {
    const wd = new Date(x.dk+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).toUpperCase();
    const d = x.d, th = d?.theme || duelThemeFor(x.dk)?.name || '';
    const body = x.err ? x.err : !d ? 'NO GAMES · NO DUEL' : d.type==='team' ? `${d.team1} vs ${d.team2}` :
      `${who(d.pid1)} vs ${who(d.pid2)}${d.avg1!=null?` · ${d.avg1} vs ${d.avg2} per game`:''}${d.line1?` · lines ${d.line1}+ / ${d.line2}+`:''}`;
    return `<div style="padding:8px 0;border-top:1px solid var(--border)"><div style="font-family:var(--pixel);font-size:6px;color:#ffd93d;line-height:1.8">${wd}${th?` · ${escHtmlBB(th)}`:''}${x.saved?' · ALREADY SET':''}</div>
      <div style="font-family:var(--pixel);font-size:6px;color:var(--text1);line-height:1.9">${escHtmlBB(body)}</div></div>`; };
  return `
  <div class="section-label" style="padding:12px 0 8px">📅 PREVIEW THIS WEEK'S DUELS</div>
  <div class="card" style="margin:0">
    <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);line-height:1.9;margin-bottom:8px">The next 7 days as the auto-picker would make them today. Nothing is saved: each real duel is still made that morning with the latest injury report, so a player ruled out by then gets swapped.</div>
    <button class="btn btn-secondary btn-full" onclick="adminPreviewDuelWeek()" ${P==='loading'?'disabled':''}>${P==='loading'?'WORKING…':P?'↻ RUN AGAIN':'PREVIEW NEXT 7 DAYS'}</button>
    ${Array.isArray(P) ? P.map(row).join('') : ''}
  </div>`;
}
async function adminPreviewDuelWeek(){
  adminDuelPreview = 'loading'; renderAdminContent();
  const out = [], extra = [];
  const [y,m,d] = todayKey().split('-').map(Number);
  for(let i=0;i<7;i++){
    const dt = new Date(Date.UTC(y,m-1,d+i,12)), dk = dt.toISOString().slice(0,10);
    const saved = (leagueState.duels||{})[dk];
    if(saved){ out.push({dk, d:saved, saved:true}); extra.push(saved); continue; }
    try{ const g = await autoGenerateDuel(dk, extra.slice()); out.push({dk, d:g}); if(g) extra.push(g); }
    catch(e){ console.warn('[duel preview]', dk, e); out.push({dk, err:'COULD NOT BUILD THIS DAY'}); }
  }
  adminDuelPreview = out; renderAdminContent();
}
async function adminSetDuelResult(dateKey, result){
  await pullLeagueState();
  const d = (leagueState.duels||{})[dateKey];
  if(!d){ toast('No duel that day'); return; }
  d.result = result;
  if(result!=='void') delete d.voidReason;
  if(d.type!=='team'){
    const ds = dateKey.replace(/-/g,'');
    const v = pid => { const st=findSavedStat(pid, ds); const x=getDuelStatValue(st, d.stat||'pts'); return x==null?null:x; };
    d.score1 = v(d.pid1); d.score2 = v(d.pid2);
  }
  d.commEdited = new Date().toISOString();
  await saveLeagueState();
  await recalcDuelStreaks();   // replays every duel: streaks + all-time correct
  renderAdminContent();
}

async function adminAutoSettleDuel(dateKey){
  const settled = await autoSettleDuelFromStats(dateKey, false);
  if(!settled) toast('No saved stats yet — enter scores manually');
  renderAdminContent();
}

// Commissioner: choose tonight's team match-up (left team first; right one is mirrored)
function adminDuelTeamPickerHtml(dk, duel){
  if(duel.result!==null && duel.result!==undefined) return '';
  const sched = _schedCache[dk];
  if(!sched){ fetchTeamsPlayingOn(dk).then(s=>{ if(s && typeof renderAdminContent==='function') renderAdminContent(); }); return ''; }
  const btn = (a,b) => `<button class="btn btn-secondary" style="font-size:5.5px;padding:6px 8px;${duel.type==='team'&&duel.team1===a&&duel.team2===b?'border-color:var(--accent2);color:var(--accent2)':''}" onclick="adminSetDuelTeams('${a}','${b}')">${a} vs ${b}</button>`;
  return `<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin:10px 0 6px">SET TONIGHT'S TEAMS (LEFT vs RIGHT)</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${sched.matchups.map(([aw,hm])=>btn(hm,aw)+btn(aw,hm)).join('')}</div>`;
}
async function adminSetDuelTeams(a, b){
  const dk = todayKey();
  leagueState.duelPlans = {...(leagueState.duelPlans||{}), [dk]:[a,b]};
  const changed = await applyDuelPlan(dk, false);
  await saveLeagueState();
  if(!_lastSaveOk) return;
  toast(changed ? `Duel set: ${a} vs ${b}` : 'Could not change — game may have started');
  renderHomeScreen(); renderAdminContent();
}
async function adminRegenerateDuel(){
  const today = todayKey();
  const duel = await autoGenerateDuel(today);
  if(!duel){ toast('Could not generate duel'); return; }
  if(!leagueState.duels) leagueState.duels = {};
  leagueState.duels[today] = duel;
  await saveLeagueState();
  toast('New duel generated!');
  renderHomeScreen();
  renderAdminContent();
}

async function adminAddInjured(){
  const input = document.getElementById('injured-name-input');
  const val = (input?.value||'').trim();
  if(!val){ toast('Enter a player name'); return; }
  if(!leagueState.injuredPlayers) leagueState.injuredPlayers = [];
  if(leagueState.injuredPlayers.includes(val)){ toast('Already on injured list'); return; }
  leagueState.injuredPlayers.push(val);
  await saveLeagueState();
  if(input) input.value = '';
  toast(`${val} added to injured list`);
  renderAdminContent();
}

async function adminRemoveInjured(nameOrId){
  if(!leagueState.injuredPlayers) return;
  leagueState.injuredPlayers = leagueState.injuredPlayers.filter(n=>n!==nameOrId);
  await saveLeagueState();
  toast(`Removed from injured list`);
  renderAdminContent();
}

function renderMatchupCard(){
  const el=document.getElementById('matchup-card-container');
  if(!el) return;
  const mid=getMyId();
  if(!mid||!leagueState){ el.innerHTML=''; return; }
  const run=getCurrentRun();
  const weekMatchup=findMyMatchup(mid,run.id);
  if(!weekMatchup){
    el.innerHTML=`<div class="matchup-card"><div style="padding:16px;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">SEASON STARTS ${fmtRunDate(run.start)}</div></div>`;
    return;
  }
  const isHome=weekMatchup.home===mid;
  const oppId=isHome?weekMatchup.away:weekMatchup.home;
  const opp=leagueState.managers?.find(m=>m.id===oppId);
  const myFP=managerFP(mid);
  const oppFP=managerFP(oppId);
  const myLeading=myFP>oppFP;
  const myName=teamLabel(myProfile)||'Me';
  const oppName=teamLabel(opp)||'Opponent';
  const oppColor=opp?.color||'#4a9eff';
  el.innerHTML=`
  <div class="matchup-card" onclick="showMatchupDetail()" style="cursor:pointer">
    <div class="matchup-header">
      <span>${run.name.toUpperCase()} RUN · ${getWeekLabel()}</span>
      <span style="display:flex;align-items:center;gap:6px">${liveGamesActive?'<span class="live-badge">LIVE</span>':''}<span style="color:var(--accent1)">DETAILS ›</span></span>
    </div>
    <div class="matchup-body">
      <div class="matchup-team">
        <span class="fp${myLeading?' leading':''}">${fpT(myFP)}</span>
        <div class="name">${rosterLink(mid,myName)}</div>
      </div>
      <div class="matchup-vs">VS</div>
      <div class="matchup-team">
        <span class="fp${!myLeading?' leading':''}">${fpT(oppFP)}</span>
        <div class="name" style="color:${oppColor}">${rosterLink(oppId,oppName)}</div>
      </div>
    </div>
  </div>`;
}

// Box score for any matchup. No args = my current matchup.
function showMatchupDetail(homeId, awayId, runId, weekIdx){
  const run = runId ? RUNS.find(r=>r.id===runId) : getCurrentRun();
  if(!run || !leagueState) return;
  const curIdx = getCurrentWeekIndex(run.id);
  if(homeId===undefined){
    const mid=getMyId(); const mu=findMyMatchup(mid, run.id); if(!mu) return;
    homeId = mid; awayId = mu.home===mid ? mu.away : mu.home; weekIdx = curIdx;
  }
  if(weekIdx===undefined) weekIdx = curIdx;
  const r = runWeekRange(run.id, weekIdx);
  const isCurrent = weekIdx===curIdx, isFuture = weekIdx>curIdx;
  const mgr = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id)) || {id, display_name:'?', color:'#4a9eff'};
  const A = mgr(homeId), B = mgr(awayId);
  const rowsA = teamRowsForRange(A.id, r.from, r.to, isCurrent), rowsB = teamRowsForRange(B.id, r.from, r.to, isCurrent);
  const sum = rows => +rows.reduce((a,x)=>a+x.fp,0).toFixed(1);
  const fpA = isCurrent ? managerFP(A.id) : sum(rowsA), fpB = isCurrent ? managerFP(B.id) : sum(rowsB);
  const aLead = fpA>=fpB;
  const fmt = d => d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const status = isFuture ? 'UPCOMING' : isCurrent ? 'THIS WEEK' : 'FINAL';
  // Each row says where the player is NOW and how many of his games counted: a player
  // benched or dropped later in the week keeps the points from the days he was Active.
  const now = {active:'', bench:'NOW ON BENCH', ir:'NOW ON IR', dropped:'DROPPED'};
  const countLine = x => {
    if(isFuture) return '';
    const st = now[x.status] ? `<span style="color:${x.status==='ir'?'#b794f4':'var(--text3)'}">${now[x.status]}</span>` : '';
    const c = x.gp ? `<span style="color:var(--accent2)">${x.gp} GAME${x.gp===1?'':'S'} COUNTED</span>` : `<span style="color:var(--text3)">${x.status==='active'?'NO GAMES YET':'NOT COUNTED'}</span>`;
    return `<div style="font-family:var(--pixel);font-size:4.5px;line-height:1.7">${st}${st?' · ':''}${c}</div>`;
  };
  const row = x => `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;padding:5px 0;border-bottom:1px solid var(--border)">
        <div style="min-width:0"><div onclick="${pcardOnclick(x.p.name)}" style="cursor:pointer;font-family:var(--pixel);font-size:6px;color:var(--text1)">${playerShortName(x.p.name)}</div>
        <div style="font-family:var(--pixel);font-size:4.5px;color:var(--text3);line-height:1.7">${x.p.pos} · ${x.p.team}</div>${countLine(x)}</div>
        <div style="display:flex;align-items:center;gap:3px;white-space:nowrap">${x.isLive?'<span style="color:var(--accent4);font-family:var(--pixel);font-size:4.5px">LIVE</span>':''}${fpColsPairSmHtml(x.fp, x.p.id)}</div>
      </div>`;
  const col = (m, rows) => {
    const shown = rows.filter(x=>x.fp!==0 || x.status==='active' || isFuture);
    const act = shown.filter(x=>x.status==='active'), rest = shown.filter(x=>x.status!=='active');
    return `<div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:${m.color||'var(--accent1)'};margin-bottom:4px;padding-bottom:4px;border-bottom:2px solid ${m.color||'var(--accent1)'}">${rosterLink(m.id, teamLabel(m).toUpperCase())}</div>
      ${fpColsHead('', 'sm')}
      ${act.map(row).join('')}
      ${rest.length ? `<div style="font-family:var(--pixel);font-size:4.5px;line-height:1.7;color:var(--accent3);padding:8px 0 3px">${isFuture?'BENCH / IR':'NO LONGER ACTIVE · POINTS FROM WHEN THEY WERE'}</div>${rest.map(row).join('')}` : ''}
      ${shown.length ? '' : '<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">NO PLAYERS</div>'}
    </div>`;
  };
  document.getElementById('matchup-detail-modal')?.remove();
  const modal=document.createElement('div');
  modal.id='matchup-detail-modal'; modal.className='top-sheet-overlay';
  modal.onclick=e=>{ if(e.target===modal) modal.remove(); };
  modal.innerHTML=`<div class="top-sheet">
    <div style="padding:14px 16px 0;flex-shrink:0">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div style="font-family:var(--pixel);font-size:6.5px;color:var(--accent3)">${run.name.toUpperCase()} · WEEK ${weekIdx+1} · ${fmt(r.mon)} – ${fmt(r.sun)} · ${status}</div>
        <button onclick="document.getElementById('matchup-detail-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-around;padding:12px;background:var(--bg3);border-radius:var(--radius);margin-bottom:12px">
        <div style="text-align:center">
          <div style="font-family:var(--pixel);font-size:16px;color:${!isFuture&&aLead?'var(--accent2)':'var(--text2)'}">${isFuture?'—':fpT(fpA)}</div>
          <div style="font-family:var(--pixel);font-size:5.5px;color:${A.color||'var(--text3)'};margin-top:4px">${rosterLink(A.id,teamLabel(A))}</div>
        </div>
        <div style="font-family:var(--pixel);font-size:8px;color:var(--text3)">VS</div>
        <div style="text-align:center">
          <div style="font-family:var(--pixel);font-size:16px;color:${!isFuture&&!aLead?'var(--accent2)':'var(--text2)'}">${isFuture?'—':fpT(fpB)}</div>
          <div style="font-family:var(--pixel);font-size:5.5px;color:${B.color||'var(--text3)'};margin-top:4px">${rosterLink(B.id,teamLabel(B))}</div>
        </div>
      </div>
    </div>
    <div class="top-sheet-body">
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px">${col(A,rowsA)}${col(B,rowsB)}</div>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

function showFantasyRulesModal(){
  let modal=document.getElementById('fantasy-rules-modal');
  if(modal) modal.remove();
  modal=document.createElement('div');
  modal.id='fantasy-rules-modal';
  modal.className='modal-overlay';
  modal.style.display='flex';

  const section=(title,color,body)=>`
    <div style="margin-bottom:18px">
      <div style="font-family:var(--pixel);font-size:6.5px;color:${color};margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--border)">${title}</div>
      ${body}
    </div>`;

  const row=(label,value)=>`
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05)">
      <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">${label}</span>
      <span style="font-family:var(--pixel);font-size:6px;color:var(--text1);text-align:right;max-width:55%">${value}</span>
    </div>`;

  const runsHtml=RUNS.map(r=>`
    <div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05)">
      <div style="width:8px;height:8px;border-radius:50%;background:${r.color};flex-shrink:0"></div>
      <div>
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text1)">${r.name.toUpperCase()}</div>
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:2px">${r.start} → ${r.end}</div>
      </div>
    </div>`).join('');

  const scoringRows=[
    ['Points','+ 1.0 FP each'],
    ['Rebounds','+ 1.0 FP each'],
    ['Assists','+ 1.0 FP each'],
    ['Steals','+ 1.0 FP each'],
    ['Blocks','+ 1.0 FP each'],
    ['Missed FG','− 1.0 FP each'],
    ['Missed FT','− 1.0 FP each'],
    ['Turnovers','− 1.0 FP each'],
    ['Flagrant Fouls','− 1.0 FP each'],
    ['Technical Fouls','− 1.0 FP each'],
  ].map(([l,v])=>row(l,v)).join('');

  modal.innerHTML=`
    <div class="modal-box" style="max-width:440px;width:calc(100% - 32px);max-height:88vh;overflow-y:auto;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        <div style="font-family:var(--pixel);font-size:8px;color:var(--accent1)">📖 FANTASY RULES</div>
        <button onclick="document.getElementById('fantasy-rules-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>

      ${section('ROSTER','var(--accent2)',`
        ${row('Total Roster Size','10 players')}
        ${row('Active (scoring)','8 players')}
        ${row('Inactive (bench)','2 players')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Set players active/inactive each day from the Roster tab. Your top-FP player cannot be dropped.
        </div>
      `)}

      ${section('SCORING','var(--accent3)',`
        ${scoringRows}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Only your 8 active players score each week. Stats are updated from live NBA box scores.
        </div>
      `)}

      ${section('MATCHUPS','var(--accent1)',`
        ${row('Schedule','Weekly · Mon – Sun')}
        ${row('Scoring period','Each run has its own standings')}
        ${row('Tiebreaker','Total FP for the run')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Head-to-head matchups reset every Monday. Win your matchup by scoring more FP than your opponent across all active players that week.
        </div>
      `)}

      ${section('WAIVERS','var(--accent4)',`
        ${row('Waiver claims per week','3 max')}
        ${row('Claim window','Mon – Sun · resets Monday')}
        ${row('Free agents','Claim anytime if roster < 10')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Drop a player to make room before claiming off waivers if your roster is full. Claims are first-come, first-served.
        </div>
      `)}

      ${section('LINEUP CHANGES','var(--accent1)',`
        ${row('Setting','Daily')}
        ${row('Locks','Each player locks at his own tip-off')}
        ${row('Unlocks','Next day')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Each player locks when his game tips off. Once locked, he can't be moved between Active and Bench until the next day. Players whose games haven't started stay movable, so you can still adjust for late games.
        </div>
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Only Active players earn FP. FP a player earns while Active stays with your team for the matchup, even if you bench or drop him later. A player who plays while on your Bench earns nothing.
        </div>
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          This takes daily attention to the schedule: swap in hot players, bench injured ones, and pick up free agents throughout the week. The more involved, the better your team.
        </div>
      `)}

      ${section('INJURY RESERVE (IR)','var(--accent4)',`
        ${row('IR slots','1 per team')}
        ${row('Eligible','Players listed OUT only')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Each team may place one injured player on the IR. While a player is on IR, you may carry an extra player on your roster beyond the 10-player limit. To remove a player from IR, you must first have no more than 9 other players on your roster.
        </div>
        <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);margin:12px 0 6px">PLAYER STATUS BADGES</div>
        ${[
          ['OUT','#e53e3e','Out','Will not play.','YES'],
          ['DOUBT','#dd6b20','Doubtful','Unlikely to play.','NO'],
          ['Q','#d69e2e','Questionable','Uncertain; decided close to tip-off.','NO'],
          ['DTD','#d69e2e','Day-To-Day','Minor injury; may play any given day.','NO'],
          ['PROB','#38a169','Probable','Expected to play.','NO'],
        ].map(([lbl,c,name,desc,ok])=>`<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">
          <span style="background:${c};color:#fff;font-family:var(--pixel);font-size:4.5px;padding:2px 5px;border-radius:3px;min-width:34px;text-align:center">${lbl}</span>
          <span style="flex:1;font-family:var(--pixel);font-size:5px;color:var(--text2);line-height:1.6">${name.toUpperCase()} — ${desc}</span>
          <span style="font-family:var(--pixel);font-size:4.5px;color:${ok==='YES'?'var(--accent2)':'var(--text3)'};white-space:nowrap">IR: ${ok}</span>
        </div>`).join('')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Statuses come from the official injury report and refresh every 15 minutes. Players without a badge are healthy. The same OUT rule applies to the Weekly Line-up Challenge's one injury swap.
        </div>
      `)}

      ${section('RUNS (SEASONS)','var(--text2)',runsHtml+`
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Each run has its own snake draft and standings. Your roster carries over but is re-drafted at the start of each run.
        </div>
      `)}

      ${section('DRAFT','var(--accent2)',`
        ${row('Format','Snake draft')}
        ${row('Rounds','10 rounds = 10 players')}
        ${row('Order','Randomized each run')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          The snake draft alternates direction each round. Round 1 goes 1→N, Round 2 goes N→1, and so on. Draft order is re-randomized at the start of every run.
        </div>
      `)}
    </div>`;
  document.body.appendChild(modal);
}

function findMyMatchup(mid, runId){
  const schedule=(leagueState.schedule||{})[runId]||[];
  const weekIdx=getCurrentWeekIndex(runId);
  if(weekIdx<0 || weekIdx>=schedule.length) return null;
  const week=schedule[weekIdx]||[];
  return week.find(m=>m.home===mid||m.away===mid)||null;
}

function getCurrentWeekIndex(runId){
  const run=RUNS.find(r=>r.id===runId); if(!run) return -1;
  const now=etWallNow();
  if(now<mondayOf(runStartDate(run))) return -1;
  return Math.round((mondayOf(now)-mondayOf(runStartDate(run)))/(7*864e5));
}

function renderLineupPreview(){
  const el=document.getElementById('lineup-preview-container');
  if(!el) return;
  const mid=getMyId();
  if(!mid){ el.innerHTML=''; return; }
  const roster=getMyRoster();
  if(!roster.length){
    el.innerHTML=`<div class="card"><div class="empty-state"><div class="icon">📋</div><div class="label">YOUR ROSTER IS EMPTY<br/>WAIT FOR THE DRAFT!</div></div></div>`;
    return;
  }
  const irPid=getIrSlot(mid);
  const active=(getMyActive().length ? getMyActive() : autoActiveFor(mid)).filter(p=>p!==irPid);
  // Always derive bench from roster minus active minus IR — never rely solely on
  // leagueState.inactive, which only stores explicitly-benched players and misses
  // anyone who was never explicitly set (e.g. default bench players).
  const inactive=roster.filter(p=>!active.includes(p) && p!==irPid);

  const rowHtml=(pid,slotType)=>{
    // slotType: 'active' | 'inactive' | 'ir'
    const p=getPlayer(pid); if(!p) return '';
    const fp=playerTotalFP(pid);
    const isLive=livePlayerStats[pid]?.live;
    const isActive=slotType==='active';
    const isOnIR=slotType==='ir';
    const port=playerPortraits[p.name];
    const portEl=`<img src="${port}" style="width:100%;height:100%;object-fit:cover;object-position:center top" onerror="this.style.display='none';this.nextSibling.style.display='flex'"/><div class="initials" style="display:none;color:${myProfile?.color||'#4a9eff'};font-size:7px">${initials(p.name)}</div>`;
    // Game info for today
    const gameInfo = getTodayGameInfo(p.team, p.id);
    // MOVE / HERE swap (mirrors the Rosters tab)
    const moverActive = lineupMovePid!=null ? active.includes(lineupMovePid) : false;
    const toggleBtn = isOnIR ? ''
      : isPlayerLocked(p) ? `<span style="font-family:var(--pixel);font-size:5px;color:var(--text3)">🔒 LOCKED</span>`
      : lineupMovePid==null ? `<button class="move-btn" onclick="lineupMovePid=${pid};renderLineupPreview()">MOVE</button>`
      : pid===lineupMovePid ? `<button class="move-btn cancel" onclick="lineupMovePid=null;renderLineupPreview()">CANCEL</button>`
      : isActive!==moverActive ? `<button class="move-btn here" onclick="swapActiveBench('${mid}',${lineupMovePid},${pid})">HERE</button>` : '';
    return `
    <div class="player-row${pid===lineupMovePid?' moving':''}"${isOnIR?` style="background:rgba(128,90,213,0.06)"`:''}>
      <div class="player-portrait" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${portEl}</div>
      <div class="player-info">
        <div class="player-name" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${p.name}${injuryBadgeHtml(p.name)}${isLive?' <span class="live-badge" style="font-size:4px;padding:1px 4px">LIVE</span>':''}</div>
        <div class="player-meta">${p.pos} · ${p.team}${gameInfo?` · ${gameInfo}`:''}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
        ${fpColsHtml(fp, playerGamesPlayed(pid))}
        ${toggleBtn}
      </div>
    </div>`;
  };

  // IR section always shows, with a placeholder when empty
  const irRow = `
    <div class="lineup-section">
      <div class="lineup-section-label" style="color:#805ad5">🏥 INJURY RESERVE (${irPid?1:0}/1)</div>
      ${irPid ? rowHtml(irPid,'ir') : `<div style="padding:8px 14px 12px;font-family:var(--pixel);font-size:5px;color:var(--text3);line-height:1.8">NO PLAYER ON IR · ONLY PLAYERS LISTED <span style="color:#e53e3e">OUT</span> CAN BE PLACED HERE</div>`}
    </div>`;

  const mover = lineupMovePid!=null ? getPlayer(lineupMovePid) : null;
  if(mover && !roster.includes(lineupMovePid)) lineupMovePid = null;
  const mvActive = mover ? active.includes(lineupMovePid) : false;
  const openMove = mover ? (mvActive ? (active.length>1?'MOVE TO BENCH':'') : (active.length<ACTIVE_SIZE?'MOVE TO ACTIVE':'')) : '';
  el.innerHTML=`
  ${mover && lineupMovePid!=null ? `<div class="move-banner"><span>MOVING <b>${playerShortName(mover.name)}</b> · TAP <b>HERE</b> ON ${mvActive?'A BENCH':'AN ACTIVE'} PLAYER TO SWAP</span>
    <span style="display:flex;gap:6px;flex-shrink:0">${openMove?`<button class="move-btn" onclick="const id=lineupMovePid;lineupMovePid=null;toggleActiveStatus('${mid}',id)">${openMove}</button>`:''}<button class="move-btn cancel" onclick="lineupMovePid=null;renderLineupPreview()">✕</button></span></div>` : ''}
  <div class="lineup-card">
    <div class="lineup-section">
      <div class="lineup-section-label active-label" style="display:flex;align-items:center;justify-content:space-between">
        <span>✅ ACTIVE <span class="count">(${active.length}/${ACTIVE_SIZE})</span></span>${fpColsHead('SEASON FP')}
      </div>
      ${active.map(pid=>rowHtml(pid,'active')).join('')}
    </div>
    ${inactive.length ? `
    <div class="lineup-section">
      <div class="lineup-section-label inactive-label">
        ❌ BENCH <span class="count">(${inactive.length})</span>
      </div>
      ${inactive.map(pid=>rowHtml(pid,'inactive')).join('')}
    </div>` : ''}
    ${irRow}
  </div>`;
}

function renderQuickStats(){
  fillMatchupResults();
  const el=document.getElementById('quick-stats-container');
  if(!el) return;
  const mid=getMyId();
  if(!mid){ el.innerHTML=''; return; }
  const run=getCurrentRun();
  const myFP=seasonFP(mid, run.id); // whole run so far (finished weeks + this week)
  // Week MVP: most FP earned FOR THIS TEAM this week (Active games only; counts
  // players since dropped, ignores points scored elsewhere or on the bench)
  const weekRows=teamWeekRows(mid).filter(r=>r.fp>0);
  const mvp=weekRows.length ? weekRows.reduce((a,b)=>b.fp>a.fp?b:a) : null;
  const topP=mvp ? mvp.p : null;

  // Compute standings rank
  const allMgrs=runManagers(currentRun);
  const runSchedule=(leagueState.schedule||{})[currentRun]||[];
  const mgrStats=allMgrs.map(m=>{
    let w=0,l=0;
    runSchedule.forEach(week=>week.forEach(mu=>{
      if(mu.home===m.id||mu.away===m.id){
        if(!mu.winner) return;
        if(mu.winner===m.id) w++; else if(mu.winner!=='tie') l++;
      }
    }));
    return {id:m.id, wins:w, losses:l, fp:managerFP(m.id)};
  });
  const rank=fantasyStandings(currentRun).findIndex(m=>String(m.id)===String(mid))+1;
  const total=allMgrs.length;
  const rankStr=rank>0?`${rank}/${total}`:'—';
  const myRecord=mgrStats.find(m=>m.id===mid);
  const record=myRecord?`${myRecord.wins}-${myRecord.losses}`:'0-0';

  el.innerHTML=`
  <div class="card" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">
    <div style="text-align:center;border-right:1px solid var(--border);padding-right:6px">
      <div style="font-family:var(--pixel);font-size:16px;color:var(--accent3)">${fpT(myFP)}</div>
      <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">${run.name.toUpperCase()} FP</div>
    </div>
    <div style="text-align:center;border-right:1px solid var(--border);padding:0 4px">
      <div style="font-family:var(--pixel);font-size:11px;color:var(--accent1)">${rankStr}</div>
      <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">STANDINGS</div>
    </div>
    <div style="text-align:center;padding-left:4px">
      <div onclick="${topP?pcardOnclick(topP.name):''}" style="cursor:pointer;font-family:var(--pixel);font-size:10px;color:var(--accent2)">${topP ? playerShortName(topP.name) : '—'}</div>
      <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">WEEK MVP · ${mvp?fpT(mvp.fp)+' FP':'—'}</div>
    </div>
  </div>`;
}

// ── FANTASY SCREEN ───────────────────────────────────────────────────────────
let currentFantasyTab = 'standings';

// refresh=true: a background redraw (new stats, someone else's save) of the tab you're already
// on. Keeps your filters, search and schedule week instead of starting the tab over.
function switchFantasyTab(tab, refresh=false){
  if(refresh && tab!==currentFantasyTab) refresh = false;
  currentFantasyTab = tab;
  if(!refresh){ fantasyHubOpen = false; }
  applyFantasyNav();
  document.querySelectorAll('.fantasy-sub-tab').forEach(t=>{
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  document.querySelectorAll('.fantasy-sub-pane').forEach(p=>{
    p.classList.toggle('active', p.id === 'fantasy-pane-'+tab);
  });
  if(tab==='standings'){
    renderFantasyRunContent(); // render immediately with cached data
    syncManagersToState().then(()=>renderFantasyRunContent()); // re-render with fresh data
  }
  else if(tab==='schedule'){ if(!refresh) scheduleWeekOffset=0; renderFantasySchedule(); }
  else if(tab==='roster') renderRostersScreen();
  else if(tab==='waivers'){
    if(refresh && document.getElementById('waiver-player-list')) renderWaiverPlayerList();   // just the list: dropdowns and search stay as they are
    else { resetWaiverFilters(); renderWaiversPane(); }
  }
  else if(tab==='draft') renderFantasyDraftPane();
}

function scheduleNavWeek(delta){
  const schedule=(leagueState.schedule||{})[currentRun]||[];
  const curIdx=getCurrentWeekIndex(currentRun);
  // If pre-season (curIdx < 0), treat display base as week 0 for nav purposes
  const baseIdx=curIdx<0?0:curIdx;
  const newOffset=scheduleWeekOffset+delta;
  const newIdx=baseIdx+newOffset;
  if(newIdx<0 || newIdx>=schedule.length) return;
  scheduleWeekOffset=newOffset;
  renderFantasySchedule();
}

// Runs open for selection. Add a run id here when its content is ready (Winter = 2).
const ENABLED_RUNS = [1];
// Run dropdown + "Week X of Y · ends …" progress bar
function renderRunBar(){
  const el=document.getElementById('run-bar'); if(!el) return;
  const run=RUNS.find(r=>r.id===currentRun); if(!run) return;
  const total=runWeekCount(run.id), cur=getCurrentWeekIndex(run.id);
  const now=etWallNow(), ended=now>runEndDate(run);
  const end=runEndDate(run).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  const startTxt=runStartDate(run).toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const left = cur<0 ? `STARTS ${startTxt.toUpperCase()}` : ended ? 'RUN COMPLETE' : `WEEK ${cur+1} OF ${total}`;
  const right = cur<0 ? `${total} WEEKS` : ended ? `ENDED ${end.toUpperCase()}` : `ENDS ${end.toUpperCase()}`;
  const pct = cur<0 ? 0 : ended ? 100 : Math.min(100, Math.round((now-mondayOf(runStartDate(run)))/(runEndDate(run)-mondayOf(runStartDate(run)))*100));
  el.style.setProperty('--run-color', run.color);
  el.innerHTML=`
    <select aria-label="Select run" onchange="switchRun(+this.value)">
      ${RUNS.map(r=>`<option value="${r.id}" ${r.id===currentRun?'selected':''} ${ENABLED_RUNS.includes(r.id)?'':'disabled'}>${r.name.toUpperCase()} RUN${ENABLED_RUNS.includes(r.id)?'':' · SOON'}</option>`).join('')}
    </select>
    <div class="run-progress">
      <div class="run-progress-text"><span style="color:var(--text1)">${left}</span><span>${right}</span></div>
      <div class="run-mm" title="${pct}% of the run">${runSegsHtml(total, cur, ended, now)}</div>
    </div>`;
}

// Mega Man-style energy bar: one segment per week, 7 pips (Mon–Sun) per segment.
function runSegsHtml(total, cur, ended, now){
  const dow = now.getDay() || 7;            // ET Mon=1 … Sun=7 (today counts as lit)
  let h='';
  for(let w=0; w<total; w++){
    const lit = ended || w<cur ? 7 : w===cur ? dow : 0;
    let pips='';
    for(let d=0; d<7; d++) pips += `<i class="${d<lit?'on':''}${!ended&&w===cur&&d===lit-1?' now':''}"></i>`;
    h += `<span class="mm-seg${w===cur&&!ended?' cur':''}${ended||w<cur?' done':''}">${pips}</span>`;
  }
  return h;
}

function switchRun(runId){
  if(!ENABLED_RUNS.includes(runId)) return;
  currentRun=runId;
  renderRunBar();
  if(currentFantasyTab==='standings'){
    renderFantasyRunContent();
    syncManagersToState().then(()=>renderFantasyRunContent());
  }
  else if(currentFantasyTab==='schedule') renderFantasySchedule();
}

function renderFantasyScreen(){
  renderRunBar();
  applyFantasyNav();
  if(fantasyNav()==='hub' && fantasyHubOpen){ renderFantasyHub(); return; }
  switchFantasyTab(currentFantasyTab, true);
}

// ── FANTASY NAVIGATION STYLES (test) ── chosen per browser on Profile.
// classic: today's text tabs · sticky: same tabs, pinned under the top bar while you scroll
// dock: big icon tabs, pinned · hub: a home screen of tiles; each opens a section with a back bar
const FANTASY_NAVS = [
  {id:'classic', name:'Classic', desc:'Today\'s tabs'},
  {id:'sticky',  name:'Sticky Tabs', desc:'Tabs stay pinned while you scroll'},
  {id:'dock',    name:'Icon Dock', desc:'Big icon buttons, pinned'},
  {id:'hub',     name:'Fantasy Hub', desc:'Tiles with your info; tap one to open it'},
];
const FANTASY_TAB_META = {standings:['🏆','STANDINGS'], schedule:['📅','SCHEDULE'], roster:['👥','ROSTERS'], waivers:['🔄','WAIVERS'], draft:['🎯','DRAFT']};
let fantasyHubOpen = false;
// Only Dave (commissioner) and Danny G (manager 2) see and use the test styles for now
const FNAV_TESTERS = ['2'];
function isFnavTester(){ return bbIsComm() || FNAV_TESTERS.includes(String(getMyId())); }
function fantasyNav(){ if(!isFnavTester()) return 'classic'; try{ return localStorage.getItem('nba-fnav') || 'classic'; }catch(e){ return 'classic'; } }
function setFantasyNav(id){
  try{ localStorage.setItem('nba-fnav', id); }catch(e){}
  renderFantasyNavPicker();
  toast(`Fantasy navigation: ${FANTASY_NAVS.find(n=>n.id===id)?.name}`);
  fantasyHubOpen = id==='hub';
  applyFantasyNav();
}
function renderFantasyNavPicker(){
  const el = document.getElementById('fnav-picker'); if(!el) return;
  const sec = document.getElementById('fnav-section'); if(sec) sec.hidden = !isFnavTester();
  if(!isFnavTester()) return;
  const cur = fantasyNav();
  el.innerHTML = FANTASY_NAVS.map(n=>`<button type="button" class="fnav-opt${n.id===cur?' on':''}" onclick="setFantasyNav('${n.id}')"><b>${n.name.toUpperCase()}</b><span>${n.desc}</span>${n.id===cur?'<i>✓ IN USE</i>':''}</button>`).join('')
    + `<button type="button" class="fnav-try" onclick="showScreen('fantasy')">TRY IT ON THE FANTASY PAGE ›</button>`;
}
function applyFantasyNav(){
  const mode = fantasyNav();
  document.body.dataset.fnav = mode;
  const tb = document.getElementById('top-bar'); if(tb) document.documentElement.style.setProperty('--topbar-h', tb.offsetHeight+'px');
  // icon labels for the dock
  document.querySelectorAll('.fantasy-sub-tab').forEach(t=>{
    const meta = FANTASY_TAB_META[t.dataset.tab]; if(!meta) return;
    t.innerHTML = mode==='dock' ? `<span class="fst-ic">${meta[0]}</span><span>${meta[1]}</span>` : meta[1];
  });
  const hub = document.getElementById('fantasy-hub'), back = document.getElementById('fantasy-backbar');
  const showHub = mode==='hub' && fantasyHubOpen;
  if(hub) hub.hidden = !showHub;
  if(back){ back.hidden = !(mode==='hub' && !fantasyHubOpen);
    const meta = FANTASY_TAB_META[currentFantasyTab]||['','']; back.innerHTML = `<button type="button" onclick="openFantasyHub()">‹ FANTASY HUB</button><span>${meta[0]} ${meta[1]}</span>`; }
  document.getElementById('fantasy-screen')?.classList.toggle('hub-open', showHub);
}
function openFantasyHub(){ fantasyHubOpen = true; renderFantasyScreen(); appScrollTop(); }
function renderFantasyHub(){
  const el = document.getElementById('fantasy-hub'); if(!el) return;
  applyFantasyNav();
  const mid = getMyId(), me = (leagueState?.managers||[]).find(m=>String(m.id)===String(mid));
  const inRun = mid && inFantasyRun(mid);
  const st = fantasyStandings(currentRun), rank = st.findIndex(x=>String(x.id)===String(mid))+1, rec = st.find(x=>String(x.id)===String(mid));
  const wk = getCurrentWeekIndex(currentRun), sched = (leagueState.schedule||{})[currentRun]||[];
  const mu = inRun ? (sched[wk]||[]).find(x=>String(x.home)===String(mid)||String(x.away)===String(mid)) : null;
  const oppId = mu ? (String(mu.home)===String(mid) ? mu.away : mu.home) : null;
  const opp = (leagueState.managers||[]).find(m=>String(m.id)===String(oppId));
  const myFp = mid ? managerFP(mid) : 0, oppFp = oppId ? managerFP(oppId) : 0;
  const used = mid ? waiverUsedThisWeek(mid) : 0;
  const nd = nextDraftAfter(currentRun) || DRAFT_WINDOWS.find(d=>d.run===currentRun);
  const when = nd ? new Date(nd.start).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/New_York'}).toUpperCase() : '';
  const act = mid ? ((leagueState.active||{})[mid]||[]).length : 0;
  const tile = (tab, big, sub, extra='') => `<button type="button" class="fhub-tile" onclick="switchFantasyTab('${tab}');appScrollTop()">
      <span class="fh-ic">${FANTASY_TAB_META[tab][0]}</span><span class="fh-t">${FANTASY_TAB_META[tab][1]}</span>
      <span class="fh-big">${big}</span><span class="fh-sub">${sub}</span>${extra}</button>`;
  el.innerHTML = `<div class="fhub">
    ${tile('standings', rank && inRun ? ordinal(rank) : '—', rec && inRun ? `${rec.wins}-${rec.losses}${rec.ties?'-'+rec.ties:''} · ${rec.fp.toFixed(0)} FP` : 'League table')}
    ${tile('schedule', `WEEK ${wk+1}`, mu ? `vs ${escHtmlBB(teamLabel(opp)||'?')} · ${myFp.toFixed(0)}–${oppFp.toFixed(0)}` : 'All match-ups')}
    ${tile('roster', inRun ? `${act}/${ACTIVE_SIZE}` : '—', inRun ? 'ACTIVE' : 'Every team\'s roster', inRun && lineupAlertText(mid) ? `<span class="fh-alert">${lineupAlertText(mid)}</span>` : '')}
    ${tile('waivers', inRun ? `${WAIVER_WEEKLY-used}/${WAIVER_WEEKLY}` : '—', inRun ? 'ADDS LEFT THIS WEEK' : 'Free agents', myScoutList().length ? `<span class="fh-note">🔭 ${myScoutList().length} SCOUTED</span>` : '')}
    ${tile('draft', nd ? when : '—', nd ? nd.label : 'Draft board')}
  </div>`;
}


let draftFilter = { availability:'available', team:'all', sort:'fp', rookie:false };
let draftSearchQuery = '';

// SHOW / SORT filter row for Draft and Waivers. Lives in its own container and is
// repainted by the list renderers, so the selected button is always highlighted.
// "Out" or an unrecognized injury status (shown as e.g. "INJUR"). Questionable,
// Doubtful, Day-To-Day and Probable players may still play, so they stay visible.
function isOutOrInjured(name){
  const i = injuryInfo(name);
  return !!i && (i.label==='OUT' || !['DOUBT','Q','DTD','PROB'].includes(i.label));
}

function filterRowHtml(kind){
  const f = kind==='draft' ? draftFilter : waiverFilter;
  const fv = kind==='draft' ? 'draftFilter' : 'waiverFilter';
  const list = kind==='draft' ? 'renderDraftPlayerList()' : 'renderWaiverPlayerList()';
  const btn=(label,active,set,col)=>{ const c = col || 'var(--accent1)';
    return `<button onclick="${fv}.${set};${list}" style="background:${active?c:'var(--bg3)'};color:${active?'#000':(col||'var(--text2)')};border:1px solid ${active?c:(col||'var(--border)')};border-radius:20px;padding:5px 10px;font-family:var(--pixel);font-size:5.5px;line-height:1;cursor:pointer;white-space:nowrap">${label}</button>`; };
  const avail = f.availability==='all' ? 'all' : 'available';
  const sort = f.sort==='alpha' ? 'alpha' : 'fp';
  return `
    <div class="frow-group">
    <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);flex-shrink:0">SHOW</span>
    ${btn('Available', avail==='available', "availability='available'")}
    ${btn('All Players', avail==='all', "availability='all'")}
    ${kind==='draft' ? btn('🌟 Rookies', !!f.rookie, 'rookie=!draftFilter.rookie') : ''}
    ${kind==='waiver' ? btn('Hide Out/Inj', !!f.hideOut, 'hideOut=!waiverFilter.hideOut', '#ff6b81') : ''}
    </div>
    <div class="frow-group sort">
    <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);flex-shrink:0">SORT</span>
    ${btn('⬆ FP', sort==='fp', "sort='fp'")}
    ${btn('A–Z', sort==='alpha', "sort='alpha'")}
    </div>`;
}
function refreshFilterRow(kind){
  const el = document.getElementById(kind+'-filter-row');
  if(el) el.innerHTML = filterRowHtml(kind);
}

function renderDraftPlayerList(){
  refreshFilterRow('draft');
  const el=document.getElementById('draft-player-list');
  if(!el) return;
  const now=new Date();
  const dw=DRAFT_WINDOWS.find(d=>d.run===currentRun);
  const draftStart=dw?new Date(dw.start):null;
  const draftEnd=dw?new Date(dw.end):null;
  const isDraftLive=dw && now>=draftStart && now<=draftEnd;
  const mid=getMyId();
  const allRostered=new Set(Object.values(leagueState.rosters||{}).flat());
  const query=draftSearchQuery.toLowerCase();

  let players=PLAYERS.filter(p=>{
    if(draftFilter.availability==='available' && allRostered.has(p.id)) return false;
    if(draftFilter.team!=='all' && p.team!==draftFilter.team) return false;
    if(draftFilter.rookie){
      // Rookies = BDL years_experience === 0, OR draft_year === 2026 if yearsExp unavailable
      const isRookiePlayer = p.yearsExp === 0 || (p.yearsExp === null && p.draftYear === 2026);
      if(!isRookiePlayer) return false;
    }
    if(query && !p.name.toLowerCase().includes(query) && !p.team.toLowerCase().includes(query) && !p.pos.toLowerCase().includes(query)) return false;
    return true;
  });

  if(draftFilter.sort==='fp'){
    players=[...players].sort((a,b)=>{
      const liveFP = id => playerTotalFP(id) || 0;
      const bScore = liveFP(b.id) || getPlayerProjFP(b);
      const aScore = liveFP(a.id) || getPlayerProjFP(a);
      return bScore - aScore;
    });
  } else {
    players=[...players].sort((a,b)=>a.name.localeCompare(b.name));
  }

  const canDraft=mid && getMyRoster().length<effectiveRosterSize(mid);

  el.innerHTML = !players.length
    ? `<div class="empty-state"><div class="icon">🔍</div><div class="label">NO PLAYERS FOUND</div></div>`
    : `<div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);margin:0 14px">
      ${players.map(p=>{
        const fp=playerTotalFP(p.id);
        const rostered=allRostered.has(p.id);
        const draftedBy = rostered ? (leagueState.managers||[]).find(m=>(leagueState.rosters?.[m.id]||[]).includes(p.id)) : null;
        const port=playerPortraits[p.name];
        const portEl=`<img src="${port}" style="width:100%;height:100%;object-fit:cover;object-position:center top" onerror="this.style.display='none';this.nextSibling.style.display='flex'"/><div class="initials" style="display:none;color:var(--text3);font-size:7px">${initials(p.name)}</div>`;
        const dbP=PLAYERS_DB.find(d=>d.n===p.name);
        const projFPVal = getPlayerProjFP(p);
        const projLabel = (dbP?.fpPG || BDL_STATS[p.name]?.fpPG) ? 'proj FP/G' : '~proj FP/G';
        // Rookie = BDL years_experience === 0, OR draft_year === 2026 if yearsExp unavailable
        const isRookie = p.yearsExp === 0 || (p.yearsExp === null && p.draftYear === 2026);
        const rookieBadge = isRookie ? `<span style="background:var(--accent3);color:#000;font-family:var(--pixel);font-size:4.5px;padding:1px 4px;border-radius:3px;margin-left:4px">ROOKIE</span>` : '';
        const inj = getInjuryStatus(p.name);
        const injBadge = injuryBadgeHtml(p.name);
        const projLine=`<div class="player-meta" style="color:var(--accent3)">${projFPVal} ${projLabel}</div>`;
        return `
        <div class="player-row" style="padding:8px 14px">
          <div class="player-portrait" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${portEl}</div>
          <div class="player-info">
            <div class="player-name" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${p.name}${rookieBadge}${injBadge}</div>
            <div class="player-meta">${p.pos} · ${p.team}</div>
            <div class="player-meta">${p.ppg.toFixed(1)} pts · ${p.rpg.toFixed(1)} reb · ${p.apg.toFixed(1)} ast</div>
            ${projLine}
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
            <div class="player-fp" style="font-size:10px">${fp>0?fpT(fp)+'<span class="fp-label">FP</span>':''}</div>
            ${rostered
              ? `<span style="font-family:var(--pixel);font-size:5px;color:var(--text3);text-align:right">DRAFTED${draftedBy?`<br/><span style="color:var(--accent2)">${teamLabel(draftedBy)}</span>`:''}</span>`
              : isDraftLive&&canDraft
                ? `<button class="btn btn-sm btn-primary" style="font-size:5px;padding:4px 8px;min-height:24px" onclick="confirmDraftPick(${JSON.stringify(mid)},${p.id})">DRAFT</button>`
                : ''}
          </div>
        </div>`;
      }).join('')}
    </div>`;
}

function renderFantasyDraftPane(){
  const el=document.getElementById('fantasy-draft-content');
  if(!el) return;
  const run=RUNS.find(r=>r.id===currentRun);
  const now=new Date();
  const dw=DRAFT_WINDOWS.find(d=>d.run===currentRun);
  const draftStart=dw?new Date(dw.start):new Date(run.start);
  const draftEnd=dw?new Date(dw.end):null;
  const isDraftLive=dw && now>=draftStart && now<=draftEnd;
  const isDraftPast=draftEnd && now>draftEnd;

  const teamDropdown=`<select onchange="draftFilter.team=this.value;renderDraftPlayerList()" style="background:var(--bg3);color:var(--text1);border:1px solid var(--border);border-radius:var(--radius);padding:5px 8px;font-family:var(--pixel);font-size:5.5px;cursor:pointer;flex:1;min-width:0">
    <option value="all" ${draftFilter.team==='all'?'selected':''}>All Teams</option>
    ${NBA_TEAMS_LIST.map(t=>`<option value="${t}" ${draftFilter.team===t?'selected':''}>${t} — ${NBA_TEAMS[t]||t}</option>`).join('')}
  </select>`;

  // Build draft order panel
  let draftOrderPanel = '';
  const draftRecord = dw ? (leagueState.drafts||{})[dw.run] : null;
  const isDraftComplete = draftRecord?.status === 'complete';
  if(isDraftComplete){
    draftOrderPanel = `<div style="background:rgba(0,255,136,.10);border:1px solid var(--accent1);border-radius:var(--radius);padding:12px 14px;margin-bottom:10px;text-align:center">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--accent1);margin-bottom:4px">✓ DRAFT COMPLETE</div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2)">All 10 rosters are set — good luck this season!</div>
    </div>`;
  } else if(isDraftLive || !isDraftPast){
    const runId = dw?.run;
    const managers = leagueState.managers||[];
    if(managers.length && runId){
      const orderedMgrs = getDraftOrder(runId); // uses shuffled order if live, signup order otherwise
      const draft = (leagueState.drafts||{})[runId];
      const currentPick = draft?.currentPick || 0;
      const n = orderedMgrs.length;
      // Show current round + a couple picks ahead
      const totalRounds = 15; // or use effectiveRosterSize
      const rows = [];
      for(let i=0;i<Math.min(totalRounds*n, currentPick+n+2);i++){
        const round=Math.floor(i/n);
        const posInRound=i%n;
        const idx=round%2===0?posInRound:(n-1-posInRound);
        const mgr=orderedMgrs[idx];
        const isPast=i<currentPick;
        const isCurrent=i===currentPick;
        const isNext=i===currentPick+1;
        if(isPast) continue; // skip already-made picks
        const bg=isCurrent?'var(--accent2)':isNext?'rgba(255,255,255,.07)':'transparent';
        const color=isCurrent?'#000':'var(--text1)';
        const label=isCurrent?'🎯 ON CLOCK':'';
        rows.push(`<div style="display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:6px;background:${bg}">
          <span style="font-family:var(--pixel);font-size:5px;color:${isCurrent?'#000':'var(--text3)'};min-width:28px">R${round+1}P${posInRound+1}</span>
          <span style="font-family:var(--pixel);font-size:6px;color:${color};flex:1">${mgr?teamLabel(mgr):'?'}</span>
          ${label?`<span style="font-family:var(--pixel);font-size:5px;color:#000">${label}</span>`:''}
        </div>`);
        if(rows.length>=n+2) break; // show full current round + 2 picks into next
      }
      if(rows.length){
        draftOrderPanel=`<div style="background:var(--bg2);border:1px solid var(--border);border-radius:var(--radius);padding:8px;margin-bottom:10px">
          <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:6px;letter-spacing:.05em">${isDraftLive?'🔴 DRAFT LIVE — ':'📋 '}PICK ORDER</div>
          ${rows.join('')}
        </div>`;
      }
    }
  }

  const draftBanner = !isDraftComplete && !isDraftLive && !isDraftPast
    ? `<div style="background:rgba(245,166,35,.12);border:1px solid var(--accent3);border-radius:var(--radius);padding:10px 12px;margin-bottom:10px;font-family:var(--pixel);font-size:6px;color:var(--accent3)">📋 DRAFT STARTS OCT 18 AT 8:30PM ET — Browse the player pool below</div>`
    : '';

  // Draft finished: show the draft board instead of the player picker
  if(isDraftComplete){ el.innerHTML = draftOverviewHtml(dw.run); return; }

  el.innerHTML=`
    <div style="padding:10px 14px 0">
      ${draftBanner}
      ${draftOrderPanel}
      <div id="draft-filter-row" style="display:flex;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap">${filterRowHtml('draft')}</div>
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px">
        <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);flex-shrink:0">NBA TEAM</span>
        ${teamDropdown}
      </div>
      <input type="text" id="draft-search" placeholder="Search players..."
        style="width:100%;box-sizing:border-box;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:10px 12px;font-family:var(--pixel);font-size:7px;color:var(--text1);outline:none;margin-bottom:8px;-webkit-appearance:none;appearance:none"
        oninput="draftSearchQuery=this.value;renderDraftPlayerList()"/>
    </div>
    <div id="draft-player-list"></div>`;

  renderDraftPlayerList();
}

// Every pick of a finished draft, round by round. Drafts from now on log each pick;
// the Fall draft predates that, so it's rebuilt from rosters (players stay in the
// order they were drafted). A drafted player who was later dropped can't be placed
// exactly, so he's shown in his team's last open pick(s), marked *.
function draftPicksFor(runId){
  const draft = (leagueState.drafts||{})[runId] || {};
  const order = (draft.order||[]).map(String);
  const n = order.length;
  if(!n) return {picks:[], estimated:false};
  if(Array.isArray(draft.picks) && draft.picks.length){
    return {picks: draft.picks.map(p=>({pick:p.pick, mid:String(p.mid), pid:p.pid})), estimated:false};
  }
  const rounds = Math.round((draft.currentPick||n*ROSTER_SIZE)/n);
  const seq = {}; let estimated = false;
  for(const mid of order){
    const log = (leagueState.waiverLog||{})[mid] || [];
    const added = new Set(log.filter(e=>e.type==='add').map(e=>String(e.pid)));
    const kept = ((leagueState.rosters||{})[mid]||[]).map(String).filter(id=>!added.has(id));
    const dropped = log.filter(e=>e.type==='drop' && !added.has(String(e.pid))).map(e=>String(e.pid));
    seq[mid] = [...kept.map(id=>({pid:id})), ...dropped.map(id=>({pid:id, est:true}))];
    if(dropped.length) estimated = true;
  }
  const picks = [];
  for(let i=0;i<rounds*n;i++){
    const r = Math.floor(i/n), pos = i%n, mid = order[r%2===0 ? pos : n-1-pos];
    const x = seq[mid][r]; if(!x) continue;
    picks.push({pick:i+1, mid, pid:x.pid, est:!!x.est});
  }
  return {picks, estimated};
}
function draftOverviewHtml(runId){
  const {picks, estimated} = draftPicksFor(runId);
  const n = ((leagueState.drafts||{})[runId]?.order||[]).length || 1;
  const mgr = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id));
  const me = String(getMyId());
  const byRound = {};
  picks.forEach(p=>{ (byRound[Math.ceil(p.pick/n)] ||= []).push(p); });
  const c = 'padding:7px 3px;font-family:var(--pixel);font-size:5.5px;text-align:left';
  return `<div style="padding:10px 14px 20px">
    <div style="background:rgba(0,255,136,.10);border:1px solid var(--accent1);border-radius:var(--radius);padding:10px 12px;margin-bottom:12px;text-align:center">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--accent1)">✓ DRAFT COMPLETE</div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);margin-top:4px">${(RUNS.find(r=>r.id===runId)?.name||'').toUpperCase()} RUN DRAFT BOARD</div>
    </div>
    ${Object.keys(byRound).sort((a,b)=>a-b).map(r=>`
      <div style="font-family:var(--pixel);font-size:7px;font-weight:bold;color:var(--accent3);margin:14px 0 6px;text-shadow:1px 1px 0 #000">ROUND ${r}</div>
      <div class="card" style="padding:0;overflow:hidden;margin:0"><table style="width:100%;border-collapse:collapse">
        <thead><tr style="background:var(--bg3);color:var(--text3)"><th style="${c};font-weight:normal;width:30px">PICK</th><th style="${c};font-weight:normal">FANTASY TEAM</th><th style="${c};font-weight:normal">PLAYER</th><th style="${c};font-weight:normal;white-space:nowrap">NBA TEAM</th></tr></thead>
        <tbody>${byRound[r].map(p=>{ const m = mgr(p.mid), pl = getPlayer(Number(p.pid)) || getPlayer(p.pid);
          return `<tr style="border-bottom:1px solid var(--border);${String(p.mid)===me?'background:rgba(74,158,255,.08)':''}">
            <td style="${c};color:var(--text3)">${p.pick}</td>
            <td style="${c};color:${m?.color||'var(--text1)'}">${m?teamLabel(m):'?'}</td>
            <td style="${c};color:var(--text1);cursor:pointer" onclick="${pl?pcardOnclick(pl.name):''}">${pl?pl.name:'#'+p.pid}${p.est?' <span style="color:#ffd93d">*</span>':''}</td>
            <td style="${c};color:var(--text2)">${pl?.team||''}</td></tr>`; }).join('')}</tbody></table></div>`).join('')}
    ${estimated?`<div style="font-family:var(--pixel);font-size:4.5px;line-height:1.9;color:var(--text3);margin-top:10px"><span style="color:#ffd93d">*</span> Later dropped. This draft happened before picks were recorded one by one, so a dropped player's exact pick isn't known — he's shown in that team's last pick(s), and that team's picks in between may be off by a round.</div>`:''}
  </div>`;
}

async function confirmDraftPick(mid, pid){
  // Client-side lock: prevent double-submit if button is clicked multiple times
  // while the async save is in flight
  if(draftPickInFlight){ toast('Pick in progress...'); return; }
  draftPickInFlight = true;

  try {
    const p=getPlayer(pid); if(!p){ draftPickInFlight=false; return; }
    const dw=DRAFT_WINDOWS.find(d=>d.run===currentRun);
    if(!dw){ draftPickInFlight=false; return; }
    const runId=dw.run;

    // Re-fetch fresh state from Supabase to avoid race conditions
    // (multiple users clicking DRAFT simultaneously would otherwise all read
    //  the same stale currentPick and each save currentPick+1, causing picks to overlap)
    await loadLeagueState();

    // Ensure draft record + shuffled order exist (uses freshly loaded state)
    const draft = ensureDraftRecord(runId);

    // Turn enforcement: verify it's actually this manager's turn
    const managers = getDraftOrder(runId);
    const pick = draft.currentPick || 0;
    const round = Math.floor(pick / managers.length);
    const posInRound = pick % managers.length;
    const idx = round % 2 === 0 ? posInRound : (managers.length - 1 - posInRound);
    const onClockId = managers[idx]?.id;
    if(onClockId != mid){  // loose equality: handles string/number mismatch
      const onClockName = teamLabel(managers[idx]) || 'someone else';
      toast(`Not your turn! ${onClockName} is on the clock.`);
      return;
    }

    const roster=(leagueState.rosters||{})[mid]||[];
    if(roster.length>=effectiveRosterSize(mid)){ toast('Roster full!'); return; }
    const allRostered=new Set(Object.values(leagueState.rosters||{}).flat());
    if(allRostered.has(pid)){ toast('Player already drafted'); return; }

    if(!leagueState.rosters) leagueState.rosters={};
    if(!leagueState.rosters[mid]) leagueState.rosters[mid]=[];
    leagueState.rosters[mid].push(pid);
    (draft.picks ||= []).push({pick:(draft.currentPick||0)+1, mid, pid, ts:new Date().toISOString()});
    draft.currentPick=(draft.currentPick||0)+1;

    await saveLeagueState();
    toast(`${p.name} DRAFTED! ✓`);
    renderFantasyDraftPane();
  } finally {
    draftPickInFlight = false;
  }
}

function renderFantasySchedule(){
  const el=document.getElementById('fantasy-schedule-content');
  if(!el) return;
  const labelEl=document.getElementById('schedule-week-label');
  const prevBtn=document.getElementById('schedule-prev-btn');
  const nextBtn=document.getElementById('schedule-next-btn');
  const managers=leagueState.managers||[];
  if(!managers.length){
    el.innerHTML=`<div class="empty-state" style="padding:48px 24px"><div class="icon">📅</div><div class="label">SCHEDULE GENERATES<br/>AFTER DRAFT</div></div>`;
    if(labelEl) labelEl.textContent='';
    return;
  }
  let schedule=(leagueState.schedule||{})[currentRun]||[];
  // Auto-generate schedule if draft is complete and schedule is missing
  if(!schedule.length && managers.length>=2){
    const dw = DRAFT_WINDOWS.find(d=>d.run===currentRun);
    const draftDone = dw && (leagueState.drafts||{})[dw.run]?.status==='complete';
    if(draftDone){
      // Generate and persist (async, but render immediately after)
      (async()=>{
        const sched={};
        for(const run of RUNS){ sched[run.id]=buildRoundRobinSchedule(managers.map(m=>m.id),run.id); }
        leagueState.schedule=sched;
        await saveLeagueState();
        renderFantasySchedule();
      })();
      el.innerHTML=`<div class="empty-state" style="padding:48px 24px"><div class="icon">⏳</div><div class="label">GENERATING SCHEDULE…</div></div>`;
      if(labelEl) labelEl.textContent='';
      return;
    }
    el.innerHTML=`<div class="empty-state" style="padding:48px 24px"><div class="icon">📅</div><div class="label">NO SCHEDULE YET</div></div>`;
    if(labelEl) labelEl.textContent='';
    return;
  }
  if(!schedule.length){
    el.innerHTML=`<div class="empty-state" style="padding:48px 24px"><div class="icon">📅</div><div class="label">NO SCHEDULE YET</div></div>`;
    if(labelEl) labelEl.textContent='';
    return;
  }
  const run=RUNS.find(r=>r.id===currentRun);
  const myId=getMyId();
  const getM=id=>managers.find(m=>m.id===id)||{id,display_name:'???',color:'#4a9eff'};
  const curWeekIdx=getCurrentWeekIndex(currentRun);
  const displayIdx=(curWeekIdx<0?0:curWeekIdx)+scheduleWeekOffset;
  const clampedIdx=Math.max(0,Math.min(displayIdx,schedule.length-1));
  if(clampedIdx!==displayIdx) scheduleWeekOffset=clampedIdx-(curWeekIdx<0?0:curWeekIdx);

  fillMatchupResults();

  const fmtDate=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});

  const wi=clampedIdx;
  const {mon:monDate, sun:sunDate}=runWeekRange(currentRun, wi);
  const isCurrent=wi===curWeekIdx;
  const isPast=wi<curWeekIdx;
  const week=schedule[wi]||[];

  // Update nav label
  if(labelEl){
    const weekLabel=isCurrent?'▶ THIS WEEK':isPast?'WEEK '+(wi+1)+' · FINAL':'WEEK '+(wi+1)+' · UPCOMING';
    labelEl.innerHTML=`<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">${weekLabel}</div><div style="font-family:var(--pixel);font-size:6.5px;color:var(--text1);margin-top:2px">${fmtDate(monDate)} – ${fmtDate(sunDate)}</div>`;
  }
  if(prevBtn) prevBtn.style.opacity=wi>0?'1':'0.3';
  if(nextBtn) nextBtn.style.opacity=wi<schedule.length-1?'1':'0.3';

  let html=`<div style="height:8px"></div><div class="hs"><div class="hs-title">WEEK ${wi+1} MATCH-UPS</div>
    <div class="hs-sub">${fmtDate(monDate).toUpperCase()} – ${fmtDate(sunDate).toUpperCase()}${isPast?' · FINAL':isCurrent?'':' · UPCOMING'}</div>
    ${scheduleRowsHtml(week, wi, isCurrent, isPast)}
    <div class="hs-foot">TAP A MATCH-UP FOR ITS BOX SCORE</div></div>`;
  el.innerHTML=html;
}

// One row per match-up (used by the Schedule tab and the Home "Current Match-ups")
// W-L(-T) in a run from finished match-ups (same count as the Standings tab)
function runRecord(mid, runId){
  let w=0,l=0,t=0;
  ((leagueState.schedule||{})[runId]||[]).forEach(week=>week.forEach(mu=>{
    if(!mu.winner || (mu.home!==mid && mu.away!==mid)) return;
    if(mu.winner===mid) w++; else if(mu.winner==='tie') t++; else l++;
  }));
  return `${w}-${l}${t?'-'+t:''}`;
}
function scheduleRowsHtml(week, wi, isCurrent, isPast, runId=currentRun){
  const managers=leagueState.managers||[];
  const myId=getMyId();
  const getM=id=>managers.find(m=>m.id===id)||{id,display_name:'???',color:'#4a9eff'};
  const rec=m=>`<span class="vs-rec">${runRecord(m.id, runId)}</span>`;
  const side=(m,r)=>`<div class="vs-side${r?' r':''}"><div class="vs-av">${r?rec(m):''}${rosterLink(m.id, avatarEl(m.display_name, m.color||'#4a9eff', 26, 8, m.icon||null, m.photo||null))}${r?'':rec(m)}</div><div class="vs-n">${rosterLink(m.id, teamLabel(m).toUpperCase())}</div></div>`;
  return week.map(matchup=>{
    const h=getM(matchup.home), a=getM(matchup.away);
    const isMine=matchup.home===myId||matchup.away===myId;
    let hS='—', aS='—', hWin=false, aWin=false;
    if(isPast||isCurrent){
      const hFP=isPast?(matchup.homeFP||0):managerFP(matchup.home), aFP=isPast?(matchup.awayFP||0):managerFP(matchup.away);
      hS=fpT(hFP); aS=fpT(aFP);
      if(isPast&&matchup.winner){ hWin=matchup.winner===matchup.home; aWin=matchup.winner===matchup.away; }
      else if(isCurrent){ hWin=hFP>aFP; aWin=aFP>hFP; }
    }
    return `<div class="vs-row${isMine?' me':''}" onclick="showMatchupDetail('${matchup.home}','${matchup.away}',${currentRun},${wi})">
      ${side(h,false)}
      <span class="vs-s${hWin?' w':''}">${hS}</span><span class="vs-v">VS</span><span class="vs-s${aWin?' w':''}">${aS}</span>
      ${side(a,true)}</div>`;
  }).join('');
}

// Home: this week's match-ups for the whole league, mine first
function renderHomeMatchups(){
  const el=document.getElementById('home-matchups-container'); if(!el) return;
  const run=getCurrentRun();
  const schedule=(leagueState?.schedule||{})[run.id]||[];
  const wi=getCurrentWeekIndex(run.id);
  if(!schedule.length || wi<0 || !schedule[wi]){ el.innerHTML=`<div class="card" style="margin:0 14px"><div style="padding:12px;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">SEASON STARTS ${fmtRunDate(run.start)}</div></div>`; return; }
  fillMatchupResults();
  const myId=getMyId();
  const week=[...schedule[wi]].sort((x,y)=>((y.home===myId||y.away===myId)?1:0)-((x.home===myId||x.away===myId)?1:0));
  const {mon,sun}=runWeekRange(run.id, wi);
  const fmt=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  el.innerHTML=`<div class="hs"><div class="hs-title">WEEK ${wi+1} MATCH-UPS</div>
    <div class="hs-sub">${fmt(mon).toUpperCase()} – ${fmt(sun).toUpperCase()}${typeof liveGamesActive!=='undefined'&&liveGamesActive?' · <span class="live-badge" style="font-size:4px;padding:1px 4px">LIVE</span>':''}</div>
    ${scheduleRowsHtml(week, wi, true, false, run.id)}
    <div class="hs-foot">TAP A MATCH-UP FOR ITS BOX SCORE</div></div>`;
}

function renderFantasyRunContent(){
  const el=document.getElementById('fantasy-run-content');
  if(!el) return;
  const run=RUNS.find(r=>r.id===currentRun);
  const managers=leagueState.managers||[];
  if(!managers.length){
    // Show loading spinner — syncManagersToState() will re-render once data arrives
    el.innerHTML=`<div class="empty-state" style="padding:48px 24px"><div class="icon" style="animation:spin 1s linear infinite;display:inline-block">⏳</div><div class="label" style="margin-top:8px">LOADING...</div></div>`;
    return;
  }

  // Pre-draft: no schedule yet — show enrolled teams waiting for the draft
  const hasDraftHappened = Object.keys(leagueState.rosters||{}).some(id=>(leagueState.rosters[id]||[]).length>0);
  const draftWindow = DRAFT_WINDOWS.find(d=>d.run===currentRun);
  const now = new Date();
  const draftStart = draftWindow ? new Date(draftWindow.start) : null;
  const draftEnd = draftWindow ? new Date(draftWindow.end) : null;
  const draftIsToday = draftStart && etDateStr(draftStart) === etDateStr(now);
  const draftIsComing = draftStart && now < draftStart;
  const draftIsLive = draftStart && draftEnd && now >= draftStart && now <= draftEnd;
  if(!hasDraftHappened){
    const myId=getMyId();
    el.innerHTML=`
    <div style="padding:0 14px">
      <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);padding:12px 0 6px">
        ${run.name.toUpperCase()} RUN · ${fmtRunDate(run.start)} – ${fmtRunDate(run.end)}
      </div>
    </div>
    <div class="card" style="padding:0;overflow:hidden">
      <table class="standings-table" style="width:100%">
        <thead><tr>
          <th style="width:24px">#</th>
          <th>TEAM</th>
          <th style="text-align:right;color:var(--text3)">DRAFT PENDING</th>
        </tr></thead>
        <tbody>
          ${managers.map((m,i)=>`
          <tr class="${m.id===myId?'me':''}">
            <td class="rank">${i+1}</td>
            <td>
              <div style="display:flex;align-items:center;gap:8px">
                ${userAvatar(m,24,8)}
                <div>
                  <div class="team-name">${userLink(m.id,teamLabel(m))}</div>
                  ${m.id===myId?'<div style="font-family:var(--pixel);font-size:5px;color:var(--text3)">YOU</div>':''}
                </div>
              </div>
            </td>
            <td style="text-align:right;font-family:var(--pixel);font-size:5px;color:var(--text3)">—</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div style="padding:16px 14px;text-align:center;font-family:var(--pixel);font-size:5.5px;color:var(--accent3)">
      ${draftIsLive ? `🔴 DRAFT IS LIVE — GO TO THE DRAFT TAB` : draftIsToday ? `🏀 DRAFT TONIGHT AT 8:30 PM ET` : draftIsComing ? `DRAFT STARTS ${fmtRunDate(draftStart.toISOString().slice(0,10))} AT 8:30 PM ET` : `SEASON STARTS ${fmtRunDate(run.start)}`}
    </div>`;
    return;
  }

  // Build standings for this run
  fillMatchupResults();
  const standings=runManagers(currentRun).map(m=>{
    const schedule=(leagueState.schedule||{})[currentRun]||[];
    let wins=0,losses=0,ties=0;
    schedule.forEach(week=>week.forEach(matchup=>{
      if(!matchup.winner) return;
      if(matchup.home===m.id||matchup.away===m.id){
        if(matchup.winner===m.id) wins++;
        else if(matchup.winner==='tie') ties++;
        else losses++;
      }
    }));
    return {m, fp:seasonFP(m.id, currentRun), wins, losses, ties, record:`${wins}-${losses}${ties?'-'+ties:''}`};
  }).sort((a,b)=> standingsSort==='fp'
      ? (b.fp-a.fp) || (b.wins-a.wins)
      : (b.wins-a.wins) || (a.losses-b.losses) || (b.fp-a.fp));

  const myId=getMyId();
  const wi=getCurrentWeekIndex(currentRun), nW=((leagueState.schedule||{})[currentRun]||[]).length;
  const ord=i=>['1ST','2ND','3RD'][i]||(i+1)+'TH';
  const sortH=(k,label,align)=>`<span class="hs-sort${standingsSort===k?' on':''}" style="text-align:${align}" onclick="standingsSort='${k}';renderFantasyRunContent()">${label}${standingsSort===k?' ▼':''}</span>`;
  el.innerHTML=`<div style="height:10px"></div>
  <div class="hs">
    <div class="hs-title">${run.name.toUpperCase()} RUN STANDINGS</div>
    <div class="hs-sub">${fmtRunDate(run.start).toUpperCase()} – ${fmtRunDate(run.end).toUpperCase()}${wi>=0&&wi<nW?` · WEEK ${wi+1} OF ${nW}`:''}</div>
    <div class="hs-head"><span>RANK</span><span>TEAM</span><span></span>${sortH('wl','W-L','center')}${sortH('fp','FP','right')}</div>
    ${standings.map((s,i)=>`<div class="hs-row${i===0?' first':''}${s.m.id===myId?' me':''}" onclick="showUserProfile('${s.m.id}')">
      <span class="rk">${ord(i)}</span>
      <span class="av">${avatarEl(s.m.display_name, s.m.color||'#4a9eff', 24, 8, s.m.icon||null, s.m.photo||null)}</span>
      <span class="nm">${teamLabel(s.m).toUpperCase()}</span>
      <span class="wl">${s.record||'0-0'}</span>
      <span class="sc">${fpT(s.fp)}</span></div>`).join('')}
    <div class="hs-foot">TAP W-L OR FP TO SORT · TAP A TEAM FOR ITS PROFILE</div>
  </div>`;
}
let standingsSort = 'wl';

function renderWeekMatchups(runId){
  const mid=getMyId();
  const schedule=(leagueState.schedule||{})[runId]||[];
  const weekIdx=getCurrentWeekIndex(runId);
  if(weekIdx<0 || weekIdx>=schedule.length) return '<div style="padding:0 14px;font-family:var(--pixel);font-size:6px;color:var(--text3)">SCHEDULE NOT YET GENERATED</div>';
  const week=schedule[weekIdx]||[];
  const managers=leagueState.managers||[];
  const getM=id=>managers.find(m=>m.id===id)||{id,display_name:'?',color:'#4a9eff'};
  return week.map(matchup=>{
    const h=getM(matchup.home), a=getM(matchup.away);
    const hFP=managerFP(matchup.home), aFP=managerFP(matchup.away);
    const isMine=matchup.home===mid||matchup.away===mid;
    return `
    <div class="matchup-card" onclick="showMatchupDetail('${matchup.home}','${matchup.away}',${runId},${weekIdx})" style="cursor:pointer;${isMine?'border-color:var(--accent1)':''}">
      <div class="matchup-body" style="padding:10px">
        <div class="matchup-team">
          <span class="fp" style="font-size:14px;${hFP>aFP?'color:var(--accent2)':''}">${fpT(hFP)}</span>
          <div class="name" style="color:${h.color}">${rosterLink(h.id,teamLabel(h))}</div>
        </div>
        <div class="matchup-vs" style="font-size:7px">VS</div>
        <div class="matchup-team">
          <span class="fp" style="font-size:14px;${aFP>hFP?'color:var(--accent2)':''}">${fpT(aFP)}</span>
          <div class="name" style="color:${a.color}">${rosterLink(a.id,teamLabel(a))}</div>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ── ROSTER SCREEN ────────────────────────────────────────────────────────────
let rostersViewId = null; // which manager's roster to show
let rostersDropMode = false; // true = drop mode active (per-row Drop buttons visible)
let rostersMovePid = null;
let lineupMovePid = null;     // same MOVE / HERE flow on the Home "My Lineup" card    // ESPN-style MOVE: the player being moved (others show HERE to swap)

function renderRostersScreen(){
  const managers=runManagers(currentRun);
  const myId=getMyId();
  // Default to my own roster (or the first team, for someone not in this run)
  if(!rostersViewId || !managers.find(m=>m.id===rostersViewId)){
    rostersViewId=(managers.find(m=>m.id===myId)?myId:null)||managers[0]?.id||null;
  }
  const tabsEl=document.getElementById('rosters-manager-tabs');
  const contentEl=document.getElementById('rosters-content');
  if(!tabsEl||!contentEl) return;

  // Manager tab pills
  if(!managers.length){
    tabsEl.innerHTML='';
    contentEl.innerHTML=`<div class="empty-state" style="padding:48px 24px"><div class="icon">📋</div><div class="label">DRAFT HASN'T HAPPENED YET</div></div>`;
    return;
  }
  // Show team names — own team pinned first, then others; with left/right scroll arrows
  const tabsContainerId='rosters-tabs-scroll-'+Math.random().toString(36).slice(2,7);
  const myMgr=managers.find(m=>m.id===myId);
  const otherMgrs=managers.filter(m=>m.id!==myId);
  const orderedMgrs=myMgr?[myMgr,...otherMgrs]:managers;
  const tabsHtml=orderedMgrs.map(m=>{
    const isActive=m.id===rostersViewId;
    const isMe=m.id===myId;
    const label=(m.team_name||m.display_name)+(isMe?' ★':'');
    return `<button onclick="rostersViewId=${JSON.stringify(m.id)};rostersDropMode=false;rostersMovePid=null;renderRostersScreen()" style="flex-shrink:0;background:${isActive?'var(--accent1)':'var(--bg3)'};color:${isActive?'#000':'var(--text2)'};border:1px solid ${isActive?'var(--accent1)':'var(--border)'};border-radius:20px;padding:5px 12px;font-family:var(--pixel);font-size:5.5px;cursor:pointer;white-space:nowrap">${label}</button>`;
  }).join('');
  tabsEl.innerHTML=`
    <button onclick="(function(){var s=document.getElementById('${tabsContainerId}');s.scrollBy({left:-120,behavior:'smooth'})})()" style="flex-shrink:0;background:var(--bg3);border:1px solid var(--border);border-radius:50%;width:24px;height:24px;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;color:var(--text2)">‹</button>
    <div id="${tabsContainerId}" style="display:flex;gap:6px;overflow-x:auto;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;flex:1">${tabsHtml}</div>
    <button onclick="(function(){var s=document.getElementById('${tabsContainerId}');s.scrollBy({left:120,behavior:'smooth'})})()" style="flex-shrink:0;background:var(--bg3);border:1px solid var(--border);border-radius:50%;width:24px;height:24px;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;color:var(--text2)">›</button>
  `;

  const viewManager=managers.find(m=>m.id===rostersViewId);
  if(!viewManager){ contentEl.innerHTML=''; return; }
  const isMyRoster=rostersViewId===myId;
  const roster=(leagueState.rosters||{})[rostersViewId]||[];
  let active=isMyRoster?(getMyActive().length?getMyActive():autoActiveFor(rostersViewId))
    :((leagueState.active||{})[rostersViewId]||autoActiveFor(rostersViewId));
  // Day-by-day: my roster can view past days (what counted) and plan future days
  const todayD = todayYmd(), weekDays = weekDaysYmd();
  const viewDay = (isMyRoster && rostersDay && weekDays.includes(rostersDay)) ? rostersDay : todayD;
  const isFutureDay = viewDay > todayD, isPastDay = viewDay < todayD;
  if(isFutureDay) active = plannedLineup(rostersViewId, viewDay);
  else if(isPastDay) active = activeLineupOnDate(rostersViewId, viewDay).map(x=>isNaN(x)?x:Number(x));
  if(!isFutureDay && rostersMovePid!=null && isPastDay) rostersMovePid = null;
  // FP columns: this week's FP for this team (Active games) or Fall Run total; AVG = season FP/game
  const ws = currentWeekStart(), we = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate()+6);
  const weekFp = {}; if(rostersFpMode==='week') teamRowsForRange(rostersViewId, ymd(ws), ymd(we), true).forEach(r=>{ weekFp[String(r.p.id)] = r.fp; });
  // DAY: what each player scored on the day being viewed (bench players too, so you can see what you left out)
  const dayFp = {}; if(rostersFpMode==='day'){
    const seen = new Set();
    for(const e of Object.values(leagueState.playerStats||{})){ if(String(e.date)!==viewDay) continue; const k=e.pid+'_'+e.date; if(seen.has(k)) continue; seen.add(k); dayFp[String(e.pid)] = +(((dayFp[String(e.pid)]||0) + (e.fp||0)).toFixed(1)); }
    if(viewDay===todayD) for(const pid of roster){ const lv = livePlayerStats[pid]; if(lv && !liveAlreadySaved(pid, lv)) dayFp[String(pid)] = +(((dayFp[String(pid)]||0) + (+lv.fp||0)).toFixed(1)); }
  }
  const modeFp = pid => rostersFpMode==='day' ? (dayFp[String(pid)]||0) : rostersFpMode==='week' ? (weekFp[String(pid)]||0) : playerTotalFP(pid);
  const fpCells = pid => { const gp = playerGamesPlayed(pid), tot = playerTotalFP(pid), avg = gp ? tot/gp : null;
    return rostersFpMode==='day' && dayFp[String(pid)]===undefined ? `<div class="fpc"><span class="fpc-tot zero">—</span><span class="fpc-avg">${avg==null?'—':(+avg).toFixed(1)}</span></div>` : fpColsPairHtml(modeFp(pid), avg); };
  const topFP=roster.length?Math.max(...roster.map(id=>playerTotalFP(id))):0;

  if(!roster.length){
    contentEl.innerHTML=`<div class="empty-state" style="padding:32px 24px"><div class="icon">📋</div><div class="label">NO PLAYERS YET</div></div>`;
    return;
  }

  const irPid = getIrSlot(rostersViewId);
  const rowHtml=(pid)=>{
    const p=getPlayer(pid); if(!p) return '';
    const fp=playerTotalFP(pid);
    const isOnIR = pid === irPid;
    const isActive=!isOnIR && active.includes(pid);
    // Only lock the top scorer if they actually have FP > 0 (prevent everyone being locked at 0)
    const isLocked=topFP>0 && fp>=topFP && roster.length>1 && !isOnIR;
    const inj = getInjuryStatus(p.name);
    const port=playerPortraits[p.name];
    const portEl=`<img src="${port}" style="width:100%;height:100%;object-fit:cover;object-position:center top" onerror="this.style.display='none';this.nextSibling.style.display='flex'"/><div class="initials" style="display:none;color:${viewManager?.color||'#4a9eff'};font-size:7px">${initials(p.name)}</div>`;
    const injBadge = injuryBadgeHtml(p.name);
    const irBadge = isOnIR ? `<span style="background:#805ad5;color:#fff;font-family:var(--pixel);font-size:4.5px;padding:1px 4px;border-radius:3px;margin-left:4px">IR</span>` : '';
    const statusLabel = isOnIR
      ? '<span style="color:#805ad5">■ INJURY RESERVE</span>'
      : isActive ? '<span style="color:var(--accent2)">● ACTIVE</span>' : '<span style="color:var(--accent4)">● BENCH</span>';
    const gameInfo = viewDay===todayD ? getTodayGameInfo(p.team, p.id) : dayGameInfo(p.team, viewDay);
    // Determine which action buttons to show
    let actionBtns = '';
    if(isMyRoster && isPastDay){
      actionBtns = '';
    } else if(isMyRoster && isFutureDay){
      // Planning a future day: no game locks yet; IR/drops happen on today's view
      const mover = rostersMovePid!=null ? getPlayer(rostersMovePid) : null;
      const moverActive = mover ? active.includes(rostersMovePid) : false;
      if(isOnIR) actionBtns = '';
      else if(mover) actionBtns = pid===rostersMovePid
        ? `<button class="btn btn-sm move-btn cancel" onclick="rostersMovePid=null;renderRostersScreen()">CANCEL</button>`
        : (isActive!==moverActive ? `<button class="btn btn-sm move-btn here" onclick="planSwap('${rostersViewId}','${viewDay}',${rostersMovePid},${pid})">HERE</button>` : '');
      else actionBtns = `<button class="move-btn rc-mv" aria-label="Move ${p.name.replace(/"/g,'&quot;')}" onclick="rostersMovePid=${pid};renderRostersScreen()">⇅</button>`;
    } else if(isMyRoster){
      if(rostersDropMode){
        // Drop mode: show Drop button only on eligible (non-IR, non-locked) players
        if(isOnIR){
          actionBtns = ''; // can't drop IR player directly
        } else if(isLocked){
          actionBtns = '<span style="font-family:var(--pixel);font-size:4.5px;color:var(--text3)">🔒 TOP</span>';
        } else {
          actionBtns = `<button class="btn btn-sm" style="font-size:5px;padding:4px 8px;min-height:24px;background:rgba(255,217,61,0.15);border:1px solid #ffd93d;color:#ffd93d;border-radius:8px" onclick="confirmDrop('${rostersViewId}',${pid})">Drop</button>`;
        }
      } else {
        // Normal mode: Bench/Activate + IR buttons
        // Only show → IR button for OUT status (not DTD)
        const isOut = !!injuryInfo(p.name)?.isOut;
        const mover = rostersMovePid!=null ? getPlayer(rostersMovePid) : null;
        const moverActive = mover ? active.includes(rostersMovePid) : false;
        if(isOnIR){
          actionBtns = rostersMovePid!=null ? '' : `<button class="btn btn-sm btn-secondary" style="font-size:5px;padding:4px 6px;min-height:24px" onclick="removeFromIR('${rostersViewId}',${pid})">REMOVE IR</button>`;
        } else if(isPlayerLocked(p)){
          actionBtns = `<span style="font-family:var(--pixel);font-size:5px;color:var(--text3)">🔒 LOCKED</span>`;
        } else if(mover){
          // Move in progress: the mover gets CANCEL; players on the other side get HERE (swap)
          actionBtns = pid===rostersMovePid
            ? `<button class="btn btn-sm move-btn cancel" onclick="rostersMovePid=null;renderRostersScreen()">CANCEL</button>`
            : (isActive!==moverActive ? `<button class="btn btn-sm move-btn here" onclick="swapActiveBench('${rostersViewId}',${rostersMovePid},${pid})">HERE</button>` : '');
        } else {
          actionBtns = `<button class="move-btn rc-mv" aria-label="Move ${p.name.replace(/"/g,'&quot;')}" onclick="rostersMovePid=${pid};renderRostersScreen()">⇅</button>
             ${isOut&&irPid&&String(irPid)!==String(pid)?`<button class="btn btn-sm btn-secondary" style="font-size:5px;padding:4px 6px;min-height:24px;background:rgba(128,90,213,0.15);border-color:#805ad5;color:#805ad5" onclick="executeIrSwap('${rostersViewId}',${irPid},${pid})">⇄ IR</button>`:''}
             ${isOut&&!irPid?`<button class="btn btn-sm btn-secondary" style="font-size:5px;padding:4px 6px;min-height:24px;background:rgba(128,90,213,0.15);border-color:#805ad5;color:#805ad5" onclick="putOnIR('${rostersViewId}',${pid})">→ IR</button>`:''}`;
        }
      }
    }
    // Live tonight: LED score pill + tonight's FP under the total
    const tg = viewDay===todayD ? todayGamesCache[(p.team||'').toUpperCase()] : null;
    const lv = livePlayerStats[pid];
    const isLiveNow = !!(tg && tg.isLive && tg.myScore!=null);
    const liveFp = isLiveNow && lv && lv.live ? (+lv.fp||0) : null;
    const gp = playerGamesPlayed(pid), tot = playerTotalFP(pid), avg = gp ? tot/gp : null;
    const big = modeFp(pid);
    const line2 = isLiveNow
      ? `<div class="rc-led">${p.team} ${tg.myScore}-${tg.oppScore} ${tg.opponent}${tg.period?` · Q${tg.period}`:''}</div>`
      : `<div class="rc-meta">${p.pos} · ${p.team}${gameInfo?` · ${gameInfo}`:''}</div>`;
    return `
    <div class="rc${isActive?'':isOnIR?' ir':' bench'}${isLiveNow?' live':''}${isMyRoster&&rostersMovePid===pid?' moving':''}${rostersDropMode&&isMyRoster&&!isLocked&&!isOnIR?' dropping':''}">
      <div class="rc-pt" onclick="${pcardOnclick(p.name)}">${portEl}</div>
      <div class="rc-info">
        <div class="rc-nm" onclick="${pcardOnclick(p.name)}">${p.name} ${isLocked&&isMyRoster?'🔒':''}${injBadge}${irBadge}</div>
        ${line2}
      </div>
      <div class="rc-fp"><b class="${big>0?'':'z'}">${rostersFpMode==='day' && dayFp[String(pid)]===undefined ? '—' : `${fpT(big)}<small> FP</small>`}</b><i>${liveFp!=null?`<span class="lv">+${fpT(liveFp)} LIVE</span>`:`${avg==null?'—':avg.toFixed(1)+' FP/G'}`}</i></div>
      ${actionBtns ? `<div class="rc-act">${actionBtns}</div>` : '<div class="rc-act"></div>'}
    </div>`;
  };

  const nonIrCount = roster.filter(id=>id!==irPid).length;
  // Header Drop button: only show on own roster
  const dropBtn = (isMyRoster && viewDay===todayD)
    ? rostersDropMode
      ? `<button onclick="rostersDropMode=false;renderRostersScreen()" style="margin-left:auto;background:#ffd93d;color:#000;border:1px solid #ffd93d;border-radius:12px;padding:4px 10px;font-family:var(--pixel);font-size:5px;cursor:pointer">✕ CANCEL</button>`
      : `<button onclick="rostersDropMode=true;renderRostersScreen()" style="margin-left:auto;background:rgba(255,217,61,0.12);border:1px solid #ffd93d;color:#ffd93d;border-radius:12px;padding:4px 10px;font-family:var(--pixel);font-size:5px;cursor:pointer">DROP</button>`
    : '';
  contentEl.innerHTML=`
    <div style="padding:8px 29px 4px 14px;font-family:var(--pixel);font-size:6px;color:var(--text3);display:flex;align-items:center;gap:8px">
      <span>${teamLabel(viewManager).toUpperCase()} · ${nonIrCount}/${ROSTER_SIZE} PLAYERS${irPid?` · <span style="color:#805ad5">1 ON IR</span>`:''}  · ${active.length} ACTIVE</span>
      ${dropBtn}
    </div>
    ${isMyRoster ? dayStripHtml(rostersViewId, weekDays, viewDay, todayD) : ''}
    ${rostersDropMode&&isMyRoster ? `<div style="padding:4px 14px 6px;font-family:var(--pixel);font-size:5.5px;color:#ffd93d">⚠ SELECT A PLAYER TO DROP FROM YOUR ROSTER</div>` : ''}
    ${(()=>{ const sug = isMyRoster && !isFutureDay && !isPastDay && !rostersDropMode ? irSuggestion(rostersViewId) : null;
      return sug ? `<div class="ir-tip">⚠ <b>${escHtmlBB(playerShortName(sug.name))}</b> IS OUT AND YOUR IR SPOT IS OPEN. TAP <b>→ IR</b> ON HIS ROW, THEN PICK UP A PLAYER IN <span onclick="switchFantasyTab('waivers')">WAIVERS ›</span></div>` : ''; })()}
    ${(()=>{
      if(!isMyRoster || rostersMovePid==null || !getPlayer(rostersMovePid)) return '';
      if(isFutureDay){
        const mp = getPlayer(rostersMovePid), mpActive = active.includes(rostersMovePid);
        const open = mpActive ? (active.length>1 ? 'MOVE TO BENCH' : '') : (active.length<ACTIVE_SIZE ? 'MOVE TO ACTIVE' : '');
        return `<div class="move-banner"><span>${dayLabel(viewDay)} · MOVING <b>${playerShortName(mp.name)}</b> · TAP <b>HERE</b> ON ${mpActive?'A BENCH':'AN ACTIVE'} PLAYER</span>
          <span style="display:flex;gap:6px;flex-shrink:0">${open?`<button class="move-btn" onclick="planToggle('${rostersViewId}','${viewDay}',${rostersMovePid})">${open}</button>`:''}<button class="move-btn cancel" onclick="rostersMovePid=null;renderRostersScreen()">✕</button></span></div>`;
      }
      const mp = getPlayer(rostersMovePid), mpActive = active.includes(rostersMovePid);
      // Open slot moves (no swap needed): bench → active when there's room; active → bench if 2+ active
      const open = mpActive ? (active.length>1 ? 'MOVE TO BENCH' : '') : (active.length<ACTIVE_SIZE ? 'MOVE TO ACTIVE' : '');
      return `<div class="move-banner"><span>MOVING <b>${playerShortName(mp.name)}</b> · TAP <b>HERE</b> ON ${mpActive?'A BENCH':'AN ACTIVE'} PLAYER TO SWAP</span>
        <span style="display:flex;gap:6px;flex-shrink:0">${open?`<button class="move-btn" onclick="const id=rostersMovePid;rostersMovePid=null;toggleActiveStatus('${rostersViewId}',id)">${open}</button>`:''}<button class="move-btn cancel" onclick="rostersMovePid=null;renderRostersScreen()">✕</button></span></div>`;
    })()}
    <div class="rc-wrap">
      ${(()=>{
        // Order: Active → Bench → IR
        const activePids = roster.filter(id => id !== irPid && active.includes(id));
        const benchPids  = roster.filter(id => id !== irPid && !active.includes(id));
        const irPids     = irPid && roster.includes(irPid) ? [irPid] : [];
        const sections = [];
        if(activePids.length){
          const tb = (m,l) => `<button class="fpt${rostersFpMode===m?' on':''}" onclick="setRostersFpMode('${m}')">${l}</button>`;
          sections.push(`<div class="rc-sec act"><span>ACTIVE ${activePids.length}</span><span class="fpt-wrap">${tb('day','DAY')}${tb('week','WEEK')}${tb('fall','FALL')}</span></div>`);
          sections.push(...activePids.map(rowHtml));
        }
        if(benchPids.length){
          sections.push(`<div class="rc-sec bn"><span>BENCH</span></div>`);
          sections.push(...benchPids.map(rowHtml));
        }
        // IR section always shows, with a placeholder when empty
        sections.push(`<div class="rc-sec ir"><span>INJURY RESERVE (${irPids.length}/1)</span></div>`);
        if(irPids.length) sections.push(...irPids.map(rowHtml));
        else sections.push(`<div style="padding:8px 14px 12px;font-family:var(--pixel);font-size:5px;color:var(--text3);line-height:1.8">NO PLAYER ON IR · ONLY PLAYERS LISTED <span style="color:#e53e3e">OUT</span> CAN BE PLACED HERE</div>`);
        return sections.join('');
      })()}
    </div>`;
}

let rostersDay = null; // YYYYMMDD being viewed on my roster (null = today)
function dayStripHtml(mid, days, viewDay, todayD){
  const btns = days.map(d=>{
    const past = d < todayD, isToday = d === todayD;
    const conf = !past && !isToday ? planConfirmed(mid, d) : null;
    const mark = past ? '' : isToday ? 'TODAY' : conf===true ? '✓ SET' : conf===false ? '⚠' : '';
    const dt = +d.slice(6,8);
    return `<button class="day-btn${d===viewDay?' on':''}${past?' past':''}${conf===false?' warn':''}" onclick="rostersDay='${d}';rostersMovePid=null;rostersDropMode=false;renderRostersScreen()">
      <span class="dw">${dayLabel(d)}</span><span class="dd">${dt}</span><span class="dm">${mark}</span></button>`;
  }).join('');
  let note = '';
  if(viewDay < todayD) note = `<div class="day-note">${dayLabel(viewDay)} · THE LINEUP THAT COUNTED · VIEW ONLY</div>`;
  else if(viewDay > todayD){
    const conf = planConfirmed(mid, viewDay);
    note = conf===true ? `<div class="day-note ok">✓ ${dayLabel(viewDay)} LINEUP SAVED TO THE LEAGUE · IT BECOMES ACTIVE THAT MORNING</div>`
      : conf===false ? `<div class="day-note bad">⚠ ${dayLabel(viewDay)} LINEUP NOT CONFIRMED — <button class="move-btn here" onclick="savePlan('${mid}','${viewDay}',plannedLineup('${mid}','${viewDay}')).then(()=>renderRostersScreen())">SAVE AGAIN</button></div>`
      : `<div class="day-note">${dayLabel(viewDay)} · SAME AS THE DAY BEFORE · MOVE ANYONE TO SET THIS DAY</div>`;
  }
  return `<div class="day-strip">${btns}</div>${note}`;
}

function renderRosterScreen(){
  renderRostersScreen();
}

function renderMyRosterList(){
  const el=document.getElementById('roster-list-container');
  if(!el) return;
  const mid=getMyId();
  if(!mid){ el.innerHTML=''; return; }
  const roster=getMyRoster();
  if(!roster.length){
    el.innerHTML=`<div class="empty-state"><div class="icon">📋</div><div class="label">NO PLAYERS YET<br/>WAIT FOR DRAFT OR ADD BELOW</div></div>`;
    return;
  }
  const active=getMyActive().length ? getMyActive() : autoActiveFor(mid);
  const topFP=Math.max(...roster.map(id=>playerTotalFP(id)));

  const rowHtml=(pid)=>{
    const p=getPlayer(pid); if(!p) return '';
    const fp=playerTotalFP(pid);
    const isActive=active.includes(pid);
    const isLocked=fp>=topFP && roster.length>1;
    const port=playerPortraits[p.name];
    const portEl=`<img src="${port}" style="width:100%;height:100%;object-fit:cover;object-position:center top" onerror="this.style.display='none';this.nextSibling.style.display='flex'"/><div class="initials" style="display:none;color:${myProfile?.color||'#4a9eff'};font-size:7px">${initials(p.name)}</div>`;
    const gameInfo = getTodayGameInfo(p.team, p.id);
    const gameLabel = gameInfo
      ? `<span style="font-size:5px">${gameInfo}</span>`
      : `<span style="color:var(--text3);font-size:5px">No Game Today</span>`;
    return `
    <div class="player-row" style="padding:8px 14px">
      <div class="player-portrait" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${portEl}</div>
      <div class="player-info">
        <div class="player-name" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${p.name}${injuryBadgeHtml(p.name)} ${isLocked?'🔒':''}</div>
        <div class="player-meta">${p.pos} · ${p.team}${gameInfo?` · ${gameInfo}`:''}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        ${fpColsHtml(fp, playerGamesPlayed(pid))}
        <div style="display:flex;gap:4px">
          ${isPlayerLocked(p) ? `<span style="font-family:var(--pixel);font-size:5px;color:var(--text3)">🔒 LOCKED</span>` : `<button class="btn btn-sm" style="font-size:5px;padding:4px 6px;min-height:24px;background:transparent;border:1px solid ${isActive?'var(--accent4)':'var(--accent2)'};color:${isActive?'var(--accent4)':'var(--accent2)'}" onclick="toggleActiveStatus('${mid}',${pid})">
            ${isActive?'Bench':'Activate'}
          </button>`}
          ${!isLocked?`<button class="btn btn-sm" style="font-size:5px;padding:4px 6px;min-height:24px;background:rgba(255,217,61,0.15);border:1px solid #ffd93d;color:#ffd93d" onclick="confirmDrop('${mid}',${pid})">Drop</button>`:''}
        </div>
      </div>
    </div>`;
  };

  el.innerHTML=`<div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);margin:0 14px">
    ${roster.map(rowHtml).join('')}
  </div>`;
}

function renderAvailablePlayers(){
  const el=document.getElementById('available-players-container');
  if(!el) return;
  const mid=getMyId();
  const allRostered=new Set(Object.values(leagueState.rosters||{}).flat());
  const query=(document.getElementById('player-search')?.value||'').toLowerCase();
  const available=PLAYERS.filter(p=>!allRostered.has(p.id) && (!query || p.name.toLowerCase().includes(query) || p.team.toLowerCase().includes(query) || p.pos.toLowerCase().includes(query)));
  const sorted=[...available].sort((a,b)=>(b.ppg+b.rpg+b.apg+b.spg+b.bpg)-(a.ppg+a.rpg+a.apg+a.spg+a.bpg));
  const canAdd=mid && canWaiver(mid) && getMyRoster().length<effectiveRosterSize(mid);

  if(!sorted.length){
    el.innerHTML=`<div class="empty-state"><div class="icon">🔍</div><div class="label">NO PLAYERS FOUND</div></div>`;
    return;
  }

  el.innerHTML=`<div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);margin:0 14px">
    ${sorted.slice(0,50).map(p=>{
      const fp=playerTotalFP(p.id);
      const port=playerPortraits[p.name];
      const portEl=`<img src="${port}" style="width:100%;height:100%;object-fit:cover;object-position:center top" onerror="this.style.display='none';this.nextSibling.style.display='flex'"/><div class="initials" style="display:none;color:var(--text3);font-size:7px">${initials(p.name)}</div>`;
      const dbP=PLAYERS_DB.find(d=>d.n===p.name);
      const seasonLive=new Date()>=NBA_SEASON_START;
      const avgFPLine=seasonLive&&dbP?`<div class="player-meta" style="color:var(--accent3)">${dbP.fpPG} avg FP/G</div>`:'';
      const statsLine=seasonLive&&dbP
        ?`<div class="player-meta">${p.ppg.toFixed(1)} pts · ${p.rpg.toFixed(1)} reb · ${p.apg.toFixed(1)} ast</div>`
        :`<div class="player-meta">${p.ppg.toFixed(1)} pts · ${p.rpg.toFixed(1)} reb · ${p.apg.toFixed(1)} ast</div>`;
      return `
      <div class="player-row" style="padding:8px 14px">
        <div class="player-portrait" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${portEl}</div>
        <div class="player-info">
          <div class="player-name" onclick="${pcardOnclick(p.name)}" style="cursor:pointer">${p.name}</div>
          <div class="player-meta">${p.pos} · ${p.team}</div>
          ${statsLine}
          ${avgFPLine}
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <div class="player-fp" style="font-size:10px">${fp>0?fpT(fp)+'<span class="fp-label">FP</span>':''}</div>
          ${canAdd?`<button class="btn btn-sm btn-primary" style="font-size:5px;padding:4px 8px;min-height:24px" onclick="confirmAdd('${mid}',${p.id})">ADD</button>`:''}
        </div>
      </div>`;
    }).join('')}
    ${sorted.length>50?`<div style="padding:10px;text-align:center;font-family:var(--pixel);font-size:5.5px;color:var(--text3)">+ ${sorted.length-50} MORE — SEARCH TO NARROW</div>`:''}
  </div>`;
}

// ── WAIVERS PANE ─────────────────────────────────────────────────────────────
// NBA_TEAMS_LIST: sorted array of abbreviations derived from NBA_TEAMS object above
const NBA_TEAMS_LIST = Object.keys(NBA_TEAMS).sort();
let waiverFilter = { availability:'available', team:'all', sort:'fp', hideOut:false, rookie:false };
// Rookie = BDL years_experience 0, or drafted in 2026 when that isn't known
function isRookie(p){ return !!p && (p.yearsExp === 0 || (p.yearsExp == null && p.draftYear === 2026)); }
let waiverSearchQuery = '';

function resetWaiverFilters(){
  waiverFilter = { availability:'available', team:'all', sort:'fp', hideOut:false, rookie:false };
  waiverSearchQuery = '';
}

function renderWaiverPlayerList(){
  refreshFilterRow('waiver');
  const el=document.getElementById('waiver-player-list');
  if(!el) return;
  const mid=getMyId();
  const allRostered=new Set(Object.values(leagueState.rosters||{}).flat());
  const query=waiverSearchQuery.toLowerCase();
  const canAdd=mid && inFantasyRun(mid) && canWaiver(mid);   // a full roster gets a "who do you drop?" window

  let players=PLAYERS.filter(p=>{
    if(waiverFilter.availability==='available' && allRostered.has(p.id)) return false;
    if(waiverFilter.team!=='all' && p.team!==waiverFilter.team) return false;
    if(waiverFilter.hideOut && isOutOrInjured(p.name)) return false;
    if(waiverFilter.rookie && !isRookie(p)) return false;
    if(query && !p.name.toLowerCase().includes(query) && !p.team.toLowerCase().includes(query) && !p.pos.toLowerCase().includes(query)) return false;
    return true;
  });

  if(waiverFilter.sort==='fpg'){
    // Best average first; players with no games yet sink to the bottom
    const avgOf = x => { const gp=playerGamesPlayed(x.id); return gp ? (playerTotalFP(x.id)||0)/gp : null; };
    players=[...players].map(p=>({p, a:avgOf(p)})).sort((x,y)=>{
      if((x.a!=null)!==(y.a!=null)) return y.a!=null?1:-1;
      if(x.a!=null) return y.a-x.a;
      return x.p.name.localeCompare(y.p.name);
    }).map(x=>x.p);
  } else if(waiverFilter.sort==='fp'){
    players=[...players].sort((a,b)=>{
      const aT=playerTotalFP(a.id)||0, bT=playerTotalFP(b.id)||0;
      // Players with no earned FP this season always sink to the bottom
      if((aT>0)!==(bT>0)) return bT>0?1:-1;
      if(aT>0) return bT-aT;
      const proj=x=>(x.ppg+x.rpg+x.apg+x.spg+x.bpg);
      return proj(b)-proj(a);
    });
  } else {
    players=[...players].sort((a,b)=>a.name.localeCompare(b.name));
  }

  el.innerHTML = !players.length
    ? `<div class="empty-state"><div class="icon">🔍</div><div class="label">NO PLAYERS FOUND</div></div>`
    : `<div class="rc-wrap">
      <div class="rc-sec act"><span>${waiverFilter.availability==='available'?'AVAILABLE':'ALL PLAYERS'} · ${players.length}</span><span style="color:var(--text3);letter-spacing:.05em">${waiverFilter.sort==='fpg'?'SORTED BY FP/G':'SEASON FP'}</span></div>
      ${players.slice(0,60).map(p=>{
        const tot=playerTotalFP(p.id), gp=playerGamesPlayed(p.id), avg=gp?tot/gp:null;
        const owner=allRostered.has(p.id) ? rosterOwnerOf(p.id) : null;
        const port=playerPortraits[p.name];
        const portEl=`<img src="${port}" loading="lazy" onerror="this.style.display='none';this.nextSibling.style.display='flex'"/><div class="initials" style="display:none;color:var(--text3);font-size:7px">${initials(p.name)}</div>`;
        const tg=todayGamesCache[(p.team||'').toUpperCase()], lv=livePlayerStats[p.id];
        const isLiveNow=!!(tg && tg.isLive && tg.myScore!=null);
        const liveFp=isLiveNow && lv && lv.live ? (+lv.fp||0) : null;
        const gi=getTodayGameInfo(p.team,p.id);
        const line2=isLiveNow
          ? `<div class="rc-led">${p.team} ${tg.myScore}-${tg.oppScore} ${tg.opponent}${tg.period?` · Q${tg.period}`:''}</div>`
          : `<div class="rc-meta">${p.pos} · ${p.team}${gi?` · ${gi}`:''}</div>`;
        const ownEl = owner
          ? `<div class="rc-own" onclick="event.stopPropagation();showUserProfile('${owner.id}')" title="${teamLabel(owner).replace(/"/g,'&quot;')}">${avatarEl(owner.display_name, owner.color||'#4a9eff', 22, 7, owner.icon||null, owner.photo||null)}<span>TAKEN</span></div>`
          : allRostered.has(p.id) ? `<div class="rc-own"><span>TAKEN</span></div>` : '';
        const act = (owner || allRostered.has(p.id)) ? ''
          : canAdd ? `<button class="move-btn rc-mv rc-add" aria-label="Add ${p.name.replace(/"/g,'&quot;')}" onclick="confirmAdd('${mid}',${p.id})">+<span>ADD</span></button>` : '';
        const scoutBtn = (!owner && !allRostered.has(p.id) && mid) ? scoutBtnHtml(p.id) : '';
        return `
        <div class="rc wv${owner||allRostered.has(p.id)?' taken':''}${isLiveNow?' live':''}">
          <div class="rc-pt" onclick="${pcardOnclick(p.name)}">${portEl}</div>
          <div class="rc-info">
            <div class="rc-nm" onclick="${pcardOnclick(p.name)}">${p.name}${isRookie(p)?'<span class="rk-badge">R</span>':''}${injuryBadgeHtml(p.name)}</div>
            ${line2}
          </div>
          <div class="rc-act">${act}</div>
          <div class="rc-ownslot">${ownEl || scoutBtn}</div>
          <div class="rc-fp${waiverFilter.sort==='fpg'?' by-avg':''}"><b class="${tot>0?'':'z'}">${fpT(tot)}<small> FP</small></b><i>${liveFp!=null?`<span class="lv">+${fpT(liveFp)} LIVE</span>`:`${avg==null?'—':avg.toFixed(1)+' FP/G'}`}</i></div>
        </div>`;
      }).join('')}
      ${players.length>60?`<div style="padding:10px;text-align:center;font-family:var(--pixel);font-size:5.5px;color:var(--text3);border-top:1px solid var(--border)">+ ${players.length-60} MORE — SEARCH TO NARROW</div>`:''}
    </div>`;
}

// ── SCOUTING LIST (each manager's own watchlist) ── prefs[mid].scout = [pid, ...]
function myScoutList(){ const mid=getMyId(); return (mid && leagueState?.prefs?.[mid]?.scout) || []; }
function scoutBtnHtml(pid){
  const on = myScoutList().map(String).includes(String(pid));
  return `<button type="button" class="rc-scout${on?' on':''}" onclick="event.stopPropagation();toggleScout(${pid})" aria-label="${on?'Remove from':'Add to'} scouting list">${on?'✓<span>SCOUTED</span>':'🔭<span>SCOUT</span>'}</button>`;
}
async function toggleScout(pid){
  const mid = getMyId(); if(!mid) return;
  if(!leagueState.prefs) leagueState.prefs = {};
  const cur = myScoutList().map(String), on = cur.includes(String(pid));
  const next = on ? myScoutList().filter(x=>String(x)!==String(pid)) : [...myScoutList(), pid];
  leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), scout: next};
  if(document.getElementById('waiver-player-list')) renderWaiverPlayerList();
  const sb = document.querySelector('[onclick="showScoutingList()"]'); if(sb) sb.textContent = `🔭 SCOUTING${next.length?` (${next.length})`:''}`;
  if(document.getElementById('scout-modal')) showScoutingList();
  await saveLeagueState();
  if(!_lastSaveOk){ toast('Not saved. Try again.'); return; }
  toast(on ? 'Removed from your Scouting Report' : `${playerShortName(getPlayer(pid)?.name||'Player')} added to your Scouting Report`);
}
function showScoutingList(){
  const mid = getMyId(), ids = myScoutList();
  const rows = ids.map(id=>getPlayer(+id)||getPlayer(id)).filter(Boolean).map(p=>{
    const tot = playerTotalFP(p.id), gp = playerGamesPlayed(p.id), avg = gp ? tot/gp : null;
    const owner = rosterOwnerOf(p.id);
    const canAdd = !owner && mid && inFantasyRun(mid) && canWaiver(mid);
    const port = playerPortraits[p.name];
    return `<div class="rc${owner?' taken':''}">
      <div class="rc-pt" onclick="${pcardOnclick(p.name)}">${port?`<img src="${port}" loading="lazy" onerror="this.style.display='none'">`:''}</div>
      <div class="rc-info"><div class="rc-nm" onclick="${pcardOnclick(p.name)}">${p.name}${injuryBadgeHtml(p.name)}</div>
        <div class="rc-meta">${p.pos||''} · ${p.team||''}${owner?` · <span style="color:var(--accent4)">ON ${escHtmlBB(teamLabel(owner)).toUpperCase()}</span>`:''}</div></div>
      <div class="rc-fp"><b class="${tot>0?'':'z'}">${fpT(tot)}<small> FP</small></b><i>${avg==null?'—':avg.toFixed(1)+' FP/G'}</i></div>
      <div class="rc-act">${canAdd?`<button type="button" class="rc-scout sc-add" aria-label="Add ${p.name.replace(/"/g,'&quot;')} to your roster" onclick="document.getElementById('scout-modal').remove();confirmAdd('${mid}',${p.id})">+ ADD TO ROSTER</button>`:''}
        <button type="button" class="rc-scout on" onclick="toggleScout(${p.id})" aria-label="Remove from scouting list">✕ REMOVE</button></div>
    </div>`;
  }).join('');
  document.getElementById('scout-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'scout-modal'; m.className = 'top-sheet-overlay';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  m.innerHTML = `<div class="top-sheet" style="max-height:none">
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--border);flex-shrink:0">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--accent3)">🔭 SCOUTING REPORT</div>
      <button onclick="document.getElementById('scout-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
    </div>
    <div class="top-sheet-body" style="padding:10px 0 16px">
      ${rows ? `<div class="rc-wrap"><div class="rc-sec act"><span>YOUR SCOUTING REPORT · ${ids.length}</span><span style="color:var(--text3);letter-spacing:.05em">SEASON FP · FP/G</span></div>${rows}</div>
        <div style="padding:10px 16px 0;font-family:var(--pixel);font-size:5px;line-height:1.8;color:var(--text3)">Only you see your list. Total and average FP are for the whole season.</div>`
      : `<div class="empty-state" style="padding:36px 20px"><div class="icon">🔭</div><div class="label">NOBODY SCOUTED YET<br/><span style="color:var(--text3);font-size:5px;line-height:2">TAP + SCOUT ON ANY UNROSTERED PLAYER IN WAIVERS</span></div></div>`}
    </div>
  </div>`;
  document.body.appendChild(m);
}
// ── WAIVERS LAYOUT TEST (commissioner + testers only): three ways to arrange the controls ──
const WAIVER_LAYOUTS = [
  {id:'classic', name:'Today'},
  {id:'bar',     name:'A · Control Bar'},
  {id:'sheet',   name:'B · Filter Sheet'},
  {id:'cards',   name:'C · Two Panels'},
];
function waiverLayout(){ return 'bar'; }   // the league picked A · Control Bar (Oct 30)
function setWaiverLayout(id){ try{ localStorage.setItem('nba-wvl', id); }catch(e){} renderWaiversPane(); }
function wvSet(js){ try{ (new Function('waiverFilter', js))(waiverFilter); }catch(e){} renderWaiversPane(); }
function waiverLayoutPickerHtml(){
  return '';
  const cur = waiverLayout();
  return `<div class="wvl-pick"><span>🧪 LAYOUT TEST</span>${WAIVER_LAYOUTS.map(l=>`<button type="button" class="${l.id===cur?'on':''}" onclick="setWaiverLayout('${l.id}')">${l.name}</button>`).join('')}</div>`;
}
function waiverPipsHtml(left){
  return `<span class="wv-pips" title="${left} of ${WAIVER_WEEKLY} add/drops left this match-up">${[...Array(WAIVER_WEEKLY)].map((_,i)=>`<i class="${i<left?'on':''}"></i>`).join('')}</span>`;
}
function waiverTeamSelectHtml(cls){
  return `<select class="${cls||''}" aria-label="NBA team" onchange="waiverFilter.team=this.value;renderWaiversPane()">
    <option value="all" ${waiverFilter.team==='all'?'selected':''}>All Teams</option>
    ${NBA_TEAMS_LIST.map(t=>`<option value="${t}" ${waiverFilter.team===t?'selected':''}>${t} — ${NBA_TEAMS[t]||t}</option>`).join('')}</select>`;
}
function waiverSearchHtml(){
  return `<input type="text" id="waiver-search" class="wv-search" placeholder="Search players..." value="${escHtmlBB(waiverSearchQuery)}" oninput="waiverSearchQuery=this.value;renderWaiverPlayerList()"/>`;
}
const wvSeg = (opts) => `<div class="wv-seg">${opts.map(([label,on,js])=>`<button type="button" class="${on?'on':''}" onclick="wvSet(${JSON.stringify(js).replace(/"/g,'&quot;')})">${label}</button>`).join('')}</div>`;
let _wvSheetOpen = false;
function waiverActiveFilterCount(){ return (waiverFilter.availability==='all'?1:0) + (waiverFilter.hideOut?1:0) + (waiverFilter.sort==='alpha'?1:0) + (waiverFilter.team!=='all'?1:0); }
function waiverLayoutHtml(layout, left){
  const avail = waiverFilter.availability==='all' ? 'all' : 'available', sort = ['alpha','fpg'].includes(waiverFilter.sort) ? waiverFilter.sort : 'fp';
  const nScout = myScoutList().length;
  const showSeg = wvSeg([['AVAILABLE', avail==='available', "waiverFilter.availability='available'"], ['ALL PLAYERS', avail==='all', "waiverFilter.availability='all'"]]);
  const sortSeg = wvSeg([['FP ↓', sort==='fp', "waiverFilter.sort='fp'"], ['FP/G ↓', sort==='fpg', "waiverFilter.sort='fpg'"], ['A–Z', sort==='alpha', "waiverFilter.sort='alpha'"]]);
  const outChip = `<button type="button" class="wv-chip warn${waiverFilter.hideOut?' on':''}" onclick="wvSet('waiverFilter.hideOut=!waiverFilter.hideOut')">${waiverFilter.hideOut?'✓ ':''}HIDE OUT/INJ</button>`
    + `<button type="button" class="wv-chip gold${waiverFilter.rookie?' on':''}" onclick="wvSet('waiverFilter.rookie=!waiverFilter.rookie')">${waiverFilter.rookie?'✓ ':'🌟 '}ROOKIES</button>`;
  if(layout==='bar') return `
    <div class="wv-status">
      ${left==null ? '<div class="wv-left"></div>' : `<div class="wv-left"><span>ADD/DROPS LEFT</span>${waiverPipsHtml(left)}<b>${left}/${WAIVER_WEEKLY}</b></div>`}
      <div class="wv-btns"><button type="button" class="wv-btn gold" onclick="showScoutingList()">🔭 SCOUTING REPORT${nScout?` <em>${nScout}</em>`:''}</button><button type="button" class="wv-btn" onclick="showTransactionLog()">📜 TRANSACTIONS</button></div>
    </div>
    <div class="wv-findrow">${waiverSearchHtml()}${waiverTeamSelectHtml('wv-team')}</div>
    <div class="wv-ctl">${showSeg}<span class="wv-grow"></span>${sortSeg}</div>
    <div class="wv-ctl"><span class="wv-flab">FILTERS</span>${outChip}</div>`;
  if(layout==='sheet'){
    const chips = [
      avail==='all' ? ['ALL PLAYERS', "waiverFilter.availability='available'"] : null,
      waiverFilter.hideOut ? ['NO OUT/INJ', 'waiverFilter.hideOut=false'] : null,
      waiverFilter.team!=='all' ? [waiverFilter.team, "waiverFilter.team='all'"] : null,
      sort==='alpha' ? ['A–Z', "waiverFilter.sort='fp'"] : null,
    ].filter(Boolean);
    const n = chips.length;
    return `
    <div class="wv-top">
      <div class="wv-left">${waiverPipsHtml(left)}<span>${left} ADD/DROP${left===1?'':'S'} LEFT</span></div>
      <button type="button" class="wv-ic gold" onclick="showScoutingList()" aria-label="Scouting Report">🔭${nScout?`<em>${nScout}</em>`:''}<small>SCOUTING</small></button>
      <button type="button" class="wv-ic" onclick="showTransactionLog()" aria-label="Transactions">📜<small>LOG</small></button>
    </div>
    <div class="wv-findrow">${waiverSearchHtml()}<button type="button" class="wv-filt${n?' on':''}" onclick="_wvSheetOpen=!_wvSheetOpen;renderWaiversPane()">⚙ FILTERS${n?` (${n})`:''}</button></div>
    ${n ? `<div class="wv-chips">${chips.map(([t,js])=>`<button type="button" class="wv-chip on" onclick="wvSet(${JSON.stringify(js).replace(/"/g,'&quot;')})">${t} ✕</button>`).join('')}<span class="wv-note">${avail==='available'?'AVAILABLE':''} · ${sort==='fp'?'BEST FP FIRST':''}</span></div>`
      : `<div class="wv-chips"><span class="wv-note">SHOWING AVAILABLE PLAYERS · BEST FP FIRST</span></div>`}
    ${_wvSheetOpen ? `<div class="wv-drawer">
      <div class="wv-drow"><span>SHOW</span>${showSeg}</div>
      <div class="wv-drow"><span>INJURIES</span>${outChip}</div>
      <div class="wv-drow"><span>NBA TEAM</span>${waiverTeamSelectHtml('wv-team')}</div>
      <div class="wv-drow"><span>SORT</span>${sortSeg}</div>
      <button type="button" class="wv-done" onclick="_wvSheetOpen=false;renderWaiversPane()">DONE</button>
    </div>` : ''}`;
  }
  // cards: "My moves" and "Find players" panels
  return `
    <div class="wv-panel">
      <div class="wv-ptitle">MY MOVES</div>
      <div class="wv-moves">
        <div class="wv-meter"><b>${left}</b><span>OF ${WAIVER_WEEKLY}<br>ADD/DROPS LEFT</span>${waiverPipsHtml(left)}</div>
        <button type="button" class="wv-btn gold" onclick="showScoutingList()">🔭 SCOUTING<br>REPORT${nScout?` <em>${nScout}</em>`:''}</button>
        <button type="button" class="wv-btn" onclick="showTransactionLog()">📜 TRANS-<br>ACTIONS</button>
      </div>
    </div>
    <div class="wv-panel">
      <div class="wv-ptitle">FIND PLAYERS</div>
      ${waiverSearchHtml()}
      <div class="wv-grid2"><div><span>SHOW</span>${showSeg}</div><div><span>SORT</span>${sortSeg}</div></div>
      <div class="wv-grid2"><div><span>NBA TEAM</span>${waiverTeamSelectHtml('wv-team')}</div><div><span>INJURIES</span>${outChip}</div></div>
    </div>`;
}

function renderWaiversPane(){
  const el=document.getElementById('waivers-content');
  if(!el) return;
  const mid=getMyId();
  const used=mid?waiverUsedThisWeek(mid):0;
  const layout = waiverLayout();
  const outOfRun = !!(mid && !inFantasyRun(mid));
  const browseNote = outOfRun ? `<div class="wv-browse">👀 <b>PLAYER DIRECTORY</b><br>You're not in the ${escHtmlBB((RUNS.find(r=>r.id===currentRun)?.name||'current').toUpperCase())} RUN, but you can browse every player, open their cards and build your Scouting Report for the next draft.</div>` : '';
  if(outOfRun){
    el.innerHTML = `<div class="wv-wrap">${browseNote}${waiverLayoutHtml('bar', null)}</div><div id="waiver-player-list"></div>`;
    renderWaiverPlayerList();
    return;
  }
  if(layout!=='classic'){
    const hadFocus = document.activeElement?.id==='waiver-search';
    el.innerHTML = `<div class="wv-wrap">${waiverLayoutHtml(layout, WAIVER_WEEKLY-used)}</div><div id="waiver-player-list"></div>`;
    if(hadFocus){ const i=document.getElementById('waiver-search'); i.focus(); i.setSelectionRange(i.value.length,i.value.length); }
    renderWaiverPlayerList();
    return;
  }

  const teamDropdown=`<select onchange="waiverFilter.team=this.value;renderWaiverPlayerList()" style="background:var(--bg3);color:var(--text1);border:1px solid var(--border);border-radius:var(--radius);padding:5px 8px;font-family:var(--pixel);font-size:5.5px;cursor:pointer;flex:1;min-width:0">
    <option value="all" ${waiverFilter.team==='all'?'selected':''}>All Teams</option>
    ${NBA_TEAMS_LIST.map(t=>`<option value="${t}" ${waiverFilter.team===t?'selected':''}>${t} — ${NBA_TEAMS[t]||t}</option>`).join('')}
  </select>`;

  el.innerHTML=`
    <div style="padding:10px 14px 0">
      ${waiverLayoutPickerHtml()}
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);line-height:1.6">ADD/DROPS LEFT FOR CURRENT MATCH-UP: <span style="color:var(--accent1)">${WAIVER_WEEKLY-used}/${WAIVER_WEEKLY}</span></div>
        <button onclick="showScoutingList()" style="flex-shrink:0;margin-left:8px;background:var(--bg3);border:1px solid var(--accent3);color:var(--accent3);border-radius:12px;padding:5px 10px;font-family:var(--pixel);font-size:5px;cursor:pointer">🔭 SCOUTING${myScoutList().length?` (${myScoutList().length})`:''}</button>
        <button onclick="showTransactionLog()" style="flex-shrink:0;margin-left:6px;background:var(--bg3);border:1px solid var(--border);color:var(--accent1);border-radius:12px;padding:5px 10px;font-family:var(--pixel);font-size:5px;cursor:pointer">TRANSACTION LOG</button>
      </div>
      <div id="waiver-filter-row" style="display:flex;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap">${filterRowHtml('waiver')}</div>
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px">
        <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);flex-shrink:0">NBA TEAM</span>
        ${teamDropdown}
      </div>
      <input type="text" id="waiver-search" placeholder="Search players..."
        style="width:100%;box-sizing:border-box;background:var(--bg3);border:1px solid var(--border);border-radius:var(--radius);padding:10px 12px;font-family:var(--pixel);font-size:7px;color:var(--text1);outline:none;margin-bottom:8px;-webkit-appearance:none;appearance:none"
        oninput="waiverSearchQuery=this.value;renderWaiverPlayerList()"/>
    </div>
    <div id="waiver-player-list"></div>`;

  renderWaiverPlayerList();
}

async function confirmAdd(mid, pid){
  const p=getPlayer(pid); if(!p) return;
  // Block if IR player's injury has cleared
  if(checkIrClearedBlock(mid)) return;
  const roster=getMyRoster();
  if(roster.length>=effectiveRosterSize(mid)){ openAddDropPicker(mid, pid); return; }
  const ok=await addPlayer(mid,pid);
  if(ok){
    toast(`${p.name} added!`);
    renderWaiversPane();
  }
}

// Roster full: choose who goes, then the drop and the add happen together in one save.
function openAddDropPicker(mid, addPid){
  const add = getPlayer(addPid); if(!add) return;
  const ir = getIrSlot(mid);
  const roster = ((leagueState.rosters||{})[mid]||[]).filter(id=>String(id)!==String(ir));
  const topFP = Math.max(0, ...((leagueState.rosters||{})[mid]||[]).map(id=>playerTotalFP(id)));
  const act = new Set((leagueState.active?.[mid]||[]).map(String));
  const addTot = playerTotalFP(addPid), addGp = playerGamesPlayed(addPid);
  const P = 'font-family:var(--pixel);';
  const rows = roster.map(id=>{ const p=getPlayer(id); if(!p) return null;
      const tot=playerTotalFP(id), gp=playerGamesPlayed(id), avg=gp?tot/gp:null; return {id, p, tot, avg, locked: topFP>0 && tot>=topFP}; })
    .filter(Boolean).sort((a,b)=>(a.avg??-1)-(b.avg??-1))   // weakest first
    .map(r=>`<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border)">
      <div style="width:34px;height:34px;border-radius:50%;overflow:hidden;flex:none;background:var(--bg3)">${playerPortraits[r.p.name]?`<img src="${playerPortraits[r.p.name]}" style="width:100%;height:100%;object-fit:cover" onerror="this.remove()">`:''}</div>
      <div style="flex:1;min-width:0"><div style="${P}font-size:6.5px;color:var(--text1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.p.name}${injuryBadgeHtml(r.p.name)}</div>
        <div style="${P}font-size:5px;color:var(--text3);margin-top:4px">${r.p.pos} · ${r.p.team} · ${act.has(String(r.id))?'ACTIVE':'BENCH'} · ${fpT(r.tot)} FP · ${r.avg==null?'—':r.avg.toFixed(1)+' FP/G'}</div></div>
      ${r.locked ? `<span style="${P}font-size:5px;color:var(--text3);white-space:nowrap">🔒 TOP FP</span>`
        : `<button type="button" onclick="if(this.dataset.sure){executeAddDrop('${mid}',${addPid},${r.id})}else{this.dataset.sure=1;this.innerHTML='CONFIRM';this.style.background='#c0392b';this.style.color='#fff';this.style.borderColor='#ff5a4a'}" style="flex:none;background:rgba(255,217,61,0.15);border:1px solid #ffd93d;color:#ffd93d;border-radius:6px;${P}font-size:5.5px;padding:7px 10px;cursor:pointer">DROP</button>`}
    </div>`).join('');
  document.getElementById('add-drop-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'add-drop-modal'; m.className = 'modal-overlay'; m.style.display = 'flex';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  m.innerHTML = `<div class="modal-box" style="max-width:380px;width:calc(100% - 32px);max-height:82vh;overflow-y:auto">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="${P}font-size:7px;color:var(--accent3)">ADD ${escHtmlBB(add.name.toUpperCase())}</div>
      <button onclick="document.getElementById('add-drop-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;${P}font-size:6px">✕</button>
    </div>
    <div style="${P}font-size:5.5px;color:var(--text2);line-height:1.9;margin-bottom:8px">Your roster is full (${roster.length}/${ROSTER_SIZE}). Pick who to drop for <span style="color:var(--accent3)">${escHtmlBB(add.name)}</span> (${add.pos} · ${add.team} · ${fpT(addTot)} FP · ${addGp?(addTot/addGp).toFixed(1)+' FP/G':'—'}). Tap DROP, then CONFIRM. Uses 1 add/drop.</div>
    ${rows}
  </div>`;
  document.body.appendChild(m);
}
async function executeAddDrop(mid, addPid, dropPid){
  const add = getPlayer(addPid), drop = getPlayer(dropPid); if(!add || !drop) return;
  if(!inFantasyRun(mid)){ toast('You join fantasy at the next run\'s draft'); return; }
  if(!canWaiver(mid)){ toast('No add/drops remaining this week!'); return; }
  if(rosterOwnerOf(addPid) || await takenFresh(addPid, mid)){ toast(`${add.name} was just picked up by another team`); document.getElementById('add-drop-modal')?.remove(); try{ renderWaiversPane(); }catch(e){} return; }
  const roster = (leagueState.rosters||{})[mid]||[];
  if(!roster.includes(dropPid)){ toast('That player is no longer on your roster'); return; }
  const topFP = Math.max(...roster.map(id=>playerTotalFP(id)));
  if(playerTotalFP(dropPid)>=topFP && roster.length>1){ toast('Top FP player is locked from dropping!'); return; }
  const ts = new Date().toISOString(), day = todayStr();
  const key = mid+'_'+currentWeekStart().getTime().toString();
  leagueState.rosters[mid] = [...roster.filter(id=>id!==dropPid), addPid];
  leagueState.active[mid] = (leagueState.active[mid]||[]).filter(id=>id!==dropPid);
  leagueState.inactive[mid] = (leagueState.inactive[mid]||[]).filter(id=>id!==dropPid);
  if(!leagueState.waiverLog[mid]) leagueState.waiverLog[mid] = [];
  leagueState.waiverLog[mid].push({pid:dropPid, date:day, type:'drop', ts});
  leagueState.waiverLog[mid].push({pid:addPid, date:day, type:'add', ts});
  leagueState.waiverWeekCount[key] = (leagueState.waiverWeekCount[key]||0) + 2;
  document.getElementById('add-drop-modal')?.remove();
  renderWaiversPane();
  await saveLeagueState();
  toast(_lastSaveOk ? `${drop.name} dropped · ${add.name} added!` : 'Saving… your move is kept and will keep retrying');
}

async function putOnIR(mid, pid){
  const p=getPlayer(pid); if(!p) return;
  const inj = getInjuryStatus(p.name);
  // Only OUT status qualifies — DTD does not
  const isOut = !!injuryInfo(p.name)?.isOut;
  if(!isOut){ toast('Only players with OUT status can be placed on IR'); return; }
  if(getIrSlot(mid) && getIrSlot(mid)!==pid){ toast('IR slot already used. Remove current IR player first'); return; }
  if(!leagueState.ir) leagueState.ir={};
  leagueState.ir[mid]=pid;
  // Remove from active/inactive lists (IR players don't count in lineup)
  if(leagueState.active?.[mid]) leagueState.active[mid]=(leagueState.active[mid]||[]).filter(id=>id!==pid);
  if(leagueState.inactive?.[mid]) leagueState.inactive[mid]=(leagueState.inactive[mid]||[]).filter(id=>id!==pid);
  await saveLeagueState();
  renderRostersScreen();
  toast(`${p.name} placed on IR`);
}

async function removeFromIR(mid, pid){
  const p=getPlayer(pid); if(!p) return;
  const roster=(leagueState.rosters||{})[mid]||[];
  // Must have room: IR player stays on roster, so max non-IR = ROSTER_SIZE
  // Roster full: pick who to drop to make room (the drop + IR move happen together)
  if(roster.filter(id=>id!==pid).length>=ROSTER_SIZE){ openIrReturnDropPicker(mid, pid); return; }
  if(!leagueState.ir) leagueState.ir={};
  leagueState.ir[mid]=null;
  await saveLeagueState();
  renderRostersScreen();
  toast(`${p.name} removed from IR`);
}

// "Who do you want to drop?" when activating an IR player onto a full roster
function openIrReturnDropPicker(mid, irPid){
  const ret = getPlayer(irPid); if(!ret) return;
  const roster = ((leagueState.rosters||{})[mid]||[]).filter(id=>id!==irPid);
  const topFP = Math.max(...((leagueState.rosters||{})[mid]||[]).map(id=>playerTotalFP(id)));
  document.getElementById('ir-return-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'ir-return-modal'; m.className = 'modal-overlay'; m.style.display = 'flex';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  // Players listed OUT can simply trade places with the IR player: no drop needed
  const outs = roster.filter(id=>{ const p=getPlayer(id); return p && injuryInfo(p.name)?.isOut && !isPlayerLocked(p); });
  const swapRows = outs.map(id=>{ const p=getPlayer(id);
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)">
      <div style="min-width:0"><div style="font-family:var(--pixel);font-size:6.5px;color:var(--text1)">${p.name}${injuryBadgeHtml(p.name)}</div>
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">${p.pos} · ${p.team} · goes to IR</div></div>
      <button onclick="executeIrSwap('${mid}',${irPid},${id})" style="font-family:var(--pixel);font-size:5.5px;padding:7px 10px;border-radius:8px;cursor:pointer;background:#805ad5;border:1px solid #805ad5;color:#fff;white-space:nowrap">⇄ SWAP</button>
    </div>`; }).join('');
  const rows = roster.map(id=>{
    const p = getPlayer(id); if(!p) return '';
    const fp = playerTotalFP(id), locked = topFP>0 && fp>=topFP;
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)">
      <div style="min-width:0"><div style="font-family:var(--pixel);font-size:6.5px;color:var(--text1)">${p.name}${injuryBadgeHtml(p.name)}</div>
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">${p.pos} · ${p.team} · ${fpT(fp)} FP</div></div>
      ${locked ? '<span style="font-family:var(--pixel);font-size:5px;color:var(--text3)">🔒 TOP FP</span>'
        : `<button onclick="if(this.dataset.sure){executeIrReturn('${mid}',${irPid},${id})}else{this.dataset.sure=1;this.textContent='CONFIRM DROP';this.style.background='#c0392b';this.style.color='#fff';this.style.borderColor='#ff5a4a'}" style="flex-shrink:0;background:rgba(255,217,61,0.15);border:1px solid #ffd93d;color:#ffd93d;border-radius:6px;font-family:var(--pixel);font-size:5.5px;padding:6px 10px;cursor:pointer">DROP</button>`}
    </div>`;
  }).join('');
  m.innerHTML = `<div class="modal-box" style="max-width:360px;width:calc(100% - 32px);max-height:80vh;overflow-y:auto">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-family:var(--pixel);font-size:7px;color:#805ad5">MOVE OFF IR</div>
      <button onclick="document.getElementById('ir-return-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
    </div>
    ${swapRows ? `<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);line-height:1.8;margin-bottom:4px">Swap <span style="color:#805ad5">${ret.name}</span> with a player who's OUT. He goes to IR and ${ret.name} takes his spot.</div>
    ${swapRows}
    <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);line-height:1.8;margin:14px 0 8px">— OR DROP A PLAYER TO MAKE ROOM —</div>`
    : `<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);line-height:1.8;margin-bottom:8px">Your roster is full. Choose a player to drop to make room for <span style="color:#805ad5">${ret.name}</span>.</div>`}
    ${rows}
  </div>`;
  document.body.appendChild(m);
}
// IR player comes off to the bench; an OUT player takes the IR slot. Nobody is dropped.
async function executeIrSwap(mid, irPid, outPid){
  const back = getPlayer(irPid), hurt = getPlayer(outPid);
  document.getElementById('ir-return-modal')?.remove();
  if(String(getIrSlot(mid))!==String(irPid)){ toast('That player is no longer on IR'); renderRostersScreen(); return; }
  if(!hurt || !injuryInfo(hurt.name)?.isOut){ toast('Only players listed OUT can go on IR'); return; }
  if(isPlayerLocked(hurt)){ toast(`🔒 ${hurt.name}'s game has started`); return; }
  if(!leagueState.ir) leagueState.ir = {};
  if(!leagueState.active) leagueState.active = {};
  if(!leagueState.inactive) leagueState.inactive = {};
  const wasActive = (leagueState.active[mid]||[]).map(String).includes(String(outPid));
  leagueState.ir[mid] = outPid;
  // He takes the hurt player's spot: Active if the hurt player was active, else the bench
  leagueState.active[mid] = (leagueState.active[mid]||[]).map(id=>String(id)===String(outPid) ? irPid : id);
  leagueState.inactive[mid] = (leagueState.inactive[mid]||[]).filter(id=>String(id)!==String(outPid) && String(id)!==String(irPid));
  if(!wasActive) leagueState.inactive[mid].push(irPid);
  if(wasActive){
    if(!leagueState.activeLog) leagueState.activeLog = {};
    (leagueState.activeLog[mid] ||= []).push({ts:new Date().toISOString(), active:[...leagueState.active[mid]]});
  }
  await saveLeagueState();
  if(!_lastSaveOk){ renderRostersScreen(); return; }
  toast(`${hurt.name} → IR · ${back?.name||'Player'} ${wasActive?'into his Active spot':'to the bench'}`);
  renderRostersScreen();
  if(typeof renderLineupPreview==='function') renderLineupPreview();
}
async function executeIrReturn(mid, irPid, dropPid){
  const ret = getPlayer(irPid), gone = getPlayer(dropPid);
  document.getElementById('ir-return-modal')?.remove();
  if(String(getIrSlot(mid))!==String(irPid)){ toast('That player is no longer on IR'); renderRostersScreen(); return; }
  if(!leagueState.ir) leagueState.ir = {};
  leagueState.ir[mid] = null;              // saved together with the drop below
  const ok = await dropPlayer(mid, dropPid);
  if(!ok){ leagueState.ir[mid] = irPid; renderRostersScreen(); return; }
  rostersDropMode = false;
  toast(`${gone?.name||'Player'} dropped · ${ret?.name||'Player'} is off IR`);
  renderRostersScreen();
  if(typeof renderLineupPreview==='function') renderLineupPreview();
}

// Check if an IR player's injury has cleared — blocks add/drop until manually moved off IR
function checkIrClearedBlock(mid){
  const irPid = getIrSlot(mid);
  if(!irPid) return false;
  const p = getPlayer(irPid);
  if(!p) return false;
  const inj = getInjuryStatus(p.name);
  // Injury has cleared when there's no injury status at all, or status is not OUT
  const stillOut = !!injuryInfo(p.name)?.isOut;
  if(!stillOut){
    // Show prompt modal
    const existing=document.getElementById('ir-cleared-modal');
    if(existing) existing.remove();
    const modal=document.createElement('div');
    modal.id='ir-cleared-modal';
    modal.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    modal.innerHTML=`
      <div style="background:var(--bg2);border:1px solid #805ad5;border-radius:12px;padding:20px 24px;max-width:320px;width:100%;font-family:var(--pixel)">
        <div style="font-size:6px;color:#805ad5;margin-bottom:10px;letter-spacing:.06em">⚠ IR PLAYER HEALTHY</div>
        <div style="font-size:7px;color:var(--text1);margin-bottom:12px;line-height:1.6"><span style="color:#805ad5">${p.name}</span>'s injury has cleared.</div>
        <div style="font-size:5.5px;color:var(--text3);margin-bottom:16px;line-height:1.7">Move ${p.name} off the Injury Reserve before you can add or drop any players.</div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button class="btn btn-secondary" style="font-size:5.5px;padding:6px 12px;min-height:28px" onclick="document.getElementById('ir-cleared-modal').remove()">LATER</button>
          <button class="btn btn-primary" style="font-size:5.5px;padding:6px 12px;min-height:28px;background:#805ad5;border-color:#805ad5;color:#fff" onclick="document.getElementById('ir-cleared-modal').remove();removeFromIR('${mid}',${irPid})">MOVE OFF IR</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    return true; // blocked
  }
  return false;
}

function confirmDrop(mid, pid){
  const p=getPlayer(pid); if(!p) return;
  // Block if IR player's injury has cleared
  if(checkIrClearedBlock(mid)) return;
  // Show inline confirmation modal
  const existing=document.getElementById('drop-confirm-modal');
  if(existing) existing.remove();
  const modal=document.createElement('div');
  modal.id='drop-confirm-modal';
  modal.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
  modal.innerHTML=`
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:20px 24px;max-width:320px;width:100%;font-family:var(--pixel)">
      <div style="font-size:7px;color:var(--text1);margin-bottom:12px;line-height:1.6">Are you sure you want to drop <span style="color:var(--accent4)">${p.name}</span>?</div>
      <div style="font-size:5.5px;color:var(--text3);margin-bottom:16px;line-height:1.8">They will be returned to the waiver pool. Any FP earned thus far will still count towards your total FP.</div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-secondary" style="font-size:5.5px;padding:6px 12px;min-height:28px" onclick="document.getElementById('drop-confirm-modal').remove()">No, Cancel</button>
        <button class="btn btn-danger" style="font-size:5.5px;padding:6px 12px;min-height:28px" onclick="executeDrop('${mid}',${pid})">Yes, Drop</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function executeDrop(mid, pid){
  const modal=document.getElementById('drop-confirm-modal');
  if(modal) modal.remove();
  const p=getPlayer(pid);
  const ok=await dropPlayer(mid,pid);
  if(ok){
    rostersDropMode=false;
    toast(`${p?.name||'Player'} dropped`);
    renderRostersScreen();
    renderLineupPreview();
  }
}

// ── PROFILE SCREEN ───────────────────────────────────────────────────────────
// ── COLOR THEMES ── saved per person (league data, so it follows them to every device)
// and mirrored to this browser so it applies instantly on load.
const COLOR_THEMES = [
  {id:'arcade',   name:'ARCADE NIGHT', sw:['#020c18','#111d35','#4a9eff','#00d4aa','#f5a623']},
  {id:'hardwood', name:'HARDWOOD',     sw:['#110d0a','#1d1611','#ff7a2f','#34d1a4','#f2c14e']},
  {id:'pocket',   name:'POCKET GREEN', sw:['#070a08','#101712','#a6d22a','#3fd0c9','#f5d547']},
  {id:'neon',     name:'NEON LIGHTS',  sw:['#10041c','#1d0b33','#00e5ff','#ff2e88','#ffd23f']},
];
// The theme is kept in two places: this browser (applies instantly on load) and the
// league data (follows you to other devices). Each carries a timestamp and the newer
// one wins, so a save that didn't reach the league can never undo your last pick.
function _localTheme(){ try{ const v = localStorage.getItem('nba-theme-v2'); return v ? JSON.parse(v) : (localStorage.getItem('nba-theme') ? {id:localStorage.getItem('nba-theme'), at:''} : null); }catch(e){ return null; } }
function applyColorTheme(id, at){
  if(!COLOR_THEMES.some(t=>t.id===id)) id = 'arcade';
  if(id==='arcade') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', id);
  try{ localStorage.setItem('nba-theme', id); localStorage.setItem('nba-theme-v2', JSON.stringify({id, at: at || new Date().toISOString()})); }catch(e){}
}
function myColorTheme(){
  const mid = getMyId();
  const lp = leagueState?.prefs?.[mid], loc = _localTheme();
  if(lp?.theme && loc?.id && loc.id !== lp.theme) return (String(loc.at||'') > String(lp.themeAt||'')) ? loc.id : lp.theme;
  return lp?.theme || loc?.id || 'arcade';
}
// On sign-in: apply the newest choice and, if this browser's is newer, push it to the league
async function syncColorTheme(){
  const mid = getMyId(); if(!mid) return;
  const lp = leagueState?.prefs?.[mid], loc = _localTheme();
  const id = myColorTheme();
  const leagueNewer = lp?.theme === id;
  applyColorTheme(id, leagueNewer ? (lp.themeAt || '') : (loc?.at || ''));
  if(!leagueNewer && loc?.id === id){
    if(!leagueState.prefs) leagueState.prefs = {};
    leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), theme:id, themeAt: loc.at || new Date().toISOString()};
    await saveLeagueState();
  }
}
async function setColorTheme(id){
  const at = new Date().toISOString();
  applyColorTheme(id, at);
  const mid = getMyId();
  if(mid){
    if(!leagueState.prefs) leagueState.prefs = {};
    leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), theme:id, themeAt:at};
  }
  renderThemePicker();
  if(!mid) return;
  await saveLeagueState();
  if(_lastSaveOk) toast(`Theme: ${COLOR_THEMES.find(t=>t.id===id)?.name||id} ✓`);
}
function renderThemePicker(){
  const el = document.getElementById('theme-picker'); if(!el) return;
  const cur = myColorTheme();
  el.innerHTML = COLOR_THEMES.map(t=>`<button class="theme-opt${t.id===cur?' on':''}" onclick="setColorTheme('${t.id}')">
    <div class="sw">${t.sw.map(c=>`<i style="background:${c}"></i>`).join('')}</div>
    <div class="nm">${t.name}</div><div class="on-tag">${t.id===cur?'✓ IN USE':''}</div></button>`).join('');
}

function renderProfileScreen(){
  renderThemePicker();
  renderFantasyNavPicker();
  fillMatchupResults();
  if(!myProfile) return;
  const color=myProfile.color||'#4a9eff';
  const name=myProfile.display_name||'Player';
  const avatarEl=document.getElementById('profile-avatar');
  if(paintBallBox(avatarEl, myProfile.photo)){
  } else if(myProfile.photo){
    avatarEl.style.background=color;
    avatarEl.style.backgroundImage=`url(${myProfile.photo})`;
    avatarEl.style.backgroundSize='cover';
    avatarEl.style.backgroundPosition='center';
    avatarEl.textContent='';
    avatarEl.style.fontSize='';
  } else if(myProfile.icon){
    avatarEl.style.background=color;
    avatarEl.style.fontSize='28px';
    avatarEl.style.color='inherit';
    avatarEl.textContent=myProfile.icon;
  } else {
    avatarEl.style.background=color;
    avatarEl.style.fontSize='';
    avatarEl.style.color='#000';
    avatarEl.textContent=initials(name);
  }
  document.getElementById('profile-name-display').textContent=name;
  document.getElementById('profile-email-display').textContent=myProfile.email||'';
  const dnVal=document.getElementById('display-name-value');
  if(dnVal) dnVal.textContent=name;
  // Commissioner row
  const adminRow=document.getElementById('admin-row');
  if(adminRow) adminRow.style.display=(myProfile.is_commissioner||myProfile.email===COMMISSIONER_EMAIL)?'flex':'none';
  // Run info (current-run-value removed; skip gracefully)
  const runVal=document.getElementById('current-run-value');
  if(runVal) runVal.textContent='';
  const teamVal=document.getElementById('team-name-value');
  if(teamVal) teamVal.textContent=myProfile.team_name||(name+"'s Team");

  // Fantasy standings
  const myId=getMyId();
  if(myId && leagueState.managers){
    const schedule=(leagueState.schedule||{})[currentRun]||[];
    let wins=0,losses=0,ties=0;
    schedule.forEach(week=>week.forEach(matchup=>{
      if(!matchup.winner) return;
      if(matchup.home===myId||matchup.away===myId){
        if(matchup.winner===myId) wins++;
        else if(matchup.winner==='tie') ties++;
        else losses++;
      }
    }));
    const record=`${wins}-${losses}${ties?'-'+ties:''}`;
    const fp=managerFP(myId);
    const recEl=document.getElementById('profile-record');
    const fpEl=document.getElementById('profile-total-fp');
    const runFpEl=document.getElementById('profile-run-fp');
    const runLbl=document.getElementById('profile-run-fp-label');
    const standEl=document.getElementById('profile-standing');
    if(recEl) recEl.textContent=record||'0-0';
    if(fpEl) fpEl.textContent=fpT(fp)+' FP';
    if(runFpEl) runFpEl.textContent=fpT(seasonFP(myId, currentRun))+' FP';
    if(runLbl) runLbl.textContent=`Total ${RUNS.find(r=>r.id===currentRun)?.name||'Run'} FP`;
    // Compute standings rank for current run
    if(standEl){
      const allMgrs=runManagers(currentRun);
      const runSchedule=(leagueState.schedule||{})[currentRun]||[];
      const mgrStats=allMgrs.map(m=>{
        let w=0,l=0,t=0;
        runSchedule.forEach(week=>week.forEach(mu=>{
          if(mu.home===m.id||mu.away===m.id){
            if(!mu.winner) return;
            if(mu.winner===m.id) w++;
            else if(mu.winner==='tie') t++;
            else l++;
          }
        }));
        return {id:m.id, wins:w, losses:l, ties:t, fp:managerFP(m.id)};
      });
      // Same order as the Standings tab
      const rank=fantasyStandings(currentRun).findIndex(m=>String(m.id)===String(myId))+1;
      const total=allMgrs.length;
      standEl.textContent=rank>0?`${rank}/${total}`:'—';
    }
  }

  // WLC stats
  if(myId){
    const wlcStandings=leagueState.wlc?.standings||{};
    const ws=wlcStandings[myId]||{wins:0,totalFP:0};
    const wlcWins=document.getElementById('profile-wlc-wins');
    const wlcTFP=document.getElementById('profile-wlc-total-fp');
    if(wlcWins) wlcWins.textContent=ws.wins+' wins';
    if(wlcTFP) wlcTFP.textContent=fpT(ws.totalFP)+' FP';
    // Current week FP
    const wk=wlcWeekKey();
    const week=wlcVisibleWeek(wk);
    const lineup=getMyWlcLineup(wk);
    const curFP=week?computeWlcFP(lineup.picks,lineup.swaps,wk):0;
    const wlcCur=document.getElementById('profile-wlc-current-fp');
    if(wlcCur) wlcCur.textContent=week?curFP.toFixed(1)+' FP':'No active week';
  }

  // Duel streaks
  if(myId){
    const duelStreaks=leagueState.duelStreaks||{};
    const ds=duelStreaks[myId]||{streak:0,longest:0};
    const duelCur=document.getElementById('profile-duel-streak');
    const duelBest=document.getElementById('profile-duel-best');
    if(duelCur) duelCur.textContent=(ds.streak||0)+' day'+(ds.streak!==1?'s':'');
    if(duelBest) duelBest.textContent=(ds.longest||ds.streak||0)+' day'+((ds.longest||ds.streak||0)!==1?'s':'');
  }
}

const AVATAR_ICONS=[
  '🏀','⭐','🔥','💎','👑','⚡','🎯','🦁',
  '🐺','🦅','🐉','🦊','🏆','💪','🎮','🌟',
  '🦈','🐯','🦍','🚀','❄️','🌊','☄️','🎪',
];
const PICKER_COLORS=['#4a9eff','#00d4aa','#f5a623','#e94560','#7b2fff','#00c49a','#ff6b6b','#ffd93d','#06b6d4','#84cc16'];

// ── BALLER BUILDER: the avatar editor ───────────────────────────────────────
// Pick one of the pixel ball characters, then a style, team colors or custom colors.
// Saved as a short token in prefs[mid].avatar.ball (see balls.js). Two managers can
// share a character but not the exact same look. The commissioner can set anyone's.
let _bb = null;
function bbIsComm(){ return !!(myProfile?.is_commissioner || myProfile?.email===COMMISSIONER_EMAIL); }
function bbTaken(mid){
  const t = new Map();
  for(const [id,p] of Object.entries(leagueState?.prefs||{})){
    if(String(id)!==String(mid) && p?.avatar?.ball) t.set(p.avatar.ball, (leagueState.managers||[]).find(m=>String(m.id)===String(id)));
  }
  return t;
}
function bbStyleName(ch, pick){
  const tok = BB.token(ch, pick);
  const w = (BB.COLORWAYS[ch]||[]).find(([,o])=>BB.token(ch,{...BB.fresh(ch),...o})===tok); if(w) return w[0];
  const t = BB.TEAMS.find(tm=>BB.token(ch,BB.teamPick(ch,tm))===tok); if(t) return t[0];
  return 'Custom';
}
function openAvatarEditor(forMid){
  if(!window.BB){ toast('Avatar art is still loading'); return; }
  const myId = getMyId(), isComm = bbIsComm();
  const mid = (isComm && forMid) ? forMid : myId; if(!mid) return;
  const saved = BB.parse(leagueState?.prefs?.[mid]?.avatar?.ball);
  const ch = saved?.ch && BB.CHARS[saved.ch] ? saved.ch : BB.ORDER[0], pick = saved?.pick || BB.fresh(ch);
  // Someone with a Baller lands on the color screen with their look; a first-timer starts on the roster
  // Always opens on the roster (top of the screen); picking your current Baller brings back your look
  _bb = {mid, ch, pick, style: bbStyleName(ch, pick), stage: 'roster', mode:'styles', part:null, taken: bbTaken(mid), saved: saved||null};
  _bb.order = bbOrder(mid, ch);
  document.getElementById('avatar-modal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'avatar-modal'; modal.className = 'modal-overlay'; modal.style.display = 'flex';
  modal.onclick = e => { if(e.target===modal) modal.remove(); };
  const mgrs = [...(leagueState?.managers||[])].sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name)));
  modal.innerHTML = `
    <div class="modal-box bb-box bs-box">
      <div class="bb-head">
        <div class="bs-title">SELECT YOUR BALLER</div>
        <button type="button" class="bb-x" onclick="document.getElementById('avatar-modal').remove()" aria-label="Close">✕</button>
      </div>
      ${isComm ? `<label class="bb-for">FOR <select onchange="openAvatarEditor(this.value)">${mgrs.map(m=>`<option value="${m.id}" ${String(m.id)===String(mid)?'selected':''}>${leagueState.prefs?.[m.id]?.avatar?.ball?'✓ ':'· '}${escHtmlBB(m.display_name)}</option>`).join('')}</select></label>` : ''}
      <div class="bs-stage" id="bs-stage">
        <div class="bs-1p">1P</div>
        <canvas id="bb-hero" aria-label="Avatar preview"></canvas>
        <div class="bs-bio"><div class="bs-tag" id="bs-tag"></div><div class="bs-league" id="bs-league"></div><div class="bs-name" id="bb-who"></div><div class="bs-style" id="bb-style"></div></div>
        <div class="bs-flash" id="bs-flash"></div>
      </div>
      <div id="bs-roster">
        <div id="bs-gridwrap">${bbGridHtml()}</div>
        <div class="bb-bar"><button type="button" data-act="pick" class="primary bs-go">PICK ${'▶'}</button></div>
      </div>
      <div id="bs-pad" hidden>
        <button type="button" data-act="roster" class="bs-backroster">◀ CHANGE BALLER</button>
        <div class="bs-padhead"><span>NOW MAKE IT YOURS</span></div>
        <div class="bb-seg" role="tablist"><button type="button" data-mode="styles">STYLES</button><button type="button" data-mode="teams">TEAMS</button><button type="button" data-mode="custom">CUSTOM</button><button type="button" data-mode="looks">MY LOOKS</button></div>
        <div class="bb-panel" id="bb-panel"></div>
        <div class="bb-bar"><button type="button" data-act="rand" class="bs-go bs-rand">🎲 RANDOM</button><button type="button" data-act="save" class="primary bs-go">SAVE ▶</button></div>
      </div>
    </div>`;
  modal.querySelector('.bb-box').addEventListener('click', bbClick);
  document.body.appendChild(modal);
  bbGridDraw();
  bbRender(false);
}
// ── Secret Ballers ──────────────────────────────────────────────────────────────
// Hidden from the roster until unlocked (prefs[mid].secrets): no tile, no count, no hint.
// LEMON: dress Nova in a Gold hood, Espresso seams and a Gold mask -> he goes supernova.
const BB_SECRET_COMBOS = { lemon: {from:'nova', pick:{ball:9, seam:3, mask:1}} };
function bbUnlocked(mid){ return (leagueState?.prefs?.[mid]?.secrets) || []; }
function bbOrder(mid, cur){ return [...BB.ORDER, ...(BB.SECRET||[]).filter(c=>bbUnlocked(mid).includes(c) || c===cur)]; }
function bbGridHtml(){
  const order = _bb.order, fill = (6 - order.length % 6) % 6;   // locked secrets leave no trace
  return `<div class="bs-rhead"><span>ROSTER · <b>${order.length} BALLERS</b></span><span>TAP AGAIN TO PICK</span></div>
    <div class="bs-grid" role="listbox" aria-label="Characters">${order.map(c=>`<button type="button" class="bs-tile" role="option" data-c="${c}" aria-label="${escHtmlBB(BB.CHARS[c].name)}"><span class="in"></span><canvas></canvas></button>`).join('')}${'<div class="bs-tile locked" aria-hidden="true"><span class="in"></span><span class="q">?</span></div>'.repeat(fill)}</div>`;
}
function bbGridDraw(){ document.querySelectorAll('#avatar-modal .bs-tile[data-c] canvas').forEach(cv=>{ const c=cv.parentNode.dataset.c; BB.draw(cv, BB.fresh(c), c); }); }
function bbCheckSecret(){
  if(!_bb || _bb.busy) return false;
  for(const [sec, combo] of Object.entries(BB_SECRET_COMBOS)){
    if(_bb.ch!==combo.from || !BB.CHARS[sec]) continue;
    if(bbUnlocked(_bb.mid).includes(sec)) continue;   // already found: the combo is just a normal look now
    if(Object.entries(combo.pick).every(([k,v])=>_bb.pick[k]===v)){ bbSupernova(sec); return true; }
  }
  return false;
}
async function bbSupernova(sec){
  _bb.busy = true;
  const st = document.getElementById('bs-stage'), wait = ms => new Promise(r=>setTimeout(r, ms));
  bbRender(false);
  st.classList.add('sn-charge');                        // he flickers brighter and brighter…
  await wait(1100);
  st.classList.remove('sn-charge'); st.classList.add('sn-boom');   // …white-out and a burst of rays
  await wait(380);
  const mid = _bb.mid, first = !bbUnlocked(mid).includes(sec);
  _bb.ch = sec; _bb.pick = BB.fresh(sec); _bb.style = 'Original'; _bb.mode = 'styles'; _bb.part = null; _bb.stage = 'color';
  _bb.order = bbOrder(mid, sec);
  const gw = document.getElementById('bs-gridwrap'); if(gw){ gw.innerHTML = bbGridHtml(); bbGridDraw(); }
  bbRender(false);
  await wait(500);
  st.classList.remove('sn-boom');
  st.insertAdjacentHTML('beforeend', `<div class="sn-banner"><b>${first ? 'NEW CHALLENGER!' : 'SUPERNOVA!'}</b><span>${escHtmlBB(BB.CHARS[sec].name)} ${first?'UNLOCKED':'IS BACK'}</span></div>`);
  _bb.busy = false;
  if(first){
    if(!leagueState.prefs) leagueState.prefs = {};
    leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), secrets:[...bbUnlocked(mid), sec]};
    saveLeagueState();   // keep the unlock even if they close without saving a look
  }
  await wait(2600);
  st.querySelector('.sn-banner')?.remove();
}
function escHtmlBB(s){ return String(s??'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function bbTile(attr, label, on, takenBy){
  return `<button type="button" class="bb-tile${on?' on':''}${takenBy?' taken':''}" ${attr} ${takenBy?`disabled title="${escHtmlBB(takenBy.display_name)} has this look"`:''}><canvas></canvas><span>${takenBy?'TAKEN':label}</span></button>`;
}
function bbMainColor(ch, p){
  const v = p?.ball; if(typeof v==='string') return v;
  if(typeof v==='number'){ const pal = BB.PALETTES.ball?.[v]?.[1]; if(pal) return pal[Math.floor(pal.length/2)]; }
  return BB.ORIG[ch]?.ball || '#ff6a1a';
}
function bbFlash(){ const f = document.getElementById('bs-flash'); if(!f) return; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
// Draws the stage (and, on the color screen, the Styles / Teams / Custom panel)
function bbRender(slide){
  if(!_bb || !document.getElementById('bb-panel')) return;
  const {ch, pick, taken} = _bb, C = BB.CHARS[ch], color = _bb.stage==='color';
  const hero = document.getElementById('bb-hero');
  if(color) _bb.shown = pick;
  else if(_bb.shownCh!==ch || _bb.lastStage==='color'){ _bb.shown = BB.fresh(ch); _bb.cycleIdx = 0; _bb.cycleAt = Date.now()+1800; }
  _bb.shownCh = ch; _bb.lastStage = _bb.stage;
  if(_bb.fxCh !== ch){ _bb.fx = {}; _bb.fxStart = 0; _bb.fxCh = ch; _bb.nextFx = Date.now() + 1200; }
  bbDrawHero();
  if(slide){ hero.classList.remove('swap'); void hero.offsetWidth; hero.classList.add('swap'); }
  document.getElementById('bb-who').textContent = C.name;
  document.getElementById('bb-style').textContent = color && _bb.style!=='Original' ? _bb.style.toUpperCase() : '';
  document.getElementById('bs-tag').textContent = BB_TAGLINES[ch] || '';
  document.getElementById('bs-league').innerHTML = bbLeagueHtml(ch);
  bbAnimStart();
  document.querySelectorAll('#avatar-modal .bs-tile[data-c]').forEach(t=>{ const on = t.dataset.c===ch; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
  document.getElementById('bs-roster').hidden = color;
  document.getElementById('bs-pad').hidden = !color;
  if(!color) return;
  document.querySelectorAll('#avatar-modal .bb-seg button').forEach(b=>{ b.classList.toggle('on', b.dataset.mode===_bb.mode); b.setAttribute('aria-selected', b.dataset.mode===_bb.mode); });
  const P = document.getElementById('bb-panel'), curTok = BB.token(ch, pick);
  if(_bb.mode==='looks'){
    // Saved loadouts: any Baller + colors, one tap to put back on
    const looks = bbLooks(_bb.mid);
    P.innerHTML = `<div class="bb-strip">${looks.map((tok,i)=>{ const r = BB.parse(tok); if(!r) return '';
        return `<div class="bb-look"><button type="button" class="bb-tile${tok===curTok?' on':''}" data-look="${i}"><canvas></canvas><span>${escHtmlBB(BB.CHARS[r.ch].name)}</span></button><button type="button" class="bb-look-x" data-lookdel="${i}" aria-label="Remove this look">✕</button></div>`; }).join('')}
      ${looks.length < BB_MAX_LOOKS ? `<button type="button" class="bb-tile bb-look-add" data-act="lookadd"><span class="plus">＋</span><span>SAVE LOOK</span></button>` : ''}</div>
      <p class="bb-hint">${looks.length ? 'Tap a look to put it back on. ＋ saves the one you\'re wearing now.' : 'Save up to '+BB_MAX_LOOKS+' looks (any Baller, any colors) and switch between them in one tap.'}</p>`;
    P.querySelectorAll('.bb-look canvas').forEach((cv,i)=>{ const r = BB.parse(looks[i]); if(r) BB.draw(cv, r.pick, r.ch); });
  } else if(_bb.mode==='styles' || _bb.mode==='teams'){
    const list = _bb.mode==='styles'
      ? (BB.COLORWAYS[ch]||[['Original',{}]]).map(([n,o])=>[n, {...BB.fresh(ch),...o}])
      : BB.TEAMS.map(tm=>[tm[0], BB.teamPick(ch,tm)]);
    P.innerHTML = `<div class="bb-strip">${list.map(([n,p],i)=>{ const t=BB.token(ch,p); return bbTile(`data-${_bb.mode==='styles'?'way':'team'}="${i}"`, escHtmlBB(n.toUpperCase()), t===curTok, taken.get(t)); }).join('')}</div>
      <p class="bb-hint">${_bb.mode==='styles'?'Swipe or use the arrows for more. Pick one, then tweak any part in Custom.':'All 30 teams. Swipe or use the arrows for more.'}</p>`;
    P.querySelectorAll('.bb-strip canvas').forEach((cv,i)=>BB.draw(cv, list[i][1], ch));
  } else {
    const parts = C.parts; if(!_bb.part || !parts.find(p=>p[0]===_bb.part)) _bb.part = parts[0][0];
    const k = _bb.part, label = parts.find(p=>p[0]===k)[1], pal = BB.PALETTES[k];
    const swc = i => { const c=pal[i][1]; return c ? (c[Math.floor(c.length*.6)]||c[0]) : (BB.ORIG[ch]?.[k]||'#888888'); };
    // A swatch that looks the same as the Original (e.g. Jack's black face and "Black") is shown once
    const near = (a,b) => { const x=[1,3,5].map(j=>parseInt(a.slice(j,j+2),16)), y=[1,3,5].map(j=>parseInt(b.slice(j,j+2),16)); return x.every((v,j)=>Math.abs(v-y[j])<28); };
    const origI = pal.findIndex(p=>!p[1]), dup = i => origI>=0 && i!==origI && /^#[0-9a-f]{6}$/i.test(swc(i)) && /^#[0-9a-f]{6}$/i.test(swc(origI)) && near(swc(i), swc(origI));
    const isOn = i => pick[k]===i || (pick[k]==null && !pal[i][1]) || (i===origI && typeof pick[k]==='number' && dup(pick[k]));
    const hex = typeof pick[k]==='string' ? pick[k] : null;
    const hexNow = hex || swc(typeof pick[k]==='number' ? pick[k] : 0);
    P.innerHTML = `<div class="bb-chips">${parts.map(([pk,l])=>`<button type="button" class="bb-chip${pk===k?' on':''}" data-part="${pk}">${l}</button>`).join('')}</div>
      <div class="bb-sw">${pal.map(([nm],i)=>dup(i) ? '' : `<button type="button" data-k="${k}" data-i="${i}" class="${isOn(i)?'on':''}" title="${nm}" aria-label="${label} ${nm}" style="background:${swc(i)}"></button>`).join('')}
        <label class="bs-any${hex?' on':''}" title="Any color" style="${hex?`background:${hex}`:''}">${hex?'':'＋'}<input type="color" id="bs-anycolor" value="${/^#[0-9a-f]{6}$/i.test(hexNow)?hexNow:'#888888'}" aria-label="${label}: any color"></label></div>
      <p class="bb-hint">Pick a part, then a swatch. ＋ opens a full color picker for any color.</p>`;
    const inp = document.getElementById('bs-anycolor');
    inp.addEventListener('input', e=>{ _bb.pick = {..._bb.pick, [k]: e.target.value}; _bb.style = bbStyleName(ch, _bb.pick); bbStageOnly(); });
    inp.addEventListener('change', ()=>bbRender(false));
  }
  bbStrips();
}
function bbStageOnly(){
  _bb.shown = _bb.pick; bbDrawHero();
  document.getElementById('bb-style').textContent = _bb.style!=='Original' ? _bb.style.toUpperCase() : '';
}
// One line of personality for each Baller (shown in the stage's open space)
const BB_TAGLINES = {
  jalen:'Mean mug. Meaner jumper.', hops:'Leaps first. Asks later.', jake:'Too cool to box out.',
  bolt:'Runs on batteries and buckets.', lars:'Charges the lane. Literally.', karl:'Now you see him. Now he scored.',
  hoot:'Sees the pass before you do.', bee:'Stings on the fast break.', jack:'King of the fourth quarter.',
  zorp:'Range from another galaxy.', gabe:'Unbothered. Still drops 30.', nova:'Steals in the night.',
  lemon:'Went supernova.'
};
// Who in the league already plays as this Baller (their own colors)
function bbLeagueHtml(ch){
  const users = (leagueState?.managers||[]).map(m=>({m, tok:leagueState.prefs?.[m.id]?.avatar?.ball})).filter(x=>x.tok && BB.parse(x.tok)?.ch===ch && String(x.m.id)!==String(_bb.mid));
  if(!users.length) return '<span class="bs-lg-t">NO ONE IN YOUR LEAGUE YET</span>';
  return `<span class="bs-lg-t">IN YOUR LEAGUE</span><span class="bs-lg-av">${users.slice(0,6).map(x=>`<img src="${BB.url(x.tok)}" alt="" title="${escHtmlBB(x.m.display_name)}">`).join('')}${users.length>6?`<i>+${users.length-6}</i>`:''}</span>`;
}
// Size the hero so the tallest Baller (crown, horns) still fits the stage while he bobs
const BB_PAD = {jack:9};   // extra room above/right of Jack for his smoke
function bbDrawHero(){
  const hero = document.getElementById('bb-hero'), st = document.getElementById('bs-stage'); if(!hero || !_bb) return;
  const ch = _bb.shownCh || _bb.ch, k = BB.fit(ch), pad = BB_PAD[ch]||0, S = BB.size(ch), fx = _bb.fx||{};
  BB.draw(hero, _bb.shown || _bb.pick, ch, 1, {blink:fx.blink, shine:fx.shine, smoke:fx.smoke, pad});
  if(st){ const avail = st.clientHeight - 8 - 7 - 10;   // bottom gap, bob, headroom
    const w = Math.max(60, Math.min(160, st.clientWidth*0.48, avail/k));
    hero.style.width = (w*(S+pad)/S) + 'px'; }
  hero.style.transformOrigin = `${(S/2)/(S+pad)*100}% 100%`;
  hero.style.scale = k;
  // the stage keeps the Baller's own color while his styles flip by on the roster
  const tint = _bb.stage==='color' ? (_bb.shown || _bb.pick) : BB.fresh(ch);
  document.querySelector('#avatar-modal .bs-box')?.style.setProperty('--bc', bbMainColor(ch, tint));
}
// Idle animation on the stage: a blink every few seconds (Jake's glasses shine, Jack puffs
// smoke instead), and on the roster the Baller slowly shows off his styles
let _bbAnim = null;
function bbAnimStart(){
  if(_bbAnim) return;
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  _bb.fx = {}; _bb.nextFx = Date.now() + 1500;
  _bbAnim = setInterval(bbAnimTick, 70);
}
function bbAnimTick(){
  if(!_bb || !document.getElementById('bs-stage')){ clearInterval(_bbAnim); _bbAnim = null; return; }
  const now = Date.now(), ch = _bb.shownCh || _bb.ch, fx = _bb.fx || (_bb.fx = {});
  let dirty = false;
  if(_bb.stage==='roster' && now >= (_bb.cycleAt||0)){
    const W = BB.COLORWAYS[ch] || [];
    if(W.length > 1){ _bb.cycleIdx = ((_bb.cycleIdx||0) + 1) % W.length; _bb.shown = {...BB.fresh(ch), ...W[_bb.cycleIdx][1]}; dirty = true; }
    _bb.cycleAt = now + 3200;
  }
  const kind = BB.FX[ch] || (BB.canBlink(ch) ? 'blink' : null);
  if(_bb.fxCh !== ch){ _bb.fxCh = ch; _bb.fx = {}; _bb.fxStart = 0; _bb.nextFx = now + 1200; dirty = true; }
  const len = {blink:140, shine:650, smoke:1900}[kind];
  if(kind && _bb.fxStart){
    const t = (now - _bb.fxStart) / len;
    if(t >= 1){ _bb.fx = {}; _bb.fxStart = 0;
      _bb.nextFx = now + (kind==='blink' ? (Math.random() < .25 ? 220 : 2400 + Math.random()*2200) : 2600 + Math.random()*2400); }
    else _bb.fx = kind==='blink' ? {blink:true} : {[kind]: t};
    dirty = true;
  } else if(kind && now >= _bb.nextFx){ _bb.fxStart = now; _bb.fx = kind==='blink' ? {blink:true} : {[kind]:0}; dirty = true; }
  if(dirty) bbDrawHero();
}
// Side-scrolling strips: arrows (mouse users can't swipe) + mouse wheel scrolls sideways
function bbStrips(){
  document.querySelectorAll('#avatar-modal .bb-strip').forEach(st=>{
    let wrap = st.parentNode;
    if(!wrap.classList.contains('bb-sc')){
      wrap = document.createElement('div'); wrap.className = 'bb-sc';
      st.parentNode.insertBefore(wrap, st); wrap.appendChild(st);
      wrap.insertAdjacentHTML('beforeend', `<button type="button" class="bb-arr l" aria-label="Scroll left" tabindex="-1">‹</button><button type="button" class="bb-arr r" aria-label="Scroll right" tabindex="-1">›</button>`);
      const step = d => st.scrollBy({left: d*Math.max(120, st.clientWidth*0.8), behavior:'smooth'});
      wrap.querySelector('.l').onclick = e=>{ e.stopPropagation(); step(-1); };
      wrap.querySelector('.r').onclick = e=>{ e.stopPropagation(); step(1); };
      st.addEventListener('wheel', e=>{ if(Math.abs(e.deltaY) > Math.abs(e.deltaX) && st.scrollWidth > st.clientWidth){ e.preventDefault(); st.scrollBy({left:e.deltaY}); } }, {passive:false});
      st.addEventListener('scroll', ()=>bbArrowState(wrap, st), {passive:true});
    }
    // keep the picked tile in view, then show/hide the arrows
    const on = st.querySelector('.bb-tile.on');
    if(on && (on.offsetLeft < st.scrollLeft || on.offsetLeft+on.offsetWidth > st.scrollLeft+st.clientWidth)) st.scrollLeft = on.offsetLeft - 8;
    bbArrowState(wrap, st);
  });
}
function bbArrowState(wrap, st){
  const max = st.scrollWidth - st.clientWidth;
  wrap.querySelector('.l').hidden = st.scrollLeft <= 2;
  wrap.querySelector('.r').hidden = st.scrollLeft >= max - 2;
}
function bbToColor(){
  if(_bb.stage!=='color'){
    if(_bb.saved?.ch === _bb.ch){ _bb.pick = {..._bb.saved.pick}; _bb.style = bbStyleName(_bb.ch, _bb.pick); }
    else { _bb.pick = BB.fresh(_bb.ch); _bb.style = 'Original'; }
  }
  _bb.stage = 'color'; _bb.mode = 'styles'; _bb.part = null; bbFlash(); bbRender(false);
}
function bbRandomFor(c){
  const W = BB.COLORWAYS[c]||[];
  for(let n=0; n<20; n++){
    let p, nm;
    if(Math.random()<.5 && W.length){ const w = W[Math.floor(Math.random()*W.length)]; p = {...BB.fresh(c), ...w[1]}; nm = w[0]; }
    else { const tm = BB.TEAMS[Math.floor(Math.random()*BB.TEAMS.length)]; p = BB.teamPick(c, tm); nm = tm[0]; }
    if(!_bb.taken.has(BB.token(c,p))) return [p, nm];
  }
  return null;
}
const BB_MAX_LOOKS = 8;
function bbLooks(mid){ return [...(leagueState?.prefs?.[mid]?.looks || [])]; }
function bbSetLooks(mid, looks){
  if(!leagueState.prefs) leagueState.prefs = {};
  leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), looks};
  saveLeagueState();
}
function bbClick(e){
  const t = e.target.closest('[data-c],[data-mode],[data-way],[data-team],[data-part],[data-k],[data-act],[data-look],[data-lookdel]'); if(!t || t.disabled || !_bb || _bb.busy) return;
  const d = t.dataset, ch = _bb.ch;
  if(d.lookdel!=null){ const looks = bbLooks(_bb.mid); looks.splice(+d.lookdel, 1); bbSetLooks(_bb.mid, looks); bbRender(false); return; }
  if(d.look!=null){ const r = BB.parse(bbLooks(_bb.mid)[+d.look]); if(r){ const sw = r.ch!==_bb.ch; _bb.ch = r.ch; _bb.pick = r.pick; _bb.style = bbStyleName(r.ch, r.pick); _bb.part = null; _bb.order = bbOrder(_bb.mid, r.ch); bbFlash(); bbRender(sw); } return; }
  if(d.act==='lookadd'){ const tok = BB.token(ch, _bb.pick), looks = bbLooks(_bb.mid);
    if(looks.includes(tok)){ toast('That look is already saved'); return; }
    bbSetLooks(_bb.mid, [...looks, tok].slice(-BB_MAX_LOOKS)); toast('Look saved ✓'); bbRender(false); return; }
  if(d.c){
    if(d.c===ch){ bbToColor(); return; }           // tap the highlighted Baller again to pick him
    _bb.ch = d.c; _bb.pick = BB.fresh(d.c); _bb.style = 'Original'; _bb.part = null; bbRender(true); return;
  }
  else if(d.act==='pick'){ bbToColor(); return; }
  else if(d.act==='roster'){ _bb.stage = 'roster'; bbRender(true); return; }
  else if(d.mode){ _bb.mode = d.mode; }
  else if(d.way){ const w = BB.COLORWAYS[ch][+d.way]; _bb.pick = {...BB.fresh(ch), ...w[1]}; _bb.style = w[0]; bbFlash(); }
  else if(d.team){ const tm = BB.TEAMS[+d.team]; _bb.pick = BB.teamPick(ch, tm); _bb.style = tm[0]; bbFlash(); }
  else if(d.part){ _bb.part = d.part; }
  else if(d.k){ _bb.pick = {..._bb.pick, [d.k]: +d.i}; _bb.style = bbStyleName(ch, _bb.pick); if(bbCheckSecret()) return; }
  else if(d.act==='rand'){ const r = bbRandomFor(ch); if(r){ [_bb.pick, _bb.style] = r; _bb.part = null; bbFlash(); } }
  else if(d.act==='save'){ saveAvatarChoice(); return; }
  bbRender(false);
}
// Keyboard: arrows move the roster cursor like a joystick, Enter picks, Esc steps back / closes
document.addEventListener('keydown', e=>{
  const modal = document.getElementById('avatar-modal');
  if(!modal || !_bb || !modal.querySelector('.bs-box')) return;
  if(e.target.tagName==='INPUT' || e.target.tagName==='SELECT') return;
  if(e.key==='Escape'){ e.preventDefault(); if(_bb.stage==='color'){ _bb.stage='roster'; bbRender(true); } else modal.remove(); return; }
  if(_bb.stage!=='roster') return;
  const O = _bb.order || BB.ORDER, i = O.indexOf(_bb.ch), mv = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-6, ArrowDown:6}[e.key];
  if(mv!=null){ e.preventDefault(); const nx = i + mv; if(nx>=0 && nx<O.length){ _bb.ch = O[nx]; _bb.pick = BB.fresh(_bb.ch); _bb.style='Original'; bbRender(true); } }
  else if(e.key==='Enter' && !e.target.closest?.('button')){ e.preventDefault(); bbToColor(); }
});
// After a good save: a quick "LOCKED IN" moment on the stage before the window closes
async function bbLockedIn(){
  const st = document.getElementById('bs-stage'); if(!st) return;
  bbFlash();
  st.insertAdjacentHTML('beforeend', `<div class="bs-locked"><b>${escHtmlBB(BB.CHARS[_bb.ch].name)}!</b><span>LOCKED IN</span></div>`);
  await new Promise(r=>setTimeout(r, 1000));
}
function bbStatus(msg, kind){
  const btn = document.querySelector('#avatar-modal [data-act=save]');
  if(btn){ btn.disabled = kind==='busy'; btn.textContent = kind==='busy' ? 'SAVING…' : kind==='ok' ? 'SAVED ✓' : 'SAVE ▶'; }
  let el = document.getElementById('bb-msg');
  if(!el){ const bar = document.querySelector('#bs-pad .bb-bar'); if(!bar) return; bar.insertAdjacentHTML('beforebegin','<div id="bb-msg" class="bb-msg" role="status"></div>'); el = document.getElementById('bb-msg'); }
  el.textContent = msg || ''; el.className = 'bb-msg' + (kind==='err' ? ' err' : '');
}
let _bbSaving = false;
async function saveAvatarChoice(){
  if(!_bb || _bbSaving) return;
  const {mid, ch, pick} = _bb, tok = BB.token(ch, pick);
  const owner = bbTaken(mid).get(tok);
  if(owner){ bbStatus(`${owner.display_name} already has this exact look. Change a color and save again.`, 'err'); return; }
  _bbSaving = true; bbStatus('', 'busy');
  try{ await _saveAvatarChoice(mid, ch, pick, tok); } finally { _bbSaving = false; }
}
async function _saveAvatarChoice(mid, ch, pick, tok){
  if(!leagueState.prefs) leagueState.prefs = {};
  leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), avatar:{ball:tok, at:new Date().toISOString()}};
  const m = (leagueState.managers||[]).find(x=>String(x.id)===String(mid));
  if(m){ m.photo = tok; m.icon = null; m._customAvatar = true; }
  if(myProfile && String(mid)===String(getMyId())){ myProfile.photo = tok; myProfile.icon = null; try{ localStorage.removeItem(`avatar-${mid}`); }catch(e){} }
  await saveLeagueState();
  if(!_lastSaveOk && _saveTimedOut){ bbStatus('Slow connection… trying again', 'busy'); await saveLeagueState(); }
  if(!_lastSaveOk){
    bbStatus(_saveTimedOut ? `The connection stalled and it did NOT save (stuck while ${_lastStallStep}${_lastNetHang?`; the ${_lastNetHang} didn't answer`:''}). Tap SAVE to try again.` : 'It did NOT save. Tap SAVE to try again.', 'err');
    return;
  }
  bbStatus('', 'ok');
  await bbLockedIn();
  document.getElementById('avatar-modal')?.remove();
  renderProfileScreen(); updateUserChip();
  if(currentScreen==='home') renderHomeScreen();
  toast(String(mid)===String(getMyId()) ? 'Baller saved!' : `Saved for ${m?.display_name||'them'}`);
}
// Profile and top-bar avatar boxes: a ball character fills the box with no circle or color
function paintBallBox(el, photo){
  const ball = !!(window.BB && BB.isBall(photo) && BB.url(photo));
  el.classList.toggle('is-ball', ball);
  if(!ball) return false;
  el.style.background = `transparent url(${BB.url(photo)}) center/contain no-repeat`;
  el.textContent = ''; el.style.fontSize = '';
  return true;
}

function avatarPickIcon(icon){
  // Update selection highlight
  document.querySelectorAll('#icon-grid [data-icon]').forEach(el=>{
    el.style.borderColor=el.dataset.icon===icon?'var(--accent1)':'transparent';
  });
  // Update preview
  const preview=document.getElementById('avatar-preview');
  if(preview) preview.innerHTML=icon;
  modal_pendingIcon=icon;
}
function avatarPickColor(color){
  document.querySelectorAll('#color-row [data-color]').forEach(el=>{
    el.style.borderColor=el.dataset.color===color?'#fff':'transparent';
  });
  const preview=document.getElementById('avatar-preview');
  if(preview) preview.style.background=color;
  modal_pendingColor=color;
}
let modal_pendingIcon=null;
let modal_pendingColor=null;

function avatarPickPhoto(input){
  const file = input.files[0];
  if(!file) return;
  if(file.size > 15 * 1024 * 1024){ toast('Image too large (max 15MB)'); return; }
  const reader = new FileReader();
  reader.onload = async e => {
    const dataUrl = await shrinkPhoto(e.target.result, modal_pendingColor ?? myProfile?.color);
    // Update preview with photo
    const preview = document.getElementById('avatar-preview');
    if(preview){
      preview.innerHTML = `<img src="${dataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%"/>`;
    }
    modal_pendingPhoto = dataUrl;
    modal_pendingIcon = null; // clear icon selection if photo chosen
  };
  reader.readAsDataURL(file);
}
let modal_pendingPhoto = null;

// Override saveAvatarChoice to handle photo
const _origSaveAvatar = saveAvatarChoice;
// (We modify saveAvatarChoice directly instead)

// ── DISPLAY NAME EDITING ─────────────────────────────────────────────────────
function startEditDisplayName(){
  const row = document.getElementById('display-name-row');
  const editRow = document.getElementById('display-name-edit-row');
  const input = document.getElementById('display-name-input');
  if(!row || !editRow || !input) return;
  input.value = myProfile?.display_name || '';
  row.style.display = 'none';
  editRow.style.display = 'flex';
  input.focus();
}
function cancelEditDisplayName(){
  document.getElementById('display-name-row').style.display = '';
  document.getElementById('display-name-edit-row').style.display = 'none';
}
async function saveDisplayName(){
  const input = document.getElementById('display-name-input');
  const name = input?.value?.trim();
  if(!name || name.length < 2){ toast('Name too short'); return; }
  const myId = getMyId();
  if(!myId) return;
  // Update local state
  if(myProfile) myProfile.display_name = name;
  const m = (leagueState.managers||[]).find(m=>m.id===myId);
  if(m) m.display_name = name;
  await saveLeagueState();
  await db.from('managers').update({display_name:name}).eq('id',myId);
  cancelEditDisplayName();
  renderProfileScreen();
  updateUserChip();
  toast('Name updated!');
}

// ── TEAM NAME EDITING ────────────────────────────────────────────────────────
function startEditTeamName(){
  const row=document.getElementById('team-name-row');
  const editRow=document.getElementById('team-name-edit-row');
  const input=document.getElementById('team-name-input');
  if(!editRow||!input) return;
  input.value=myProfile?.team_name||'';
  row.style.display='none';
  editRow.style.display='flex';
  input.focus();
  input.select();
}
function cancelEditTeamName(){
  document.getElementById('team-name-row').style.display='flex';
  document.getElementById('team-name-edit-row').style.display='none';
}
async function saveTeamName(){
  const input=document.getElementById('team-name-input');
  const name=(input?.value||'').trim();
  if(!name){ toast('Enter a team name'); return; }
  const myId=getMyId();
  if(!myId) return;
  const {error}=await db.from('managers').update({team_name:name}).eq('id',myId);
  if(error){ toast('Could not save'); return; }
  if(myProfile) myProfile.team_name=name;
  const m=(leagueState.managers||[]).find(m=>m.id===myId);
  if(m) m.team_name=name;
  cancelEditTeamName();
  document.getElementById('team-name-value').textContent=name;
  toast('Team name updated!');
}

// ── ADMIN PANEL ──────────────────────────────────────────────────────────────
function openAdminPanel(){
  document.getElementById('admin-panel').classList.add('open');
  renderAdminContent();
}
function closeAdminPanel(){
  document.getElementById('admin-panel').classList.remove('open');
}

async function renderAdminContent(){
  const el=document.getElementById('admin-content');
  if(!el) return;
  // Load all managers
  const {data:managers}=await db.from('managers').select('*').order('created_at');
  el.innerHTML=`
  <div class="section-label" style="padding:0 0 8px">USERS (${managers?.length||0})</div>
  <div class="card" style="padding:0;overflow:hidden;margin:0">
    ${(managers||[]).map(m=>`
    <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--border)">
      ${avatarEl(m.display_name,m.color||'#4a9eff',28,9,m.icon||null,m.photo||null)}
      <div style="flex:1">
        <div style="font-family:var(--pixel);font-size:7px;line-height:1.8;font-weight:600">${m.display_name}</div>
        <div style="font-family:var(--pixel);font-size:5.5px;line-height:1.8;color:var(--text3)">${m.email}</div>
      </div>
      ${m.is_commissioner?'<span style="font-family:var(--pixel);font-size:5px;color:var(--accent3)">⭐ COMM</span>':''}
    </div>`).join('')}
  </div>

  <div class="section-label" style="padding:12px 0 8px">INVITE CODE</div>
  <div class="card" style="margin:0">
    <div style="font-family:var(--pixel);font-size:10px;color:var(--accent3);letter-spacing:2px">${INVITE_CODE}</div>
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin-top:6px">Share this code with new users</div>
  </div>

  <div class="section-label" style="padding:12px 0 8px">LEAGUE ACTIONS</div>
  <div style="display:flex;flex-direction:column;gap:8px">
    <button class="btn btn-primary btn-full" onclick="showActivityReport()">👀 Player Activity</button>
    <button class="btn btn-secondary btn-full" onclick="document.getElementById('admin-fix-pick')?.scrollIntoView({behavior:'smooth',block:'start'})">✍️ Fix a Pick (Duel · Futures · Challenge) ↓</button>
    <button class="btn btn-secondary btn-full" onclick="generateSchedule()">🗓 Generate Schedule</button>
    <button class="btn btn-secondary btn-full" onclick="forceRefreshStats()">🔄 Force Refresh Stats</button>
    <button class="btn btn-secondary btn-full" onclick="runDraftSetup()">🎯 Start Draft</button>
  </div>

  ${renderAdminSignupsSection()}
  ${renderAdminRosterEditorSection()}
  ${renderAdminLineupOverrideSection()}
  ${renderAdminLineupFixSection()}
  ${renderAdminPickFixSection()}
  ${renderAdminDuelSection()}
  ${renderAdminDuelResultEditSection()}
  ${renderAdminDuelWeekPreviewSection()}
  ${renderAdminFuturesSection()}
  <button class="btn btn-full btn-secondary" style="margin-top:14px;border-color:#ffd93d;color:#ffd93d" onclick="previewWeekResults()">🏆 PREVIEW RESULTS SCREEN (ONLY YOU)</button>
  ${renderAdminWlcSection()}
  `;
}

// ── COMMISSIONER: PLAYER ACTIVITY ───────────────────────────────────────────
// Who's actually playing: one row per team with when they were last active, which of the last
// 14 days they showed up, and what they did this week; then a feed of recent actions.
// "Opened the app" is recorded once per day per person (leagueState.seen); everything else
// comes from data the league already keeps. Only the commissioner sees this screen.
function markSeen(){
  try{
    const mid=getMyId(); if(!mid || !leagueState || window.NBA_DEMO || !_shadowJson) return;
    const d=todayYmd(), seen=(leagueState.seen ||= {}), me=(seen[mid] ||= {days:[]});
    if((me.days||[]).includes(d)) return;
    me.days=[...(me.days||[]), d].slice(-30); me.at=new Date().toISOString();
    saveLeagueState();
  }catch(e){ console.warn('[seen]', e); }
}
setInterval(markSeen, 60000); setTimeout(markSeen, 8000);
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') setTimeout(markSeen, 3000); });

function activityEvents(){
  const ev=[], L=leagueState||{}, push=(mid,ts,kind,text)=>{ if(mid!=null && ts) ev.push({mid:String(mid),ts,kind,text}); };
  const etMid = ts => new Date(ts).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour12:false})==='24:00:00' || /T0[45]:00:00\.000Z$/.test(ts);
  for(const [mid,log] of Object.entries(L.activeLog||{})) (log||[]).forEach(e=>{ if(e.ts && !etMid(e.ts)) push(mid,e.ts,'lineup','Changed lineup'); });
  for(const [mid,log] of Object.entries(L.waiverLog||{})) (log||[]).forEach(e=>{ if(e.ts && !e.comm) push(mid,e.ts,'waiver',`${e.type==='drop'?'Dropped':'Added'} ${getPlayer(e.pid)?.name||'a player'}`); });
  for(const [date,d] of Object.entries(L.duels||{})) for(const [mid,ts] of Object.entries(d?.pickedAt||{})) push(mid,ts,'duel',`Daily Duel pick (${date.slice(5)})`);
  for(const [id,f] of Object.entries(L.futures||{})) for(const [mid,ts] of Object.entries(f?.pickedAt||{})) push(mid,ts,'futures',`Futures pick (${id.replace(/^cup\d+-/,'').replace('-',' ').toUpperCase()})`);
  for(const [wk,ls] of Object.entries(L.wlc?.lineups||{})) for(const [mid,e] of Object.entries(ls||{})) if(e?.savedAt) push(mid,e.savedAt,'wlc',`Challenge entry (week of ${wk.slice(5)})`);
  (Array.isArray(L.chat)?L.chat:[]).forEach(c=>push(c.managerId,c.ts,'chat','Chat message'));
  for(const [mid,pr] of Object.entries(L.prefs||{})){ if(pr?.avatar?.at) push(mid,pr.avatar.at,'look','Changed avatar'); if(pr?.themeAt) push(mid,pr.themeAt,'look','Changed theme'); }
  for(const [mid,sn] of Object.entries(L.seen||{})) if(sn?.at) push(mid,sn.at,'seen','Opened the app');
  const seenKey=new Set(); return ev.sort((a,b)=>b.ts.localeCompare(a.ts)).filter(e=>{ const k=e.mid+e.ts.slice(0,19)+e.kind; if(seenKey.has(k)) return false; seenKey.add(k); return true; });
}
function showActivityReport(){
  document.getElementById('activity-modal')?.remove();
  const ev=activityEvents(), now=Date.now(), DAY=864e5, wk=now-7*DAY;
  const etYmd = t => new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
  const days=[...Array(14)].map((_,i)=>etYmd(now-(13-i)*DAY));
  const ago = ts => { const m=Math.round((now-new Date(ts))/6e4); return m<60?`${Math.max(1,m)}m ago`:m<1440?`${Math.round(m/60)}h ago`:`${Math.round(m/1440)}d ago`; };
  const mgrs=(leagueState.managers||[]).filter(m=>m && m.id!=null);
  const name = mid => mgrs.find(m=>String(m.id)===String(mid))?.display_name || `#${mid}`;
  const thisWk = Object.keys(leagueState.wlc?.lineups||{}).sort().pop();
  const rows=mgrs.map(m=>{
    const mine=ev.filter(e=>e.mid===String(m.id)), last=mine[0]?.ts;
    const daySet=new Set(mine.map(e=>etYmd(e.ts))); (leagueState.seen?.[m.id]?.days||[]).forEach(d=>daySet.add(d));
    const wkEv=mine.filter(e=>new Date(e.ts)>=wk), n=k=>wkEv.filter(e=>e.kind===k).length;
    const age = last ? (now-new Date(last))/DAY : 99;
    return {m, last, age, daySet, lineup:n('lineup'), waiver:n('waiver'), duel:n('duel'), fut:n('futures'), wlc: !!leagueState.wlc?.lineups?.[thisWk]?.[m.id]?.saved, active:daySet.size};
  }).sort((a,b)=>(a.age-b.age));
  const dot = c => `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${c};margin-right:6px;vertical-align:1px"></span>`;
  const col = a => a<1?'#39ff6a':a<3?'#ffd93d':'#ff3b5c';
  const P='font-family:var(--pixel);';
  const m=document.createElement('div'); m.id='activity-modal'; m.className='modal-overlay'; m.style.display='flex';
  m.onclick=e=>{ if(e.target===m) m.remove(); };
  m.innerHTML=`<div class="modal-box" style="max-width:520px;width:calc(100% - 24px);max-height:86vh;overflow-y:auto">
    <div style="${P}font-size:9px;color:var(--accent1);margin-bottom:6px">PLAYER ACTIVITY</div>
    <div style="${P}font-size:5.5px;line-height:1.9;color:var(--text3);margin-bottom:12px">Only you can see this. Last 14 days; counts are the last 7. "Opened the app" is tracked from today on.</div>
    ${rows.map(r=>`<div style="padding:10px 0;border-top:1px solid var(--border)">
      <div style="display:flex;align-items:center;gap:8px;${P}font-size:7px">${dot(col(r.age))}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtmlBB(r.m.display_name||'')}<span style="color:var(--text3);font-size:5.5px"> · ${escHtmlBB(r.m.team_name||'')}</span></span><span style="color:${col(r.age)};font-size:6px;white-space:nowrap">${r.last?ago(r.last):'NEVER'}</span></div>
      <div style="display:flex;gap:2px;margin:8px 0 7px 13px">${days.map(d=>`<span title="${d}" style="flex:1;max-width:16px;height:9px;border-radius:2px;background:${r.daySet.has(d)?'var(--accent1)':'var(--bg3)'}"></span>`).join('')}<span style="${P}font-size:5px;color:var(--text3);margin-left:6px;white-space:nowrap">${r.active}/14 DAYS</span></div>
      <div style="${P}font-size:5.5px;color:var(--text2);margin-left:13px;line-height:1.8">LINEUP ${r.lineup} · ADD/DROP ${r.waiver} · DUEL ${r.duel}/7 · FUTURES ${r.fut} · CHALLENGE ${r.wlc?'✓':'—'}</div>
    </div>`).join('')}
    <div style="${P}font-size:7px;color:var(--accent1);margin:16px 0 8px">RECENT ACTIONS</div>
    ${ev.filter(e=>e.kind!=='seen').slice(0,40).map(e=>`<div style="display:flex;gap:8px;${P}font-size:5.5px;line-height:1.7;padding:5px 0;border-top:1px solid var(--border)"><span style="color:var(--text3);width:52px;flex:none">${ago(e.ts)}</span><span style="color:var(--text1);width:70px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtmlBB(name(e.mid))}</span><span style="color:var(--text2)">${escHtmlBB(e.text)}</span></div>`).join('')}
    <button class="btn btn-secondary btn-full" style="margin-top:14px" onclick="document.getElementById('activity-modal').remove()">CLOSE</button>
  </div>`;
  document.body.appendChild(m);
}

// ── COMMISSIONER: ROSTER EDITOR ─────────────────────────────────────────────
// Add / drop / IR any player on any team (to fix lost moves). Doesn't use the team's
// weekly adds; shows in the Transaction Log marked as a commissioner move.
let adminRosterTeam = null;
function renderAdminRosterEditorSection(){
  const mgrs = allManagers();
  if(!mgrs.length) return '';
  if(!adminRosterTeam || !mgrs.some(m=>String(m.id)===String(adminRosterTeam))) adminRosterTeam = mgrs[0].id;
  const mid = adminRosterTeam;
  const roster = (leagueState.rosters||{})[mid]||[];
  const ir = getIrSlot(mid);
  const nonIr = roster.filter(id=>String(id)!==String(ir)).length;
  const owned = new Map(); Object.entries(leagueState.rosters||{}).forEach(([k,v])=>v.forEach(id=>owned.set(String(id),k)));
  const sel = 'background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);padding:6px;width:100%;margin-bottom:6px';
  const btn = (c,label,fn) => `<button onclick="${fn}" style="background:transparent;border:1px solid ${c};color:${c};border-radius:4px;font-family:var(--pixel);font-size:5px;padding:4px 6px;cursor:pointer">${label}</button>`;
  return `
  <div class="section-label" style="padding:12px 0 8px">🛠 ROSTER EDITOR</div>
  <div class="card" style="margin:0">
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin-bottom:8px">Add, drop or IR any player on any team. Doesn't use the team's weekly adds. To credit points from a past day afterwards, use FIX PAST LINEUPS below.</div>
    <select style="${sel}" onchange="adminRosterTeam=this.value;renderAdminContent()">
      ${mgrs.map(m=>`<option value="${m.id}" ${String(m.id)===String(mid)?'selected':''}>${teamLabel(m)}</option>`).join('')}
    </select>
    <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin:2px 0 6px">${nonIr}/${ROSTER_SIZE} PLAYERS${ir?' · 1 ON IR':''}</div>
    ${roster.map(pid=>{ const p=getPlayer(pid); if(!p) return ''; const onIr=String(pid)===String(ir);
      return `<div style="display:flex;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid var(--border)">
        <span style="flex:1;min-width:0;font-family:var(--pixel);font-size:6px;color:var(--text1)">${p.name}${onIr?' <span style="color:#805ad5">IR</span>':''}${injuryBadgeHtml(p.name)}</span>
        ${onIr ? btn('#805ad5','OFF IR',`adminRosterIr('${mid}',null)`) : (!ir ? btn('#805ad5','→ IR',`adminRosterIr('${mid}',${pid})`) : '')}
        ${btn('#ffd93d','DROP',`adminRosterDrop('${mid}',${pid})`)}
      </div>`; }).join('')}
    <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin:10px 0 4px">ADD PLAYER</div>
    <input id="adm-add-player" list="adm-add-list" placeholder="Type a name…" style="${sel}"/>
    <datalist id="adm-add-list">${PLAYERS.filter(p=>!owned.has(String(p.id))).map(p=>`<option value="${p.name}">${p.team}</option>`).join('')}</datalist>
    <button class="btn btn-primary btn-full" onclick="adminRosterAdd('${mid}')">➕ ADD TO ${teamLabel(mgrs.find(m=>String(m.id)===String(mid))).toUpperCase()}</button>
  </div>`;
}
function _commLog(mid, pid, type){
  if(!leagueState.waiverLog) leagueState.waiverLog = {};
  if(!leagueState.waiverLog[mid]) leagueState.waiverLog[mid] = [];
  leagueState.waiverLog[mid].push({pid, date:todayStr(), type, ts:new Date().toISOString(), comm:true});
}
async function adminRosterAdd(mid){ return withLineupWrites(()=>_adminRosterAdd(mid)); }
async function _adminRosterAdd(mid){
  const name = (document.getElementById('adm-add-player')?.value||'').trim();
  const p = PLAYERS.find(x=>x.name===name) || PLAYERS.find(x=>normName(x.name)===normName(name));
  if(!p){ toast('Pick a player from the list'); return; }
  await pullLeagueState();
  const owner = Object.entries(leagueState.rosters||{}).find(([k,v])=>v.map(String).includes(String(p.id)));
  if(owner){ toast(`${p.name} is already on a roster — drop him there first`); return; }
  const roster = (leagueState.rosters[mid] = leagueState.rosters[mid]||[]);
  const ir = getIrSlot(mid);
  if(roster.filter(id=>String(id)!==String(ir)).length >= ROSTER_SIZE){ toast('Roster is full — drop someone first'); return; }
  roster.push(p.id);
  if(!leagueState.inactive) leagueState.inactive = {};
  leagueState.inactive[mid] = [...(leagueState.inactive[mid]||[]), p.id];
  _commLog(mid, p.id, 'add');
  await saveLeagueState();
  toast(`${p.name} added ✓`); renderAdminContent();
}
async function adminRosterDrop(mid, pid){ return withLineupWrites(()=>_adminRosterDrop(mid, pid)); }
async function _adminRosterDrop(mid, pid){
  const p = getPlayer(pid);
  await pullLeagueState();
  leagueState.rosters[mid] = (leagueState.rosters[mid]||[]).filter(id=>String(id)!==String(pid));
  if(leagueState.active?.[mid]) leagueState.active[mid] = leagueState.active[mid].filter(id=>String(id)!==String(pid));
  if(leagueState.inactive?.[mid]) leagueState.inactive[mid] = leagueState.inactive[mid].filter(id=>String(id)!==String(pid));
  if(String(getIrSlot(mid))===String(pid)) leagueState.ir[mid] = null;
  _commLog(mid, pid, 'drop');
  await saveLeagueState();
  toast(`${p?.name||'Player'} dropped ✓`); renderAdminContent();
}
async function adminRosterIr(mid, pid){ return withLineupWrites(()=>_adminRosterIr(mid, pid)); }
async function _adminRosterIr(mid, pid){
  await pullLeagueState();
  if(!leagueState.ir) leagueState.ir = {};
  if(pid!=null){
    leagueState.ir[mid] = pid;
    if(leagueState.active?.[mid]) leagueState.active[mid] = leagueState.active[mid].filter(id=>String(id)!==String(pid));
    if(leagueState.inactive?.[mid]) leagueState.inactive[mid] = leagueState.inactive[mid].filter(id=>String(id)!==String(pid));
  } else {
    const back = leagueState.ir[mid]; leagueState.ir[mid] = null;
    if(back!=null){ if(!leagueState.inactive) leagueState.inactive = {}; leagueState.inactive[mid] = [...(leagueState.inactive[mid]||[]), back]; }
  }
  await saveLeagueState();
  toast(pid!=null ? `${getPlayer(pid)?.name} → IR ✓` : 'Moved off IR ✓'); renderAdminContent();
}

// ── COMMISSIONER: LINEUP OVERRIDE ───────────────────────────────────────────
// Swap a bench player into a team's active lineup right now, ignoring the
// tip-off lock (for disputes like a swap that didn't save). Counts for all of
// today: the activated player's whole game today counts (live now, and via the
// lineup history once his final stats save); the benched player earns nothing today.
let adminOvTeam = null;
function renderAdminLineupOverrideSection(){
  const mgrs = allManagers();
  if(!mgrs.length) return '';
  if(!adminOvTeam || !mgrs.some(m=>String(m.id)===String(adminOvTeam))) adminOvTeam = mgrs[0].id;
  const mid = adminOvTeam;
  const roster = (leagueState.rosters||{})[mid]||[];
  const ir = getIrSlot(mid);
  const active = (leagueState.active||{})[mid] || autoActiveFor(mid);
  const bench = roster.filter(pid=>!active.map(String).includes(String(pid)) && String(pid)!==String(ir));
  const opt = pid => { const p=getPlayer(pid); return p?`<option value="${pid}">${p.name} (${p.team})</option>`:''; };
  const sel = 'background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);padding:6px;width:100%;margin-bottom:6px';
  return `
  <div class="section-label" style="padding:12px 0 8px">🔧 LINEUP OVERRIDE</div>
  <div class="card" style="margin:0">
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin-bottom:8px;line-height:1.5">Move a player into a team's active lineup now, even if his game has already tipped off. His full game today counts for the team. The player moved to the bench earns nothing today.</div>
    <select style="${sel}" onchange="adminOvTeam=this.value;renderAdminContent()">
      ${mgrs.map(m=>`<option value="${m.id}" ${String(m.id)===String(mid)?'selected':''}>${teamLabel(m)}</option>`).join('')}
    </select>
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin:4px 0">Move to BENCH ${active.length<ACTIVE_SIZE?'(optional — lineup has an open spot)':''}</div>
    <select id="ov-out" style="${sel}">${active.length<ACTIVE_SIZE?'<option value="">— nobody —</option>':''}${active.map(opt).join('')}</select>
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin:4px 0">Move to ACTIVE</div>
    <select id="ov-in" style="${sel}">${bench.length?bench.map(opt).join(''):'<option value="">No bench players</option>'}</select>
    <button class="btn btn-primary btn-full" style="margin-top:6px" onclick="adminLineupOverride()">✅ APPLY SWAP</button>
  </div>`;
}

async function adminLineupOverride(){ return withLineupWrites(()=>_adminLineupOverride()); }
async function _adminLineupOverride(){
  const mid = adminOvTeam;
  const outPid = document.getElementById('ov-out')?.value || '';
  const inPid = document.getElementById('ov-in')?.value || '';
  if(!inPid){ toast('Pick a player to activate'); return; }
  await loadLeagueState(); // apply to the freshest saved lineup
  const num = x => isNaN(x) ? x : Number(x);
  let active = [...((leagueState.active||{})[mid] || autoActiveFor(mid))];
  if(outPid) active = active.filter(id=>String(id)!==String(outPid));
  if(active.length >= ACTIVE_SIZE){ toast(`Lineup full — choose someone to bench`); return; }
  if(!active.map(String).includes(String(inPid))) active.push(num(inPid));
  if(!leagueState.active) leagueState.active = {};
  if(!leagueState.inactive) leagueState.inactive = {};
  leagueState.active[mid] = active;
  const inactive = ((leagueState.inactive||{})[mid]||[]).filter(id=>String(id)!==String(inPid));
  if(outPid && !inactive.map(String).includes(String(outPid))) inactive.push(num(outPid));
  leagueState.inactive[mid] = inactive;
  await saveLeagueState(); // also records the change in the lineup history
  const pin = getPlayer(num(inPid)), pout = outPid ? getPlayer(num(outPid)) : null;
  toast(`${pin?.name||'Player'} activated${pout?`, ${pout.name} benched`:''} ✓`);
  renderAdminContent(); renderLineupPreview(); renderMyRosterList();
  if(document.getElementById('rosters-content')) renderRostersScreen();
}

// ── COMMISSIONER: FIX A PICK ────────────────────────────────────────────────
// Enter (or change) someone's Daily Duel or Futures pick, even after the lock — for picks
// that didn't save. A settled Duel replays everyone's streaks afterwards.
let _pfMid = null, _pfKind = 'duel', _pfKey = null;
function renderAdminPickFixSection(){
  const mgrs = [...allManagers()].sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name)));
  if(_pfMid==null) _pfMid = String(getMyId());
  const duelKeys = Object.keys(leagueState.duels||{}).sort().reverse().slice(0,21);
  const futs = FUTURES_DUELS;
  if(_pfKind==='duel' && !duelKeys.includes(_pfKey)) _pfKey = duelKeys[0] || null;
  if(_pfKind==='fut' && !futs.some(f=>f.id===_pfKey)) _pfKey = (futuresNow()[0] || futs[0])?.id || null;
  const wlcKeys = Object.keys(leagueState.wlc?.weeks||{}).filter(k=>!leagueState.wlc.weeks[k].testers).sort().reverse().slice(0,4);
  if(_pfKind==='wlc' && !wlcKeys.includes(_pfKey)) _pfKey = wlcKeys[0] || null;
  const sel = 'width:100%;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text1);padding:7px;font-family:var(--pixel);font-size:6px;margin-bottom:6px';
  const dayName = dk => { const [y,m,d]=dk.split('-').map(Number); return new Date(y,m-1,d,12).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}); };
  let choices = '', cur = null, note = '';
  if(_pfKind==='duel' && _pfKey){
    const d = leagueState.duels[_pfKey];
    const lab = n => d.type==='team' ? (n===1?d.team1:d.team2) : (getPlayer(n===1?d.pid1:d.pid2)?.name || '?');
    cur = d.picks?.[_pfMid] ?? d.picks?.[Number(_pfMid)];
    choices = [1,2].map(n=>`<button class="btn ${String(cur)===String(n)?'btn-primary':'btn-secondary'}" style="flex:1;font-size:6px" onclick="adminFixPick(${n})">${escHtmlBB(lab(n))}</button>`).join('');
    note = d.result!=null ? 'SETTLED · STREAKS WILL BE REPLAYED' : isDuelLocked(d) ? 'LOCKED · YOU CAN STILL ENTER IT' : 'OPEN';
  } else if(_pfKind==='wlc' && _pfKey){
    const w = leagueState.wlc?.weeks?.[_pfKey], L = leagueState.wlc?.lineups?.[_pfKey]?.[_pfMid] || leagueState.wlc?.lineups?.[_pfKey]?.[Number(_pfMid)];
    const picks = L?.picks || [], price = n => (w?.pool||[]).find(p=>p.n===n)?.salary || 0;
    const left = 15 - picks.reduce((a,n)=>a+price(n),0);
    cur = picks.length ? `${picks.join(', ')} ($${15-left})` : null;
    choices = picks.map(n=>`<button class="btn btn-primary" style="font-size:6px" onclick="adminFixPick(${JSON.stringify('-'+n).replace(/"/g,'&quot;')})">✕ ${escHtmlBB(n)}</button>`).join('')
      + (picks.length<5 ? (w?.pool||[]).filter(p=>!picks.includes(p.n) && p.salary<=left).sort((a,b)=>b.salary-a.salary || a.n.localeCompare(b.n))
          .map(p=>`<button class="btn btn-secondary" style="font-size:6px" onclick="adminFixPick(${JSON.stringify('+'+p.n).replace(/"/g,'&quot;')})">+ ${escHtmlBB(p.n)} $${p.salary}</button>`).join('') : '');
    note = `${picks.length}/5 PLAYERS · $${left} LEFT · ${w?.status==='final'?'FINAL · RESULTS WON\'T REDO':w?.tipoffTime && Date.now()>=new Date(w.tipoffTime) ? 'LOCKED · YOU CAN STILL EDIT IT' : 'OPEN'}`;
  } else if(_pfKind==='fut' && _pfKey){
    const f = futs.find(x=>x.id===_pfKey), st = futureState(f);
    cur = st.picks?.[_pfMid];
    choices = f.options.map(o=>`<button class="btn ${cur===o?'btn-primary':'btn-secondary'}" style="flex:1;min-width:52px;font-size:6px" onclick="adminFixPick('${o}')">${o}</button>`).join('');
    note = st.result ? 'SETTLED' : futLocked(f) ? 'LOCKED · YOU CAN STILL ENTER IT' : 'OPEN';
  }
  return `
  <div class="section-label" id="admin-fix-pick" style="padding:12px 0 8px;scroll-margin-top:12px">✍️ FIX A PICK</div>
  <div class="card" style="margin:0">
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin-bottom:8px">Enter a pick that didn't save, even after the lock.</div>
    <select style="${sel}" onchange="_pfMid=this.value;renderAdminContent()">${mgrs.map(m=>`<option value="${m.id}" ${String(m.id)===String(_pfMid)?'selected':''}>${escHtmlBB(m.display_name)}</option>`).join('')}</select>
    <select style="${sel}" onchange="_pfKind=this.value;_pfKey=null;renderAdminContent()"><option value="duel" ${_pfKind==='duel'?'selected':''}>Daily Duel</option><option value="fut" ${_pfKind==='fut'?'selected':''}>Futures Duel</option><option value="wlc" ${_pfKind==='wlc'?'selected':''}>Weekly Challenge lineup</option></select>
    <select style="${sel}" onchange="_pfKey=this.value;renderAdminContent()">${_pfKind==='duel'
      ? duelKeys.map(k=>`<option value="${k}" ${k===_pfKey?'selected':''}>${dayName(k)} · ${escHtmlBB(leagueState.duels[k].theme||'Duel')}</option>`).join('')
      : _pfKind==='wlc' ? wlcKeys.map(k=>`<option value="${k}" ${k===_pfKey?'selected':''}>Week of ${dayName(k)} · ${escHtmlBB(leagueState.wlc.weeks[k].theme||'Challenge')}</option>`).join('')
      : futs.map(f=>`<option value="${f.id}" ${f.id===_pfKey?'selected':''}>${escHtmlBB(f.title)}</option>`).join('')}</select>
    <div style="font-family:var(--pixel);font-size:5px;color:var(--accent3);margin:2px 0 6px">${note}${cur!=null?` · CURRENT PICK: ${escHtmlBB(String(cur))}`:' · NO PICK YET'}</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${choices}</div>
  </div>`;
}
async function adminFixPick(v){
  const mid = String(_pfMid), who = (allManagers().find(m=>String(m.id)===mid)||{}).display_name || mid;
  if(_pfKind==='wlc'){
    const w = leagueState.wlc?.weeks?.[_pfKey]; if(!w) return;
    const all = (leagueState.wlc.lineups ||= {})[_pfKey] ||= {};
    const L = all[mid] ||= {picks:[], swaps:[], saved:true, savedAt:new Date().toISOString()};
    const name = String(v).slice(1), price = n => (w.pool||[]).find(p=>p.n===n)?.salary || 0;
    if(String(v)[0]==='-') L.picks = L.picks.filter(n=>n!==name);
    else {
      const left = 15 - L.picks.reduce((a,n)=>a+price(n),0);
      if(L.picks.length>=5 || price(name)>left || L.picks.includes(name)){ toast('Doesn\'t fit: 5 players, $15'); return; }
      L.picks = [...L.picks, name];
    }
    L.saved = true; L.fixedBy = 'commissioner';
    renderAdminContent();
    await saveLeagueState();
    toast(_lastSaveOk===false ? '⚠ Did not save — try again' : `✓ ${who}: Challenge lineup updated`);
    renderAdminContent(); if(currentScreen==='wlc') renderWlcScreen();
    return;
  }
  if(_pfKind==='duel'){
    const d = leagueState.duels?.[_pfKey]; if(!d) return;
    if(!d.picks) d.picks = {}; if(!d.pickedAt) d.pickedAt = {};
    delete d.picks[Number(mid)];
    d.picks[mid] = v; d.pickedAt[mid] = d.pickedAt[mid] || new Date().toISOString();
    renderAdminContent();
    await saveLeagueState();
    if(d.result!=null) await recalcDuelStreaks();
  } else {
    const f = FUTURES_DUELS.find(x=>x.id===_pfKey); if(!f) return;
    if(!leagueState.futures) leagueState.futures = {};
    const st = leagueState.futures[f.id] ||= {picks:{}, pickedAt:{}};
    st.picks = {...(st.picks||{}), [mid]: v}; st.pickedAt = {...(st.pickedAt||{}), [mid]: st.pickedAt?.[mid] || new Date().toISOString()};
    renderAdminContent();
    await saveLeagueState();
  }
  toast(_lastSaveOk===false ? '⚠ Did not save — try again' : `✓ ${who}: pick saved`);
  renderAdminContent(); renderDuelCard(); if(currentScreen==='duel') renderDuelScreen();
}

// ── COMMISSIONER: FIX PAST LINEUPS ──────────────────────────────────────────
// Lists every player with saved stats on a date, per team, with a checkbox for
// "was active that day". Saving writes leagueState.lineupOverrides[date][mid].
let adminLineupFixDate = (()=>{ const d=new Date(new Date().toLocaleString('en-US',{timeZone:'America/New_York'})); d.setDate(d.getDate()-1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();   // yesterday (ET)
function renderAdminLineupFixSection(){
  const dateStr = adminLineupFixDate.replace(/-/g,'');
  const stats = Object.values(leagueState.playerStats||{}).filter(v=>String(v.date)===dateStr);
  const fpByPid = {};
  for(const v of stats) fpByPid[v.pid] = (fpByPid[v.pid]||0) + (v.fp||0);
  const teams = allManagers().map(m=>{
    const mid = m.id;
    const counted = new Set(activeLineupOnDate(mid, dateStr).map(String));
    const pool = new Set([...((leagueState.rosters||{})[mid]||[]), ...activeLineupOnDate(mid, dateStr)].map(String));
    const rows = [...pool].filter(pid=>fpByPid[pid]!==undefined).map(pid=>{
      const p = getPlayer(Number(pid)) || getPlayer(pid);
      return {pid, name:p?.name||pid, fp:fpByPid[pid], on:counted.has(pid)};
    }).sort((a,b)=>b.fp-a.fp);
    return {m, rows};
  });
  const fixed = !!(leagueState.lineupOverrides||{})[dateStr];
  return `
  <div class="section-label" style="padding:12px 0 8px">📋 FIX PAST LINEUPS</div>
  <div class="card" style="margin:0">
    <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin-bottom:8px;line-height:1.5">
      Check every player who was <b>ACTIVE</b> on this date. Checked players' FP count toward their team; unchecked don't.
      ${fixed?'<br><span style="color:var(--accent2)">✓ This date has been reviewed before.</span>':''}
    </div>
    <input type="date" value="${adminLineupFixDate}" onchange="adminLineupFixDate=this.value;renderAdminContent()"
      style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);padding:6px;margin-bottom:8px"/>
    ${stats.length ? teams.map(({m,rows})=>`
      <div style="margin-top:10px">
        <div style="font-family:var(--pixel);font-size:6px;color:var(--accent3);margin-bottom:4px">${m.team_name||m.display_name}</div>
        ${rows.length ? rows.map(r=>`
          <label style="display:flex;align-items:center;gap:8px;padding:4px 0;font-family:var(--pixel);font-size:6.5px;line-height:1.8;cursor:pointer">
            <input type="checkbox" class="lineup-fix-cb" data-mid="${m.id}" data-pid="${r.pid}" ${r.on?'checked':''}/>
            <span style="flex:1">${r.name}</span>
            <span style="font-family:var(--pixel);font-size:6px;color:var(--accent3)">${fpT(r.fp)} FP</span>
            ${r.on?'':'<span style="font-family:var(--pixel);font-size:5px;color:#e53e3e">NOT COUNTED</span>'}
          </label>`).join('') : '<div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3)">No rostered players with stats</div>'}
      </div>`).join('')
    : '<div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3)">No saved stats for this date.</div>'}
    ${stats.length?`<button class="btn btn-primary btn-full" style="margin-top:12px" onclick="adminSaveLineupFix()">💾 SAVE LINEUPS FOR ${adminLineupFixDate}</button>`:''}
  </div>`;
}

async function adminSaveLineupFix(){
  const dateStr = adminLineupFixDate.replace(/-/g,'');
  // Read checkbox state before reloading (reload re-renders nothing, but be safe)
  const boxes = [...document.querySelectorAll('.lineup-fix-cb')].map(cb=>({mid:cb.dataset.mid, pid:cb.dataset.pid, on:cb.checked}));
  await loadLeagueState(); // work on fresh saved state
  const ov = {};
  for(const m of allManagers()){
    // Start from current best guess, then apply the commissioner's checkboxes
    const set = new Set(activeLineupOnDate(m.id, dateStr).map(String));
    for(const b of boxes.filter(b=>String(b.mid)===String(m.id))){
      if(b.on) set.add(b.pid); else set.delete(b.pid);
    }
    ov[m.id] = [...set].map(x=>isNaN(x)?x:Number(x));
  }
  if(!leagueState.lineupOverrides) leagueState.lineupOverrides = {};
  leagueState.lineupOverrides[dateStr] = ov;
  await saveLeagueState();
  toast(`Lineups for ${adminLineupFixDate} saved — team totals updated ✓`);
  renderAdminContent();
  renderHomeScreen();
}


// ── SCHEDULE GENERATION ──────────────────────────────────────────────────────
function generateSchedule(){
  const managers=leagueState.managers||[];
  if(managers.length<2){ toast('Need at least 2 managers'); return; }
  const schedule={};
  for(const run of RUNS){
    schedule[run.id]=buildRoundRobinSchedule(managers.map(m=>m.id), run.id);
  }
  leagueState.schedule=schedule;
  saveLeagueState();
  toast('Schedule generated!');
  renderAdminContent();
}

function buildRoundRobinSchedule(teams, runId){
  // Build one full round-robin (9 weeks for 10 teams), then repeat until run ends
  const run = RUNS.find(r=>r.id===runId);
  const n=teams.length;
  const list=[...teams];
  const hasBye=n%2!==0;
  if(hasBye) list.push(null);
  const numRounds=list.length-1;
  const baseRounds=[];
  for(let r=0;r<numRounds;r++){
    const week=[];
    for(let i=0;i<list.length/2;i++){
      const h=list[i], a=list[list.length-1-i];
      if(h!==null && a!==null) week.push({home:h,away:a});
    }
    baseRounds.push(week);
    list.splice(1,0,list.pop());
  }
  if(!run) return baseRounds;
  // Compute how many weeks fit in this run
  const totalWeeks=runWeekCount(runId); // Mon–Sun weeks touching the run
  // Tile the base rounds to fill all weeks
  const rounds=[];
  for(let w=0;w<totalWeeks;w++){
    rounds.push(baseRounds[w % baseRounds.length]);
  }
  return rounds;
}

async function forceRefreshStats(){
  toast('Refreshing stats…');
  await refreshLiveStats();
  toast('Stats refreshed!');
}

async function runDraftSetup(){
  toast('Draft setup coming soon!');
}

// ── RENDER ───────────────────────────────────────────────────────────────────
function render(){
  if(currentScreen==='home') renderHomeScreen();
  else if(currentScreen==='fantasy') renderFantasyScreen();
  else if(currentScreen==='roster') renderRosterScreen();
  else if(currentScreen==='profile') renderProfileScreen();
}

// ── CHIP UI ──────────────────────────────────────────────────────────────────
function updateUserChip(){
  if(!myProfile) return;
  const el=document.getElementById('chip-avatar');
  if(el){
    if(paintBallBox(el, myProfile.photo)){
    } else if(myProfile.photo){
      el.style.background=myProfile.color||'#4a9eff';
      el.style.backgroundImage=`url(${myProfile.photo})`;
      el.style.backgroundSize='cover';
      el.style.backgroundPosition='center';
      el.textContent='';
      el.style.fontSize='';
    } else if(myProfile.icon){
      el.style.background=myProfile.color||'#4a9eff';
      el.style.fontSize='18px';
      el.style.color='inherit';
      el.textContent=myProfile.icon;
    } else {
      el.style.background=myProfile.color||'#4a9eff';
      el.style.fontSize='';
      el.style.color='#000';
      el.textContent=initials(myProfile.display_name||'?');
    }
  }
}

// ── CHAT ─────────────────────────────────────────────────────────────────────
let chatPollTimer = null;
const CHAT_POLL_MS = 30_000;
const CHAT_LAST_SEEN_KEY = 'chat-last-seen-2027';

function getChatLastSeen(){
  try{ return localStorage.getItem(CHAT_LAST_SEEN_KEY) || ''; }
  catch(e){ return ''; }
}
function setChatLastSeen(ts){
  try{ localStorage.setItem(CHAT_LAST_SEEN_KEY, ts); }catch(e){}
}

function updateChatBadge(){
  const badge = document.getElementById('chat-badge');
  if(!badge) return;
  const msgs = leagueState?.chat || [];
  const lastSeen = getChatLastSeen();
  const myId = getMyId();
  const hasNew = msgs.some(m => m.ts > lastSeen && m.managerId !== myId);
  badge.style.display = hasNew ? 'block' : 'none';
}

function openChat(){
  const panel = document.getElementById('chat-panel');
  if(!panel) return;
  panel.classList.add('open');
  renderChatMessages();
  // Mark all as seen
  const msgs = leagueState?.chat || [];
  if(msgs.length){
    setChatLastSeen(msgs[msgs.length-1].ts);
  }
  updateChatBadge();
  // Scroll to bottom
  setTimeout(()=>{
    const el = document.getElementById('chat-messages');
    if(el) el.scrollTop = el.scrollHeight;
  }, 50);
  // Focus input
  setTimeout(()=>{ document.getElementById('chat-input')?.focus(); }, 300);
}

function closeChat(){
  document.getElementById('chat-panel')?.classList.remove('open');
}

function renderChatMessages(){
  const el = document.getElementById('chat-messages');
  if(!el) return;
  const msgs = leagueState?.chat || [];
  const myId = getMyId();
  const managers = leagueState?.managers || [];

  if(!msgs.length){
    el.innerHTML = `<div style="text-align:center;padding:40px 16px;font-family:var(--pixel);font-size:6px;color:var(--text3)">NO MESSAGES YET<br/><br/>BE THE FIRST TO TALK TRASH 🗑️</div>`;
    return;
  }

  el.innerHTML = msgs.map(m=>{
    const mine = m.managerId === myId;
    const mgr = managers.find(x=>x.id===m.managerId);
    const name = mgr?.display_name || 'Unknown';
    const color = mgr?.color || '#4a9eff';
    const time = new Date(m.ts).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
    const dateStr = new Date(m.ts).toLocaleDateString('en-US',{month:'short',day:'numeric'});
    const avatar = avatarEl(name, color, 26, 6, mgr?.icon||null, mgr?.photo||null);
    return `
      <div class="chat-msg${mine?' mine':''}">
        ${!mine ? avatar : ''}
        <div>
          ${!mine ? `<div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-bottom:3px">${name}</div>` : ''}
          <div class="chat-msg-bubble">${escapeHtml(m.text)}</div>
          <div class="chat-msg-meta">${dateStr} · ${time}</div>
        </div>
        ${mine ? avatar : ''}
      </div>`;
  }).join('');
}

function escapeHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function sendChatMessage(){
  const input = document.getElementById('chat-input');
  const text = (input?.value||'').trim();
  if(!text) return;
  const mid = getMyId();
  if(!mid){ toast('Sign in to chat!'); return; }
  const msg = { id: Date.now().toString(36)+Math.random().toString(36).slice(2,6), managerId:mid, text, ts: new Date().toISOString() };
  if(!leagueState.chat) leagueState.chat = [];
  leagueState.chat.push(msg);
  // Trim to last 200 messages
  if(leagueState.chat.length > 200) leagueState.chat = leagueState.chat.slice(-200);
  if(input) input.value = '';
  await saveLeagueState();
  setChatLastSeen(msg.ts);
  renderChatMessages();
  updateChatBadge();
  setTimeout(()=>{
    const el = document.getElementById('chat-messages');
    if(el) el.scrollTop = el.scrollHeight;
  }, 30);
}

async function pollChat(){
  try{
    await loadLeagueState();
    const panel = document.getElementById('chat-panel');
    const isOpen = panel?.classList.contains('open');
    if(isOpen){
      renderChatMessages();
      const msgs = leagueState?.chat || [];
      if(msgs.length) setChatLastSeen(msgs[msgs.length-1].ts);
    }
    updateChatBadge();
  }catch(e){}
}

function startChatPoll(){
  if(chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(pollChat, CHAT_POLL_MS);
}

// ── GAME TICKER ──────────────────────────────────────────────────────────────
const TICKER_REFRESH_MS = 60_000; // refresh every minute
let tickerTimer = null;

async function startTicker(){
  await fetchAndRenderTicker();
  tickerTimer = setInterval(fetchAndRenderTicker, TICKER_REFRESH_MS);
}

async function fetchAndRenderTicker(){
  const nowET       = new Date(new Date().toLocaleString('en-US',{timeZone:'America/New_York'}));
  const etHour      = nowET.getHours();
  const todayET     = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
  const yesterdayET = new Date(Date.now()-86400000).toLocaleDateString('en-CA',{timeZone:'America/New_York'});

  const showYesterday = etHour < 9;
  const datesToFetch  = [todayET, yesterdayET];  // the home scoreboard needs today's slate even in the morning
  const fmt = d => d.slice(0,10).replace(/-/g,'');

  // Always fetch ESPN for accurate ISO game times (BDL /games has no time field)
  let espnEvents = [];
  try{
    for(const d of datesToFetch){
      try{
        const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${fmt(d)}`);
        if(res.ok){ const data=await res.json(); espnEvents=espnEvents.concat(data.events||[]); }
      }catch(e){}
    }
  }catch(e){}

  // Build teamTimeMap: abbr → "7:30 PM ET" from ESPN ISO datetimes
  const teamTimeMap = {};
  for(const ev of espnEvents){
    const comp = ev.competitions?.[0];
    if(!comp) continue;
    const isoDate = ev.date || comp.date;
    if(!isoDate) continue;
    // Convert UTC ISO to ET time string
    const timeStr = new Date(isoDate).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) + ' ET';
    for(const t of (comp.competitors||[])){
      const abbr = espnToAbbr(t.team?.abbreviation?.toUpperCase());
      if(abbr) teamTimeMap[abbr] = timeStr;
    }
  }

  // Use ESPN for rendering — it has live scores, final scores, and accurate game times.
  // BDL /games doesn't update live scores fast enough for the ticker.
  renderTicker(espnEvents, todayET, showYesterday);
  // todayGamesCache is now populated — redraw lineup views so game info/scores are current
  renderLineupPreview();
  try{ renderOptimizeAlert(); }catch(e){}
  renderMyRosterList();

  // Auto-settle team-win duels now that todayGamesCache is populated with final scores
  try {
    const todayK = todayKey();
    const yesterdayK = getPrevDateKey(todayK);
    for(const dk of [todayK, yesterdayK]){
      const d = (leagueState.duels||{})[dk];
      if(d && d.stat === 'team' && (d.result===null || d.result===undefined)){
        autoSettleDuelFromStats(dk, false).then(settled => {
          if(settled) { renderDuelCard(); if(currentScreen==='duel') renderDuelScreen(); }
        });
      }
    }
  } catch(e){ console.warn('Auto-settle team duel error:', e); }
}

// Render ticker from BDL /games response
// showYesterday: when true (before 9 AM ET) only show yesterday's finals, no upcoming times
function renderTickerBdl(games, todayDate, showYesterday, teamTimeMap={}){
  const el    = document.getElementById('game-ticker');
  const track = document.getElementById('ticker-track');
  if(!el || !track) return;

  // Sort: live first, then today upcoming, then finals
  const order = g => g.status==='In Progress' ? 0 : (g.status==='Final'||g.status?.startsWith('Final')) ? 2 : 1;
  games.sort((a,b)=>order(a)-order(b));

  let html = buildTickerDraftHtml(); // draft window items

  // Get game time: prefer ESPN teamTimeMap (has full ISO datetime), BDL g.date is date-only
  const getTime = g => {
    const away = g.visitor_team?.abbreviation?.toUpperCase();
    const home = g.home_team?.abbreviation?.toUpperCase();
    return teamTimeMap[away] || teamTimeMap[home] || '';
  };

  for(const g of games){
    const away = g.visitor_team?.abbreviation || '???';
    const home = g.home_team?.abbreviation    || '???';
    const st = g.status || '';
    const isFinal    = st === 'Final' || st.startsWith('Final');
    const isLiveBdl  = st === 'In Progress';
    // BDL upcoming status is a time string like "7:00 pm" or "" — anything that isn't Final/In Progress
    const isUpcoming = !isFinal && !isLiveBdl;
    const awayScore = isLiveBdl || isFinal ? (g.visitor_team_score ?? '') : '';
    const homeScore = isLiveBdl || isFinal ? (g.home_team_score    ?? '') : '';
    const isYesterday = g.date && !g.date.startsWith(todayDate);

    if(isFinal){
      if(isYesterday && !showYesterday) continue;
      const awayWin = parseFloat(awayScore) > parseFloat(homeScore);
      const homeWin = parseFloat(homeScore) > parseFloat(awayScore);
      html += `<div class="ticker-game">
        <span class="final">${isYesterday ? 'FINAL ✓' : 'FINAL'}</span>
        <span>${away} <span class="score" ${awayWin?'style="color:#4ade80"':''}>${awayScore}</span></span>
        <span style="color:var(--border)">·</span>
        <span>${home} <span class="score" ${homeWin?'style="color:#4ade80"':''}>${homeScore}</span></span>
      </div>`;
    } else if(isLiveBdl){
      if(isYesterday) continue;
      const awayLead = parseFloat(awayScore) > parseFloat(homeScore);
      const homeLead = parseFloat(homeScore) > parseFloat(awayScore);
      const period = g.period ? `Q${g.period}` : 'LIVE';
      html += `<div class="ticker-game">
        <span class="live-dot"></span>
        <span>${away} <span class="score" ${awayLead?'style="color:#4ade80"':''}>${awayScore}</span></span>
        <span class="period">${period}</span>
        <span>${home} <span class="score" ${homeLead?'style="color:#4ade80"':''}>${homeScore}</span></span>
      </div>`;
    } else {
      // Upcoming — only show from 9 AM ET, today's games only
      if(showYesterday || isYesterday) continue;
      html += `<div class="ticker-game">
        <span class="upcoming">${getTime(g)}</span>
        <span>${away} vs ${home}</span>
      </div>`;
    }
  }

  // Populate todayGamesCache for lineup schedule display
  todayGamesCache = {};
  for(const g of games){
    const isYesterday = g.date && !g.date.startsWith(todayDate);
    if(isYesterday || g.status==='Final' || g.status?.startsWith('Final')) continue;
    const away = g.visitor_team?.abbreviation || '';
    const home = g.home_team?.abbreviation    || '';
    const timeStr = getTime(g);
    const isLive = g.status === 'In Progress';
    const period = g.period || '';
    // Only use scores when live — upcoming games have score=0 which is misleading
    const awayScore = isLive ? (g.visitor_team_score ?? null) : null;
    const homeScore = isLive ? (g.home_team_score    ?? null) : null;
    if(away) todayGamesCache[away] = { opponent: home, time: timeStr, isHome: false, isLive, period, myScore: awayScore, oppScore: homeScore };
    if(home) todayGamesCache[home] = { opponent: away, time: timeStr, isHome: true,  isLive, period, myScore: homeScore, oppScore: awayScore };
  }
  setTimeout(()=>maybeSwapInjuredDuel(), 0);  // the schedule is what the injury swap was waiting for

  if(!html){ el.style.display='none'; return; }
  track.innerHTML = html + html;
  el.style.display = 'flex';
  const totalW = track.scrollWidth / 2;
  const speed = Math.max(20, totalW / 80);
  track.style.animationDuration = `${speed}s`;
}

// Helper: get today's game info for an NBA team abbreviation
// Returns an HTML string for display, or null if no game today.
// e.g. "@ DET, 3 PM ET"  or  "vs GSW · Q3 · 88-91" (live)
// " · 18.5 FP" in green: the FP a player has earned in today's game (live or final)
function gameFpTag(pid){
  if(pid==null) return '';
  const st = livePlayerStats[pid];
  const today = new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
  if(!st || (st.dateStr && String(st.dateStr)!==today)) return '';
  return ` <span style="color:#39ff6a">· ${fpT(st.fp)} FP</span>`;
}

function getTodayGameInfo(teamAbbr, pid){
  if(!teamAbbr) return null;
  const abbr = teamAbbr.toUpperCase();
  const g = todayGamesCache[abbr];
  if(!g) return null;
  const matchup = `${g.isHome ? 'vs' : '@'} ${g.opponent}`;
  if(g.isLive && g.myScore !== null && g.oppScore !== null){
    const pLabel = g.period ? `Q${g.period}` : 'LIVE';
    const leading = parseFloat(g.myScore) > parseFloat(g.oppScore);
    const trailing = parseFloat(g.myScore) < parseFloat(g.oppScore);
    const scoreColor = leading ? '#4ade80' : trailing ? 'var(--accent4)' : 'var(--text1)';
    return `<span style="color:#f6ad55">${matchup} · ${pLabel}</span> <span style="color:${scoreColor};font-weight:700">${g.myScore}–${g.oppScore}</span>${gameFpTag(pid)}`;
  }
  // Finished: keep opponent + final score, "F" where the quarter goes
  if(g.isFinal && g.myScore !== null && g.myScore !== undefined){
    const won = parseFloat(g.myScore) > parseFloat(g.oppScore);
    return `<span style="color:var(--text2)">${matchup} · F</span> <span style="color:${won?'#4ade80':'var(--accent4)'};font-weight:700">${g.myScore}–${g.oppScore}</span>${gameFpTag(pid)}`;
  }
  // Upcoming: show in teal
  return `<span style="color:var(--accent2)">${matchup}${g.time ? ', '+g.time : ''}</span>`;
}

// Extract draft-window ticker items (shared between BDL and ESPN renderers)
function buildTickerDraftHtml(){
  let html = '';
  const now = new Date();
  DRAFT_WINDOWS.forEach(dw => {
    const s = new Date(dw.start), e = new Date(dw.end);
    const oneDayBefore = new Date(s); oneDayBefore.setDate(s.getDate()-1);
    const isActive  = now >= s && now <= e;
    const isPreview = !isActive && now >= oneDayBefore && now < s;
    if(isPreview){
      const fmtT = d => d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) + ' ET';
      html += `<div class="ticker-game">
        <span class="upcoming" style="background:var(--accent2)">DRAFT</span>
        <span>${dw.label} starts ${fmtT(s)}</span>
      </div>`;
    }
    if(isActive){
      const onClock = getDraftOnClock(dw.run);
      let nextUp = null;
      if(leagueState?.drafts){
        const draft = leagueState.drafts[dw.run];
        if(draft?.status==='active'){
          const managers = getDraftOrder(dw.run);
          if(managers.length){
            const pick = (draft.currentPick||0)+1;
            const round = Math.floor(pick/managers.length);
            const posInRound = pick%managers.length;
            const idx = round%2===0 ? posInRound : (managers.length-1-posInRound);
            nextUp = teamLabel(managers[idx])||null;
          }
        }
      }
      html += `<div class="ticker-game">
        <span class="live-dot"></span>
        <span style="font-weight:700">${dw.label}</span>
        ${onClock ? `<span>🎯 ON CLOCK: <strong>${onClock}</strong></span>` : ''}
        ${nextUp ? `<span style="color:var(--text3)">↳ NEXT: ${nextUp}</span>` : ''}
      </div>`;
    }
  });
  return html;
}

// ESPN fallback ticker renderer
// showYesterday: when true (before 9 AM ET) only show yesterday finals, no upcoming
function renderTicker(events, todayDate, showYesterday){
  // Homepage scoreboard: today's games (or yesterday's finals before any today)
  const etDay = ev => ev.date ? new Date(ev.date).toLocaleDateString('en-CA',{timeZone:'America/New_York'}) : '';
  const isLive = ev => ev.competitions?.[0]?.status?.type?.state==='in';
  const todays = events.filter(ev=>etDay(ev)===todayDate || isLive(ev));   // + last night's late games still on after midnight
  // Today's games always; last night's finals stay pickable from the menu (the board itself shows
  // "Did You Know?" until the first tip-off)
  SB_LAST_NIGHT = events.filter(ev=>etDay(ev)!==todayDate && ev.competitions?.[0]?.status?.type?.state==='post');
  setScoreboardEvents(todays);

  const el = document.getElementById('game-ticker');
  const track = document.getElementById('ticker-track');
  if(!el || !track) return;

  const fmtTime = dateStr => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}) + ' ET';
  };

  let html = buildTickerDraftHtml();

  // Live/upcoming first, then finals
  const sorted = [...events].sort((a,b)=>{
    const stA = a.competitions?.[0]?.status?.type?.state;
    const stB = b.competitions?.[0]?.status?.type?.state;
    return (stA==='in'?0:stA==='pre'?1:2) - (stB==='in'?0:stB==='pre'?1:2);
  });

  // Populate todayGamesCache for player schedule display (pre/live games today only)
  todayGamesCache = {};
  sorted.forEach(ev => {
    const comp2 = ev.competitions?.[0];
    if(!comp2) return;
    const ts = comp2.competitors || [];
    const h2 = ts.find(t=>t.homeAway==='home') || ts[0];
    const a2 = ts.find(t=>t.homeAway==='away') || ts[1];
    const hAbbr2 = h2?.team?.abbreviation?.toUpperCase();
    const aAbbr2 = a2?.team?.abbreviation?.toUpperCase();
    const evDateStr2 = ev.date ? new Date(ev.date).toLocaleDateString('en-CA',{timeZone:'America/New_York'}) : '';
    const isYday2 = todayDate && evDateStr2 !== todayDate;
    const state2 = comp2.status?.type?.state;
    if(!isYday2 && hAbbr2 && aAbbr2){
      const timeStr = fmtTime(comp2.date || ev.date || '');
      const clock2     = comp2.status?.displayClock || '';
      const clockIsIso2 = /^\d{4}-\d{2}-\d{2}T/.test(clock2);
      const periodNum2  = comp2.status?.period || 0;
      // Only truly live if period > 0 and clock isn't an ISO timestamp
      const isLive2 = state2 === 'in' && periodNum2 > 0 && !clockIsIso2;
      const isFinal2 = state2 === 'post';
      const hScore2 = (isLive2 || isFinal2) ? (h2?.score ?? null) : null;
      const aScore2 = (isLive2 || isFinal2) ? (a2?.score ?? null) : null;
      const period2 = isLive2 ? periodNum2 : '';
      // Normalize ESPN abbreviations (e.g. GS→GSW, NY→NYK, SA→SAS, NO→NOP) before caching
      const normH2 = espnToAbbr(hAbbr2);
      const normA2 = espnToAbbr(aAbbr2);
      todayGamesCache[normA2] = { opponent: normH2, time: timeStr, isHome: false, isLive: isLive2, isFinal: isFinal2, period: period2, myScore: aScore2, oppScore: hScore2 };
      todayGamesCache[normH2] = { opponent: normA2, time: timeStr, isHome: true,  isLive: isLive2, isFinal: isFinal2, period: period2, myScore: hScore2, oppScore: aScore2 };
    }
  });

  sorted.forEach(ev => {
    const comp = ev.competitions?.[0];
    if(!comp) return;
    const teams = comp.competitors || [];
    const home = teams.find(t=>t.homeAway==='home') || teams[0];
    const away = teams.find(t=>t.homeAway==='away') || teams[1];
    const stateVal = comp.status?.type?.state;
    const homeAbbr = espnToAbbr(home?.team?.abbreviation?.toUpperCase() || '???');
    const awayAbbr = espnToAbbr(away?.team?.abbreviation?.toUpperCase() || '???');
    const homeScore = home?.score || '';
    const awayScore = away?.score || '';
    // ESPN stores game dates in UTC — convert to ET date for day comparison
    // e.g. OKC vs SAS at 9:30 PM ET = 01:30 UTC next day, so UTC slice would be wrong
    const evDateET = ev.date ? new Date(ev.date).toLocaleDateString('en-CA',{timeZone:'America/New_York'}) : '';
    const isYesterday = todayDate && evDateET !== todayDate;

    if(stateVal==='in'){
      if(isYesterday) return; // stale live score — skip
      const period = comp.status?.period || 0;
      const clock  = comp.status?.displayClock || '';
      // ESPN sometimes marks pre-game events as 'in' with period=0 and clock=ISO timestamp
      // Treat period=0 (or clock looks like ISO date) as upcoming, not live
      const clockIsIso = /^\d{4}-\d{2}-\d{2}T/.test(clock);
      if(period === 0 || clockIsIso){
        // Treat as upcoming
        if(showYesterday || isYesterday) return;
        html += `<div class="ticker-game">
          <span class="upcoming">${fmtTime(comp.date || ev.date)}</span>
          <span>${awayAbbr} vs ${homeAbbr}</span>
        </div>`;
      } else {
        const pLabel = period===5 ? 'OT' : `Q${period}`;
        const awayLead = parseFloat(awayScore) > parseFloat(homeScore);
        const homeLead = parseFloat(homeScore) > parseFloat(awayScore);
        html += `<div class="ticker-game">
          <span class="live-dot"></span>
          <span>${awayAbbr} <span class="score" ${awayLead?'style="color:#4ade80"':''}>${awayScore}</span></span>
          <span class="period">${pLabel} ${clock}</span>
          <span>${homeAbbr} <span class="score" ${homeLead?'style="color:#4ade80"':''}>${homeScore}</span></span>
        </div>`;
      }
    } else if(stateVal==='post'){
      if(isYesterday && !showYesterday) return; // past yesterday window
      const awayWin = parseFloat(awayScore) > parseFloat(homeScore);
      const homeWin = parseFloat(homeScore) > parseFloat(awayScore);
      html += `<div class="ticker-game">
        <span class="final">${isYesterday ? 'FINAL ✓' : 'FINAL'}</span>
        <span>${awayAbbr} <span class="score" ${awayWin?'style="color:#4ade80"':''}>${awayScore}</span></span>
        <span style="color:var(--border)">·</span>
        <span>${homeAbbr} <span class="score" ${homeWin?'style="color:#4ade80"':''}>${homeScore}</span></span>
      </div>`;
    } else {
      if(showYesterday || isYesterday) return; // no upcoming before 9 AM
      html += `<div class="ticker-game">
        <span class="upcoming">${fmtTime(comp.date || ev.date)}</span>
        <span>${awayAbbr} vs ${homeAbbr}</span>
      </div>`;
    }
  });

  if(!html){ el.style.display='none'; return; }
  track.innerHTML = html + html;
  el.style.display = 'flex';
  const totalW = track.scrollWidth / 2;
  const speed = Math.max(20, totalW / 80);
  track.style.animationDuration = `${speed}s`;
}

// ── TAP FEEDBACK ─────────────────────────────────────────────────────────────
// iOS Safari only applies :active styles when the page has a touch listener.
document.addEventListener('touchstart', ()=>{}, {passive:true});
// Roster action buttons: show a pending state from tap until the save completes
// (the list redraws, replacing the button). If nothing redraws, e.g. the player
// is locked, restore the button after a moment.
const PENDING_ACTIONS = /toggleActiveStatus|confirmDrop|putOnIR|removeFromIR|rostersDropMode/;
document.addEventListener('click', e=>{
  const btn = e.target.closest && e.target.closest('button');
  if(!btn || !PENDING_ACTIONS.test(btn.getAttribute('onclick')||'')) return;
  const label = btn.innerHTML;
  btn.classList.add('btn-pending');
  btn.innerHTML = '…';
  setTimeout(()=>{ if(btn.isConnected){ btn.classList.remove('btn-pending'); btn.innerHTML = label; } }, 1500);
}, true);

// ── BOOT ────────────────────────────────────────────────────────────────────
async function boot(){
  // Load BDL key and player data early (no auth needed for config read)
  await loadBdlKey();
  // BDL is the single source of truth for player data.
  // loadBdlPlayers() rebuilds PLAYERS from /players/active, then chains loadBdlSeasonAverages()
  // to populate BDL_STATS with live FP projections. Both run fire-and-forget.
  loadBdlPlayers();
  bdlInjuriesReady = loadBdlInjuries();
  loadWeekGames();
  setInterval(loadWeekGames, 60*60*1000);
  setInterval(loadBdlInjuries, BDL_INJURY_CACHE_TTL); // keep injury report fresh while app is open

  // Auth state listener
  db.auth.onAuthStateChange(async (event,session)=>{
    currentUser=session?.user||null;
    if(event==='PASSWORD_RECOVERY') window._pwRecovery = true;
    if(currentUser){
      const isFirstLogin = event==='SIGNED_IN' || event==='INITIAL_SESSION';
      await loadManagerProfile();
      await loadLeagueState();
      await restorePendingMerge();
      await migrateAvatarFromDevice();
      await shrinkLeaguePhotos();
      await freezeDefaultLineups();
      await loadPortraits();
      await syncColorTheme();   // newest theme pick wins (this browser vs the league)
      await applyLineupPlans();
      await ensureTodaysDuel();
      settleCupGroups();
      maybeSwapInjuredDuel();
      purgeWlcTestWeeks().then(autoFinalizeWlcWeeks).then(autoOpenWlcWeek).then(ensureWlcTipoff)
        .then(()=>{ if(IS_TEST && window.testLeagueTick) return window.testLeagueTick(); }).catch(e=>console.warn('[test league]', e));
      updateUserChip();
      if(isFirstLogin){
        // Only navigate to home on actual login — not on silent token refreshes
        showApp();
        renderHomeScreen();
        startPolling();
        maybeShowWeekResults();
        if(window._justConfirmed){ window._justConfirmed = false; toast('Email confirmed! Welcome to NBA Arcade 🏀', 3500); }
      }
    } else {
      showLogin();
    }
    hideLoading();
  });

  // Check for existing session
  const {data:{session}}=await db.auth.getSession();
  if(!session){
    hideLoading();
    showLogin();
  }
}

function showApp(){
  if(window._pwRecovery){ showNewPassword(); return; }   // Dec 28: from a reset link, set the new password first
  // Dec 20 launch: the main address now opens NEXT. Signing in still happens here; then you're sent on.
  // (NEXT runs this app hidden inside it, so only the top-level page moves. ?classic keeps the old screens.)
  if(window.top===window && !IS_TEST && !/[?&]classic/.test(location.search)){ location.replace('/next/'); return; }
  document.getElementById('login-screen').style.display='none';
  document.getElementById('app').style.display='block';
  document.getElementById('bottom-nav').style.display='flex';
  showScreen('home');
  startTicker();
  startChatPoll();
  updateChatBadge();
}

function showLogin(){
  document.getElementById('login-screen').style.display='flex';
  document.getElementById('app').style.display='none';
  document.getElementById('bottom-nav').style.display='none';
}

function hideLoading(){
  const el=document.getElementById('loading-screen');
  if(el){ el.style.opacity='0'; el.style.transition='opacity .4s'; setTimeout(()=>el.remove(),400); }
}

// ── WEEKLY LINE-UP CHALLENGE ─────────────────────────────────────────────────

// WLC constants
const WLC_SALARY_CAP = 15;
const WLC_TEAM_SIZE  = 5;
const WLC_TIER_SIZE  = 5; // players per tier
const WLC_POOL_SIZE  = 25;

// Assign tiers $1-$5 to a sorted pool of 25 players (top 5 = $5, next 5 = $4, etc.)
function assignTiers(pool){
  // pool already sorted best→worst by fpPG; split into 5 buckets of 5
  return pool.map((p, i) => ({
    ...p,
    tier: 5 - Math.floor(i / WLC_TIER_SIZE),   // 0-4 → tier5,4,3,2,1
    salary: 5 - Math.floor(i / WLC_TIER_SIZE),  // salary == tier value ($1–$5)
  }));
}

// Get or create current week key (Mon–Sun, starts Monday)
// On Sundays the NEXT week's challenge can open early (picks open the night before).
// If today is Sunday, this week has no live (non-test) challenge, and next Monday's
// exists — or the commissioner is generating it — that next week is "current".
function _wlcRealWeek(w){ return w && !w.testers; }
function wlcSundayNextKey(){
  const now = etWallNow();
  if(now.getDay() !== 0) return null;
  const cur = _wlcWeekKeyRaw(), nxt = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1, 12);
  const nk = _wlcWeekKeyRaw(nxt);
  const weeks = leagueState?.wlc?.weeks || {};
  if(_wlcRealWeek(weeks[cur])) return null;
  return nk;
}
function wlcWeekKey(date){
  if(!date){
    const nk = wlcSundayNextKey();
    if(nk && leagueState?.wlc?.weeks?.[nk]) return nk;
  }
  return _wlcWeekKeyRaw(date);
}
function _wlcWeekKeyRaw(date){
  // Use local date to avoid UTC midnight boundary issues
  let d;
  if(!date){
    d = etWallNow();
  } else if(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)){
    // Parse YYYY-MM-DD as local noon to avoid UTC/local day boundary bugs
    const [y,m,day] = date.split('-').map(Number);
    d = new Date(y, m-1, day, 12, 0, 0);
  } else {
    d = new Date(date);
  }
  const day = d.getDay(); // 0=Sun, 1=Mon...6=Sat
  // Days since Monday: Sun=6, Mon=0, Tue=1...Sat=5
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(d);
  monday.setDate(d.getDate() - daysSinceMonday);
  // Return YYYY-MM-DD in local time
  const yr = monday.getFullYear();
  const mo = String(monday.getMonth()+1).padStart(2,'0');
  const dy = String(monday.getDate()).padStart(2,'0');
  return `${yr}-${mo}-${dy}`;
}

function wlcWeekLabel(weekKey){
  const [y,m,d] = weekKey.split('-').map(Number);
  const mon = new Date(y, m-1, d, 12); // local noon to avoid UTC boundary
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  const fmt = dt => dt.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  return `${fmt(mon)} – ${fmt(sun)}`;
}

// TEST MODE: a week with a `testers` list is visible only to those managers and
// never touches the real standings. Weeks without `testers` are live for everyone.
// The Oct 19 test week (Dave + Danny G) is wiped so nothing from it shows anywhere.
// Runs once per client on load; merge-safe save deletes the keys for everyone.
const WLC_PURGE_WEEKS = ['2026-10-19'];
async function purgeWlcTestWeeks(){
  const w = leagueState?.wlc; if(!w) return;
  let changed = false;
  for(const wk of WLC_PURGE_WEEKS){
    for(const k of ['weeks','lineups','results']){
      if(w[k] && w[k][wk] !== undefined){ delete w[k][wk]; changed = true; }
    }
  }
  if(changed){ console.log('[wlc] removed test week data'); await saveLeagueState(); }
}

// Picks lock at the first tip-off of the week's Monday (ESPN schedule)
async function firstTipOn(dateKey){
  try{
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${dateKey.replace(/-/g,'')}`);
    const j = await res.json();
    const times = (j.events||[]).map(e=>new Date(e.date).getTime()).filter(t=>!isNaN(t));
    return times.length ? new Date(Math.min(...times)).toISOString() : null;
  }catch(e){ return null; }
}
// A published week built from the commissioner's fixed tiers is kept in step with that list until it
// locks: a player who landed outside $1-$5 (Dec 7: "Derrick Jones Jr." stored as "Derrick Jones" at $6)
// gets his row back, and a swap made in the list after publishing (Turner -> Kuzma) reaches the live week.
// Never removes a player someone has already picked.
let _wlcSynced = new Set();
async function repairWlcTiers(){
  const key = n => normName(n).replace(/ (jr|sr|ii|iii|iv)$/,'');
  const same = (a,b) => a.length===b.length && b.every(f=>a.some(p=>key(p.n)===key(f.n) && +p.tier===+f.tier));
  for(const wk of Object.keys(WLC_SET_POOLS)){
    if(_wlcSynced.has(wk)) continue;
    const w = leagueState?.wlc?.weeks?.[wk];
    if(!WLC_SET_POOLS[wk].tiers || !w?.pool?.length || w.testers || w.status==='final') continue;
    if(w.tipoffTime && Date.now() >= new Date(w.tipoffTime).getTime()) continue;
    const fresh = setWlcPool(wk); if(!fresh?.pool?.length || fresh.pool.some(p=>!(p.tier>=1 && p.tier<=5))) continue;
    if(same(w.pool, fresh.pool)){ _wlcSynced.add(wk); continue; }
    await pullLeagueState();
    const cur = leagueState.wlc?.weeks?.[wk]; if(!cur?.pool || same(cur.pool, fresh.pool)){ _wlcSynced.add(wk); continue; }
    const gone = new Set(cur.pool.filter(p=>!fresh.pool.some(f=>key(f.n)===key(p.n))).map(p=>key(p.n)));
    const picked = Object.values(leagueState.wlc?.lineups?.[wk]||{}).some(L=>(L?.picks||[]).some(n=>gone.has(key(n))));
    _wlcSynced.add(wk);
    if(picked && !IS_TEST){ console.warn('[wlc] list changed but a removed player is already picked; left as is', wk, [...gone]); continue; }
    if(picked){   // test leagues (CPU teams): swap a removed player in saved lineups for his replacement at the same price
      const tierOld = n => (cur.pool.find(p=>key(p.n)===key(n))||{}).tier;
      const added = fresh.pool.filter(f=>!cur.pool.some(p=>key(p.n)===key(f.n)));
      for(const L of Object.values(leagueState.wlc.lineups[wk]||{})) if(L?.picks) L.picks = L.picks.map(n=>{
        if(!gone.has(key(n))) return n; const t=tierOld(n), r=added.find(f=>+f.tier===+t && !L.picks.includes(f.n)) || fresh.pool.find(f=>+f.tier===+t && !L.picks.includes(f.n));
        return r ? r.n : n; });
    }
    cur.pool = fresh.pool;
    console.info('[wlc] week', wk, 'brought in line with the commissioner list');
    await saveLeagueState();
    if(currentScreen==='wlc') renderWlcScreen();
  }
}
// A live, public week with no lock time gets Monday's first tip-off (if still ahead)
async function ensureWlcTipoff(){
  repairWlcTiers().catch(e=>console.warn('[wlc] tier repair', e));
  const wk = wlcWeekKey(); const w = leagueState?.wlc?.weeks?.[wk];
  if(!w || w.status!=='active' || w.tipoffTime || w.testers) return;
  const tip = await firstTipOn(wk);
  if(tip && new Date(tip) > new Date()){
    await pullLeagueState();
    const cur = leagueState.wlc?.weeks?.[wk];
    if(cur && !cur.tipoffTime){ cur.tipoffTime = tip; await saveLeagueState(); renderHomeScreen(); }
  }
}

function wlcVisibleWeek(wk){
  const week = (leagueState.wlc?.weeks||{})[wk];
  if(!week) return null;
  if(!week.status){ week.status = 'pending'; week.held = true; week.theme = week.theme || 'Weekly Challenge'; }
  if(Array.isArray(week.testers) && !week.testers.map(String).includes(String(getMyId()))) return null;
  return week;
}

function getCurrentWlcWeek(){
  const wk = wlcWeekKey();
  return (leagueState.wlc?.weeks||{})[wk] || null;
}

// Get my WLC lineup for this week
function getMyWlcLineup(weekKey){
  const wk = weekKey || wlcWeekKey();
  const mid = getMyId();
  return ((leagueState.wlc?.lineups||{})[wk]||{})[mid] || {picks:[], swaps:[]};
}

// Is the lineup locked (past tip-off)?
function isWlcLocked(weekKey){
  const wk = weekKey || wlcWeekKey();
  const week = (leagueState.wlc?.weeks||{})[wk];
  if(!week) return false;
  if(week.status === 'locked' || week.status === 'final') return true;
  if(!week.tipoffTime) return false;
  return new Date() >= new Date(week.tipoffTime);
}

// Get player from pool by name
function getWlcPlayer(name, pool){
  return (pool||[]).find(p=>p.n===name)||null;
}

// Compute FP earned for a WLC lineup this week (from playerStats)
// Saved stat dates are 'YYYYMMDD' strings, which new Date() can't parse.
// Returns that day at noon local time (noon avoids timezone edge flips).
function statDateObj(d){
  const x = String(d||'');
  if(/^\d{8}$/.test(x)) return new Date(+x.slice(0,4), +x.slice(4,6)-1, +x.slice(6,8), 12);
  return new Date(x);
}

// Pool names come from the projections file and may differ from BDL names
// (accents, punctuation), so match exactly first, then by normalized name.
function wlcFindPlayer(name){
  const noSfx = n => normName(n).replace(/ (jr|sr|ii|iii|iv)$/,'');
  return PLAYERS.find(p=>p.name===name) || PLAYERS.find(p=>normName(p.name)===normName(name))
      || PLAYERS.find(p=>noSfx(p.name)===noSfx(name)) || null;
}
function etDateStr(d){ return (d||new Date()).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,''); }
// [first, last] game dates of a WLC week as YYYYMMDD (Mon..Sun)
function wlcWeekRange(wk){
  const [y,m,d]=wk.split('-').map(Number);
  const a=new Date(y,m-1,d,12), b=new Date(a); b.setDate(a.getDate()+6);
  const f=x=>`${x.getFullYear()}${String(x.getMonth()+1).padStart(2,'0')}${String(x.getDate()).padStart(2,'0')}`;
  return [f(a), f(b)];
}
// {YYYYMMDD: statLine} for a player's games in [from,to]: saved lines plus
// today's live game if not saved yet (one line per date)
function wlcStatLines(p, from, to){
  const lines={};
  // Dec 25: use the per-player index instead of scanning all ~10,000 saved box scores for every player of every
  // Challenge line-up on every refresh (that made the Challenge page lag during live games)
  for(const st of (statsByPid().get(String(p.id))||[])){
    const d=String(st.date);
    if(d>=from && d<=to && !(d in lines)) lines[d]=st;
  }
  const live=livePlayerStats[p.id];
  if(live && live.dateStr && !(live.dateStr in lines) && live.dateStr>=from && live.dateStr<=to) lines[live.dateStr]={...live, _live:!!live.live};
  return lines;
}
function wlcGameLines(p, from, to){
  const out={}; for(const [d,st] of Object.entries(wlcStatLines(p,from,to))) out[d]=st.fp||0; return out;
}

// One entry per lineup slot. A slot's games are its player's games, split at a
// swap by game date:
//  • swapped-out player keeps games before the swap date, plus the swap date
//    only if his game had already started when the swap was made
//  • swapped-in player gets games from the swap date on (swaps are blocked
//    once his game has started that day)
// SCORING: a slot scores its AVERAGE FP per game played (0 if no games), so
// picking players with more games that week is no advantage.
function wlcSlots(picks, swaps, weekKey){
  const [ws, we] = wlcWeekRange(weekKey);
  const swapDate = sw => sw.date || etDateStr(new Date(sw.time));
  return (picks||[]).map(name=>{
    const sw = (swaps||[]).find(x=>x.from===name) || null;
    const games = [];
    const add = (pname, keep) => {
      const p = wlcFindPlayer(pname); if(!p) return;
      for(const [d,st] of Object.entries(wlcStatLines(p, ws, we))) if(keep(d)) games.push({date:d, player:p.name, st});
    };
    if(sw){ const sd=swapDate(sw); add(name, d=>d<sd || (d===sd && sw.fromStarted)); add(sw.to, d=>d>=sd); }
    else add(name, ()=>true);
    games.sort((a,b)=>a.date.localeCompare(b.date));
    const total = games.reduce((a,g)=>a+(g.st.fp||0), 0);
    return {name, swap:sw, games, gp:games.length, avg: games.length ? total/games.length : 0};
  });
}

function computeWlcFP(picks, swaps, weekKey){
  const wk = weekKey || wlcWeekKey();
  if(!(leagueState.wlc?.weeks||{})[wk]) return 0;
  return +wlcSlots(picks, swaps, wk).reduce((a,sl)=>a+sl.avg, 0).toFixed(1);
}

// Save my WLC lineup
async function saveWlcLineup(picks){
  const wk = wlcWeekKey();
  const mid = getMyId();
  if(!mid) return;
  if(isWlcLocked(wk)){ toast('LOCKED — picks closed for this week'); return; }
  if(getMyWlcLineup(wk).saved){ toast('Your lineup is already final'); return; }
  const pool = (leagueState.wlc?.weeks?.[wk]?.pool)||[];
  const cost = picks.reduce((a,n)=>a+(pool.find(p=>p.n===n)?.salary||0),0);
  if(!picks.length || picks.length>WLC_TEAM_SIZE || cost>WLC_SALARY_CAP){ toast('Lineup must be 1–5 players, $15 or less'); return; }
  if(!leagueState.wlc) leagueState.wlc = {weeks:{},lineups:{},results:{},standings:{}};
  if(!leagueState.wlc.lineups[wk]) leagueState.wlc.lineups[wk] = {};
  leagueState.wlc.lineups[wk][mid] = {picks:[...picks], swaps:[], saved:true, savedAt:new Date().toISOString()};
  await saveLeagueState();
  window._wlcPicksWeekKey = null;
  window._wlcTab = 'pick'; // saved lineups are final: land on Current Week's Lineups
  renderWlcScreen();
  appScrollTop();
  if(_lastSaveOk) showWlcLockedInSplash(picks, wk);
}

// "LINEUP LOCKED IN" — arcade team-select splash after a successful save
function showWlcLockedInSplash(picks, wk){
  const week = (leagueState.wlc?.weeks||{})[wk] || {};
  const pool = week.pool || [];
  const order = [...picks].sort((a,b)=>(pool.find(p=>p.n===b)?.tier||0)-(pool.find(p=>p.n===a)?.tier||0));
  const spent = wlcPickCostFor(picks, pool);
  const proj = order.reduce((a,n)=>a+(+seasonFpPG(n, pool.find(p=>p.n===n)?.fpPG)||0),0);
  const lock = week.tipoffTime ? new Date(week.tipoffTime).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase()+' ET' : '';
  const cards = order.map((n,i)=>{
    const pp = pool.find(p=>p.n===n) || {}; const cur = wlcFindPlayer(n);
    const nm = cur?.name || n, team = cur?.team || pp.t;
    const last = playerShortName(nm);
    return `<div class="lis-card t${pp.tier||1}" style="animation-delay:${.15+i*.12}s">
      <div class="lis-port"><img src="${portraitUrl(team, nm)}" onerror="this.style.visibility='hidden'"><span class="lis-price">$${pp.salary||'?'}</span></div>
      <div class="lis-name">${last}</div>
      <div class="lis-team">${team||''}</div>
    </div>`;
  }).join('');
  document.getElementById('wlc-locked-splash')?.remove();
  const m = document.createElement('div');
  m.id = 'wlc-locked-splash'; m.className = 'lis-overlay';
  m.innerHTML = `<div class="lis-box">
    <div class="lis-theme">${wlcThemeName(week, wk).toUpperCase()}</div>
    <div class="lis-title">LINEUP<br>LOCKED IN!</div>
    <div class="lis-cards">${cards}</div>
    <div class="lis-stats">
      <div><span>SPENT</span><b>$${spent}</b></div>
      <div><span>PLAYERS</span><b>${picks.length}</b></div>
      <div><span>PROJ FP/G</span><b>${proj.toFixed(1)}</b></div>
    </div>
    ${lock?`<div class="lis-lock">🔒 PICKS LOCK ${lock} · SCORING STARTS AT TIP-OFF</div>`:''}
    <div class="lis-gl">GOOD LUCK!</div>
    <button class="lis-btn" onclick="document.getElementById('wlc-locked-splash').remove()">VIEW ALL LINEUPS ▶</button>
  </div>`;
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  document.body.appendChild(m);
}

// "Are you sure?" before a lineup becomes final
function confirmWlcSave(){
  const picks = window._wlcCurrentPicks||[];
  document.getElementById('wlc-confirm-modal')?.remove();
  const m = document.createElement('div');
  m.id = 'wlc-confirm-modal'; m.className = 'modal-overlay'; m.style.display = 'flex';
  m.innerHTML = `<div class="modal-box" style="max-width:340px;width:calc(100% - 32px);text-align:center">
    <div style="font-family:var(--pixel);font-size:9px;color:var(--accent3);margin-bottom:12px">ARE YOU SURE?</div>
    <div style="font-family:var(--pixel);font-size:7px;line-height:1.8;color:var(--text2);margin-bottom:16px">${wlcPickCost(picks) < WLC_SALARY_CAP ? `You have not used all $${WLC_SALARY_CAP}. ` : ''}Roster will be final and cannot be changed once saved.</div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn btn-primary btn-full" onclick="document.getElementById('wlc-confirm-modal').remove();saveWlcLineup(window._wlcCurrentPicks||[])">YES, SAVE</button>
      <button class="btn btn-secondary btn-full" onclick="document.getElementById('wlc-confirm-modal').remove()">NO, CANCEL</button>
    </div></div>`;
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  document.body.appendChild(m);
}

// SWAP RULE: the Weekly Challenge is a commit-for-the-week game. After lock, the
// only allowed change is ONE swap per week, of a player listed OUT on the injury
// report, for a same-tier player from the pool.
function wlcSwapBlockReason(lineup, fromName){
  if((lineup.swaps||[]).length >= 1) return 'You already used your swap this week';
  const p = wlcFindPlayer(fromName);
  if(!injuryInfo(p?.name || fromName)?.isOut) return 'Only players listed OUT can be swapped';
  return null;
}

// Mid-week swap: replace 'fromName' with 'toName' (same tier, from original pool)
async function doWlcSwap(fromName, toName){
  const wk = wlcWeekKey();
  const mid = getMyId();
  if(!mid) return;
  if(!isWlcLocked(wk) && !getMyWlcLineup(wk).saved){ toast('Save your lineup first'); return; }
  const week = (leagueState.wlc?.weeks||{})[wk];
  if(!week){ toast('No active week'); return; }
  const lineup = getMyWlcLineup(wk);
  if(!lineup.picks.includes(fromName)){ toast('Player not in your lineup'); return; }
  const blocked = wlcSwapBlockReason(lineup, fromName);
  if(blocked){ toast(blocked); return; }
  if(lineup.picks.includes(toName)){ toast('Already in your lineup'); return; }
  // Check same tier
  const pool = week.pool || [];
  const fromP = getWlcPlayer(fromName, pool);
  const toP = getWlcPlayer(toName, pool);
  if(!fromP || !toP){ toast('Invalid players'); return; }
  if(fromP.tier !== toP.tier){ toast('Must swap same tier ($'+fromP.tier+')'); return; }
  // Check toName not already swapped in
  if((lineup.swaps||[]).some(s=>s.to===toName)){ toast('Player already used as swap'); return; }
  // Check fromName not already swapped out
  if((lineup.swaps||[]).some(s=>s.from===fromName)){ toast('Player already swapped out'); return; }
  // Can't swap in a player whose game today has already tipped off
  if(isPlayerLocked(wlcFindPlayer(toName))){ toast(`${toName}'s game has started — pick someone else`); return; }
  const swap = {from:fromName, to:toName, time:new Date().toISOString(), date:etDateStr(),
                fromStarted: isPlayerLocked(wlcFindPlayer(fromName))};
  lineup.swaps = [...(lineup.swaps||[]), swap];
  leagueState.wlc.lineups[wk][mid] = lineup;
  await saveLeagueState();
  document.getElementById('wlc-swap-modal')?.remove();
  toast(`SWAP COMPLETE ✓ ${fromName.split(' ').pop()} ➜ ${toName.split(' ').pop()}`);
  renderWlcScreen();
}

// Commissioner adjustments to a week's generated pool: [slot currently holding A, B goes there].
// Applied all at once against the generated pool; B takes A's tier and price.
const WLC_POOL_TWEAKS = {
  '2026-10-26': [ // first official week: the arrangement set for the test week on Oct 23
    ['Cooper Flagg','Deni Avdija'],          // $1
    ['Stephen Curry','Kon Knueppel'],        // $1 (OUT, for testing the injury swap)
    ['Deni Avdija','LeBron James'],          // $2
    ['Josh Giddey','Anthony Davis'],         // $3
    ['Anthony Davis','Jalen Johnson'],       // $4
    ['Jalen Johnson','Shai Gilgeous-Alexander'], // $5
  ],
};
function applyWlcPoolTweaks(weekKey, pool){
  const tweaks = WLC_POOL_TWEAKS[weekKey]; if(!tweaks) return pool;
  const out = pool.map(p=>({...p}));
  for(const [from, to] of tweaks){
    const i = pool.findIndex(p=>normName(p.n)===normName(from)); // positions from the original pool
    if(i<0) continue;
    const db = PLAYERS_DB.find(p=>normName(p.n)===normName(to)) || {n:to};
    const cur = wlcFindPlayer(db.n);
    out[i] = {...db, t:cur?.team||db.t, tier:pool[i].tier, salary:pool[i].salary};
  }
  return out;
}

// Hand-picked weeks: theme + 25 players in tier order (first 5 = $5 ... last 5 = $1).
// Generating that week proposes this pool; it still goes through the usual approve step.
const WLC_SET_POOLS = {
  // 6th Men (Dave, Dec 13): each team's player with the 6th-most minutes per game this season (10+ games;
  // Basketball-Reference per-game table, Dec 13). The 5 worst records sit out, as in 2nd Banana
  // (SAC, UTA, MIL, LAC, CHA: Achiuwa, Sensabaugh, Burries, Lopez, Coby White). The app sets $5..$1 by this season's FP/G.
  // Dave's swaps (Dec 13): POR Cissoko for Clingan (a starter, 6th only with Morant's 10 games), ORL Da Silva for Suggs (a starter back from injury), BOS Pritchard for Hauser (4th in minutes but the bench man: 1 start in 24).
  '2026-12-14': {theme:'6th Men', rank:true, names:[
    'Aaron Wiggins','Noah Clowney','Payton Pritchard','Isaac Okoro','Jaylon Tyson',
    'Naji Marshall','DeMar DeRozan','John Collins','Gui Santos','Tari Eason',
    'Quenton Jackson','Matisse Thybulle','Jerami Grant','Klay Thompson','Terrence Shannon Jr.',
    'Jordan Poole','Landry Shamet','Kenrich Williams','Tristan Da Silva','Dean Wade',
    'Oso Ighodaro','Sidy Cissoko','Julian Champagnie','Collin Murray-Boyles','Bilal Coulibaly']},
  // Atlantic Division (Dave, Dec 27): every column is a team in alphabetical order (BKN, BOS, NYK, PHI, TOR); each team's
  // top 5 by this season's FP/G run down the $5..$1 rows. Out on the Dec 27 injury report and skipped:
  // Scottie Barnes and Kawhi Leonard (TOR), Nolan Traoré (BKN). LeBron James kept in (Dave: low-risk injury), so Barlow drops out of PHI.
  '2026-12-28': {theme:'Atlantic Division', tiers:[
    ['Julius Randle','Jayson Tatum','Karl-Anthony Towns','LeBron James','Immanuel Quickley'],
    ["Day'Ron Sharpe",'Paul George','Jalen Brunson','Joel Embiid','RJ Barrett'],
    ['Trey Murphy III','Neemias Queta','OG Anunoby','Tyrese Maxey','Jakob Poeltl'],
    ['Mikel Brown Jr.','Derrick White','Josh Hart','Jaylen Brown','Collin Murray-Boyles'],
    ['Danny Wolf','Payton Pritchard','Mikal Bridges','VJ Edgecombe',"Ja'Kobe Walter"]]},
  // Relegation Zone: the 5 worst records (SAC 2-19, UTA 5-18, MIL 5-18, LAC 5-16, CHA 5-15).
  // Columns = teams in that order; each team's 5 run down the $5..$1 rows by this season's FP/G.
  // Dave's swaps (Dec 6): SAC +Achiuwa +Murray -LaVine -Fox, UTA +Nurkic -Markkanen, LAC +Garland -I. Jackson.
  // Rechecked Dec 6 against each player's real team from this season's box scores (the built-in list
  // had stale teams): Derrick Jones Jr. (13.2) over Dunn (12.0) at LAC, Myles Turner (12.9) over Kuzma (12.7) at MIL — then back to Kuzma on Dec 7 (Turner OUT).
  '2026-12-07': {theme:'Relegation Zone', tiers:[
    ['Domantas Sabonis','Keyonte George','Tyler Herro','Darius Garland','Moussa Diabate'],
    ['Darius Acuff Jr.','Darryn Peterson',"Kel'el Ware",'Brandon Ingram','Naz Reid'],
    ["De'Andre Hunter",'Jaxson Hayes','Jaime Jaquez Jr.','Brook Lopez','Grayson Allen'],
    ['Precious Achiuwa','Ace Bailey','Brayden Burries','Rui Hachimura','Coby White'],
    ['Keegan Murray','Jusuf Nurkic','Kyle Kuzma','Derrick Jones Jr.','Brandon Miller'],
  ]},
  // 2nd Banana: each team's 2nd-best player by this season's FP/G (games through Nov 29), the 5 worst
  // records left out (SAC, MIL, UTA, CHA, LAC). Long-term injuries skipped: Mobley → Allen (CLE), Barrett → Quickley (TOR)
  '2026-11-30': {theme:'2nd Banana', tiers:[
    ['Jamal Murray','Bam Adebayo','Walker Kessler','LeBron James','Kevin Durant'],
    ['Donovan Clingan','Jalen Brunson','Dylan Harper','Ausar Thompson','Cedric Coward'],
    ['Dyson Daniels','Jarrett Allen','Kyrie Irving','Yaxel Lendeborg','Immanuel Quickley'],
    ['Paul George','Isaiah Hartenstein','Ayo Dosunmu','Wendell Carter Jr.','Trae Young'],
    ['Miles Bridges','Trey Murphy III','Michael Porter Jr.','Josh Giddey','Ivica Zubac']]},
  // (Sophomore Class, set for Nov 30 and swapped out before it ran:
  //  Flagg, Coward, Harper, Broome, Edgecombe / Fears, Queen, Bailey, Murray-Boyles, Maluach /
  //  Saraf, Small, Kalkbrenner, Proctor, Beringer / Wolf, Jakučionis, Clayton Jr., Demin, Kam Jones /
  //  Sion James, Sanders, Richard, Amari Williams, Peavy)
  // Division week: every column is a team (DAL, HOU, MEM, NOP, SAS), each team's list in the commissioner's order
  '2026-11-23': {theme:'Southwest Division', tiers:[
    ['Cooper Flagg','Alperen Sengun','Ty Jerome','Zion Williamson','Victor Wembanyama'],
    ['Kyrie Irving','Kevin Durant','Cedric Coward','Trey Murphy III','Stephon Castle'],
    ['Daniel Gafford','Amen Thompson','Cam Spencer','Jeremiah Fears',"De'Aaron Fox"],
    ['Naji Marshall','Jabari Smith Jr.','Zach Edey','Saddiq Bey','Devin Vassell'],
    ['Zaccharie Risacher','Fred VanVleet','Javon Small','Derik Queen','Julian Champagnie']]},
  '2026-11-02': {theme:'Rookie Class', names:[
    'Cameron Boozer','Yaxel Lendeborg','Caleb Wilson','AJ Dybantsa','Darius Acuff Jr.',
    'Keaton Wagler','Aday Mara','Trevon Brazile','Darryn Peterson','Kingston Flemings',
    'Allen Graves','Meleek Thomas','Morez Johnson','Mikel Brown Jr.','Brayden Burries',
    'Baba Miller','Dailyn Swain','Nate Ament','Emanuel Sharp','Chris Cenac Jr.',
    'Hannes Steinbach','Tobi Lawal','Tarris Reed Jr.','Christian Anderson','Bennett Stirtz']},
  // Commissioner's own tiers: first row $5 … last row $1
  '2026-11-16': {theme:'Whiteout', tiers:[
    ['Luka Doncic','Nikola Jokic','Alperen Sengun','Domantas Sabonis','Cooper Flagg'],
    ['Franz Wagner','Walker Kessler','Austin Reaves','Deni Avdija','Donovan Clingan'],
    ['Isaiah Hartenstein','Jakob Poeltl','Brandin Podziemski','Matas Buzelis','Josh Giddey'],
    ['Christian Braun','Duncan Robinson','Cam Spencer','Grayson Allen','Pelle Larsson'],
    ['Aday Mara','Payton Pritchard','Danny Wolf','Sandro Mamukelashvili','Moritz Wagner']]},
};
function setWlcPool(wk){
  const set = WLC_SET_POOLS[wk]; if(!set) return null;
  const names = set.names || set.tiers.flat();
  const pool = names.map(n=>{ const cur = wlcFindPlayer(n) || wlcFindPlayer(n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i,'')), db = PLAYERS_DB.find(p=>normName(p.n)===normName(n));
    const name = cur?.name || n;
    return {...(db||{}), n:name, t:cur?.team||db?.t||'', fpPG:seasonFpPG(name, db?.fpPG ?? (cur ? estimateFpPG(cur) : 0)), _set:n}; });
  if(set.tiers){   // tiers fixed by the commissioner: row 1 = $5 … row 5 = $1
    // Look the tier up by the name as written in the list, not the found player's name: "Derrick Jones Jr."
    // was found as "Derrick Jones", matched no row, and got a $6 tier that no row shows (Dec 7)
    const tierOf = n => 5 - set.tiers.findIndex(row=>row.some(x=>normName(x)===normName(n)));
    return { weekKey: wk, theme: set.theme, pool: pool.map(({_set, ...p})=>{ const t = tierOf(_set); return {...p, tier:t, salary:t}; }) };
  }
  // rank:true → $5..$1 by this season's FP/G at publish time (otherwise the list's own order sets the tiers)
  const ranked = set.rank ? [...pool].sort((a,b)=>(+b.fpPG||0)-(+a.fpPG||0)) : pool;
  return { weekKey: wk, theme: set.theme, pool: assignTiers(ranked.map(({_set, ...p})=>p)) };
}

// Generate a WLC week proposal (commissioner-facing)
// Called by commissioner to create next week's pool; auto-picks theme
function generateWlcProposal(forDate){
  const wk = wlcWeekKey(forDate);
  const preset = setWlcPool(wk); if(preset) return preset;
  // Suggest a theme based on week number (cycle through themes)
  // Parse week keys as local noon to avoid UTC boundary issues
  const parseWkDate = s => { const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d,12); };
  // Week 1 of the real challenge is Oct 26 (Oct 19 was the test week)
  const weekNum = Math.max(0, Math.floor((parseWkDate(wk) - parseWkDate('2026-10-26')) / (7*24*3600*1000)));
  const themes = [
    {name:'Former All-Stars', filter: p => p.r <= 50},
    {name:'Atlantic Division', filter: p => ['BOS','BKN','NYK','PHI','TOR'].includes(p.t)},
    {name:'Central Division',  filter: p => ['CHI','CLE','DET','IND','MIL'].includes(p.t)},
    {name:'Southeast Division',filter: p => ['ATL','CHA','MIA','ORL','WAS'].includes(p.t)},
    {name:'Northwest Division',filter: p => ['DEN','MIN','OKC','POR','UTA'].includes(p.t)},
    {name:'Pacific Division',  filter: p => ['GSW','LAC','LAL','PHX','SAC'].includes(p.t)},
    {name:'Southwest Division',filter: p => ['DAL','HOU','MEM','NOP','SAS'].includes(p.t)},
    {name:'Rising Stars',      filter: p => p.r >= 30 && p.r <= 100},
    {name:'Top 25',            filter: p => p.r <= 25},
    {name:'East Conference',   filter: p => ['BOS','BKN','NYK','PHI','TOR','CHI','CLE','DET','IND','MIL','ATL','CHA','MIA','ORL','WAS'].includes(p.t)},
    {name:'West Conference',   filter: p => ['DEN','MIN','OKC','POR','UTA','GSW','LAC','LAL','PHX','SAC','DAL','HOU','MEM','NOP','SAS'].includes(p.t)},
    {name:'Class of 2025',     filter: p => ['Cooper Flagg','Dylan Harper','Kon Knueppel','Matas Buzelis','Darryn Peterson','Darius Acuff Jr.','Derik Queen'].includes(p.n)},
    {name:'Veterans Club',     filter: p => VETERANS.includes(p.n)},
    {name:'Centers & Bigs',    filter: p => ['C','PF'].some(pos=>{ const dbP = PLAYERS.find(pl=>pl.name===p.n); return dbP && dbP.pos && dbP.pos.includes(pos); })},
    // Dec 20: Christmas week — only players whose teams play on Dec 25 (SAS@NYK, MIA@BOS, PHI@LAL, OKC@MIN, DEN@GSW)
    {name:'Merry Swishmas',    filter: p => ['SAS','NYK','MIA','BOS','PHI','LAL','OKC','MIN','DEN','GSW'].includes(p.t)},
    {name:'Point Guards',      filter: p => { const dbP = PLAYERS.find(pl=>pl.name===p.n); return dbP && dbP.pos && dbP.pos.includes('PG'); }},
  ];
  // Commissioner's pick for a week overrides the rotation
  const WLC_THEME_PICKS = { '2026-11-23':'Southwest Division', '2026-12-21':'Merry Swishmas', '2026-12-28':'Atlantic Division' };
  const theme = themes.find(t=>t.name===WLC_THEME_PICKS[wk]) || themes[weekNum % themes.length];
  // Projections file teams can be stale; use each player's current team, and
  // skip anyone not on an active roster
  // Ranked by this season's FP/G (not the preseason projections)
  const db = PLAYERS_DB.map(p=>{ const cur=wlcFindPlayer(p.n); return cur ? {...p, t:cur.team||p.t, fpPG:seasonFpPG(p.n, p.fpPG)} : null; }).filter(Boolean);
  let eligible = db.filter(theme.filter);
  // Need at least 25; if not enough, broaden to top ranked
  if(eligible.length < WLC_POOL_SIZE){
    // Supplement with overall top players not already included
    const names = new Set(eligible.map(p=>p.n));
    const extra = db.filter(p=>!names.has(p.n)).sort((a,b)=>b.fpPG-a.fpPG).slice(0, WLC_POOL_SIZE - eligible.length);
    eligible = [...eligible, ...extra];
  }
  // Sort by fpPG, take top 25
  const pool = eligible.sort((a,b)=>b.fpPG-a.fpPG).slice(0, WLC_POOL_SIZE);
  return { weekKey: wk, theme: theme.name, pool: applyWlcPoolTweaks(wk, assignTiers(pool)) };
}

// Compute WLC results for a completed week
function computeWlcResults(weekKey){
  const wk = weekKey || wlcWeekKey();
  const week = (leagueState.wlc?.weeks||{})[wk];
  if(!week) return null;
  const lineups = (leagueState.wlc?.lineups||{})[wk] || {};
  const pool = week.pool || [];
  const managers = leagueState.managers || [];

  // Calculate each manager's FP
  const scores = {};
  for(const [mid, lineup] of Object.entries(lineups)){
    scores[mid] = computeWlcFP(lineup.picks, lineup.swaps, wk);
  }

  // Find winner(s)
  const maxFP = Math.max(0, ...Object.values(scores));
  // Nobody wins a week where no one scored (e.g. finalized before any games)
  const winners = maxFP > 0 ? Object.keys(scores).filter(id=>scores[id]===maxFP) : [];

  // Best possible 5 from pool (by actual week FP)
  const [ws, we] = wlcWeekRange(wk);
  const poolFPs = pool.map(p=>{
    const pl = wlcFindPlayer(p.n);
    const g = pl ? Object.values(wlcGameLines(pl, ws, we)) : [];
    const fp = g.length ? g.reduce((a,b)=>a+b,0)/g.length : 0; // weekly average
    return {name:p.n, fp:+fp.toFixed(1)};
  });
  const best5 = poolFPs.sort((a,b)=>b.fp-a.fp).slice(0,5);

  // Best user lineup
  let bestUserFP = -1, bestUserId = null;
  for(const [mid,fp] of Object.entries(scores)){
    if(fp>bestUserFP){ bestUserFP=fp; bestUserId=mid; }
  }
  const bestUserMgr = managers.find(m=>String(m.id)===String(bestUserId));

  return { scores, winners, best5, bestUser:{ id:bestUserId, name:bestUserMgr?.display_name||'—', fp:bestUserFP } };
}

// Weeks whose Sunday has passed (ET) are finalized automatically, so standings points show up
// on Monday without the commissioner pressing anything. Test weeks are left alone.
async function autoFinalizeWlcWeeks(){
  const weeks = leagueState?.wlc?.weeks || {}, today = todayKey();
  for(const [wk, w] of Object.entries(weeks).sort()){
    // A finished week whose results record was lost in a bad save: rebuild just the results (standings untouched)
    if(w && !w.testers && w.status==='final' && !leagueState.wlc.results?.[wk]){
      try{ const r = computeWlcResults(wk); if(r){ (leagueState.wlc.results ||= {})[wk] = r; await saveLeagueState(); } }catch(e){ console.warn('[wlc] rebuild results', wk, e); }
      continue;
    }
    if(!w || w.testers || w.status==='final' || w.status==='pending') continue;
    const [y,m,d] = wk.split('-').map(Number), sun = new Date(y, m-1, d+6, 12);
    const sunKey = `${sun.getFullYear()}-${String(sun.getMonth()+1).padStart(2,'0')}-${String(sun.getDate()).padStart(2,'0')}`;
    if(today > sunKey){ try{ await finalizeWlcWeek(wk); }catch(e){ console.warn('[wlc] auto-finalize', wk, e); } }
  }
  if(currentScreen==='wlc') renderWlcScreen();
}

// New week, no waiting: from Monday 12:00 AM ET the week's Challenge is open for picks.
// If the commissioner already generated it, it's published (approved) as is; if not, the planned
// pool for that week (or the theme rotation) is generated and published. Picks lock at the
// week's first tip-off still ahead (normally Monday night). The commissioner can still swap
// players or rename the theme afterwards.
// Weeks the commissioner is still editing: never auto-open these; he releases them with APPROVE.
const WLC_HOLD_WEEKS = new Set(['2026-11-09']);
async function autoOpenWlcWeek(){
  if(!leagueState?.wlc) leagueState.wlc = {weeks:{},lineups:{},results:{},standings:{}};
  const wk = _wlcWeekKeyRaw(), w = leagueState.wlc.weeks?.[wk];
  if(WLC_HOLD_WEEKS.has(wk) || w?.held) return;
  if(w && (w.testers || w.status==='active' || w.status==='final')) return;
  const [y,m,d] = wk.split('-').map(Number);
  let tip = null;
  for(let i=0; i<7 && !tip; i++){
    const t = new Date(y, m-1, d+i, 12), k = `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
    if(k < todayKey()) continue;
    const ft = await firstTipOn(k); if(ft && new Date(ft) > new Date()) tip = ft;
  }
  await pullLeagueState();   // someone else may have just done it
  const cur = leagueState.wlc.weeks?.[wk];
  if(cur?.held) return;
  if(cur && (cur.testers || cur.status==='active' || cur.status==='final')) return;
  if(cur){ cur.status = 'active'; cur.tipoffTime = cur.tipoffTime || tip; cur.autoPublished = new Date().toISOString(); }
  else {
    const prop = generateWlcProposal(wk);
    leagueState.wlc.weeks[wk] = {theme:prop.theme, pool:prop.pool, status:'active', tipoffTime:tip, createdAt:new Date().toISOString(), autoPublished:new Date().toISOString()};
  }
  await saveLeagueState();
  if(currentScreen==='wlc') renderWlcScreen();
  if(currentScreen==='home') renderHomeScreen();
}

// Update WLC standings after a week is finalized
async function finalizeWlcWeek(weekKey){
  const results = computeWlcResults(weekKey);
  if(!results) return;
  if(!leagueState.wlc.results) leagueState.wlc.results = {};
  if(!leagueState.wlc.standings) leagueState.wlc.standings = {};
  if(leagueState.wlc.weeks[weekKey]?.status === 'final') return; // never count a week twice
  leagueState.wlc.results[weekKey] = results;
  leagueState.wlc.weeks[weekKey].status = 'final';
  if(leagueState.wlc.weeks[weekKey].testers){ await saveLeagueState(); return; } // test week: real standings untouched
  // Update standings
  for(const [mid,fp] of Object.entries(results.scores)){
    if(!leagueState.wlc.standings[mid]) leagueState.wlc.standings[mid] = {wins:0, totalFP:0};
    leagueState.wlc.standings[mid].totalFP = +(leagueState.wlc.standings[mid].totalFP + fp).toFixed(1);
  }
  for(const winnerId of results.winners){
    if(!leagueState.wlc.standings[winnerId]) leagueState.wlc.standings[winnerId] = {wins:0, totalFP:0};
    leagueState.wlc.standings[winnerId].wins++;
  }
  await saveLeagueState();
}

// ── WLC RENDER ────────────────────────────────────────────────────────────────

// Display name for a week's theme (the Oct 19 test week was generated as 'All-Stars')
function wlcThemeName(week, wk){
  const t = week?.theme || 'Week';
  return (t==='All-Stars') ? 'Former All-Stars' : t;
}

// Desktop: size the portrait grid so all five tier rows fit on screen at once,
// between the sticky preview panel and the sticky SAVE bar.
function wlcFitGrid(){
  const grid = document.querySelector('#wlc-content .wlc-grid');
  if(!grid) return;
  grid.style.removeProperty('--wlc-pimg-h'); grid.classList.remove('fit');
  return;   // squeezing the rows onto one desktop screen shrank the portraits until names covered faces; let the page scroll instead
  if(window.innerWidth < 700) return;
  const h = id => document.getElementById(id)?.offsetHeight || 0;
  const pv = document.querySelector('#wlc-content .wlc-preview');
  const bar = document.querySelector('#wlc-content .wlc-bottom-bar');
  const avail = window.innerHeight - h('top-bar') - (pv?pv.offsetHeight+8:0) - (bar?bar.offsetHeight+12:0) - h('bottom-nav') - 16;
  const rows = [...grid.querySelectorAll('.wlc-tier-row')];
  if(!rows.length) return;
  const gap = 6;
  const card = rows[0].querySelector('.wlc-pcard'), img = card?.querySelector('.wlc-pimg');
  if(!card || !img) return;
  // tallest name block across all cards (names wrap to 2-3 lines)
  const nameH = Math.max(...[...grid.querySelectorAll('.wlc-pcard')].map(c=>c.offsetHeight - (c.querySelector('.wlc-pimg')?.offsetHeight||0)));
  const rowH = (avail - gap*(rows.length-1)) / rows.length;
  const imgH = Math.floor(rowH - nameH);
  if(imgH >= img.offsetWidth) return; // already fits
  grid.style.setProperty('--wlc-pimg-h', Math.max(34, imgH)+'px');
  grid.classList.add('fit');
}
window.addEventListener('resize', ()=>{ if(document.getElementById('wlc-content')?.offsetParent) wlcFitGrid(); });

function renderWlcScreen(){
  repairWlcTiers().catch(e=>console.warn('[wlc] sync', e));
  const el = document.getElementById('wlc-content');
  if(!el) return;
  if(!leagueState || !myProfile){ el.innerHTML='<div style="padding:20px;text-align:center;font-family:var(--pixel);font-size:7px;color:var(--text3)">LOADING...</div>'; return; }
  if(myProfile?.is_commissioner && window._wlcEditWeek){
    const ew = leagueState.wlc?.weeks?.[window._wlcEditWeek];
    if(ew?.status==='pending'){ renderWlcPendingApproval(el, ew, window._wlcEditWeek); return; }
    window._wlcEditWeek = null;
  }
  const wk = wlcWeekKey();
  const week = wlcVisibleWeek(wk);
  if(!week){ renderWlcNoWeek(el, wk); return; }
  if(week.status === 'pending'){ renderWlcPendingApproval(el, week, wk); return; }

  const locked = isWlcLocked(wk);
  const lineup = getMyWlcLineup(wk);
  const pool = week.pool || [];
  const final = !!lineup.saved || locked;
  if(window._wlcPicksWeekKey !== wk){ window._wlcCurrentPicks = [...lineup.picks]; window._wlcPicksWeekKey = wk; }
  if(!window._wlcTab) window._wlcTab = 'pick';
  const tab = window._wlcTab;
  const nav = document.getElementById('bottom-nav');
  if(nav) document.documentElement.style.setProperty('--nav-h', nav.offsetHeight+'px');

  const fmt = d => d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const [ws, we] = wlcWeekRange(wk);
  const lockAt = (!locked && week.tipoffTime) ? ' · LOCKS ' + new Date(week.tipoffTime).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase() + ' ET' : '';
  const lockTxt = locked ? '🔒 PICKS LOCKED' : '<span class="nw">MAKE PICKS BEFORE</span> <span class="nw">MONDAY\'S FIRST TIP-OFF</span>';
  const tabBtn = (id,label) => `<button onclick="window._wlcTab='${id}';renderWlcScreen()" style="flex:1;padding:9px;background:none;border:none;font-family:var(--pixel);font-size:6px;cursor:pointer;color:${tab===id?'var(--accent2)':'var(--text3)'};border-bottom:${tab===id?'2px solid var(--accent2)':'none'}">${label}</button>`;

  let html = locked ? wlcChartHtml(wk, week) : `
    <div class="wlc-banner">
      <div class="wlc-banner-theme"><span class="nw" style="color:#ffd93d">THIS WEEK'S THEME:</span> <span class="nw">${wlcThemeName(week, wk).toUpperCase()}</span></div>
      <div class="wlc-banner-dates">${fmt(statDateObj(ws))} – ${fmt(statDateObj(we))}${lockAt}</div>
      <div class="wlc-banner-lock${locked?' locked':''}">${lockTxt}</div>
      <div class="wlc-banner-sub">Choose the players you think will average the most Fantasy Points (FP) per game this week!</div>
      ${week.testers?'<div class="wlc-banner-test">🧪 TEST — ONLY TESTERS SEE THIS</div>':''}
    </div>`;
  html += `
    <div style="display:flex;border-bottom:1px solid var(--border);margin:0 14px 12px">${tabBtn('pick', final?'CURRENT WEEK\'S LINEUPS':'PICK PLAYERS')}${tabBtn('standings','STANDINGS')}</div>`;

  if(tab==='standings'){
    el.innerHTML = html + '<div id="wlc-pane-standings" style="padding:0 14px 20px"></div>';
    renderWlcStandings(el.querySelector('#wlc-pane-standings'));
    return;
  }

  if(final){
    if(locked){
      // After lock everyone's lineup (including yours) is listed under All Entries
      html += wlcOtherLineupsHtml(wk, week, locked);
      el.innerHTML = html;
      return;
    }
    if(!lineup.picks.length){
      html += `<div class="card" style="margin:0 14px"><div class="empty-state"><div class="icon">🔒</div><div class="label">PICKS ARE LOCKED<br/><span style="color:var(--text3);font-size:5px">YOU DIDN'T SAVE A LINEUP THIS WEEK</span></div></div></div>`;
    } else {
      html += `<div class="section-label" style="padding:0 14px 6px">YOUR LINEUP</div>`;
      html += wlcLineupCardHtml(getMyId(), wk, true);
      html += `<div style="padding:8px 14px 4px;font-family:var(--pixel);font-size:5px;color:var(--text3);line-height:1.8">${(lineup.swaps||[]).length
        ? 'Your one swap for this week has been used.'
        : 'Your lineup is final. The only change allowed: one swap of a player listed OUT for a same-tier player whose game hasn\'t started.'}</div>`;
    }
    html += wlcOtherLineupsHtml(wk, week, locked);
    el.innerHTML = html;
    return;
  }

  // ── Picking grid (like the design mock): tier tag + 5 portraits per row ──
  const picks = window._wlcCurrentPicks||[];
  const cost = wlcPickCost(picks);
  const tb = document.getElementById('top-bar');
  if(tb) document.documentElement.style.setProperty('--topbar-h', tb.offsetHeight+'px');
  html += wlcPreviewHtml(pool, picks);
  html += wlcGridHtml(pool, n=>`wlcOpenPlayer(${JSON.stringify(n).replace(/"/g,'&quot;')})`, picks, window._wlcPreview);
  const canSave = picks.length>=1 && picks.length<=WLC_TEAM_SIZE && cost<=WLC_SALARY_CAP;
  html += `
    <div class="wlc-bottom-bar">
      <div class="wlc-bb-stat"><div class="wlc-bb-label">SALARY REMAINING</div><div class="wlc-bb-val" style="color:var(--accent2)">$${WLC_SALARY_CAP-cost}</div></div>
      <div class="wlc-bb-stat"><div class="wlc-bb-label">PLAYERS SELECTED</div><div class="wlc-bb-val">${picks.length} / ${WLC_TEAM_SIZE}</div></div>
      <button class="wlc-bb-btn reset" ${picks.length?'':'disabled'} onclick="wlcStartOver()">START<br>OVER</button>
      <button class="wlc-bb-btn save${canSave?' ready':''}" ${canSave?'':'disabled'} onclick="confirmWlcSave()">SAVE<br>LINEUP</button>
    </div>`;
  el.innerHTML = html;
  requestAnimationFrame(wlcFitGrid);
}
// After lock: line chart of the week so far. X = Mon..Sun, Y = each entry's score
// (sum of its players' average FP per game) as of the end of that day.
// Line color = the main color of the manager's avatar; when two are too alike, one of them
// takes another color from its avatar (eyes, horns…) or a nearby distinct shade.
const _hex2rgb = h => [1,3,5].map(i=>parseInt(String(h).slice(i,i+2),16));
function _colorDist(a,b){ const [r1,g1,b1]=_hex2rgb(a), [r2,g2,b2]=_hex2rgb(b), rm=(r1+r2)/2;
  return Math.sqrt((2+rm/256)*(r1-r2)**2 + 4*(g1-g2)**2 + (2+(255-rm)/256)*(b1-b2)**2); }
const _visible = h => { const [r,g,b]=_hex2rgb(h); const l=.3*r+.59*g+.11*b; return l>=55; };
function avatarColorCandidates(m){
  const out = [];
  const r = window.BB && BB.isBall(m.photo) ? BB.parse(m.photo) : null;
  if(r){
    const partColor = k => { const v=r.pick[k];
      if(v==null) return BB.ORIG[r.ch]?.[k];
      if(typeof v==='string') return v;
      const pal = BB.PALETTES[k]?.[v]?.[1]; return pal ? pal[Math.min(2,pal.length-1)] : BB.ORIG[r.ch]?.[k]; };
    for(const [k] of BB.CHARS[r.ch].parts){ const c = partColor(k); if(c && /^#[0-9a-f]{6}$/i.test(c)) out.push(c.toLowerCase()); }
  }
  if(m.color) out.push(String(m.color).toLowerCase());
  return out.filter(_visible).map(c=>{ const [rr,gg,bb]=_hex2rgb(c); const l=.3*rr+.59*gg+.11*bb; return l<90 ? BB.mix(c,'w',.35) : c; });
}
function assignLineColors(mgrs){
  const SPARE = ['#ff5c6c','#ffb020','#ffe14d','#7ee36b','#2ae8b8','#4adfff','#5b8cff','#b07cff','#ff7ad9','#f2f2f7','#c8a26e','#9aa4b8'];
  const taken = [], out = {};
  for(const m of mgrs){
    const cands = avatarColorCandidates(m);
    const minD = c => taken.length ? Math.min(...taken.map(t=>_colorDist(t,c))) : 999;
    let pick = cands.find(c=>minD(c) >= 110);
    if(!pick) pick = [...cands, ...SPARE].sort((x,y)=>minD(y)-minD(x))[0] || '#4a9eff';
    taken.push(pick); out[m.id] = pick;
  }
  return out;
}
function wlcChartHtml(wk, week){
  const [ws] = wlcWeekRange(wk), today = etDateStr();
  const days = [...Array(7)].map((_,i)=>{ const d=statDateObj(ws); d.setDate(d.getDate()+i);
    return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`; });
  const lineups = (leagueState.wlc?.lineups||{})[wk] || {};
  let mgrs = (leagueState.managers||[]).filter(m=>lineups[m.id]?.picks?.length);
  if(week.testers) mgrs = mgrs.filter(m=>week.testers.map(String).includes(String(m.id)));
  const shown = days.filter(d=>d<=today);
  const series = mgrs.map(m=>{
    const l = lineups[m.id], slots = wlcSlots(l.picks, l.swaps, wk);
    const vals = shown.map(d=>+slots.reduce((a,sl)=>{ const g=sl.games.filter(x=>x.date<=d); return a + (g.length ? g.reduce((t,x)=>t+(+x.st.fp||0),0)/g.length : 0); },0).toFixed(1));
    return {m, vals, now: vals[vals.length-1] ?? 0};
  }).sort((a,b)=>b.now-a.now);
  const colors = assignLineColors(series.map(s=>s.m));
  series.forEach((s,k)=>{ s.c = colors[s.m.id]; s.rank = 1 + series.filter(x=>x.now > s.now).length; });
  window._wchSeries = series;
  // The axis fits the actual scores each day: it starts at the round number just under the
  // lowest score shown (0 / 25 / 50…) and ends just above the highest.
  const W=340, H=136, L=30, R=14, T=22, B=20;
  const all = series.flatMap(s=>s.vals).filter(v=>v>0);
  const minV = all.length ? Math.min(...all) : 0, maxV = all.length ? Math.max(...all) : 50;
  const span = Math.max(10, maxV - minV);
  const step = span>150 ? 50 : span>60 ? 25 : span>30 ? 10 : 5;
  const lo = Math.max(0, Math.floor((minV - step*0.5)/step)*step);
  const max = Math.max(lo+step*2, maxV);
  const top = lo + Math.ceil((max-lo)/step)*step;
  const x = i => L + i*(W-L-R)/6, y = v => T + (1 - (Math.max(v,lo)-lo)/(top-lo))*(H-T-B);
  const grid = [...Array(Math.round((top-lo)/step)+1)].map((_,i)=>{ const v=lo+i*step;
    return `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="wch-grid"/><text x="${L-5}" y="${y(v)+2}" text-anchor="end" class="wch-ax">${v}</text>`; }).join('');
  const xl = ['MON','TUE','WED','THU','FRI','SAT','SUN'].map((t,i)=>`<text x="${x(i)}" y="${H-6}" text-anchor="middle" class="wch-ax${days[i]===today?' now':''}">${t}</text>`).join('');
  const lines = series.map((s,k)=>{ const pts = s.vals.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    return `<g class="wch-s" data-k="${k}" style="--c:${s.c}"><polyline points="${pts}"/>${s.vals.map((v,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i===s.vals.length-1?3:1.8}"/>`).join('')}</g>`; }).join('');
  // The leader's Baller rides the end of his line
  const lead = series[0], li = lead ? lead.vals.length-1 : -1;
  const leadIcon = (()=>{ if(!lead || li<0) return '';
    const ph = lead.m.photo, u = window.BB && BB.isBall(ph) ? BB.url(ph) : null, cx = x(li), cy = y(lead.vals[li]);
    const sz = 18, k = u ? BB.fit(BB.parse(ph).ch) : 1, w = sz*k;
    return `<g class="wch-lead" onclick="wlcChartFocus(0)">${u ? `<image href="${u}" x="${(cx-w/2).toFixed(1)}" y="${(cy-w-4).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" style="image-rendering:pixelated"/>`
      : `<circle cx="${cx}" cy="${cy-12}" r="8" fill="${lead.c}"/><text x="${cx}" y="${cy-9.5}" text-anchor="middle" class="wch-lead-t">${escHtmlBB((lead.m.display_name||'?')[0].toUpperCase())}</text>`}</g>`; })();
  const key = series.map((s,k)=>`<button type="button" class="wch-av" data-k="${k}" style="--c:${s.c}" onclick="wlcChartFocus(${k})" aria-label="${escHtmlBB(s.m.display_name)}">${avatarEl(s.m.display_name, s.m.color||'#4a9eff', 30, 8, s.m.icon||null, s.m.photo||null)}</button>`).join('');
  return `<div class="wch">
    <div class="wch-head"><span><span style="color:#ffd93d">${wlcThemeName(week, wk).toUpperCase()}</span> · FP/G</span><span class="wch-lock">🔒 PICKS LOCKED</span></div>
    ${series.length ? `<svg viewBox="0 0 ${W} ${H}" class="wch-svg" role="img" aria-label="Weekly Line-up Challenge scores by day">${grid}${xl}${lines}${leadIcon}</svg>
    <div class="wch-key">${key}</div>
    <div class="wch-note">Select a User's avatar image to view more detail.</div>`
    : '<div class="wch-note" style="padding:20px 0;text-align:center">NO LINEUPS THIS WEEK</div>'}
    ${week.testers?'<div class="wlc-banner-test">🧪 TEST — ONLY TESTERS SEE THIS</div>':''}
  </div>`;
}
let _wchFocus = null;
function wlcChartFocus(k){
  _wchFocus = k;
  document.querySelectorAll('.wch').forEach(c=>{
    c.classList.add('focus');
    c.querySelectorAll('[data-k]').forEach(e=>e.classList.toggle('on', +e.dataset.k===k));
  });
  const s = (window._wchSeries||[])[k]; if(!s) return;
  const ord = n => n + (['th','st','nd','rd'][(n%100-20)%10] || ['th','st','nd','rd'][n%100] || 'th');
  document.getElementById('wch-pop')?.remove();
  const m = document.createElement('div');
  m.id = 'wch-pop'; m.className = 'modal-overlay wch-overlay'; m.style.display = 'flex';
  const close = ()=>{ m.remove(); _wchFocus = null; document.querySelectorAll('.wch').forEach(c=>{ c.classList.remove('focus'); c.querySelectorAll('[data-k]').forEach(e=>e.classList.remove('on')); }); };
  m.onclick = e=>{ if(e.target===m) close(); };
  m.innerHTML = `<div class="modal-box wch-popbox" style="--c:${s.c}">
    <div class="wch-pop-av"><button type="button" class="wch-arr" data-d="-1" aria-label="Previous player">‹</button>${avatarEl(s.m.display_name, s.m.color||'#4a9eff', 72, 20, s.m.icon||null, s.m.photo||null)}<button type="button" class="wch-arr" data-d="1" aria-label="Next player">›</button></div>
    <div class="wch-pop-nm">${escHtmlBB(s.m.display_name)}</div>
    <div class="wch-pop-stats">
      <div><span>PLACE</span><b>${ord(s.rank)}</b></div>
      <div><span>FP/G</span><b>${s.now.toFixed(1)}</b></div>
    </div>
    <button type="button" class="btn btn-secondary btn-full" style="margin-top:12px;font-size:6px">CLOSE</button>
  </div>`;
  m.querySelector('.btn').onclick = close;
  const n = (window._wchSeries||[]).length;
  m.querySelectorAll('.wch-arr').forEach(b=>b.onclick = e=>{ e.stopPropagation(); wlcChartFocus((k + +b.dataset.d + n) % n); });
  document.body.appendChild(m);
}
function wlcStartOver(){
  window._wlcCurrentPicks = [];
  window._wlcPreview = null;
  renderWlcScreen();
}

// A manager's lineup for a week: each slot's player, price, games, average FP.
// showSwap: render the injury SWAP button on eligible slots (own lineup only).
function wlcLineupCardHtml(mid, wk, showSwap){
  const week = (leagueState.wlc?.weeks||{})[wk]; const pool = week?.pool||[];
  const lineup = ((leagueState.wlc?.lineups||{})[wk]||{})[mid] || {picks:[],swaps:[]};
  const total = computeWlcFP(lineup.picks, lineup.swaps, wk);
  return `<div class="card wlc-entry" style="margin:0 14px">
    <div class="we-top"><span>${lineup.picks.length} PLAYER${lineup.picks.length===1?'':'S'} · $${wlcPickCostFor(lineup.picks,pool)} SPENT</span>
      <span class="we-tot">${total.toFixed(1)}<span> FP/G</span></span></div>
    ${wlcCardsGridHtml(mid, wk, showSwap)}
  </div>`;
}
// Five portrait cards (like the Locked In screen): price, LIVE tag, last name, week
// average FP, and tonight's game FP while it's on / once it's done. Tap → player card.
function wlcCardsGridHtml(mid, wk, showSwap){
  const week = (leagueState.wlc?.weeks||{})[wk]; const pool = week?.pool||[];
  const lineup = ((leagueState.wlc?.lineups||{})[wk]||{})[mid] || {picks:[],swaps:[]};
  if(!lineup.picks.length) return '<div style="padding:16px 0;text-align:center;font-family:var(--pixel);font-size:5.5px;color:var(--text3)">NO PLAYERS</div>';
  const slots = wlcSlots(lineup.picks, lineup.swaps, wk).map((sl,i)=>({...sl, pp:pool.find(x=>x.n===sl.name)||{}}));
  slots.sort((a,b)=>(b.pp.tier||0)-(a.pp.tier||0));
  const locked = isWlcLocked(wk), today = etDateStr();
  const cards = slots.map(sl=>{
    const cur = wlcFindPlayer(sl.swap ? sl.swap.to : sl.name);
    const nm = cur?.name || (sl.swap ? sl.swap.to : sl.name), team = cur?.team || sl.pp.t;
    const tg = sl.games.find(g=>g.st._live) || sl.games.find(g=>g.date===today);
    const live = !!tg?.st?._live;
    const inj = injuryInfo(nm);
    const canSwap = showSwap && (locked || lineup.saved) && !sl.swap && !wlcSwapBlockReason(lineup, sl.name);
    const sub = live ? `<span class="lv">LIVE ${fpT(tg.st.fp)}</span>`
      : tg ? `TODAY ${fpT(tg.st.fp)}`
      : sl.gp ? `${sl.gp} GP · FP/G` : 'NO GAMES YET';
    return `<div class="wc-wrap"><div class="wc t${sl.pp.tier||1}${sl.gp?'':' dim'}" onclick="${pcardOnclick(nm)}">
      <div class="pt"><img src="${portraitUrl(team, nm)}" loading="lazy" onerror="this.style.visibility='hidden'"><span class="pr">$${sl.pp.salary||'?'}</span>
        ${live?'<span class="lvtag">LIVE</span>':''}${inj?`<span class="inj" style="background:${inj.color}">${inj.label}</span>`:''}${sl.swap?'<span class="sw">⇄</span>':''}</div>
      <div class="ln">${playerShortName(nm)}</div>
      <div class="fp">${sl.gp?sl.avg.toFixed(1):'—'}</div>
      <div class="gp">${sub}</div>
    </div>${canSwap?`<button class="wc-swap" onclick="openWlcSwapModal(${JSON.stringify(sl.name).replace(/"/g,'&quot;')})">SWAP</button>`:''}</div>`;
  }).join('');
  return `<div class="we-cards">${cards}</div>`;
}
function wlcPickCostFor(picks, pool){ return picks.reduce((a,n)=>a+(pool.find(p=>p.n===n)?.salary||0),0); }

// Everyone else's entries for the week. Picks stay hidden until lineups lock.
function wlcOtherLineupsHtml(wk, week, locked){
  const me = String(getMyId());
  const lineups = (leagueState.wlc?.lineups||{})[wk] || {};
  let mgrs = (leagueState.managers||[]).filter(m=>locked || String(m.id)!==me);
  if(week.testers) mgrs = mgrs.filter(m=>week.testers.map(String).includes(String(m.id)));
  if(!mgrs.length) return '';
  const fp = m => { const l=lineups[m.id]; return l?.picks?.length ? computeWlcFP(l.picks, l.swaps, wk) : -1; };
  if(locked) mgrs.sort((a,b)=>fp(b)-fp(a));
  const rankOf = m => 1 + mgrs.filter(x=>fp(x) > fp(m)).length;
  // after lock the theme is already shown in the banner, so the list starts right away
  const label = locked ? '' : 'ALL ENTRIES · PICKS REVEALED AT LOCK';
  return (label ? `<div class="section-label" style="padding:14px 14px 6px">${label}</div>` : '<div style="height:12px"></div>') + mgrs.map(m=>{
    const l = lineups[m.id];
    const head = `<div style="display:flex;align-items:center;gap:8px;margin:0 14px 6px">${avatarEl(m.display_name,m.color||'#4a9eff',22,6,m.icon||null,m.photo||null)}<span style="font-family:var(--pixel);font-size:6.5px;color:${String(m.id)===me?'var(--accent2)':'var(--text1)'};flex:1">${m.display_name}${String(m.id)===me?' ★':''}</span>${locked&&l?.picks?.length?`<span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">${ordinal(rankOf(m)).toUpperCase()}</span>`:''}</div>`;
    if(!l?.picks?.length) return head + `<div class="card" style="margin:0 14px 12px;font-family:var(--pixel);font-size:5.5px;color:var(--accent4)">${locked?'NO LINEUP SUBMITTED':'NO LINEUP YET'}</div>`;
    if(!locked) return head + `<div class="card" style="margin:0 14px 12px;font-family:var(--pixel);font-size:5.5px;color:var(--accent2)">LINEUP SAVED ✓ · ${l.picks.length} PLAYER${l.picks.length===1?'':'S'} · HIDDEN UNTIL LOCK</div>`;
    const mine = String(m.id)===me;
    return head + `<div style="margin-bottom:12px">${wlcLineupCardHtml(m.id, wk, mine)}</div>`;
  }).join('');
}

// Standings row tap: "Weekly Line-up Roster" for that manager
function showWlcLineupPopup(mid){
  const wk = wlcWeekKey();
  const m = (leagueState.managers||[]).find(x=>String(x.id)===String(mid)); if(!m) return;
  const isMe = String(mid)===String(getMyId());
  const lineup = ((leagueState.wlc?.lineups||{})[wk]||{})[mid];
  document.getElementById('wlc-lineup-modal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'wlc-lineup-modal'; modal.className = 'top-sheet-overlay';
  modal.onclick = e=>{ if(e.target===modal) modal.remove(); };
  const body = !lineup?.picks?.length ? '<div style="padding:24px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">NO LINEUP THIS WEEK</div>'
    : (!isMe && !isWlcLocked(wk)) ? '<div style="padding:24px 0;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3);line-height:2">PICKS ARE HIDDEN<br>UNTIL LINEUPS LOCK</div>'
    : wlcLineupCardHtml(mid, wk, false).replace('class="card wlc-entry" style="margin:0 14px"','class="card wlc-entry" style="margin:0"');
  modal.innerHTML = `<div class="top-sheet">
    <div style="display:flex;align-items:center;gap:10px;padding:16px;border-bottom:1px solid var(--border);flex-shrink:0">
      ${userAvatar(m,36,10)}
      <div style="flex:1;min-width:0">
        <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">CURRENT WEEKLY LINE-UP</div>
        <div style="font-family:var(--pixel);font-size:8px;color:var(--text1);margin-top:4px">${m.display_name}</div>
      </div>
      <button onclick="document.getElementById('wlc-lineup-modal').remove()" style="background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.2);border-radius:50%;width:28px;height:28px;color:#fff;font-size:14px;cursor:pointer">✕</button>
    </div>
    <div class="top-sheet-body" style="padding-top:12px">${body}</div>
  </div>`;
  document.body.appendChild(modal);
}

// Toggle a player in/out of the pending WLC picks
function wlcCurrentPool(){ return (leagueState.wlc?.weeks?.[wlcWeekKey()]?.pool)||[]; }
function wlcPickCost(picks){ const pool=wlcCurrentPool(); return picks.reduce((a,n)=>a+(pool.find(p=>p.n===n)?.salary||0),0); }

// Tap a portrait: show him in the preview panel pinned at the top of the grid
// (fighting-game select screen). The panel offers SELECT/CANCEL or DROP/CANCEL.
function wlcOpenPlayer(poolName){
  window._wlcPreview = poolName;
  renderWlcScreen();
}
function wlcClearPreview(){ window._wlcPreview = null; renderWlcScreen(); }

// Season averages for the preview: this season's (2026-27) averages when loaded, else the
// player's stored averages / projection
function wlcPreviewStats(name){
  const cur = wlcFindPlayer(name);
  const b = BDL_STATS[cur?.name||name];
  const db = PLAYERS_DB.find(x=>x.n===name);
  const f = v => (v==null||isNaN(v)) ? '—' : (+v).toFixed(1);
  return {
    pts: f(b?.pts ?? cur?.ppg), reb: f(b?.reb ?? cur?.rpg), ast: f(b?.ast ?? cur?.apg),
    fp: f(seasonFpPG(name, db?.fpPG)),
  };
}

function wlcPreviewHtml(pool, picks){
  const name = window._wlcPreview;
  const p = name && pool.find(x=>x.n===name);
  if(!p && picks.length){
    // Line-up so far, with its projected FP/G, so you can plan before saving
    const order = [...picks].sort((a,b)=>(pool.find(x=>x.n===b)?.tier||0)-(pool.find(x=>x.n===a)?.tier||0));
    const cost = wlcPickCostFor(picks, pool), full = picks.length>=WLC_TEAM_SIZE || cost>=WLC_SALARY_CAP;
    const proj = order.reduce((a,n)=>a+(+seasonFpPG(n, pool.find(x=>x.n===n)?.fpPG)||0),0);
    const mini = order.map(n=>{ const pp = pool.find(x=>x.n===n)||{}, cur = wlcFindPlayer(n), nm = cur?.name||n;
      return `<div class="wlc-sum-p t${pp.tier||1}" onclick="wlcOpenPlayer(${JSON.stringify(n).replace(/"/g,'&quot;')})"><img src="${portraitUrl(cur?.team||pp.t, nm)}" onerror="this.style.visibility='hidden'"><span>$${pp.salary||'?'}</span><i>${escHtmlBB(playerShortName(nm))}</i></div>`; }).join('')
      + '<div class="wlc-sum-p empty"><span>+</span></div>'.repeat(Math.max(0, WLC_TEAM_SIZE - picks.length));
    return `<div class="wlc-preview sum${full?' full':''}">
      <div class="wlc-sum-head"><span>${full ? 'LINE-UP READY' : `YOUR LINE-UP · ${picks.length}/${WLC_TEAM_SIZE}`}</span><span>$${cost} OF $${WLC_SALARY_CAP}</span></div>
      <div class="wlc-sum-row">${mini}</div>
      <div class="wlc-sum-foot"><span class="wlc-sum-proj">${proj.toFixed(1)}<small> PROJ FP/G</small></span><span class="wlc-sum-hint">${full ? 'SAVE LINE-UP BELOW ▼' : 'TAP A PORTRAIT TO ADD MORE'}</span></div>
    </div>`;
  }
  if(!p){
    return `<div class="wlc-preview empty"><div class="wlc-pv-port"><span>?</span></div>
      <div class="wlc-pv-info"><div class="wlc-pv-name blink">SELECT YOUR PLAYER</div>
      <div class="wlc-pv-sub">TAP ANY PORTRAIT BELOW</div></div></div>`;
  }
  const cur = wlcFindPlayer(p.n), nm = cur?.name || p.n, team = cur?.team || p.t;
  const pos = PLAYER_INFO[nm]?.pos || cur?.pos || '';
  const st = wlcPreviewStats(p.n);
  const sel = picks.includes(p.n);
  const q = JSON.stringify(p.n).replace(/"/g,'&quot;');
  const port = portraitUrl(team, nm);
  const box = (l,v) => `<div class="wlc-pv-stat"><div class="l">${l}</div><div class="v">${v}</div></div>`;
  const poolNames = [...pool].sort((a,b)=>(b.tier||0)-(a.tier||0)).map(x=>wlcFindPlayer(x.n)?.name || x.n);
  return `<div class="wlc-preview t${p.tier}" data-pcards="${escHtmlBB(JSON.stringify(poolNames))}">
    <div class="wlc-pv-port" onclick="${pcardOnclick(nm)}" title="Full player profile"><img src="${port}" onerror="this.style.visibility='hidden'"><span class="wlc-pv-price">$${p.salary}</span></div>
    <div class="wlc-pv-info">
      <div class="wlc-pv-head"><div style="min-width:0">
        <div class="wlc-pv-name">${nm}${injuryBadgeHtml(nm)}</div>
        <div class="wlc-pv-sub">${pos?pos+' · ':''}${team} · 2026-27 SEASON</div></div>
        ${wlcWeekGamesHtml(team)}</div>
      <div class="wlc-pv-stats">${box('PTS',st.pts)}${box('REB',st.reb)}${box('AST',st.ast)}${box('FP/G',st.fp)}</div>
      <div class="wlc-pv-btns">
        ${sel ? `<button class="wlc-pv-btn drop" onclick="wlcDropPick(${q})">DROP</button>`
              : `<button class="wlc-pv-btn select" onclick="wlcAddPick(${q})">SELECT</button>`}
        <button class="wlc-pv-btn cancel" onclick="wlcClearPreview()">CANCEL</button>
      </div>
    </div>
  </div>`;
}
// The player's NBA games during the challenge week: "10/26 @ UTA"
function wlcWeekGamesHtml(team){
  if(ymd(currentWeekStart()) !== wlcWeekKey().replace(/-/g,'')){ return ''; }
  if(!Object.keys(WEEK_GAMES).length){
    // Load once; only redraw if it actually brought games. (Before, a failed load redrew the screen
    // and tried again in a tight loop, so on some desktops Select/Cancel and the other portraits
    // were being replaced faster than a click could land.)
    if(!wlcWeekGamesHtml._loading){ wlcWeekGamesHtml._loading = true;
      loadWeekGames().then(()=>{ if(Object.keys(WEEK_GAMES).length && window._wlcPreview && currentScreen==='wlc') renderWlcScreen(); })
        .finally(()=>setTimeout(()=>{ wlcWeekGamesHtml._loading = false; }, 60000)); }
    return '<div class="wlc-pv-games"></div>'; }
  const g = teamWeekGames(team);
  const rows = g.map(x=>`<div>${+x.date.slice(4,6)}/${+x.date.slice(6,8)} ${x.isHome?'vs.':'@'} ${x.opp}</div>`).join('');
  return `<div class="wlc-pv-games"><div class="h">${g.length} GAME${g.length===1?'':'S'}</div>${rows||'<div>—</div>'}</div>`;
}
function wlcAddPick(poolName){
  const picks = window._wlcCurrentPicks||[];
  const p = wlcCurrentPool().find(x=>x.n===poolName);
  if(!p || picks.includes(poolName)) return;
  if(picks.length >= WLC_TEAM_SIZE){ toast(`Max ${WLC_TEAM_SIZE} players`); return; }
  if(wlcPickCost(picks)+p.salary > WLC_SALARY_CAP){ toast(`Only $${WLC_SALARY_CAP-wlcPickCost(picks)} left — he costs $${p.salary}`); return; }
  window._wlcCurrentPicks = [...picks, poolName];
  window._wlcPreview = null;
  document.getElementById('player-card-modal')?.remove();
  renderWlcScreen();
}
function wlcDropPick(poolName){
  window._wlcCurrentPicks = (window._wlcCurrentPicks||[]).filter(n=>n!==poolName);
  window._wlcPreview = null;
  renderWlcScreen();
}

// Open swap modal for mid-week injury swap
function openWlcSwapModal(fromName){
  const wk = wlcWeekKey();
  const week = (leagueState.wlc?.weeks||{})[wk];
  if(!week){ toast('No active week'); return; }
  const pool = week.pool || [];
  const fromP = pool.find(p=>p.n===fromName);
  if(!fromP){ toast('Player not found'); return; }
  const lineup = getMyWlcLineup(wk);
  const blocked = wlcSwapBlockReason(lineup, fromName);
  if(blocked){ toast(blocked); return; }

  // Find same-tier players not already in lineup or swapped
  const alreadyUsed = new Set([...lineup.picks, ...(lineup.swaps||[]).map(s=>s.to)]);
  const eligible = pool.filter(p=>p.tier===fromP.tier && p.n!==fromName && !alreadyUsed.has(p.n));

  if(!eligible.length){ toast('No available players in this tier'); return; }

  // Build a simple modal
  let modal = document.getElementById('wlc-swap-modal');
  if(modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'wlc-swap-modal';
  modal.className = 'modal-overlay';
  modal.style.display = 'flex';
  let listHtml = eligible.map(p=>`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border);">
      <div>
        <div style="font-family:var(--pixel);font-size:6.5px">${p.n}</div>
        <div style="font-family:var(--pixel);font-size:5.5px;line-height:1.8;color:var(--text3)">${p.t} · ${(+seasonFpPG(p.n, p.fpPG)||0).toFixed(1)} FP/G</div>
      </div>
      <button onclick="doWlcSwap(${JSON.stringify(fromName).replace(/"/g,'&quot;')},${JSON.stringify(p.n).replace(/"/g,'&quot;')})" style="background:var(--accent2);border:none;border-radius:4px;color:var(--bg);font-family:var(--pixel);font-size:5.5px;padding:6px 10px;cursor:pointer">SELECT</button>
    </div>`).join('');
  modal.innerHTML = `
    <div class="modal-box" style="max-width:360px;width:calc(100% - 32px);">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
        <div style="font-family:var(--pixel);font-size:7px;color:var(--accent3)">SWAP ${fromName.split(' ').pop().toUpperCase()}</div>
        <button onclick="document.getElementById('wlc-swap-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:10px">SELECT SAME TIER ($${fromP.tier}) REPLACEMENT:</div>
      ${listHtml}
    </div>`;
  document.body.appendChild(modal);
}

function renderWlcNoWeek(el, wk){
  const isComm = myProfile?.is_commissioner;
  el.innerHTML = `
    <div style="padding:20px 14px;">
      <div class="card">
        <div class="empty-state">
          <div class="icon" style="font-size:28px">🔮</div>
          <div class="label">${WLC_HOLD_WEEKS.has(wk)?'THIS WEEK\'S CHALLENGE':'NO ACTIVE WEEK'}<br/><span style="color:var(--text3);font-size:5px">${WLC_HOLD_WEEKS.has(wk)?'BEING UPDATED · BACK SOON':'CHECK BACK MONDAY'}</span></div>
        </div>
      </div>
      ${isComm ? `
      <div style="margin-top:16px">
        <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin-bottom:8px;">COMMISSIONER: GENERATE THIS WEEK'S POOL</div>
        <button class="btn btn-full btn-primary" onclick="commGenerateWlcWeek()">⚡ GENERATE WEEK</button>
      </div>` : ''}
    </div>
    <div style="margin-top:8px">
      <div class="section-label">STANDINGS</div>
      <div class="wlc-standings-table" id="wlc-standings-body"></div>
    </div>`;
  const standDiv = el.querySelector('#wlc-standings-body');
  if(standDiv) renderWlcStandings(standDiv);
}

// Shared portrait grid. onTap(poolName) → onclick JS string.
function wlcGridHtml(pool, onTap, selected, previewing){
  let html = '<div class="wlc-grid">';
  for(let tier=5; tier>=1; tier--){
    html += `<div class="wlc-tier-row t${tier}"><div class="wlc-tier-tag">$${tier}</div>`;
    for(const p of pool.filter(x=>x.tier===tier)){
      const cur = wlcFindPlayer(p.n);
      const team = cur?.team || p.t;
      const nm = cur?.name || p.n;
      const port = portraitUrl(team, nm);
      const parts = nm.split(' ');
      const sel = (selected||[]).includes(p.n);
      const inj = injuryInfo(nm);
      const pos = PLAYER_INFO[nm]?.pos || cur?.pos || '';
      const pv = previewing===p.n;
      html += `<div class="wlc-pcard${sel?' selected':''}${pv?' previewing':''}" onclick="${onTap(p.n)}">${pv?'<span class="wlc-p1">P1</span>':''}
        <div class="wlc-pimg"><img src="${port}" loading="lazy" onerror="this.style.visibility='hidden'">${inj?`<span class="wlc-pinj" style="background:${inj.color}">${inj.label}</span>`:''}${sel?'<span class="wlc-pcheck">✓</span>':''}</div>
        <div class="wlc-pname">${parts[0]}<br>${parts.slice(1).join(' ')}${(team||pos)?`<div class="wlc-ppos">${[team,pos].filter(Boolean).join(' • ')}</div>`:''}</div>
      </div>`;
    }
    html += '</div>';
  }
  return html + '</div>';
}

function renderWlcPendingApproval(el, week, wk){
  const isComm = myProfile?.is_commissioner;
  const fmt = d => d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const [ws, we] = wlcWeekRange(wk);
  if(!isComm){
    el.innerHTML = `<div style="padding:12px 14px"><div class="card"><div class="empty-state"><div class="icon">⏳</div><div class="label">THIS WEEK'S CHALLENGE<br/><span style="color:var(--text3);font-size:5px">${week.held?'BEING UPDATED · BACK SOON':'WAITING FOR COMMISSIONER APPROVAL'}</span></div></div></div></div>`;
    return;
  }
  const q = n => JSON.stringify(n).replace(/"/g,'&quot;');
  el.innerHTML = `
    <div class="wlc-banner">
      <div class="wlc-banner-title">REVIEW BEFORE RELEASE</div>
      <div class="wlc-banner-theme">${wlcThemeName(week, wk).toUpperCase()}</div>
      <div class="wlc-banner-dates">${fmt(statDateObj(ws))} – ${fmt(statDateObj(we))}${week.testers?' · 🧪 TEST WEEK':''}</div>
    </div>
    <div style="padding:0 14px 10px">
      <div style="font-family:var(--pixel);font-size:6.5px;line-height:1.8;color:var(--text2);line-height:1.5;margin-bottom:8px">Check the ${(week.pool||[]).length} players below. <b>Tap any player to replace him</b> — the replacement keeps the same price tier.</div>
      <div style="display:flex;gap:6px">
        <input id="wlc-theme-input" value="${(week.theme||'').replace(/"/g,'&quot;')}" style="flex:1;min-width:0;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text1);padding:8px"/>
        <button class="btn btn-sm btn-secondary" onclick="commRenameWlcTheme('${wk}')">RENAME</button>
      </div>
    </div>
    ${wlcGridHtml(week.pool||[], n=>`openWlcReplaceModal('${wk}',${q(n)})`)}
    <div style="padding:12px 14px 24px;display:flex;flex-direction:column;gap:8px">
      <button class="btn btn-full btn-primary" onclick="commApproveWlcWeek('${wk}')">✓ APPROVE & GO LIVE</button>
      <button class="btn btn-full btn-secondary" onclick="commRejectWlcWeek('${wk}')">✕ DISCARD — GENERATE A NEW POOL</button>
    </div>`;
}

async function commRenameWlcTheme(wk){
  const v = document.getElementById('wlc-theme-input')?.value.trim();
  const w = leagueState.wlc?.weeks?.[wk]; if(!w || !v) return;
  w.theme = v; await saveLeagueState(); toast('Theme renamed'); renderWlcScreen(); renderAdminContent();
}

// Pick a replacement for one pool player (same tier)
function openWlcReplaceModal(wk, poolName, query){
  const w = leagueState.wlc?.weeks?.[wk]; if(!w) return;
  const slot = (w.pool||[]).find(p=>p.n===poolName); if(!slot) return;
  const inPool = new Set((w.pool||[]).map(p=>normName(p.n)));
  const ql = normName(query||'');
  const poolTier = n => (w.pool||[]).find(p=>normName(p.n)===normName(n))?.tier;
  // Every player in the league's player list (not just the ~190 with projections)
  const dbBy = new Map(PLAYERS_DB.map(p=>[normName(p.n), p]));
  const cands = PLAYERS
    .map(cur=>{ const d=dbBy.get(normName(cur.name)); const n=d?.n||cur.name; return {n, name:cur.name, t:cur.team||d?.t, fpPG:seasonFpPG(cur.name, d?.fpPG||0), inPool:inPool.has(normName(n))}; })
    .filter(c=>c && normName(c.n)!==normName(poolName) && (!ql || normName(c.name).includes(ql)))
    .sort((a,b)=>(b.fpPG||0)-(a.fpPG||0)).slice(0,80);
  document.getElementById('wlc-replace-modal')?.remove();
  const m = document.createElement('div');
  m.id='wlc-replace-modal'; m.className='top-sheet-overlay';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  const q = n => JSON.stringify(n).replace(/"/g,'&quot;');
  m.innerHTML = `<div class="top-sheet">
    <div style="padding:14px 16px;border-bottom:1px solid var(--border);flex-shrink:0">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div style="font-family:var(--pixel);font-size:7px;color:var(--accent3)">REPLACE ${poolName.toUpperCase()} · $${slot.tier} TIER</div>
        <button onclick="document.getElementById('wlc-replace-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer">✕</button>
      </div>
      <input id="wlc-replace-search" placeholder="Search players…" value="${(query||'').replace(/"/g,'&quot;')}" oninput="openWlcReplaceModal('${wk}',${q(poolName)},this.value)" style="width:100%;box-sizing:border-box;margin-top:10px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text1);padding:8px"/>
    </div>
    <div class="top-sheet-body">
      ${cands.map(c=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid var(--border)">
        <div onclick="${pcardOnclick(c.name)}" style="cursor:pointer;min-width:0"><div style="font-family:var(--pixel);font-size:6.5px;color:var(--text1)">${c.name}${injuryBadgeHtml(c.name)}${c.inPool?` <span style="font-size:4.5px;color:#ffd93d">IN POOL · $${poolTier(c.n)}</span>`:''}</div><div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3)">${c.t} · ${(c.fpPG||0).toFixed?c.fpPG.toFixed(1):c.fpPG} FP/G</div></div>
        <button class="btn btn-sm btn-primary" onclick="commReplaceWlcPlayer('${wk}',${q(poolName)},${q(c.n)})">${c.inPool?'SWAP':'USE'}</button>
      </div>`).join('') || '<div style="padding:20px 0;text-align:center;color:var(--text3)">No players found</div>'}
    </div></div>`;
  document.body.appendChild(m);
  if(query!==undefined){ const inp=document.getElementById('wlc-replace-search'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
}

async function commReplaceWlcPlayer(wk, oldName, newName){
  const w = leagueState.wlc?.weeks?.[wk]; if(!w) return;
  const i = (w.pool||[]).findIndex(p=>p.n===oldName); if(i<0) return;
  const j = (w.pool||[]).findIndex(p=>normName(p.n)===normName(newName));
  if(j>=0){
    // Already in the pool: swap the two players' spots (each takes the other's price)
    const a = w.pool[i], b = w.pool[j];
    w.pool[i] = {...b, tier:a.tier, salary:a.salary};
    w.pool[j] = {...a, tier:b.tier, salary:b.salary};
  } else {
    const db = PLAYERS_DB.find(p=>normName(p.n)===normName(newName)) || {n:newName};
    const cur = wlcFindPlayer(newName);
    w.pool[i] = {...db, t:cur?.team||db.t, fpPG:db.fpPG ?? +(seasonFpPG(cur?.name||newName, 0)||0).toFixed(1), tier:w.pool[i].tier, salary:w.pool[i].salary};
  }
  await saveLeagueState();
  document.getElementById('wlc-replace-modal')?.remove();
  toast(j>=0 ? `Swapped ${oldName} ⇄ ${newName}` : `${oldName} ➜ ${wlcFindPlayer(newName)?.name||newName}`);
  renderWlcScreen();
}

// Challenge standings: head-to-head points. Each final week you get 1 point for every lineup you
// outscored, +3 for winning the week. Ranked by this run's points, then total points, then win %.
const WLC_WIN_BONUS = 3;
function wlcPointsTable(){
  const weeks = leagueState.wlc?.weeks || {}, res = leagueState.wlc?.results || {};
  const run = RUNS.find(r=>{ const t = todayKey(); return t >= r.start && t <= r.end; }) || RUNS.find(r=>r.id===currentRun) || RUNS[0];
  const keys = Object.keys(res).filter(wk=>weeks[wk] && !weeks[wk].testers && weeks[wk].status==='final').sort();
  const T = {};
  for(const wk of keys){
    const r = res[wk], sc = Object.entries(r.scores||{}).map(([id,fp])=>[String(id), +fp||0]);
    const winners = (r.winners||[]).map(String), inRun = wk >= run.start && wk <= run.end;
    for(const [id,fp] of sc){
      const won = winners.includes(id), pts = sc.filter(([o,f])=>o!==id && f<fp).length + (won ? WLC_WIN_BONUS : 0);
      const t = T[id] || (T[id] = {run:0, total:0, wins:0, weeks:0});
      t.total += pts; if(inRun) t.run += pts; t.wins += won ? 1 : 0; t.weeks++;
    }
  }
  return {T, run};
}
function renderWlcStandings(container){
  const managers = leagueState.managers || [];
  if(!managers.length){
    container.innerHTML = '<div style="padding:16px;text-align:center;font-family:var(--pixel);font-size:6px;color:var(--text3)">NO STANDINGS YET</div>';
    return;
  }
  const myId = String(getMyId()), {T, run} = wlcPointsTable();
  const rows = managers.map(m=>({m, ...(T[String(m.id)] || {run:0, total:0, wins:0, weeks:0})}))
    .map(r=>({...r, pct: r.weeks ? r.wins/r.weeks : -1}))
    .sort((a,b)=> b.run-a.run || b.total-a.total || b.pct-a.pct || String(a.m.display_name).localeCompare(String(b.m.display_name)));
  const runName = (run?.name||'Run').toUpperCase();
  const row = (r, i) => { const m = r.m, me = String(m.id)===myId;
    return `<div class="wlc-standings-row ws-row${me?' me':''}" onclick="showWlcLineupPopup('${m.id}')">
      <span class="wlc-standings-rank">${i+1}</span>
      ${avatarEl(m.display_name,m.color||'#4a9eff',24,6,m.icon||null,m.photo||null)}
      <span class="wlc-standings-name ws-nm">${escHtmlBB(m.display_name)}${me?' ★':''}</span>
      <span class="ws-c ws-run${r.run?'':' z'}">${r.run}</span>
      <span class="ws-c${r.total?'':' z'}">${r.total}</span>
      <span class="ws-c ws-pct${r.weeks?'':' z'}">${r.weeks ? Math.round(100*r.pct)+'%' : '—'}</span>
    </div>`; };
  container.innerHTML = `
    <div class="ws-head"><span class="ws-hn">STANDINGS</span><span class="ws-c">${runName}<br>PTS</span><span class="ws-c">TOTAL<br>PTS</span><span class="ws-c">WIN<br>%</span></div>
    <div class="wlc-standings-table" style="padding:0">${rows.map(row).join('')}</div>
    <div class="ws-how">1 PT FOR EVERY LINEUP YOU OUTSCORE · <b>+${WLC_WIN_BONUS}</b> FOR A WEEKLY WIN · <span onclick="showWlcRules()" style="text-decoration:underline;cursor:pointer">RULES</span></div>`;
}

// ── WEEK PREVIEW (Commissioner, read-only) ───────────────────────────────────
// What the next 7 days' Daily Duels and next Weekly Challenge pool would be if generated now.
// Nothing is saved: duels are made the same way the app makes them each morning, but injuries
// and trades can still change the real ones on the day.
async function showWeekPreview(startKey){
  document.getElementById('wp-modal')?.remove();
  const m = document.createElement('div'); m.id='wp-modal'; m.className='modal-overlay'; m.style.display='flex';
  m.onclick = e=>{ if(e.target===m) m.remove(); };
  m.innerHTML = `<div class="modal-box wp-box"><div class="wp-head"><b>👀 WEEK PREVIEW</b><button onclick="document.getElementById('wp-modal').remove()">✕</button></div><div id="wp-body" class="wp-note">BUILDING THE WEEK… (ABOUT 10 SECONDS)</div></div>`;
  document.body.appendChild(m);
  const add = (dk,n)=>{ const [y,mo,d]=dk.split('-').map(Number); const t=new Date(y,mo-1,d+n,12); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`; };
  const t0 = todayKey(), first = startKey || add(t0, 1);
  const days = [], made = [];
  for(let i=0;i<7;i++){
    const dk = add(first,i); let d = null;
    try{ d = (leagueState.duels||{})[dk] || await autoGenerateDuel(dk, made.slice()); }catch(e){ console.warn('[preview]', dk, e); }
    days.push({dk, d, dark: _schedCache[dk]?.empty}); if(d && !(leagueState.duels||{})[dk]) made.push(d);
  }
  // Next Weekly Challenge: the saved week if it already exists, otherwise the proposal
  const nextMon = (()=>{ for(let i=0;i<7;i++){ const k=add(first,i); const [y,mo,d]=k.split('-').map(Number); if(new Date(y,mo-1,d,12).getDay()===1) return k; } return first; })();
  const wk = wlcWeekKey(nextMon), saved = leagueState.wlc?.weeks?.[wk];
  const prop = saved && !saved.testers ? {theme:saved.theme, pool:saved.pool, saved:true} : generateWlcProposal(nextMon);
  const dayName = dk => { const [y,mo,d]=dk.split('-').map(Number); return new Date(y,mo-1,d,12).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}).toUpperCase(); };
  const side = (d, n) => {
    if(d.type==='team'){ const ab = n===1?d.team1:d.team2, u = getTeamLogoUrl(ab);
      return `<div class="wp-side">${u?`<img class="lg" src="${u}">`:''}<span>${ab}</span></div>`; }
    const p = getPlayer(n===1?d.pid1:d.pid2);
    return `<div class="wp-side">${p?`<img src="${portraitUrl(p.team,p.name)}" onerror="this.style.visibility='hidden'">`:''}<span>${p?escHtmlBB(playerShortName(p.name)):'?'}</span><i>${p?p.team:''}</i></div>`;
  };
  const lockTxt = d => d?.lockAt ? 'LOCKS '+new Date(d.lockAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).toUpperCase()+' ET' : '';
  const dayHtml = ({dk,d,dark}) => `<div class="wp-day">
      <div class="wp-dh"><b>${dayName(dk)}</b><span>${d ? escHtmlBB((duelThemeFor(dk)?.name)||'DAILY DUEL') : ''}</span></div>
      ${d ? `<div class="wp-q">${escHtmlBB(d.prompt||'')}</div><div class="wp-vs">${side(d,1)}<em>VS</em>${side(d,2)}</div><div class="wp-lock">${(leagueState.duels||{})[dk]?'ALREADY SET · ':'TENTATIVE · '}${lockTxt(d)}</div>`
          : `<div class="wp-none">${dark ? '💤 NO NBA GAMES · NO DUEL' : 'COULD NOT BUILD (SCHEDULE NOT LOADED)'}</div>`}
    </div>`;
  const tiers = [5,4,3,2,1].map(t=>`<div class="wp-tier"><div class="wp-tl">$${t}</div><div class="wp-tr">${(prop.pool||[]).filter(p=>p.salary===t).map(p=>`<div class="wp-pp"><img src="${portraitUrl(p.t,p.n)}" onerror="this.style.visibility='hidden'"><span>${escHtmlBB(playerShortName(p.n))}</span><i>${p.t} · ${(+p.fpPG||0).toFixed(1)}</i></div>`).join('')}</div></div>`).join('');
  const body = document.getElementById('wp-body'); if(!body) return;
  body.className = '';
  body.innerHTML = `<div class="wp-sec">DAILY DUELS · ${dayName(first)} – ${dayName(add(first,6))}</div>
    <div class="wp-note">Tentative: made the same way the app makes them each morning, but injuries and roster moves can change a day's pick. Nothing here is saved.</div>
    ${days.map(dayHtml).join('')}
    <div class="wp-sec">WEEKLY CHALLENGE · WEEK OF ${dayName(wk)}</div>
    <div class="wp-theme">${escHtmlBB(prop.theme||'')}${prop.saved?' · ALREADY GENERATED':' · PROPOSAL'}</div>
    ${tiers}
    <button class="btn btn-primary btn-full" style="margin-top:12px" onclick="editWlcFromPreview('${wk}')">✏️ EDIT THIS CHALLENGE (THEME & PLAYERS)</button>`;
  window._wpProp = {wk, prop};
}
// From the preview: save this proposal as a draft only the commissioner sees (held, so it can't
// open by itself), then jump to the Challenge tab's review screen to rename and swap players.
async function editWlcFromPreview(wk){
  const {prop} = (window._wpProp?.wk===wk ? window._wpProp : {}); if(!prop) return;
  if(!leagueState.wlc) leagueState.wlc = {weeks:{},lineups:{},results:{},standings:{}};
  const cur = leagueState.wlc.weeks[wk];
  if(cur && cur.status==='active'){ toast('That week is live — use TAKE DOWN TO EDIT in the Commissioner Panel'); return; }
  if(!cur || cur.testers) leagueState.wlc.weeks[wk] = {theme:prop.theme, pool:prop.pool, status:'pending', held:true, createdAt:new Date().toISOString()};
  else cur.held = true;
  await saveLeagueState();
  document.getElementById('wp-modal')?.remove();
  if(typeof closeAdminPanel==='function') closeAdminPanel();
  window._wlcEditWeek = wk;
  showScreen('wlc');
  toast('Tap any player to replace him · rename the theme at the top · APPROVE when done');
}

// ── WLC ADMIN (Commissioner) ──────────────────────────────────────────────────

async function commGenerateWlcWeek(testMode){
  // Sunday with no live week: generate for tomorrow so picks can open tonight
  const nk = !testMode ? wlcSundayNextKey() : null;
  const proposal = generateWlcProposal(nk || undefined);
  if(!leagueState.wlc) leagueState.wlc = {weeks:{},lineups:{},results:{},standings:{}};
  let testers = null;
  if(testMode){
    testers = [...document.querySelectorAll('.wlc-tester-cb:checked')].map(cb=>cb.value);
    if(!testers.map(String).includes(String(getMyId()))) testers.push(String(getMyId()));
  }
  leagueState.wlc.weeks[proposal.weekKey] = {
    theme: proposal.theme,
    pool: proposal.pool,
    status: 'pending',
    tipoffTime: null,
    createdAt: new Date().toISOString(),
    ...(testers ? {testers} : {}),
  };
  await saveLeagueState();
  toast(testers ? `Test week generated: ${proposal.theme}` : `Generated: ${proposal.theme}`);
  renderAdminContent();
  renderWlcScreen();
}

async function commApproveWlcWeek(weekKey){
  if(!leagueState.wlc?.weeks?.[weekKey]) return;
  leagueState.wlc.weeks[weekKey].status = 'active';
  delete leagueState.wlc.weeks[weekKey].held;
  // Default tip-off to Monday of that week at 7am ET (11:00 UTC in EST / 12:00 UTC in EDT)
  // weekKey is a Monday ISO date string
  // Lock at Monday's first tip-off. Approved after that (e.g. testing)? Leave picks
  // open until the commissioner sets a lock time instead of locking instantly.
  const tip = await firstTipOn(weekKey);
  const late = !tip || new Date(tip) <= new Date();
  leagueState.wlc.weeks[weekKey].tipoffTime = late ? null : tip;
  await saveLeagueState();
  toast(late ? 'Week is LIVE — picks open until you set a lock time.' : 'Week is LIVE! Users can now submit lineups.');
  renderAdminContent();
  renderWlcScreen();
}

// Turn a test week into a normal week everyone can see
async function commMakeWlcPublic(weekKey){
  const w = leagueState.wlc?.weeks?.[weekKey]; if(!w) return;
  if(!confirm('Make this week visible to the whole league?')) return;
  delete w.testers;
  await saveLeagueState();
  toast('Week is now visible to everyone.');
  renderAdminContent(); renderWlcScreen();
}

// Pull a live week back into review: players see "being updated", the commissioner can rename it
// and swap players, and APPROVE puts it back live. Nothing reopens it automatically meanwhile.
async function commHoldWlcWeek(weekKey){
  const w = leagueState.wlc?.weeks?.[weekKey]; if(!w) return;
  w.status = 'pending'; w.held = true;
  await saveLeagueState();
  toast('Challenge taken down — edit it on the Challenge tab, then APPROVE');
  renderAdminContent();
  if(currentScreen==='wlc') renderWlcScreen();
}
async function commRejectWlcWeek(weekKey){
  if(!leagueState.wlc?.weeks?.[weekKey]) return;
  delete leagueState.wlc.weeks[weekKey];
  await saveLeagueState();
  toast('Week rejected. Generate a new one.');
  renderWlcScreen();
}

async function commSetTipoff(weekKey, isoDateTime){
  if(!leagueState.wlc?.weeks?.[weekKey]) return;
  leagueState.wlc.weeks[weekKey].tipoffTime = isoDateTime;
  await saveLeagueState();
  toast(isoDateTime ? 'Lock time set.' : 'Picks reopened.');
  renderAdminContent();
  renderWlcScreen();
}
// From the admin datetime input (viewer's local time) → ISO
function commSetTipoffFromInput(weekKey){
  const v = document.getElementById('wlc-lock-input')?.value;
  if(!v){ toast('Pick a date and time'); return; }
  commSetTipoff(weekKey, new Date(v).toISOString());
}

// Wipe a week completely (for test weeks): pool, lineups, results, and any
// standings it added when finalized.
async function commResetWlcWeek(weekKey){
  if(!confirm(`Delete the ${wlcWeekLabel(weekKey)} Weekly Line-up Challenge and everyone's lineups for it? This can't be undone.`)) return;
  await loadLeagueState();
  const w = leagueState.wlc || {};
  const res = (w.results||{})[weekKey];
  const wasTest = !!(w.weeks||{})[weekKey]?.testers; // test weeks never touched standings
  if(res && w.standings && !wasTest){
    for(const [mid,fp] of Object.entries(res.scores||{})){
      const st = w.standings[mid]; if(!st) continue;
      st.totalFP = +((st.totalFP||0) - fp).toFixed(1);
      if((res.winners||[]).map(String).includes(String(mid))) st.wins = Math.max(0,(st.wins||0)-1);
      if(!st.wins && !st.totalFP) delete w.standings[mid];
    }
  }
  for(const k of ['weeks','lineups','results']) if(w[k]) delete w[k][weekKey];
  await saveLeagueState();
  toast('Week reset.');
  renderAdminContent();
  renderWlcScreen();
}

async function commFinalizeWeek(weekKey){
  const test = !!leagueState.wlc?.weeks?.[weekKey]?.testers;
  await finalizeWlcWeek(weekKey);
  const r = leagueState.wlc?.results?.[weekKey];
  const names = (r?.winners||[]).map(id=>(leagueState.managers||[]).find(m=>String(m.id)===String(id))?.display_name||id).join(' & ');
  toast(test ? `Test week finalized — winner: ${names||'none'} (real standings unchanged)` : 'Week finalized! Standings updated.');
  renderAdminContent();
  renderWlcScreen();
}

// WLC section in admin panel
function renderAdminWlcSection(){
  const wk = wlcWeekKey();
  const week = (leagueState.wlc?.weeks||{})[wk];
  const prevWks = Object.keys(leagueState.wlc?.weeks||{}).sort().reverse().filter(k=>k!==wk).slice(0,4);
  let html = `
    <div style="margin-top:16px">
      <div style="font-family:var(--pixel);font-size:8px;color:var(--accent3);margin-bottom:10px">🔮 LINE-UP CHALLENGE</div>
      <div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin-bottom:8px">CURRENT WEEK: ${wlcWeekLabel(wk)}</div>`;

  if(!week){
    const myId = String(getMyId());
    html += `
      <button class="btn btn-full btn-primary" onclick="commGenerateWlcWeek(false)">⚡ GENERATE THIS WEEK (WHOLE LEAGUE)</button>
      <div style="margin-top:12px;padding:10px;border:1px dashed #ffd93d;border-radius:var(--radius)">
        <div style="font-family:var(--pixel);font-size:6px;color:#ffd93d;margin-bottom:6px">🧪 TEST WEEK — ONLY THESE PEOPLE SEE IT</div>
        ${(leagueState.managers||[]).map(m=>`
          <label style="display:flex;align-items:center;gap:8px;padding:3px 0;font-family:var(--pixel);font-size:6.5px;line-height:1.8">
            <input type="checkbox" class="wlc-tester-cb" value="${m.id}" ${String(m.id)===myId?'checked disabled':''}/> ${m.display_name}
          </label>`).join('')}
        <div style="font-family:var(--pixel);font-size:6px;line-height:1.8;color:var(--text3);margin:6px 0;line-height:1.5">Everyone else keeps seeing "No active week." Finalizing a test week shows the winner but never changes the real standings.</div>
        <button class="btn btn-full btn-secondary" style="border-color:#ffd93d;color:#ffd93d" onclick="commGenerateWlcWeek(true)">🧪 GENERATE TEST WEEK</button>
      </div>`;
  } else if(week.status==='pending'){
    html += `
      <div style="font-family:var(--pixel);font-size:6px;color:var(--accent3);margin-bottom:8px">STATUS: PENDING — Theme: ${week.theme}</div>
      <button class="btn btn-full btn-secondary" style="margin-bottom:8px" onclick="closeAdminPanel&&closeAdminPanel();showScreen('wlc')">👀 REVIEW PLAYERS ON THE WEEKLY LINE-UP CHALLENGE TAB</button>
      <button class="btn btn-full btn-primary" onclick="commApproveWlcWeek('${wk}')" style="margin-bottom:8px">✓ APPROVE</button>
      <button class="btn btn-full btn-secondary" onclick="commRejectWlcWeek('${wk}')">✕ REJECT</button>`;
  } else if(week.status==='active'){
    const locked = isWlcLocked(wk);
    html += `
      <div style="font-family:var(--pixel);font-size:6px;color:var(--accent2);margin-bottom:8px">STATUS: LIVE — ${week.theme}</div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:8px">PICKS: ${locked?'🔒 LOCKED':'OPEN'}${week.tipoffTime?` · LOCK ${locked?'WAS':'AT'} ${new Date(week.tipoffTime).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}`:' · NO LOCK TIME SET'}</div>
      <div style="display:flex;gap:6px;margin-bottom:6px">
        <input id="wlc-lock-input" type="datetime-local" style="flex:1;min-width:0;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);padding:6px"/>
        <button class="btn btn-sm btn-secondary" onclick="commSetTipoffFromInput('${wk}')">SET LOCK</button>
      </div>
      ${locked?`<button class="btn btn-full btn-secondary" style="margin-bottom:8px" onclick="commSetTipoff('${wk}',null)">🔓 REOPEN PICKS</button>`:''}
      <button class="btn btn-full btn-secondary" style="margin-bottom:8px" onclick="commHoldWlcWeek('${wk}')">⏸ TAKE DOWN TO EDIT</button>
      <button class="btn btn-full btn-danger" onclick="commFinalizeWeek('${wk}')">🏁 FINALIZE WEEK</button>`;
  } else if(week.status==='final'){
    html += `<div style="font-family:var(--pixel);font-size:6px;color:var(--text3)">WEEK FINALIZED ✓</div>`;
  }
  if(week?.testers){
    const names = week.testers.map(id=>(leagueState.managers||[]).find(m=>String(m.id)===String(id))?.display_name||'?').join(', ');
    html = html.replace('🔮 LINE-UP CHALLENGE</div>', `🔮 LINE-UP CHALLENGE</div><div style="font-family:var(--pixel);font-size:5.5px;color:#ffd93d;margin-bottom:8px">🧪 TEST MODE — VISIBLE ONLY TO: ${names.toUpperCase()}</div>`);
    if(week.status!=='final') html += `<button class="btn btn-full btn-secondary" style="margin-top:8px" onclick="commMakeWlcPublic('${wk}')">📣 MAKE VISIBLE TO EVERYONE</button>`;
  }
  if(week?.status==='final' && leagueState.wlc?.results?.[wk]){
    const r = leagueState.wlc.results[wk];
    const nm = id => (leagueState.managers||[]).find(m=>String(m.id)===String(id))?.display_name || id;
    html += `<div style="margin-top:8px;font-family:var(--pixel);font-size:6.5px;line-height:1.8;color:var(--text2);line-height:1.7">
      ${Object.entries(r.scores||{}).sort((a,b)=>b[1]-a[1]).map(([id,fp])=>`${(r.winners||[]).map(String).includes(String(id))?'🏆 ':''}${nm(id)}: ${fp.toFixed(1)} FP`).join('<br>')||'No lineups'}
    </div>`;
  }
  if(week){
    html += `<button class="btn btn-full btn-secondary" style="margin-top:8px;border-color:#ffd93d;color:#ffd93d" onclick="commResetWlcWeek('${wk}')">🗑 RESET THIS WEEK (TEST)</button>`;
  }

  if(prevWks.length){
    html += `<div style="font-family:var(--pixel);font-size:6px;color:var(--text3);margin-top:12px;margin-bottom:6px">PAST WEEKS</div>`;
    for(const pw of prevWks){
      const pw_week = leagueState.wlc.weeks[pw];
      html += `<div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);padding:5px 0;border-bottom:1px solid var(--border)">${wlcWeekLabel(pw)} — ${pw_week?.theme||'?'} (${pw_week?.status||'?'})</div>`;
    }
  }

  html += '</div>';
  return html;
}

// ── WLC RULES MODAL ──────────────────────────────────────────────────────────
function showWlcRules(){
  let modal=document.getElementById('wlc-rules-modal');
  if(modal) modal.remove();
  modal=document.createElement('div');
  modal.id='wlc-rules-modal';
  modal.className='modal-overlay';
  modal.style.display='flex';
  // Same layout as the Fantasy rules: colored sections, label/value rows, a short note under each
  const section=(title,color,body)=>`
    <div style="margin-bottom:18px">
      <div style="font-family:var(--pixel);font-size:6.5px;color:${color};margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--border)">${title}</div>
      ${body}
    </div>`;
  const row=(label,value)=>`
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05)">
      <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">${label}</span>
      <span style="font-family:var(--pixel);font-size:6px;color:var(--text1);text-align:right;max-width:58%;line-height:1.6">${value}</span>
    </div>`;
  const note=t=>`<div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">${t}</div>`;
  const fpRows=[['Points, Rebounds, Assists','+ 1 FP each'],['Steals, Blocks','+ 1 FP each'],['Missed FG, Missed FT','− 1 FP each'],['Turnovers','− 1 FP each'],['Flagrant & Technical Fouls','− 1 FP each']].map(([l,v])=>row(l,v)).join('');
  modal.innerHTML=`
    <div class="modal-box" style="max-width:440px;width:calc(100% - 32px);max-height:88vh;overflow-y:auto;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        <div style="font-family:var(--pixel);font-size:8px;color:var(--accent3)">📖 CHALLENGE RULES</div>
        <button onclick="document.getElementById('wlc-rules-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>

      ${section('BUILD YOUR LINE-UP','var(--accent2)',`
        ${row('Players','1 to 5')}
        ${row('Salary cap','$15')}
        ${row('Player pool','25 players · 5 tiers, $1 – $5')}
        ${row('Theme','New pool every week')}
        ${note('Tap a player to preview him, then tap Select. Mix tiers however you like: three $5 stars, five $1 sleepers, anything up to $15.')}
      `)}

      ${section('LOCK','var(--accent1)',`
        ${row('Saving','Final once you confirm')}
        ${row('Picks lock','Monday · 7 AM ET')}
        ${row('Other lineups','Hidden until lock')}
      `)}

      ${section('WEEKLY SCORING','var(--accent3)',`
        ${row('Each player scores','Avg FP per game, Mon–Sun')}
        ${row('Your score','Sum of your players\' averages')}
        ${row('Player doesn\'t play','0 FP')}
        ${row('Weekly winner','Highest score')}
        ${note('Averages mean a player with 4 games has no edge over one with 2.')}
      `)}

      ${section('FANTASY POINTS (PER GAME)','var(--accent5)',`
        ${fpRows}
      `)}

      ${section('INJURY SWAP','var(--accent4)',`
        ${row('Swaps per week','1')}
        ${row('Who can be swapped','A player listed OUT')}
        ${row('Replacement','Same tier, game not started')}
        ${note('That slot then averages both players\' games: the original player\'s before the swap, the replacement\'s after.')}
      `)}

      ${section('STANDINGS POINTS','var(--accent2)',`
        ${row('Each lineup you outscore','+ 1 pt')}
        ${row('Winning the week',`+ ${WLC_WIN_BONUS} pts bonus`)}
        ${row('Tied for 1st','Everyone tied gets the bonus')}
        ${row('Skipping a week','0 pts')}
        ${note('Example: in a 10-player week, 1st earns 9 + 3 = 12 pts, 5th earns 5 and last earns 0.')}
      `)}

      ${section('STANDINGS','var(--accent1)',`
        ${row('Run Pts','This run only (e.g. Fall)')}
        ${row('Total Pts','All season')}
        ${row('Win %','Weeks won ÷ weeks played')}
        ${row('Order','Run Pts → Total Pts → Win %')}
        ${note('Run Pts start over each run; Total Pts keep counting all season.')}
      `)}
    </div>`;
  modal.onclick=(e)=>{ if(e.target===modal) modal.remove(); };
  document.body.appendChild(modal);
}

function showDuelRules(){
  let modal=document.getElementById('duel-rules-modal');
  if(modal) modal.remove();
  modal=document.createElement('div');
  modal.id='duel-rules-modal';
  modal.className='modal-overlay';
  modal.style.display='flex';

  const row=(label,value)=>`
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05)">
      <span style="font-family:var(--pixel);font-size:5.5px;color:var(--text3)">${label}</span>
      <span style="font-family:var(--pixel);font-size:6px;color:var(--text1);text-align:right;max-width:60%">${value}</span>
    </div>`;

  const statTypes=[
    ['MONSTER MONDAY','Points + Rebounds + Assists'],
    ['TEAMS TUESDAY','Pick the team that wins'],
    ['WET WEDNESDAY 💦','Most 3-pointers made'],
    ['THOROUGH THURSDAY','Most Fantasy Points'],
    ['FREE THROW FRIDAY','Most free throws made'],
    ['STOCKS SATURDAY 📈','Steals + Blocks'],
    ['SWISH SUNDAY','Most points'],
  ].map(([l,v])=>row(l,v)).join('');

  modal.innerHTML=`
    <div class="modal-box" style="max-width:420px;width:calc(100% - 32px);max-height:88vh;overflow-y:auto;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        <div style="font-family:var(--pixel);font-size:8px;color:var(--accent5)">⚡ DAILY DUEL</div>
        <button onclick="document.getElementById('duel-rules-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>

      <div style="margin-bottom:18px">
        <div style="font-family:var(--pixel);font-size:6.5px;color:var(--accent5);margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--border)">HOW IT WORKS</div>
        <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);line-height:2.2">
          Every day has its own theme. Pick the side you think wins. Get it right and extend your streak — get it wrong and it resets to zero. Ties are a PUSH: nobody wins or loses and streaks hold, as long as you voted.
        </div>
      </div>

      <div style="margin-bottom:18px">
        <div style="font-family:var(--pixel);font-size:6.5px;color:var(--accent5);margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--border)">DAILY THEMES</div>
        ${statTypes}
      </div>

      <div style="margin-bottom:18px">
        <div style="font-family:var(--pixel);font-size:6.5px;color:var(--accent5);margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--border)">STREAK & SCORING</div>
        ${row('Correct pick','Streak +1 🔥')}
        ${row('Wrong pick','Streak resets to 0')}
        ${row('Push (tie / no hit)','Streak holds')}
        ${row('Player sits out','No contest · streak holds')}
        ${row('No pick','Streak resets')}
        ${row('Picks lock','Once the game tips off')}
        <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:8px;line-height:1.8">
          Streaks and total correct picks are tracked all season. Check the Leaderboard inside the Duel card to see how you stack up.
        </div>
      </div>
    </div>`;
  modal.onclick=(e)=>{ if(e.target===modal) modal.remove(); };
  document.body.appendChild(modal);
}

function showSiteOverview(){
  let modal=document.getElementById('site-overview-modal');
  if(modal) modal.remove();
  modal=document.createElement('div');
  modal.id='site-overview-modal';
  modal.className='modal-overlay';
  modal.style.display='flex';

  const game=(icon,title,color,tagline,bullets,action,actionLabel)=>`
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:14px;margin-bottom:14px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <span style="font-size:20px">${icon}</span>
        <div>
          <div style="font-family:var(--pixel);font-size:7px;color:${color}">${title}</div>
          <div style="font-family:var(--pixel);font-size:5px;color:var(--text3);margin-top:3px">${tagline}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px">
        ${bullets.map(b=>`<div style="display:flex;gap:6px;align-items:baseline"><span style="color:${color};font-size:10px">·</span><span style="font-family:var(--pixel);font-size:5.5px;color:var(--text2);line-height:1.8">${b}</span></div>`).join('')}
      </div>
      <button onclick="document.getElementById('site-overview-modal').remove();${action}" style="font-family:var(--pixel);font-size:5.5px;background:${color};color:#000;border:none;border-radius:4px;padding:7px 12px;cursor:pointer;width:100%">${actionLabel}</button>
    </div>`;

  modal.innerHTML=`
    <div class="modal-box" style="max-width:440px;width:calc(100% - 32px);max-height:90vh;overflow-y:auto;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <div style="font-family:var(--pixel);font-size:8px;color:var(--accent1)">🕹️ HOW TO PLAY</div>
        <button onclick="document.getElementById('site-overview-modal').remove()" style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);padding:4px 8px;cursor:pointer;font-family:var(--pixel);font-size:6px">✕</button>
      </div>
      <div style="font-family:var(--pixel);font-size:5.5px;color:var(--text3);margin-bottom:16px;line-height:1.8">Three games. One league. All season long.</div>

      ${game('🏀','NBA FANTASY','var(--accent2)','Season-long head-to-head fantasy',[
        'Draft 10 players each seasonal run (Fall, Winter, Spring, Summer)',
        'Set 8 active and 2 inactive each week',
        'Score FP from real NBA box scores — points, rebounds, assists and more',
        'Win your weekly matchup to climb the standings',
        'Up to 3 waiver claims per week to improve your roster',
      ],'showScreen(\'fantasy\')','GO TO FANTASY →')}

      ${game('🔮','WEEKLY LINE-UP CHALLENGE','var(--accent3)','Pick up to 5 players for $15 or less',[
        'Every week: a themed pool of 25 players split into 5 salary tiers ($1–$5)',
        'Pick 1–5 players for $15 or less; saving makes your lineup final',
        'Each player scores his average FP per game that week',
        'One injury swap per week: a player listed OUT, same tier',
        'Highest total wins the week. Wins and total FP tracked all season',
      ],'showScreen(\'wlc\')','GO TO WEEKLY LINE-UP CHALLENGE →')}

      ${game('⚡','DAILY DUEL','var(--accent5)','One pick, every day',[
        'Two NBA players face off in a single stat category each day',
        'Pick who you think wins — points, rebounds, assists, FP and more',
        'Get it right: streak grows 🔥. Get it wrong: streak resets',
        'Ties count as a win for everyone',
        'Streaks and correct picks tracked on the leaderboard',
      ],'','GO TO TODAY\'S DUEL →')}
    </div>`;
  modal.onclick=(e)=>{ if(e.target===modal) modal.remove(); };
  document.body.appendChild(modal);
}

// ── START ────────────────────────────────────────────────────────────────────
boot();

// (Accented display names were removed Oct 25: the pixel font's accents looked bad.
// Names show in plain ASCII everywhere; ESPN names are stripped with plainName().)

// ── AUTO-UPDATE ──────────────────────────────────────────────────────────────
// League data already refreshes every minute; this keeps the CODE current too.
// Every 5 minutes (and whenever the tab comes back into view) check whether a newer
// version of the site has been deployed. If so, reload — but only at a safe moment:
// tab visible, no pop-up open, not typing. Also reload any tab that wakes up after 12+ hours.
(function autoUpdate(){
  const LOADED_AT = Date.now();
  let loadedTag = null, pending = false;
  const versionTag = async () => {
    try{
      const r = await fetch('app.js', {method:'HEAD', cache:'no-store'});
      return r.ok ? (r.headers.get('etag') || r.headers.get('last-modified')) : null;
    }catch(e){ return null; }
  };
  const safeNow = () => {
    if(document.visibilityState !== 'visible') return false;
    const a = document.activeElement;
    if(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    if([...document.querySelectorAll('.modal-overlay, .top-sheet-overlay, [id$="-modal"]')].some(e=>e.offsetParent!==null || getComputedStyle(e).position==='fixed' && getComputedStyle(e).display!=='none')) return false;
    return true;
  };
  const tryReload = () => { if(pending && safeNow()){ console.log('[autoUpdate] new version — reloading'); location.reload(); } };
  const check = async () => {
    const tag = await versionTag();
    if(!tag) return;
    if(!loadedTag){ loadedTag = tag; return; }
    if(tag !== loadedTag) pending = true;
    tryReload();
  };
  check();
  setInterval(check, 5*60*1000);
  setInterval(tryReload, 15*1000);           // a pop-up closed / typing finished → reload then
  document.addEventListener('visibilitychange', ()=>{
    if(document.visibilityState !== 'visible') return;
    if(Date.now() - LOADED_AT > 12*60*60*1000){ pending = true; tryReload(); }
    check();
  });
})();
