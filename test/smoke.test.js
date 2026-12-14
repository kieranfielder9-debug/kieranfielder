// smoke test. grug start real server, poke real server, see it not fall over.
// no mocks. mock is lie you tell yourself.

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
const ROOT = path.join(__dirname, '..');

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

test('home page loads', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(await res.text(), /Throughline/);
});

test('css and js load', async () => {
  for (const file of ['/app.css', '/app.js']) {
    const res = await fetch(base + file);
    assert.equal(res.status, 200, file);
  }
});

test('health check says ok', async () => {
  const res = await fetch(base + '/api/health');
  assert.deepEqual(await res.json(), { ok: true });
});

test('first run makes an empty data file, and the api serves it', async () => {
  const onDisk = JSON.parse(fs.readFileSync(process.env.DB_FILE, 'utf8'));
  assert.deepEqual(onDisk, { goals: [], outcomes: [], tasks: [] });

  const res = await fetch(base + '/api/data');
  assert.deepEqual(await res.json(), onDisk);
});

test('missing things are 404, not a crash', async () => {
  assert.equal((await fetch(base + '/nope.html')).status, 404);
  assert.equal((await fetch(base + '/api/nope')).status, 404);
});

test('cannot sneak out of the public folder', async () => {
  const res = await fetch(base + '/..%2fserver.js');
  assert.equal(res.status, 404);
});

test('E3 low lag: every call under 100 ms', async () => {
  for (const url of ['/', '/app.js', '/api/health', '/api/data']) {
    for (let i = 0; i < 10; i++) {
      const t = performance.now();
      await (await fetch(base + url)).arrayBuffer();
      const ms = performance.now() - t;
      assert.ok(ms < 100, `${url} took ${ms.toFixed(1)} ms`);
    }
  }
});

test('E6 plain language: no banned words in the UI', () => {
  const banned = /\b(ticket|story points|velocity|swimlane|epic|synergy|leverage|jql|backlog grooming)\b/i;
  for (const file of fs.readdirSync(path.join(ROOT, 'public'))) {
    const text = fs.readFileSync(path.join(ROOT, 'public', file), 'utf8');
    assert.doesNotMatch(text, banned, `banned word in public/${file}`);
  }
});

test('E8 low maintenance: zero dependencies', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});
