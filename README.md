# Ider

Route planner for MTB and road cycling in East Java and Sulawesi. Loop or point-to-point. Private app, invite-only.

## Layout

- `apps/web` : React 19, MapLibre GL, Tailwind 4, bundled with Bun. Deployed as a Cloudflare Worker with static assets.
- `apps/api` : Bun HTTP server + SQLite. Talks to BRouter, optional Gemini for parsing free-text ride requests.
- `packages/shared` : shared types, supported-region bounding boxes, bike profiles, and input limits.
- `infra/brouter` : BRouter 1.7.10 image + 6 profiles (`mtb-*`, `road-*`).

## Local dev

Needs Bun and Docker. Grab the BRouter segment files for all supported areas:

```bash
mkdir -p segments
set -e
for tile in E110_S10 E115_S10 E120_S10 E125_S10 E115_S5 E120_S5 E125_S5 E115_N0 E120_N0 E125_N0 E120_N5 E125_N5; do
  if [ ! -s "segments/$tile.rd5" ]; then
    curl -fL -o "segments/$tile.rd5.part" "https://brouter.de/brouter/segments4/$tile.rd5"
    mv "segments/$tile.rd5.part" "segments/$tile.rd5"
  fi
done
```

1. **BRouter**
   ```bash
   bun run brouter:dev
   ```

2. **API**
   ```bash
   PROXY_SECRET=dev APP_ORIGIN=http://localhost:5173 ADMIN_USERNAME=admin ADMIN_PASSWORD=admin123 bun run --cwd apps/api dev
   ```
   Optional: add `GEMINI_API_KEY` and `GEMINI_MODEL` if you want the free-text box to work.

3. **Web**
   ```bash
   bun run --cwd apps/web dev
   ```
   Open `http://localhost:5173`. Pass `PUBLIC_ESRI_KEY=...` if you want the satellite layer.

## Checks

```bash
bun test
bun run typecheck
```

## Deploy

Backend & BRouter (from your laptop on a clean `main`, with Docker running and `docker login ghcr.io` done using a `write:packages` PAT):

```bash
bun run release            # next patch, e.g. 0.1.3 -> 0.1.4
bun run release --dry-run  # print the steps only
bun run release 0.1.3      # explicit version, required for the first release (no tags yet)
```

This builds and pushes both images, then tags the commit `vX.Y.Z` and creates the GitHub release. If the push fails, nothing is tagged. Set `GITHUB_TOKEN` (repo contents: write) to create the release directly; without it, release-it opens a prefilled release page in the browser.

To push images without a release, run `./scripts/build-push.sh X.Y.Z`.

On the VPS (`~/apps/ider/`):
- Copy `infra/docker-compose.yml` and create `.env` from `infra/.env.example`.
- Copy the downloaded segment files into `~/apps/ider/segments/`.
- Set `IDER_TAG`, `PROXY_SECRET`, `APP_ORIGIN`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` (Gemini optional).
- Point your Cloudflare Tunnel public hostname to `http://127.0.0.1:29003`.
- Run `docker compose pull && docker compose up -d`.

`docker-compose.yml` shares one `IDER_TAG` across `api` and `brouter`, so build with the default `all` target on each release.

Frontend (Cloudflare Worker):

```bash
cd apps/web
bunx wrangler secret put API_ORIGIN    # https://ider-origin.<domain>
bunx wrangler secret put PROXY_SECRET  # must match the VPS .env
bun run build
bunx wrangler deploy
```

`PUBLIC_ESRI_KEY` is inlined at build time, not a Worker secret.

## Notes

- Routing is supported in East Java and all six Sulawesi provinces. Approximate per-province bounding boxes use extents from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright); points inside a box may fall outside the administrative boundary.
- Routes between East Java and Sulawesi return `out_of_region`; routes between Sulawesi provinces are allowed.
- GPX 1.1 export only writes `lat`/`lon` (no `<ele>` or `<time>`). Import as a Route/Course/Track.
- Missing `GEMINI_API_KEY`/`GEMINI_MODEL` won't break the app; the AI box just returns `ai_unavailable`.
- Missing `PUBLIC_ESRI_KEY` hides the satellite toggle.
- `docs/` and `.superpowers/` are gitignored on purpose.
