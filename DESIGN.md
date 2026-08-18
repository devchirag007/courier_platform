# courier_platform — Design

## 1. Architecture

Requests flow through fixed layers, each with one responsibility:

```
Route  →  Validator  →  Controller  →  Service  →  Repository  →  MongoDB
                                          ↓
                                    Courier Registry
                                          ↓
                                    Courier Adapter  →  Courier API
```

- **Routes** wire paths to middleware and handlers. No logic.
- **Validators** are Zod schemas applied as middleware. They parse and *replace* `req.body`, so everything downstream sees only schema-approved fields.
- **Controllers** translate HTTP to service calls and back. They choose status codes and never touch the database.
- **Services** hold business logic and are **HTTP-agnostic** — no `req`, no `res`, no status codes. They throw typed domain errors.
- **Repositories** contain Mongoose calls only.
- **Adapters** translate between the normalized internal contract and one courier's API.

### Why the service layer is HTTP-agnostic

This isn't decorative. `createOrder()` is called from two entry points: the HTTP controller for single orders, and the BullMQ worker for bulk items. Neither knows about the other. Had business logic lived in the controller, the worker would have needed a duplicate implementation — and the two would have drifted.

---

## 2. Design Pattern: Adapter + Registry

The assignment's central requirement is that adding a courier must not touch controllers, routes, DTOs, business logic, or existing courier implementations. The **Adapter pattern** delivers that, with a **Registry** (a small Factory) for lookup.

Every courier implements one interface:

```ts
export interface CourierAdapter {
    readonly code: string;
    createOrder(input: NormalizedOrderInput): Promise<CreateOrderResult>;
    trackShipment(courierOrderId: string, awbNumber: string): Promise<TrackResult>;
    cancelOrder(courierOrderId: string, awbNumber?: string): Promise<CancelResult>;
}
```

The registry builds its lookup map **from the adapters themselves**:

```ts
const adapters: CourierAdapter[] = [new MockAdapter(), new UrbaneBoltAdapter()];
const registry = new Map(adapters.map(a => [a.code, a]));
```

This detail matters. A hand-written map (`["urbanebolt", new UrbaneBoltAdapter()]`) allows the key and the adapter's own `code` to silently diverge. Deriving the key from `code` makes that impossible.

The service never branches on courier identity:

```ts
const adapter = getAdapter(courierPartner);
const result = await adapter.createOrder(payload);
```

No `switch`, no `if courier === "urbanebolt"`. Adding a courier is one folder plus one array entry — **open for extension, closed for modification**.

### Other patterns used

| Pattern | Where |
|---|---|
| Factory | `getAdapter()` resolving a code to an implementation |
| Facade | The service layer, presenting one surface over adapters, repositories, and the queue |
| Chain of Responsibility | Express middleware pipeline |
| Singleton | Module-scoped registry, Redis connection, validated config |
| Repository | Persistence isolated behind plain functions |

---

## 3. Database Schema

MongoDB, four collections.

### `orders`

| Field | Type | Notes |
|---|---|---|
| `clientOrderId` | String | **unique index** — the idempotency key |
| `courierPartner` | String | indexed |
| `courierOrderId` | String? | assigned by the courier |
| `awbNumber` | String? | tracking number |
| `status` | String enum | indexed; `PENDING` → `CREATED` → … |
| `normalizedPayload` | Mixed | the request as received |
| `courierRequest` / `courierResponse` | Mixed | audit trail |
| `failureReason` | String? | |
| `retryCount` | Number | |
| `createdAt` / `updatedAt` | Date | `createdAt` indexed descending for listing |

### `trackingevents`

Append-only history. `orderId` (ref), `status`, `rawPayload`, `occurredAt`. Compound index on `{ orderId: 1, occurredAt: -1 }` so the "history for one order, newest first" query is served entirely by the index, with no in-memory sort.

### `bulkbatches` / `bulkbatchitems`

A batch holds `totalOrders`. Each item holds its `clientOrderId`, `courierPartner`, `payload`, resulting `orderId`, status, and error fields.

Indexes:
- `{ batchId: 1, clientOrderId: 1 }` unique — no duplicate client order within one batch
- `{ orderId: 1 }` unique **and sparse**
- `{ batchId: 1, status: 1 }` for status aggregation

### Why tracking events are referenced, not embedded

Embedding is right for data that is owned, bounded, and read with its parent. Tracking events are none of those: they grow without limit as a shipment is polled, and MongoDB caps a document at 16 MB. A busy order polled every 30 seconds would accumulate thousands of events. They are also queried independently ("show me the history"), so a separate collection is the correct call.

