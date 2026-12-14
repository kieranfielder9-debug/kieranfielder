// app.js — the whole frontend. plain js, no framework, no build step.
//
// grug plan: fetch all data. draw all data. when something changes,
// fetch all again and draw all again. small data, so this is fast,
// and the screen can never get out of step with the server.
//
// the server owns the rules (what is late, what is at risk).
// this file only draws. one place for rules = one place for bugs.

const STATUSES = ['Idea', 'Next', 'Doing', 'Done'];
const TAGS = { blocked: 'Blocked', late: 'Late' };

// two lenses on the same data (F3). switching only redraws: no network (rule E7).
const MODES = {
  outcome: { label: 'Outcome mode', question: 'Are we moving the needle?' },
  output: { label: 'Output mode', question: 'Are we shipping?' },
};
const MODE_KEY = 'throughline-mode';

let data = { goals: [], outcomes: [], tasks: [], risk: { tasks: {}, outcomes: {}, goals: {} }, example: false };

// mode: which lens you're looking through.
// open: which form is open, as one string: 'add-goal', 'edit-task:<id>', 'add-outcome:<goalId>' ...
// only one form open at a time. simple to think about.
const ui = { mode: rememberedMode(), open: null, focus: false };

// ---------------------------------------------------------------------------
// talking to the server
// ---------------------------------------------------------------------------

async function api(url, method = 'GET', body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Couldn't reach Throughline. Check the server is running, then try again.");
  }
  const result = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(result.error || 'Something went wrong. Try again.');
  return result;
}

// every change goes through here: do it, fetch fresh data, redraw,
// then show what the change did to the thread (rule E2).
async function act(change) {
  let result;
  try {
    result = await change();
    data = await api('/api/data');
  } catch (err) {
    showToast(err.message, 'error');
    if (!ui.open) render(); // put the screen back to the truth (with a form open, keep what you typed)
    return;
  }
  render();
  showImpact(result && result.impact);
}

function openForm(name) {
  ui.open = name;
  ui.focus = true;
  render();
}

function closeForm() {
  ui.open = null;
  render();
}

function setMode(mode) {
  ui.mode = mode;
  ui.open = null;
  rememberMode(mode);
  render();
}

// ---------------------------------------------------------------------------
// finding things
// ---------------------------------------------------------------------------

const outcomesOf = (goalId) => data.outcomes.filter((o) => o.goalId === goalId);
const tasksOf = (outcomeId) => data.tasks.filter((t) => t.outcomeId === outcomeId);
const tasksUnder = (goalId) => outcomesOf(goalId).flatMap((o) => tasksOf(o.id));

function tasksWithNoWhy() {
  const known = new Set(data.outcomes.map((o) => o.id));
  return data.tasks.filter((t) => !known.has(t.outcomeId));
}

// risk comes from the server. zeros if missing, so drawing never crashes.
const riskOf = (kind, id) => data.risk[kind][id] || { blocked: 0, late: 0 };
const isAtRisk = (counts) => counts.blocked + counts.late > 0;

// ---------------------------------------------------------------------------
// drawing the page
// ---------------------------------------------------------------------------

function render() {
  document.getElementById('app').replaceChildren(...page());
  renderNudge();
  renderCounts();
  if (ui.focus) {
    document.querySelector('[data-focus]')?.focus();
    ui.focus = false;
  }
}

function page() {
  // nothing at all yet: just the welcome. no lenses to switch between.
  if (data.goals.length === 0 && data.tasks.length === 0) return outcomeView();
  const parts = [modeSwitch(), ...(ui.mode === 'output' ? outputView() : outcomeView())];
  if (data.example) parts.unshift(exampleBar()); // first run: say it's an example, and how to clear it
  return parts;
}

function modeSwitch() {
  return h('div', { class: 'modes' },
    h('div', { class: 'switch', role: 'group', 'aria-label': 'Choose a view' },
      ...Object.entries(MODES).map(([mode, { label }]) => h('button', {
        class: 'switch-option',
        'aria-pressed': String(ui.mode === mode),
        onclick: () => setMode(mode),
      }, label))),
    h('h1', { class: 'question' }, MODES[ui.mode].question));
}

// ---------------------------------------------------------------------------
// the example (first run only): what it is, one thing to try, and the way out
// ---------------------------------------------------------------------------

function exampleBar() {
  // the tip always points at something you can do right now
  const anyBlocked = Object.values(data.risk.tasks).includes('blocked');
  const tip = anyBlocked
    ? 'Try it: open a blocked task, untick Blocked and save. Watch its goal go back on track.'
    : 'Try it: open a task, tick Blocked and save. Watch what it puts at risk.';

  return h('div', { class: 'example-bar' },
    h('p', {}, h('strong', {}, 'This is an example.'), ' ', tip),
    h('button', { class: 'btn-quiet', onclick: clearExample }, 'Clear example'));
}

