import Dexie, { type Table } from 'dexie'

export type TxType = 'income' | 'expense'
export type Frequency = 'weekly' | 'biweekly' | 'monthly'

export interface Category {
  id?: number
  name: string
  type: TxType
  color: string
  archived: 0 | 1
}

export interface Transaction {
  id?: number
  type: TxType
  amountCents: number
  categoryId: number
  date: string
  note?: string
  recurrenceId?: number
  createdAt: number
  updatedAt: number
}

export interface Budget {
  id?: number
  categoryId: number
  monthlyLimitCents: number
}

export interface Recurrence {
  id?: number
  type: TxType
  amountCents: number
  categoryId: number
  frequency: Frequency
  startDate: string
  endDate?: string
  lastRunDate?: string
  note?: string
  active: 0 | 1
  createdAt: number
  updatedAt: number
}

class BudgetDB extends Dexie {
  transactions!: Table<Transaction, number>
  categories!: Table<Category, number>
  budgets!: Table<Budget, number>
  recurrences!: Table<Recurrence, number>

  constructor() {
    super('budget-app')
    this.version(1).stores({
      categories: '++id, name, type, archived',
      transactions: '++id, date, type, categoryId, [type+date]',
    })
    this.version(2).stores({
      categories: '++id, name, type, archived',
      transactions: '++id, date, type, categoryId, recurrenceId, [type+date]',
      budgets: '++id, &categoryId',
      recurrences: '++id, active, frequency',
    })
  }
}

export const db = new BudgetDB()

const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Salary', type: 'income', color: '#16a34a', archived: 0 },
  { name: 'Other Income', type: 'income', color: '#0ea5e9', archived: 0 },
  { name: 'Groceries', type: 'expense', color: '#f97316', archived: 0 },
  { name: 'Rent', type: 'expense', color: '#ef4444', archived: 0 },
  { name: 'Utilities', type: 'expense', color: '#eab308', archived: 0 },
  { name: 'Dining', type: 'expense', color: '#ec4899', archived: 0 },
  { name: 'Transport', type: 'expense', color: '#8b5cf6', archived: 0 },
  { name: 'Shopping', type: 'expense', color: '#14b8a6', archived: 0 },
  { name: 'Entertainment', type: 'expense', color: '#f43f5e', archived: 0 },
  { name: 'Health', type: 'expense', color: '#22c55e', archived: 0 },
  { name: 'Other', type: 'expense', color: '#64748b', archived: 0 },
]

export async function ensureSeeded() {
  const count = await db.categories.count()
  if (count === 0) await db.categories.bulkAdd(DEFAULT_CATEGORIES)
}

export const toCents = (amount: number) => Math.round(amount * 100)
export const fromCents = (cents: number) => cents / 100
export const formatMoney = (cents: number, currency = 'USD') =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(
    fromCents(cents),
  )

export const PALETTE = [
  '#f97316', '#ef4444', '#eab308', '#ec4899', '#8b5cf6',
  '#14b8a6', '#f43f5e', '#22c55e', '#0ea5e9', '#16a34a',
  '#a855f7', '#06b6d4', '#84cc16', '#f59e0b', '#64748b',
]
