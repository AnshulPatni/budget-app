import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, PALETTE, type Category, type TxType } from '../db'

export default function CategoriesSection() {
  const categories = useLiveQuery(() => db.categories.orderBy('name').toArray(), [])
  const [name, setName] = useState('')
  const [type, setType] = useState<TxType>('expense')
  const [color, setColor] = useState(PALETTE[0])
  const [error, setError] = useState<string | null>(null)

  if (!categories) return null

  async function onAdd(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Name required')
      return
    }
    const exists = categories!.some(
      (c) =>
        c.type === type && c.name.toLowerCase() === trimmed.toLowerCase() && !c.archived,
    )
    if (exists) {
      setError('Already exists')
      return
    }
    await db.categories.add({ name: trimmed, type, color, archived: 0 })
    setName('')
  }

  async function onArchive(c: Category) {
    const inUse = await db.transactions
      .where('categoryId')
      .equals(c.id!)
      .count()
    if (
      inUse > 0 &&
      !confirm(
        `${c.name} is used in ${inUse} transaction${inUse > 1 ? 's' : ''}. Archive it? Existing transactions will keep the category, but it won't appear in new transaction forms.`,
      )
    )
      return
    await db.categories.update(c.id!, { archived: 1 })
  }

  async function onUnarchive(c: Category) {
    await db.categories.update(c.id!, { archived: 0 })
  }

  async function onRename(c: Category) {
    const next = prompt('Rename category', c.name)
    if (!next || next.trim() === c.name) return
    await db.categories.update(c.id!, { name: next.trim() })
  }

  async function onRecolor(c: Category, newColor: string) {
    await db.categories.update(c.id!, { color: newColor })
  }

  const active = categories.filter((c) => !c.archived)
  const archived = categories.filter((c) => c.archived)
  const incomeCats = active.filter((c) => c.type === 'income')
  const expenseCats = active.filter((c) => c.type === 'expense')

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-semibold">Categories</h3>

      <form onSubmit={onAdd} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">
            New category
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as TxType)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <ColorSwatches value={color} onChange={setColor} />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          Add
        </button>
        {error && <span className="text-sm text-rose-600">{error}</span>}
      </form>

      <CategoryList
        title="Income"
        items={incomeCats}
        onRename={onRename}
        onRecolor={onRecolor}
        onArchive={onArchive}
      />
      <CategoryList
        title="Expense"
        items={expenseCats}
        onRename={onRename}
        onRecolor={onRecolor}
        onArchive={onArchive}
      />

      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs text-slate-500">
            Archived ({archived.length})
          </summary>
          <ul className="mt-2 space-y-1 text-sm">
            {archived.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between rounded px-2 py-1"
              >
                <span className="flex items-center gap-2 text-slate-400">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: c.color }}
                  />
                  <span className="line-through">{c.name}</span>
                  <span className="text-xs">({c.type})</span>
                </span>
                <button
                  type="button"
                  onClick={() => onUnarchive(c)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function CategoryList({
  title,
  items,
  onRename,
  onRecolor,
  onArchive,
}: {
  title: string
  items: Category[]
  onRename: (c: Category) => void
  onRecolor: (c: Category, color: string) => void
  onArchive: (c: Category) => void
}) {
  if (items.length === 0) return null
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
        {title}
      </div>
      <ul className="space-y-1">
        {items.map((c) => (
          <li
            key={c.id}
            className="flex items-center justify-between rounded px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <div className="flex items-center gap-2">
              <ColorSwatches
                value={c.color}
                onChange={(col) => onRecolor(c, col)}
                compact
              />
              <span>{c.name}</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onRename(c)}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => onArchive(c)}
                className="text-slate-500 hover:text-rose-600"
              >
                Archive
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ColorSwatches({
  value,
  onChange,
  compact,
}: {
  value: string
  onChange: (color: string) => void
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Pick color"
        className={`rounded-full border-2 border-white shadow ring-1 ring-slate-200 dark:ring-slate-700 ${
          compact ? 'h-4 w-4' : 'h-7 w-7'
        }`}
        style={{ background: value }}
      />
      {open && (
        <div className="absolute z-10 mt-2 grid grid-cols-5 gap-1 rounded-lg border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                onChange(c)
                setOpen(false)
              }}
              className="h-5 w-5 rounded-full ring-1 ring-slate-200 dark:ring-slate-700"
              style={{ background: c }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
