# ModTown design

ModTown is a relaxed town builder you mostly *watch*. You shape the town, and the
people in it live their own lives. The source is the original idea doc. This file
records how its open questions were settled and what was added.

## Pillars
1. **Fishtank first.** Everything that happens is visible on the map: people walk to
   work, trucks carry actual goods, fires get actual fire trucks.
2. **Autonomous, but you can nudge.** Residents find jobs, food and fun themselves.
   You can click anyone to reassign, evict or invite them.
3. **Never punishing.** No game over, no residents storming out. The bank
   lends when money is short, and a relief grant steps in when it can't.
4. **Every problem is legible.** If something is stuck, it says why.

## Open questions from the doc, answered
| Question | Answer |
|---|---|
| Who assigns jobs: the player or the resident? | Residents apply on their own, weighing preference and distance. The player can override. |
| How long is a day? | 1 tick = 1 game minute, 10 ticks a second, so about 2.4 real minutes at 1x. |
| "Months match the normal calendar"? | 12 real month names, but 4 days each. At 365 days, one year would take 14 hours and you'd rarely see a season change. `DAYS_PER_MONTH` changes it. |
| Do structures have their own bank accounts? | No. The town owns everything: sales come in, wages go out. Each structure keeps a ledger, including the value of goods it supplies, so a farm that feeds your shops doesn't look like a loss. This replaces the separate business and income taxes. Residents still pay rent. |
| Can shops stock straight from farms, or only through a warehouse? | Either. A truck collects from the nearest place that has the goods. Trucks always come from a warehouse. |
| One or two workers per truck? | Two when someone is spare, which halves loading time. |
| Queue order? | First come, first served, except that sold-out shops go first and exports wait until in-town jobs are done, unless the warehouse is over 70% full. |
| What if a shift ends mid-delivery? | The driver finishes, returns, then clocks off (as in the doc). |
| Crop growth? | As in the doc: each growth tick rolls against the growth rate. Night and rain slow it, the hours after rain speed it up, snow stops it. No temperature. |
| What are lumber and compost *for*? | Everything you build or upgrade needs lumber (30% of its price). The town's own is used first and the rest is bought, arriving by truck from the gate. Compost goes to farms and speeds the next crop. |
| What if the town can't afford something? | The bank lends up to a limit that grows with population and rating: 10% fee, repaid daily over a season. Missed payments carry over, block new loans and dent the rating. Nothing is repossessed. |
| Can residents leave? | Only by eviction, or if you demolish their home and there is no other bed. |
| Cards? | The town earns XP by growing, building, trading and finishing goals. Every level lets you pick 1 of 3: blueprints, perks or notable people. No money, trading or decks yet. Cards are plain data, so those can come later. |
| Fires? | They never start before you can build a fire station. An unattended fire costs a repair bill and a day closed. |
| What happens while the game is closed? | Nothing. The town waits for you. |

## Added to make it fun
- **Thoughts.** Everyone has a short diary. Common thoughts roll up into
  "Word on the street", which is how you learn what to build next.
- **Neighbours matter.** Parks lift the blocks around them, factories drag them down.
  Certain pairs form hidden **combos** worth +20%. This gives "modular" a point.
- **Three goals at once**, so one slow goal never blocks progress. Goals pay cash and XP.
- **No dead ends.** Free beds and open jobs attract job-seekers. Residents move over to
  cover a workplace with no staff, unless you assigned them yourself.
- **Foreign orders and drifting prices**, so crop choice stays interesting.
- **Friendships**, formed when residents spend time in the same place.
- **Street life:** tour buses, buskers, balloons, seasonal festivals, and ducks that
  trucks have to stop for.
- **Buying land**, block by block in Old Town, then whole districts: north, east, south, then the
  corners. The west side is the road out of town. Each district costs more than the last.
- **High-level structures** (skyscrapers, a theme park, greenhouses, wine...) from cards at level 9 and up.
- **Upgrades that differ from building another:** level 2 is cheap (60%), people travel further and pay
  more, homes lift their neighbours, and level 3 gives each type its own specialty (`specialtyOf` in `data.ts`).
- **A lake:** swimming when it's warm, fishing when it's not, skating in winter. The catch is sold in town.

- **Days that change length:** the sun is up from 4:45 to 21:30 in midsummer and 7:15 to 18:30 in midwinter
  (`SUN` in `config.ts`). Crops, parks and street lights follow it. It averages out over a year.
