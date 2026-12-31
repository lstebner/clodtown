# ModTown

Read `DESIGN.md` before changing anything. It explains how the game works, how the code is laid out, what has been
decided, what is still open, and what comes next. Update it when a rule or a decision changes.

- The rules (`src/sim/`) and the interface (`src/ui/`) stay separate. The UI imports only from `src/sim/index.ts`.
- Ask before going against anything under "Decisions", or settling anything marked as still open.
- Before calling work done, run `npm run build` and `npm test`. Check visible changes in a browser, at desktop and phone size.
