// app.js — the whole frontend. plain js, no framework, no build step.
//
// grug plan: fetch all data. draw all data. when something changes,
// fetch all again and draw all again. small data, so this is fast,
// and the screen can never get out of step with the server.

const STATUSES = ['Idea', 'Next', 'Doing', 'Done'];

let data = { goals: [], outcomes: [], tasks: [] };

// which form is open, as one string: 'add-goal', 'edit-task:<id>', 'add-outcome:<goalId>' ...
// only one form open at a time. simple to think about.
const ui = { open: null, focus: false };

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

// every change goes through here: do it, fetch fresh data, redraw.
async function act(change) {
  try {
    await change();
    data = await api('/api/data');
    hideError();
  } catch (err) {
    showError(err.message);
    if (ui.open) return; // leave the form alone, so nothing you typed is lost
  }
  render();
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

// ---------------------------------------------------------------------------
// finding things
// ---------------------------------------------------------------------------

const outcomesOf = (goalId) => data.outcomes.filter((o) => o.goalId === goalId);
const tasksOf = (outcomeId) => data.tasks.filter((t) => t.outcomeId === outcomeId);

function tasksWithNoWhy() {
  const known = new Set(data.outcomes.map((o) => o.id));
  return data.tasks.filter((t) => !known.has(t.outcomeId));
}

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
  const parts = [];
  const addingGoal = ui.open === 'add-goal';

  if (data.goals.length === 0 && !addingGoal) {
    parts.push(h('section', { class: 'empty' },
      h('h1', {}, 'No goals yet.'),
      h('p', {}, 'Start with one sentence: what should be true in 3 months?'),
      h('button', { class: 'btn', onclick: () => openForm('add-goal') }, 'Add your first goal')));
  } else {
    parts.push(h('h2', { class: 'kicker' }, 'Goals'));
    parts.push(...data.goals.map(goalBlock));
    parts.push(addingGoal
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
  const head = ui.open === `edit-goal:${goal.id}`
    ? goalForm(goal)
    : h('div', { class: 'head' },
        h('div', {},
          h('span', { class: 'label' }, 'Goal'),
          h('h3', { class: 'goal-title' }, goal.title),
          goal.why ? h('p', { class: 'why' }, goal.why) : null),
        h('button', { class: 'link', onclick: () => openForm(`edit-goal:${goal.id}`) }, 'Edit'));

  return h('section', { class: 'goal' },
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
        h('button', { class: 'link', onclick: () => openForm(`edit-outcome:${outcome.id}`) }, 'Edit'));

  return h('div', { class: 'outcome' },
    head,
    ...tasksOf(outcome.id).map(taskRow),
    ui.open === `add-task:${outcome.id}`
      ? addTaskForm(outcome.id)
      : h('button', { class: 'add', onclick: () => openForm(`add-task:${outcome.id}`) }, '+ Add task'));
}

// a task row shows 5 things, no more (rule E5): status, title, owner, due, blocked.
function taskRow(task) {
  if (ui.open === `edit-task:${task.id}`) return taskForm(task);

  return h('div', { class: task.status === 'Done' ? 'task done' : 'task' },
    h('select', {
      class: 'status',
      'aria-label': 'Status',
      value: task.status,
      onchange: (e) => act(() => api(`/api/tasks/${task.id}`, 'PATCH', { status: e.target.value })),
    }, ...STATUSES.map((s) => h('option', { value: s }, s))),
    h('button', { class: 'task-title', onclick: () => openForm(`edit-task:${task.id}`) }, task.title),
    h('span', { class: 'meta' }, task.owner),
    h('span', { class: 'meta' }, task.due ? `Due ${niceDate(task.due)}` : ''),
    task.blocked ? h('span', { class: 'tag blocked' }, 'Blocked') : h('span'));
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
        await save(values);
        ui.open = null;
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
        await api('/api/tasks', 'POST', { title, outcomeId });
        ui.focus = true;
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
  const tasks = outcomes.flatMap((o) => tasksOf(o.id));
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
    await api(url, 'DELETE');
    ui.open = null;
  });
}

// ---------------------------------------------------------------------------
// top bar, bottom bar, errors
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

function showError(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.hidden = false;
}

function hideError() {
  document.getElementById('toast').hidden = true;
}

// ---------------------------------------------------------------------------
// little helpers
// ---------------------------------------------------------------------------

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

document.getElementById('toast').addEventListener('click', hideError);

api('/api/data')
  .then((result) => {
    data = result;
    render();
  })
  .catch((err) => {
    document.getElementById('app').replaceChildren();
    showError(err.message);
  });
