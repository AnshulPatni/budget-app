import CategoriesSection from '../components/CategoriesSection'
import BudgetsSection from '../components/BudgetsSection'
import RecurringSection from '../components/RecurringSection'

export default function Manage() {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Manage</h2>
      <CategoriesSection />
      <BudgetsSection />
      <RecurringSection />
    </div>
  )
}