// guardrail: asks once, like every delete. only example things go.
function clearExample() {
  reallyDelete('/api/example',
    'Clear the example?',
    'Its goal, outcomes and tasks will be deleted, even if you changed them.',
    'Your own goals and tasks stay.');
}

// ---------------------------------------------------------------------------
// outcome mode: goal → outcome → task. are we moving the needle?
// ---------------------------------------------------------------------------

function outcomeView() {
  const parts = [];

  if (data.goals.length === 0 && ui.open !== 'add-goal') {
    parts.push(h('section', { class: 'empty' },
      h('h2', {}, 'No goals yet.'),
      h('p', {}, 'Start with one sentence: what should be true in 3 months?'),
      h('button', { class: 'btn', onclick: () => openForm('add-goal') }, 'Add your first goal')));
  } else {
    parts.push(...data.goals.map(goalBlock));
    parts.push(ui.open === 'add-goal'
      ? goalForm({})
      : h('button', { class: 'add', onclick: () => openForm('add-goal') }, '+ Add goal'));
  }

  // rule E1: work with no why is never hidden. it gets its own section.
  const noWhy = tasksWithNoWhy();
  if (noWhy.length) {
    parts.push(h('section', { class: 'no-why', id: 'no-why' },
      h('h2', { class: 'kicker' }, `No why yet · ${noWhy.length}`),
      h('p', { class: 'hint' }, "These tasks aren't linked to an outcome. Open one and pick its why."),
      ...noWhy.map(taskRow)));
  }

  return parts;
}

function goalBlock(goal) {
  const counts = riskOf('goals', goal.id);
  const head = ui.open === `edit-goal:${goal.id}`
    ? goalForm(goal)
    : h('div', { class: 'head' },
        h('div', {},
          h('span', { class: 'label' }, 'Goal'),
          h('h3', { class: 'goal-title' }, goal.title),
          goal.why ? h('p', { class: 'why' }, goal.why) : null),
        h('div', { class: 'side' },
          riskBadge(goal.id, counts, tasksUnder(goal.id).length),
          h('button', { class: 'link', onclick: () => openForm(`edit-goal:${goal.id}`) }, 'Edit')));

  // the thread line down the left turns amber when the goal is at risk
  return h('section', { class: isAtRisk(counts) ? 'goal at-risk' : 'goal' },
    head,
    ...outcomesOf(goal.id).map(outcomeBlock),
    ui.open === `add-outcome:${goal.id}`
      ? outcomeForm({ goalId: goal.id })
      : h('button', { class: 'add', onclick: () => openForm(`add-outcome:${goal.id}`) }, '+ Add outcome'));
}

function outcomeBlock(outcome) {
  const head = ui.open === `edit-outcome:${outcome.id}`
    ? outcomeForm(outcome)
    : h('div', { class: 'head outcome-head' },
        h('div', {},
          h('span', { class: 'label' }, 'Outcome'),
          h('span', { class: 'outcome-title' }, outcome.title)),
        h('div', { class: 'side' },
          riskBadge(outcome.id, riskOf('outcomes', outcome.id), tasksOf(outcome.id).length),
          h('button', { class: 'link', onclick: () => openForm(`edit-outcome:${outcome.id}`) }, 'Edit')));

  return h('div', { class: 'outcome' },
    head,
    ...tasksOf(outcome.id).map(taskRow),
    ui.open === `add-task:${outcome.id}`
      ? addTaskForm(outcome.id)
      : h('button', { class: 'add', onclick: () => openForm(`add-task:${outcome.id}`) }, '+ Add task'));
}

// "At risk · 1 blocked, 2 late", "On track", or "No tasks yet".
// data-id lets showImpact() and showOutcome() find it.
function riskBadge(id, counts, taskCount) {
  if (isAtRisk(counts)) {
    const why = [
      counts.blocked && `${counts.blocked} blocked`,
      counts.late && `${counts.late} late`,
    ].filter(Boolean).join(', ');
    return h('span', { class: 'badge at-risk', 'data-id': id }, `At risk · ${why}`);
  }
  return h('span', { class: 'badge', 'data-id': id }, taskCount ? 'On track' : 'No tasks yet');
}

