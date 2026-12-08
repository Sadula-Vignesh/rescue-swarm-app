# Delivery verification

Verified on 8 December 2026. These results describe this supplied prototype, not a deployed emergency service.

## Automated checks

`npm run check` passes **31 tests**, TypeScript checking and the production Vite build.

| Area | Tests | Coverage |
| --- | ---: | --- |
| Coordination engine | 14 | Stock conservation, vehicle capacity and exclusive assignment, route selection, flood rerouting, unreachable routes, breakdown handling, restocking and completed deliveries. |
| Saved browser state | 6 | Valid restoration, invalid snapshots, reference consistency, reservation consistency and paused recovery. |
| Node server | 11 | API contracts, local briefing, optional provider behavior, validation, request limits, static responses and server protections. |

External provider responses in the automated server suite are mocked. These tests do not use an account's Gemini quota.

## Browser checks

- Desktop landing page, animated globe, section navigation, agent tabs and dashboard rendered and inspected in Chrome.
- Layout inspected in a 390-pixel-wide mobile frame; no horizontal page overflow observed.
- Started and paused a mission, changed speed, and injected a flood. The event log reported a route recalculation and updated vehicle guidance.
- Created an additional critical medical request and checked that it appeared in the request list and activity log.
- Reloaded a saved mission; it restored in a paused state.
- Opened the standalone build, reset the mission and ran it at 4×. All four original requests completed, with **570 units delivered** and zero open requests.
- Generated an offline briefing from the current state without an API key.

The single-file build was exercised through the development preview as a self-contained HTML document with its API integrations explicitly disabled. It was not tested on the recipient's Windows installation. Scripts, styles, fonts and the favicon are embedded; it is intended to open directly in a modern browser.

## Server and packaging checks

- The production Node server served the compiled page and returned successful health, configuration and local-briefing responses in a direct HTTP smoke check.
- The managed browser preview could not reach its separate development API process; local fallback behavior was verified there. Production API behavior was checked separately through HTTP and the automated suite.
- Both production and standalone builds completed. The ZIP excludes dependencies, generated build directories, preview fixtures and credentials.

## Still account-dependent

Google Cloud deployment, Docker image execution in Cloud Run, a live Gemini key and the live Open-Meteo response were **not** verified in the user's account. The Dockerfile, server and deployment instructions are included. The app remains fully usable as a local simulation without these integrations.
