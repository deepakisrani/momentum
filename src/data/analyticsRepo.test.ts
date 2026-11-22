import { describe, expect, it, vi } from 'vitest'
import { getTrainingAnalytics } from './analyticsRepo'
import { getAnalyticsSessions } from './exportRepo'
import { getDailyHealthData } from './healthRepo'

vi.mock('./exportRepo', () => ({ getAnalyticsSessions: vi.fn() }))
vi.mock('./healthRepo', () => ({ getDailyHealthData: vi.fn() }))
vi.mock('./noteRepo', () => ({ listNotes: vi.fn().mockResolvedValue([]) }))

describe('mesocycle analytics', () => {
  it('queries only the selected meso and covers older workouts beyond the recent window', async () => {
    vi.mocked(getAnalyticsSessions).mockResolvedValue([
      {
        id: 'first', meso_id: 'meso', started_at: '2026-07-01T08:00:00Z',
        is_deload: false, meso_day_id: null, meso_day: null, session_exercise: [],
      },
      {
        id: 'last', meso_id: 'meso', started_at: '2026-09-01T08:00:00Z',
        is_deload: false, meso_day_id: null, meso_day: null, session_exercise: [],
      },
    ])
    vi.mocked(getDailyHealthData).mockResolvedValue({ weights: [], body: [], sleep: [], daily: [] })
    const scope = { kind: 'meso', mesoId: 'meso', name: 'Previous block', active: false } as const
    const report = await getTrainingAnalytics('user', '2026-11-21', 'Asia/Kolkata', 480, scope)
    expect(getAnalyticsSessions).toHaveBeenCalledWith('user', undefined, '2026-11-23T00:00:00Z', 'meso')
    expect(report).toMatchObject({ scope, cutoff: '2026-11-21', range: { from: '2026-07-01', through: '2026-09-01' } })
    expect(report.training.sessions.map(({ id }) => id)).toEqual(['first', 'last'])
    expect(report.recovery.every((metric) => metric.range.through === '2026-09-01')).toBe(true)
  })
})
