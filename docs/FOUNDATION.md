# Throughline — Foundation (Step 1 of 10)

> Working name: **Throughline**. One line from *why* to *how*.

This doc is the rulebook. Code that breaks a rule here is wrong code, even if it works.

---

## 1. The audience, competitors and problem

**Audience**
- Small-to-mid product teams (5–80 people) where product, engineering, design, marketing, sales and support all touch a launch.
- Primary buyer: Head of Product / founder. Daily users: PMs, eng leads, plus non-technical teammates (marketing, ops, support).

**Problem**
> "Teams are looking for a single source of truth that connects strategic *why* to execution *how* without forcing either discipline into a rigid workflow."

Today, strategy lives in docs/slides, roadmaps live in one tool, tickets live in another, feedback lives in a fourth, and the launch checklist lives in a spreadsheet. Nothing is connected, so nobody can answer: *"If this slips, what goal is hurt, and who else has to move?"*

**Competitors (and the gap)**

| Tool type | Good at | Broken for us |
|---|---|---|
| Heavy issue trackers | Engineering *how* | Rigid workflow, siloed from strategy, non-engineers hate it |
| Roadmap / product-strategy tools | Strategic *why* | Disconnected from real execution, goes stale |
| All-in-one docs/wiki workspaces | Flexible | Everything is custom = high maintenance, no structure, no impact analysis |
| Lightweight kanban boards | Simple | No strategy layer, no feedback pipeline, no roadmap constraints |

**Gap we own:** the *link* between them — goal → outcome → epic → task — kept live, with impact shown automatically.

---

## 2. Brand Core — Why do we exist? *(human, aspirational)*

> Every piece of work deserves to know why it matters.

We exist so that the person shipping a button and the person setting the strategy are looking at the same thread. Less status-chasing, less "why are we building this?", more time making things people want.

---

## 3. POV — What is broken in the market? *(confrontational, comparative)*

- **Trackers track tickets, not reasons.** They can tell you a task is "In Progress". They can't tell you which goal dies if it's late.
- **Roadmap tools are slide decks with extra steps.** Beautiful on Monday, fiction by Friday.
- **"All-in-one" usually means "all-on-you".** Endlessly configurable workspaces hand you a box of Lego and call it a house.
- **Non-engineers are second-class citizens.** Marketing gets a guest seat and a spreadsheet.
- **Feedback goes to die in a channel.** Nobody groups it, scores it, or turns it into work.

We are not another tracker. We are the thread through all of it.

---

## 4. Engineering Rules — How must the app behave? *(directive, testable)*

Each rule has a check. If the check fails, the build is wrong.

| # | Rule | Test |
|---|---|---|
| E1 | **Every work item links up to a why.** Tasks → Epic → Outcome → Goal. Orphans are allowed but flagged. | Creating a task with no parent shows an "unlinked" badge; orphan count visible on Home. |
| E2 | **Impact is live.** Changing a date/status recomputes affected items immediately. | Slip an epic by 1 sprint → impact panel lists affected outcomes, goals, launches in the same response. |
| E3 | **Low lag.** Any UI action returns in < 100 ms locally. | Smoke test times every API call; fails if > 100 ms on seed data. |
| E4 | **No forced workflow.** Statuses are a short default list; teams can rename/add. Nothing blocks a move. | Any status → any status is allowed via API. |
| E5 | **Context without clutter.** Default views show ≤ 7 fields per card. Extra fields are one click away. | Card render has ≤ 7 visible fields. |
| E6 | **Non-technical first.** No markdown required, no IDs to remember, plain-English labels. | No UI label contains jargon from the banned list (see Copy). |
| E7 | **Non-siloed.** One data store; every role views the same items through a different lens. | All role views read from the same `/api/items` endpoint. |
| E8 | **Low maintenance.** Zero runtime dependencies. One process. One data file. | `package.json` has no `dependencies`. `npm start` is the only command. |
| E9 | **Permission is simple.** Three roles: Admin, Editor, Viewer. | Viewer write attempt → 403. |
| E10 | **Out-of-the-box integrations.** Webhook out + JSON/CSV in/out work with no setup. | Export → import round-trip produces identical data. |

---

## 5. Design Tradition

