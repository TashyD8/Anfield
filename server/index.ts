import express from 'express';
import { commandStatusRouter } from './routes/commandStatus';

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(express.json());
app.use('/api/commands', commandStatusRouter);

app.listen(PORT, () => {
  console.log(`\nPrototype mock server running on http://localhost:${PORT}`);
  console.log('\nAvailable scenario endpoints:');
  console.log('  GET /api/commands/cmd-success/status  \u2014 Scenario 1: Queued \u2192 Processing \u2192 Confirmed (R1 AC1)');
  console.log('  GET /api/commands/cmd-fail/status     \u2014 Scenario 2: Queued \u2192 Processing \u2192 Failed (R1 AC2)');
  console.log('  GET /api/commands/cmd-backlog/status  \u2014 Scenario 3: Queue backlog \u2014 position \u22652 (R2 AC)');
  console.log('\nPoll each endpoint repeatedly to observe state progression.');
});

export default app;
