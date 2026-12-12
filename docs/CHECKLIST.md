# Build checklist

✅ done and verified · 🟡 built, verified only partly (see note) · ⬜ not done

## Phase 1 — City environment

- ✅ Monorepo (pnpm workspaces), TypeScript strict everywhere, shared types/schemas
- ✅ Grid city from the database: roads with yellow lane dashes, crosswalks, sidewalks, street trees, lamps,
  traffic signals, residential plots with hedges/mailboxes/“AVAILABLE” signs, downtown towers + tallest tower,
  central park + fountain, temple, ferris wheel, countryside hills and mountains, sky dome
- ✅ Instanced scenery per chunk, distance-based detail LOD, automatic low-quality mode (PerformanceMonitor)
- ✅ Third-person / free / aerial cameras with smooth tweened transitions; drag, wheel and pinch
- ✅ Walking (WASD/arrows, run, jump), gravity, step-up, AABB collisions against buildings and houses
- ✅ Drivable car (enter/exit/summon, boost), traffic cars keeping left, pedestrians
- 🟡 Mobile joystick + action buttons — built and laid out; not tried on a physical phone
- ✅ HUD: search, minimap (click → full map), destination menu, navigation banner + arrow, help overlay
- 🟡 Frame rate — draw calls (~200) and per-frame CPU (~5 ms) measured; real FPS couldn't be measured in the
  development browser pane (it runs as a background page)

## Phase 2 — Houses in the city

- ✅ Houses streamed per chunk from `/api/city/chunks/:id` within a radius, colliders registered per house
- ✅ Exact uploaded GLB rendered on its plot, facing the street (verified with the pipeline fixture)
- ✅ Floating `@username` + house name label, selection ring, click → details panel (visit / navigate / share)
- ✅ Model failure shows a labelled wireframe status box from the model's real bounds — never a substitute house
- ✅ Deep links `/explore?house=DREAM-0001`, search by username / name / ID, navigate-to-house
- 🟡 Draco / KTX2 / meshopt decoders self-hosted and wired into the loader; not yet exercised with a
  compressed model file

## Phase 3 — Submissions

- ✅ `/add-your-house`: React Hook Form + zod, 2–5 photos with previews, type/size checks (HEIC explained),
  per-photo progress, permission checkbox, optional fields, no account
- ✅ Direct-to-storage signed uploads; server verifies size and image magic bytes; photos stay private
- ✅ Private tracking link (`/submission/<token>`): timeline, history, public status message, published house
  link, removal request, extra photos when more info is requested; link remembered in the browser
- ✅ Verified in the browser end to end (form → upload → tracking page)

## Phase 4 — Admin

- ✅ Login (scrypt, hashed session tokens, HTTP-only cookie, CSRF header + Origin check, rate limit), audit log
- ✅ Dashboard: real counts, latest submissions, activity
- ✅ Submissions: filters/search/pagination, private photo viewer, approve / request info / reject / any status
  with message, internal notes, add photo, delete photos, delete submission (typed confirmation)
- ✅ Houses: create from submission or standalone, GLB upload with progress + client pre-check + server
  validation report, 3D preview on the plot with grid and street side, in-city preview with neighbours,
  facing/scale/ground/offset controls, fit-to-plot, snap-to-ground, footprint fit check, visual plot picker,
  publish checklist, publish / unpublish / republish, replace model (live), label edit, delete
- ✅ City: map of blocks and plots, add block in an empty cell, delete empty block, custom plots with overlap
  and bounds checks, resize / disable / delete plots, neighbourhood create/edit
- ✅ Models page: sizes, triangles, validation state, downloads; audit log browser
- 🟡 Every admin API call used by these screens is covered by `pnpm test:e2e-api` (62 checks), and every
  admin page compiles and renders; the screens haven't yet been clicked through in a signed-in browser
  session (that needs the admin password, which stays out of the assistant's hands)

## Phase 5 — Public site

- ✅ Homepage with live 3D city preview, real database stats (shows “unavailable”, never made-up numbers),
  newest houses, neighbourhoods, how it works, optional YouTube section with a no-strings note
- ✅ `/house/[id]` with orbit model viewer, facts, visit-in-3D, share, Instagram link, removal info
- ✅ `/search` (works without JavaScript), `/about` (privacy, removal, no-subscription policy), 404 and error pages

## Phase 6 — Production readiness

- ✅ README, API reference, deployment guide, Blender modeling guide, `.env.example` files
- ✅ Prisma migration, seed (no houses), `admin:create`
- ✅ Production config guards (no local storage driver, no placeholder secrets)
- 🟡 S3/R2 storage driver — implemented (presigned PUT with signed type + length, signed GET redirects, public
  copy on publish); not run against a real bucket because no credentials are configured here
- ⬜ Automated unit/component tests beyond the end-to-end API test
- ⬜ Real-device testing on phones and low-end laptops
- ⬜ Instagram/YouTube integrations — intentionally none (links only; nothing pretends to check follows)
