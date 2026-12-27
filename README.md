# Dellivery NDR Rescue

A multilingual delivery exception workflow with a browser chat, sandbox TMS integration and an ops console. Supports English, Hinglish, Hindi and Tamil.

## Run locally

Use Node.js 24 or newer. Copy `.env.example` to `.env` and run:

```powershell
Copy-Item .env.example .env
node --env-file=.env server.mjs
```

Open [the local console](http://localhost:3000), start a demo for a failure reason and language, and open its customer chat in another tab. Demo mode requires no login or TMS key and simulates writes. Try “tomorrow morning” followed by “yes” on a valid date, or choose an address issue and send a house number, street, landmark and pincode.

## Sandbox and deployment

Set `DEMO_MODE=false` and choose a strong `OPS_TOKEN`. Use it to sign into the console. Configure `TMS_API_KEY` for polling. Set `ENABLE_EVAL=true` to expose the requested evaluator hooks. Those hooks accept the caller’s sandbox key independently of the polling key. See [the sandbox API docs](https://d2fx6o52qv8n2b.cloudfront.net/).

Run the Dockerfile on a Node-compatible host with HTTPS, a persistent disk at `DATA_DIR` and one always-on instance. Set its health check to `/health`. Keep keys and tokens in the host’s environment. The browser chat requires distributing its URL to the customer. No provider-side outbound WhatsApp messaging is configured.

## Eval API

- `POST /api/eval/conversations` accepts `{"awb":"…","tms_api_key":"…"}` and returns `conversation_id` and `messages`.
- `POST /api/eval/conversations/{id}/messages` accepts `{"text":"…"}` and returns `messages` after the action completes.

Run `node eval.mjs path/to/sample_conversations.jsonl` against the supplied pack. The offline harness uses a fixed IST date, a stubbed serviceability response and no TMS writes. It reports decisions and structured fields separately.

## Feature status

Polling, conversation confirmation, live sandbox write-back client, timeline, takeover, one reminder, opt-out and process-level rate limiting are implemented. Offline eval is included. Rescue actions are observable in the console. Verified incremental rescue cost, voice calls, per-brand configuration and production channel delivery are pending.

## AI usage log

OpenAI Codex authored the initial implementation, tests and documentation from the supplied brief and sandbox API reference. The runtime uses local rules and sends no data to a language model.

## Submission summary draft

Dellivery NDR Rescue helps customers resolve failed deliveries through an English, Hindi, Hinglish or Tamil web chat and gives ops a shared timeline and takeover controls.
A Node.js and SQLite service polls the TMS, confirms structured outcomes, and writes them with stable idempotency keys.
The next pilot step is to connect an outbound channel and measure completed deliveries and returns against a matched comparison cohort.

## Vercel Hobby deployment

Import the repo into a Hobby project using the Other preset and the repo root. Connect a Neon Free Postgres database and set its pooled connection string as `DATABASE_URL` for production. Set `DEMO_MODE=true` for an isolated public demo, `ENABLE_EVAL=true` for the evaluator, and independently generated `EVAL_KEY_SECRET` and `CRON_SECRET` values. Generate each with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep these values in the Vercel dashboard. The evaluation secret must stay stable across deployments so pending conversations retain access to their encrypted sandbox keys.

The web console and customer chat process overdue reminders when opened. Vercel Hobby also invokes the bearer-protected `GET /api/maintenance` daily. Use a free external HTTP scheduler with `Authorization: Bearer <CRON_SECRET>` for more timely unattended reminders. If `TMS_API_KEY` is set, each maintenance request additionally fetches one page from the tenant's open NDR feed and advances its persisted cursor. Keep `TMS_API_KEY` unset for the public demo. Evaluation hooks accept evaluator-supplied sandbox keys and preserve the original routes. Local use continues with `node server.mjs` and SQLite when `DATABASE_URL` is unset.
