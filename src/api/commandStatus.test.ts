import { startStatusPolling, StatusResponse } from './commandStatus';

const baseResponse: StatusResponse = {
  state: 'queued',
  queuePosition: 1,
  updatedAt: '2026-08-19T10:00:00Z',
};

function mockFetch(response: object) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve(response),
  } as unknown as Response);
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('startStatusPolling', () => {
  test('immediately calls fetch on start', async () => {
    mockFetch(baseResponse);
    const onUpdate = jest.fn();
    const cleanup = startStatusPolling({ commandId: 'cmd-1', onUpdate, intervalMs: 1000 });

    // fetch is called synchronously before the first await
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith('/api/commands/cmd-1/status');
    cleanup();
  });

  test('calls fetch again after each interval elapses (R1 AC1 \u2014 live update)', async () => {
    mockFetch(baseResponse);
    const onUpdate = jest.fn();
    const cleanup = startStatusPolling({ commandId: 'cmd-2', onUpdate, intervalMs: 500 });

    expect(global.fetch).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(500);
    expect(global.fetch).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(500);
    expect(global.fetch).toHaveBeenCalledTimes(3);

    cleanup();
  });

  test('stops polling after cleanup is called', async () => {
    mockFetch(baseResponse);
    const onUpdate = jest.fn();
    const cleanup = startStatusPolling({ commandId: 'cmd-3', onUpdate, intervalMs: 500 });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    cleanup();

    jest.advanceTimersByTime(2000);
    // No additional calls after cleanup
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('calls onUpdate with the response payload', async () => {
    const confirmedResponse: StatusResponse = {
      state: 'confirmed',
      queuePosition: null,
      updatedAt: '2026-08-19T10:00:00Z',
    };
    mockFetch(confirmedResponse);
    const onUpdate = jest.fn();
    const cleanup = startStatusPolling({ commandId: 'cmd-4', onUpdate, intervalMs: 1000 });

    // Flush the async fetch resolution
    await Promise.resolve();
    await Promise.resolve();

    expect(onUpdate).toHaveBeenCalledWith(confirmedResponse);
    cleanup();
  });

  test('calls onError when fetch rejects', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network failure'));
    const onUpdate = jest.fn();
    const onError = jest.fn();
    const cleanup = startStatusPolling({ commandId: 'cmd-5', onUpdate, onError, intervalMs: 1000 });

    await Promise.resolve();
    await Promise.resolve();

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Network failure' }),
    );
    expect(onUpdate).not.toHaveBeenCalled();
    cleanup();
  });
});
