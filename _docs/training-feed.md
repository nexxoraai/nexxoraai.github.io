# Connect NEXXORA AI CORE to AI Training Live

Both the homepage and /training/ read the same JSON snapshot. The checked-in training/feed.json is a dated manual report. Keep source "report" until real telemetry is available.

## Connect a read-only exporter

1. Read existing CORE progress summaries or heartbeat records on the training computer. Run the exporter separately. Leave the training loop, trading settings, scheduled jobs and reserved exam data untouched.
2. Build an allowlisted snapshot using the fields below. Publish only public aggregates. Never upload logs, paths, identifiers, credentials, wallets, positions, individual forecasts, raw market records, model weights or exam data. All JSON fields are public even if the UI ignores them.
3. For live updates, use an authenticated HTTPS writer on a trusted service that atomically replaces a validated snapshot. Keep secrets on the writer. Serve only GET to browsers with JSON content type, no credentials, no-store and CORS permission for https://nexxora.dev if cross-origin. GitHub Pages serves static files and cannot accept a POST. Use a proxy at /training/feed.json or replace that URL in training/feed.js with the absolute HTTPS read URL. Avoid per-minute commits to the public site.
4. Send a snapshot every 30–60 seconds while fresh CORE observations exist. Set observedAt from the actual observation. Never renew timestamps by rereading an old file. The browser polls once per minute while visible and marks CORE offline after 180 seconds or on a failed request. The minute query parameter is for cache control.
5. Before switching over, compare counts and timestamps against CORE. Verify both pages, EN/RU, offline recovery and data minimization. Stop only the exporter to test stale data. Keep a rollback to the dated report.

## Snapshot version 1

Use a JSON object with the following fields. Omit unknown optional fields. Zero is a measurement.

| Field | Value |
| --- | --- |
| version | Integer 1 |
| source | "core" for automated observations or "report" for manual records |
| observedAt | ISO 8601 timestamp with Z or explicit UTC offset. The UI displays Europe/Riga time. Keep clocks synchronized. |
| status | Required for core. TRAINING, ANALYZING, VALIDATING, WAITING, PAUSED, ERROR, COMPLETED or OFFLINE. COMPLETED requires all months complete. |
| total, completed | Integer historical month counts. Total is 1–1200. Completed is 0 through total. |
| currentMonth | Optional YYYY-MM of the next unfinished month in focus. Omit when all months are complete. |
| horizonCount | Optional number of forecast horizons |
| ticksAvailable, ticksProcessed, samples, features, cycles, checkpoints, elapsedSeconds, etaSeconds | Optional nonnegative integer aggregates for this run |
| horizons | Optional list of objects with minutes and optional training and validation objects |
| history | Optional list of earlier snapshots for the same run with observedAt, completed, total and optional samples, ticksProcessed, cycles and validation. Include bounded, downsampled history in each response. The client adds the latest snapshot. |
| validation | Optional aggregate independent validation accuracy and errorRate for the history chart. Only supply measured results with a positive evaluated count. |
| events | Optional list of objects with at (timestamp) and code. Use only PROCESS, ANALYZE, EVALUATE, TRAIN, CHECKPOINT, MONTH, VALIDATE or PREPARE. |

Each horizon has a positive integer minutes value. Both training and validation may contain samples, evaluated, accuracy, errorRate and deltaPP. Supply evaluated greater than zero to show rates. Use percentages from 0 to 100 and signed percentage points for the accuracy change versus the previous comparable evaluation. Keep independent validation separate from training. Never invent missing figures or infer performance from training progress.
