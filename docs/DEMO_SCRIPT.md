# A two-minute judging demo

Use a fresh or reset simulation so your results are reproducible. All names, stock, vehicle locations, requests and road statuses in the scenario are fictional. Roads are an abstract network, not turn-by-turn navigation.

**Practice without installing anything:** Extract the ZIP and double-click `OPEN-DEMO.html` beside the `rescue-swarm` source folder. The entire core demo runs locally in your browser. It uses local briefings; network APIs are disabled for `file://`. For the submission, demonstrate the public Cloud Run URL after deploying the source folder.

## 0:00 — The problem

“When a disaster changes the road network, relief inventory, vehicles and emergency requests need to be coordinated together. RESCUE SWARM demonstrates six collaborating agents handling that loop.”

Show the animated landing and open the command center. Mention the prototype's clearly labeled simulation mode.

## 0:20 — Allocate and dispatch

Start the simulation. Open the requests, supplies and fleet panels. Point out a critical medical request, its stock allocation, assigned vehicle and route.

“The coordinator prioritizes the queue. Inventory and fleet agents validate the stock and capacity. The routing agent excludes closed edges. The dispatch agent tracks the delivery.”

## 0:50 — Disrupt the route

Trigger **Flood** while deliveries are active. Observe the map closures, rerouting and decision feed.

“A changing hazard causes a new path calculation. If no unblocked path exists, the system holds the delivery instead of pretending that a safe route exists.”

## 1:15 — Follow the evidence

Select a shipment and show its route, status, ETA and reroute count. Show the agent activity feed. Increase simulation speed if needed; watch delivery completion and updated request/stock state.

## 1:35 — Explain and finish

Generate a briefing. If Gemini is disabled, identify the output accurately as the local briefing. If it is enabled and succeeds, explain that it summarizes the state; deterministic checks still control allocations and route closures.

Once deployed: “This runs on Cloud Run, with a zero-key core demo. The next production step is verified road and supplier feeds, authenticated operators and a shared persistent incident database.”

During offline practice, say “This is the standalone browser demo; the same source is prepared for Cloud Run.”

## Useful optional demonstrations

- Create your own relief request with a different priority and quantity.
- Restock a supplier and watch a waiting request become allocatable.
- Trigger a vehicle breakdown, then restore conditions.
- Toggle a road closure and inspect the recalculated path.
- Refresh the page to demonstrate browser-local persistence.

## Be precise with judges

- These are collaborating **rule-based software agents**. Optional Gemini adds natural-language explanation, not six autonomous LLMs.
- The browser runs the simulation; there is no background real-world fleet monitoring.
- Optional live weather is contextual model output. It does not validate emergency conditions or supply routes.
- Free libraries and an API-free demo do not mean unlimited free Cloud Run hosting.
