import { useRef, useState } from 'react'
import { format } from 'date-fns'
import { db, ensureSeeded } from '../db'
import { downloadCsv, exportCsv, importCsv, type ImportResult } from '../lib/csv'

export default function Settings() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importStatus, setImportStatus] = useState<ImportResult | null>(null)
  const [importing, setImporting] = useState(false)

  async function onExport() {
    const csv = await exportCsv()
    const today = format(new Date(), 'yyyy-MM-dd')
    downloadCsv(csv, `budget-export-${today}.csv`)
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setImportStatus(null)
    try {
      const text = await file.text()
      const result = await importCsv(text)
      setImportStatus(result)
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function onClear() {
    if (
      !confirm(
        'Delete ALL transactions and categories? This cannot be undone.',
      )
    )
      return
    await db.transactions.clear()
    await db.categories.clear()
    await ensureSeeded()
    setImportStatus(null)
    alert('All data cleared. Default categories restored.')
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Settings</h2>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-semibold">Export</h3>
          <p className="text-sm text-slate-500">
            Download all transactions as a CSV file.
          </p>
        </div>
        <button
          type="button"
          onClick={onExport}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
        >
          Download CSV
        </button>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-semibold">Import</h3>
          <p className="text-sm text-slate-500">
            CSV columns: <code>date, type, amount, category, note</code>.
            Unknown categories will be created automatically.
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          onChange={onImport}
          disabled={importing}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700 dark:text-slate-300 dark:file:bg-slate-100 dark:file:text-slate-900"
        />
        {importStatus && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800">
            <p>
              Added <strong>{importStatus.added}</strong> · skipped{' '}
              <strong>{importStatus.skipped}</strong> · new categories{' '}
              <strong>{importStatus.newCategories}</strong>
            </p>
            {importStatus.errors.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-rose-600">
                  {importStatus.errors.length} error
                  {importStatus.errors.length > 1 ? 's' : ''}
                </summary>
                <ul className="mt-1 list-disc pl-5 text-xs text-rose-600">
                  {importStatus.errors.slice(0, 20).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/50 p-5 shadow-sm dark:border-rose-900/50 dark:bg-rose-950/20">
        <div>
          <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
            Danger zone
          </h3>
          <p className="text-sm text-slate-500">
            Permanently delete all transactions and categories.
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50"
        >
          Clear all data
        </button>
      </section>
    </div>
  )
}
