# Throughline — Foundation

> Working name: **Throughline**. One line from *why* to *how*.

This doc is the rulebook. Code that breaks a rule here is wrong code, even if it works.

---

## 0. The one thing

**Core function: every piece of work shows its *why*.**

Three features. No more until real users ask.

| # | Feature | What it does | Question it answers |
|---|---|---|---|
| F1 | **The Thread** | A Goal → Outcome → Task tree. Every task picks the outcome it serves. Tasks with no link are flagged "No why yet". | *Why are we doing this?* |
| F2 | **Live impact** | Mark a task blocked, or let it pass its due date, and its outcome and goal turn *At risk* at once. The app says what got hurt. | *If this slips, what breaks?* |
| F3 | **Two modes** | **Outcome mode** groups work by goal: *are we moving the needle?* **Output mode** groups work by status: *are we shipping?* Same data, two lenses. | *How do I want to see it?* |

Everything else is parked (§10).

---

## 1. Audience, competitors and problem

**Audience**
- Product teams of 5–80 people where product, engineering, design and go-to-market all touch the work.
- Buyer: Head of Product or founder. Daily users: PMs and engineering leads, plus non-technical teammates.

**Problem**
> "Teams are looking for a single source of truth that connects strategic *why* to execution *how* without forcing either discipline into a rigid workflow."

Strategy lives in docs and slides. Work lives in a tracker. Nothing joins them, so nobody can answer: *"If this slips, which goal is hurt?"*

**Competitors (and the gap)**

| Tool type | Good at | Broken for us |
|---|---|---|
| Heavy issue trackers | Engineering *how* | Rigid workflow, cut off from strategy, non-engineers avoid it |
| Roadmap / strategy tools | Strategic *why* | Not tied to real work, goes stale |
| All-in-one docs workspaces | Flexible | You build everything yourself: no structure, no impact |
| Simple kanban boards | Easy | No *why* at all |

**Gap we own:** the live link goal → outcome → task, and the warning that travels up it when something slips.

---

## 2. Brand Core — Why do we exist? *(human, aspirational)*

> Every piece of work deserves to know why it matters.

We exist so the person shipping a button and the person setting the strategy are looking at the same thread. Less status-chasing, less "why are we building this?", more time making things people want.

---

## 3. POV — What is broken in the market? *(confrontational, comparative)*

- **Trackers track tickets, not reasons.** They know a task is "In Progress". They can't tell you which goal dies if it's late. → *The Thread, Live impact*
- **Roadmap tools are slide decks with extra steps.** Beautiful on Monday, fiction by Friday. → *Live impact*
- **"All-in-one" usually means "all-on-you".** A box of Lego is not a house. → *Three features, zero setup*
- **One view is forced on everyone.** Leaders want progress toward goals; makers want what's next. Someone always loses. → *Two modes*

We are not another tracker. We are the thread through it.

---

## 4. Data model

Three things. Three levels. No sub-tasks.

| Thing | Fields |
|---|---|
| **Goal** | title, why (one sentence) |
| **Outcome** | title, goal |
| **Task** | title, outcome (can be empty), status, blocked (yes/no), due date (optional), owner (optional) |

Statuses: **Idea → Next → Doing → Done**. *Blocked* is a flag, not a status, so a task can be *Doing* and *Blocked* at once.

**Risk (F2)** is worked out fresh by the server every time, never saved:
- A task is **Blocked** (red) if flagged, **Late** (amber) if past its due date, otherwise fine. Blocked beats Late.
- A **Done** task is never at risk, even if it was flagged Blocked.
- "Late" uses the server's date. A task due today is not late yet.
- An outcome is **At risk** (amber) if any of its tasks is Blocked or Late, otherwise **On track** (or *No tasks yet*).
- A goal is **At risk** if any of its outcomes is At risk, otherwise **On track** (or *No tasks yet*).
- The At risk badge says why: *"1 blocked, 2 late"*.
- Every save answers with its impact: what it put **at risk** (more blocked or late work under it than before) and what it put **back on track** (none left).

---

## 5. Engineering Rules — How must the app behave? *(directive, testable)*

| # | Rule | Test |
|---|---|---|
| E1 | **Every task links up to a why.** | A task with no outcome shows "No why yet"; the count shows in the top bar. |
| E2 | **Impact is live.** | Block a task → the same save response names the outcome and goal now at risk, and the UI highlights them. |
| E3 | **Low lag.** Every API call < 100 ms locally. | Smoke test times calls and fails over 100 ms. |
| E4 | **No forced workflow.** Any status can move to any status. | API accepts every move. Nothing is blocked, only nudged. |
| E5 | **Context without clutter.** A row or card shows ≤ 5 things. | A browser check, run before each step's review, counts the visible fields on every row and card. |
| E6 | **Plain language.** No jargon. | Test scans the UI files for banned words (§7). |
| E7 | **One truth, two lenses.** Both modes draw from the same data. | Switching mode makes zero network requests. |
| E8 | **Low maintenance.** Zero dependencies, one process, one data file, no build step. | `package.json` has no dependencies; `npm start` is the only command. |