**Swiss / International Typographic Style meets calm software.**
- Grid, whitespace, one typeface (system UI stack), strong hierarchy through size and weight, not colour.
- Colour is *meaning*, never decoration: one accent (ink blue) for "why", neutral greys for "how", amber = at risk, red = blocked, green = done.
- Flat. No gradients, no shadows beyond a 1px border. Motion only to show cause → effect (impact highlight).
- Density toggle (Comfortable / Compact) is the only visual setting by default.

**Modular interfaces per phase & role**
Phases: **Discover** (feedback) → **Decide** (goals/outcomes) → **Plan** (roadmap) → **Build** (sprint board) → **Launch** (cross-team checklists).
Each phase is a module (tab). Each role gets a default landing module and a default lens; any user can open any module.

---

## 6. Copy

**Voice:** plain, warm, short. Speaks like a sharp colleague, not a consultant.

- Use: *Goal, Outcome, Epic, Task, Launch, Feedback, At risk, Blocked, Why this matters*
- Banned in UI (E6): *synergy, leverage, ticket, story points, velocity, swimlane, JQL, backlog grooming*
- Empty states tell you the next action: *"No goals yet. Start with one sentence: what should be true in 3 months?"*
- Errors say what happened and what to do: *"Couldn't save — you're a Viewer. Ask an Admin for edit access."*
- Dual-mode labels: **Outcome mode** — "Are we moving the needle?" / **Output mode** — "Are we shipping?"

---

## 7. Defaults and Guardrails

**Defaults (works on minute one)**
- Seeded example workspace (1 goal, 2 outcomes, 3 epics, ~10 tasks, 5 feedback items, 1 launch) — deletable in one click.
- 2-week sprints, starting next Monday.
- Statuses: `Idea → Next → Doing → Done` (+ `Blocked` flag, not a status).
- Feedback scoring: **Reach × Impact × Confidence ÷ Effort** (1–5 scales), pre-filled at 3.
- Launch template: Engineering, Marketing, Sales, Support, Docs — each with 3 default tasks.

**Guardrails**
- WIP nudge: > 5 "Doing" items per person shows a soft warning (never blocks).
- Orphan nudge: unlinked tasks are counted on Home.
- Delete = soft delete for 30 days (undo always available).
- Capacity guardrail: roadmap flags any sprint planned over 100% capacity.
- Max 3 levels of nesting under a Goal — keeps the tree readable.

---

## 8. Business Model

- **Free:** up to 5 users, 1 workspace, all modules. (Land with small teams.)
- **Team — £8/user/month:** unlimited users, roles & permissions, integrations/webhooks, launch templates.
- **Business — £16/user/month:** multiple workspaces, SSO, audit log, advanced impact analysis across workspaces.
- Wedge: free PM-led adoption → expands as marketing/sales/support join for launches (non-engineering seats are the growth loop).
- Low-maintenance engineering keeps hosting costs tiny → healthy margins at low price points.

---

## 9. MVP scope & tech choice (grug-brained)

> grug say: complexity very, very bad. complexity spirit demon. grug keep club ready.

- **Backend:** one Node file (built-ins only, `node:http`, `node:fs`). No framework.
- **Storage:** one JSON file (`data/db.json`), written atomically. Good enough for MVP; swap for SQLite later if needed.
- **Frontend:** plain HTML + one CSS file + plain JS. No build step. No bundler.
- **Tests:** one smoke test script using `node:test`.
- grug not make abstraction until grug see same code 3 times.

---

## 10. The 10 steps

| Step | What | Human approval gate |
|---|---|---|
| **1** | **Foundation** — this doc: brand, POV, rules, design, copy, guardrails, model, plan | ✅ you are here |
| 2 | Skeleton — zero-dep Node server, static shell, JSON store, smoke test | |
| 3 | Data model + API — Goal → Outcome → Epic → Task, links, CRUD, orphan detection | |
| 4 | Core UI — "Thread" view: why → how tree, cards, Home with orphan + risk counts | |
| 5 | Dual Mode — Outcome vs Output toggle | |
| 6 | Feedback pipeline — capture, auto-group, score, convert to epic | |
| 7 | Roadmap with PM constraints — sprints, capacity, dependencies + live impact analysis | |
| 8 | Launches — launch triggers cross-team (non-engineering) workflows in the same place | |
| 9 | Roles & modularity — role-specific views, permissions, customisation (fields, statuses, density) | |
| 10 | Integrations & polish — webhooks, CSV/JSON import/export, perf check, README, deploy notes | |
