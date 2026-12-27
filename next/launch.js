/* ── LAUNCH SWITCH (Dec 16) ─────────────────────────────────────────────────────────────────────────────
   One place to flip NEXT from the test league to the real one.
   · on:false  → NEXT runs on the test league (today).
   · on:true   → NEXT runs on the real league (the same data as the current site: Fall Run fantasy, duels,
                 challenges, profiles, Ballers), every card shows as its Starter card, and Missions + Cards
                 are greyed out until the Winter Run (Dec 28).
   Preview the launch look without touching the real league: add ?launch to the address (stays on the test league). */
window.LAUNCH = {
  on: true,                               // Dec 20: LAUNCHED (Dave)
  locked: [],                            // Dec 27 (Dave): Cards, Card EXP, User EXP + levels, Missions and Rewards unlocked (was ['missions','cards'])
  unlockAt: '2026-12-28',                 // shown on the lock note
};
(() => { const q = new URLSearchParams(location.search);
  LAUNCH.look = LAUNCH.on || q.has('launch');                    // Starter cards + locked pages
  LAUNCH.league = q.get('league') || (LAUNCH.on ? '' : 'next');  // '' = the real league
  if(LAUNCH.look) document.documentElement.classList.add('launch');
  /* Dec 27: Starter-only cards (every card shown as its Starter, no pop-ups) only while Cards are locked */
  LAUNCH.starterOnly = () => !!(LAUNCH.look && LAUNCH.locked.includes('cards'));
})();
