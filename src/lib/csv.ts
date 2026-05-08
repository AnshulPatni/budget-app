import { db, fromCents, toCents, type Category, type Transaction } from '../db'

const HEADER = ['date', 'type', 'amount', 'category', 'note']

function escape(field: string): string {
  if (/[",\n]/.test(field)) return `"${field.replace(/"/g, '""')}"`
  return field
}

function parseLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cur += ch
      }
    } else {
      if (ch === ',') {
        out.push(cur)
        cur = ''
      } else if (ch === '"') {
        inQuotes = true
      } else {
        cur += ch
      }
    }
  }
  out.push(cur)
  return out
}

export async function exportCsv(): Promise<string> {
  const [txs, categories] = await Promise.all([
    db.transactions.orderBy('date').toArray(),
    db.categories.toArray(),
  ])
  const byId = new Map(categories.map((c) => [c.id!, c]))
  const rows = [HEADER.join(',')]
  for (const t of txs) {
    const cat = byId.get(t.categoryId)
    rows.push(
      [
        t.date,
        t.type,
        fromCents(t.amountCents).toFixed(2),
        escape(cat?.name ?? 'Unknown'),
        escape(t.note ?? ''),
      ].join(','),
    )
  }
  return rows.join('\n')
}

export function downloadCsv(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export interface ImportResult {
  added: number
  skipped: number
  newCategories: number
  errors: string[]
}

export async function importCsv(text: string): Promise<ImportResult> {
  const result: ImportResult = {
    added: 0,
    skipped: 0,
    newCategories: 0,
    errors: [],
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) return result

  const header = parseLine(lines[0]).map((h) => h.trim().toLowerCase())
  const idx = {
    date: header.indexOf('date'),
    type: header.indexOf('type'),
    amount: header.indexOf('amount'),
    category: header.indexOf('category'),
    note: header.indexOf('note'),
  }
  if (idx.date < 0 || idx.type < 0 || idx.amount < 0 || idx.category < 0) {
    result.errors.push(
      'CSV header must include: date, type, amount, category (note optional)',
    )
    return result
  }

  const categories = await db.categories.toArray()
  const catByKey = new Map<string, Category>()
  for (const c of categories) catByKey.set(`${c.type}:${c.name.toLowerCase()}`, c)

  const palette = [
    '#f97316', '#ef4444', '#eab308', '#ec4899', '#8b5cf6',
    '#14b8a6', '#f43f5e', '#22c55e', '#0ea5e9', '#16a34a', '#64748b',
  ]
  let paletteIdx = 0

  const now = Date.now()
  const toAdd: Transaction[] = []

  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i])
    const date = cells[idx.date]?.trim()
    const type = cells[idx.type]?.trim().toLowerCase()
    const amountStr = cells[idx.amount]?.trim()
    const catName = cells[idx.category]?.trim()
    const note = idx.note >= 0 ? cells[idx.note]?.trim() : ''

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      result.errors.push(`Row ${i + 1}: invalid date "${date}"`)
      result.skipped++
      continue
    }
    if (type !== 'income' && type !== 'expense') {
      result.errors.push(`Row ${i + 1}: type must be income or expense`)
      result.skipped++
      continue
    }
    const amount = Number(amountStr)
    if (!Number.isFinite(amount) || amount <= 0) {
      result.errors.push(`Row ${i + 1}: invalid amount "${amountStr}"`)
      result.skipped++
      continue
    }
    if (!catName) {
      result.errors.push(`Row ${i + 1}: missing category`)
      result.skipped++
      continue
    }

    const key = `${type}:${catName.toLowerCase()}`
    let cat = catByKey.get(key)
    if (!cat) {
      const id = await db.categories.add({
        name: catName,
        type,
        color: palette[paletteIdx++ % palette.length],
        archived: 0,
      })
      cat = { id, name: catName, type, color: palette[(paletteIdx - 1) % palette.length], archived: 0 }
      catByKey.set(key, cat)
      result.newCategories++
    }

    toAdd.push({
      type,
      amountCents: toCents(amount),
      categoryId: cat.id!,
      date,
      note: note || undefined,
      createdAt: now,
      updatedAt: now,
    })
  }

  if (toAdd.length > 0) {
    await db.transactions.bulkAdd(toAdd)
    result.added = toAdd.length
  }
  return result
}
