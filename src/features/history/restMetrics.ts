import { setIntervals } from './setIntervals'

type Logs = {
  exercise_id: string
  sets: {
    id: string
    logged_at: string | null
    is_drop_set: boolean
    segments: { weight: number; reps: number }[]
  }[]
}[]

export type RestSession = {
  started_at: string
  meso: { name: string; id: string } | null
  exercises: Logs
}

export function median(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return (sorted[mid] + sorted[sorted.length - 1 - mid]) / 2
}

export function workoutRest(logs: Logs, durationMs: number) {
  const sets = logs.flatMap(ex => ex.sets.filter(s => s.segments.length).map(s => ({ ...s, exercise: ex.exercise_id })))
  const intervals = [...setIntervals(logs).values()]
  const gaps = intervals.flatMap(i => i.previousSetMs ?? [])
  const pairs = new Map<string, string[]>()
  // Require a repeated A-B-A-B sequence. A single switch is not evidence of a pair.
  if (gaps.length === sets.length - 1) {
    const ids = sets.sort((a,b) => Date.parse(a.logged_at!) - Date.parse(b.logged_at!)).map(s => s.exercise)
    for (let i = 3; i < ids.length; i++) {
      const a = ids[i-3], b = ids[i-2]
      if (a !== b && a === ids[i-1] && b === ids[i]) pairs.set([a,b].sort().join(','), [a,b])
    }
  }
  return {
    medianMs: median(intervals.flatMap(i => i.sameExerciseMs ?? [])),
    longestMs: gaps.length ? Math.max(...gaps) : null,
    density: durationMs > 0 && sets.length ? sets.length * 3600000 / durationMs : null,
    pairs: [...pairs.values()],
  }
}

export type Sample = { ms: number; between: number | null; retention: number | null }

export function restTrend(sessions: RestSession[], exerciseId: string) {
  return sessions.flatMap(session => {
    const intervals = setIntervals(session.exercises)
    const sets = session.exercises.filter(ex => ex.exercise_id === exerciseId)
      .flatMap(ex => ex.sets).filter(s => s.logged_at && Number.isFinite(Date.parse(s.logged_at)))
      .sort((a,b) => Date.parse(a.logged_at!) - Date.parse(b.logged_at!))
    const samples: Sample[] = []
    sets.forEach((set, index) => {
      const row = intervals.get(set.id)
      const prev = sets[index-1]
      if (row?.sameExerciseMs == null || !prev) return
      const a = prev.segments[0], b = set.segments[0]
      if (!a || !b) return
      const comparable = !prev.is_drop_set && !set.is_drop_set && prev.segments.length === 1 &&
        set.segments.length === 1 && a.weight === b.weight && a.reps > 0
      samples.push({ ms: row.sameExerciseMs, between: row.interveningSets, retention: comparable ? 100 * b.reps / a.reps : null })
    })
    const v = median(samples.map(s => s.ms))
    return v == null ? [] : [{ t: Date.parse(session.started_at), v, samples, meso: session.meso }]
  }).sort((a,b) => a.t - b.t)
}

export function clockTime(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

