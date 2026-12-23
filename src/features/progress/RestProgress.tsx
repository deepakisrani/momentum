import { useEffect, useState } from 'react'
import { useT } from '../../i18n/I18nProvider'
import { getRestSessions } from '../../data/progressRepo'
import { LineChart } from '../../components/charts/LineChart'
import { shortDate } from '../history/historyFormat'
import { clockTime, median, restTrend, type Sample } from '../history/restMetrics'

export function RestProgress({ userId, exerciseId, mesoId }: { userId: string; exerciseId: string; mesoId?: string }) {
  const t = useT()
  const [trend, setTrend] = useState<ReturnType<typeof restTrend> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    getRestSessions(userId, exerciseId, mesoId).then(rows => {
      if (active) setTrend(restTrend(rows, exerciseId))
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [userId, exerciseId, mesoId])

  if (failed) return <p>{t('rest.error')}</p>
  if (!trend) return <p>{t('common.loading')}</p>
  const samples = trend.flatMap(p => p.samples)
  const blocks = new Map<string, { name: string; rows: Sample[] }>()
  for (const point of trend) {
    const key = point.meso?.id ?? ''
    const group = blocks.get(key) ?? { name: point.meso?.name ?? t('history.unassigned'), rows: [] }
    group.rows.push(...point.samples)
    blocks.set(key, group)
  }
  function row(key: string, label: string, rows: Sample[]) {
    const duration = median(rows.map(r => r.ms))
    if (duration == null) return null
    const ratios = rows.flatMap(r => r.retention ?? [])
    const retention = median(ratios)
    return <tr key={key} className="border-t border-slate-200 dark:border-slate-700">
      <th className="py-2 text-left font-normal">{label}</th>
      <td>{clockTime(duration)}</td><td>{rows.length}</td>
      <td>{retention == null ? '—' : Math.round(retention) + '% (' + ratios.length + ')'}</td>
    </tr>
  }
  return <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
    <h2 className="font-semibold">{t('rest.title')}</h2>
    {!samples.length ? <p className="text-sm">{t('rest.empty')}</p> : <>
      <p className="text-sm">{t('history.restHint')}</p>
      {trend.length > 1 && <LineChart points={trend} formatValue={clockTime}
        formatDate={ms => shortDate(new Date(ms).toISOString())} yLabel={t('rest.sessionMedian')} />}
      <table className="w-full text-right text-xs tabular-nums">
        <thead><tr><th className="text-left">{t('rest.group')}</th><th>{t('rest.median')}</th>
          <th>{t('rest.gaps')}</th><th>{t('rest.retained')}</th></tr></thead>
        <tbody>
          {row('all', t('rest.all'), samples)}
          {row('straight', t('rest.straight'), samples.filter(s => s.between === 0))}
          {row('mixed', t('rest.mixed'), samples.filter(s => s.between != null && s.between > 0))}
          {row('short', t('rest.short'), samples.filter(s => s.ms < 90000))}
          {row('mid', t('rest.mid'), samples.filter(s => s.ms >= 90000 && s.ms < 180000))}
          {row('long', t('rest.long'), samples.filter(s => s.ms >= 180000))}
          {blocks.size > 1 && <tr><th colSpan={4} className="pt-3 text-left">{t('rest.blocks')}</th></tr>}
          {blocks.size > 1 && [...blocks].map(([id, group]) => row(id, group.name, group.rows))}
        </tbody>
      </table>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('rest.note')}</p>
    </>}
  </section>
}
