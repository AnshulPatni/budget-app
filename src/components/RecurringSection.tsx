import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import {
  db,
  formatMoney,
  toCents,
  type Frequency,
  type Recurrence,
  type TxType,
} from '../db'
import { materializeRecurrences } from '../lib/recurrences'

const FREQ_LABEL: Record<Frequency, string> = {
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  monthly: 'Monthly',
}

export default function RecurringSection() {
  const recurrences = useLiveQuery(() => db.recurrences.toArray(), [])
  const categories = useLiveQuery(
    () => db.categories.where('archived').equals(0).sortBy('name'),
    [],
  )

  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState<number | ''>('')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!recurrences || !categories) return null

  const filteredCats = categories.filter((c) => c.type === type)
  const catById = new Map(categories.map((c) => [c.id!, c]))

  async function onAdd(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) {
      setError('Invalid amount')
      return
    }
    if (typeof categoryId !== 'number') {
      setError('Pick a category')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setError('Pick a start date')
      return
    }
    const now = Date.now()
    await db.recurrences.add({
      type,
      amountCents: toCents(num),
      categoryId,
      frequency,
      startDate,
      note: note.trim() || undefined,
      active: 1,
      createdAt: now,
      updatedAt: now,
    })
    setAmount('')
    setNote('')
    await materializeRecurrences()
  }

  async function onToggle(r: Recurrence) {
    await db.recurrences.update(r.id!, { active: r.active ? 0 : 1 })
    if (!r.active) await materializeRecurrences()
  }

  async function onDelete(r: Recurrence) {
    if (
      !confirm(
        'Delete this recurring rule? Past generated transactions will remain.',
      )
    )
      return
    await db.recurrences.delete(r.id!)
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-semibold">Recurring transactions</h3>
      <p className="text-xs text-slate-500">
        Auto-create transactions on a schedule (rent, salary, subscriptions).
        New due transactions are generated whenever you reload the app.
      </p>

      <form onSubmit={onAdd} className="grid gap-2 sm:grid-cols-6">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as TxType)
            setCategoryId('')
          }}
          className={selectClass}
        >
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <input
          type="number"
          step="0.01"
          min="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount"
          className={selectClass}
        />
        <select
          value={categoryId}
          onChange={(e) =>
            setCategoryId(e.target.value ? Number(e.target.value) : '')
          }
          className={selectClass}
        >
          <option value="">Category…</option>
          {filteredCats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as Frequency)}
          className={selectClass}
        >
          <option value="monthly">Monthly</option>
          <option value="biweekly">Every 2 weeks</option>
          <option value="weekly">Weekly</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className={selectClass}
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          Add rule
        </button>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          maxLength={200}
          className={`${selectClass} sm:col-span-6`}
        />
        {error && (
          <p className="text-sm text-rose-600 sm:col-span-6">{error}</p>
        )}
      </form>

      {recurrences.length === 0 ? (
        <p className="text-sm text-slate-500">No recurring rules yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {recurrences.map((r) => {
            const cat = catById.get(r.categoryId)
            return (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ background: cat?.color ?? '#64748b' }}
                    />
                    <span className="font-medium">{cat?.name ?? '—'}</span>
                    <span className="text-slate-400">
                      · {FREQ_LABEL[r.frequency]}
                    </span>
                    {!r.active && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 dark:bg-slate-800">
                        Paused
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    Since {r.startDate}
                    {r.lastRunDate && ` · last run ${r.lastRunDate}`}
                    {r.note && ` · ${r.note}`}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-semibold tabular-nums ${
                      r.type === 'income'
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {r.type === 'income' ? '+' : '−'}
                    {formatMoney(r.amountCents)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggle(r)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    {r.active ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(r)}
                    className="text-xs text-slate-400 hover:text-rose-600"
                  >
                    ✕
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

const selectClass =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900'
