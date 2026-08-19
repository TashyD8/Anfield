import React from 'react';

export type CommandState = 'queued' | 'processing' | 'confirmed' | 'failed';

export interface CommandStatusBadgeProps {
  /** The command ID to poll status for. */
  commandId: string;
  /** How frequently to poll the status endpoint, in milliseconds. Defaults to 2000. */
  pollingIntervalMs?: number;
  /** Called every time a new status is received from the endpoint. */
  onStatusChange?: (state: CommandState) => void;
}

interface StatusResponse {
  state: CommandState;
  queuePosition: number | null;
  updatedAt: string;
  errorMessage?: string;
}

const STATE_LABELS: Record<CommandState, string> = {
  queued: 'Queued',
  processing: 'Processing',
  confirmed: 'Confirmed',
  failed: 'Failed',
};

const STATE_STYLES: Record<CommandState, React.CSSProperties> = {
  queued: { backgroundColor: '#FEF3C7', color: '#92400E', border: '1px solid #FCD34D' },
  processing: { backgroundColor: '#DBEAFE', color: '#1E40AF', border: '1px solid #93C5FD' },
  confirmed: { backgroundColor: '#D1FAE5', color: '#065F46', border: '1px solid #6EE7B7' },
  failed: { backgroundColor: '#FEE2E2', color: '#991B1B', border: '1px solid #FCA5A5' },
};

/**
 * Polls GET /api/commands/:id/status at `pollingIntervalMs` and renders
 * the current command state with appropriate visual treatment.
 *
 * Prototype scope: validates R1 (Queued/Processing/Confirmed/Failed) and
 * R2 (queue-position indicator) from the Teach Pendant PRD.
 */
export function CommandStatusBadge({
  commandId,
  pollingIntervalMs = 2000,
  onStatusChange,
}: CommandStatusBadgeProps): React.ReactElement {
  const [status, setStatus] = React.useState<StatusResponse | null>(null);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/commands/${commandId}/status`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: StatusResponse = await res.json();
        if (!cancelled) {
          setStatus(data);
          setFetchError(null);
          onStatusChange?.(data.state);
        }
      } catch (err) {
        if (!cancelled) {
          setFetchError(err instanceof Error ? err.message : 'Unknown error');
        }
      }
    };

    poll();
    const intervalId = setInterval(poll, pollingIntervalMs);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commandId, pollingIntervalMs]);

  if (fetchError) {
    return (
      <div
        data-testid="command-status-badge"
        data-state="error"
        style={{ padding: '8px', color: '#991B1B', fontFamily: 'sans-serif' }}
      >
        Status unavailable: {fetchError}
      </div>
    );
  }

  if (!status) {
    return (
      <div
        data-testid="command-status-badge"
        data-state="loading"
        style={{ padding: '8px', color: '#6B7280', fontFamily: 'sans-serif' }}
      >
        Loading status…
      </div>
    );
  }

  const { state, queuePosition, errorMessage } = status;

  const containerStyle: React.CSSProperties = {
    display: 'inline-flex',
    flexDirection: 'column',
    gap: '4px',
    padding: '8px 12px',
    borderRadius: '6px',
    fontFamily: 'sans-serif',
    fontSize: '14px',
    fontWeight: 500,
    ...STATE_STYLES[state],
  };

  return (
    <div data-testid="command-status-badge" data-state={state} style={containerStyle}>
      <span data-testid="state-label">{STATE_LABELS[state]}</span>

      {/* R2: queue position — only shown when queued and position is known */}
      {state === 'queued' && queuePosition !== null && queuePosition > 0 && (
        <span
          data-testid="queue-position"
          style={{ fontSize: '12px', fontWeight: 400 }}
        >
          Position in queue: {queuePosition}
        </span>
      )}

      {/* R1 AC2: failed state with reason and retry guidance */}
      {state === 'failed' && (
        <>
          {errorMessage && (
            <span
              data-testid="error-message"
              style={{ fontSize: '12px', fontWeight: 400 }}
            >
              {errorMessage}
            </span>
          )}
          <span
            data-testid="retry-guidance"
            style={{ fontSize: '12px', fontWeight: 400 }}
          >
            You may safely resubmit this command.
          </span>
        </>
      )}
    </div>
  );
}
