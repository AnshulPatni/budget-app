import { NavLink, Route, Routes } from 'react-router-dom'
import AddTransaction from './pages/AddTransaction'
import Monthly from './pages/Monthly'
import Yearly from './pages/Yearly'
import Manage from './pages/Manage'
import Settings from './pages/Settings'

const tabs = [
  { to: '/', label: 'Add' },
  { to: '/monthly', label: 'Monthly' },
  { to: '/yearly', label: 'Yearly' },
  { to: '/manage', label: 'Manage' },
  { to: '/settings', label: 'Settings' },
]

export default function App() {
  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Budget</h1>
        <nav className="flex gap-1 rounded-lg bg-slate-200/60 p-1 dark:bg-slate-800/60">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<AddTransaction />} />
          <Route path="/monthly" element={<Monthly />} />
          <Route path="/yearly" element={<Yearly />} />
          <Route path="/manage" element={<Manage />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  )
}
