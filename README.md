# ModTown

A relaxed town builder to watch like a fishtank. See `DESIGN.md` for how it works and why.

```
npm install
npm run dev        # play, with live reload
npm run build      # typecheck and bundle to dist/ (any static host works)
npm test           # rules, long-run and architecture tests
npm run showcase   # makes a new town to play behind the title screen, for players with none of their own
npm run shots      # takes the screenshots in the manual again (needs Playwright, see the top of scripts/shots.ts)
npm run icons      # makes the app icons again from the one in index.html (needs Playwright too)
npm run balance    # a bot plays 3 towns and prints their numbers (-- 60 for 60 days, -- 60 1 noup for seed 1 without upgrades, add settled for the pre-built opening)
```

- New structures, crops, combos, blueprints, cards and goals: `src/sim/data.ts`
- Speeds, wages, map size, calendar: `src/sim/config.ts`
- Papercraft buildings: `src/ui/paper-models.ts`, cut-outs and paper colours: `src/ui/paper-kit.ts`
- The manual: `manual.html` and `src/manual/`
- ASCII art and interface colours: `src/ui/theme.ts`, layout: `src/ui/style.css`

The built game can be installed as an app, and plays with no connection after the first visit. Browsers only allow that over
https or on localhost. To try it here, run `npm run build` and `npm run preview`. `npm run dev` leaves it out.

To try it on a phone on the same network, run `npm run dev -- --host` and open the address it prints.