- **Named roads:** every town draws its own street and avenue names. The road through the gate is Main Street.
- **A tent camp** for people with work but no home, or whose home was demolished. It appears by itself on a quiet
  empty block, pays nothing, and packs up once everyone has a bed. It can also be turned into apartments cheaply.

- **An empty start:** four founders walk in and camp, and the player builds the first home and farm. A guide
  (`guide.ts`) reads the town's state, so its steps can be done in any order. A step is done when
  its building opens. Harvests take days, so the guide only explains them, then leaves the player to it.
  The older opening, with both already built, is a choice on the welcome screen.

- **Pay depends on the work** (`wage` in `data.ts`): a farmer's stand pays $28 a shift, a concert hall $50.
  Wages come to about 30% of what businesses earn. They are also what residents pay rent and shop with, so change pay
  and rents together, and check people's wallets. Depots have
  a position for every truck on both shifts, so upgrading one never leaves trucks without drivers. Each workplace says
  what extra staff are good for, and the People tab says whether the town is short of homes or of work.
- **Big housing:** Apartments and Highrises go to level 5, four times their first size. Levels past 3 add beds only.
- **Building takes time.** Every listed time is stretched by `BUILD_SCALE`: about 2 real minutes for Apartments and 10 for a
  Theme Park at 1x. A new town's first four buildings are quick. Two sites can be worked on at once; the rest wait in line,
  and the player can move one to the front. A Construction Co (unlocked by level 4) adds more crews and speeds them all up.
- **Upgrades are building work.** Businesses shut once the crew arrives, and their staff go home unpaid. Homes stay lived in.
- **Short of lumber?** One town-wide choice: import what is missing, or wait for the town's own. A waiting site can still
  import the rest later.
- **Orders** never double up on one good and favour what is in stock. They can use goods the player keeps back, but only
  as many as they need.
- **Town history:** lifetime totals, and charts of money and population for up to ten years (`History.tsx`).

## Architecture
```
src/sim/   rules and state. Plain TypeScript, no DOM, no timers, seeded randomness.
src/ui/    Preact and CSS. Reads state, sends commands.
```
- The UI imports only from `src/sim/index.ts`. The sim never imports the UI. A test
  enforces both, and `tsconfig.sim.json` compiles the sim without DOM types.
- State is one JSON object, so saving is `JSON.stringify`.
- The UI changes state only through `game.dispatch(command)`.
- One-off moments (a sale, a toast) come out as events. Dropping them loses nothing.
- ASCII art and colours live in `src/ui/theme.ts`. Restyling never touches the sim.

## Map and performance
The world is 20 x 18 blocks (`WORLD` in `config.ts`), six districts of 10 x 6. Only what is on screen is
drawn. A test fills all six districts and checks the speed. To add a ring of districts, enlarge `WORLD`
and add rows to `DISTRICTS`. Old saves then need their `owned` list moved, as `migrate3` does.

## Phones and touch

- On a phone the map fills the screen, the tabs sit at the bottom, and the panel is a sheet that slides up between them (`ui.sheet`: closed, half, full). On its side, a phone keeps the side panel.
- The phone layout is defined twice, in `style.css` and as `PHONE` in `store.ts`. Change both together.
- Drag to look around, pinch to zoom. On touch screens the first tap only marks a block, and a Build button confirms it.
- Speed and zoom controls float within reach of a thumb. Buttons outside the map aim for 44px.

## Agreed next steps
In this order:
1. **Land.** Buying a district buys the land rights. Each block is then developed for a cost like today's block prices.
   Undeveloped land is forest and rubble with no roads, and roads appear as blocks are developed. Land beyond the town
   can be seen before it is bought. Blocks that older towns own stay developed.
2. **A tree for buildings, cards for perks and people.** Perks become repeatable and stack, so cards never run out.
3. **Bringing people in:** hotels, advertising, a fairground, a train depot, then an airport. These raise the visitor limit.
4. **New places,** a few at a time: golf, putt-putt, go-karts, pool, skate park, record store, bakery, zoo, monuments, solar
   and wind farms, a water plant. Outdoor ones close in winter.

Separately, and late in the game: **buses and a subway** as large, expensive infrastructure, possibly on their own map
layer that the player builds out.

## Later
Trading and booster packs, temperature, truck upgrades, more structures, sound,
an overworld with several towns trading with each other.
