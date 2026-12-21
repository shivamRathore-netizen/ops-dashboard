# Service health: the morning page

A dashboard an operations lead can read in a couple of minutes: what's getting worse, what it costs, and how far to trust the numbers.

- **API:** NestJS + MongoDB (Mongoose). Cleans the raw file at startup, stores it, serves filters and summaries.
- **Web:** Next.js (App Router, server components). No client-side state: filters live in the URL.
- **Tests:** Jest (API unit and e2e), Vitest (web helpers).

## Run it

```bash
docker compose up --build          # MongoDB + API + web  →  http://localhost:3000
```

No Docker? This uses an in-memory store with the same API:

```bash
npm run quickstart                 # npm install && npm run dev  →  http://localhost:3000 (API on :4000)
```

To point the local run at your own Mongo: `MONGODB_URI=mongodb://localhost:27017/ops_dashboard npm run dev`.

Tests:

```bash
npm test                           # api: unit + e2e (45 tests in all, incl. web)
npm run test:mongo                 # Mongo repository against a real mongod (downloads MongoDB once)
```

## What's on the page, and why

| Section | Helps decide |
|---|---|
| **Needs attention** tile + panel | *Who do I chase this morning?* Flags services whose last 7 days are worse than the 7 before, with the daily error-rate and p95 lines. |
| **Error rate, last 7 days vs week before** | *Is the platform overall getting worse?* (Right now: 0.60% vs 0.35%, almost all of it from `search`.) |
| **Spend** + **$ per 1k requests** column | *Where's the money going?* `reports` costs **$4.55 per 1k requests**, about 3× the next most expensive service and about 50× `notifications`. That's a cost conversation, not an incident. |
| **Data you can trust** + data-quality table | *Can I believe these numbers?* Every cleaning decision is listed with its source row. |

**What it points out right now:** `search` (ap-southeast-1) has been degrading since about 21 Oct. Its p95 rose from 264 ms to 1,102 ms (4.2×) and its error rate from 0.84% to 2.70% (3.2×), and both are still climbing on the last day. No other service crosses a threshold.

### The alert rule (`api/src/usage/metrics.ts`)

- Compare the **last 7 days with the 7 before them**. Whole weeks put a weekend in each window, so the Sat/Sun traffic dip (about −40%) cancels out instead of looking like an incident. Shorter ranges use half-and-half, and under 4 days there's no comparison.
- **Error rate:** warning at ≥1.5×, critical at ≥2×, *and* at least +0.2 percentage points, so 0.01% → 0.05% doesn't page anyone.
- **Latency:** median of daily p95s, warning ≥1.25×, critical ≥1.5×, and at least +25 ms. (You can't average p95s, so the median day is the honest summary.)
- All thresholds are in one `THRESHOLDS` object.

### Filters

Service, date range, and search (matches service or region, e.g. `gateway`, `eu-west`). They're plain GET params, so `/?service=search&from=2026-10-15` can be bookmarked or pasted into Slack. Bad params are dropped on the page and rejected with a 400 by the API.

## The data's rough edges and what I did

The rule throughout: **flag, don't invent.** Unknown values become `null` and are left out only of the figures that need them.

| # | Found | Source row | Handling |
|---|---|---|---|
| 1 | `p95_ms: null` (media-resize 5 Oct, auth-api 15 Oct) | 38, 114 | Kept the row (traffic and cost are fine). p95 is blank and skipped in latency medians. |
| 2 | `cost_usd: -130.28` (search 9 Oct) | 67 | Cost set to `null` and left out of spend; the page says spend excludes one day. It's probably a sign flip, but I didn't flip it. |
| 3 | Exact duplicate (payments-api 12 Oct) | 91 | Removed. |
| 4 | `"Payments-API"` on 19 Oct, with 588k requests and 46 ms p95 | 152 | Names are lower-cased. That then collides with the real payments-api row for 19 Oct (95k requests). The values match **web-gateway**, and web-gateway has no row that day. It's almost certainly mislabelled, but I **quarantined it rather than relabelling**, and the data-quality table says what it looks like. |
| 5 | web-gateway missing 19 Oct (a consequence of #4) | — | Reported as a gap; the table shows "1 day missing". |
| 6 | ledger 25 Oct appears after the 26 Oct rows | 204 | Sorted. Logged so nobody wonders. |
| — | General guards | — | Rows with a bad date or service, non-integer or negative counts, or errors > requests are dropped and logged. None in this file, but tested. |

Not a data error, but it matters: the file ends **30 Oct 2026**. The page header says so in bold, so nobody reads October as this morning.

## Layout

```
api/src/usage/
  data-cleaning.ts      pure: raw JSON → { rows, issues }        (+ .spec.ts)
  metrics.ts            pure: rows → totals, per-service, alerts (+ .spec.ts)
  usage.repository.ts   storage interface
  mongo-usage.repository.ts / in-memory-usage.repository.ts
  usage.service.ts      load on boot, filter → repository → metrics
  usage.controller.ts   GET /api/{health,services,usage,summary,data-quality}
  dto/usage-query.dto.ts  validation (class-validator)
api/test/app.e2e-spec.ts        full HTTP stack on the real file
api/test/mongo-repository.int-spec.ts
web/app/page.tsx                server component; reads URL → API
web/components/*                tiles, attention panel, table, sparkline
web/lib/{filters,format}.ts     (+ filters.test.ts)
```

The cleaning and the maths are pure functions with no Nest or Mongo in them, which is why they're cheap to test. Mongo sits behind a repository interface, so the e2e tests and the no-Docker run use the in-memory store without changing any other code.

### API

| Endpoint | Params |
|---|---|
| `GET /api/summary` | `service` (comma list), `from`, `to` (YYYY-MM-DD), `q` |
| `GET /api/usage` | same; returns cleaned rows |
| `GET /api/services` | — |
| `GET /api/data-quality` | — |

## How I checked it

- 45 automated tests: each cleaning rule, the alert thresholds, edge cases (empty data, short ranges, null p95), HTTP validation, and the real file (241 → 239 rows, exactly the expected issues).
- Recomputed the headline numbers with a separate Python script against the raw file: error rates, search's ratios, total spend ($16,713.25) and reports' $/1k all match the API.
- Took screenshots of the page, full range and a 3-day range. That's how I caught per-row sparkline scaling making steady services look jagged; the table now uses one shared scale from 0.

**Not verified in my environment:** `docker compose up` and `npm run test:mongo`. Neither Docker nor a MongoDB download was available where I built this. The Mongo repository is small and written against the same interface the tests cover, but run those two first.

## What I'd change with more time

1. **Store the issues, not just the rows.** Right now the API re-reads the JSON file on every boot and wipes the collection. Real ingestion would be append-only and idempotent (upsert on `date+service`), with data-quality issues persisted per batch, so you could see "this feed has been sending bad costs for 3 days".
2. **Smarter baseline.** A two-week comparison already catches `search`, but its baseline week includes the start of the incident (21–23 Oct), so the 3.2× understates it. A fixed trailing baseline (e.g. days −28 to −8), or a change-point check, would also say *when* it started.
3. **Share the types.** `web/lib/types.ts` mirrors the API's response types by hand. A small shared package, or an OpenAPI-generated client, would make drift a compile error.
