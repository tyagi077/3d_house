# Dreamer City REST API

Base path: `/api` (the web app proxies `/api/*` to the API server, so browsers use the site's own origin).
All bodies are JSON. Errors look like:

```json
{ "error": { "code": "NOT_FOUND", "message": "House not found", "details": {} } }
```

IDs shown to people are codes derived from sequence numbers: houses `DREAM-0001`, submissions `SUB-00001`,
blocks `B-001`, plots `<district-slug>-001`. Admin endpoints take internal ids (`id`) in paths.

Rate limits (per IP): 300 req/min overall · 15 submission writes/hour · 10 logins/15 min · 30 tracking
requests/min · 60 visit pings/min.

## Public

| Method & path | Description |
| --- | --- |
| `GET /health` | `{ ok, storage }` (not under `/api`) |
| `GET /city/districts` | `{ districts: PublicDistrict[] }` with live house/plot counts |
| `GET /city/layout` | `CityLayout` — districts, blocks, plots (status + public house code), chunk ids with houses |
| `GET /city/chunks/:chunkId` | `ChunkPayload` — published houses in a chunk (`x_z`) |
| `GET /city/plots/available` | `{ plots, total }` |
| `GET /houses?page&pageSize&district` | Published houses, newest first |
| `GET /houses/search?q=` | By `@username`, house name or `DREAM-0001` (max 20) |
| `GET /houses/:code` | `{ house: PublicHouse }` — 404 unless published |
| `POST /houses/:code/visit` | Anonymous visit count (salted daily hash, no IP stored). Body `{ source: "city" \| "link" }` → 204 |
| `GET /stats` | `PublicStats` — published houses, houses being modeled, districts, free plots, unique explorers |
| `POST /stats/explore` | Count one explorer per day (hashed) → 204 |

`PublicHouse` never contains submission data, photo references, storage keys or real-world locations.

### Submissions (no account)

| Method & path | Description |
| --- | --- |
| `POST /submissions/upload-urls` | Body `{ files: [{ contentType, size }] }` (1–5, JPG/PNG/WebP, ≤ `MAX_PHOTO_BYTES`). Returns `{ uploadId, uploads: UploadSlot[] }` |
| `PUT <slot.url>` | Upload each file with `slot.headers`. Signed for that exact type and size; valid 20 minutes |
| `POST /submissions` | Details + `{ uploadId, photoKeys }` (2–5). Photos are verified by magic bytes. → 201 `{ submissionId, trackingToken, ... }` |
| `GET /submissions/status/:token` | Tracking page data: status, public message, history, published house code |
| `POST /submissions/status/:token/removal` | Request removal of the house and photos |
| `POST /submissions/status/:token/upload-urls` | Only while status is `NEEDS_INFO` |
| `POST /submissions/status/:token/photos` | `{ uploadId, photoKeys }` → status back to `UNDER_REVIEW` |

The tracking token is 256 random bits, stored only as a SHA-256 hash.

## Admin

All admin endpoints require the `dc_admin` session cookie **and** the header `X-Requested-With: dreamer-city`;
requests with a foreign `Origin` are refused.

### Auth

| | |
| --- | --- |
| `POST /admin/auth/login` | `{ email, password }` → sets the cookie, `{ admin }` |
| `POST /admin/auth/logout` | Ends the session |
| `GET /admin/auth/me` | `{ admin }` or 401 |

### Dashboard & submissions

| | |
| --- | --- |
| `GET /admin/dashboard` | Counts, latest submissions, recent audit entries |
| `GET /admin/submissions?status&q&removal=1&page&pageSize` | Paginated rows |
| `GET /admin/submissions/:id` | Detail with photos (`/api/admin/photos/:photoId`), notes, history, linked house |
| `PATCH /admin/submissions/:id/status` | `{ status, publicMessage? }` — any status except `PUBLISHED` (set by publishing) |
| `POST /admin/submissions/:id/notes` | `{ body }` internal note |
| `POST /admin/submissions/:id/photos` | `{ key }` after `POST /admin/uploads/photo-url` |
| `POST /admin/submissions/:id/purge-photos` | Delete all photos (fails loudly if storage can't delete one) |
| `DELETE /admin/submissions/:id` | `{ confirm: "SUB-00001" }` — deletes photos, house, models; frees the plot |
| `GET /admin/photos/:photoId` | Private photo stream (or short-lived signed redirect on S3) |

### Houses

| | |
| --- | --- |
| `GET /admin/houses?status&q&page&pageSize` | Paginated `AdminHouseDto` |
| `POST /admin/houses` | `{ submissionId?, houseName, instagramUsername }` — moves the submission to `MODELING` |
| `GET /admin/houses/:id` | `{ house, publishProblems }` |
| `PATCH /admin/houses/:id` | Any of `houseName, instagramUsername, plotId (null = release), offsetX, offsetZ, positionY, rotationOffset, scale` |
| `POST /admin/uploads/model-url` | `{ houseId, size, fileName }` → signed upload slot for a `.glb` |
| `POST /admin/houses/:id/model` | `{ key }` — validates the GLB; 422 `MODEL_INVALID` with the report in `details`. Replacing the model of a published house republishes it |
| `GET /admin/houses/:id/model` | Private draft model stream |
| `POST /admin/houses/:id/publish` | 409 `NOT_PUBLISHABLE` with the list of problems if not ready |
| `POST /admin/houses/:id/unpublish` | Keeps the plot reserved |
| `DELETE /admin/houses/:id` | `{ confirm: "DREAM-0001" }` |

Plot assignment is transactional: a plot can only be taken while `AVAILABLE` (conditional update) and
`House.plotId` is unique, so two houses can never share a plot.

### City

| | |
| --- | --- |
| `GET/POST /admin/districts`, `PATCH /admin/districts/:id` | Slug is immutable (used in plot codes) |
| `GET/POST /admin/blocks`, `DELETE /admin/blocks/:id` | `{ districtId, gridX, gridZ, type, generatePlots }`; one block per grid cell; blocks with houses can't be deleted |
| `GET /admin/plots?status&districtId&blockId` | |
| `POST /admin/plots` | `{ blockId, localX, localZ, width, depth, rotationY }` — must be inside the block and not overlap |
| `PATCH /admin/plots/:id` | `{ status: AVAILABLE \| DISABLED, width, depth, rotationY }` — not while a house is on it |
| `DELETE /admin/plots/:id` | Only empty plots |
| `GET /admin/logs?page` | Audit log |

### Local storage driver (development only)

`PUT /api/storage/upload?b&k&ct&size&exp&sig` (HMAC-signed) and `GET /api/storage/public/*`.
With `STORAGE_DRIVER=s3` uploads go directly to R2/S3 presigned URLs and public models are served from
`PUBLIC_ASSET_BASE_URL`.
