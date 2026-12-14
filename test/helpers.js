// test/helpers.js — the setup every test file shares.
// grug wrote it three times, so now it lives in one place.
//
// starts a real server on a free port, with a throwaway data file.

const { before, after } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

// words the UI must never use (rule E6). the list lives in docs/FOUNDATION.md §7.
const BANNED = /\b(ticket|story points|velocity|swimlane|epic|synergy|leverage|jql|backlog grooming)\b/i;

// most tests want a blank workspace, so they get an empty data file.
// firstRun: true starts with no file at all, like a brand-new install (which fills in the example).
function useTestServer({ firstRun = false } = {}) {
  // throwaway data file, so tests never touch real data
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'throughline-test-'));
  process.env.DB_FILE = path.join(tmpDir, 'db.json');
  if (!firstRun) fs.writeFileSync(process.env.DB_FILE, JSON.stringify({ goals: [], outcomes: [], tasks: [] }));
  process.env.QUIET = '1';
  const { start } = require('../server.js');

  const t = { base: '', dbFile: process.env.DB_FILE };
  let server;

  before(async () => {
    server = start(0); // port 0 = any free port
    await once(server, 'listening');
    t.base = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    server.close();
    server.closeAllConnections();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // send json, get { status, body } back
  t.call = async (method, url, body) => {
    const res = await fetch(t.base + url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };

  // quick makers. each returns the thing it made.
  t.makeGoal = async (title = 'Grow repeat orders') =>
    (await t.call('POST', '/api/goals', { title, why: 'Keeping customers is cheaper than finding them.' })).body.thing;

  t.makeOutcome = async (goalId, title = 'Faster checkout') =>
    (await t.call('POST', '/api/outcomes', { title, goalId })).body.thing;

  t.makeTask = async (outcomeId, title = 'Remove account step', extra = {}) =>
    (await t.call('POST', '/api/tasks', { title, outcomeId, ...extra })).body.thing;

  t.getData = async () => (await t.call('GET', '/api/data')).body;

  return t;
}

module.exports = { useTestServer, BANNED };
