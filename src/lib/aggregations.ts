import { format, parseISO } from 'date-fns'
import type { Category, Transaction } from '../db'

export interface CategoryTotal {
  categoryId: number
  name: string
  color: string
  type: 'income' | 'expense'
  totalCents: number
  count: number
}

export function totalsByCategory(
  txs: Transaction[],
  categories: Category[],
): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id!, c]))
  const map = new Map<number, CategoryTotal>()
  for (const t of txs) {
    const cat = byId.get(t.categoryId)
    if (!cat) continue
    const existing = map.get(t.categoryId)
    if (existing) {
      existing.totalCents += t.amountCents
      existing.count += 1
    } else {
      map.set(t.categoryId, {
        categoryId: t.categoryId,
        name: cat.name,
        color: cat.color,
        type: cat.type,
        totalCents: t.amountCents,
        count: 1,
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalCents - a.totalCents)
}

export interface MonthBucket {
  monthIndex: number
  label: string
  incomeCents: number
  expenseCents: number
  netCents: number
}

export function monthlyBuckets(txs: Transaction[], year: number): MonthBucket[] {
  const buckets: MonthBucket[] = Array.from({ length: 12 }, (_, i) => ({
    monthIndex: i,
    label: format(new Date(year, i, 1), 'MMM'),
    incomeCents: 0,
    expenseCents: 0,
    netCents: 0,
  }))
  for (const t of txs) {
    const d = parseISO(t.date)
    if (d.getFullYear() !== year) continue
    const b = buckets[d.getMonth()]
    if (t.type === 'income') b.incomeCents += t.amountCents
    else b.expenseCents += t.amountCents
  }
  for (const b of buckets) b.netCents = b.incomeCents - b.expenseCents
  return buckets
}

export function sumByType(txs: Transaction[]) {
  let incomeCents = 0
  let expenseCents = 0
  for (const t of txs) {
    if (t.type === 'income') incomeCents += t.amountCents
    else expenseCents += t.amountCents
  }
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents }
}
