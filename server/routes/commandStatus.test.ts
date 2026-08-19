import request from 'supertest';
import express from 'express';
import { commandStatusRouter, _resetRequestCountsForTesting } from './commandStatus';

const app = express();
app.use('/api/commands', commandStatusRouter);

beforeEach(() => {
  _resetRequestCountsForTesting();
});

// ---------------------------------------------------------------------------
// Scenario 1: normal success path (R1 AC1)
// ---------------------------------------------------------------------------
describe('cmd-success \u2014 Queued \u2192 Processing \u2192 Confirmed (R1 AC1)', () => {
  test('first poll: state is queued with queuePosition = 1', async () => {
    const res = await request(app).get('/api/commands/cmd-success/status');
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('queued');
    expect(res.body.queuePosition).toBe(1);
    expect(res.body.updatedAt).toBeDefined();
  });

  test('second poll: state is processing, queuePosition is null', async () => {
    await request(app).get('/api/commands/cmd-success/status'); // advance to index 1
    const res = await request(app).get('/api/commands/cmd-success/status');
    expect(res.body.state).toBe('processing');
    expect(res.body.queuePosition).toBeNull();
  });

  test('third poll: state is confirmed, queuePosition is null', async () => {
    await request(app).get('/api/commands/cmd-success/status');
    await request(app).get('/api/commands/cmd-success/status');
    const res = await request(app).get('/api/commands/cmd-success/status');
    expect(res.body.state).toBe('confirmed');
    expect(res.body.queuePosition).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Scenario 2: command failure (R1 AC2)
// ---------------------------------------------------------------------------
describe('cmd-fail \u2014 reaches Failed state with errorMessage (R1 AC2)', () => {
  test('final state is failed with a non-empty errorMessage', async () => {
    await request(app).get('/api/commands/cmd-fail/status'); // queued
    await request(app).get('/api/commands/cmd-fail/status'); // processing
    const res = await request(app).get('/api/commands/cmd-fail/status'); // failed
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('failed');
    expect(typeof res.body.errorMessage).toBe('string');
    expect(res.body.errorMessage.length).toBeGreaterThan(0);
    expect(res.body.queuePosition).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Scenario 3: queue backlog visibility (R2 AC)
// ---------------------------------------------------------------------------
describe('cmd-backlog \u2014 queue backlog visibility (R2 AC)', () => {
  test('first poll: state is queued with queuePosition \u22652 (backlog distinguishable from unregistered)', async () => {
    const res = await request(app).get('/api/commands/cmd-backlog/status');
    expect(res.status).toBe(200);
    expect(res.body.state).toBe('queued');
    expect(res.body.queuePosition).toBeGreaterThanOrEqual(2);
  });

  test('processing state: queuePosition is null (unambiguous \u2014 no longer in queue)', async () => {
    await request(app).get('/api/commands/cmd-backlog/status'); // index 0: queued/3
    await request(app).get('/api/commands/cmd-backlog/status'); // index 1: queued/2
    const res = await request(app).get('/api/commands/cmd-backlog/status'); // index 2: processing
    expect(res.body.state).toBe('processing');
    expect(res.body.queuePosition).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Schema and edge cases
// ---------------------------------------------------------------------------
describe('response schema', () => {
  test('every response includes state and updatedAt fields', async () => {
    const res = await request(app).get('/api/commands/cmd-success/status');
    expect(['queued', 'processing', 'confirmed', 'failed']).toContain(res.body.state);
    expect(typeof res.body.updatedAt).toBe('string');
    expect(res.body.updatedAt.length).toBeGreaterThan(0);
  });

  test('unknown command IDs return 200 with a valid queued response', async () => {
    const res = await request(app).get('/api/commands/unknown-xyz-999/status');
    expect(res.status).toBe(200);
    expect(['queued', 'processing', 'confirmed', 'failed']).toContain(res.body.state);
    expect(res.body.updatedAt).toBeDefined();
  });
});
