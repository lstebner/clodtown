# ModTown design

ModTown is a relaxed town builder you mostly *watch*. You shape the town, and the people in it live
their own lives. It should feel like RollerCoaster Tycoon crossed with a fishtank.

**How to use this document.** It explains how the game behaves, why, and what has been decided. It leaves
out prices, times and formulas on purpose, because those change. Read them in the code:

| To find or change | Look in |
|---|---|
| Speeds, scales, limits, calendar, map size | `src/sim/config.ts` |
| Goods, crops, buildings, specialties, combos, blueprints, cards, goals, districts, names | `src/sim/data.ts` |
| The shape of saved state, and every command and event | `src/sim/types.ts` |
| What tastes of what, and what can be made from it | `src/sim/flavours.ts` |
| Which places can be two in one, and their names | `src/sim/mixes.ts` |
| Where lakes and mountains go | `src/sim/wild.ts` |
| What the UI is allowed to use | `src/sim/index.ts` |
| How each building is folded from card | `src/ui/paper-models.ts` |
| Paper colours, cut-out drawings, materials | `src/ui/paper-kit.ts` |
| What the game is called, and who made it | `src/ui/brand.ts` |
| ASCII art, interface colours, icons | `src/ui/theme.ts` |
| What notable people look like | `src/ui/notables.tsx` |
| Where saves are kept, and what a save file must pass | `src/ui/saves.ts` |
| What the manual says, page by page | `src/manual/` |
| What an installed game is called, and its icons | `public/manifest.webmanifest`, `public/icons/` |

Update this file when a rule or a decision changes, not when a number does.

