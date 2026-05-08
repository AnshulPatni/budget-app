import { formatMoney } from '../db'

type Tone = 'income' | 'expense' | 'net'

const toneClass: Record<Tone, string> = {
  income: 'text-emerald-600 dark:text-emerald-400',
  expense: 'text-rose-600 dark:text-rose-400',
  net: 'text-slate-900 dark:text-slate-100',
}

export default function KpiCard({
  label,
  cents,
  tone,
}: {
  label: string
  cents: number
  tone: Tone
}) {
  const sign = tone === 'net' ? (cents < 0 ? '−' : cents > 0 ? '+' : '') : ''
  const cls =
    tone === 'net'
      ? cents < 0
        ? 'text-rose-600 dark:text-rose-400'
        : cents > 0
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-slate-500'
      : toneClass[tone]
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className={`mt-1 text-2xl font-semibold ${cls}`}>
        {sign}
        {formatMoney(Math.abs(cents))}
      </div>
    </div>
  )
}
