# packages/spacetraders layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json                    # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── spacetraders-app.tsx             # Only top-level entry (subpath-exported): re-exports SpaceTradersProvider, SessionGate, StLink, useStNavigate, href, useHqSystem, session hooks, OverviewScreen, FleetScreen, ShipScreen, ContractsScreen, ContractScreen, TradeRoutesScreen, SystemScreen, GalaxyScreen, WaypointScreen, AgentsScreen, AgentScreen, AccountScreen
├── session/session-store.ts         # TanStack DB collections: spacetraders:account, :agents, :active, :credits; saveAgent, forgetAgent, clearActive, recordCredits (newest 500 per agent), defaultSessionStore
├── session/session-store.test.ts    # Store behavior against memoryStorage()
├── nav/paths.ts                     # StPath union + href(): every route under /spacetraders (Trade routes at /spacetraders/trade, the Galaxy at /spacetraders/galaxy), symbols URI-encoded
├── nav/system-of-waypoint.ts       # systemOfWaypoint: a waypoint symbol's system (its own module, kept out of the schemas chunk)
├── nav/use-hq-system.ts            # useHqSystem: the active agent's HQ system (host sub-nav), undefined until /my/agent answers; recorded as a known system (hq)
├── nav/use-hq-system.test.tsx      # HQ system from the my-agent fixture
├── nav/link-contexts.tsx            # RenderLink (host router's link) and Navigate (host navigate, for chart-mark clicks) types and their contexts
├── nav/link-context.tsx             # StLink, useStNavigate
├── nav/search-context.ts            # The host's query-param seam: SearchParams (string | number values), SearchPatch, SetSearch, SearchContext, applySearchPatch
├── nav/search-context.test.ts       # A patch sets and removes keys
├── session/spacetraders-provider.tsx # configureSpaceTraders once (active agent's token; a 401 for that token marks the agent wiped and refetches status) + link, navigate and search contexts (renderLink, navigate, search and setSearch are all required: hosts pass their router's link, navigate and query params); needs a QueryClientProvider above
├── session/connect-agent.ts         # Validate an agent token (GET /my/agent) or register (account token as Bearer for that call only); callsign rule; a failure says whether it is about the callsign (4109/4110/4111/422)
├── session/connect-screen.tsx       # Agent-token form and register form (a saved account token is used, shown only as its last 4 characters, with Forget; else a field); success goes through connectAgent; a register failure shows on Callsign when about the callsign, else as a form alert
├── session/session-gate.tsx         # ConnectScreen / wiped notice (names the server's newer reset date, else "the last reset") / children by agentState; "Switch agent" (to Account) when another usable agent is saved; `ungated` (the Account screen) replaces Connect / the notice; no /my/agent for an agent flagged wiped or older than the server's reset
├── session/reset.ts                 # agentState, isWiped, switchableAgents, myQuery (silent, no retry on 401)
├── session/activate-agent.ts        # Switch / connect / forget (the active one) / disconnect an agent, dropping only SpaceTraders queries from the QueryClient
├── session/use-session.ts           # useSession (live), useActivateAgent, useForget, useDisconnect
├── account/account-screen.tsx       # AccountScreen: saved agents (Switch → Overview, Disconnect, confirmed Forget), ConnectScreen inline to add another (account token: last 4 only, Forget); no /my/* queries
├── account/saved-agent-row.tsx      # One saved agent: reset date, Active / Wiped badges, its actions
├── account/account-screen.test.tsx  # Account screen against the store and fixtures
├── market/price-book.ts             # TanStack DB collection spacetraders:prices: each market's goods as a ship last saw them (shared by agents, tagged with the server reset, newest 2000); recordMarket, pricesUnder, marketPrices, lastSeen, defaultPriceBook
├── market/price-book.test.ts        # Replace by a newer sighting, never an older one; another reset dropped; the cap
├── market/use-record-market.ts      # useRecordMarket: saves a market response's prices once per fetch (keyed on dataUpdatedAt), under the active agent's reset (Market panel, cargo table)
├── market/save-market-prices.ts     # saveMarketPrices(market, at): a response's tradeGoods into the price book under the active agent's reset; false when it has none or no agent is active
├── market/prices-seen.tsx           # PricesSeen: "Prices seen <age>" on the Market panel when no ship is there
├── market/record-market.test.tsx    # Market panel and cargo table save prices; Prices seen from the book
├── survey/survey-store.ts           # TanStack DB collection spacetraders:surveys: one row per survey signature, as the API returned it, under its agent; saveSurveys (expired ones never saved, every agent's expired rows deleted), liveSurveys (unexpired, soonest first), forgetSurvey, defaultSurveyStore
├── survey/survey-store.test.ts      # Per agent, expiry on read and write, reload
├── survey/survey-list.tsx           # SurveyList: the active agent's surveys (waypoint link, size, deposit counts, time left), ticking every 15 s; on the ship screen of a ship that surveys or extracts
├── survey/survey.test.tsx           # Survey saves and lists the returned surveys, its cooldown; expiry drops one; hidden without a surveyor, disabled with its reason
├── survey/survey-text.ts            # SIZE_LABELS, depositCounts ("2 IRON_ORE, 1 COPPER_ORE"), surveyLabel (the picker's)
├── survey/pick-survey.ts            # surveysAt(surveys, waypoint), defaultSurvey(surveys, good): most deposits of the last good, else of any; a tie to the sooner to expire
├── survey/pick-survey.test.ts       # Waypoint filter, default by good, overall, tie, none
├── survey/extract-with-survey.test.tsx # The default survey posted, the yield announced, hold and cooldown; No survey posts none; an exhausted survey forgotten with the server's message; no picker without surveys here
├── galaxy/known-systems.ts         # TanStack DB collection spacetraders:systems: one row per system symbol under its server reset (shared by agents), with why it's known (KNOWN_REASONS: hq, ship, gate, opened, lookup, in that order); knowSystems (merges a reason, drops other resets, writes nothing when nothing changes), systemsUnder, defaultKnownSystems
├── galaxy/known-systems.test.ts    # Once per system, reasons merged, another reset dropped, no-op writes, reload
├── galaxy/use-know-systems.ts      # useKnowSystems(symbols, reason): records them under the active agent's reset when the list changes (HQ, Fleet, Ship, System screens, Galaxy, a jump gate's connections)
├── galaxy/ship-systems.ts          # shipSystems(ships): the systems your ships are in, once each
├── galaxy/galaxy-rows.ts           # galaxyRows(known, details, hq, shipSystems): GalaxyRow (details once loaded, distance from HQ rounded, hasShips)
├── galaxy/galaxy-rows.test.ts      # Details, distance and ships joined; none loaded yet
├── galaxy/galaxy-points.ts         # GALAXY_COLORS (systems, HQ, ship rings); galaxyPoints(rows, hq): the table's loaded systems at their x/y, the HQ and the systems with your ships as their own marks
├── galaxy/galaxy-points.test.ts    # Loaded systems only, HQ and ship marks, no HQ
├── galaxy/galaxy-map.tsx           # GalaxyMap: map frame and text legend (known systems, HQ, Your ships); the scatter (galaxy-map-plot) loads lazily; a mark click opens the system; nothing until a system loads
├── galaxy/galaxy-map-plot.tsx      # TanStack Charts scatter of known systems, the HQ, rings where your ships are (lazy chunk)
├── galaxy/galaxy-map.test.tsx      # A mark click navigates to its system; the legend; no map before a system loads
├── galaxy/galaxy-filters.ts        # GALAXY_FACETS (type, My ships), galaxySearch, REASON_LABELS (gate: Via gate), systemHref
├── galaxy/galaxy-screen.tsx        # GalaxyScreen: SystemLookup, then the known systems of the active agent's reset on the GalaxyMap, then in a DataTable (URL key `galaxy`): symbol, type, sector, coordinates, waypoints, distance from HQ, My ships, known as; each system's details a silent public query (1h stale); never pages the galaxy
├── galaxy/system-lookup.tsx        # SystemLookup: "System symbol" + Look up (upper-cased); found, known as lookup and "Added …" (or "… is already listed.") in an <output>; a 404 is "No system …" (role=alert), not retried
├── galaxy/use-systems.ts           # useSystems(symbols, enabled): each getSystem (public, 1h stale) as one LoadedSystems: the loaded ones by symbol, and whether any is pending; the Galaxy and Warp share it
├── galaxy/galaxy-screen.test.tsx   # HQ row and link, look-up adds with distance, already listed, not found, My ships chip and URL, another reset; the map's legend matches the table; a gate's system as Via gate
├── trade/trade-routes.ts            # rankRoutes(prices, freeCargo, measure?): every profitable buy-here / sell-there pair of markets per good; one trip's units (free cargo, at most each market's trade volume); best trip first, then per unit, then id; each with its RouteTravel (navigate / jump / warp, estimated fuel) from `measure`, which drops what it can't measure
├── trade/trade-routes.test.ts       # Spread, units capped by cargo and both volumes, no profit or one market left out, ranking, travel carried and unmeasurable routes dropped
├── trade/trade-routes-screen.tsx    # TradeRoutesScreen: routes from the price book under the active agent's reset, for the picked ship (default: most free cargo), in a DataTable (URL key `routes`), with each route's travel from useMeasureTravel in the ship's flight mode, then Markets to visit; explains an empty price book
├── trade/trade-columns.tsx          # routeColumns(now, ship): good, Buy at / Sell at (link, price, age), Trip ("In system" / "Needs a warp", "· ~N fuel" once measured), profit per unit, units, trip profit, the older price's age, Send ship
├── trade/trade-filters.ts           # tradeFacets(now) (system at either end, good, Trip: This system only / Needs a jump / Needs a warp, price age: under an hour / a day / older), tradeSearch, routeSeenAt
├── trade/send-ship.tsx              # SendShip: the ship's navigate dialog ("Send ship") with the route's buy market chosen, or disabled with sendBlock's reason (aria-describedby)
├── trade/send-block.ts              # sendBlock(ship, market): In transit, In another system, Already there, Docked: orbit first, or undefined
├── trade/send-block.test.ts         # Each reason, and a ship that can go
├── trade/send-ship.test.tsx         # Send ship opens the dialog with the market chosen and Go flies there; disabled with its reason
├── trade/markets-to-visit.ts         # marketsToVisit(prices, markets): unseen markets whose public trade lists name a priced good, with those goods; most goods first
├── trade/markets-to-visit.test.ts    # Listed only with a priced good and no saved prices; goods once; order
├── trade/use-markets-to-visit.ts     # useMarketsToVisit(prices): waypoints of the systems with saved prices, then each unseen marketplace's public market (silent, 1h stale), saving the prices of one a ship is at; `failed` when a lookup fails; no other system asked
├── trade/markets-to-visit-section.tsx # MarketsToVisitSection: "Markets to visit" below the routes, each a waypoint link and "Trades …"; says when a lookup failed
├── trade/markets-to-visit-screen.test.tsx # The list, its links and goods, only the priced system asked; a market drops off once its prices are seen; a market with a ship there saved, not listed; a failed lookup said
├── trade/route-ship-picker.tsx      # RouteShipPicker ("Ship for the trip", each with its free cargo)
├── trade/trade-routes-screen.test.tsx # Ranked rows and links, the ship picker, a chip and the URL, another reset's prices, no profitable route
├── trade/route-travel.ts            # measureTravel(places): in-system routes navigate, routes to another known system warp (gate connections aren't kept: no jump yet), an unknown system's unmeasured (null); fuel from travelFuel once both ends' coordinates loaded
├── trade/route-travel.test.ts       # Navigate fuel per flight mode, warp between systems, coordinates not loaded yet, unknown systems
├── trade/use-measure-travel.ts      # useMeasureTravel(prices, resetDate, mode): known systems this reset, useSystems for the known priced systems, each priced system's waypoints; measureTravel over them
├── trade/cross-system-routes.test.tsx # Trip text with fuel, an unknown system's routes left out, This system only (chip writes routes.trip; the URL renders it)
├── overview/overview-screen.tsx     # OverviewScreen: agent, HQ link, credits, active contracts (or why they could not load), reset countdown; a failed agent shows its message and Retry
├── overview/credits-chart.tsx       # Credit samples in a ChartFrame with a text legend; the line (credits-plot) loads lazily
├── overview/credits-plot.tsx        # TanStack Charts line of the samples (lazy chunk: only *-plot modules import @tanstack/charts)
├── overview/use-record-credits.ts   # One credit sample per agent fetch (keyed on dataUpdatedAt)
├── overview/overview-screen.test.tsx # Overview against fixtures
├── fleet/fleet-screen.tsx           # FleetScreen: every ship (all pages) in a DataTable (URL key `fleet`) with search and role/status/system/capability facets; rows link to the ship
├── fleet/fleet-filters.ts           # FLEET_FACETS (role, status, system, capability), fleetSearch, shipHref
├── fleet/all-ships-query.ts         # allShipsQuery(): GET /my/ships across every page, keyed under getMyShips
├── ui/data-table.tsx                # DataTable: search box, facet chips with counts, active filters + "n of total", sortable headers (sm+) / SortControl (phones), 20-row pages; state in the URL under `urlKey` (else in memory)
├── ui/data-table.test.tsx           # Search, facet counts and multi-select, clear all, header sort, paging and its reset, URL round trip, bad URL values
├── ui/table-grid.tsx                # The <table>: header sort buttons with aria-sort, phone card rows, row links
├── ui/table-columns.ts              # Facet type; hidden search/facet columns (filterColumns), facetValues, sortableColumnIds
├── ui/table-url-state.ts            # readTableState (defensive parse of `<key>.q/.sort/.page/.<facet>`) and the patches that write them (every change but paging returns to page 1)
├── ui/table-url-state.test.ts       # Parse, ignore and drop; patch shapes
├── ui/use-table-url-state.ts        # useTableUrlState: a table's state from SearchContext (with urlKey) or memory; typing replaces, other changes push
├── ui/use-facets.ts                 # useFacets: chosen values the data has, column filters, chip options with faceted counts
├── ui/search-box.tsx                # SearchBox: debounced (200ms) commit, keys typed while it lands kept, Back / Clear all replace the text; Clear search
├── ui/search-box.test.tsx           # Debounce, a key typed mid-commit, an outside change (fake timers)
├── ui/facet-chips.tsx               # FacetChips: a fieldset of toggle chips "VALUE count" (44px on coarse pointers, wrapping)
├── ui/facet-filters.tsx             # FacetFilters: the facets as chip groups from 640px; below, one "Filters · n" button opening a sheet of them with "Show N <name>"
├── ui/active-filters.tsx            # ActiveFilters: "n of total" (<output>, polite), Remove chips, Clear all
├── ui/table-pager.tsx               # TablePager: Previous / "Page n of m" / Next
├── ui/sort-control.tsx              # SortControl: the phones' sort select and direction button
├── ui/table-features.ts             # DataTable's table features (sorting, filtering, global filter, faceting, visibility, pagination), StColumn, columnHelper()
├── ui/plot-slot.tsx                 # PlotSlot: a lazy chart's box at its aspect ratio while loading, "Chart unavailable" there if it fails (error boundary)
├── ui/plot-slot.test.tsx            # Loading then the chart; a rejected chunk shows "Chart unavailable" and the rest stays
├── ui/chart-imports.test.ts         # Only *-plot modules import or re-export @tanstack/charts, and only through import()
├── ui/series-colors.ts              # SERIES_COLORS: the categorical palette's CSS variables, fixed order
├── ui/fetch-all-pages.ts            # fetchAllPages(fetchPage): page from 1, limit 20, concatenated until meta.total
├── ui/public-query.ts               # publicQuery(generated *Options()): queryFn ?? skipToken, silent, for public (non-/my) queries; SILENT, STATIC_STALE_MS (1h, waypoints)
├── ui/not-found.ts                  # isNotFound (HTTP 404) and retryUnlessNotFound: a 404 is an answer, not retried
├── ui/use-all-pages.ts              # useAllPages(fetchPage, key, staleTime?): fetchAllPages as one silent query (public lists; /my/* use myQuery)
├── ui/use-all-pages.test.tsx        # Pages fetched in order and concatenated
├── system/system-screen.tsx         # SystemScreen({ systemSymbol }): map (every waypoint, unfiltered), waypoints table (URL key `wp`) with search and type/trait facets on the client, ships here
├── system/system-map.tsx            # Map frame and HTML legend; the scatter (system-map-plot) loads lazily; a mark click opens the waypoint
├── system/system-map-plot.tsx       # TanStack Charts scatter of waypoints by type group, your ships as rings (lazy chunk)
├── system/system-map.test.tsx       # A mark click navigates to its waypoint
├── system/map-points.ts             # MAP_GROUPS (fixed colour order, 8 incl. Other), waypointSeries, shipPoints, shipsAt
├── system/waypoint-filters.ts       # waypointFacets (type, trait with trait names), waypointSearch, WaypointRow
├── system/waypoint-screen.tsx       # WaypointScreen({ systemSymbol, waypointSymbol }): type, traits, who charted it (ChartedBy); JumpGatePanel (JUMP_GATE), ConstructionPanel (isUnderConstruction), MarketPanel (MARKETPLACE), ShipyardPanel (SHIPYARD)
├── system/jump-gate-panel.tsx       # JumpGatePanel: the gate's connections (public, 1h stale), each its system's link "through <gate>", recorded as known systems (gate); "Connections unavailable" on failure
├── system/construction-panel.tsx    # ConstructionPanel: "n of m materials delivered", each material delivered/required with a Meter (public, default stale: players deliver)
├── system/jump-gate.test.tsx        # Connections linked and known via a gate; an unfinished gate's materials and total; none when finished; connections failing
├── system/charted-by.tsx            # ChartedBy: "Charted by <charter> on <local date and time>": an agent as a link, a faction (the game's own charts; every FactionSymbol, checked against the generated type) as plain text
├── system/charted-by.test.tsx       # A faction-charted waypoint names the faction, no agent link
├── system/market-panel.tsx          # Goods table (URL key `goods`), credits, docked-ship picker, spread chart
├── system/market-filters.ts         # MARKET_FACETS (supply, trade type), goodSearch
├── system/market-actions.tsx        # Per-good Buy (free hold) / Sell (the ship's stack), each clamped to the trade volume, and that good's last trade failure; handlers via MarketHandlersContext
├── system/trade-units.ts            # tradeUnits(ship, good): Buy/Sell units, each at most the good's trade volume
├── system/market-handlers.ts        # Trade, MarketHandlersContext + useMarketHandlers (the goods table's cells reach the trading ship; throws outside a provider)
├── system/use-market-trade.ts       # purchaseCargo/sellCargo through useShipMutation; market refetched after a trade; failures kept per ship and good (errorFor) until that good's next success
├── system/spread-chart.tsx          # sellPrice - purchasePrice per good in a ChartFrame; the bars (spread-plot) load lazily
├── system/spread-plot.tsx           # TanStack Charts bars of the spreads (lazy chunk)
├── system/shipyard-panel.tsx        # Ship types and prices (prices only while a ship is here), Buy: writes the agent, refetches fleet and shipyard
├── system/system.test.tsx           # System paging (429 retried), client-side type chips and URL state, row links; market goods chips; market buy/sell, per-good trade errors, shipyard only for SHIPYARD, ship purchase
├── contracts/contracts-screen.tsx   # ContractsScreen: every contract (all pages) in a DataTable (URL key `contracts`) with search and status/type/faction facets (deadline: local date, sorted by the ISO value); rows link to the contract
├── time/format-deadline.ts          # formatDeadline(iso, { withTime?, timeZone? }): the local date (and time) via Intl, browser zone by default
├── time/format-age.ts               # formatAge(iso, now): "just now", then minutes, hours or days ago
├── time/use-now.ts                  # useNow(tickMs): the current time, refreshed every minute by default (ages)
├── time/format-duration.ts          # formatDuration(seconds): "46s", "1m 40s", "2m", "1h 1m"
├── time/format-duration.test.ts     # Each unit
├── time/format-time-left.ts         # formatTimeLeft(iso, now): "under a minute left", minutes, hours and minutes; "expired"
├── time/format-time-left.test.ts    # Each unit; a time already past
├── time/format-age.test.ts          # Each unit's boundary; a future time
├── time/format-deadline.test.ts     # Local date, not UTC; time on request
├── contracts/contract-screen.tsx    # ContractScreen({ contractId }): terms (deadline in local date and time), Accept, Fulfil (once all goods are delivered)
├── contracts/delivery-terms.tsx     # One core-ui Meter per good: unitsFulfilled/unitsRequired
├── contracts/deliver-actions.tsx    # Per good, a Deliver button per ship docked at the destination holding the good
├── contracts/all-contracts-query.ts # allContractsQuery(): GET /my/contracts across every page, keyed under getContracts
├── contracts/contract-labels.ts     # contractStatus (open/accepted/fulfilled), STATUS_LABELS, allDelivered
├── contracts/use-contract-mutation.ts # useContractMutation: writes the returned contract into its caches, agent into /my/agent, cargo into the ship; apiErrorMessage on failure
├── contracts/contracts.test.tsx     # Contracts list, accept, deliver picker and clamp, deliver/fulfil cache writes and failures against fixtures
├── fleet/ship-screen.tsx            # ShipScreen({ shipSymbol }): nav panel, actions, fuel/cargo meters, cargo table; arrival refetches the ship (useArrivalRefetch)
├── fleet/use-arrival-refetch.ts     # useArrivalRefetch: on arrival refetch the ship and fleet; still in transit (client clock ahead) → once more after 2s, no more; nothing armed after unmount
├── fleet/use-arrival-refetch.test.tsx # No retry armed after unmount; a second arrival replaces the pending retry
├── fleet/nav-panel.tsx              # Status, location, flight mode, arrival countdown while in transit
├── fleet/ship-meters.tsx            # Fuel and cargo as core-ui Meters with current/capacity
├── fleet/cargo-table.tsx            # The ship's hold in a DataTable; the docked waypoint's market (Market panel's key; a 404 is "No market here", not retried; other errors "Market unavailable"); sell/jettison mutations, failure shown above it
├── fleet/cargo-actions.tsx          # Per-row Sell (units from cargoSale, or why not) and confirmed Jettison; handlers via CargoHandlersContext
├── fleet/cargo-sale.ts              # cargoSale(ship, item, docked market): units to sell (clamped by tradeUnits) or the reason it can't
├── fleet/cargo-handlers.ts          # CargoHandlersContext + useCargoHandlers (the cargo table's cells reach the ship's state; throws outside a provider)
├── fleet/ship-actions.tsx           # Orbit/Dock/Navigate/Refuel, enabled by nav status; ChartAction for every ship; Survey (with a surveyor; saves the returned surveys), ExtractAction (with a mining laser), SiphonAction (with a gas siphon) and RefineAction (with a refinery), each with the cooldown countdown, disabled with actionBlock's reason
├── fleet/chart-action.tsx           # ChartAction: reads the waypoint the ship is at (public, 1h stale), Chart enabled by chartBlock, "Charted <waypoint>" in an <output>; the response's waypoint written to its caches by useShipMutation
├── fleet/chart-block.ts             # isUncharted (the UNCHARTED trait), chartBlock(ship, waypoint, failed): In transit, Loading the waypoint, Waypoint unavailable, Already charted
├── fleet/chart-block.test.ts        # Uncharted by trait; each reason
├── fleet/chart.test.tsx             # Chart updates the waypoint screen's traits and Charted by without a refetch, and the system's waypoint list in place; disabled at a charted waypoint; a refusal inline
├── fleet/extract-action.tsx         # ExtractAction: "Extract with" picker of this waypoint's surveys (default from defaultSurvey, or No survey), Extract (with the survey, or plain), the yield in an <output>; a survey the server calls expired or exhausted (4221/4224) is forgotten
├── fleet/siphon-action.tsx          # SiphonAction: Siphon (hold and cooldown from the response), the yield in an <output>
├── fleet/siphon.test.tsx            # Siphon at the gas giant: yield, cooldown, hold; the server's refusal inline; Not at a gas giant; no Siphon without a siphon
├── fleet/refine-action.tsx          # RefineAction: "Refine into" picker of the refinery's products, each with the hold's units of its input (default: the most held), a note that the API doesn't publish consumption, Refine, the consumed and produced in an <output>
├── fleet/refine-inputs.ts           # REFINE_INPUTS (each product's input good, from the trade goods' names: the API publishes neither inputs nor amounts), heldInput(ship, product)
├── fleet/refine-inputs.test.ts      # Inputs; units held, zero when none
├── fleet/refine.test.tsx            # Products with held ore and the note; Refine posts the default product, announces the result, hold and cooldown; a refusal inline; fuel refinery; no refinery, no Refine
├── fleet/ship-capabilities.ts       # shipCapabilities (survey, extract, siphon, refine from mounts and modules, typed by the generated symbols), refineProducts, CAPABILITY_LABELS, actionBlock(ship, action, coolingDown): In transit, Not in orbit, Not at an asteroid / a gas giant (the nav's waypoint type), Cooling down, Hold full
├── fleet/ship-capabilities.test.ts  # Each mount and module, every tier; each reason in order
├── fleet/action-button.tsx          # A ship action button with its reason (aria-describedby) and its error inline
├── fleet/navigate-dialog.tsx        # Dialog: the flight mode (FlightModeSelect) and a waypoint in the ship's system, each with its estimated fuel and time (destinationItems), navigate; `label` (trigger text) and `preset` (a waypoint chosen each time it opens); at a jump gate, also JumpSection; with a warp drive, WarpSection
├── fleet/jump-block.ts              # atJumpGate (the ship's waypoint is a JUMP_GATE); jumpBlock: why it can't jump now (In transit, Orbit first, Cooling down) or undefined
├── fleet/jump-block.test.ts         # Gate detection and each reason
├── fleet/jump-section.tsx           # JumpSection: the gate's connections (public, 1h stale; recorded as known systems, gate) as "<system> through <gate>", Jump through useShipMutation, disabled with jumpBlock's reason
├── fleet/jump.test.tsx              # Jump offered only at a gate, its connections listed, the jump posted and the ship in its new system (known), Cooling down
├── fleet/warp-items.ts              # canWarp (a warp drive fitted); warpItems: each loaded known system but the ship's own, with warpEstimate fuel and time from it, or Not enough fuel (disabled)
├── fleet/warp-items.test.ts         # Warp drive detection, estimates, out-of-range systems, nothing before the ship's system loads
├── fleet/warp-section.tsx           # WarpSection: "Warp to" (known systems, each loaded with useSystems; warpItems; "No known systems" once none is loading) then "Arrive at" (that system's waypoints), Warp through useShipMutation, disabled with Not enough fuel when the chosen system goes out of range
├── fleet/warp.test.tsx              # Warp offered only with a warp drive, estimates, Not enough fuel, the warp posted and the ship's nav and fuel from the response
├── fleet/destination-items.ts       # destinationItems(waypoints, ship): every other waypoint with "~N fuel · ~time (est.)" from the ship's waypoint in its flight mode, or disabled "Not enough fuel (~N)"; "no fuel" for a ship with no tank
├── fleet/destination-items.test.ts  # Own waypoint left out, a probe, origin from the route when unlisted
├── fleet/travel-estimate.ts         # FLIGHT_MODES (multiplier and fuel per mode, one block, source noted: CRUISE checked against fixtures/navigate.json, the others community constants), travelDistance, navigateEstimate (rounded distance, at least 1; round(distance × multiplier / speed + 15) s; throws when not finite), travelFuel (a navigate's or warp's fuel in a mode), canAfford, warpEstimate (navigate's fuel, warp time multipliers: CRUISE 50, BURN 25, DRIFT 300, STEALTH 50, community constants, unverified)
├── fleet/travel-estimate.test.ts    # The recorded flight (44 fuel, 46 s), each mode worked by hand, zero distance, affordability
├── fleet/travel-estimate.properties.test.ts # fast-check: finite, at least 1 fuel and 15 s, never less for a longer trip; a zero engine speed throws
├── fleet/navigate-estimates.test.tsx # The dialog's estimate per waypoint, a flight-mode change in the dialog updating them, Not enough fuel disabled; a chosen waypoint turned unaffordable disables Go with the reason
├── fleet/flight-mode-select.tsx     # Flight mode Select (patchShipNav)
├── fleet/system-waypoints-query.ts  # systemWaypointsKey / fetchWaypointsPage; every waypoint of a system (System screen, navigate picker)
├── fleet/use-ship-mutation.ts       # useShipMutation: writes returned nav/fuel/cargo/cooldown into the ship cache and its fleet-list entry, agent into /my/agent, a returned waypoint (Chart) into getWaypoint and its entry in the system's waypoint list; apiErrorMessage on failure, cleared on a status change or another success
├── fleet/use-ship-mutation.test.tsx # Cache writes without refetch; failure leaves the cache
├── fleet/free-cargo.ts              # freeCargo(ship): units the hold can still take
├── fleet/ship-labels.ts             # Status labels, amountOf ("current/capacity")
├── fleet/waypoint-link.tsx          # StLink to a waypoint by system and waypoint symbol (optional className)
├── fleet/fleet-screen.test.tsx      # Fleet pages, status and capability chips and URL state, search, row links against fixtures
├── fleet/ship-screen.test.tsx       # Ship details and actions (arrival refetch and its one retry, extract cooldown, Extract hidden without a laser and its reasons, inline errors, cargo sell clamp) against fixtures
├── test/render-st.tsx               # renderSt(ui, fetch, { search, onSearch }): fresh QueryClient + provider, the URL search kept in memory (onSearch sees each change)
├── test/setup.ts                   # vitest setup file: DOM cleanup and an empty session store, price book, survey store and known systems after every test
├── test/fixture-fetch.ts            # fixtureFetch(...scenarios) serves recorded API responses (last match wins); loadFixture(name) reads fixtures/<name>.json
├── test/fixture-fetch.test.ts       # fixtureFetch behavior
├── test/ship-fixtures.ts            # recordedShip / recordedShips (typed fixture data), shipFixture, withStatus, atAsteroid (in orbit at BE5F, the engineered asteroid), atGasGiant (in orbit at C40, the gas giant), atGate (in orbit at I58, the jump gate), withModule (one more module, e.g. a refinery), holding (only that good in the hold)
├── test/spy-fetch.ts                # spyFetch(fetch): counts requests by method and path
├── test/post-bodies.ts              # postBodies(fetch): records each POST's JSON body (undefined when sent without one)
├── test/survey-fixtures.ts          # SURVEY_AGENT, SURVEY_NOW (the survey fixture's time), fixtureSurveys()
├── test/waypoint-fixtures.ts        # recordedWaypoint(fixture = waypoint: the first entry's waypoint), waypointFixture, syntheticWaypoints(system, n), waypointPages (paged list fixture)
└── styles.css                       # Tailwind @source for the package (exported as ./styles.css)
```
