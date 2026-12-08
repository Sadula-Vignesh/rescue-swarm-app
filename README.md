# RESCUE SWARM

**When everything stops. Relief moves.**

A working emergency logistics simulation for **PromptWars × NIAT KKH — PS 02: Autonomous Emergency Response & Supply Chain Logistics Swarm**.

Coordinate relief requests, supplier stock, vehicle capacity and a changing road network through six specialized software agents. Inject a flood, watch a route change, and follow the supplies through to delivery.

**This is a hackathon prototype with fictional logistics data. It does not place real orders, track real vehicles or provide operational emergency navigation.**

## Try it first — no installation

1. Extract the delivery ZIP.
2. Double-click **`OPEN-DEMO.html`** in the top-level folder.
3. Click **Run the simulation** or **Launch console → Start mission**.
4. Choose **Inject scenario → Flood a route** while deliveries are active.
5. Inspect the changed route, agent activity, inventory and delivery ledger.

The standalone file includes the complete UI, coordination engine, fonts and animations. No Python, Node installation, API key or local server is needed to try it. It uses local briefings and disables network APIs. Browser storage availability for local files varies; the app displays a warning if persistence is unavailable.

The adjacent **`rescue-swarm/`** folder contains the editable source. Upload that folder's contents to GitHub and deploy it to Cloud Run. Keep the standalone preview out of the source repository.

## What works

| Feature | Included behavior | External service needed? |
| --- | --- | --- |
| Cinematic landing | Animated orbital globe, scroll-linked reveals, magnetic CTA, responsive layout | No |
| Smooth scrolling | Lenis scroll treatment with reduced-motion support | No |
| Interactive network | Pan, zoom, map layers, request selection and road closure controls | No map tiles or map keys |
| Relief requests | Create, search and filter water, food, medical and shelter requests | No |
| Supplier inventory | Reserve stock, collect supplies and add simulated restocks | No |
| Fleet coordination | Capacity checks, exclusive assignments, pickup and delivery states | No |
| Adaptive routing | Risk-weighted Dijkstra; blocked/high-risk edges excluded; hold when unreachable | No |
| Scenario lab | Flood, vehicle breakdown, demand surge and disruption clearing | No |
| Agent activity | Timestamped decisions from all six agents, with filtering | No |
| Mission controls | Pause/resume, 1×/2×/4× speed, reset and JSON report export | No |
| Persistence | Validated browser-local snapshots, restored in a paused state | No |
| Mission briefing | Local summary; optional Gemini explanation through the server | Gemini is optional |
| Real weather context | Opt-in Hyderabad weather, cached by the server | Open-Meteo, no key |
| Deployment | Node server, Dockerfile, Cloud Shell deployment script and CI | Google Cloud Run |

## The six agents

| Name | Role | Responsibility |
| --- | --- | --- |
| **NEXUS** | Coordinator | Prioritizes requests and reconciles available resources. |
| **SENTINEL** | Hazard intelligence | Broadcasts simulated weather and road disruptions. |
| **CACHE** | Supply intelligence | Finds available inventory and reserves exact quantities. |
| **PATHFINDER** | Route planning | Finds usable paths and replans after network changes. |
| **VECTOR** | Fleet coordination | Matches vehicle capacity and prevents conflicting assignments. |
| **RELAY** | Delivery monitoring | Tracks pickup, movement and arrival; releases completed vehicles. |

These are collaborating **rule-based agents implemented as explicit functions**, sharing a deterministic state machine. They are not six independent LLMs. Optional Gemini explains a snapshot of their results; it cannot override inventory, capacity or route constraints. See [architecture](docs/ARCHITECTURE.md).

## Map and keyboard controls

- Drag an empty part of the map to pan; use **+ / −** to zoom and **Reset map view** to recenter.
- Use **Map layers** to show or hide suppliers, vehicles and hazard zones.
- Select a request marker, or use **Locate** in the requests list, to inspect its deliveries.
- Enable **Edit road closures**, then select a road to block or reopen it. Choose **Done** afterward.
- Use **Tab / Shift+Tab** to move between controls. Press **Enter** or **Space** on focused map requests or road controls to activate them. **Escape** closes a dialog.
- A **Skip to command center** link appears on keyboard focus. The interface respects the system's reduced-motion preference.

The map is an original SVG schematic, with modeled locations and distances. Its scale, routes and moving markers are for demonstration rather than navigation.

## Develop in the cloud

Use **Google Cloud Shell** or another Node-capable cloud environment if your Windows installation is unreliable. Python and pip are never required. The project uses Node **22 or newer**.

