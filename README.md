# courier_platform

A multi-courier integration platform: a backend service exposing one unified, courier-agnostic REST API for creating, tracking, and cancelling shipments across multiple courier partners. Adding a new courier requires one new file and one line in the registry — no changes to routes, controllers, services, or DTOs.

**UrbaneBolt** is the first concrete integration. A **MockCourier** adapter ships alongside it to demonstrate the pluggable design and to allow end-to-end testing without a live courier account.

---

## Tech Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js (ESM) |
| Language | TypeScript (`NodeNext` module resolution) |
| Framework | Express 5 |
| Database | MongoDB with Mongoose |
| Queue | BullMQ on Redis |
| Validation | Zod |
| HTTP client | Axios, with interceptors for auth and retry |

---

## Prerequisites

- Node.js 20+
- MongoDB 7.x **running as a replica set**
- Redis 7+

### MongoDB as a replica set

Multi-document transactions require replica-set mode. A single-node replica set is fine for local development.

Add to `mongod.conf`:

```yaml
replication:
  replSetName: rs0
```

Start it, then initiate once:

```bash
mongod --config $(brew --prefix)/etc/mongod.conf
```

```bash
# separate terminal, one time only
mongosh
> rs.initiate()
```

The prompt should read `rs0 [direct: primary]`.

### Redis

```bash
redis-server
```

Verify with `redis-cli ping` — expect `PONG`.

---

## Setup

```bash
git clone <repository-url>
cd courier_platform
npm install
cp .env.example .env     # then fill in the values
npm run dev
```

Server starts on `http://localhost:3000`. Verify:

```bash
curl http://localhost:3000/health
```

---

## Environment Variables

All configuration is environment-driven and validated with Zod at boot. **If a required variable is missing or malformed the process exits immediately** rather than starting in a broken state.

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` \| `test` \| `production` |
| `PORT` | no | `3000` | HTTP port |
| `MONGO_URI` | **yes** | — | MongoDB connection string |
| `URBANEBOLT_BASE_URL` | no | `https://uat.urbanebolt.in` | UrbaneBolt API base URL |
| `URBANEBOLT_USERNAME` | **yes** | — | UrbaneBolt account username |
| `URBANEBOLT_PASSWORD` | **yes** | — | UrbaneBolt account password |
| `URBANEBOLT_CUSTOMER_CODE` | **yes** | — | UrbaneBolt customer code |
| `URBANEBOLT_TIMEOUT_MS` | no | `10000` | Per-request timeout |
| `URBANEBOLT_MAX_RETRIES` | no | `3` | HTTP retries on 5xx / network errors |
| `REDIS_HOST` | no | `127.0.0.1` | Redis host |
| `REDIS_PORT` | no | `6379` | Redis port |
| `BULK_WORKER_CONCURRENCY` | no | `5` | Max orders processed in parallel |

> An *absent* key falls back to its default; an *empty* key (`REDIS_PORT=`) does not. Delete unused lines rather than leaving them blank.

---

## Running

```bash
npm run dev     # API + background worker in one process
npm run build   # compile to dist/
```

The queue worker currently runs in the same process as the API. See [DESIGN.md](./DESIGN.md) for the trade-off and how to split it.

---

## API Reference

Base path: `/api/v1`

### `POST /api/v1/orders`

Create a single shipment.

```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{
    "courierPartner": "mockcourier",
    "clientOrderId": "ORD-1001",
    "pickupAddress": {
      "name": "Warehouse Bhopal",
      "phone": "9876543210",
      "addressLine": "Plot 14, MP Nagar Zone 2",
      "city": "Bhopal",
      "state": "Madhya Pradesh",
      "pincode": "462011"
    },
    "deliveryAddress": {
      "name": "Rahul Verma",
      "phone": "9123456780",
      "addressLine": "Flat 302, Green Residency, Baner",
      "city": "Pune",
      "state": "Maharashtra",
      "pincode": "411045"
    },
    "packageDetails": {
      "weightKg": 2.5,
      "length": 30,
      "width": 20,
      "height": 15,
      "declaredValue": 4999
    }
  }'
```

- `201 Created` — a new order was created
- `200 OK` — an order with this `clientOrderId` already existed (idempotent replay)

### `GET /api/v1/orders/:orderId/track`

Fetches the latest status from the courier, appends a tracking event, and updates the order.

Orders already in a terminal state (`DELIVERED`, `CANCELLED`, `FAILED`, `RTO`) return immediately without calling the courier.

```bash
curl http://localhost:3000/api/v1/orders/<orderId>/track
```

### `POST /api/v1/orders/:orderId/cancel`

```bash
curl -X POST http://localhost:3000/api/v1/orders/<orderId>/cancel
```

Returns `409 Conflict` if the order is already terminal.

### `POST /api/v1/orders/bulk`

Accepts 1–100 orders. Returns `202 Accepted` immediately with a `batchId`; processing happens in the background.

```bash
curl -X POST http://localhost:3000/api/v1/orders/bulk \
  -H "Content-Type: application/json" \
  -d '{ "orders": [ /* array of the single-order body above */ ] }'
```

```json
{
  "success": true,
  "data": {
    "batchId": "6a83885f3e366ea57ec87ad4",
    "totalOrders": 5,
    "status": "PROCESSING"
  }
}
```