// a task row shows 5 things, no more (rule E5): status, title, owner, due, and one tag.
function taskRow(task) {
  if (ui.open === `edit-task:${task.id}`) return taskForm(task);
  const risk = data.risk.tasks[task.id] || 'ok'; // done | blocked | late | ok

  return h('div', { class: `task ${risk}` },
    statusPicker(task),
    h('button', { class: 'task-title', onclick: () => openForm(`edit-task:${task.id}`) }, task.title),
    h('span', { class: 'meta' }, task.owner),
    h('span', { class: risk === 'late' ? 'meta late' : 'meta' }, task.due ? `Due ${niceDate(task.due)}` : ''),
    TAGS[risk] ? h('span', { class: `tag ${risk}` }, TAGS[risk]) : h('span'));
}

// ---------------------------------------------------------------------------
// output mode: one column per status. are we shipping?
// ---------------------------------------------------------------------------

function outputView() {
  const parts = [];
  if (data.tasks.length === 0) {
    parts.push(h('p', { class: 'muted' }, 'No tasks yet. Add them in Outcome mode, under the outcome they serve.'));
  }
  parts.push(h('div', { class: 'board' }, ...STATUSES.map((status) => {
    const tasks = data.tasks.filter((t) => t.status === status);
    return h('section', { class: 'column', 'aria-label': status },
      h('h2', { class: 'kicker column-head' }, `${status} · ${tasks.length}`),
      ...tasks.map(card));
  })));
  return parts;
}

// a card shows 5 things, no more (rule E5): title, why, status, who · when, and one tag.
function card(task) {
  if (ui.open === `edit-task:${task.id}`) return taskForm(task);
  const risk = data.risk.tasks[task.id] || 'ok';

  // same shape every time, so the eye knows where to look: title, why, who · when, then status ... tag
  return h('article', { class: `card ${risk}` },
    h('button', { class: 'card-title', onclick: () => openForm(`edit-task:${task.id}`) }, task.title),
    whyLink(task),
    byline(task, risk),
    h('div', { class: 'card-foot' },
      statusPicker(task),
      TAGS[risk] ? h('span', { class: `tag ${risk}` }, TAGS[risk]) : null));
}

// the card's why: "Faster checkout → Grow repeat orders".
// click it to pull the thread: jump up to that outcome in outcome mode.
function whyLink(task) {
  const outcome = data.outcomes.find((o) => o.id === task.outcomeId);
  if (!outcome) return h('span', { class: 'card-why missing' }, 'No why yet');
  const goal = data.goals.find((g) => g.id === outcome.goalId);
  return h('button', {
    class: 'card-why',
    title: 'Show it in Outcome mode',
    onclick: () => showOutcome(outcome.id),
  }, goal ? `${outcome.title} → ${goal.title}` : outcome.title);
}

function showOutcome(outcomeId) {
  setMode('outcome');
  const head = document.querySelector(`[data-id="${outcomeId}"]`)?.closest('.outcome-head');
  if (!head) return;
  head.scrollIntoView({ block: 'center' });
  head.classList.add('flash-why');
}

// "Sam · Due 18 Dec": who and when, as one line. the date turns amber when late.
function byline(task, risk) {
  if (!task.owner && !task.due) return null;
  return h('span', { class: 'meta' },
    task.owner,
    task.owner && task.due ? ' · ' : '',
    task.due ? h('span', { class: risk === 'late' ? 'late' : '' }, `Due ${niceDate(task.due)}`) : '');
}

// change status right where the task is. any status to any status (rule E4).
function statusPicker(task) {
  return h('select', {
    class: 'status',
    'aria-label': 'Status',
    value: task.status,
    onchange: (e) => act(() => api(`/api/tasks/${task.id}`, 'PATCH', { status: e.target.value })),
  }, ...STATUSES.map((s) => h('option', { value: s }, s)));
}

// ---------------------------------------------------------------------------
// forms
// ---------------------------------------------------------------------------

// one inline form. save → send → close. escape → close. used for goal, outcome, task.
function editForm({ fields, save, remove }) {
  return h('form', {
    class: 'form',
    onkeydown: (e) => e.key === 'Escape' && closeForm(),
    onsubmit: (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.target));
      act(async () => {
        const result = await save(values);
        ui.open = null;
        return result;
      });
    },
  },
  ...fields,
  h('div', { class: 'form-buttons' },
    h('button', { class: 'btn', type: 'submit' }, 'Save'),
    h('button', { class: 'btn-quiet', type: 'button', onclick: closeForm }, 'Cancel'),
    remove ? h('button', { class: 'btn-danger', type: 'button', onclick: remove }, 'Delete') : null));
}

