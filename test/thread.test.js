// thread tests: goals → outcomes → tasks.
// real server, real requests, real data file. no mocks.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

// throwaway data file, so test never touch real data
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'throughline-test-'));
process.env.DB_FILE = path.join(tmpDir, 'db.json');
process.env.QUIET = '1';

const { start } = require('../server.js');

let server;
let base;

before(async () => {
  server = start(0); // port 0 = any free port
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  server.closeAllConnections();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

// send json, get { status, body } back
async function call(method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function makeGoal(title = 'Grow repeat orders') {
  return (await call('POST', '/api/goals', { title, why: 'Keeping customers is cheaper than finding them.' })).body;
}

async function makeOutcome(goalId, title = 'Faster checkout') {
  return (await call('POST', '/api/outcomes', { title, goalId })).body;
}

async function makeTask(outcomeId, title = 'Remove account step') {
  return (await call('POST', '/api/tasks', { title, outcomeId })).body;
}

async function getData() {
  return (await call('GET', '/api/data')).body;
}

test('make a goal → outcome → task thread', async () => {
  const goal = await makeGoal();
  assert.ok(goal.id);
  assert.equal(goal.title, 'Grow repeat orders');

  const outcome = await makeOutcome(goal.id);
  assert.equal(outcome.goalId, goal.id);

  const { id, ...task } = await makeTask(outcome.id);
  assert.ok(id);
  assert.deepEqual(task, {
    title: 'Remove account step',
    outcomeId: outcome.id,
    status: 'Idea', // new tasks start as Idea, not blocked, no due date
    blocked: false,
    due: null,
    owner: '',
  });
});

test('text is trimmed, and fields we do not know are ignored', async () => {
  const { status, body } = await call('POST', '/api/goals', { title: '  Spaces  ', sneaky: 'nope' });
  assert.equal(status, 201);
  assert.equal(body.title, 'Spaces');
  assert.equal(body.sneaky, undefined);
});

test('bad input gets a plain-English 400', async () => {
  const goal = await makeGoal();
  const outcome = await makeOutcome(goal.id);
  const cases = [
    ['/api/goals', { title: '   ' }, /can't be empty/],
    ['/api/outcomes', { title: 'Lost outcome', goalId: 'nope' }, /Pick which goal/],
    ['/api/tasks', { title: 'x', outcomeId: 'nope' }, /doesn't exist any more/],
    ['/api/tasks', { title: 'x', outcomeId: outcome.id, status: 'Finished' }, /Status must be one of/],
    ['/api/tasks', { title: 'x', outcomeId: outcome.id, due: '2026-02-30' }, /real date/],
    ['/api/tasks', { title: 'x', outcomeId: outcome.id, blocked: 'yes' }, /true or false/],
    ['/api/tasks', { title: 'x'.repeat(201) }, /too long/],
  ];
  for (const [url, input, message] of cases) {
    const { status, body } = await call('POST', url, input);
    assert.equal(status, 400, JSON.stringify(input));
    assert.match(body.error, message);
  }
});

test('E1: a task can have no why yet (allowed, the UI flags it)', async () => {
  const { status, body } = await call('POST', '/api/tasks', { title: 'Fix login bug' });
  assert.equal(status, 201);
  assert.equal(body.outcomeId, null);
});

test('E4 no forced workflow: any status can move to any status', async () => {
  const goal = await makeGoal();
  const task = await makeTask((await makeOutcome(goal.id)).id);
  const statuses = ['Idea', 'Next', 'Doing', 'Done'];
  for (const from of statuses) {
    for (const to of statuses) {
      await call('PATCH', `/api/tasks/${task.id}`, { status: from });
      const { status, body } = await call('PATCH', `/api/tasks/${task.id}`, { status: to });
      assert.equal(status, 200, `${from} → ${to}`);
      assert.equal(body.status, to);
    }
  }
});

test('an edit only changes what you send', async () => {
  const goal = await makeGoal();
  const task = await makeTask((await makeOutcome(goal.id)).id);
  await call('PATCH', `/api/tasks/${task.id}`, { owner: 'Sam', due: '2026-03-31', blocked: true });
  const { body } = await call('PATCH', `/api/tasks/${task.id}`, { status: 'Doing' });
  assert.equal(body.status, 'Doing');
  assert.equal(body.owner, 'Sam');
  assert.equal(body.due, '2026-03-31');
  assert.equal(body.blocked, true);
  assert.equal(body.title, 'Remove account step');
});

test('an outcome can move to another goal', async () => {
  const first = await makeGoal('First');
  const second = await makeGoal('Second');
  const outcome = await makeOutcome(first.id);
  const { body } = await call('PATCH', `/api/outcomes/${outcome.id}`, { goalId: second.id });
  assert.equal(body.goalId, second.id);
});

test('deleting an outcome keeps its tasks, with no why yet', async () => {
  const goal = await makeGoal();
  const outcome = await makeOutcome(goal.id);
  const task = await makeTask(outcome.id);

  assert.equal((await call('DELETE', `/api/outcomes/${outcome.id}`)).status, 200);

  const data = await getData();
  assert.equal(data.outcomes.some((o) => o.id === outcome.id), false);
  assert.equal(data.tasks.find((t) => t.id === task.id).outcomeId, null);
});

test('deleting a goal deletes its outcomes, but keeps their tasks', async () => {
  const goal = await makeGoal();
  const a = await makeOutcome(goal.id, 'A');
  const b = await makeOutcome(goal.id, 'B');
  const tasks = [await makeTask(a.id), await makeTask(b.id)];

  assert.equal((await call('DELETE', `/api/goals/${goal.id}`)).status, 200);

  const data = await getData();
  assert.equal(data.goals.some((g) => g.id === goal.id), false);
  assert.equal(data.outcomes.some((o) => o.goalId === goal.id), false);
  for (const task of tasks) {
    assert.equal(data.tasks.find((t) => t.id === task.id).outcomeId, null);
  }
});

test('missing things are 404', async () => {
  assert.equal((await call('PATCH', '/api/tasks/nope', { title: 'x' })).status, 404);
  assert.equal((await call('DELETE', '/api/goals/nope')).status, 404);
  assert.equal((await call('PUT', '/api/goals')).status, 404);
});

test('only JSON gets in (stops other websites posting behind your back)', async () => {
  const res = await fetch(base + '/api/goals', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ title: 'Sneaky' }),
  });
  assert.equal(res.status, 415);
  assert.equal((await getData()).goals.some((g) => g.title === 'Sneaky'), false);
});

test('broken JSON and huge bodies are refused politely', async () => {
  const post = (body) => fetch(base + '/api/goals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  assert.equal((await post('{oops')).status, 400);
  assert.equal((await post('[1, 2]')).status, 400);
  assert.equal((await post(JSON.stringify({ title: 'x'.repeat(200_000) }))).status, 413);
});

test('changes are written to the data file straight away', async () => {
  const goal = await makeGoal('Written to disk');
  const onDisk = JSON.parse(fs.readFileSync(process.env.DB_FILE, 'utf8'));
  assert.ok(onDisk.goals.some((g) => g.id === goal.id));
});
