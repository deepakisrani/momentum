import { expect, it } from 'vitest'
import { clockTime, restTrend, workoutRest, type RestSession } from './restMetrics'

function exercise(exercise_id: string, ...times: number[]) {
  return { exercise_id, sets: times.map((time, i) => ({
    id: exercise_id + i, logged_at: new Date(time * 1000).toISOString(),
    segments: [{ weight: 50, reps: 10 - i * 2 }], is_drop_set: false,
  })) }
}

it('summarizes a repeated pair once and separates longest gap from median recovery', () => {
  const logs = [exercise('A', 0, 120, 300), exercise('B', 30, 150)]
  const summary = workoutRest(logs, 600000)
  expect(summary.medianMs).toBe(120000)
  expect(summary.longestMs).toBe(150000)
  expect(summary.density).toBe(30)
  expect(summary.pairs.length).toBe(1)
  expect(workoutRest([exercise('A', 0, 60), exercise('B', 30)], 0).pairs).toEqual([])
  expect(clockTime(119900)).toBe('2:00')
})

it('keeps changed weights in the median but excludes them from rep comparisons', () => {
  const a = exercise('A', 0, 120, 300)
  a.sets[2].segments[0].weight = 40
  const session: RestSession = { started_at: '2026-01-01', meso: null, exercises: [a, exercise('B', 60)] }
  const [point] = restTrend([session], 'A')
  expect(point.v).toBe(150000)
  expect(point.samples).toEqual([
    { ms: 120000, between: 1, retention: 80 },
    { ms: 180000, between: 0, retention: null },
  ])
  a.sets[0].is_drop_set = true
  expect(restTrend([session], 'A')[0].samples[0].retention).toBeNull()
  expect(restTrend([session], 'B')).toEqual([])
})

it('preserves density for untimed history without inventing intervals', () => {
  const logs = [{ exercise_id: 'A', sets: exercise('A', 0, 60).sets.map(s => ({ ...s, logged_at: null })) }]
  expect(workoutRest(logs, 3600000)).toEqual({ density: 2, medianMs: null, longestMs: null, pairs: [] })
})
