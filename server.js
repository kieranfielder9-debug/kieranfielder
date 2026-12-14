// server.js — the whole backend. one file.
//
// grug rules for this file:
//   - node built-ins only. no npm package. complexity demon live in node_modules.
//   - whole database is one json file, kept in memory. small team = small data.
//   - router is if statements. read top to bottom. no magic.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // only this computer. set HOST=0.0.0.0 to share.
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'db.json');
const QUIET = process.env.QUIET === '1';
const MAX_BODY = 100_000; // bytes. a task is a sentence, not a novel.

const STATUSES = ['Idea', 'Next', 'Doing', 'Done'];

// throw this from anywhere. handle() turns it into a friendly json answer.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// store: load once at start, keep in memory, write whole file after a change.
// ---------------------------------------------------------------------------

let db;

function emptyDb() {
  return { goals: [], outcomes: [], tasks: [] };
}

function loadDb() {
  if (!fs.existsSync(DB_FILE)) writeDb(emptyDb()); // first run: make file so you see where data live
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (err) {
    throw new Error(`Data file ${DB_FILE} is not valid JSON: ${err.message}`);
  }
}

function writeDb(data) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  // write temp file, then rename. rename is atomic, so file is never half-written.
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// after a change. if disk says no, reload, so memory matches disk again.
function save() {
  try {
    writeDb(db);
  } catch (err) {
    db = loadDb();
    throw err;
  }
}

// ---------------------------------------------------------------------------
// the thread: goals → outcomes → tasks
//
// each clean function takes what the browser sent, keeps only fields we know,
// checks them, and gives back a tidy object. bad input → HttpError 400.
// ---------------------------------------------------------------------------

function cleanGoal(input) {
  return {
    title: text(input.title, 'Title', { required: true }),
    why: text(input.why, 'Why', { max: 300 }),
  };
}

function cleanOutcome(input) {
  if (!db.goals.some((g) => g.id === input.goalId)) {
    throw new HttpError(400, 'Pick which goal this outcome is for.');
  }
  return {
    title: text(input.title, 'Title', { required: true }),
    goalId: input.goalId,
  };
}

function cleanTask(input) {
  const outcomeId = input.outcomeId || null; // null = "no why yet". allowed, but flagged.
  if (outcomeId && !db.outcomes.some((o) => o.id === outcomeId)) {
    throw new HttpError(400, "That outcome doesn't exist any more. Refresh and pick again.");
  }

  const status = input.status ?? 'Idea';
  if (!STATUSES.includes(status)) {
    throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}.`);
  }

  const due = input.due || null;
  if (due !== null && !isRealDate(due)) {
    throw new HttpError(400, 'Due date must be a real date, like 2026-03-31.');
  }

  if (input.blocked != null && typeof input.blocked !== 'boolean') {
    throw new HttpError(400, 'Blocked must be true or false.');
  }

  return {
    title: text(input.title, 'Title', { required: true }),
    outcomeId,
    status,
    blocked: input.blocked === true,
    due,
    owner: text(input.owner, 'Owner', { max: 80 }),
  };
}

const CLEAN = { goals: cleanGoal, outcomes: cleanOutcome, tasks: cleanTask };

function text(value, label, { required = false, max = 200 } = {}) {
  if (value != null && typeof value !== 'string') throw new HttpError(400, `${label} must be text.`);
  const s = (value || '').trim();
  if (required && !s) throw new HttpError(400, `${label} can't be empty.`);
  if (s.length > max) throw new HttpError(400, `${label} is too long (${max} characters max).`);
  return s;
}

// "2026-02-30" looks like a date but isn't. javascript quietly makes it 2 march,
// so turn it into a date and back again, and check nothing moved.
function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function find(kind, id) {
  const thing = db[kind].find((t) => t.id === id);
  if (!thing) throw new HttpError(404, "That doesn't exist any more. Refresh to see the latest.");
  return thing;
}

function createThing(kind, input) {
  const thing = { id: crypto.randomUUID(), ...CLEAN[kind](input) };
  db[kind].push(thing);
  save();
  return thing;
}

