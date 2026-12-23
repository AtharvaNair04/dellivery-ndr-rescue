# Architecture

```mermaid
flowchart LR
  TMS -->|Paginated NDR poll| Server
  Evaluator -->|Optional eval endpoints| Server
  Customer <-->|Web chat| Server
  Ops <-->|Queue and takeover| Server
  Server -->|Confirmed, idempotent actions| TMS
  Server <--> SQLite
```

SQLite stores each conversation and ordered timeline as JSON. The shipment key combines the tenant, AWB and NDR ID. The operations table stores a stable write token and completion marker. The app stores no TMS phone number or customer name. Messages and corrected addresses are private operational data behind ops access or the customer’s unguessable chat URL. Evaluation sandbox keys are held in memory. A start request with the same key rebinds an existing evaluation conversation after a restart.

The TMS client uses a per-key request budget and bounded retries. A conversation lock serializes customer replies, reminders and operator actions. This implementation targets one long-running process with a persistent disk. Multiple workers would require shared locking, rate limiting and scheduling. The parser uses explicit intent and field extraction, with confirmation before a TMS write. This avoids transferring private data to a model and gives predictable failure modes, at the cost of coverage on unfamiliar phrasing.

The browser chat begins when an NDR is imported. A real outbound channel would deliver a signed link or chat message and provide delivery receipts and contact-wide opt-out. The web pilot suppresses later automated messages for an opted-out shipment. The ops rescue percentage counts recorded re-attempt, address and prepaid resolutions divided by contacted conversations. Delivery completion needs downstream TMS events.
