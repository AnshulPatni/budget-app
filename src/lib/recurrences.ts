import { addMonths, addWeeks, format, isAfter, parseISO } from 'date-fns'
import { db, type Frequency, type Recurrence, type Transaction } from '../db'

function advance(date: Date, frequency: Frequency): Date {
  if (frequency === 'weekly') return addWeeks(date, 1)
  if (frequency === 'biweekly') return addWeeks(date, 2)
  return addMonths(date, 1)
}

function dueDates(rec: Recurrence, today: Date): string[] {
  const start = parseISO(rec.startDate)
  const end = rec.endDate ? parseISO(rec.endDate) : today
  const limit = isAfter(end, today) ? today : end
  const cursorStart = rec.lastRunDate ? parseISO(rec.lastRunDate) : null

  const dates: string[] = []
  let d = start
  while (!isAfter(d, limit)) {
    if (!cursorStart || isAfter(d, cursorStart)) {
      dates.push(format(d, 'yyyy-MM-dd'))
    }
    d = advance(d, rec.frequency)
  }
  return dates
}

export interface MaterializeResult {
  generated: number
}

export async function materializeRecurrences(
  asOf: Date = new Date(),
): Promise<MaterializeResult> {
  const actives = await db.recurrences.where('active').equals(1).toArray()
  if (actives.length === 0) return { generated: 0 }

  let generated = 0
  for (const rec of actives) {
    const dates = dueDates(rec, asOf)
    if (dates.length === 0) continue
    const now = Date.now()
    const txs: Transaction[] = dates.map((date) => ({
      type: rec.type,
      amountCents: rec.amountCents,
      categoryId: rec.categoryId,
      date,
      note: rec.note,
      recurrenceId: rec.id,
      createdAt: now,
      updatedAt: now,
    }))
    await db.transaction(
      'rw',
      db.transactions,
      db.recurrences,
      async () => {
        await db.transactions.bulkAdd(txs)
        await db.recurrences.update(rec.id!, {
          lastRunDate: dates[dates.length - 1],
          updatedAt: now,
        })
      },
    )
    generated += txs.length
  }
  return { generated }
}
