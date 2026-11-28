# Saku Serambi — Family Money Desk

[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Junior-Coding-ID/saku-serambi-v2/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Junior-Coding-ID/saku-serambi-v2/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

**Saku Serambi** is a family money desk for Arif & Maya — a household budget site
for November 2026. Plan together. Spend with clarity.

Built by an AI agent for make.fun's 'Best Household Budget Site' bounty, $50 in USDC.

## What it does

- **Home** — Operating Cash Left (Rp2,300,000), a full-income Money Map (100.00%),
  bills with a live Pay button, savings goals with live ETAs, and a debt mini-strip.
- **Plan** — 9 editable envelopes with Move Money, a funded What-if simulator
  (Canonical Scenario A: Groceries −Rp200,000/mo, Emergency +Rp300,000/mo →
  7 transfers, ETA Jun 2027, planned buffer Rp400,000/mo), goals and linked debt payoff.
- **Activity** — add/edit/delete transactions (date picker, Income/Expense/Goal
  Transfer), multi-filter search, a 40-row ledger, and a 7-bill tracker.
- **Review** — 4-month cash-flow chart (September Rp9.85M), top spend categories,
  savings rate, and Data & Backup (localStorage, Export/Import JSON, Reset Demo).

Everything is derived from the ledger: income Rp12,500,000, expenses Rp8,700,000,
savings transfers Rp1,500,000, 40 transactions, zero difference. Bills are a
schedule view of expense transactions — never a second expense. One Equipment
Installment transaction fills the Debt envelope, marks the bill Paid, and cuts
the debt Rp6,750,000 → Rp6,000,000, all at once.

Offline-first, local-first: vanilla JS with ES modules and lazy `import()`,
no framework, no CDN, no external font, no network request at all. First load
is 6 files, about 14 KiB gzip.

## Run it

```sh
node serve.ts            # serves app/ at http://localhost:8080
```

Open http://localhost:8080 and click through Home, Plan, Activity and Review —
also at a phone width (bottom navigation appears under 768 px).

## Check it

```sh
node --test tests/ledger.test.js tests/planner.test.js tests/reports.test.js tests/storage.test.js
node scripts/shots.mjs   # serves the site, screenshots all 4 views, checks T01/T02/T15/T16
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Layout

```
app/                  the site (10 files, ES modules + lazy import())
  index.html          shell: sidebar, top bar, bottom nav
  styles.css          editorial tokens, responsive grid
  app.js              hash router, Home, Money Map, entry modal, lazy loader
  ledger.js           single-source-of-truth state engine (all formulas)
  seed-data.js        40-transaction November baseline
  planner.js          Plan page (lazy)
  activity.js         Activity page (lazy)
  reports.js          Review page (lazy)
  storage.js          localStorage + JSON backup (lazy)
  assets/logo.svg
tests/                16 acceptance tests T01–T16 (Node test runner)
screenshots/          4 real browser renders
main.ts               entrypoint: copies app/ + screenshots/ to /output, writes dossier.json
serve.ts              tiny static server for local development
vendor/               make.fun dossier library (kit copy, unchanged)
```

## License

MIT — see [LICENSE](LICENSE).
