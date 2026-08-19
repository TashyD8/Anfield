import { Router, Request, Response } from 'express';

export type CommandState = 'queued' | 'processing' | 'confirmed' | 'failed';

export interface StatusResponseBody {
  state: CommandState;
  /** Queue position when state is 'queued'; null otherwise. */
  queuePosition: number | null;
  /** ISO timestamp of when this status was generated. */
  updatedAt: string;
  /** Human-readable failure reason; only present when state is 'failed'. */
  errorMessage?: string;
}

/**
 * Hardcoded state progressions for the three prototype scenarios.
 *
 * Each entry defines the ordered sequence of states a command moves through.
 * State is determined by how many times that command ID has been polled —
 * index advances with each request, clamped at the last step.
 *
 * Production: replace with real command-state backend queries.
 */
const PROTOTYPE_PROGRESSIONS: Record<string, Omit<StatusResponseBody, 'updatedAt'>[]> = {
  /** Scenario 1 (R1 AC1): normal success path */
  'cmd-success': [
    { state: 'queued', queuePosition: 1 },
    { state: 'processing', queuePosition: null },
    { state: 'confirmed', queuePosition: null },
  ],
  /** Scenario 2 (R1 AC2): command failure with human-readable reason */
  'cmd-fail': [
    { state: 'queued', queuePosition: 1 },
    { state: 'processing', queuePosition: null },
    {
      state: 'failed',
      queuePosition: null,
      errorMessage: 'Robot unreachable \u2014 connection timed out',
    },
  ],
  /**
   * Scenario 3 (R2 AC): second concurrent submission shows queue backlog.
   * First poll returns queuePosition = 3 so the operator can see their
   * command is pending due to backlog (not unregistered).
   */
  'cmd-backlog': [
    { state: 'queued', queuePosition: 3 },
    { state: 'queued', queuePosition: 2 },
    { state: 'processing', queuePosition: null },
    { state: 'confirmed', queuePosition: null },
  ],
};

/** Per-command-ID poll counters; drives state progression. */
const requestCounts: Record<string, number> = {};

/** @internal Use only in test files to reset progression state between tests. */
export function _resetRequestCountsForTesting(): void {
  Object.keys(requestCounts).forEach(key => delete requestCounts[key]);
}

export const commandStatusRouter = Router();

commandStatusRouter.get('/:id/status', (req: Request, res: Response) => {
  const { id } = req.params;
  const progression = PROTOTYPE_PROGRESSIONS[id];

  if (!progression) {
    // Unknown IDs: return a default queued response so prototype exploration
    // works for any arbitrary command ID.
    const body: StatusResponseBody = {
      state: 'queued',
      queuePosition: 1,
      updatedAt: new Date().toISOString(),
    };
    return res.status(200).json(body);
  }

  requestCounts[id] = (requestCounts[id] ?? 0) + 1;
  const index = Math.min(requestCounts[id] - 1, progression.length - 1);
  const step = progression[index];

  const body: StatusResponseBody = { ...step, updatedAt: new Date().toISOString() };
  return res.status(200).json(body);
});