// send only what changed. everything else stays as it was.
function updateThing(kind, id, input) {
  const thing = find(kind, id);
  Object.assign(thing, CLEAN[kind]({ ...thing, ...input }));
  save();
  return thing;
}

// guardrail: deleting a goal or outcome never deletes tasks.
// tasks lose their why, not their life. they show up under "no why yet".
function deleteThing(kind, id) {
  find(kind, id);
  if (kind === 'goals') {
    const outcomeIds = db.outcomes.filter((o) => o.goalId === id).map((o) => o.id);
    db.outcomes = db.outcomes.filter((o) => o.goalId !== id);
    unlinkTasks(outcomeIds);
  }
  if (kind === 'outcomes') unlinkTasks([id]);
  db[kind] = db[kind].filter((thing) => thing.id !== id);
  save();
}

function unlinkTasks(outcomeIds) {
  for (const task of db.tasks) {
    if (outcomeIds.includes(task.outcomeId)) task.outcomeId = null;
  }
}

// ---------------------------------------------------------------------------
// http
// ---------------------------------------------------------------------------

async function handle(req, res) {
  const started = performance.now();
  res.on('finish', () => {
    if (QUIET) return;
    const ms = (performance.now() - started).toFixed(1);
    console.log(`${req.method} ${req.url} → ${res.statusCode} (${ms} ms)`);
  });

  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    if (req.method !== 'GET') throw new HttpError(405, 'Pages can only be read.');
    return await sendFile(res, pathname);
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    console.error(err);
    return sendJson(res, 500, { error: 'Something broke on our side. Try again.' });
  }
}

async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true });
  }

  // whole db in one go. small data, one request, no waiting. grug happy.
  if (req.method === 'GET' && pathname === '/api/data') {
    return sendJson(res, 200, db);
  }

  // /api/goals   /api/outcomes/<id>   /api/tasks/<id>   ...
  const match = pathname.match(/^\/api\/(goals|outcomes|tasks)(?:\/([\w-]+))?$/);
  if (match) {
    const [, kind, id] = match;
    if (req.method === 'POST' && !id) {
      return sendJson(res, 201, createThing(kind, await readJson(req)));
    }
    if (req.method === 'PATCH' && id) {
      return sendJson(res, 200, updateThing(kind, id, await readJson(req)));
    }
    if (req.method === 'DELETE' && id) {
      deleteThing(kind, id);
      return sendJson(res, 200, { ok: true });
    }
  }

  throw new HttpError(404, `No such thing: ${req.method} ${pathname}`);
}

async function readJson(req) {
  // json only. this also stops other websites posting here behind your back:
  // a browser won't send json to another site without asking that site first.
  if (!String(req.headers['content-type']).startsWith('application/json')) {
    throw new HttpError(415, 'Send JSON, please.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY) chunks.push(chunk); // too big? keep draining, then say no
  }
  if (size > MAX_BODY) throw new HttpError(413, 'That is too much in one go.');

  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, "That wasn't valid JSON.");
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Send a JSON object.');
  }
  return input;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

async function sendFile(res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, 'That address is broken.');
  }
  if (rel === '/') rel = '/index.html';

  const file = path.join(PUBLIC_DIR, rel);
  // no sneaky "/..%2fserver.js" walking out of public folder
  if (!file.startsWith(PUBLIC_DIR + path.sep)) throw new HttpError(404, 'Not found.');

  let body;
  try {
    body = await fs.promises.readFile(file);
  } catch {
    throw new HttpError(404, 'Not found.');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(body);
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// ---------------------------------------------------------------------------
// start
// ---------------------------------------------------------------------------

function start(port = PORT) {
  db = loadDb();
  const server = http.createServer(handle);
  server.listen(port, HOST, () => {
    if (!QUIET) console.log(`Throughline running → http://localhost:${server.address().port}`);
  });
  return server;
}

if (require.main === module) start();

module.exports = { start };
