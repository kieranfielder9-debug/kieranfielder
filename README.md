# Throughline

One line from *why* to *how*. Every piece of work shows the goal it serves.

## Run it

Needs Node 20 or newer. Nothing to install.

```
npm start      # → http://localhost:3000
npm test       # smoke test
```

Your data lives in `data/db.json` (made on first run). Delete it to start fresh.

Optional settings:

- `PORT=4000` to use another port.
- `HOST=0.0.0.0` to share on your network. There are no logins yet, so anyone who can reach it can edit.
- `DB_FILE=/path/to/db.json` to keep data somewhere else.

## The rulebook

[docs/FOUNDATION.md](docs/FOUNDATION.md): brand, point of view, engineering rules, design, copy and plan. Code that breaks it is wrong code.
