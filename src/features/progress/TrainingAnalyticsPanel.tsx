import { useEffect, useState } from 'react'
import { getTrainingAnalytics, type AnalyticsScope } from '../../data/analyticsRepo'
import { listMesosForHistory } from '../../data/mesoRepo'
import { countCompletedSessions } from '../../data/sessionRepo'
import { defaultHistoryScope, historyScopeOptions, scopeKey } from '../history/historyScope'
import { localIsoDate } from '../history/historyFormat'
import { calendarDate } from '../../domain/trainingAnalytics'
import { useT } from '../../i18n/I18nProvider'
import { downloadTextFile } from '../../lib/download'

const units: Record<string, string> = {
  'sleep.mean_minutes': 'min', 'sleep.consistency_sd_minutes': 'min', 'sleep.shortfall_minutes': 'min',
  'weight.mean_kg': 'kg', 'steps.mean_count': 'steps',
  'heart_rate.mean_daily_bpm': 'bpm',
}
const labels: Record<string, string> = {
  'sleep.mean_minutes': 'analytics.sleepMean', 'sleep.consistency_sd_minutes': 'analytics.sleepVariability',
  'sleep.shortfall_minutes': 'analytics.sleepShortfall', 'weight.mean_kg': 'analytics.weightMean',
  'steps.mean_count': 'analytics.stepsMean',
  'heart_rate.mean_daily_bpm': 'analytics.heartRateMean',
}
const recent: AnalyticsScope = { kind: 'recent' }
const analyticsScopeKey = (scope: AnalyticsScope) => scope.kind === 'recent' ? 'recent' : scopeKey(scope)

