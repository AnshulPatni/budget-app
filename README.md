# Budget

A local-first personal budgeting web app. Track income and expenses by category, set monthly budgets, schedule recurring transactions, and view monthly snapshots and yearly summaries with charts.

All data lives in your browser (IndexedDB) — nothing is sent to a server.

## Features

- Add income and expense transactions with category, date, and notes
- Manage categories: add, rename, recolor, archive
- Per-category monthly budgets with progress bars
- Recurring transactions (weekly / biweekly / monthly), auto-generated on app load
- Monthly view: KPI cards, expense pie chart, category totals
- Yearly view: monthly income vs expense bars, cash flow chart, savings rate
- Search and filter transactions by note, category, month, or type
- CSV import / export and full data reset

## Stack

- React 19 + TypeScript + Vite
- Dexie (IndexedDB) for local-first storage
- Tailwind CSS v3
- Recharts for charts
- date-fns, Zod, react-router-dom

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:5173/.

## Build

```bash
npm run build
npm run preview
```
