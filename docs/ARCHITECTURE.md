# Architecture

RESCUE SWARM is a browser-driven emergency logistics simulation with an optional Node integration server. The deterministic core remains usable in the standalone HTML without network calls.

## System boundaries

```mermaid
flowchart TD
    Operator["Operator controls"] --> UI["React command center"]
    UI --> Engine["Deterministic agent engine"]
    Engine --> UI
    Engine --> Snapshot["Validated browser snapshot"]
    Snapshot --> Engine
    UI --> API["Node integration API"]
    API --> Gemini["Optional Gemini explanation"]
    Gemini --> API
    API --> Weather["Opt-in weather context"]
    Weather --> API
    API --> UI
```

The `Engine → UI` path supplies map positions, stock, shipments, metrics and activity. Optional server results are presentation data: neither Gemini nor live weather writes to the coordination engine. In a standalone build, API calls are disabled entirely.

## Application layers

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Presentation | React, TypeScript, Motion, Lenis | Responsive UI, scroll treatment, interaction and feedback |
| Visuals | Canvas globe and SVG road network | Local graphics, pan/zoom, layers, moving simulated vehicles |
| Domain | `src/core/engine.ts` | Pure reducer, specialized agents, allocation and route planning |
| Scenario | `src/core/seed.ts` | Fictional Hyderabad graph, suppliers, vehicles and relief requests |
| Persistence | `src/core/useSimulation.ts` | Validate and restore snapshots; tick only when visible and running |
| Integration | `server/index.mjs` | Static site, health/config, briefings and cached weather |
| Delivery | Dockerfile and Cloud Run | Build once; run the Node server using the supplied port |

The seeded graph contains 20 nodes and 35 undirected road links, four supply hubs, five vehicles and four initial requests. Locations and distances are hand-authored approximations. No external map tiles or routing service is required.

## Shared state and collaboration

`SimulationState` contains the simulation clock, road graph, suppliers, requests, vehicles, shipments, weather and agent events. Every action creates a structured clone before modifying state, so a prior snapshot is not mutated. Stable IDs link each shipment to one request, supplier and vehicle.

| Agent | Implementation responsibility |
| --- | --- |
| NEXUS / coordinator | Sort requests by critical → high → standard, then creation time. Ask the other agents for feasible assignments. |
| SENTINEL / weather | Apply fictional hazard changes and notify routing through the shared state and event stream. |
| CACHE / inventory | Offer only unreserved stock and record reservations as an assignment is committed. |
| PATHFINDER / routing | Plan vehicle → supplier → destination paths and recalculate remaining paths. |
| VECTOR / fleet | Compare available vehicles and supplies, respecting kilogram capacity and one active shipment per vehicle. |
| RELAY / dispatch | Create shipments, confirm pickups, advance along roads, complete deliveries and release vehicles. |

These are in-process rule-based functions, not separate services or independent model conversations. Collaboration is observable through causal state changes and attributed events. There is no claim that the prototype runs a production distributed swarm.

## Allocation and inventory accounting

1. The coordinator selects unmet quantities in priority order.
2. Inventory identifies hubs with available stock.
3. Fleet considers available vehicles, capacity and reachable pickup/delivery paths.
4. A candidate's quantity is the minimum of unmet demand, available stock and capacity divided by the item's weight.
5. Committing the assignment simultaneously subtracts available stock, adds reserved stock, increments request allocation and assigns the vehicle.
6. Pickup removes the supplier reservation and places the quantity in transit. Delivery increases the request's delivered count, reduces its allocated count and frees the vehicle.

Water, food, medical and shelter units have explicit modeled weights of 1, 2, 1.5 and 4 kg respectively. Large requests can be split across vehicles or trips. Allocation is a deterministic greedy heuristic, not a globally optimal supply-chain solver.

The bookkeeping keeps available stock, reservations, carried quantities and delivered quantities distinct. Restocking explicitly increases supply. A breakdown before pickup releases its reservation for reassignment; after pickup, cargo stays with the unavailable vehicle until disruptions are cleared. It is never duplicated into a replacement vehicle.

## Routing and movement

PATHFINDER uses Dijkstra on the undirected graph. For an edge with modeled distance `km` and risk `risk`, the search cost is:

```text
cost = km × (1 + 3 × max(0, risk))
```