From the source folder:

```bash
npm ci
npm run dev
```

`npm run dev` starts **both** Vite (normally port `5173`) and the API server on `8787`. Vite proxies `/api` to the backend. Open Vite's printed URL or the cloud environment's forwarded preview port. Stop both processes with `Ctrl+C`.

### Production build and preview

```bash
npm run build
npm start
```

Open port **8080**. If you already ran `npm run check`, you can start directly because that command also builds the app. `PORT` can override the production port.

### Rebuild the standalone demo

```bash
npm run build:demo
```

The result is **`standalone/index.html`**, a self-contained browser demo. The delivery ZIP supplies a copy named `OPEN-DEMO.html`. The standalone build disables API integrations even when served over HTTP.

### Optional environment file

Copy `.env.example` to `.env`, set only the values you need, build the app, then run:

```bash
npm run start:env
```

Normal `npm start` reads process environment variables, as supplied by Cloud Run. It does not automatically read `.env`. Never commit a real `.env` or expose a key in `VITE_*` variables.

## Deploy to Google Cloud Run

1. Push the **source folder contents** to a public GitHub repository with only `main`.
2. Open Cloud Shell in your approved event project and clone the repository.
3. From the source root, run:

```bash
bash scripts/deploy-cloud-run.sh YOUR_PROJECT_ID
```

The supplied Dockerfile serves the built site and APIs on `0.0.0.0:$PORT`. The script configures scale-to-zero, a one-instance maximum and Gemini disabled. Open the resulting service URL in an incognito window before submission.

**Cloud Run is not guaranteed to cost ₹0.** Standard deployment needs a billing-enabled project, and build/image/network charges are separate. Use organizer-provided credits or an approved project. Full instructions and provider references: [Cloud Run guide](docs/CLOUD_RUN.md).

## Data and optional integrations

- **Simulated by default:** supplier stock, emergency requests, weather alerts, road closures and vehicle GPS. No background service keeps the simulation moving after the tab closes; progress pauses while it is hidden.
- **Real weather:** connect it explicitly in **Intelligence** after deployment. It is separate context from Open-Meteo and never changes simulated road safety automatically.
- **Gemini:** disabled by default. Requires a server-side key and `ENABLE_GEMINI=true`. Check your account's current free tier before enabling. Provider failures fall back to a local summary.
- **Storage:** each browser has its own mission in `localStorage`. There is no shared incident database, authentication or multi-user synchronization. Invalid saved states reset safely.
- **Export:** the JSON report contains the current simulation, metrics and retained activity log. The log retains the latest **150 events**.

## Verification and CI

```bash
npm run check
```

The suite contains **31 automated tests** covering allocation invariants, routing, flooding, no-route holds, breakdowns, restocking, delivery completion, snapshot validation, API contracts and server protections. TypeScript checking and the production build run afterward. Provider responses in integration tests are mocked; tests do not consume Gemini credits or prove that an account has been deployed.

The included GitHub Actions workflow runs the same checks on `main`, then saves the compiled `dist` folder as an artifact. It does not deploy or require API secrets. Cloud Run deployment and a real Gemini credential must still be configured in your own account.

## Project guide

| Location | Purpose |
| --- | --- |
| `src/App.tsx`, `src/styles/` | Landing experience and visual system |
| `src/components/` | Dashboard, schematic map, globe and shared controls |
| `src/core/engine.ts`, `seed.ts`, `types.ts` | Agent coordination, seeded scenario and domain model |
| `src/core/useSimulation.ts` | Persistence validation and browser simulation clock |
| `server/index.mjs` | Static server and optional API integrations |
| `tests/` | Engine, persistence and HTTP integration tests |
| `scripts/` | Development, standalone build and deployment helpers |
| `docs/` | Architecture, Cloud Run setup, judging demo and submission checklist |

## Design and stack

React · TypeScript · Vite · **Motion 15** · **Lenis 1.3** · Canvas/SVG · Lucide · Node 22 · Google Cloud Run. The map and globe are rendered locally; there are no paid map or animation dependencies. Fonts are bundled rather than fetched on each page load.

[Atlas Motion](https://atlasmotion.com/) informed the cinematic pacing, generous typography and industrial presentation. RESCUE SWARM has its own layout, graphics and implementation; no Atlas photos, videos, logos or source assets are included. Open-source packages and fonts retain their respective licenses.

**Next:** [Two-minute demo](docs/DEMO_SCRIPT.md) · [Submission checklist](docs/SUBMISSION.md) · [Architecture](docs/ARCHITECTURE.md)
