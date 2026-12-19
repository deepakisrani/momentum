import { useAuth } from '../../auth/useAuth'
import { TrainingAnalyticsPanel } from './TrainingAnalyticsPanel'

export function AnalyticsPage() {
  const { session } = useAuth()
  if (!session) return null
  return (
    <div className="min-h-screen bg-white px-4 py-5 text-slate-900 sm:p-6 dark:bg-[#0f1115] dark:text-white">
      <div className="mx-auto max-w-4xl">
        <TrainingAnalyticsPanel key={session.user.id} userId={session.user.id} />
      </div>
    </div>
  )
}
