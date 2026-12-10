# NBA Arcade · working notes

- **Packs follow Card Studio.** Whatever Dave settles on in Card Studio (next/studio, PACKS tab) for pack designs, the ripping/opening flow and the card reveal gets mirrored in NEXT's real pack opening (`next/packflow.js` + `next/packflow.css`) and anywhere else packs are opened. Keep one implementation; don't fork a second pack flow.
- **Cards follow Card Studio too.** NEXT draws THE SIX with Card Studio's own engine, bundled by `python3 scripts/build_next_cards.py` into `next/six/`. After changing anything in `next/studio/` (or `next/shapelab/fx.css`), rerun it and bump the `six-bundle` versions in `next/index.html`. Don't edit `next/six/` by hand.
