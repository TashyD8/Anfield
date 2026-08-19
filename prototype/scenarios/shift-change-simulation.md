# Shift-Change Simulation Walkthroughs

These scenarios map directly to the acceptance criteria for R1 and R2 from
the Teach Pendant PRD. Run the mock server first:

```bash
npm run start:server
```

---

## Scenario 1: Single operator success path

**Validates:** R1 AC1 — UI progresses Queued → Processing → Confirmed
without the operator resubmitting.

**Setup:** The `CommandStatusBadge` component is mounted with
`commandId="cmd-success"` and a 2 s polling interval.

**Step-by-step:**

| Step | Operator action | UI state | queuePosition | Notes |
|---|---|---|---|---|
| 1 | Operator submits a route override | **Queued** | 1 | Immediate acknowledgment; operator knows command registered |
| 2 | 2 s later (next poll) | **Processing** | — | Command is being executed; operator has no reason to resubmit |
| 3 | Next poll | **Confirmed** | — | Command accepted; operator workflow continues |

**Expected outcome:** Operator never resubmits. Badge provides unambiguous
progression. Eliminates the feedback void that drives the latency spiral.

**curl walkthrough:**

```bash
# Poll 1
curl http://localhost:3001/api/commands/cmd-success/status
# → {"state":"queued","queuePosition":1,"updatedAt":"..."}

# Poll 2 (~2 s later in real usage; repeat immediately for prototype)
curl http://localhost:3001/api/commands/cmd-success/status
# → {"state":"processing","queuePosition":null,"updatedAt":"..."}

# Poll 3
curl http://localhost:3001/api/commands/cmd-success/status
# → {"state":"confirmed","queuePosition":null,"updatedAt":"..."}
```

---

## Scenario 2: Command failure with retry guidance

**Validates:** R1 AC2 — If a command fails, the UI displays Failed with a
human-readable reason and guidance on whether/when to retry.

**Setup:** Mount `CommandStatusBadge` with `commandId="cmd-fail"`.

**Step-by-step:**

| Step | Operator action | UI state | Displayed text | Notes |
|---|---|---|---|---|
| 1 | Operator submits route override | **Queued** | Position in queue: 1 | Acknowledged |
| 2 | 2 s later | **Processing** | — | In progress |
| 3 | Next poll | **Failed** | "Robot unreachable — connection timed out" + retry guidance | Operator knows exactly why it failed and can safely resubmit |

**Expected outcome:** Operator sees a specific failure reason and clear
guidance. No ambiguity about whether to retry.

**curl walkthrough:**

```bash
curl http://localhost:3001/api/commands/cmd-fail/status
# → {"state":"queued","queuePosition":1,...}

curl http://localhost:3001/api/commands/cmd-fail/status
# → {"state":"processing","queuePosition":null,...}

curl http://localhost:3001/api/commands/cmd-fail/status
# → {"state":"failed","queuePosition":null,"errorMessage":"Robot unreachable — connection timed out",...}
```

---

## Scenario 3: Shift-change concurrency — queue backlog visibility

**Validates:** R2 AC — Under shift-change concurrency conditions, operators
can see that a command is pending due to queue backlog (vs. "no action taken").

**Setup:**
- Operator A submits a route override (represented by `cmd-success`).
- Operator B submits a concurrent override seconds later (represented by
  `cmd-backlog`, which starts with `queuePosition: 3`).

**Step-by-step:**

| Step | Actor | UI state | queuePosition | Operator understanding |
|---|---|---|---|---|
| 1 | Operator B submits | **Queued** | **3** | "My command is registered; there are 2 commands ahead of me in the queue" |
| 2 | 2 s later | **Queued** | 2 | "Queue is draining; still registered" |
| 3 | 2 s later | **Processing** | — | "My command is now executing" |
| 4 | 2 s later | **Confirmed** | — | "Complete" |

**Expected outcome:** Operator B does NOT resubmit because they can see
their command is queued (not absent). This directly addresses the shift-change
latency spiral: operators who know their command is in the backlog wait
instead of resubmitting.

**curl walkthrough:**

```bash
# First poll: queue backlog visible
curl http://localhost:3001/api/commands/cmd-backlog/status
# → {"state":"queued","queuePosition":3,...}

# Queue draining
curl http://localhost:3001/api/commands/cmd-backlog/status
# → {"state":"queued","queuePosition":2,...}

curl http://localhost:3001/api/commands/cmd-backlog/status
# → {"state":"processing","queuePosition":null,...}

curl http://localhost:3001/api/commands/cmd-backlog/status
# → {"state":"confirmed","queuePosition":null,...}
```

---

## Limitations to discuss during review

- The mock uses hardcoded progressions; real backend state transitions may
  have additional intermediate states, error modes, or race conditions.
- Queue position counts are simulated; a real implementation would reflect
  actual queue depth from the backend.
- The polling interval (2 s default) is a starting point; production should
  evaluate WebSocket or SSE for lower latency under high concurrency.
- Two operators with conflicting destinations are NOT simulated here
  (R4/R5 are out of prototype scope).
