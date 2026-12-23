type ExerciseLog = {
  exercise_id: string
  sets: { id: string; logged_at: string | null }[]
}

export type SetIntervals = {
  previousSetMs: number | null
  sameExerciseMs: number | null
  interveningSets: number | null
}

/** One session only. Input is grouped by exercise, not chronological. */
export function setIntervals(exercises: ExerciseLog[]) {
  const result = new Map<string, SetIntervals>()
  const timeline = exercises.flatMap(({ exercise_id, sets }) =>
    sets.map(set => ({ id: set.id, exercise_id, time: Date.parse(set.logged_at ?? '') })))
  const times = new Set<number>()
  const uncertain = new Set<string>()
  for (const { time, exercise_id } of timeline) {
    if (!Number.isFinite(time)) uncertain.add(exercise_id)
    else times.add(time)
  }
  // Missing or tied timestamps prevent reliable ordering across exercises.
  const ordered = times.size === timeline.length
  const sorted = timeline.filter(s => Number.isFinite(s.time)).sort((a, b) => a.time - b.time)
  const last = new Map<string, number>()
  sorted.forEach(({ id, exercise_id, time }, index) => {
    const prior = last.get(exercise_id)
    const known = prior != null && !uncertain.has(exercise_id) && time > sorted[prior].time
    result.set(id, {
      previousSetMs: ordered && index > 0 ? time - sorted[index - 1].time : null,
      sameExerciseMs: known ? time - sorted[prior].time : null,
      interveningSets: ordered && known ? index - prior - 1 : null,
    })
    last.set(exercise_id, index)
  })
  return result
}
