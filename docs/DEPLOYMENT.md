# Deploying Dreamer City

Recommended setup:

| Piece | Where | Notes |
| --- | --- | --- |
| Web (`apps/web`) | Vercel | Next.js; proxies `/api/*` to the API |
| API (`apps/api`) | Any Node 20 host (Render, Railway, Fly.io, a VPS) | Long-running Express server |
| Database | Managed PostgreSQL 15+ (Neon, Supabase, RDS, Railway…) | |
| Storage | Cloudflare R2 (or S3) — **two buckets** | private: photos + draft models; public: published models |
| CDN | R2 custom domain / CloudFront in front of the public bucket | GLB files are immutable per version |

The production API refuses to start with `STORAGE_DRIVER=local` or with any `change-me` secret.

## 1. Database

```bash
DATABASE_URL=postgresql://... pnpm db:deploy     # apply migrations
DATABASE_URL=postgresql://... pnpm db:seed       # once: districts, blocks, empty plots
DATABASE_URL=postgresql://... pnpm admin:create --email you@example.com --name "You"
```

Run `pnpm db:deploy` on every release that contains new migrations (e.g. as the API's pre-deploy command).
Never run `db:migrate` (development only) against production.

## 2. Storage (R2 example)

1. Create buckets `dreamer-private` and `dreamer-public`.
2. **Private bucket: no public access, no custom domain.**
3. Public bucket: connect a custom domain such as `models.example.com` → that URL is `PUBLIC_ASSET_BASE_URL`.
4. Create an API token with *Object Read & Write* on both buckets → `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`.
   `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_REGION=auto`.
5. CORS — browsers upload straight to presigned URLs and load models cross-origin:

   Private bucket (uploads from the site):
   ```json
   [{ "AllowedOrigins": ["https://your-site.example"], "AllowedMethods": ["PUT"],
      "AllowedHeaders": ["content-type", "content-length"], "MaxAgeSeconds": 600 }]
   ```
   Public bucket (models loaded by the 3D city):
   ```json
   [{ "AllowedOrigins": ["*"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 86400 }]
   ```
   Admins view private photos through short-lived signed GET redirects, which `<img>` tags follow without CORS.

## 3. API

Build & start (from the repository root):

```bash
pnpm install --frozen-lockfile
pnpm build            # prisma generate + API bundle (+ web build; skip with --filter if hosting separately)
node apps/api/dist/server.js
```

Or per-app: build command `pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @dreamer/api build`,
start command `pnpm --filter @dreamer/api start`, pre-deploy `pnpm db:deploy`.

Environment (see `.env.example` for all of them):

```
NODE_ENV=production
DATABASE_URL=...
API_PORT=4000                       # or the port your host provides
WEB_ORIGIN=https://your-site.example
TRUST_PROXY=1                       # number of proxies in front of the API (host load balancer)
SESSION_SECRET=<32+ random bytes, hex>
STORAGE_SIGNING_SECRET=<random>
VISITOR_HASH_SALT=<random>
STORAGE_DRIVER=s3
S3_ENDPOINT=... S3_REGION=auto S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=...
S3_PRIVATE_BUCKET=dreamer-private
S3_PUBLIC_BUCKET=dreamer-public
PUBLIC_ASSET_BASE_URL=https://models.your-site.example
```

Health check: `GET /health`.

## 4. Web (Vercel)

- Root directory: `apps/web` (Vercel detects pnpm workspaces), or the repo root with
  build command `pnpm --filter @dreamer/web build` and output `apps/web/.next`.
- Environment:
  ```
  API_INTERNAL_URL=https://api.your-site.example
  NEXT_PUBLIC_SITE_URL=https://your-site.example
  NEXT_PUBLIC_YOUTUBE_URL=https://www.youtube.com/@yourchannel     # optional; hidden when empty
  NEXT_PUBLIC_INSTAGRAM_URL=https://www.instagram.com/yourhandle   # optional
  NEXT_PUBLIC_DEV_PLACEHOLDER_HOUSES=false
  ```
- `/api/*` is rewritten to `API_INTERNAL_URL`, so the admin cookie is first-party on your domain.
  Because requests reach the API through Vercel, set `TRUST_PROXY` so rate limits see the visitor's IP
  (Vercel forwards `X-Forwarded-For`; count Vercel plus your API host's load balancer).

## 5. After deploying

1. Open `/admin/login`, sign in, check the dashboard numbers.
2. Run the end-to-end test against staging (not production) if you like:
   `SMOKE_API_URL=https://staging-api... SMOKE_ADMIN_EMAIL=... SMOKE_ADMIN_PASSWORD=... pnpm test:e2e-api`
   (it cleans up after itself).
3. Make sure the private bucket returns 403 for an anonymous GET of any object.

## Backups & housekeeping

- Enable automated backups on the database.
- Published models are versioned (`models/DREAM-0001/v3-xxxx.glb`); old versions are deleted on replace.
- Expired admin sessions are swept hourly by the API.
- Removal requests appear on the admin dashboard — handle them promptly; deleting a submission removes its
  photos, models and house.