### `GET /api/v1/orders/bulk/:batchId`

Poll for per-item results.

```json
{
  "success": true,
  "data": {
    "batchId": "6a83885f3e366ea57ec87ad4",
    "totalOrders": 5,
    "status": "COMPLETED",
    "counts": { "pending": 0, "success": 3, "failed": 2 },
    "items": [
      {
        "clientOrderId": "BULK-001",
        "courierPartner": "mockcourier",
        "status": "SUCCESS",
        "orderId": "6a83885f3e366ea57ec87ada",
        "errorCode": null,
        "errorMessage": null
      },
      {
        "clientOrderId": "BULK-FAIL-003",
        "courierPartner": "mockcourier",
        "status": "FAILED",
        "orderId": null,
        "errorCode": "COURIER_ERROR",
        "errorMessage": "Mock Courier: Simulated Failure"
      }
    ]
  }
}
```

`status` is `PROCESSING` while any item is pending, `COMPLETED` once all items have settled.

### `GET /health`

Liveness check.

---

## Error Format

Every endpoint returns the same envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation Failed",
    "details": [
      {
        "code": "too_small",
        "path": ["packageDetails", "weightKg"],
        "message": "Too small: expected number to be >0"
      }
    ]
  }
}
```

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Request body failed schema validation |
| `UNKNOWN_COURIER` | 400 | `courierPartner` not registered; `details` lists supported couriers |
| `ORDER_NOT_FOUND` / `NOT_FOUND` | 404 | Resource does not exist |
| `CONFLICT_ERROR` | 409 | Operation invalid for the resource's current state |
| `COURIER_ERROR` | 502 | Upstream courier rejected the request or was unreachable |
| `INTERNAL_ERROR` | 500 | Unexpected failure; internal details never reach the client |

Raw courier responses are never returned to API consumers. They are persisted on the order (`courierRequest`, `courierResponse`) for audit and debugging only.

---

## Adding a New Courier

**1. Create the adapter** — `src/services/courier/<name>/<name>.adapter.ts`, implementing `CourierAdapter`:

```ts
export class DelhiveryAdapter implements CourierAdapter {
    readonly code = "delhivery";

    createOrder = async (input: NormalizedOrderInput): Promise<CreateOrderResult> => { /* ... */ };
    trackShipment = async (courierOrderId: string, awbNumber: string): Promise<TrackResult> => { /* ... */ };
    cancelOrder = async (courierOrderId: string, awbNumber?: string): Promise<CancelResult> => { /* ... */ };
}
```

Conventionally accompanied by:

- `<name>.client.ts` — HTTP calls and courier-specific auth
- `<name>.mapper.ts` — field translation and status mapping
- `<name>.types.ts` — the courier's own request/response interfaces

**2. Register it** — one entry in `src/services/courier/registry.ts`:

```ts
const adapters: CourierAdapter[] = [
    new MockAdapter(),
    new UrbaneBoltAdapter(),
    new DelhiveryAdapter(),   // ← the only change outside the new folder
];
```

The registry map is built from each adapter's own `code`, so the lookup key cannot drift from the implementation.

**Nothing else changes** — not routes, controllers, services, validators, or the public contract.

---

## Testing Failure Paths

The mock adapter throws whenever `clientOrderId` contains `FAIL`, making partial-failure behaviour easy to exercise:

```json
{ "orders": [
  { "clientOrderId": "BULK-001",      "courierPartner": "mockcourier", "...": "..." },
  { "clientOrderId": "BULK-FAIL-002", "courierPartner": "mockcourier", "...": "..." }
]}
```

Expect one `SUCCESS` and one `FAILED`, with the failed item retried three times (roughly 1s, 2s, 4s apart) before being marked terminal.

---

## Project Structure

```
src/
  config/         env.ts (Zod-validated)
  db/             mongo.ts
  lib/            http.ts — shared axios factory + retry interceptor
  middlewares/    requestLogger, validate, errorHandler
  models/         order, trackingEvent, bulkBatch (+ item)
  repositories/   order, trackingEvent, bulkBatch
  services/
    order.service.ts
    bulk.service.ts
    courier/
      registry.ts
      mock.adapter.ts
      urbanebolt/   client · adapter · mapper
  queues/         connection.ts, bulkOrder.queue.ts
  workers/        bulkOrder.worker.ts
  controllers/    order, bulk
  routes/         order.routes.ts
  validators/     order.validator.ts
  types/          courier, order, urbanebolt, error
  app.ts          Express app (testable in isolation)
  server.ts       bootstrap — connect, build indexes, listen
```

---

## Known Limitations

Documented deliberately rather than hidden:

- **UrbaneBolt UAT returned `503 Service Temporarily Unavailable`** throughout development (confirmed with plain `curl`, independent of this codebase), so the integration is structurally complete but unverified against live responses. The mock adapter covers the end-to-end path.
- **The queue worker shares a process with the API.** Acceptable at this scale; they should be split to scale independently.
- **Dual-write between MongoDB and Redis is not transactional.** If the process dies between persisting batch items and enqueuing jobs, orphaned `PENDING` items result. The outbox pattern is the correct fix.
- **No authentication.** Out of scope for the assignment; the API is currently unprotected.
- **No automated tests.** The layering is deliberately test-friendly, but suites are not yet written.
