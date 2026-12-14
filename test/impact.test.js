// live impact tests (F2): blocked or late work puts its outcome and goal at risk,
// and every change answers with what it did to the thread (rule E2).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { useTestServer } = require('./helpers');

const t = useTestServer();

// a date n days from today on this computer, the same way the server works it out
function dayFromToday(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// a fresh little thread: one goal, one outcome, one task
async function thread(names = {}) {
  const goal = await t.makeGoal(names.goal);
  const outcome = await t.makeOutcome(goal.id, names.outcome);
  const task = await t.makeTask(outcome.id);
  return { goal, outcome, task };
}

const patchTask = async (id, changes) => (await t.call('PATCH', `/api/tasks/${id}`, changes)).body;
const ids = (things) => things.map((x) => x.id).sort();

test('a task is blocked, late, done, or fine', async () => {
  const { outcome } = await thread();
  const make = (title, extra) => t.makeTask(outcome.id, title, extra);
  const blocked = await make('blocked', { blocked: true });
  const late = await make('late', { due: dayFromToday(-1) });
  const dueToday = await make('due today', { due: dayFromToday(0) });
  const doneButFlagged = await make('done', { status: 'Done', blocked: true, due: dayFromToday(-30) });
  const blockedAndLate = await make('both', { blocked: true, due: dayFromToday(-1) });

  const { risk } = await t.getData();
  assert.equal(risk.tasks[blocked.id], 'blocked');
  assert.equal(risk.tasks[late.id], 'late');
  assert.equal(risk.tasks[dueToday.id], 'ok', 'due today is not late yet');
  assert.equal(risk.tasks[doneButFlagged.id], 'done', 'done is never at risk');
  assert.equal(risk.tasks[blockedAndLate.id], 'blocked', 'blocked beats late');
});

test('outcomes and goals add up the blocked and late tasks under them', async () => {
  const goal = await t.makeGoal();
  const a = await t.makeOutcome(goal.id, 'A');
  const b = await t.makeOutcome(goal.id, 'B');
  const c = await t.makeOutcome(goal.id, 'C');
  await t.makeTask(a.id, 'a1', { blocked: true });
  await t.makeTask(a.id, 'a2', { due: dayFromToday(-2) });
  await t.makeTask(b.id, 'b1', { due: dayFromToday(-2) });
  await t.makeTask(c.id, 'c1');

  const { risk } = await t.getData();
  assert.deepEqual(risk.outcomes[a.id], { blocked: 1, late: 1 });
  assert.deepEqual(risk.outcomes[b.id], { blocked: 0, late: 1 });
  assert.deepEqual(risk.outcomes[c.id], { blocked: 0, late: 0 });
  assert.deepEqual(risk.goals[goal.id], { blocked: 1, late: 2 });
});

test('E2: blocking a task names the outcome and goal it puts at risk, in the same answer', async () => {
  const { goal, outcome, task } = await thread({ goal: 'Grow repeat orders', outcome: 'Faster checkout' });
  const { impact } = await patchTask(task.id, { blocked: true });
  assert.deepEqual(impact.atRisk, [
    { kind: 'outcomes', id: outcome.id, title: 'Faster checkout' },
    { kind: 'goals', id: goal.id, title: 'Grow repeat orders' },
  ]);
  assert.deepEqual(impact.onTrack, []);
});

test('a second blocker still reports the hurt; clearing one of two is not "back on track"', async () => {
  const { goal, outcome, task } = await thread();
  const second = await t.makeTask(outcome.id, 'second');
  await patchTask(task.id, { blocked: true });

  const worse = (await patchTask(second.id, { blocked: true })).impact;
  assert.deepEqual(ids(worse.atRisk), ids([outcome, goal]));

  const better = (await patchTask(second.id, { blocked: false })).impact;
  assert.deepEqual(better, { atRisk: [], onTrack: [] });
});

test('unblocking the last blocker puts the outcome and goal back on track', async () => {
  const { goal, outcome, task } = await thread();
  await patchTask(task.id, { blocked: true });
  const { impact } = await patchTask(task.id, { blocked: false });
  assert.deepEqual(impact.atRisk, []);
  assert.deepEqual(ids(impact.onTrack), ids([outcome, goal]));
});

test('finishing a late task puts things back on track', async () => {
  const { goal, outcome, task } = await thread();
  await patchTask(task.id, { due: dayFromToday(-3) });
  const { impact } = await patchTask(task.id, { status: 'Done' });
  assert.deepEqual(ids(impact.onTrack), ids([outcome, goal]));
});

test('moving a blocked task moves the risk with it', async () => {
  const from = await thread();
  const to = await thread();
  await patchTask(from.task.id, { blocked: true });
  const { impact } = await patchTask(from.task.id, { outcomeId: to.outcome.id });
  assert.deepEqual(ids(impact.atRisk), ids([to.outcome, to.goal]));
  assert.deepEqual(ids(impact.onTrack), ids([from.outcome, from.goal]));
});

test('deleting a blocked task, or its outcome, clears the risk it caused', async () => {
  const first = await thread();
  await patchTask(first.task.id, { blocked: true });
  const taskGone = (await t.call('DELETE', `/api/tasks/${first.task.id}`)).body.impact;
  assert.deepEqual(ids(taskGone.onTrack), ids([first.outcome, first.goal]));

  const second = await thread();
  await patchTask(second.task.id, { blocked: true });
  const outcomeGone = (await t.call('DELETE', `/api/outcomes/${second.outcome.id}`)).body.impact;
  assert.deepEqual(ids(outcomeGone.onTrack), ids([second.goal]));
});

test('a change that touches no risk says so', async () => {
  const { task } = await thread();
  const { impact } = await patchTask(task.id, { title: 'New name', owner: 'Sam' });
  assert.deepEqual(impact, { atRisk: [], onTrack: [] });
});
