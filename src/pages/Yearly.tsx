import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { db, formatMoney, fromCents } from '../db'
import { monthlyBuckets, sumByType, totalsByCategory } from '../lib/aggregations'
import KpiCard from '../components/KpiCard'

const currentYear = () => new Date().getFullYear()

export default function Yearly() {
  const [year, setYear] = useState<number>(currentYear())

  const txs = useLiveQuery(async () => {
    const start = `${year}-01-01`
    const end = `${year}-12-31`
    return db.transactions
      .where('date')
      .between(start, end, true, true)
      .toArray()
  }, [year])

  const categories = useLiveQuery(() => db.categories.toArray(), [])

  if (!txs || !categories) return null

  const buckets = monthlyBuckets(txs, year)
  const { incomeCents, expenseCents, netCents } = sumByType(txs)
  const totals = totalsByCategory(txs, categories)
  const monthsWithData = buckets.filter(
    (b) => b.incomeCents > 0 || b.expenseCents > 0,
  ).length
  const avgIncome = monthsWithData > 0 ? incomeCents / monthsWithData : 0
  const avgExpense = monthsWithData > 0 ? expenseCents / monthsWithData : 0
  const savingsRate = incomeCents > 0 ? (netCents / incomeCents) * 100 : 0

  const chartData = buckets.map((b) => ({
    label: b.label,
    income: fromCents(b.incomeCents),
    expense: fromCents(b.expenseCents),
    net: fromCents(b.netCents),
  }))

  const yearOptions: number[] = []
  const cy = currentYear()
  for (let y = cy - 5; y <= cy + 1; y++) yearOptions.push(y)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{year}</h2>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Income" cents={incomeCents} tone="income" />
        <KpiCard label="Expenses" cents={expenseCents} tone="expense" />
        <KpiCard label="Net" cents={netCents} tone="net" />
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Savings rate
          </div>
          <div
            className={`mt-1 text-2xl font-semibold ${
              savingsRate < 0
                ? 'text-rose-600'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {savingsRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            avg in {formatMoney(Math.round(avgIncome))} · out{' '}
            {formatMoney(Math.round(avgExpense))}
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-2 text-sm font-semibold text-slate-600 dark:text-slate-400">
          Monthly income vs expenses
        </h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" />
              <YAxis tickFormatter={(v) => `$${v}`} />
              <Tooltip
                formatter={(v) => formatMoney(Math.round(Number(v) * 100))}
                contentStyle={{ borderRadius: 8, border: 'none' }}
              />
              <Legend />
              <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-2 text-sm font-semibold text-slate-600 dark:text-slate-400">
          Monthly cash flow
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" />
              <YAxis tickFormatter={(v) => `$${v}`} />
              <ReferenceLine y={0} stroke="#94a3b8" />
              <Tooltip
                formatter={(v) => formatMoney(Math.round(Number(v) * 100))}
                contentStyle={{ borderRadius: 8, border: 'none' }}
              />
              <Bar dataKey="net" name="Net" radius={[4, 4, 0, 0]}>
                {chartData.map((d, i) => (
                  <Cell
                    key={i}
                    fill={d.net >= 0 ? '#10b981' : '#f43f5e'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
          Yearly category totals
        </h3>
        {totals.length === 0 ? (
          <p className="text-sm text-slate-500">No transactions for {year}.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="pb-2 font-medium">Category</th>
                <th className="pb-2 text-right font-medium">Count</th>
                <th className="pb-2 text-right font-medium">Monthly avg</th>
                <th className="pb-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {totals.map((t) => (
                <tr key={t.categoryId}>
                  <td className="py-2">
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ background: t.color }}
                      />
                      <span className="truncate">{t.name}</span>
                      <span className="text-xs text-slate-400">
                        {t.type}
                      </span>
                    </span>
                  </td>
                  <td className="py-2 text-right tabular-nums text-slate-500">
                    {t.count}
                  </td>
                  <td className="py-2 text-right tabular-nums text-slate-500">
                    {formatMoney(Math.round(t.totalCents / 12))}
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
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
