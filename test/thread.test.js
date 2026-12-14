// thread tests (F1): goals → outcomes → tasks.
// real server, real requests, real data file. no mocks.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { useTestServer } = require('./helpers');

const t = useTestServer();

test('make a goal → outcome → task thread', async () => {
  const goal = await t.makeGoal();
  assert.ok(goal.id);
  assert.equal(goal.title, 'Grow repeat orders');

  const outcome = await t.makeOutcome(goal.id);
  assert.equal(outcome.goalId, goal.id);

  const { id, ...task } = await t.makeTask(outcome.id);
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
  const { status, body } = await t.call('POST', '/api/goals', { title: '  Spaces  ', sneaky: 'nope' });
  assert.equal(status, 201);
  assert.equal(body.thing.title, 'Spaces');
  assert.equal(body.thing.sneaky, undefined);
});

test('bad input gets a plain-English 400', async () => {
  const goal = await t.makeGoal();
  const outcome = await t.makeOutcome(goal.id);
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
    const { status, body } = await t.call('POST', url, input);
    assert.equal(status, 400, JSON.stringify(input));
    assert.match(body.error, message);
  }
});

test('E1: a task can have no why yet (allowed, the UI flags it)', async () => {
  const { status, body } = await t.call('POST', '/api/tasks', { title: 'Fix login bug' });
  assert.equal(status, 201);
  assert.equal(body.thing.outcomeId, null);
});

test('E4 no forced workflow: any status can move to any status', async () => {
  const goal = await t.makeGoal();
  const task = await t.makeTask((await t.makeOutcome(goal.id)).id);
  const statuses = ['Idea', 'Next', 'Doing', 'Done'];
  for (const from of statuses) {
    for (const to of statuses) {
      await t.call('PATCH', `/api/tasks/${task.id}`, { status: from });
      const { status, body } = await t.call('PATCH', `/api/tasks/${task.id}`, { status: to });
      assert.equal(status, 200, `${from} → ${to}`);
      assert.equal(body.thing.status, to);
    }
  }
});

test('an edit only changes what you send', async () => {
  const goal = await t.makeGoal();
  const task = await t.makeTask((await t.makeOutcome(goal.id)).id);
  await t.call('PATCH', `/api/tasks/${task.id}`, { owner: 'Sam', due: '2026-03-31', blocked: true });
  const { thing } = (await t.call('PATCH', `/api/tasks/${task.id}`, { status: 'Doing' })).body;
  assert.equal(thing.status, 'Doing');
  assert.equal(thing.owner, 'Sam');
  assert.equal(thing.due, '2026-03-31');
  assert.equal(thing.blocked, true);
  assert.equal(thing.title, 'Remove account step');
});

test('an outcome can move to another goal', async () => {
  const first = await t.makeGoal('First');
  const second = await t.makeGoal('Second');
  const outcome = await t.makeOutcome(first.id);
  const { thing } = (await t.call('PATCH', `/api/outcomes/${outcome.id}`, { goalId: second.id })).body;
  assert.equal(thing.goalId, second.id);
});

test('deleting an outcome keeps its tasks, with no why yet', async () => {
  const goal = await t.makeGoal();
  const outcome = await t.makeOutcome(goal.id);
  const task = await t.makeTask(outcome.id);

  assert.equal((await t.call('DELETE', `/api/outcomes/${outcome.id}`)).status, 200);

  const data = await t.getData();
  assert.equal(data.outcomes.some((o) => o.id === outcome.id), false);
  assert.equal(data.tasks.find((x) => x.id === task.id).outcomeId, null);
});

test('deleting a goal deletes its outcomes, but keeps their tasks', async () => {
  const goal = await t.makeGoal();
  const a = await t.makeOutcome(goal.id, 'A');
  const b = await t.makeOutcome(goal.id, 'B');
  const tasks = [await t.makeTask(a.id), await t.makeTask(b.id)];

  assert.equal((await t.call('DELETE', `/api/goals/${goal.id}`)).status, 200);

  const data = await t.getData();
  assert.equal(data.goals.some((g) => g.id === goal.id), false);
  assert.equal(data.outcomes.some((o) => o.goalId === goal.id), false);
  for (const task of tasks) {
    assert.equal(data.tasks.find((x) => x.id === task.id).outcomeId, null);
  }
});

test('missing things are 404', async () => {
  assert.equal((await t.call('PATCH', '/api/tasks/nope', { title: 'x' })).status, 404);
  assert.equal((await t.call('DELETE', '/api/goals/nope')).status, 404);
  assert.equal((await t.call('PUT', '/api/goals')).status, 404);
});

test('only JSON gets in (stops other websites posting behind your back)', async () => {
  const res = await fetch(t.base + '/api/goals', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ title: 'Sneaky' }),
  });
  assert.equal(res.status, 415);
  assert.equal((await t.getData()).goals.some((g) => g.title === 'Sneaky'), false);
});

test('broken JSON and huge bodies are refused politely', async () => {
  const post = (body) => fetch(t.base + '/api/goals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  assert.equal((await post('{oops')).status, 400);
  assert.equal((await post('[1, 2]')).status, 400);
  assert.equal((await post(JSON.stringify({ title: 'x'.repeat(200_000) }))).status, 413);
});

test('changes are written to the data file straight away', async () => {
  const goal = await t.makeGoal('Written to disk');
  const onDisk = JSON.parse(fs.readFileSync(t.dbFile, 'utf8'));
  assert.ok(onDisk.goals.some((g) => g.id === goal.id));
});
