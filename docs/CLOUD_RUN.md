# Deploy from your browser

Nothing needs to be installed on your Windows laptop. Use the Google Cloud Shell terminal in your browser.

## Try it immediately

1. Extract the downloaded delivery ZIP.
2. Double-click **`OPEN-DEMO.html`** in its top-level folder.
3. Open the command center and start the mission. All core simulation, routing, inventory, fleet, requests, agents and animations run in your browser.

This standalone file needs no Node, Python, pip, API key or local server. It uses a local briefing. Real weather and Gemini API calls are disabled in the standalone build; they become available through the deployed server. The editable source is the adjacent **`rescue-swarm/`** subfolder. Upload that source folder to GitHub, not the standalone HTML.

## 1. Check your event project first

Use the Google Cloud project or credits provided by the organizers when available. The standard Cloud Run deployment path requires a billing-enabled project. Cloud Run's free allowances are usage limits, **not a guarantee of a zero bill**; builds, stored container images, and network traffic have their own pricing. The app itself needs no paid API. ([Cloud Run setup](https://docs.cloud.google.com/run/docs/setup), [pricing](https://cloud.google.com/run/pricing), [Cloud Build](https://cloud.google.com/build/pricing), [Artifact Registry](https://cloud.google.com/artifact-registry/pricing))

If you must spend absolutely ₹0 and have no approved event project or usable credits, obtain that from the organizers before deploying. The source project and browser-local simulation are still usable independently.

## 2. Get the source into Cloud Shell

1. Extract the ZIP on Windows and upload the **contents of `rescue-swarm`** to your public GitHub repository. Keep one branch: `main`. Include the dotfiles supplied in the ZIP. Do not upload `node_modules`, `dist`, `.env`, or the ZIP itself.
2. Open [Google Cloud Console](https://console.cloud.google.com/), select your project, and click **Activate Cloud Shell** (`>_`, top right).
3. Replace `YOUR_GITHUB_NAME` and clone your repository:

```bash
git clone https://github.com/YOUR_GITHUB_NAME/rescue-swarm.git
cd rescue-swarm
```

**Alternative without GitHub:** Use Cloud Shell's menu → Upload and upload the delivery ZIP. Extract it, then enter its `rescue-swarm` source subfolder:

```bash
unzip rescue-swarm.zip
cd rescue-swarm
```

Use the actual uploaded ZIP filename if it differs. If your extraction tool adds an extra enclosing folder, enter that folder first. Run `ls` and check that `package.json` and `Dockerfile` are in your current directory. The standalone `OPEN-DEMO.html` is a convenient preview, not the Cloud Run source root.

## 3. Preview before deploying (optional)

For the full server preview, run these commands in **Cloud Shell**, from the source folder:

```bash
npm ci
npm run build
npm start
```

Use Cloud Shell **Web preview → Preview on port 8080**. Press `Ctrl+C` when finished. This uses Node in Cloud Shell, not Python or pip on your laptop.

For optional environment-file development, copy `.env.example` to `.env` in your development environment and run `node --env-file=.env server/index.mjs` after building. The normal `npm start` reads environment variables set by Cloud Run; it does not read `.env` automatically. Keep `.env` private.

## 4. Deploy

Replace `YOUR_PROJECT_ID` with the selected project ID (not its display name):

```bash
bash scripts/deploy-cloud-run.sh YOUR_PROJECT_ID
```

The script uses the included Dockerfile, makes the demo URL public, disables Gemini, and sets minimum instances to zero, maximum instances to one, one CPU, and 512 MiB RAM. It enables the Cloud Run, Cloud Build, and Artifact Registry APIs. If your event account has a region restriction, supply its allowed region as the second argument:

```bash
bash scripts/deploy-cloud-run.sh YOUR_PROJECT_ID asia-south1
```

The script prints the service URL after success. Open it in an incognito window to confirm that judges can access it. Google documents source deployment and these CLI flags in [Deploy from source](https://docs.cloud.google.com/run/docs/deploying-source-code) and [`gcloud run deploy`](https://docs.cloud.google.com/sdk/gcloud/reference/run/deploy).

## 5. Optional Gemini briefing

All routing, agent collaboration, allocation, tracking and local briefings work without this.

1. Check [Google AI Studio](https://aistudio.google.com/) and [current Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing). `gemini-2.5-flash-lite` is the configured default; account availability and quotas can change. Free-tier requests may be used to improve Google's products: send demo data only.
2. In Cloud Run → your service → **Edit & deploy new revision**, add `ENABLE_GEMINI=true` and `GEMINI_MODEL=gemini-2.5-flash-lite`.
3. Store your key in Google Secret Manager and reference that secret as `GEMINI_API_KEY`; grant secret access only to the service identity. Follow Google's [Cloud Run secrets guide](https://docs.cloud.google.com/run/docs/configuring/services/secrets). Check Secret Manager's applicable free allowance too.
4. Deploy the revision. Click **Generate briefing** in the app.

Never put the key in frontend code, a `VITE_*` variable, `.env` committed to GitHub, or a screenshot. Gemini explains a sanitized summary; it does not control routes or resources. The server caps concurrent AI requests and allows at most 60 model calls/hour per instance. This is a best-effort demo limit, not a billing cap or persistent quota. Missing credentials, quota errors and provider failures fall back to a local briefing.

## Troubleshooting

| Problem | Action |
| --- | --- |
| Billing disabled / insufficient credits | Ask the event organizer for the approved project or credits. |
| Permission denied while enabling APIs or building | Ask the project owner to grant the documented source-deployment permissions. Do not change unrelated permissions. |
| Public access forbidden by organization policy | Ask the organizer for a project that permits the required public demo URL. |
| App says build missing | Run `npm ci` and `npm run build` before local `npm start`. The Docker build already does this. |
| Weather unavailable | Continue the simulation. The live context API has no uptime guarantee. |
| API briefing says local | This is expected with Gemini disabled, unavailable or rate-limited. |

## Cost controls and state

- Minimum instances zero permits scaling to zero; a low maximum reduces exposure but **does not cap spend**. Budget alerts notify you; they do not automatically stop charges.
- Stop unnecessary deployments and remove unused container images after the event. Delete the demo service only after judging is complete and you no longer need its URL.
- Each browser owns its demo state. Cloud Run stores no incident database, user accounts, secrets or simulation state on disk. Requests and fleet movement are simulated while that browser tab runs; this is not an always-on emergency service.
- Open-Meteo supplies optional model-based weather context. Its free API is intended for noncommercial use with usage limits and attribution; see [Open-Meteo pricing](https://open-meteo.com/en/pricing) and [API documentation](https://open-meteo.com/en/docs). The backend caches successful weather requests for 15 minutes and limits retries after failures. Weather alone never proves a road is safe.