Raw courier payloads, by contrast, *are* embedded — write-once, bounded, always read alongside the order.

### Why `sparse` on the `orderId` index

This is a MongoDB-specific trap worth naming. In PostgreSQL, a unique constraint on a nullable column permits many `NULL`s. In MongoDB, a plain unique index treats *missing* fields as equal — so the second batch item without an `orderId` would be rejected as a duplicate. `sparse: true` tells the index to skip documents lacking the field.

### What was lost moving from PostgreSQL to MongoDB

This schema was originally implemented on PostgreSQL with Prisma. The differences are worth stating plainly:

- **No foreign keys.** A tracking event can reference a deleted order and nothing complains. Referential integrity is now the application's responsibility.
- **No database-level enums.** Mongoose validates `status` at the application layer; a direct `mongosh` write can insert anything.
- **`Json` → `Mixed`.** No validation, and Mongoose cannot detect in-place mutation without `markModified()`. Acceptable for write-once audit blobs; wrong for anything edited.

The trade received in exchange: schema flexibility for the highly variable courier payloads, and no migration step when a courier's response shape changes.

---

## 4. Idempotency

Two layers, deliberately.

**Application check.** `createOrder` looks up `clientOrderId` first and returns the existing order (with `200`, not `201`) if found.

**Database constraint.** A unique index on `clientOrderId`. Two concurrent requests can both pass the lookup before either writes — the classic check-then-act race. The index makes the second write fail with duplicate-key error `11000`, which the error middleware maps to `409 Conflict`.

The application check handles the common case efficiently; the constraint handles the race. Neither alone is sufficient.

For bulk, jobs are enqueued with `jobId: batch-item-<id>`. BullMQ refuses a job whose ID already exists, so a duplicated HTTP request cannot double-process a batch.

### Open decision: retrying failed orders

A `FAILED` order is currently permanent — replaying its `clientOrderId` returns the failure forever, and the client must mint a new ID to retry. For a courier platform, allowing retry when the existing order is `FAILED` is arguably better, since a transient courier outage shouldn't poison a client order ID indefinitely. The `retryCount` field exists for this.

---

## 5. Bulk Processing

### Chosen approach: return `batchId` immediately, process in background

`POST /orders/bulk` validates, persists the batch and all items as `PENDING`, enqueues one job per item, and returns **`202 Accepted`** within milliseconds. Callers poll `GET /orders/bulk/:batchId`.

**Trade-offs**

*For:* the HTTP request never blocks on 100 courier calls, so no timeout risk. Failed items retry independently. Concurrency is bounded by the worker, protecting both this service and the courier's rate limits. Workers can scale horizontally.

*Against:* the caller must poll rather than receiving a result directly. Redis becomes a hard dependency. Eventual consistency — a batch is briefly `PROCESSING` with no results.

*Alternatives considered:* processing synchronously with a concurrency limiter would return complete results in one response, but risks HTTP timeouts and gives no retry story. Streaming results would avoid polling but complicates every client.

### Why one job per order rather than one job per batch

- **Retry granularity.** One job per batch means a single failure retries all 100, re-calling the courier for the 99 that already succeeded.
- **Concurrency is free.** BullMQ's `concurrency` setting bounds parallelism; a batch-level job would need its own limiter.
- **Partial failure falls out naturally.** Each item's outcome is written by its own job.

The cost is 100 jobs of Redis overhead per batch instead of one — negligible at this scale.

**The optimization deliberately left on the table:** UrbaneBolt's manifest endpoint accepts an array, so orders could be grouped by courier and submitted in one call. That would break per-item retry granularity and only some couriers support it, so per-order was chosen. Worth revisiting if courier API costs dominate.

### Failure handling in the worker

```
job → load item → already SUCCESS? return (idempotent replay)
                → call createOrder()
                → success: mark SUCCESS with orderId
                → failure: if this was the LAST attempt, mark FAILED with code + message
                           rethrow either way so BullMQ handles the retry
```

Two details matter. Marking `FAILED` only on the final attempt prevents reporting permanent failure for something that succeeds on retry two. And rethrowing after recording is essential — swallowing the error would tell BullMQ the job succeeded, disabling retries entirely.

A missing batch item returns rather than throws: there is nothing to retry against, so three attempts would change nothing.

---

## 6. Resilience

### Two layers of retry

**Request level (axios interceptor).** Retries on 5xx and network errors — 500ms, 1s, 2s, plus random jitter. 4xx is never retried, because the same bad payload will be rejected identically.

