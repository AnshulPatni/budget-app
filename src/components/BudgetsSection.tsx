import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, formatMoney, fromCents, toCents } from '../db'

export default function BudgetsSection() {
  const categories = useLiveQuery(
    () =>
      db.categories.where('archived').equals(0).sortBy('name').then((cs) =>
        cs.filter((c) => c.type === 'expense'),
      ),
    [],
  )
  const budgets = useLiveQuery(() => db.budgets.toArray(), [])

  if (!categories || !budgets) return null

  const byCat = new Map(budgets.map((b) => [b.categoryId, b]))
  const totalBudget = budgets.reduce((s, b) => s + b.monthlyLimitCents, 0)

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Monthly budgets</h3>
        <span className="text-xs text-slate-500">
          Total: {formatMoney(totalBudget)}
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Set a monthly limit per expense category. Leave blank to remove.
      </p>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {categories.map((c) => (
          <BudgetRow key={c.id} category={c} budget={byCat.get(c.id!)} />
        ))}
      </ul>
    </section>
  )
}

function BudgetRow({
  category,
  budget,
}: {
  category: { id?: number; name: string; color: string }
  budget: { id?: number; monthlyLimitCents: number } | undefined
}) {
  const [value, setValue] = useState(
    budget ? fromCents(budget.monthlyLimitCents).toFixed(2) : '',
  )
  const [saved, setSaved] = useState(false)

  async function onBlur() {
    const trimmed = value.trim()
    if (trimmed === '') {
      if (budget) await db.budgets.delete(budget.id!)
      setSaved(true)
      setTimeout(() => setSaved(false), 800)
      return
    }
    const num = Number(trimmed)
    if (!Number.isFinite(num) || num < 0) return
    const cents = toCents(num)
    if (budget) {
      await db.budgets.update(budget.id!, { monthlyLimitCents: cents })
    } else {
      await db.budgets.add({
        categoryId: category.id!,
        monthlyLimitCents: cents,
      })
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 800)
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span className="flex items-center gap-2 text-sm">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: category.color }}
        />
        {category.name}
      </span>
      <div className="flex items-center gap-2">
        {saved && <span className="text-xs text-emerald-600">Saved</span>}
        <span className="text-xs text-slate-400">$</span>
        <input
          type="number"
          step="0.01"
          min="0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={onBlur}
          placeholder="—"
          className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
        />
      </div>
    </li>
  )
}
