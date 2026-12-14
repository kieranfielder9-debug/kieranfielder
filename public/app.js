// app.js — the whole frontend. plain js, no framework, no build step.
// grug fetch data. grug draw data. that it. that whole app.

async function api(path, options) {
  const res = await fetch(path, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || 'Something went wrong. Try again.');
  return body;
}

function render(data) {
  const app = document.getElementById('app');

  if (data.goals.length === 0) {
    app.innerHTML = `
      <section class="empty">
        <h1>No goals yet.</h1>
        <p>Start with one sentence: what should be true in 3 months?</p>
      </section>`;
  } else {
    app.innerHTML = '';
  }

  document.getElementById('counts').textContent = [
    plural(data.goals.length, 'goal'),
    plural(data.outcomes.length, 'outcome'),
    plural(data.tasks.length, 'task'),
  ].join(' · ');
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function showError(message) {
  const box = document.createElement('p');
  box.className = 'error';
  box.textContent = message;
  document.getElementById('app').replaceChildren(box);
}

api('/api/data')
  .then(render)
  .catch(() => showError("Can't reach Throughline. Check the server is running, then refresh."));