function goalForm(goal) {
  return editForm({
    fields: [
      field('Goal', h('input', {
        name: 'title', value: goal.title || '', placeholder: 'What should be true in 3 months?',
        required: true, maxlength: 200, 'data-focus': true,
      })),
      field('Why it matters', h('input', {
        name: 'why', value: goal.why || '', placeholder: 'One sentence: who cares, and why?', maxlength: 300,
      })),
    ],
    save: (values) => goal.id
      ? api(`/api/goals/${goal.id}`, 'PATCH', values)
      : api('/api/goals', 'POST', values),
    remove: goal.id && (() => deleteGoal(goal)),
  });
}

function outcomeForm(outcome) {
  const isNew = !outcome.id;
  return editForm({
    fields: [
      field('Outcome', h('input', {
        name: 'title', value: outcome.title || '', placeholder: 'What result shows the goal is happening?',
        required: true, maxlength: 200, 'data-focus': true,
      })),
      isNew ? null : field('Goal', h('select', { name: 'goalId', value: outcome.goalId },
        ...data.goals.map((g) => h('option', { value: g.id }, g.title)))),
    ],
    save: (values) => isNew
      ? api('/api/outcomes', 'POST', { ...values, goalId: outcome.goalId })
      : api(`/api/outcomes/${outcome.id}`, 'PATCH', values),
    remove: !isNew && (() => deleteOutcome(outcome)),
  });
}

function taskForm(task) {
  return editForm({
    fields: [
      field('Task', h('input', { name: 'title', value: task.title, required: true, maxlength: 200, 'data-focus': true })),
      field('Why: which outcome does this serve?', whyPicker(task.outcomeId)),
      h('div', { class: 'form-row' },
        field('Owner', h('input', { name: 'owner', value: task.owner, placeholder: "Who's on it?", maxlength: 80 })),
        field('Due', h('input', { name: 'due', type: 'date', value: task.due || '' }))),
      h('label', { class: 'check' },
        h('input', { type: 'checkbox', name: 'blocked', checked: task.blocked }),
        'Blocked'),
    ],
    save: (values) => api(`/api/tasks/${task.id}`, 'PATCH', { ...values, blocked: 'blocked' in values }),
    remove: () => deleteTask(task),
  });
}

// quick add: type, enter, type, enter. form stays open so you can add lots, fast.
function addTaskForm(outcomeId) {
  return h('form', {
    class: 'quick-add',
    onkeydown: (e) => e.key === 'Escape' && closeForm(),
    onsubmit: (e) => {
      e.preventDefault();
      const title = new FormData(e.target).get('title');
      act(async () => {
        const result = await api('/api/tasks', 'POST', { title, outcomeId });
        ui.focus = true;
        return result;
      });
    },
  },
  h('input', {
    name: 'title', placeholder: 'What needs doing?', 'aria-label': 'New task',
    required: true, maxlength: 200, 'data-focus': true,
  }),
  h('button', { class: 'btn', type: 'submit' }, 'Add'),
  h('button', { class: 'btn-quiet', type: 'button', onclick: closeForm }, 'Done'));
}

// pick an outcome, grouped under its goal. that is the task's why.
function whyPicker(selectedId) {
  return h('select', { name: 'outcomeId', value: selectedId || '' },
    h('option', { value: '' }, 'No why yet'),
    ...data.goals
      .filter((g) => outcomesOf(g.id).length > 0)
      .map((g) => h('optgroup', { label: g.title },
        ...outcomesOf(g.id).map((o) => h('option', { value: o.id }, o.title)))));
}

function field(label, control) {
  return h('label', { class: 'field' }, h('span', {}, label), control);
}

// ---------------------------------------------------------------------------
// deleting. guardrail: ask once, and say what else it touches.
// ---------------------------------------------------------------------------

function deleteGoal(goal) {
  const outcomes = outcomesOf(goal.id);
  const tasks = tasksUnder(goal.id);
  reallyDelete(`/api/goals/${goal.id}`,
    `Delete goal "${goal.title}"?`,
    outcomes.length && `${plural(outcomes.length, 'outcome')} will be deleted too.`,
    tasks.length && `${plural(tasks.length, 'task')} will stay, marked "No why yet".`);
}

function deleteOutcome(outcome) {
  const tasks = tasksOf(outcome.id);
  reallyDelete(`/api/outcomes/${outcome.id}`,
    `Delete outcome "${outcome.title}"?`,
    tasks.length && `${plural(tasks.length, 'task')} will stay, marked "No why yet".`);
}

function deleteTask(task) {
  reallyDelete(`/api/tasks/${task.id}`, `Delete task "${task.title}"?`);
}

