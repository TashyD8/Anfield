# Command Status UI Feedback & Queue Visibility Prototype

**PRD scope:** R1 (command status indicator) and R2 (queue position/depth) only.  
**Repository:** `TashyD8/Anfield` — branch `prototype/teach-pendant-status-r1-r2`  
**Notion Prototype Task:** https://app.dev.notion.com/p/3c1dd21579b281a1ac3dc5ad0345a275  
**Finalized PRD:** https://app.dev.notion.com/p/8195311ee55846ee8d60da66dc3cd020

---

## What this prototype validates

Operators resubmit route commands because the Teach Pendant console gives no
feedback on whether a command is queued, processing, confirmed, or failed.
This drives latency spirals at shift-change concurrency windows and has been
escalated as safety-adjacent by FleetOps.

This prototype answers one question before committing to a larger
architectural change:

> Can a lightweight polling-based integration surface real-time command
> state transitions and queue depth — and does that provide the unambiguous
> operator feedback needed to eliminate the resubmission behaviour described
> in R1 and R2?

---

## Prerequisites

- Node.js 18+
- npm 9+

---

## Setup

```bash
npm install
```

---

## Run tests

```bash
npm test
```

Expected output: all tests passing across three suites:

| Suite | Tests | Coverage |
|---|---|---|
| `server` | 7 | Mock endpoint schema, state progressions, edge cases |
| `client` (API) | 5 | Polling layer: immediate call, interval, cleanup, error handling |
| `client` (component) | 10 | All four state renderings, queue position visibility, polling lifecycle |

---

## Run the mock server

```bash
npm run start:server
```

The server starts on `http://localhost:3001` and exposes three scenario
endpoints. Poll each one repeatedly to observe state progression.

---

## Scenario walkthroughs

See [`prototype/scenarios/shift-change-simulation.md`](scenarios/shift-change-simulation.md)
for detailed step-by-step walkthroughs. Quick reference:

### Scenario 1 — Single operator: success path (validates R1 AC1)

Poll `GET /api/commands/cmd-success/status` three times:

```bash
curl http://localhost:3001/api/commands/cmd-success/status
# {"state":"queued","queuePosition":1,"updatedAt":"..."}

curl http://localhost:3001/api/commands/cmd-success/status
# {"state":"processing","queuePosition":null,"updatedAt":"..."}

curl http://localhost:3001/api/commands/cmd-success/status
# {"state":"confirmed","queuePosition":null,"updatedAt":"..."}
```

Observation: the badge progresses Queued → Processing → Confirmed
without the operator resubmitting. Satisfies **R1 AC1**.

### Scenario 2 — Command failure (validates R1 AC2)

Poll `GET /api/commands/cmd-fail/status` three times:

```bash
curl http://localhost:3001/api/commands/cmd-fail/status
# {"state":"queued","queuePosition":1,...}

curl http://localhost:3001/api/commands/cmd-fail/status
# {"state":"processing","queuePosition":null,...}

curl http://localhost:3001/api/commands/cmd-fail/status
# {"state":"failed","queuePosition":null,"errorMessage":"Robot unreachable...",...}
```

Observation: the badge shows Failed with a human-readable reason and
retry guidance. Satisfies **R1 AC2**.

### Scenario 3 — Shift-change concurrent submission (validates R2 AC)

Poll `GET /api/commands/cmd-backlog/status`:

```bash
curl http://localhost:3001/api/commands/cmd-backlog/status
# {"state":"queued","queuePosition":3,...}
```

Observation: the badge shows `Position in queue: 3`, meaning the operator
can see their command is pending due to backlog (not unregistered). This
distinguishes "pending in queue" from "no action taken". Satisfies **R2 AC**.

---

## Requirement and acceptance-criteria mapping

| Requirement | Acceptance criterion | Test(s) | Scenario |
|---|---|---|---|
| R1 | After submitting, UI shows Queued → Processing → Confirmed without resubmit | `renders "Queued"`, `renders "Processing"`, `renders "Confirmed"`, `calls fetch again after interval` | Scenario 1 |
| R1 AC2 | Failed state shows human-readable reason and retry guidance | `renders "Failed" with error message and retry guidance`, `cmd-fail reaches Failed with errorMessage` | Scenario 2 |
| R2 AC | Under concurrency, operator can see queue backlog (position ≥2) vs. unregistered | `renders queue position when queued`, `queue position not shown for processing/confirmed/failed`, `cmd-backlog: queuePosition ≥2 on first poll` | Scenario 3 |

---

## Known limitations

1. **Polling vs. WebSocket/SSE** — This prototype uses 2 s polling for simplicity.
   Production should evaluate WebSocket or Server-Sent Events to reduce latency
   and backend load under high concurrency.

2. **Mock state progressions** — The mock endpoint uses hardcoded state
   transitions. The real backend state machine may have additional states,
   edge cases, or error modes that are not exercised here. Engineering must
   validate state-machine coverage before real integration.

3. **React/TypeScript assumption** — The component defaults to React 18 +
   TypeScript because the actual Teach Pendant App framework was not confirmed
   before build approval. If the stack differs, the component needs to be
   reimplemented for the target framework.

4. **Node.js/Express assumption** — The mock endpoint defaults to
   Node.js/Express. Production backend runtime not confirmed.

5. **R3–R6 are out of scope** — Idempotency, conflict detection, supervisor
   priority routing, and the queue-status API require separate scoping and
   approval before prototyping.

6. **No production deployment** — This prototype is not deployed anywhere.
   It runs locally for review purposes only.

---

## Traceability chain

```
Accepted Product Signal (ROBO-2234, ROBO-2891, Gong FleetOps)
  └─ Finalized PRD (R1, R2 requirements + acceptance criteria)
      └─ Notion Prototype Task (plan, approval record)
          └─ branch: prototype/teach-pendant-status-r1-r2
              └─ draft pull request → human review
```
