# Throughline

One line from *why* to *how*. Every piece of work shows the goal it serves.

Strategy lives in docs and slides. Work lives in a tracker. Nothing joins them, so nobody can say which goal gets hurt when a task slips. Throughline keeps that thread, from each goal down to each task, and sends a warning back up it when something slips.

## What it does

1. **The Thread.** Goals → outcomes → tasks. Every task picks the outcome it serves. A task with no link is marked *No why yet* and counted in the top bar.
2. **Live impact.** Block a task, or let it pass its due date, and its outcome and goal turn *At risk* straight away. Every change tells you what it put at risk, or back on track.
3. **Two modes.** *Outcome mode* groups work by goal: are we moving the needle? *Output mode* is a board grouped by status: are we shipping? Same data, two ways to look at it.

## Run it

Needs [Node.js](https://nodejs.org) 22 or newer. Nothing else to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests against a real server
```

The first time you start it, you get a small example: one goal, two outcomes and eight tasks, one of them blocked. Try unblocking that task and watch its goal go back on track. When you're ready, click **Clear example**. Only the example is deleted; anything you added stays.

## Your data

Everything lives in one file, `data/db.json`, made the first time you start the app. It's plain JSON, so you can read it.

- **Back up:** copy the file.
- **Start over with the example:** stop the app, delete the file, start the app again.

## Settings

Set these when you start the app (Mac and Linux shown; in Windows PowerShell use `$env:PORT=4000; npm start`):

- `PORT=4000 npm start` uses another port.
- `HOST=0.0.0.0 npm start` shares the app on your network. **There are no logins yet**, so anyone who can reach it can see and change everything.
- `DB_FILE=/path/to/db.json npm start` keeps your data somewhere else.

## How it's built

Grug-brained on purpose: zero dependencies, one process, one data file, no build step.

```
server.js           the whole backend: data, rules, web server
public/             the whole frontend: index.html, app.css, app.js
test/               tests that start the real server (no mocks)
docs/FOUNDATION.md  the rulebook
data/db.json        your data (made the first time you start the app, not in git)
```

## Not yet

Kept out of this first version on purpose: logins and permissions, integrations, roadmaps and sprints, a feedback pipeline, launch checklists, and custom fields. Each comes back only when real users ask for it ([FOUNDATION §10](docs/FOUNDATION.md#10-parked-not-in-the-mvp)).

## The rulebook

[docs/FOUNDATION.md](docs/FOUNDATION.md) holds the brand, point of view, engineering rules, design, copy and plan. Code that breaks it is wrong code.
