import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { db, formatMoney } from '../db'
import { sumByType, totalsByCategory } from '../lib/aggregations'
import KpiCard from '../components/KpiCard'

function currentYearMonth() {
  return format(new Date(), 'yyyy-MM')
}

export default function Monthly() {
  const [ym, setYm] = useState<string>(currentYearMonth())

  const txs = useLiveQuery(async () => {
    const start = `${ym}-01`
    const [y, m] = ym.split('-').map(Number)
    const lastDay = new Date(y, m, 0).getDate()
    const end = `${ym}-${String(lastDay).padStart(2, '0')}`
    return db.transactions
      .where('date')
      .between(start, end, true, true)
      .toArray()
  }, [ym])

  const categories = useLiveQuery(() => db.categories.toArray(), [])
  const budgets = useLiveQuery(() => db.budgets.toArray(), [])

  if (!txs || !categories || !budgets) return null

  const { incomeCents, expenseCents, netCents } = sumByType(txs)
  const totals = totalsByCategory(txs, categories)
  const expenseTotals = totals.filter((t) => t.type === 'expense')
  const expenseTotalsById = new Map(
    expenseTotals.map((t) => [t.categoryId, t]),
  )
  const expenseCats = categories.filter(
    (c) => c.type === 'expense' && !c.archived,
  )
  const budgetRows = budgets
    .map((b) => {
      const cat = categories.find((c) => c.id === b.categoryId)
      if (!cat) return null
      const spent = expenseTotalsById.get(cat.id!)?.totalCents ?? 0
      return {
        categoryId: cat.id!,
        name: cat.name,
        color: cat.color,
        limit: b.monthlyLimitCents,
        spent,
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit)
  const totalBudget = budgetRows.reduce((s, r) => s + r.limit, 0)
  const totalBudgetSpent = budgetRows.reduce((s, r) => s + r.spent, 0)
  const pieData = expenseTotals.map((t) => ({
    name: t.name,
    value: t.totalCents,
    color: t.color,
  }))

  const monthLabel = format(new Date(`${ym}-01T00:00`), 'MMMM yyyy')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{monthLabel}</h2>
        <input
          type="month"
          value={ym}
          onChange={(e) => setYm(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Income" cents={incomeCents} tone="income" />
        <KpiCard label="Expenses" cents={expenseCents} tone="expense" />
        <KpiCard label="Net" cents={netCents} tone="net" />
      </div>

      {budgetRows.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-400">
              Budgets
            </h3>
            <span className="text-xs text-slate-500">
              {formatMoney(totalBudgetSpent)} / {formatMoney(totalBudget)}
            </span>
          </div>
          <ul className="space-y-3">
            {budgetRows.map((b) => {
              const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0
              const tone =
                pct >= 100
                  ? 'bg-rose-500'
                  : pct >= 80
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              return (
                <li key={b.categoryId}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ background: b.color }}
                      />
                      {b.name}
                    </span>
                    <span className="tabular-nums text-slate-500">
                      {formatMoney(b.spent)} / {formatMoney(b.limit)}
                      {pct >= 100 && (
                        <span className="ml-2 text-rose-600">
                          (over by {formatMoney(b.spent - b.limit)})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${tone} transition-all`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
          {expenseCats.some(
            (c) => !budgetRows.some((b) => b.categoryId === c.id),
          ) && (
            <p className="mt-3 text-xs text-slate-400">
              Set budgets for more categories on the Manage tab.
            </p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-3">
          <h3 className="mb-2 text-sm font-semibold text-slate-600 dark:text-slate-400">
            Expenses by category
          </h3>
          {pieData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No expenses this month.
            </p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatMoney(Number(v))}
                    contentStyle={{ borderRadius: 8, border: 'none' }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
            Category totals
          </h3>
          {totals.length === 0 ? (
            <p className="text-sm text-slate-500">No transactions.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {totals.map((t) => {
                  const denom =
                    t.type === 'expense' ? expenseCents : incomeCents
                  const pct = denom > 0 ? (t.totalCents / denom) * 100 : 0
                  return (
                    <tr key={t.categoryId}>
                      <td className="py-2">
                        <span className="flex items-center gap-2">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ background: t.color }}
                          />
                          <span className="truncate">{t.name}</span>
                        </span>
                      </td>
                      <td className="py-2 text-right tabular-nums text-slate-500">
                        {pct.toFixed(0)}%
                      </td>
                      <td
                        className={`py-2 text-right font-medium tabular-nums ${
                          t.type === 'income'
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {formatMoney(t.totalCents)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  )
}
