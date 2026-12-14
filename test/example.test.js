// the example: what a brand-new install shows, and the button that clears it.
// grug meet it like a new user does: no data file at all.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { once } = require('node:events');
const { useTestServer, BANNED } = require('./helpers');

const t = useTestServer({ firstRun: true });
const { start } = require('../server.js');

const onDisk = () => JSON.parse(fs.readFileSync(t.dbFile, 'utf8'));

test('first run fills in the example: 1 goal, 2 outcomes, 8 tasks, one blocked', async () => {
  const { risk, example, ...data } = await t.getData();
  assert.equal(example, true);
  assert.equal(data.goals.length, 1);
  assert.equal(data.outcomes.length, 2);
  assert.equal(data.tasks.length, 8);
  assert.deepEqual(data.tasks.filter((task) => task.blocked).map((task) => task.title), ['Remove the account step']);
  assert.equal(data.tasks.filter((task) => !task.outcomeId).length, 1, 'one task has no why, so the nudge shows');
  for (const status of ['Idea', 'Next', 'Doing', 'Done']) {
    assert.ok(data.tasks.some((task) => task.status === status), `something in ${status}`);
  }
  assert.deepEqual(onDisk(), data, 'written to disk, so you can see where data lives');
});

test('live impact shows straight away, and nothing starts out late', async () => {
  const { goals, outcomes, risk } = await t.getData();
  assert.deepEqual(risk.goals[goals[0].id], { blocked: 1, late: 0 });
  assert.deepEqual(outcomes.map((o) => risk.outcomes[o.id]), [{ blocked: 1, late: 0 }, { blocked: 0, late: 0 }]);
  assert.ok(!Object.values(risk.tasks).includes('late'), 'due dates count from today');
});

test('E6 plain language: the example uses no banned words', async () => {
  assert.doesNotMatch(JSON.stringify(await t.getData()), BANNED);
});

test('the "try it" works: unblock the blocked task and its goal is back on track', async () => {
  const blocked = (await t.getData()).tasks.find((task) => task.blocked);
  const res = await t.call('PATCH', `/api/tasks/${blocked.id}`, { blocked: false });
  assert.deepEqual(res.body.impact.onTrack.map((i) => i.title), ['Faster checkout', 'Grow repeat orders']);
  await t.call('PATCH', `/api/tasks/${blocked.id}`, { blocked: true }); // put it back
});

test('clear example deletes only the example: your own things stay', async () => {
  const before = await t.getData();
  const [exampleGoal] = before.goals;
  const [exampleOutcome] = before.outcomes;

  const myGoal = await t.makeGoal('Happier support team');
  const myOutcome = await t.makeOutcome(myGoal.id, 'Fewer repeat questions');
  await t.makeTask(myOutcome.id, 'Write the help page');
  await t.makeTask(exampleOutcome.id, 'My task under an example outcome');
  const mine = await t.makeOutcome(exampleGoal.id, 'My outcome under the example goal');
  await t.makeTask(mine.id, 'My task under that');
  await t.call('PATCH', `/api/tasks/${before.tasks[0].id}`, { title: 'Changed, but still an example' });

  const res = await t.call('DELETE', '/api/example');
  assert.equal(res.status, 200);
  assert.ok(res.body.impact, 'answers with its impact, like every change');

  const { risk, example, ...after } = await t.getData();
  assert.equal(example, false);
  assert.deepEqual(after.goals, [myGoal]);
  assert.deepEqual(after.outcomes, [myOutcome], 'an outcome goes with its goal, same as deleting by hand');
  assert.deepEqual(after.tasks.map((task) => [task.title, task.outcomeId]), [
    ['Write the help page', myOutcome.id],
    ['My task under an example outcome', null], // lost its why, not its life
    ['My task under that', null],
  ]);
  assert.deepEqual(onDisk(), after);
});

test('clearing again is harmless', async () => {
  const res = await t.call('DELETE', '/api/example');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.impact, { atRisk: [], onTrack: [] });
  assert.equal((await t.getData()).tasks.length, 3);
});

test('a restart never brings the example back', async () => {
  const server = start(0); // reads the data file again, like a restart
  await once(server, 'listening');
  try {
    const data = await (await fetch(`http://127.0.0.1:${server.address().port}/api/data`)).json();
    assert.equal(data.example, false);
    assert.equal(data.tasks.length, 3);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
