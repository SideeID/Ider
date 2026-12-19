# Ider

Route planner for MTB and road cycling in East Java. Loop or point-to-point. Private app, invite-only.

## Layout

- `apps/web` : React 19, MapLibre GL, Tailwind 4, bundled with Bun. Deployed as a Cloudflare Worker with static assets.
- `apps/api` : Bun HTTP server + SQLite. Talks to BRouter, optional Gemini for parsing free-text ride requests.
- `packages/shared` : shared types and constants (`JATIM_BBOX`, bike profiles, input limits).
- `infra/brouter` : BRouter 1.7.10 image + 6 profiles (`mtb-*`, `road-*`).

## Local dev

Needs Bun and Docker. Grab `E110_S10.rd5` first:

```bash
mkdir -p segments
curl -L -o segments/E110_S10.rd5 https://brouter.de/brouter/segments4/E110_S10.rd5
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

Backend & BRouter (from your laptop, `docker login ghcr.io` with a `write:packages` PAT first):

```bash
./scripts/build-push.sh 0.1.0
```

On the VPS (`~/apps/ider/`):
- Copy `infra/docker-compose.yml` and create `.env` from `infra/.env.example`.
- Drop `E110_S10.rd5` into `~/apps/ider/segments/`.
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

- East Java only (`E110_S10.rd5`). Outside the bbox returns `out_of_region`.
- GPX 1.1 export only writes `lat`/`lon` (no `<ele>` or `<time>`). Import as a Route/Course/Track.
- Missing `GEMINI_API_KEY`/`GEMINI_MODEL` won't break the app; the AI box just returns `ai_unavailable`.
- Missing `PUBLIC_ESRI_KEY` hides the satellite toggle.
- `docs/` and `.superpowers/` are gitignored on purpose.
