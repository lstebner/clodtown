# ModTown

A relaxed town builder to watch like a fishtank. See `DESIGN.md` for how it works and why.

```
npm install
npm run dev        # play, with live reload
npm run build      # typecheck and bundle to dist/ (any static host works)
npm test           # rules, long-run and architecture tests
npm run balance    # a bot plays 3 towns and prints their numbers (-- 60 for 60 days, -- 60 1 noup for seed 1 without upgrades, add settled for the pre-built opening)
```

- New structures, crops, combos, cards and goals: `src/sim/data.ts`
- Speeds, wages, map size, calendar: `src/sim/config.ts`
- ASCII art and colours: `src/ui/theme.ts`, layout: `src/ui/style.css`