---

## 6. Design Tradition

**Swiss / International Typographic Style, calm software.**
- Grid, whitespace, flush-left text, one typeface (the system font). Hierarchy from size and weight, not colour.
- Colour means something or it isn't used: **blue = why** (goals, outcomes, links), **amber = at risk / late**, **red = blocked**, **green = done**, greys for everything else.
- The thread line down a goal's left side is blue. It turns amber while the goal is at risk.
- Flat: 1px borders, no shadows, no gradients. Motion only to show cause → effect (the impact highlight).
- One screen. A mode switch at the top, not a maze of tabs.

---

## 7. Copy

**Voice:** plain, warm, short. A sharp colleague, not a consultant.

- Words we use: *Goal, Outcome, Task, Why, On track, At risk, Late, Blocked, Done*
- Banned in the UI (E6): *ticket, story points, velocity, swimlane, epic, synergy, leverage, JQL, backlog grooming*
- Empty states give the next action: *"No goals yet. Start with one sentence: what should be true in 3 months?"*
- Errors say what happened and what to do: *"Couldn't save. Check the server is running, then try again."*
- Unlinked task badge: *"No why yet"*
- Impact message: *"This puts 1 outcome and 1 goal at risk: Faster checkout → Grow repeat orders."*
- Recovery message: *"Back on track: Faster checkout → Grow repeat orders."*
- Badges: *At risk · 1 blocked, 2 late* · *On track* · *No tasks yet*
- Mode labels: **Outcome mode** — *Are we moving the needle?* · **Output mode** — *Are we shipping?*
- Empty board: *"No tasks yet. Add them in Outcome mode, under the outcome they serve."*
- Example bar: ***This is an example.*** *"Try it: open a blocked task, untick Blocked and save. Watch its goal go back on track."* With nothing blocked: *"Try it: open a task, tick Blocked and save. Watch what it puts at risk."* Button: *"Clear example"*
- Clear example asks: *"Clear the example? Its goal, outcomes and tasks will be deleted, even if you changed them. Your own goals and tasks stay. This can't be undone."*

---

## 8. Defaults and Guardrails

**Defaults (useful on minute one)**
- Example workspace on first run (no data file yet): 1 goal, 2 outcomes, 8 tasks, two in each status. One is blocked, so Live impact shows straight away; one has no why, so the nudge shows too. Due dates count from the day it's made, so nothing starts out late.
- A bar on top says it's an example, gives one thing to try, and has a **Clear example** button.
- Opens in Outcome mode the first time. After that, opens in the mode you last used (remembered on this device only).
- New tasks start as *Idea*, not blocked, no due date.

**Guardrails**
- Unlinked tasks are counted in the top bar (a nudge, never a block).
- Deleting a goal also deletes its outcomes, but never tasks. Tasks become "No why yet", so work is never silently lost.
- Three levels only: Goal → Outcome → Task.
- Delete asks once and says what it will affect.
- Clear example asks once too, then deletes only example things, even ones you changed. Your own goals and tasks stay; a task of yours under an example outcome becomes "No why yet". The example only comes back if you delete the data file.

---

## 9. Business Model *(prices are placeholders)*

- **Free:** up to 5 people, all three features.
- **Team, £8 per person per month:** unlimited people, plus the first parked features as they ship (permissions, integrations).
- **Business, £16 per person per month:** several workspaces, single sign-on, audit log.
- Growth loop: a PM starts free → leadership lives in Outcome mode → the team pays to add everyone.
- Zero dependencies and one data file keep hosting cheap, so low prices still leave a healthy margin.

---

## 10. Parked (not in the MVP)

Each comes back only when real users ask for it after using the core:
feedback pipeline · roadmap, sprints and capacity · launch checklists for non-engineering teams · integrations, plugins and webhooks · roles and permissions · custom fields and statuses · several workspaces.

---

## 11. Tech (grug-brained)

> grug say: complexity very, very bad. complexity is spirit demon. grug keep club ready.

- **Backend:** one Node file, built-in modules only. No framework.
- **Storage:** one JSON file (`data/db.json`), written safely (write a temp file, then rename). Swap for SQLite only if it hurts.
- **Frontend:** plain HTML, one CSS file, one JS file. No build step.
- **Tests:** real server, real requests, `node:test`. No mocks.
- No abstraction until the same code shows up three times.

---

## 12. The 6 steps

| Step | What | Status |
|---|---|---|
| 1 | Foundation: this doc | ✅ Approved |
| 2 | Skeleton: server, data file, page shell, smoke test | ✅ Approved |
| 3 | The Thread: add, edit, delete goals, outcomes and tasks; tree view; "No why yet" flag | ✅ Approved |
| 4 | Live impact: risk rollup, impact message, highlight | ✅ Approved |
| 5 | Two modes: Outcome / Output switch | ✅ Approved |
| 6 | Polish: example data, clear-example button, README | ✅ Approved |