function reallyDelete(url, ...lines) {
  const message = [...lines.filter(Boolean), "This can't be undone."].join(' ');
  if (!confirm(message)) return;
  act(async () => {
    const result = await api(url, 'DELETE');
    ui.open = null;
    return result;
  });
}

// ---------------------------------------------------------------------------
// live impact (F2): say what the change did, and flash what it touched
// ---------------------------------------------------------------------------

function showImpact(impact) {
  if (!impact || (impact.atRisk.length === 0 && impact.onTrack.length === 0)) {
    hideToast();
    return;
  }
  for (const item of impact.atRisk) flash(item.id, 'flash-risk');
  for (const item of impact.onTrack) flash(item.id, 'flash-good');
  showToast(impactMessage(impact), impact.atRisk.length ? 'risk' : 'good');
}

// "This puts 1 outcome and 1 goal at risk: Faster checkout → Grow repeat orders."
// "Back on track: Faster checkout → Grow repeat orders."
function impactMessage({ atRisk, onTrack }) {
  const parts = [];
  if (atRisk.length) parts.push(`This puts ${howMany(atRisk)} at risk: ${chain(atRisk)}.`);
  if (onTrack.length) parts.push(`Back on track: ${chain(onTrack)}.`);
  return parts.join(' ');
}

// "1 outcome and 1 goal"
function howMany(items) {
  const outcomes = items.filter((i) => i.kind === 'outcomes').length;
  const goals = items.filter((i) => i.kind === 'goals').length;
  return [outcomes && plural(outcomes, 'outcome'), goals && plural(goals, 'goal')].filter(Boolean).join(' and ');
}

// outcomes first, then the goals they serve: "Faster checkout → Grow repeat orders"
function chain(items) {
  const titles = (kind) => items.filter((i) => i.kind === kind).map((i) => i.title).join(', ');
  return [titles('outcomes'), titles('goals')].filter(Boolean).join(' → ');
}

// in output mode there are no badges to flash. the message still says it all.
function flash(id, className) {
  document.querySelector(`[data-id="${id}"]`)?.classList.add(className);
}

// ---------------------------------------------------------------------------
// top bar, bottom bar, messages
// ---------------------------------------------------------------------------

function renderNudge() {
  const n = tasksWithNoWhy().length;
  const nudge = document.getElementById('nudge');
  nudge.hidden = n === 0;
  nudge.textContent = n === 1 ? '1 task has no why yet' : `${n} tasks have no why yet`;
}

function renderCounts() {
  document.getElementById('counts').textContent = [
    plural(data.goals.length, 'goal'),
    plural(data.outcomes.length, 'outcome'),
    plural(data.tasks.length, 'task'),
  ].join(' · ');
}

let toastTimer;

// one message at a time, at the bottom of the screen.
// news fades after 8 seconds. errors stay until the next change works.
function showToast(message, kind) {
  const toast = document.getElementById('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = `toast ${kind}`;
  toast.hidden = false;
  if (kind !== 'error') toastTimer = setTimeout(hideToast, 8000);
}

function hideToast() {
  clearTimeout(toastTimer);
  document.getElementById('toast').hidden = true;
}

// ---------------------------------------------------------------------------
// little helpers
// ---------------------------------------------------------------------------

// remember the lens you last used, on this device.
// storage switched off? then we just don't remember. no drama.
function rememberedMode() {
  try {
    return localStorage.getItem(MODE_KEY) === 'output' ? 'output' : 'outcome';
  } catch {
    return 'outcome';
  }
}

function rememberMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // storage is off. fine.
  }
}

// make an element: h('p', { class: 'x' }, 'hello') → <p class="x">hello</p>
// text always goes in as text, never as html, so nobody can sneak a script in.
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  el.append(...children.flat().filter((c) => c != null && c !== false));
  // props after children, so a <select> already has its options when we set its value
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'value' || key === 'checked') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  return el;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function niceDate(iso) {
  const date = new Date(iso + 'T00:00:00');
  const options = { day: 'numeric', month: 'short' };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
  return date.toLocaleDateString(undefined, options);
}

// ---------------------------------------------------------------------------
// go
// ---------------------------------------------------------------------------

// the "no why yet" list lives in outcome mode, so the nudge takes you there
document.getElementById('nudge').addEventListener('click', (e) => {
  e.preventDefault();
  if (ui.mode !== 'outcome') setMode('outcome');
  document.getElementById('no-why')?.scrollIntoView();
});

api('/api/data')
  .then((result) => {
    data = result;
    render();
  })
  .catch((err) => {
    document.getElementById('app').replaceChildren();
    showToast(err.message, 'error');
  });
