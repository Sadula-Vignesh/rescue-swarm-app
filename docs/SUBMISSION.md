# PromptWars submission checklist

These requirements come from the organizer screenshots provided in this conversation. Confirm any later organizer updates before submitting.

## 1. GitHub repository

- Public, with exactly **one branch** (`main`).
- Upload the contents of the ZIP's `rescue-swarm/` source folder. The adjacent `OPEN-DEMO.html` is an offline preview; keep it out of the source repository.
- Repository under **10 MB**. Keep source and the lockfile. Do not commit dependencies, ZIPs, screenshots, binaries or build output.
- Include `README.md`, source, `package.json`, `package-lock.json`, Dockerfile and configuration files.
- Never commit API keys, `.env` values, service-account JSON or Cloud Shell credentials.
- Submit a clone URL ending in `.git`, for example `https://github.com/YOUR_NAME/rescue-swarm.git`.

The included GitHub Actions workflow runs tests and builds on `main` and can be started manually. It creates a downloadable build artifact; it does not deploy, require secrets, or create another branch.

Workflow action documentation: [checkout](https://github.com/actions/checkout), [setup-node](https://github.com/actions/setup-node), [upload-artifact](https://github.com/actions/upload-artifact).

## 2. Google Cloud Run URL

- Deploy using `docs/CLOUD_RUN.md`.
- Open the final URL in an incognito window; it must load without a Google sign-in.
- Verify **start → allocate → dispatch → flood → reroute → delivery**.
- Submit the service URL, not the Cloud Console link or Cloud Shell preview URL.

## 3. LinkedIn post

Write and publish this yourself after replacing the placeholders. No post is sent automatically.

> Built RESCUE SWARM for PromptWars × NIAT KKH, tackling PS 02: Autonomous Emergency Response & Supply Chain Logistics Swarm.
>
> The prototype coordinates relief requests, supply reservations, vehicle capacity and unblocked routes through six specialized software agents. Its interactive disaster simulation demonstrates automatic rerouting when the network changes, with visible decision logs and delivery tracking.
>
> Built with React, TypeScript, Motion and Node.js; deployed on Google Cloud Run. The core demo works without API keys, with optional Gemini briefings and live weather context.
>
> This is a hackathon simulation using fictional logistics data, not a deployed emergency service.
>
> Live demo: [YOUR_CLOUD_RUN_URL]
> Source: [YOUR_GITHUB_URL]
>
> #PromptWars #NIAT #Hackathon #AI #EmergencyResponse #GoogleCloud

Submit the URL of the published post. All three links are required by the supplied organizer slide.

## Source-size checks in Cloud Shell

```bash
git branch -a
git ls-files -z | xargs -0 du -cb | tail -1
git count-objects -vH
```

The first command may show both `main` and `remotes/origin/main`: those are local/remote references to the same branch, not two GitHub branches. Confirm that GitHub's **Branches** page shows only `main`. The size command reports tracked working files; Git history can be larger, so keep the repository history clean from the beginning.