**Job level (BullMQ).** Three attempts with exponential backoff. This retries the *whole order creation*, not just one HTTP call.

The jitter is not decoration. If fifty jobs fail simultaneously, deterministic backoff makes all fifty retry at exactly the same moment, recreating the spike that caused the failure.

### Token caching and the thundering herd

The UrbaneBolt client caches its auth token in instance state with an expiry **buffer of 60 seconds** — refreshing exactly at expiry means a token with two seconds left passes the check and then dies mid-request.

More importantly, a concurrent refresh is collapsed into one call. The in-flight promise is stored, so twenty simultaneous jobs finding an empty cache produce **one** token request that nineteen of them await, rather than twenty. Without this, every cold start hammers the auth endpoint.

`fetchToken` deliberately uses bare `axios` rather than the configured instance: the instance's request interceptor calls `getToken()`, so routing the token fetch through it would recurse infinitely.

### Shared vs courier-specific HTTP concerns

Retry, timeout, and backoff are **platform policy** — identical for every courier — and live in a shared factory (`lib/http.ts`). Authentication is **courier-specific** and each client layers its own interceptor on top. Adding a courier means writing auth and field mapping, not re-implementing resilience.

The auth interceptor is registered before the retry interceptor so a `401` is consumed by the token-refresh path first. Retrying a 401 without refreshing would simply fail three more times.

---

## 7. Error Handling

One error hierarchy, one middleware, one response shape.

```
AppError (message, statusCode, errorCode, details)
├── ValidationError        400
├── UnknownCourierError    400   details = supported couriers
├── OrderNotFoundError     404
├── ConflictError          409
├── CourierError           502
└── UnauthorizedError      401
```

Every error exits through a single Express error middleware, which handles four cases: Zod validation errors, MongoDB duplicate-key (`11000`), known `AppError`s, and everything else as a generic 500 with no internal detail.

**Why courier failures are 502, not 4xx.** A 4xx tells the caller they did something wrong. When the courier times out or returns a 503, the caller's request was valid and the upstream is broken — `502 Bad Gateway` says exactly that. A courier rejecting the *payload* as invalid is a different case and maps better to `422`.

**Courier errors are never leaked.** Raw courier responses are persisted on the order for debugging but replaced with normalized codes in the response.

---

## 8. Configuration and Startup

Every configuration value passes through a Zod schema at import time. A missing or malformed variable **exits the process** rather than surfacing as `undefined` three layers deep at 2am.

Startup order is deliberate: validate config → connect to MongoDB → await index creation → begin listening. Awaiting `Model.init()` matters because Mongoose builds indexes in the background; without it, a request arriving in the first few hundred milliseconds could bypass the unique constraint that enforces idempotency.

Failing to connect to MongoDB is fatal, not logged-and-continued. A server that is up but cannot reach its database is worse than one that is down: health checks pass while every request produces confusing 500s.

**In production**, `autoIndex` would be disabled and `syncIndexes()` run as a deploy step — building indexes at boot on a large collection can block for minutes.

---

## 9. Known Trade-offs

**The worker shares a process with the API.** It competes for the same event loop. With five concurrent courier calls this is nearly all I/O wait, so the impact is small — but a runaway job would degrade API latency, and the two tiers cannot scale independently. Splitting them is a `worker.ts` entry point and a second npm script.

**The MongoDB → Redis dual write is not atomic.** Batch items are persisted before jobs are enqueued (correct ordering — a worker must never find a missing record). But if the process dies between the two, orphaned `PENDING` items exist with no jobs to process them. The **outbox pattern** is the proper fix: write jobs to a Mongo collection in the same transaction as the items, and have a separate publisher move them to Redis.

**Tracking events are appended on every poll, even when the status is unchanged.** Polling every 30 seconds would produce ~2,880 identical rows per order per day. Deduplicating against the last recorded status would be a small, high-value change.

**`Number(phone)` in the UrbaneBolt mapper is fragile.** UrbaneBolt's schema expects numeric phone and pincode fields, but `Number("+919876543210")` is `NaN` and leading zeros are lost. A validation regex or an explicit digit-strip in the mapper would close this.

**No authentication.** Out of scope for the assignment, but the API is currently unprotected.

**No automated tests.** The layering was chosen partly for testability — services take no HTTP dependency, adapters sit behind an interface that a fake can implement, and `app.ts` is separated from `server.ts` so supertest can import the app without binding a port. The suites are simply not yet written.