Blocked edges, nonpositive/invalid distances and edges with risk at least `0.85` are excluded before searching. A route may be longer in kilometers when its modeled risk is lower. ETA uses a separate demonstration travel-time model:

```text
edge minutes = km × 2 × (1 + 0.5 × risk)
```

These are simulation scores and estimates, not validated real-world travel times or a safety guarantee. Actual route safety would need authoritative closure information and operational verification.

Each shipment tracks its route, current node index, fractional edge progress, pickup state and ETA. Replanning preserves progress on an in-progress edge when that edge is still traversable. If its current link becomes unusable, the simplified model returns to the last confirmed junction before replanning. It does not model stopping distance, a real detour along a flooded road, or physical vehicle recovery.

When no path exists, the shipment is held with an empty active route and no optimistic ETA. Reopening links or repairing vehicles triggers another plan. Future-edge flood injection deliberately targets an active path when possible, making the judging demonstration reproducible.

## Simulation clock and persistence

At 1×, one visible browser second advances half a simulated minute. The UI offers 1×, 2× and 4× playback. Pause stops ticks; hidden pages stop advancing until visible again. A restored mission always starts paused, and no server worker advances it while a browser is closed.

Snapshots use the versioned `rescue-swarm:mission:v1` localStorage key. Restoration checks schema, bounded values, seed identities, route validity, allocation totals, reservations and assignment links. Static names and geometry are restored from trusted seed data. Missing, obsolete or corrupt snapshots produce a fresh scenario.

Storage is per browser origin, without authentication or cross-tab/user synchronization. Simultaneous tabs can overwrite the same saved snapshot; use a single tab for a mission. The event log retains its latest 150 entries. Export contains the current state and retained log, not an unlimited historical audit archive.

## Optional APIs

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Application health and simulation mode |
| `GET /api/config` | Nonsecret integration availability |
| `POST /api/brief` | Local summary or optional Gemini explanation |
| `GET /api/weather` | Cached model-based weather context for Hyderabad |

Briefing input is capped at 16 KB, validated and restricted to known fields. The UI sends at most 30 prioritized requests and 30 recent shipments. Gemini requires explicit server opt-in; the default performs no model request. The model receives summary data only, has no tools, and cannot mutate the engine. Provider failures, rate limits or empty responses return a local explanation. Real model credentials are not used by the automated tests.

The weather endpoint calls a fixed Open-Meteo URL with no arbitrary destination parameter. Successful data is cached for 15 minutes, upstream failures have a retry delay, and recent cached responses are marked stale when needed. Connecting real weather is a user action; its output is separate from simulated conditions and never creates a road closure automatically. Provider terms and setup references are in the [Cloud Run guide](CLOUD_RUN.md).

The Node server has no production package dependencies. It enforces content types, body limits, same-origin briefing requests, response security headers and path checks. Missing asset paths return `404`; extensionless application routes use the SPA entry point. Per-instance request limits protect a demo but are not a shared durable abuse-control system or a guaranteed spending limit.

## Build and deployment

- **Development:** `npm run dev` launches API port 8787 and Vite with a same-origin `/api` proxy.
- **Production:** `npm run build` generates `dist`; `npm start` serves it on `PORT` or 8080.
- **Standalone:** `npm run build:demo` bundles scripts, CSS, fonts and the favicon into `standalone/index.html`, with API integrations disabled.
- **Cloud Run:** a multistage Node 22 Dockerfile builds the frontend and copies only `dist` and `server` into the runtime image. The service listens on `0.0.0.0:$PORT` as a nonroot user.
- **CI:** the GitHub workflow on `main` tests and builds, then uploads `dist`. It does not deploy.

Deployment files are prepared; a Cloud Run account deployment and a successful live Gemini call are not implied by the source or mocked integration tests. Hosting, building and image storage have separate allowances; see [deployment and costs](CLOUD_RUN.md).

## Validation scope and production next steps

The 31-test suite covers engine invariants, route closures, end-to-end delivery, request splitting, interruption recovery, pause behavior, persistence corruption and HTTP/provider failure paths. TypeScript and the production build are also checked by `npm run check`. Automated provider cases use mock responses.

For operational deployment, add authenticated roles, a transactional shared database, durable workers, authoritative road/GPS/supplier integrations, reconciled telemetry, human approvals for real dispatches and measured route uncertainty. Those systems are outside this hackathon prototype's scope.
