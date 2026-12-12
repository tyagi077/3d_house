# Dreamer City

A browser-based 3D city where every house is a **hand-made Blender model of a real home**. People send 2–5
photos of their house through the website, the owner of the project models each house by hand, uploads the
exact `.glb` in the admin dashboard, places it on a plot and publishes it with the person's Instagram username
floating above it.

There is no automatic house generator and no generic stand-in houses: a house appears in the city only when
its own uploaded model is published.

## What's inside

| Path | What it is |
| --- | --- |
| `apps/web` | Next.js 15 (App Router) site + the 3D city (React Three Fiber), public pages and the admin dashboard |
| `apps/api` | Express 5 REST API: submissions, uploads, GLB validation, houses, plots, admin auth |
| `packages/database` | Prisma schema, migrations, seed, `admin:create` script |
| `packages/shared` | Types, zod schemas, city-grid maths shared by web and API |
| `scripts/` | `api-smoke-test.ts` (end-to-end API test) and `make-test-glb.ts` (pipeline test fixture) |
| `docs/` | [API](docs/API.md) · [Deployment](docs/DEPLOYMENT.md) · [Blender guide](docs/BLENDER.md) · [Checklist](docs/CHECKLIST.md) |

Public pages: `/`, `/explore`, `/house/DREAM-0001`, `/search`, `/add-your-house`, `/submission/<token>`, `/about`.
Admin: `/admin/login`, `/admin`, `/admin/submissions`, `/admin/houses`, `/admin/city`, `/admin/assets`.

## Run it locally

Requirements: **Node 20.11+**, **pnpm 10**, **Docker** (for PostgreSQL).

```bash
pnpm install

# 1. Environment
cp .env.example .env                       # API + database
cp apps/web/.env.example apps/web/.env.local
# Replace the three change-me secrets in .env, e.g.:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Database (Postgres 16 in Docker on port 55432)
pnpm db:up
pnpm db:migrate        # applies migrations (use db:deploy in production)
pnpm db:seed           # districts, blocks and empty plots — no houses

# 3. Your admin account
pnpm admin:create --email you@example.com --name "Your Name"
#   prints a generated password once; or pass --password, or set DEV_ADMIN_PASSWORD in .env

# 4. Start API (http://localhost:4000) and web (http://localhost:3000)
pnpm dev
```

The web app proxies `/api/*` to the API (`API_INTERNAL_URL`), so the browser only ever talks to one origin
and the admin session cookie stays first-party.

`pnpm dev` (and `build`) copy the Draco and KTX2/Basis decoders from `three` into `apps/web/public/decoders`,
so compressed models work without any CDN.

### Useful scripts

| Command | |
| --- | --- |
| `pnpm dev` / `dev:api` / `dev:web` | Run both apps / one app |
| `pnpm typecheck` | TypeScript across all packages |
| `pnpm build` | Prisma client + API bundle + Next.js production build |
| `pnpm db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Database |
| `pnpm admin:create` | Create or reset an admin (ends that admin's sessions) |
| `pnpm fixture:glb` | Writes `fixtures/pipeline-test-house.glb` (a box model for testing the upload pipeline — never a real house) |
| `pnpm test:e2e-api` | End-to-end API test against the running API (needs `fixture:glb` and admin credentials in `.env`) |

`test:e2e-api` creates a submission, uploads photos, creates a house, uploads and validates the fixture GLB,
assigns a plot, publishes, checks every public endpoint and security rule, and then deletes everything it
created. `--keep` leaves the test house in the city; `--cleanup` removes it later.

### Development-only placeholder houses

`NEXT_PUBLIC_DEV_PLACEHOLDER_HOUSES=true` (in `apps/web/.env.local`) draws plain coloured boxes on **empty**
plots so you can judge streets and camera framing. They are not clickable, carry no username, are never
stored, and never replace an uploaded house. Keep it `false` in production.

## Adding a house (the normal workflow)

1. A visitor sends photos at `/add-your-house` and gets a private tracking link.
2. In **Admin → Submissions**, open it, look at the photos, then *Approve* (or *Request info* / *Reject*).
   Status messages are shown to the visitor on their tracking page; internal notes are not.
3. *Start modeling · create house* creates the house record (the visitor sees “Modeling in progress”).
4. Model the house in Blender from the photos and export a `.glb` — see the [Blender guide](docs/BLENDER.md).
5. In the house editor: **Upload .glb** → it is validated server-side (format, self-contained, bounds,
   triangles, extensions). Pick an available plot on the map, adjust facing/scale/ground/offset while watching
   the *Model on plot* and *In the city* previews, then **Save placement**.
6. **Publish to the city**. The model is copied to public storage, the plot becomes occupied, the visitor's
   tracking page shows their house ID, and the house appears at `/house/DREAM-xxxx` and in the 3D city.
7. Optional: *Delete all photos* once you no longer need them.

Replacing the model of a published house updates the live city immediately. *Unpublish* hides it while keeping
its plot.

## Privacy & safety rules built in

- Photos go straight from the browser to a **private** bucket through short-lived signed URLs; they are only
  ever served to signed-in admins. Public APIs never include photo keys or URLs.
- Only published models are copied to the public bucket. Draft models are private.
- Uploads are size-limited by the signature, and images are verified by their magic bytes.
- No street addresses are collected (city/village name only); plots and coordinates are fictional.
- Submitters can request removal from their tracking link; admins see removal requests on the dashboard.
  Deleting a submission deletes its photos, house and models and frees the plot.
- Admin passwords are scrypt-hashed; sessions are random tokens stored hashed, in an HTTP-only SameSite cookie;
  every admin mutation needs a CSRF header and matching Origin; login and public writes are rate limited;
  admin actions are written to an audit log.
- Adding a house never depends on following, subscribing, liking or commenting, and the site never claims
  that anyone did. No Instagram or YouTube passwords are ever requested.

## Troubleshooting

- **`P1000` authentication failed** — another PostgreSQL is probably listening on the port in `DATABASE_URL`.
  The compose file uses host port **55432** to avoid clashing with a local install on 5432/5433.
- **`prisma generate` can't resolve `@prisma/client`** — run `pnpm install` from the repo root; `prisma` and
  `@prisma/client` must both be dependencies of `packages/database` (they are).
- **Models don't load / decoder 404** — run `pnpm --filter @dreamer/web predev` to copy the decoders.
- **Low FPS** — the city switches to “Fast” quality automatically; you can also toggle it in the HUD.
