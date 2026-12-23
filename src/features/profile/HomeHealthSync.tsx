import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getHealthSyncState } from '../../data/healthRepo'
import { useT } from '../../i18n/I18nProvider'
import { momentumAndroid } from '../../lib/momentumAndroid'
import { autoDue, autoKey } from '../settings/healthAutoSync'
import { healthInstallationId, syncHealthConnect } from '../settings/syncHealthConnect'

export function HomeHealthSync({ userId, refresh }: { userId: string; refresh: () => void }) {
  const t = useT()
  const [installation] = useState(healthInstallationId)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [stepsAt, setStepsAt] = useState<string>()
  const running = useRef(false)
  const run = useCallback(async (manual: boolean) => {
    if (running.current || (!manual && (document.hidden || !autoDue(userId)))) return
    if (!manual) localStorage.setItem(autoKey(userId) + ":last", String(Date.now()))
    running.current = true
    setBusy(true)
    setMessage('')
    try {
      const status = await momentumAndroid.status()
      if (!status.available || !status.granted.length) {
        setMessage('health.access')
        return
      }
      const { failed, recovered } = await syncHealthConnect(userId, installation, status.granted)
      refresh()
      setMessage(failed.includes('steps') ? 'health.stepsFailed' : failed.length ? 'health.partial'
        : recovered.length ? 'health.recovered' : manual ? 'health.done' : '')
    } catch {
      setMessage('health.failed')
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [installation, refresh, userId])

  useEffect(() => {
    if (busy) return
    let active = true
    void getHealthSyncState(userId, installation).then(rows => {
      if (active) setStepsAt(rows.find(row => row.record_type === 'steps')?.synced_at)
    }).catch(() => { if (active) setStepsAt(undefined) })
    return () => { active = false }
  }, [busy, installation, userId])

  useEffect(() => {
    const resume = () => { void run(false) }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [run])

  return <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
    <div role="status">
      {stepsAt && <p>{t('health.stepsAt').replace('{time}', new Date(stepsAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }))}</p>}
      {busy ? t('health.busy') : message && <p>{t(message)}</p>}
      {!busy && (!stepsAt || message === 'health.access') && <Link className="underline" to="/settings">{t('health.settings')}</Link>}
    </div>
    <button type="button" aria-label={t('health.sync')} title={t('health.sync')} disabled={busy}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-brand-700 dark:bg-slate-800 dark:text-brand-300"
      onClick={() => void run(true)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className={busy ? 'size-5 motion-safe:animate-spin' : 'size-5'}
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 4v6h-6M4 20v-6h6M20 10a8 8 0 0 0-15-2M4 14a8 8 0 0 0 15 2"/>
      </svg>
    </button>
  </div>
}

export function StepComparison({ day, saved }: { day: string; saved?: number }) {
  const t = useT()
  const [data, setData] = useState<Awaited<ReturnType<typeof momentumAndroid.compareSteps>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function compare() {
    setBusy(true)
    setError(false)
    setData(undefined)
    try {
      setData(await momentumAndroid.compareSteps({ day }))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return <div className="text-xs">
    <button type="button" disabled={busy} className="py-2 font-medium underline" aria-expanded={!!data}
      onClick={() => data ? setData(undefined) : void compare()}>
      {t(busy ? 'health.busy' : data ? 'health.hide' : 'health.compare')}
    </button>
    {error && <p role="status">{t('health.compareError')}</p>}
    {data && <div className="space-y-1 rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
      <dl className="grid grid-cols-[1fr_auto] gap-1 tabular-nums">
        <dt>{t('health.saved')}</dt><dd>{saved?.toLocaleString() ?? '—'}</dd>
        <dt>{t('health.live')}</dt><dd>{data.combined?.toLocaleString() ?? '—'}</dd>
        <dt>{t('health.samsung')}</dt><dd>{data.samsung?.toLocaleString() ?? '—'}</dd>
      </dl>
      <p>{t('health.compareNote')}</p>
    </div>}
  </div>
}