export function TrainingAnalyticsPanel({ userId }: { userId: string }) {
  const t = useT()
  const latest = calendarDate(localIsoDate(new Date().toISOString()), -1)
  const [through, setThrough] = useState(latest)
  const [options, setOptions] = useState<AnalyticsScope[]>([])
  const [scope, setScope] = useState<AnalyticsScope | null>(null)
  const [target, setTarget] = useState('480')
  const [report, setReport] = useState<Awaited<ReturnType<typeof getTrainingAnalytics>> | null>(null)
  const [error, setError] = useState('')
  const [scopeError, setScopeError] = useState(false)
  const targetMinutes = Number(target)
  const targetValid = Number.isInteger(targetMinutes) && targetMinutes > 0 && targetMinutes <= 1440
  useEffect(() => {
    if (!userId) return
    let active = true
    void Promise.all([listMesosForHistory(userId), countCompletedSessions(userId, null)]).then(([mesos, count]) => {
      if (!active) return
      const byId = new Map(mesos.map((meso) => [meso.id, meso]))
      const available = historyScopeOptions(mesos, count > 0).map(({ scope }): AnalyticsScope => {
        if (scope.kind === 'unassigned') return scope
        const meso = byId.get(scope.mesoId)!
        return { ...scope, name: meso.name, active: meso.is_active }
      })
      const preferred = defaultHistoryScope(mesos, count > 0)
      setOptions([...available, recent])
      setScope(available.find((option) => preferred && analyticsScopeKey(option) === scopeKey(preferred)) ?? recent)
    }).catch(() => { if (active) setScopeError(true) })
    return () => { active = false }
  }, [userId])
  useEffect(() => {
    if (!scope || !userId || !targetValid) return
    let active = true
    setError('')
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    void getTrainingAnalytics(userId, through, timeZone, targetMinutes, scope).then((data) => {
      if (active) { setReport(data); setError('') }
    }).catch(() => { if (active) setError('analytics.loadError') })
    return () => { active = false }
  }, [scope, userId, through, targetMinutes, targetValid])
  const current = targetValid && scope && report?.cutoff === through && analyticsScopeKey(report.scope) === analyticsScopeKey(scope)
    && report.settings.sleepTargetMinutes === targetMinutes ? report : null
  const matched = current?.training.matchedRepObservations.filter((row) => row.previousReps !== null).slice(-8).reverse()
  async function exportReport() {
    if (!current) return
    try {
      const label = current.scope.kind === 'meso' ? current.scope.name : current.scope.kind
      const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'meso'
      await downloadTextFile(`momentum-analytics-${slug}-${current.range.through}.json`, JSON.stringify(current, null, 2), 'application/json')
    } catch {
      setError('analytics.exportError')
    }
  }
  return (
    <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-end gap-3 text-sm">
          {scope && <label>{t('analytics.trainingBlock')} <select value={analyticsScopeKey(scope)} onChange={(event) => {
            const next = options.find((option) => analyticsScopeKey(option) === event.target.value)
            if (next) setScope(next)
          }} className="rounded border bg-white p-1 dark:bg-[#1b2030]">
            {options.map((option) => <option key={analyticsScopeKey(option)} value={analyticsScopeKey(option)}>
              {option.kind === 'meso' ? option.name : option.kind === 'unassigned' ? t('history.unassigned') : t('analytics.recent')}
            </option>)}
          </select></label>}
          <label>{t('analytics.through')} <input type="date" max={latest} value={through}
            onChange={(event) => { if (event.target.value) setThrough(event.target.value) }} className="rounded border bg-transparent p-1" /></label>
          <label>{t('analytics.sleepTarget')} <input type="number" min="1" max="1440" value={target}
            onChange={(event) => setTarget(event.target.value)} className="w-20 rounded border bg-transparent p-1" /></label>
          <button type="button" disabled={!current} onClick={() => void exportReport()}
            className="rounded bg-brand-700 px-3 py-1.5 text-white disabled:opacity-50">{t('analytics.export')}</button>
        </div>
        {error && <p role="alert" className="text-sm text-red-500">{t(error)}</p>}
        {scopeError && <p role="alert" className="text-sm text-red-500">{t('analytics.scopeError')}</p>}
        {!targetValid && <p role="status" className="text-sm">{t('analytics.invalidTarget')}</p>}
        {targetValid && !current && !error && !scopeError && <p role="status" className="text-sm">{t('analytics.loading')}</p>}
        {current && <>
          <p className="text-sm text-slate-500">{t('analytics.range').replace('{from}', current.range.from).replace(/\{through\}/g, current.range.through)}</p>
          <section>
            <h2 className="font-semibold">{t('analytics.weeklyTraining')}</h2>
            {current.training.sessions.length === 0 && <p className="text-sm">{t('analytics.noWorkouts')}</p>}
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {current.training.weeks.map((week) => <li key={week.week} className="py-2">
                <div><strong>{week.week}</strong> · {t('analytics.weekSummary').replace('{sessions}', String(week.sessions)).replace('{sets}', String(week.workingSets)).replace('{deloads}', String(week.deloadSessions))}</div>
                <div>{t('analytics.effortSummary').replace('{highEffort}', String(week.highEffortSets)).replace('{samples}', String(week.rirSamples)).replace('{sets}', String(week.workingSets))}</div>
                {week.coveredDays !== 7 && <div>{t('analytics.partialWeek').replace('{days}', String(week.coveredDays))}</div>}
                {week.reducedVolume && <div>{t('analytics.reducedVolume').replace('{sets}', String(week.baselineWorkingSets))}</div>}
              </li>)}
            </ul>
          </section>
          <section>
            <h2 className="font-semibold">{t('analytics.recovery')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr><th>{t('analytics.metric')}</th>{current.settings.windows.map((window) => <th key={window} className="p-2">{t('analytics.window').replace('{days}', String(window))}</th>)}</tr></thead>
                <tbody>{Object.entries(labels).map(([id, label]) => <tr key={id}>
                  <th scope="row" className="font-normal">{t(label)}</th>
                  {current.recovery.filter((metric) => metric.id === id).map((metric) => <td key={metric.windowDays} className="p-2">
                    {metric.value === null ? '—' : `${metric.value.toFixed(1)} ${units[id]}`}
                    <span className="block text-xs text-slate-500">{t('analytics.coverage').replace('{observed}', String(metric.sampleSize)).replace('{total}', String(metric.windowDays))}</span>
                  </td>)}
                </tr>)}</tbody>
              </table>
            </div>
          </section>
          <section>
            <h2 className="font-semibold">{t('analytics.matchedSets')}</h2>
            <p className="text-xs text-slate-500">{t('analytics.matchExplanation')}</p>
            {matched?.length ? <ul className="text-sm">{matched.map((row) =>
              <li key={`${row.sessionId}:${row.exerciseId}:${row.loadKg}:${row.rir}`}>
                {row.day} · {row.name} · {t('analytics.matchSummary').replace('{load}', String(row.loadKg)).replace('{rir}', String(row.rir)).replace('{previous}', String(row.previousReps)).replace('{current}', String(row.reps))}
              </li>)}</ul> : <p className="text-sm">{t('analytics.noMatches')}</p>}
          </section>
          {current.exerciseNotes.length > 0 && <section>
            <h2 className="font-semibold">{t('analytics.exerciseNotes')}</h2>
            <ul className="space-y-2 text-sm">{current.exerciseNotes.map((note) =>
              <li key={note.id} className="whitespace-pre-wrap">{note.body}</li>)}</ul>
          </section>}
        </>}
      </div>
    </section>
  )
}
