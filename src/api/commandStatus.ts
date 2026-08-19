export type CommandState = 'queued' | 'processing' | 'confirmed' | 'failed';

export interface StatusResponse {
  state: CommandState;
  queuePosition: number | null;
  updatedAt: string;
  errorMessage?: string;
}

export interface PollingOptions {
  commandId: string;
  intervalMs?: number;
  onUpdate: (status: StatusResponse) => void;
  onError?: (error: Error) => void;
}

/**
 * Starts polling GET /api/commands/:id/status at `intervalMs` (default 2 s).
 *
 * Returns a cleanup function. Call it to stop polling — e.g. on component
 * unmount or when the command reaches a terminal state.
 *
 * Prototype: validates that a thin polling layer can surface real-time
 * command state transitions without requiring operator resubmission (R1/R2).
 */
export function startStatusPolling({
  commandId,
  intervalMs = 2000,
  onUpdate,
  onError,
}: PollingOptions): () => void {
  let cancelled = false;

  const fetchStatus = async () => {
    try {
      const response = await fetch(`/api/commands/${commandId}/status`);
      if (!response.ok) {
        throw new Error(`Unexpected HTTP status: ${response.status}`);
      }
      const data: StatusResponse = await response.json();
      if (!cancelled) {
        onUpdate(data);
      }
    } catch (err) {
      if (!cancelled) {
        onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  fetchStatus();
  const intervalId = setInterval(fetchStatus, intervalMs);

  return () => {
    cancelled = true;
    clearInterval(intervalId);
  };
}