Contents: [Pillars](#pillars) · [Words](#words) · [The loop](#the-loop) · [Time and weather](#time-and-weather) ·
[Land and roads](#land-and-roads) · [Building](#building) · [People](#people) · [Inventions](#inventions) · [Goods and trucks](#goods-and-trucks) ·
[Other islands](#other-islands) · [Money](#money) · [Progress](#progress) · [Things that happen](#things-that-happen) · [A new town](#a-new-town) ·
[Interface](#interface) · [Architecture](#architecture) · [Working on it](#working-on-it) ·
[Decisions](#decisions) · [Known limits](#known-limits) · [Roadmap](#roadmap)

## Pillars
1. **Fishtank first.** What happens is visible on the map. People walk to work, trucks carry
   actual goods, and fires get actual fire trucks. Prefer a rule the player can see over a hidden number.
2. **Autonomous, but you can nudge.** Residents find jobs, food and fun themselves. The player can
   reassign, evict or invite anyone, and never has to.
3. **Never punishing.** There is no game over, and residents don't storm out. Every setback has a way back.
4. **Every problem is legible.** If something is stuck, it says why and what would fix it. A new rule that
   can hold something up needs a status message to go with it.

Look: **a papercraft model of a town,** in 3D, standing on a cutting mat. Buildings are folded card with pale edges.
People, trees, signs and the Rainbow Cow are flat cut-outs with a white border. Everything around it is
a toy or a game piece: a hand of cards, wooden figures, coins, a noticeboard, brass portholes. Only the town's
name is on a highway sign. The original look, CSS boxes with a little ASCII art, is still there as the classic map.

## Words
- **Block:** one square of land, holding one structure. **District:** a rectangle of blocks. **Old Town** is the first.
- **Developed:** cleared, with roads around it (`owned` in code). **Rights:** the town may develop a block, but hasn't.
- **Landform:** a lake, mountain or volcano that was here before the town (`wild` in code). Not to be confused with the Lake, which is
  a structure the player builds.
- **Structure:** anything on a block. A **venue** is one that people visit. A **depot** is one that stores goods
  and runs trucks: the Warehouse and the Distribution Center.
- **Resident:** lives here, and may have a job. **Visitor:** comes for the day, or for a night or two if there is a hotel.
- **Island:** the land one town stands on. **World:** all the player's islands together. **The first town** is the one the world began with.
- **The gate:** the road out of town, on the west side. On an island without a bridge it is a pier. Visitors, exports and bought lumber use it, though visitors and
  exports may also go by train, and visitors by plane or ship.
- **Looks** (`appeal` in code): how pleasant a block is, from what surrounds it. A structure's effect on its
  neighbours is its **aura**.
- **Slots:** the positions a workplace is hiring for. The player can lower them.
- **Site:** a building or upgrade in progress. **Building crew:** what works on a site. A truck also has a
  `crew` in code, meaning the people riding in it.
- **Specialty:** what a structure gains at the level where most stop.

## The loop
Homes bring residents. Residents work at farms, factories, shops and attractions. Trucks link those together.
Visitors and residents spend money, and spare goods are exported. The town's rating brings more visitors.
Growth earns XP. Each level brings a blueprint, which opens something new to build, and a card.

The main tension is **homes against jobs**. Newcomers want both a bed and a job, so growth stalls when either
runs out. The People board says which one is short. Behind that come trucks (goods pile up), lumber (sites wait)
and land.

## Time and weather
- One tick is one game minute. A day passes in four real minutes at normal speed, which is slow enough to follow
  what people are doing. The player can pause or speed up (`SPEEDS`), and the UI runs the small hours faster unless that is switched off.
- Months have their real names but last only a few days, so a player sees the seasons change. Games start in spring.
- Day length follows the seasons. Crops, parks and street lights follow the sun. It averages out over a year.
- **Up north it is winter for half the year,** from November to April, and it snows a lot more (`seasonAt`). Festivals and fairs still follow the calendar.
- **In the tropics it is always summer** (`seasonAt`), with its own odds for the weather. Outdoor places never shut, and there is no snow or fog. The calendar still moves on, and so does the length of the day.
- Weather is drawn from odds that depend on the season. It affects crops, visitor numbers, walking speed, parks
  and fires.
- **Fog** only comes in spring and autumn, in place of some of the cloudy days. It is mostly for looks: a few visitors stay away, and there is little
  sun or wind to sell. On the papercraft map it is thicker further off, with strips of mist between the buildings, so the middle of the screen stays readable.
- **A rainbow** comes out when the sky clears soon after rain, or the next morning if that happens at night. One in eight is double, with the colours of the
  second the other way round. It changes nothing but the view. It comes up wherever the player is looking, then stays put in town.
- There are two shifts, early and late, which overlap in the afternoon. Some workplaces only run the early one.
- Nothing happens while the game is closed. The town waits.

## Land and roads
- Land starts as forest and rubble, with no roads. **Developing** a block clears it and lays a road along all four of
  its edges. Only developed blocks can be built on. Each structure's door is on the street below it.
- A block can be developed if the town has the rights to it and it touches one that is already developed. So the roads
  always join up, and the town grows outward in whatever shape the player likes. It happens at once.
- Each block costs more than the last one, wherever it is. The price never starts again in a new district, so that growing
  stays a real expense once the town is rich.
- In Old Town the town already has the rights to everything. Beyond it, buying a **district** buys the rights to its
  blocks, at rising prices. It needs a neighbouring district first, and a road that reaches its edge, so that nobody
  pays for land they can't use yet.
- **Lakes and mountains** are part of the land. Each has a name and covers a few blocks, as one shape. Every district has at least one of
  each, and a town's seed decides where. Nothing can be developed or built on them, and roads go round them.
  - Blocks beside one look better, mountains a little less so than lakes. Each counts once, however much of it is next door. That is the
    reason to build around them.
  - Or the player can drain or flatten one, a block at a time, for far more than forest costs. This needs the
    rights to the land, but no road, so it can be done well ahead of the town. What is left is an ordinary block of forest, which is then
    developed like any other, at the usual price. It happens at once, without a building crew.
  - They never block the way. Every other block can be reached without clearing one, and a district can't be bought while the
    only road to it ends at a landform.
- **A mine has to be beside a mountain or a volcano,** corners included (`beside` in `data.ts`, `isBeside` in `wild.ts`). That is another reason to keep one. While a mine
  depends on a mountain, its last block can't be flattened. Nobody can flatten a volcano.
- The player can look around the whole map from the start, including land the town doesn't have the rights to.
- **The town is on an island.** The map ends in a beach on every side, then water. The only road in is a bridge, where the town gate was,
  and everything that used to come through the gate comes over it. Older towns kept all their land.
- **Some places have to be by the sea,** on a block at the edge of the map (`coast` in `data.ts`, `onCoast` in `util.ts`). While one is being
  placed, only blocks that will do are marked. Old Town's west side is on the coast, so a new town never has to buy land for it. Everything else can go there too.
- A trip goes along one road, turns onto another, and turns once more to arrive. If the town's shape rules that out, it
  takes the shortest way round, with as few turns as possible.
- Every road has its own name, drawn when the town is founded. The road through the gate is always Main Street.
- People cycle when a trip is long.

## Building
**Placing.** One structure per block. The listed price is part cash, part lumber. Demolishing pays back 30%
of the price of building new, and 10% more for each upgrade, so 50% at level 3. Goods stored there move to the nearest
depots with room, the most valuable first, and the rest are lost. Unfinished sites and upgrades give back most of their
cash, so a mistake is cheap, but never a profit.

**A site goes through three stages,** and its status names the one it is in:
1. *Needs lumber.* The town's own lumber is used first. What is missing is bought and arrives by truck from the gate.
2. *Needs a crew.* The town can only work on a few sites at once. The rest wait in line, oldest first, and the
   player can move one to the front. A site that has started is not dropped for one that jumped the line.
3. *Being built,* until it opens.

**Short of lumber?** One choice for the whole town: import it, or wait for the town's own. Each site remembers the
choice made when it was ordered, so changing it later affects only new sites. A waiting site can always import the
rest, so nothing is stuck for good.

**Construction Co** allows more sites at once for as long as it employs anyone, and speeds up every site while its
staff are on shift. Every town can build one early, because growth is slow without it.

**Upgrades are building work.** They go through the same three stages. The place stays open until the crew arrives.
Then a business closes, everyone inside leaves, and its staff are not paid until it reopens. Homes stay lived in.
Its card warns before the only open depot is closed.

**Levels** are meant to differ from building a second one:
- Each adds capacity. The first upgrade is cheap for what it gives, and later ones cost more.
- Venues draw people from further away and charge more. Homes earn more rent and lift their neighbours.
- At the specialty level, each type gains something of its own (`specialtyOf`).
- Apartments and Highrises go further. Those extra levels add beds only. They exist because a large town needs
  many workers.

**Neighbours.** A structure affects the blocks around it, diagonals included. Parks and lakes help, factories hurt.
Looks affect where people choose to live and shop, how happy they are, and the rating.

**Colours.** The player can repaint the walls, and the roof and trim, of anything that has them. It is free and instant, and
changes nothing but the look. One button paints every other building of that type to match.

**Combos** are hidden pairs that do better side by side. Both benefit. Finding one announces it.

## People
**Everyone** has likes, dislikes, a wallet, hunger, boredom, happiness and a short diary of thoughts. Many thoughts
are also tallied across the town into "Word on the street" on the noticeboard, and people say the
loudest of them out loud on the map. That is the main hint about what to build next.

**A resident's day.** Work comes first, then sleep, food and fun. With nothing to do, they stroll or go home.
They choose between venues by taste, distance by road, looks, price, litter and level, with some chance.
Someone who finds nowhere open to eat has toast at home, so nobody starves.

**Jobs.** Residents without work apply by themselves, weighing preference, distance and how few staff a place has.
If a workplace has nobody at all, someone moves over from the best-staffed one. Anyone the player assigned by hand
is left where they are. People work faster when they like the job and when they are happy.

**Happiness** drifts towards a target built from parts: food, fun, job, neighbourhood, friends, perks, festivals, and a
recent swim. The **public pool** is there for that more than for money (`lift` in `data.ts`): a visit costs about $5 to $10
and keeps a resident happier for two days. Once that wears off they are keen to go again, even if it is a walk.
**Clean water** from a Water Works lifts everyone a little. Each works serves a set number of residents, and if there isn't
enough, everyone gets a smaller share. Nobody is unhappy for lack of it, so older towns lose nothing.
The person's card lists them. Residents never leave because they are unhappy. They leave only if evicted, or if
their home is demolished and there is no bed or tent for them.

**Where residents come from:** job-seekers, when there is an open job and a bed; happy visitors, when there is a
bed; visitors the player invites; notable people from cards.

**The tent camp** is a safety net. It appears by itself on a quiet empty block when people have work but no home, or
have lost their home. There is only ever one, it is small, it pays nothing, and campers are less happy. It packs up
once everyone has a bed. The player can also turn it into any unlocked home that is big enough, for less than
building new, and everyone stays.

**Visitors** arrive through the day with a list of wants. They leave when it is done, or when money or time runs out.
A want the town can't meet lowers their happiness and becomes a hint. How they feel on leaving feeds the rating.
How many come by road depends on the rating, the number of open venues, the season, the weather, perks, advertising and
fairs. There is a limit to how many can be in town at once. It grows with districts, hotel rooms, stations, an airport and a cruise terminal.
The noticeboard shows the limit and where people come from.

**Tourism.** Each way does something of its own:
- **Hotels** let some visitors stay a night or two. They bring extra money, pay for a room in the evening, and wake with
  new wants. Someone must be on duty to check them in, and more staff can look after more rooms. Those with money prefer
  a better hotel. Anyone who can't find a room goes home a little disappointed, and says so.
- **Advertising agencies** run one campaign each, for a daily fee that grows with the town. Some bring more people, some
  bring people who want food or fun first, and one brings people with more money. Different campaigns add up, and the same
  one twice does not. A campaign never promises a kind of place the town doesn't have.
- **The fairground** is an open field that hosts a different fair in the middle month of every season. It needs no staff.
  Fairs bring a crowd to the whole town. They close in storms.
- **Train stations** bring a group on a timetable, who go home by train too. Exports leave from the nearest station or
  the gate, and other towns may order by the trainload.
- **The airport** brings fewer people with much more money. Storms ground every flight. A town can only have one.
- **The cruise terminal** brings one big group a day, with a bit more to spend than most. They sleep on board, so they never want a hotel. The ship stays out at
  sea in a storm. A town can only have one.
- Trains, flights and ships bring more people when the rating is good and the place is well staffed.

**Friends** are made when residents visit the same place at the same time.

## Inventions
Towns grow things nobody wrote down. The code knows what ingredients taste like and what kinds of things shops make. It does
not know any finished recipe, so no two towns end up with the same menu.

**Having an idea.** A few residents are creative. They remember the last things they enjoyed, and now and then two of them
click: the flavour of one, made into the other. Strawberries at the market and a milkshake at the dessert shop can become a
strawberry milkshake. They spend a few evenings trying it out in a shop that could make it, with a light bulb over its roof.
Then friends and neighbours taste it. If they like it, it goes on that shop's menu. If not, it is a flop, and the town laughs about it.

**How good it is** comes from how its ingredients go together and with what it is made into. Each town has tastes of its own,
with a few pairings it adores and a few it can't stand. Each person differs a little too. None of this is shown or explained.
The player sees it in who keeps coming back.

**What happens next is up to the town.** People who love an invention become fans, come back for it and tell their friends. Shops
order what goes into it, and can't sell it without. One that sells well turns up in other shops. One that nobody orders comes off the
menu. Inventors can build on earlier inventions, their own or other people's, so there are families of them. One that much of the
town loves for long enough becomes a **town classic**, and brings visitors. Clothes work the same way, with dyes for
flavours, and people wear what they bought.

**Two places in one.** Someone creative who spends their time at two kinds of place may ask why they aren't one. They
bring the player the plans. Saying yes puts the card in the town's hand for good, and saying no costs them a little happiness. Plans nobody answers
go back in a drawer. One of these sells and does what both halves do, and costs more than either but less than both. People
like to try them.

- **Dishes and clothes need nothing from the player,** who can give them better names. Buildings are always the player's call,
  because they take land and money.
- **The recipe book** keeps every invention with its story, flops included. It opens from the noticeboard.
- **Limits** keep it varied: one idea at a time in the whole town, a rest between ideas, a few inventions to a shop, and only so
  many variations on one thing.

## Buses and the subway
The rules are in `transit.ts` and every number is in `TRANSIT` and `RIDE` in `config.ts`.
- **Each has its own map.** Buses come with a blueprint at level 9, and the subway with one at level 19 that grows out of
  it. The player picks street corners for stops. A new stop joins its line wherever it adds the least distance, so stops
  can be added in any order. Two lines can share a stop, and people change between them there.
- **Price:** a bus stop is $400. A station is $9,000, plus $1,200 for each block of tunnel. Every line comes with one bus
  or train. More cost extra, and each one has a daily running cost. Demolishing gives back 30%, as for
  a building that hasn't been upgraded.
- **Spacing:** bus stops are at least 2 blocks apart and stations at least 3.
- **Buses keep to the roads** and brake for the cow. **Trains run straight** between stations, more than twice as fast, and
  are only seen on the subway map. Both run from 5:00 to midnight, along the line and back.
- **Loops:** any line with three stops or more can be joined end to end, and undone again. Everything on it then goes round
  one way, which the player can reverse. Going both ways would mean longer waits. Joining is free for buses. Trains need the
  last stretch of tunnel, at the usual price and refund. On a ring of stops the wait is much shorter. On a straight street a
  loop loses riders, because going one stop back means nearly a whole lap, and people count that when they choose.
- **Choosing to ride:** people compare the whole trip, walking to the stop, waiting and riding, with walking or cycling
  all the way. Waiting is more tiring than riding, and rain and snow make walking worse. Trips under 3 blocks are always
  on foot. Each person puts their own value on the effort saved, and never spends more than a small part of their wallet
  on a ride. Visitors are more generous.
- **Fares** are flat, paid on getting on, and set for each kind, from free to $12. People think $3 is fair. Someone who
  would have ridden at $3 but not at the going fare is annoyed and says so. A cheaper fare cheers riders up.
- **Places with a good ride feel closer,** so people choose shops and fun further from home.
- **Waiting:** people give up after 100 minutes, annoyed. Someone who finds a full bus waits for the next. The line's
  status suggests another bus when this happens a lot.
- **Busy corners are greener** while adding stops: that is how many trips start or end within two blocks.
- **Balance:** a route along busy streets covers its costs in a small town, and makes a few hundred dollars a day in a
  middling one. A poorly placed one loses money. It is there to make the town work better, more than to earn.

## Goods and trucks
**Farms** repeat four steps: till, plant, grow, harvest. Growing needs no staff, the others do. Growth is a repeated
roll against the crop's rate, changed by daylight, weather, compost and perks. A field also improves the longer it
keeps one crop. Crops differ in speed, harvest size, value and the weather they like. Changing crop destroys what is
growing and what is in the barn. A new farm starts with a crop the town isn't growing yet, if it knows one. A full barn waits for a truck, so a harvest is not thrown away.

**Factories** turn one good into another. **Shops** sell from their shelves and close when sold out.
**Lakes** hold the fish that people catch there.

**Fishing docks** send boats out while their staff are on shift, and land a catch each time the work adds up to a trip. They need nothing
delivered, and no season is bad for fishing. Boats stay in during a storm, until the top level, and wait when there is no room for the catch. A **cannery** puts fish in tins,
which are only for selling: no shop in town stocks them, and nobody invents dishes from them.

**Mines** work like the docks: a load comes up each time the miners' work adds up, and they never run out. Weather makes no difference. Any town can dig stone, which the
**gnome works** turns into garden gnomes to sell. Copper and gems are only under the volcano, where the player picks what each mine digs for, and changing it empties the
shed. A **coppersmith** makes copper pots to sell, and a **jewelry store** sells gems to people with money. Both can be built on any island, if their goods are shipped in.
Mines and gnome works come from one blueprint at level 8, after fishing.

**Trucks** belong to depots, so goods don't move without one.
- Shops, factories and farms ask for goods when low. Trucks collect from the best nearby place that has them,
  whether farm or depot.
- Farms, factories and lakes ask for a pickup once there is a decent load.
- A truck needs a driver on duty. A second person goes along if one is spare, which halves loading time.
- A depot has a position for every truck on both shifts, so an upgrade never leaves trucks without drivers.
- Building sites and sold-out shops go first. Exports go last, unless the depot is nearly full and would jam everything.
- A driver whose shift ends finishes the trip first.

**Exports.** Prices drift daily, and selling a lot of one good lowers its price for a while, so variety pays. Nobody should
have to watch that, so each good has two controls on the Trade board:
- **Auto-sell,** on at first, sells whatever is above the good's "keep" number. It waits while the price is low
  (`FAIR_PRICE`), unless the warehouse is filling up (`FILLING_UP`). In bot towns, waiting
  for 80% of the normal price cost next to nothing, but waiting for 92% cost over a quarter of all exports. Switched off, the good only leaves for an order.
- **Sell** sends off however many the player picks, whatever the price, and says what that will bring in, but not how far the
  price will fall, which Luke found too revealing. The buttons
  go up and down by one, and faster while held. A press loops past either end, so minus at 0 picks everything, but holding
  stops there. A sale can be stopped until a truck sets out. Luke found a plain "Sell all"
  too extreme.

The keep numbers are for the town's own shops, factories and sites. They are folded away, as few players will need them. They
used to be the only control, and Luke pointed out that nobody would manage sales that way.

**Orders** from other towns pay a bonus on top of the market price. There is never more than one for the same good,
and goods in stock are more likely to be asked for. An accepted order can use what the player keeps back, but only as
much as it still needs. Letting one expire costs nothing. A town with a train station can have more orders at once, and
some are far bigger, with a better bonus and longer to fill them.

**Lumber** ties goods to building. Trees become timber, a mill makes lumber, and every site needs it. Buying costs
clearly more than exporting earns, so a mill is worth having. By default more lumber is kept back than other goods.

**Compost** speeds up a farm's next crop. Whether it should do more is an open question.

## Other islands
A rich town can buy another island. It gets a town of its own, with four founders in tents, a pier instead of a bridge, and no guide, as the player has done all this
before. Everything happens there by the same rules. What makes an island different is in `ISLANDS` in `data.ts`.

- **The sea chart** is laid out a little like the Earth, which is how Luke wants new islands placed: the cold one at the top, the first one in the middle, Dunesland to the
  south-east and Coconut Cay to the south-west. It shows every island from above, with its buildings, its ships and any that are for sale. Picking one goes there. Its button, a little boat under the
  zoom buttons, turns up once the town is at a high level or has a lot of money, and always once there is a second island.
- **The rules run for every island all the time,** but only the one on the screen is drawn. From the others, only bad news gets a message, with the name of the town in front.
- **Shared by the world:** money and loans, level, blueprints, perk cards, goals, achievements, combos found, and market prices. Each town's XP counts towards the one level.
- **Belonging to one town:** people, trucks, stock, rating, visitors, orders, weather, inventions, land.
- **Once a night for everyone:** sponsors, interest, the county's help and market prices happen in the first town only, or each island would do them again.
- **Climate.** A few crops grow anywhere, the native ones only in their own climate, and everything else only where there is a winter (`growsIn`). A building can need a
  climate too. What an island brings comes with it, for free. Until then the game
  never lets on that there is any more, not in the blueprints, the cards or the manual.

- **Wishes stay possible.** Blueprints are shared, but nobody wishes for something their own island could never have, and no speech bubble suggests it (`worksHere`).
- **Each island has its own price,** whichever is bought first.

| Island | Price | Blocks | Land | Comes with |
| --- | --- | --- | --- | --- |
| Tropical, Coconut Cay | $150,000 | 52, nearly round | Always summer | Cargo port, pineapples, coconuts, beach resort |
| Volcanic, Ember Isle | $400,000 | 10 × 6 | One volcano, always in the same place. Four seasons, more mist, and ash that few crops grow in: potatoes, carrots, agave, saffron, grapes, olives, and whatever grows indoors | Cargo port, mining, potatoes and carrots, coppersmith, jewelry store, hot springs |
| Desert, Dunesland | $600,000 | 111, in three districts | Always summer, and nearly always sunny. Dunes, an oasis and no mountains. Dates, agave, melons, saffron, olives, almonds, and whatever grows indoors | Cargo port, dates, agave, water works, salt works, taffy shop, dune rally, sun tower |
| Northern, Winterwick | $750,000 | 18 × 8, in three districts | Winter from November to April. Cranberries, potatoes, carrots, apples, maple, timber, and whatever grows indoors | Cargo port, cranberries, potatoes and carrots, crab docks, crab shack, ski lodge |

**The northern island** is the biggest, and wider than it is tall, as Luke asked. The town starts in the middle district, with one to buy on either side. Its pier is on the south coast, pointing
towards the first island, which it lies north of on the sea chart. **Crab docks** only work there, but a **crab shack** can be built in any town that has crab shipped in. The **ski lodge** has to be
beside a mountain, one to a town. It draws more visitors than anything else, but only while there is snow (`snowy` in `data.ts`, the opposite of `outdoor`), until the top level.
Luke is happy with the name, with half a year of winter, and with what the lodge and the crab docks earn.

**Dunesland** is shaped a bit like Africa, as Luke asked: taller than wide, and broadest above the middle. The town starts in the west, where the pier is, with the Horn to the east and the Cape to the south.
- It is **dry**. Crops grow at 60% of their speed until the town has a water works (`PARCHED`), apart from those that like it (`arid`).
- **Dunes** are landforms, like mountains. They look a little less grand and are much cheaper to clear. There is always an **oasis** in the first district.
- **Salt works** rake salt by the sea, and only work there. A **taffy shop** can be built in any town that has salt shipped in.
- The **dune rally** has to be beside a dune, one to a town, and brings visitors all year. The **sun tower** earns more than any other power plant, and at the top level it works at night too.

**Hot springs** have to be beside the volcano, one to a town. They draw visitors like the beach resort does, and stay open all winter.

**Cargo ships** are the only thing that goes between islands. The town that wants something asks for it, rather than the one that has it deciding to send it:
- On the Trade board, the player says how many of a good to keep in stock. While there are fewer, other islands send what they can spare, which never includes what they were
  told to keep or are having shipped in themselves.
- Both islands need a cargo port. Trucks take the goods to the quay, and the ship takes them from there. Each port has one ship, which carries goods out for the other towns and
  brings back what its own town asked for. It leaves once it is half full, or after a few hours.
- Ships wait out storms, unless the port is at the top level. One that finds no room at the other end waits for a day, then goes home with what it has.
- Nothing is ever lost at sea. If a port is demolished, what was on its ship or quay goes to the warehouses, as far as there is room.

Luke has tried the tropical island as a proof of concept, and it works well. Both islands felt a bit small, so they grew by about a fifth. Luke likes the volcano so far. Not tried yet: playing up north, and in the desert. Coconut Cay then grew from 42 to 52 blocks to become rounder, and its price stayed the same. Not settled: which crops grow on each
island, what stone, copper, crab, dates and salt are made into, and all the prices except those of the islands. Claude chose those, and sharing goals, achievements and market prices.

## Money
- **The town owns everything.** Sales come in and wages go out of one treasury. Each structure keeps a ledger. It
  includes the value of goods sent and received, so a farm that feeds the shops doesn't look like a loss. That
  value is bookkeeping, not cash.
- **Wages** depend on the kind of work, and some buildings set their own. Notable people cost more. People are paid
  when they clock off, for the time they worked.
- **Power:** solar and wind farms sell to the county by the hour, with no staff (`utilities.ts`). Solar follows the sun and
  clear skies, wind does best in storms, so having both evens things out. They pay back slowly. The town itself never needs
  power, so nothing can run short.
- **Statues and the Grand Monument** are things to spend on. A statue makes the blocks around it look better. The monument,
  one to a town, brings more visitors at every level.
- **Rent** is collected daily, up to what the resident has. **Upkeep** is daily too, and grows with level.
- **Pay and rent are linked.** Wages are also what residents pay rent and shop with. Change them together, and check
  that wallets neither run dry nor pile up. In bot games, wages should take about a quarter to a third of what
  businesses earn.
- **Prices** can be set low, normal or high for each place. High prices put people off, low ones please them.
- **The bank** keeps one debt for the town. New loans add to it, and interest is added every midnight, so paying early is
  always cheaper. Paying back is up to the player, any amount at any time. The bank never takes money by itself. It gives a
  warning two days before the due date. Interest stops a season after that date, so a forgotten loan can't ruin a town.
- **The credit score** starts low. It sets the interest rate and, mostly, the most the town can owe: a couple of
  thousand dollars at first, and $20,000 or so with a great score. Each resident adds a little. The rate is daily, and
  the board says so, because it looks tiny to anyone who takes it for a yearly one. The score is shown as a half-circle
  dial with a needle, from Bad to Excellent, like a real one. Clearing the
  debt before its due date raises it: more for a bigger loan and for paying sooner. A debt has to
  last a midnight to count, so borrowing and repaying at once does nothing. A new loan moves the due date in proportion to
  its size. Past the date, the score falls daily and there are no new loans. The town's own
  rating suffers too. Nothing is repossessed.
- **Going broke:** the bank comes first. If it can't help, the county pays a relief grant after a couple of days.
- Loans and relief grants don't count as income in the town's records.

## Progress
- **Rating** combines happy residents, happy visitors, variety, looks, litter and overdue loans. It moves
  slowly towards its target.
- **XP is worked out from what the town has done** (new population highs, buildings, upgrades, districts, goals,
  sales and exports), not kept as a running total. So evicting and reinviting people earns nothing.
- **Every level gives one card and one blueprint,** until enough blueprints are saved for everything left in the tree. The
  early ones also bring basic structures by themselves.
- **Levels get much harder past level 25,** because a big town's sales would otherwise earn one or more a day. A town that
  was already past it kept its level, with a head start in XP to match.
- **Blueprints** open structures and crops. They form a tree with seven branches, and the player chooses which to take.
  Each one needs the one it grows out of, and the grander ones also need a town level. Every structure is in exactly one.
  Blueprints can be saved for later.
- **What is still to come is a surprise.** The player sees what they have and what they could choose now. Anything next in line is a
  question mark that says what sort of thing it is (a building, a crop) and what it takes to find out, but not which one. Anything beyond that is only counted, because its hint would name
  another secret. So nothing else in the game may name a building the player can't choose yet. The manual keeps to this with [seals](#interface). The tree used to be open to see from the start.
- **The number of blueprints shown** is how many the town could choose right now, not how many it holds, because towns from before the
  tree can hold more than there are left.
- **The hand of cards** holds only what is unlocked, and says how many more are in the blueprints. Tourism has its own
  deck, as it has its own branch in the tree, though its buildings still work as entertainment or infrastructure.
- **Cards** come in a wrapped pack at each level. The player unwraps it and keeps one of the two cards inside. Perks
  change a town-wide number. Notable people move in and bring a perk that lasts while they live here. Money cards pay
  out and are gone: a sum at once, a bigger one spread over eight midnights, or an envelope that could hold anything from
  half to double.
- **What is in a pack:** two perks, a perk and a person, or two money cards (nearly two packs in five). Money and perks are
  never in the same pack, because the perk would nearly always win. Money is there so that collecting every perk and
  person takes longer. What it pays grows with the town's level when the pack is dealt.
- **Notable people** are the ones to collect. There are sixteen, each with their own look on the map, their card and their
  stamp. The stamp board shows who has come, who is on the way, who has left, and only an outline of anyone not met yet.
  A new person's stamp is pressed on as soon as their card is picked. Someone who leaves takes the perk along, but the
  stamp stays. Some of them change things no perk card does: fires, litter, running costs and what money cards pay.
- **Bad luck only goes so far.** After three packs without a person, the next one has one, until everyone has been
  asked. No more than two money packs come in a row.
- **Perks stack, so cards never run out.** Different cards multiply. Another copy of the same card adds less than the
  last: a half, then a third, and so on. Adding the full amount each time made bot towns run away with the economy.
- What the town knows is read from what it can build and grow, so a blueprint counts however it was come by.
- **Three goals at once,** so one slow goal never blocks the rest. After the written ones, goals are generated,
  further and further apart.
- **Achievements** are things for a town to be proud of: fifty of them, in eight groups. Each town starts its own set, and keeps
  whatever it wins, even if it later loses what won it. Some come from growing, some from completing things, and some nudge the player into trying
  part of the game they might have missed. There are never more than three of a kind.
    - They bring no money and no XP. Goals already do that, and nobody should have to chase an achievement to keep up.
    - One that would give away a building stays a secret until the player can choose that building.
    - A town from before there were any gets what it has already earned at once, in a single message. Some things leave no trace,
      such as orders filled or fires put out, so for those it starts from nothing.
    - Residents stop at 1,000. A town of 10,000 would make a save of about 8 MB, more than a browser keeps, and run several times too slowly.
- **Records:** lifetime totals, the best day, and charts of money and population over the years.

## Things that happen
- **Fires** never start before the town can build a fire station. A staffed station answers day and night, and can save
  itself. A fire starts small and spreads, at half speed in the rain. The further it has spread, the longer it takes to
  put out: 30 to 90 minutes. Once the crew is there, the place is safe.
- **A fire nobody reaches within 240 minutes wrecks the place,** but never destroys it. It stays closed, at no daily
  cost, until the player pays for repairs: 15% of its price, plus 5% for each upgrade. That takes a day, and it comes back
  at the level it had. People stay in a wrecked home, rent-free and unhappy. Demolishing a wreck gives back only 10%.
- On the papercraft map, flames sit on the walls and roof (`ignite` in `paper-scene.ts`), with smoke, embers, a glow and
  water from the engine. There are more of them as the fire spreads. A wreck is black and smoulders.
- **Litter** builds up where people go. It bothers visitors and neighbours, and garbage trucks collect it. It stays
  mild until the town can build a dump.
- **Critics** visit top-level food places. A good review fills the town for a day. Litter or high prices spoil it.
- **Festivals** come once a season for a day and draw a crowd. They need nothing built. Fairs last a month and need a
  fairground. The two overlap, which makes for the busiest day of the season.
- **Street life:** tour buses, buskers, balloons, and the Rainbow Cow, who wanders from corner to corner for a few hours. Traffic brakes for her, except
  fire engines. She took over from a family of ducks, who now keep to the lakes.
- **Lakes** change with the season: swimming, fishing, skating.
- **Open-air places close in winter:** the pool, skate park, putt-putt, go-karts, golf club and zoo (`outdoor` in `data.ts`). They close for
  storms too. Their specialty is a roof, or something like it, which keeps them open all year. While they are shut nobody comes to town for them,
  they advertise no jobs, and their staff may take other work, unless the player gave them the job.

## A new town
The player names it on the title screen, picks how it opens, and may give it a **seed**, in numbers or words. Everything random
in a town comes from its seed: who turns up, street names, weather, cards, and which flavours people there love. So the same seed
always starts the same town, and what happens next depends on what the player does. The town menu shows the seed, for sharing.

Four founders walk in and pitch tents, and a guide shows the player around (`guide.ts`). People who don't play this sort of game found
everything at once too much, and didn't know what to do, so there is **one thing to do at a time, and the screen fills in as it goes**.

- **It starts almost empty:** the sign, the money, the hammer and the menu, where the manual is. Everything else turns up when it first matters, and then stays: speeds with the
  first site, People and zooming with the first home, each deck when its building is asked for. Once the steps are done come the other decks, how blocks look, the lumber choice and what
  people say. Trade comes with the first harvest, the pack with level 2, and blueprints after the pack. The bank and the prices on land come when they are needed, or at the end. Nothing is ever
  out of bounds: pressing forest still offers to develop it.
- **Five steps:** a home, saying hello, a farm, a warehouse and a stand. They are read from the town's state, so they never go out of date, and one done early
  is skipped. A step is done when its building opens. The first few go up quickly. Nobody has to sit through a slow one: the guide moves on. While
  there is nothing to do but wait, it points out the speed button. The county pays towards a step if a new town can't afford it or borrow enough.
- **It points, and never opens anything itself,** so that people learn where things are. "Show me where" darkens everything but the button, and they press it themselves:
  the hammer, then the deck if it isn't the one on top, the pack, blueprints, Trade, People, the bank or the town sign. Pressing anywhere dark, or Escape, puts the light out. For the same reason, the
  hammer opens at the last deck used, even when the guide is asking for a card in another.
- **Then it steps aside,** because crops take a day or two. A small tab stays to say what comes next, and opens to say what to do meanwhile.
- **It comes back with a tip** the first time something happens: a harvest, a sale, a pack, a blueprint, an order, running out of money. Then it says goodbye. The first
  order can come after that, and so can the tip that the bank lends money, which a player who has already borrowed never sees.
- **Skipping it** brings out everything at once, and so does level 3. Towns that were being shown around before this kept everything on the screen.
- **The head start,** with a home and farm already there, has the same guide, with those steps done.

## Interface
**The title screen** comes first, every time except when coming back from the manual, and works like the one on a console game. Continue is already chosen, so one press
carries on with the last town played.
- **A town plays behind it:** the one Continue would open, or in the list of towns, whichever is being pointed at. It is only a copy, so nothing
  that happens there is kept, and Continue picks up at the minute the player left. Anyone without a town sees the busy one
  that comes with the game (`showcase.json`, an ordinary save made by the bot).
- **One thing is always chosen,** with a wooden figure standing beside it. Arrow keys, mouse and touch all work. Escape goes back.
- **Three towns** can be kept, each on a road sign. Each one can be saved to a file or deleted, which asks first. A file
  becomes a town again in any empty lot. Nothing ever takes the place of a town, so with three the player has to delete one first.
- **The name** on it is Farmhand: Sprawling Acres, which Luke is trying out. The ModTown logo is kept in `Logo.tsx`, and one word in `brand.ts` brings
  it back. The code, the saves and the repository still say modtown.
- **About Rainbow Cow** says who made the game and links to their others and to their Discord. The cow is their logo, redrawn in card from the pixel art in Farmhand.
- **Going in and out** has no loading screen. The menu slides away and the camera glides to where the game begins. The town menu
  leads back to the title screen, and won't if the town can't be saved.

The town fills the screen and everything else floats over it. Nothing should look like a web page or an app: no tabs,
sidebars or toolbars. Pick something in the world for a new control to be.

- **The sign** hangs from the top left corner, with the town's name, population, rating and level. It opens the noticeboard:
  goals, achievements, what people are saying, what residents have invented, rating, visitors, money, combos, perks and news. A pack of cards
  hangs under it only while there is one to open. Plans for a new place hang there when there are no cards.
- **The blimp** is in the town, not on the screen. It flies past every few minutes with a rippling banner for the goal that
  is nearest to done, and pressing it opens the noticeboard. Labels fade out while it passes over them, and do
  the same for hot air balloons. It waits until the
  player isn't busy, and climbs away if they start placing something. Luke found one that was always there cute,
  but too big. The classic map has none.
- **What is always on the screen stays small and still.** Money changes all the time, so its box has a fixed width.
- **The hammer** gets out a hand of building cards, in eight decks. Picking a card starts placing it. Which deck a
  building is in follows from its category and its place in the tree (`decks.ts`). Two-in-one places have a ninth, Ideas, which
  appears with the first of them. The more cards, the more they overlap,
  and the ones beside the card being pointed at make room. On a phone, a deck too wide for the screen is a row to swipe along.
- **The round buttons** next to the money open people, trade, blueprints and the bank. Money and time are only a display.
  The blueprints are one list, with a folder for each kind. A bag of seeds stands for a blueprint that only brings a crop. They never open by themselves. The number on their button stays for as long as there is one to choose.
- **The ring** appears around a building that is picked, with only what can be done to it now: look inside, staff, crop,
  adverts, price, grow, paint, name, demolish. A card beside it shows the one chosen. It stays on the same one from
  building to building, unless something is wrong, which is always explained first. Staff are wooden figures: pressing one
  opens or closes a position.
- **Speech bubbles** are the fastest way from a problem to its fix. Pressing one raises the right card, opens the blueprint
  it needs, or goes to the place they mean. Anything new that people can say needs an answer in `decks.ts`. At most two
  people talk at once, and nobody repeats themselves for a while.
- **A porthole** follows whoever is picked, above their card. The town menu can also turn on a column of them, showing someone
  out walking, somewhere busy and something being made. Those are off at first, because it wasn't clear what they were.
- **Achievements** are rosettes cut from card, on a board of their own. The noticeboard shows the latest three, and the town menu opens the board too.
  A new one pops up where messages do, and pressing it goes to its place on the board. The news line doesn't repeat it.
- **Boards** (town, people, trade, bank) cover the map but leave the clock running. Screens that need a decision or some
  reading (cards, blueprints, stamps, achievements, records, the recipe book, somebody's plans, the menu) stop it. The menu, the records, the stamps, the achievements and the recipe book look like the other boards. Nothing on the menu needs
  confirming: switches work at once, and a new name is kept however it is closed.
- **One thing at a time.** Picking something closes whatever else was open (`FOCUS` in `store.ts`). Escape or a click on
  nothing puts everything away.
- **The map** shows what is going on by itself where it can: crops grow in rows, a site rises inside its scaffold,
  windows light up when someone is in, litter piles up, and a shop puts a big model of its proudest invention on a post outside. Card tags cover the rest. Problems and building sites always
  have one. Everything else shows its tag under the pointer, when selected, or when reached with the keyboard.
- **While placing,** buildings fold down so none hides an empty block, and each empty block says how it looks there.
- **Map style** is in the town menu: Papercraft or Classic. A device that can't do 3D gets Classic by itself.
- **Status** is short on the map and a full sentence on the card. Both come from `status.ts`, so the wording lives in
  one place.
- **Before spending,** the player sees the price, where the lumber comes from, how long it takes, and what it adds.
- **Wording** is casual and a little playful, like a game talking, never like a form. The facts stay: prices, what is
  stuck and what would fix it, and a warning before anything is lost. Say each thing once, and leave out how the rules
  work underneath. If a number, a label or a symbol already says it ("+$500", "Due in 10 days"), there is no sentence
  to go with it. Players are meant to work things out by trying them.
- **Full screen** is a button in the corner of the title screen and a box in the town menu. The choice is remembered, and comes back when a town is
  opened, because browsers only allow it right after a press. Escape still puts things away where the browser lets us keep it. Elsewhere it leaves full screen.
- **When a command is refused,** the reason is shown in plain words.
- **On a phone** the sign is at the top left and the money at the top right. Cards sit at the foot of the screen and
  boards slide up over it. The speed is a single button
  under the zoom, and the menu is on the noticeboard. Drag to look around, pinch to zoom, twist to turn.
- **On touch screens** the first tap marks a block and a button confirms, so nobody builds by accident. Buttons
  should be big enough for a thumb.
- **Charts** never rely on colour alone.

**The manual** is an instruction booklet like the ones that came in a PlayStation 2 case. It opens in the game's place, from the title screen and from the town
menu, with a button to go back, which carries straight on with the town that was open. Another button moves it to a tab of its own, and the game comes back in this one, so that both can be open at once.
The installed game on a phone or tablet has no tabs, so that button isn't there. This is the one place that explains how the rules work, so the game itself doesn't have to.
- **It lies open on a table,** two pages at a time, and turns by arrow keys, buttons, page edges or the tabs down the side. On a phone it is one long
  strip to scroll. It can be printed.
- **Seals** keep secrets. A page, or part of one, about something none of the reader's towns has found is sealed. It opens by itself when
  one of them does, or when the reader breaks the seal. The contents page shows question marks for those.
- **Numbers come from the rules.** Prices, times and limits are read from the sim, so they can't go out of date. The sentences around them can, so a change to
  a rule means reading that page again.

## Architecture
```
src/sim/   rules and state. Plain TypeScript: no DOM, no timers, no outside randomness.
src/ui/    Preact, CSS and Three.js. Reads state, sends commands.
src/manual/  the manual, a page of its own (manual.html). Reads the rules and the saves, and changes nothing.
src/sw.js  keeps the built game in the browser, for playing with no connection.
public/    what an installed game is called, and its icons.
scripts/   a bot that plays, for balancing and long tests, and one that takes the manual's pictures.
```
**The boundary is the most important rule in the code.** The UI imports only from the sim's `index.ts`. The sim never
imports the UI. A test enforces both, and the sim is compiled without browser types. Restyling never touches the rules.

**How they talk**
- The UI reads the state directly, and changes it only by dispatching a command. A command succeeds, or fails with a
  reason to show.
- One-off moments such as a sale or a toast come out as events. Dropping them loses nothing.

**State** is one plain JSON object, so saving is just writing it out. Randomness is seeded and stored in it, so a town
replays exactly, even through a save. A test checks this. Never use the browser's clock or random numbers in the sim.

**Each tick** updates the town, then structures, vehicles, people and arrivals, in that order. Slower things run every
hour or every midnight, inside the town step.

**Lookups** (`index` in `util.ts`), such as who works where, are cached for the tick. Code that adds, removes or
changes a structure must bump the state's `rev`, or later code will read old answers. Code that moves several people in
one tick must count them live.

| Sim file | Holds |
|---|---|
| `game.ts` | Starting a town, prices, commands, the tick, saves and their upgrades |
| `people.ts` | Residents and visitors: choices, jobs, happiness, arrivals, critics |
| `transit.ts` | Bus and subway lines: laying them, who rides, fares, and moving the buses and trains |
| `utilities.ts` | Power sold to the county, clean water, and what a monument draws |
| `travel.ts` | Hotels, advertising, fairs, trains, flights and ships, and the visitor limit |
| `production.ts` | Farms, factories, fishing boats, building crews, fires |
| `logistics.ts` | Truck jobs, all vehicles, lumber, exports, finishing an upgrade |
| `plans.ts` | The blueprint tree: what is open, what is still a secret, and choosing |
| `cards.ts` | What is in each pack, and what taking a card does |
| `town.ts` | Weather, rating, goals, levels, orders, street life, hourly and daily work |
| `achievements.ts` | What the achievements are, what counts towards each, and noticing when one is won |
| `ideas.ts` | Inventions: having an idea, tasting, menus, fans, classics, and pitching two places in one |
| `flavours.ts`, `mixes.ts` | What goes into inventions, and the two-in-one places worked out from pairs of buildings |
| `wild.ts` | Lakes, mountains and volcanoes: where they go, how they make blocks look better, and clearing them |
| `world.ts` | Several towns in one world: what they share, buying an island, cargo ships, and packing it all into one save |
| `camp.ts`, `bank.ts`, `level.ts`, `guide.ts`, `seed.ts` | One subject each |
| `status.ts` | What everything is doing, or why it is stuck, in words |
| `util.ts` | Randomness, calendar, geometry, trips, lookups, structure helpers, perks |

| UI file | Holds |
|---|---|
| `open.ts` | What the page runs first: reads the saved towns, then starts `main.tsx`. The manual has one too |
| `main.tsx` | What is on the screen when, and the keyboard |
| `store.ts` | UI-only state, the clock, opening, saving and leaving a town, sending commands, and which part of the map is clear |
| `Title.tsx`, `title.css` | The title screen |
| `brand.ts`, `FarmhandLogo.tsx`, `Logo.tsx`, `Cow.tsx` | The game's name and logo, the ModTown logo in case it comes back, and the Rainbow Cow |
| `app.ts` | Full screen, playing with no connection, and getting a newer version. The manual uses it too |
| `saves.ts` | The three places for towns, which was played last, and save files |
| `box.ts` | Where the browser keeps them. The only file that knows about IndexedDB |
| `Hud.tsx` | The sign, card pack, guide, money and time, buttons, zoom, speech bubbles, news |
| `Hand.tsx` | The hammer, the hand of cards, and placing a building |
| `decks.ts` | Which deck a building is in, what people say, and what answers it |
| `Ring.tsx` | The ring around a building and the card beside it |
| `Person.tsx`, `Land.tsx` | The cards for a person, and for land to develop or buy |
| `goods.tsx` | A picture of each good, for the Trade board, a building's stock and the crop picker. The map still uses colours, as its loads are tiny |
| `Portholes.tsx` | Choosing what to show in the live views |
| `Boards.tsx` | The noticeboard, people, trade and the bank |
| `Dialogs.tsx` | Screens that stop the clock: packs of cards, the menu |
| `World.tsx` | The sea chart, and buying an island |
| `bits.tsx`, `icons.tsx` | Small pieces that several screens share, and the drawings on buttons |
| `pins.ts` | Keeps rings, cards and bubbles next to their place in town, every frame |
| `Map.tsx` | The whole classic map, and zooming and finding places on either map |
| `Paper.tsx` | The papercraft map: loading it, fingers, mouse and keys, tags |
| `paper-scene.ts` | The 3D scene: ground, buildings, everything that moves, light, weather, camera, blimp, portholes, pictures for the cards |
| `paper-models.ts` | A recipe for each building, field, site, vehicle and invention, and what a two-in-one place wears on its roof |
| `paper-land.ts` | Lakes, mountains and volcanoes, folded to fit whichever blocks they cover |
| `paper-sea.ts` | The coast: beach, water, waves, the bridge or landing pier, other piers, and everything that floats |
| `paper-kit.ts` | Tools for folding card, the sheet of cut-outs, and the materials |
| `outline.ts` | The shape of islands and lakes, for both maps and the sea chart |
| `paper-size.ts` | Sizes and camera limits, apart so that using them doesn't load the 3D library |
| `Plans.tsx` | The blueprints, in a folder for each kind |
| `Stamps.tsx` | The album of notable people |
| `Achievements.tsx`, `rosettes.tsx` | The board of achievements, the message when one is won, and the rosettes |
| `Inventions.tsx` | The recipe book, a shop's specials, and somebody's plans for a new place |
| `vessels.ts`, `dishes.tsx` | What each invention is served in and its colours, and a small picture of it |
| `Transit.tsx` | Switching to the bus and subway maps, and their cards |
| `History.tsx` | Records and charts |

**Drawing.** The cards, boards and tags redraw a few times a second. People and vehicles move outside Preact, and
are eased between ticks. A test runs a full six-district city and checks that the rules can keep up with top speed.

**Keeping the rules fast.** Everything in `index(s)` is made once a tick, and the lists of buildings in it only when `rev` changes. So `rev` has to go up whenever a building is added,
removed or turned into another. People only come and go through `enrol` and `strike` (`util.ts`), which keep the list of everyone. Look for one kind of building with `allOf`, and
don't go through a whole town for each building, truck or person. What perks add up to (`mod`) is remembered until another is played.

**Drawing in papercraft**
- **The town moves 30 times a second** (`POSES` in `paper-size.ts`), which leaves time for the rules and for bigger worlds. Luke chose it. 16, for a stop-motion look, felt slow.
  Dragging, zooming and gliding are as smooth as the screen allows, and so are the boards and cards. In between, the map is only drawn again if the camera moves.
  The classic map moves on every refresh.
- Everything is made in code. There are no model or image files. Each building is one mesh of card and one of cut-outs,
  folded once for each type, level and variant, then shared.
- The ground is folded again only when land or buildings change, one district at a time. Forest on a block always looks
  the same, apart from beside a road, where trees are left out or kept short enough not to hide it.
- The sea is three blocks wide (`SEA`), which is as far as boats, the ship and the bridge may go. A pier belongs to the building on its
  block, and pressing a pier, a boat or the ship picks that building.
- Mountains fold down with the buildings while placing, so they don't hide the blocks behind them.
- Street lamps are worked out in the shader, not real lights, so a big town costs no more at night.
- Recipes ask the model for their wall and roof colours (`wall` and `trim` in `paper-kit.ts`), which is where paint replaces
  them. `paintable` in `theme.ts` says which buildings have either.
- The map loads separately, so the classic map never downloads the 3D library.
- It stops drawing while paused with nothing moving, to save battery. A device that can't keep up gets a lower picture
  quality by itself, a step at a time.
- Portholes are drawn one or two to a pose, in a corner of the same canvas, and copied out before the main picture is drawn over
  them. They come round less often on a device that can't keep up.
- People, trees and the Rainbow Cow are flat, so the camera can only turn and tilt so far. She is drawn from the side, the front and
  behind, shows whichever suits the way she is heading, and turns over like a page in between. Her side is the same drawing as the logo (`Cow.tsx`).
- Where a train, plane or ship is follows from the time of day alone (`lineSpot` in `theme.ts`), so nothing about it is saved. Fishing boats
  follow one fixed route, as far as the next catch has got (`boatsAt`). Called in early, they still go round by it, because a straight line home would
  cut through the pier. A test checks that they miss it and each other.
  Planes come and go over the street, to stay clear of the buildings next door.

**An app of its own.** The web version can be installed, and plays with no connection after the first visit.
- The build lists every file it made in `sw.js`, and the browser keeps them all, the manual included. Nothing is fetched from anywhere else, and it should stay that way.
- A new version is fetched whole, then waits. The title screen offers it, and otherwise it is used once every window is closed. Never swap it in
  by itself, because a town may be open.
- Android opens the installed game full screen. Computers open it in a window, so there it fills the screen when a town is opened, until the player
  turns that off. iPhones and iPads hide the browser but keep the clock and battery, in a bar of their own. Don't draw the town behind
  them (`black-translucent` in `index.html`): iOS then leaves a strip as tall as that bar empty at the foot of the screen, and nothing can be drawn there.
- Anything at the edge of the screen has to keep clear of cameras and rounded corners: `--top`, `--foot`, `--left` and `--right` in `style.css`.
- On an iPhone or iPad the installed game can't see towns played in the browser. Export and import moves them.

**Saves** live in the browser, in three slots, written after each command and every few seconds. They carry a version.
- They are in IndexedDB, because `localStorage` only holds about 5 MB, which one big town can use a third of. Settings, notes and which town was played last are still in `localStorage`.
- IndexedDB answers later, not at once. So every town is read before the game starts, and after that `saves.ts` answers from memory and writes behind the
  scenes. Anything that leaves the page or lets go of a town has to wait for `settled` first.
- A page can close before a save has got there. When it is hidden, a town still on its way also goes in `localStorage` (`modtown-late`), and is picked up next time.
- Towns in the old place move by themselves, and are only removed from it once they have been read back. One found there later never replaces another town. If the
  browser won't allow IndexedDB, everything stays in the old place.
- The manual reads saves, but never moves or changes them.
- The first slot has the name saves had before there were three, so older towns didn't have to move.
- While the title screen is up nothing is saved, because the town on the map is a copy.
- A save that can't be opened is shown as such and left alone. It is never written over.
- A save file is the save itself. Before one is let in, it has to load and run for an hour on a copy.
- A new optional field needs no version change. Anything else needs a new version and a migration in `game.ts`. Old
  saves must keep working.
- A migration must not take anything from the player, flood them with cards (blueprints they missed out on are fine), or undo choices they made.
- Version 19 added dates and salt.
- Version 18 added cranberries and crab.
- Version 17 added what comes out of mines and what is made from it.
- Version 16 added pineapples, coconuts and worlds with more than one town. A town on its own is saved as it always was.
- Version 15 added tinned fish. The coast itself needed no migration, because it lies outside the map.
- Towns from before there were lakes and mountains only get them in districts they haven't bought, so they lose no land.
- When a save from another version is loaded, the original is kept as a backup.
- To enlarge the map, change `WORLD` and add to `DISTRICTS`, then move old towns' owned blocks as the version 4
  migration does.

**Islands in the code.** Every town is on one of `ISLANDS` in `data.ts`, which says how big it is, which districts it has, where the town starts and where
people arrive. A save names its island, or leaves it out for the first one, so older towns needed no migration.
- Always ask the town: `islandOf(s)`, and from that `inMap`, `districtAt`, `districtLand`, `onCoast` and `oldTown`. Nothing may assume the land is as big as `WORLD`, which is only
  the frame blocks are numbered in. Every island has to fit inside it.
- **An island can have any outline** (`shape`, one line of text per row, with `#` for land), but blocks and roads stay on the grid. The bounding box is not all land, so go through
  `isLand`, `inMap`, `landRects` and `landSize`. Bays must be at least three blocks wide. Its districts need an `area` each.
- Only the drawing is round. `outline.ts` turns the outline into a curved beach for the 3D map and the sea chart. It fills corners in with sand and never cuts into a block.
- A pier needs three blocks of open water in front and on both sides (`onCoast`). Salt works only need the sea next to them (`byWater`).
- To change an island that is already in the game, only add land, so that no town loses a block. A waterfront building that ends up inland keeps working, without its pier.
- Districts are cut off at the edge of their island, so a small one can have a single district and nothing to sell.
- An island can have landforms of its own (`wild`), instead of ones dealt from the town's seed, and can bring blueprints that are found elsewhere too (`brings`).
- A gate is on the west coast, or on the south one if the island has a pier (`landsSouth`). Bridges can only be drawn on the west.
- An island can have districts of its own size (`plot`), to fit more of them on it. Anything that divides land into districts has to go through `districtAt` and `districtLand`.
- `test/islands.test.ts` plays whole towns on two small islands that aren't in the game.

**Several towns in one world.** Each town is a whole `GameState`, and nearly all of the code only ever sees one. `Game.first` is the first town, which holds the others in
`world.isles`. `Game.state` is the one the player is looking at, and is what the UI draws.
- **What is shared is lent.** Before a town's turn, everything in `SHARED` (`world.ts`) is copied to it from the town before. The copies are of references, so it is cheap. Only the first
  town's copy is saved. To share something else, add it to that list.
- **What a town knows about the others** is in `kin`, which is worked out every five minutes and never saved: their names, XP, people and what they want shipped.
- Ships move in `sail`, after all the towns have had their turn. It is the only place where one town's stock becomes another's.
- New goods and crops must not change what happens in a world that hasn't met them. What inventions are measured against is fixed for that reason (`SCALE` in `ideas.ts`). The daily market skips them (`climate` on a crop, `after` on other goods), so that the same seed still makes the same town. Achievements that count "every" something leave out
  whatever needs another island.
- The scene and the classic map start afresh when `Game.state` becomes another town. Anything in the UI that remembers things about a town has to do the same.
- With a full tropical island, a tick took about one and a half times as long as with the first town alone.

## Working on it
- **Adding a building:** a row in `data.ts`, a recipe in `paper-models.ts` and a picture in `theme.ts`, plus a blueprint in `PLANS` that unlocks it. Most of
  the rest follows from its category and fields. Add it to the bot's list too, or balance runs will never build it.
- **Adding something to invent:** a good needs its tastes or its dye in `FLAVOURS`. A new kind of dish needs a row in `FORMS` and a
  vessel in `vessels.ts`. A building that can be half of a two-in-one place needs a row in `HALVES` and something for the roof in
  `CROWNS` in `paper-models.ts`. Never write a finished recipe down.
- **Adding a notable person:** a row in `CARDS` in `data.ts` and a look in `notables.tsx`. The stamp board is laid out for sixteen.
- **Adding an achievement:** a row in `ACHIEVEMENTS`, a picture in `BADGES` in `rosettes.tsx`, and a way to earn it in `test/achievements.test.ts`. Keep to fifty.
  They are all checked every ten minutes, so looking has to be cheap (`settled` keeps an answer until a building changes) and must not use any randomness. If what it asks about leaves no trace, note it with `deed` when it happens. If
  it names or needs a blueprint, list that in `plans`.
- **The sheet of cut-outs can fill up** (`makeSheet` in `paper-kit.ts`). Every crop, sign and two-in-one word goes on it, and if they don't fit, the
  papercraft map won't start. `test/sheet.test.ts` fails first. If it does, make `TALL` bigger.
- **Adding a good:** give it a type, a price and a colour. Older saves also need it added to their market, which takes
  a migration.
- **Adding a rule that can block something:** add its status message, and a way out for the player.
- **Changing what the manual says:** each part of the booklet is a file in `src/manual/`, and each page is one entry in its list. Every page has to fit 560 by 800,
  and the number of pages has to divide by four, as in a real booklet. Tests check the count, that every link leads somewhere, that everything in `data.ts` is covered,
  and that nothing secret is named to a new player. They can't see whether a page is too full, so look at it with the seals broken as well.
- **Pictures in the manual:** buildings are folded from the same card as in the game. Screenshots are taken by `npm run shots`, which also notes where the
  numbered labels go. Take them again when the interface or the name of the game changes. The top of `scripts/shots.ts` says what it needs.
- **The manual never imports the store,** because that would open a saved town and start the game. A test checks it.
- **Name every animation in full** in the `animation` shorthand. The build turns one without a name into `none`, even if the name is set elsewhere.
- **Balance:** run `npm run balance`. The bot plays an unhurried game on several seeds. Compare population, cash,
  wallets and happiness before and after. Results vary a lot by seed, so look at more than one.
- **Tests** cover the rules, long games on several seeds, old saves, and the boundary between sim and UI. Building takes
  a long time, so a test about anything else should finish its sites directly instead of waiting for them.
- **The phone layouts** are defined in `style.css`, in `title.css`, and as `PHONE` and `SHORT` (a phone on its side) in `store.ts`.
  Change them together.
- **Preact 11 differs from React:** numeric styles don't get `px` added.
- Check visible changes in a browser, at desktop and phone size, and in Firefox as well as Chrome.

## Decisions
Settled with Luke. Ask before going against one.

| Question | Decision |
|---|---|
| How do loans work? | One debt with daily interest, paid back by hand like in RollerCoaster Tycoon. A credit score sets the rate and the limit. This replaced separate loans with a flat fee, which gave no reason to pay early. Taking a share of sales was tried and dropped: too much was moving on the bank's board, and it made little sense for a town. |
| Who assigns jobs? | Residents apply on their own. The player can override. |
| Do months match the real calendar? | Real names, but only a few days each. |
| Do structures have their own bank accounts? | No, only ledgers. This replaces the business and income taxes in the original idea. |
| Can shops stock straight from farms? | Yes, but trucks always come from a depot. |
| Is lumber required? | Yes, for everything built or upgraded. It can be bought. |
| Should the guide wait for a first harvest, or start with a half-grown crop? | Neither. Waiting was too slow, and a head start would mislead people about later harvests. It steps aside, and comes back with a tip when the harvest is in. |
| Is everything on the screen from the start? | No, it fills in as the guide goes. It used to be, on purpose, but new players found it too much. |
| How high is pay? | Closer to real life, and different for each kind of work. An earlier version was too high. |
| What if a Construction Co loses all its staff? | Sites that had started may stop until a crew is free, and their status says so. That makes sense, so leave it. |
| How much does demolishing pay back? | 30% of the building's price, plus 10% for each upgrade. |
| Can a fire destroy a building? | No. It wrecks it, and the player pays to get it back at the same level, or demolishes it for 10%. |
| Do places close for upgrades? | Businesses do. Homes don't. |
| How long should building take? | On Fast and without a Construction Co, about two real minutes for Apartments and ten or more for a Theme Park. Fast was the normal speed when this was decided. |
| Cards or a tree? | Both: a tree for buildings, random cards for perks and people. Each level gives one of each. |
| How many cards to choose from? | Two, in a pack the player unwraps. It was three before the tree took over the buildings, and packs still waiting from then were cut to two. |
| Does every level give a perk or a person? | No. Some packs hold only money, so that it takes longer to collect everything. Limits on bad luck keep that fair. |
| How fast is normal speed? | A little slower than it first was, so that the player can see what is going on. The old normal is now Fast. |
| What should it look like? | Papercraft, in 3D. Chosen over toon shading, pixel art in 3D, a glass tank and a Nintendo 64 look. |
| How should the interface feel? | Like a game, not a web app. A fishtank with some pieces from a board game, chosen from five mockups. |
| Where will it be released? | iOS, Android, the web and desktop. |
| Do buses and trains go in loops? | Only if the player joins a line up. There and back suits a straight street, and a loop suits a ring. |
| What about natural land, such as lakes and mountains? | The player can build around it, or pay a lot to clear it. Clearing is a step of its own before developing, and needs no road. |
| What does buying a district give? | The rights to its land. Blocks are then developed one at a time, and roads appear with them. Old Town works the same way. |
| Can towns come up with things we didn't? | Yes. Residents invent dishes and clothes by themselves, and the player just notices and can rename them. For a whole new place, they bring the player a plan to accept or turn down, because it takes land and money. |
| Does every building come from the tree? | Every one we wrote. Two-in-one places sit outside it, and only come from residents. |
| How does the game start? | On a title screen, like a console game, with a town playing behind it. Up to three towns, a seed for anyone who wants one, and save files to take away or bring in. |
| Names from the older modtown project? | Not brought over. Other ideas from it were. |
| Will there be more than one town in a world? | Yes, on islands, which cost a lot. See [Islands](#islands). Nothing in one town reaches another: each needs its own fire station, trucks and so on. |
| Where do an island's native crops and materials grow? | Only there. They can be shipped, sold and used anywhere. Otherwise there would be no reason to keep farming an island after buying it. |
| Which island comes first? | A tropical one. It tries out climate, a native crop, shipping and tourism together. |
| Do islands have to be rectangles? | No. Their outlines can be any shape and are drawn rounded, but blocks and roads stay on the grid. |
| How do people get to an island? | A bridge where the town gate was on the first one, so that older towns keep working. The others get a dock. |
| What does an island cost? | Each has its own price, whichever is bought first. Coconut Cay is $150,000, the volcano about $400,000, Dunesland $600,000 and the northern island about $750,000. |
| Where can there be mines? | In any town, beside a mountain, for stone. Copper and gems are only on the volcano. |
| What do islands share? | Money, level, blueprints and perks. People, trucks, rating and visitors belong to one island. |
| What does a save slot hold? | A whole world, with all its islands. There are still three. |

**Still open. Don't decide these alone:** what else compost is for, paying to recruit residents, and the game's name: whether Farmhand: Sprawling Acres stays, or it goes back to
ModTown, or becomes Clodtown like its repository.

## Known limits
- **Only the web version exists,** though it can be installed like an app. Suggested for the rest, but not settled: Capacitor for iOS and Android, Electron for
  desktop. Both wrap this same code. Building for iOS needs a Mac or a cloud build service.
- **Only one real phone has been tried:** an iPhone 12 mini, where the installed game opens, draws the papercraft map and fills the screen. How well a big
  town runs there, playing with no connection, and Android have only been checked on a computer, if at all.
- **Late growth is fast.** With a perk every level, bot towns were about half as big again at day 60 as they were before
  perks stacked, though similar at day 30. To slow it, make further copies worth less in `total` in `util.ts`.
- **Big towns can pile up money.** Bot towns used to have a few hundred thousand dollars unspent by day 50. Land that keeps
  getting dearer takes up most of that while they expand. Once the map is full there is less to spend on. Look at this
  again after more playtesting.

## Roadmap
In this order, agreed with Luke:
1. **Land.** Done. See [Land and roads](#land-and-roads).
2. **A tree for buildings, cards for perks and people.** Done. See [Progress](#progress).
3. **Tourism.** Done. See [People](#people).
4. **New places.** Done: public pool, skate park, putt-putt, bakery, record store, go-karts, golf, zoo, statues, a monument,
   solar and wind farms, water works. Outdoor attractions close in winter. Since then: juice, salad and pizza shops, a cat
   cafe, and oranges, avocados, bananas, peaches, almonds, maple syrup and olives for tree farms. More can be added a few at a time.

5. **Islands.** Under way. See below.

### Islands
Agreed with Luke as a direction. The first three steps are built, and the fourth is under way.

The player can buy islands, each with a town of its own. How that works is under [Other islands](#other-islands). They are very expensive, which
also gives rich towns something to spend on. Small ones have no districts. A world view shows them all, and picking one opens it to watch
and change, as the game works today. Only that one is drawn, but the rules run for all of them.

**In this order:**
1. **The coast.** Done: water around the map, a bridge, fishing docks, a cannery and a cruise terminal. See [Land and roads](#land-and-roads). Prices
   and catches come from bot towns, and are waiting for Luke's playtesting.
2. **Groundwork.** Done: each town knows which island it is on, with its own size, districts and gate, and saves are in IndexedDB. See
   [Architecture](#architecture).
3. **The tropical island,** with the world view and cargo ships. Done. Luke has tried it as a proof of concept.
4. **More islands,** mining, and a choice of map for a new game. The volcano, mining, the northern island and the desert are built. The last two are
   waiting for Luke's playtesting. The other islands and the choice of map aren't started.

**Each island has a character:** a climate, something native, something only it can have, and something it has to ship in.
- **A climate** is mostly different odds for the weather. Crops already react to sun, rain, snow and night. The tropics have no winter.
- **Crops the player already has** can still be grown at home, so nobody loses anything.
- **Ideas so far:** tropical (coconuts, pineapples, a beach resort), northern (cranberries, crab, a ski lodge, built), desert (dates, salt, solar, built),
  volcanic (copper, gems, hot springs), a windy rock (oysters, pearls, a lighthouse).
- **Mines** stand beside mountains, which is another reason not to flatten them, and never run out. Everything mined needs a use.

**Maps for a new game:** one big town with a few small islands offshore, a few continents, or many small islands. The first island always needs room
for what the guide asks for.

**Much larger worlds** are something Luke wants later. Speed is what limits them: with no drawing at all, a full six-district town took about 2 to 3 ms
a tick on Luke's computer. The rules have since become over 40% faster: a world of four busy towns, with 360 buildings between them, went from about 2.4 to 1.4 ms. Until
they can run in the background, keep the land in a world close to what one full map has now. To leave the way open, islands should share as little as possible and
deal with each other only through shipments and whatever they share, so that those not on the screen could run in the background (web workers).

**Buses and the subway:** done, see [Buses and the subway](#buses-and-the-subway). Prices, fares and how picky people are
come from bot towns, and are waiting for Luke's playtesting.

**Customizing buildings:** colours are done, see [Building](#building). Whether to add whole skins as well is still open.

**On hold:** schools, until they have a purpose; add-ons for buildings, such as bike rental or a loyalty card.

**The manual:** done, see [Interface](#interface).

**Ideas for later:** trading cards and booster packs, temperature, truck upgrades, sound, a taxi company that drives tourists around.
