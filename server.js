// server.js — the whole backend. one file.
//
// grug rules for this file:
//   - node built-ins only. no npm package. complexity demon live in node_modules.
//   - whole database is one json file, kept in memory. small team = small data.
//   - router is if statements. read top to bottom. no magic.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // only this computer. set HOST=0.0.0.0 to share.
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'db.json');
const QUIET = process.env.QUIET === '1';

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

// ---------------------------------------------------------------------------
// http
// ---------------------------------------------------------------------------

function handle(req, res) {
  const started = performance.now();
  res.on('finish', () => {
    if (QUIET) return;
    const ms = (performance.now() - started).toFixed(1);
    console.log(`${req.method} ${req.url} → ${res.statusCode} (${ms} ms)`);
  });

  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return handleApi(req, res, pathname);
    if (req.method !== 'GET') return sendText(res, 405, 'Pages can only be read.');
    return sendFile(res, pathname);
  } catch (err) {
    console.error(err);
    return sendJson(res, 500, { error: 'Something broke on our side. Try again.' });
  }
}

function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true });
  }

  // whole db in one go. small data, one request, no waiting. grug happy.
  if (req.method === 'GET' && pathname === '/api/data') {
    return sendJson(res, 200, db);
  }

  return sendJson(res, 404, { error: `No such thing: ${req.method} ${pathname}` });
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendFile(res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return sendText(res, 400, 'That address is broken.');
  }
  if (rel === '/') rel = '/index.html';

  const file = path.join(PUBLIC_DIR, rel);
  // no sneaky "/..%2fserver.js" walking out of public folder
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return sendText(res, 404, 'Not found.');

  fs.readFile(file, (err, body) => {
    if (err) return sendText(res, 404, 'Not found.');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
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
