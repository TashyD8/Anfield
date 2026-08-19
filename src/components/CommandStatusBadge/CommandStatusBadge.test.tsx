import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { CommandStatusBadge } from './CommandStatusBadge';

// Prevent real network calls; override per test
function mockFetch(response: object) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve(response),
  } as unknown as Response);
}

afterEach(() => {
  jest.restoreAllMocks();
});

// Use a large interval so the component only polls once during each test.
const ONCE_PER_TEST = 60_000;

// ---------------------------------------------------------------------------
// State rendering — R1 AC1, R1 AC2
// ---------------------------------------------------------------------------
describe('CommandStatusBadge — state rendering', () => {
  test('renders "Queued" label when state is queued (R1 AC1)', async () => {
    mockFetch({ state: 'queued', queuePosition: 1, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-001" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('state-label')).toHaveTextContent('Queued'),
    );
  });

  test('renders "Processing" label when state is processing (R1 AC1)', async () => {
    mockFetch({ state: 'processing', queuePosition: null, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-002" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('state-label')).toHaveTextContent('Processing'),
    );
  });

  test('renders "Confirmed" label when state is confirmed (R1 AC1)', async () => {
    mockFetch({ state: 'confirmed', queuePosition: null, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-003" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('state-label')).toHaveTextContent('Confirmed'),
    );
  });

  test(
    'renders "Failed" label, error message, and retry guidance when state is failed (R1 AC2)',
    async () => {
      mockFetch({
        state: 'failed',
        queuePosition: null,
        updatedAt: '',
        errorMessage: 'Robot unreachable \u2014 connection timed out',
      });
      render(<CommandStatusBadge commandId="cmd-004" pollingIntervalMs={ONCE_PER_TEST} />);
      await waitFor(() => {
        expect(screen.getByTestId('state-label')).toHaveTextContent('Failed');
        expect(screen.getByTestId('error-message')).toHaveTextContent(
          'Robot unreachable \u2014 connection timed out',
        );
        expect(screen.getByTestId('retry-guidance')).toBeInTheDocument();
      });
    },
  );
});

// ---------------------------------------------------------------------------
// Queue position visibility — R2 AC
// ---------------------------------------------------------------------------
describe('CommandStatusBadge — queue position', () => {
  test('renders queue position when state is queued and queuePosition > 0 (R2 AC)', async () => {
    mockFetch({ state: 'queued', queuePosition: 3, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-005" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('queue-position')).toHaveTextContent('Position in queue: 3'),
    );
  });

  test('does not render queue position when state is processing (R2 AC)', async () => {
    mockFetch({ state: 'processing', queuePosition: null, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-006" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('state-label')).toHaveTextContent('Processing'),
    );
    expect(screen.queryByTestId('queue-position')).not.toBeInTheDocument();
  });

  test('does not render queue position when state is confirmed (R2 AC)', async () => {
    mockFetch({ state: 'confirmed', queuePosition: null, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-007" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('state-label')).toHaveTextContent('Confirmed'),
    );
    expect(screen.queryByTestId('queue-position')).not.toBeInTheDocument();
  });

  test('does not render queue position when state is failed (R2 AC)', async () => {
    mockFetch({ state: 'failed', queuePosition: null, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-008" pollingIntervalMs={ONCE_PER_TEST} />);
    await waitFor(() =>
      expect(screen.getByTestId('state-label')).toHaveTextContent('Failed'),
    );
    expect(screen.queryByTestId('queue-position')).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Polling lifecycle — R1 AC1 (live update without operator resubmit)
// ---------------------------------------------------------------------------
describe('CommandStatusBadge — polling lifecycle', () => {
  test('sets up interval polling at the configured rate (R1 AC1 \u2014 live update)', () => {
    const setIntervalSpy = jest.spyOn(global, 'setInterval');
    mockFetch({ state: 'queued', queuePosition: 1, updatedAt: '' });
    render(<CommandStatusBadge commandId="cmd-poll" pollingIntervalMs={750} />);
    expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 750);
  });

  test('clears polling interval on unmount (safeguard against stale polling)', () => {
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
    mockFetch({ state: 'confirmed', queuePosition: null, updatedAt: '' });
    const { unmount } = render(
      <CommandStatusBadge commandId="cmd-cleanup" pollingIntervalMs={ONCE_PER_TEST} />,
    );
    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});
