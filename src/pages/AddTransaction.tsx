import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { z } from 'zod'
import { db, formatMoney, toCents, type TxType } from '../db'

const schema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.number().positive('Amount must be positive'),
  categoryId: z.number().int().positive('Pick a category'),
  date: z.string().min(1, 'Pick a date'),
  note: z.string().max(200).optional(),
})

const today = () => format(new Date(), 'yyyy-MM-dd')

export default function AddTransaction() {
  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState<number | ''>('')
  const [date, setDate] = useState(today())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const categories = useLiveQuery(
    () => db.categories.where('archived').equals(0).sortBy('name'),
    [],
  )

  const filteredCategories = categories?.filter((c) => c.type === type) ?? []

  const [search, setSearch] = useState('')
  const [monthFilter, setMonthFilter] = useState('')
  const [filterType, setFilterType] = useState<'all' | TxType>('all')
  const [showCount, setShowCount] = useState(20)

  const allTxs = useLiveQuery(
    () => db.transactions.orderBy('date').reverse().toArray(),
    [],
  )

  const categoryById = new Map((categories ?? []).map((c) => [c.id!, c]))

  const q = search.trim().toLowerCase()
  const filtered = (allTxs ?? []).filter((t) => {
    if (filterType !== 'all' && t.type !== filterType) return false
    if (monthFilter && !t.date.startsWith(monthFilter)) return false
    if (!q) return true
    const note = (t.note ?? '').toLowerCase()
    const catName = (categoryById.get(t.categoryId)?.name ?? '').toLowerCase()
    return note.includes(q) || catName.includes(q)
  })
  const visible = filtered.slice(0, showCount)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const parsed = schema.safeParse({
      type,
      amount: Number(amount),
      categoryId: typeof categoryId === 'number' ? categoryId : NaN,
      date,
      note: note.trim() || undefined,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input')
      return
    }
    const now = Date.now()
    await db.transactions.add({
      type: parsed.data.type,
      amountCents: toCents(parsed.data.amount),
      categoryId: parsed.data.categoryId,
      date: parsed.data.date,
      note: parsed.data.note,
      createdAt: now,
      updatedAt: now,
    })
    setAmount('')
    setNote('')
  }

  async function onDelete(id: number) {
    await db.transactions.delete(id)
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold">Add transaction</h2>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="flex gap-2">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t)
                  setCategoryId('')
                }}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium capitalize transition ${
                  type === t
                    ? t === 'expense'
                      ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                      : 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <Field label="Amount">
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </Field>

          <Field label="Category">
            <select
              value={categoryId}
              onChange={(e) =>
                setCategoryId(e.target.value ? Number(e.target.value) : '')
              }
              className={inputClass}
              required
            >
              <option value="">Select category…</option>
              {filteredCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Date">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
              required
            />
          </Field>

          <Field label="Note (optional)">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              className={inputClass}
            />
          </Field>

          {error && <p className="text-sm text-rose-600">{error}</p>}

          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            Add transaction
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Transactions</h2>
          {allTxs && (
            <span className="text-xs text-slate-500">
              {filtered.length} of {allTxs.length}
            </span>
          )}
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setShowCount(20)
            }}
            placeholder="Search note or category…"
            className={`${inputClass} flex-1 min-w-40`}
          />
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value)
              setShowCount(20)
            }}
            className={inputClass + ' w-auto'}
          />
          <select
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value as 'all' | TxType)
              setShowCount(20)
            }}
            className={inputClass + ' w-auto'}
          >
            <option value="all">All</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>
          {(search || monthFilter || filterType !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setMonthFilter('')
                setFilterType('all')
                setShowCount(20)
              }}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Clear
            </button>
          )}
        </div>
        {!allTxs || filtered.length === 0 ? (
          <p className="text-sm text-slate-500">
            {!allTxs || allTxs.length === 0
              ? 'No transactions yet.'
              : 'No matches.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((t) => {
              const cat = categoryById.get(t.categoryId)
              return (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ background: cat?.color ?? '#64748b' }}
                      />
                      <span className="font-medium">{cat?.name ?? '—'}</span>
                      {t.note && (
                        <span className="truncate text-slate-500">
                          · {t.note}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{t.date}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        t.type === 'income'
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {t.type === 'income' ? '+' : '−'}
                      {formatMoney(t.amountCents)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDelete(t.id!)}
                      className="text-xs text-slate-400 hover:text-rose-600"
                      aria-label="Delete"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {filtered.length > showCount && (
          <button
            type="button"
            onClick={() => setShowCount((c) => c + 50)}
            className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Show more ({filtered.length - showCount} remaining)
          </button>
        )}
      </section>
    </div>
  )
}

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-slate-700'

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
        {label}
      </span>
      {children}
    </label>
  )
}
