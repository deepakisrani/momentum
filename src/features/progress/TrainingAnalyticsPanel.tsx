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
const field = 'block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-base dark:border-slate-700 dark:bg-[#1b2030]'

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
    <div className="min-w-0 space-y-6">
      <div className="grid grid-cols-2 items-end gap-3 rounded-xl border border-slate-200 p-3 text-sm sm:grid-cols-4 sm:p-4 dark:border-slate-800">
        {scope && <label className="col-span-2 grid min-w-0 gap-1 sm:col-span-1">{t('analytics.trainingBlock')} <select value={analyticsScopeKey(scope)} onChange={(event) => {
          const next = options.find((option) => analyticsScopeKey(option) === event.target.value)
          if (next) setScope(next)
        }} className={field}>
          {options.map((option) => <option key={analyticsScopeKey(option)} value={analyticsScopeKey(option)}>
            {option.kind === 'meso' ? option.name : option.kind === 'unassigned' ? t('history.unassigned') : t('analytics.recent')}
          </option>)}
        </select></label>}
        <label className="grid min-w-0 gap-1">{t('analytics.through')} <input type="date" max={latest} value={through}
          onChange={(event) => { if (event.target.value) setThrough(event.target.value) }} className={field} /></label>
        <label className="grid min-w-0 gap-1">{t('analytics.sleepTarget')} <input type="number" min="1" max="1440" value={target}
          onChange={(event) => setTarget(event.target.value)} className={field} /></label>
        <button type="button" disabled={!current} onClick={() => void exportReport()}
          className="col-span-2 min-h-11 rounded-lg bg-brand-700 px-3 py-2 font-semibold text-white disabled:opacity-50 sm:col-span-1">{t('analytics.export')}</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-500">{t(error)}</p>}
      {scopeError && <p role="alert" className="text-sm text-red-500">{t('analytics.scopeError')}</p>}
      {!targetValid && <p role="status" className="text-sm">{t('analytics.invalidTarget')}</p>}
      {targetValid && !current && !error && !scopeError && <p role="status" className="text-sm">{t('analytics.loading')}</p>}
      {current && <>
        <p className="text-sm text-slate-500">{t('analytics.range').replace('{from}', current.range.from).replace(/\{through\}/g, current.range.through)}</p>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t('analytics.weeklyTraining')}</h2>
          {current.training.sessions.length === 0 && <p className="text-sm">{t('analytics.noWorkouts')}</p>}
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {current.training.weeks.map((week) => <li key={week.week} className="space-y-1 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <strong className="block">{week.week}</strong>
              <div>{t('analytics.weekSummary').replace('{sessions}', String(week.sessions)).replace('{sets}', String(week.workingSets)).replace('{deloads}', String(week.deloadSessions))}</div>
              <div className="text-slate-600 dark:text-slate-300">{t('analytics.effortSummary').replace('{highEffort}', String(week.highEffortSets)).replace('{samples}', String(week.rirSamples)).replace('{sets}', String(week.workingSets))}</div>
              {week.coveredDays !== 7 && <div>{t('analytics.partialWeek').replace('{days}', String(week.coveredDays))}</div>}
              {week.reducedVolume && <div>{t('analytics.reducedVolume').replace('{sets}', String(week.baselineWorkingSets))}</div>}
            </li>)}
          </ul>
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t('analytics.recovery')}</h2>
          <ul className="grid gap-2 md:hidden">
            {Object.entries(labels).map(([id, label]) => (
              <li key={id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <h3 className="mb-2 text-sm font-semibold">{t(label)}</h3>
                <dl className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
                  {current.recovery.filter((metric) => metric.id === id).map((metric) => (
                    <div key={metric.windowDays} className="min-w-0 rounded-md bg-slate-100 p-2 dark:bg-[#1b2030]">
                      <dt className="text-xs text-slate-600 dark:text-slate-300">{t('analytics.window').replace('{days}', String(metric.windowDays))}</dt>
                      <dd className="break-words text-sm font-semibold tabular-nums">{metric.value === null ? '—' : `${metric.value.toFixed(1)} ${units[id]}`}</dd>
                      <dd className="text-xs text-slate-600 dark:text-slate-300">{t('analytics.coverage').replace('{observed}', String(metric.sampleSize)).replace('{total}', String(metric.windowDays))}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 p-3 md:block dark:border-slate-800">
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
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t('analytics.matchedSets')}</h2>
          <p className="text-xs text-slate-500">{t('analytics.matchExplanation')}</p>
          {matched?.length ? <ul className="grid gap-2 text-sm sm:grid-cols-2">{matched.map((row) =>
            <li key={`${row.sessionId}:${row.exerciseId}:${row.loadKg}:${row.rir}`} className="min-w-0 space-y-1 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <strong className="block break-words">{row.name}</strong>
              <div className="text-xs text-slate-600 dark:text-slate-300">{row.day}</div>
              <div>{t('analytics.matchSummary').replace('{load}', String(row.loadKg)).replace('{rir}', String(row.rir)).replace('{previous}', String(row.previousReps)).replace('{current}', String(row.reps))}</div>
            </li>)}</ul> : <p className="text-sm">{t('analytics.noMatches')}</p>}
        </section>
        {current.exerciseNotes.length > 0 && <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t('analytics.exerciseNotes')}</h2>
          <ul className="space-y-2 text-sm">{current.exerciseNotes.map((note) =>
            <li key={note.id} className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 p-3 dark:border-slate-800">{note.body}</li>)}</ul>
        </section>}
      </>}
    </div>
  )
}
