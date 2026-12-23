import { expect, it } from 'vitest'
import { setIntervals } from './setIntervals'

function exercise(exercise_id: string, ...seconds: (number | null)[]) {
  return { exercise_id, sets: seconds.map((s, i) => ({
    id: exercise_id + i, logged_at: s == null ? null : new Date(s * 1000).toISOString(),
  })) }
}

it('distinguishes straight sets, alternating sets and multiple intervening sets', () => {
  const rows = setIntervals([exercise('B', 120, 240), exercise('A', 0, 90, 180, 360), exercise('C', 270)])
  expect(rows.get('A0')).toEqual({ previousSetMs: null, sameExerciseMs: null, interveningSets: null })
  expect(rows.get('A1')).toEqual({ previousSetMs: 90000, sameExerciseMs: 90000, interveningSets: 0 })
  expect(rows.get('B0')).toEqual({ previousSetMs: 30000, sameExerciseMs: null, interveningSets: null })
  expect(rows.get('A2')).toEqual({ previousSetMs: 60000, sameExerciseMs: 90000, interveningSets: 1 })
  expect(rows.get('A3')).toEqual({ previousSetMs: 90000, sameExerciseMs: 180000, interveningSets: 2 })
})

it('avoids inventing intervals across missing logs or ambiguous ordering', () => {
  expect(setIntervals([exercise('A', null, null)]).size).toBe(0)
  const rows = setIntervals([exercise('A', 0, null, 120), exercise('B', 30, 100)])
  expect(rows.get('A2')?.sameExerciseMs).toBeNull()
  expect(rows.get('B1')).toEqual({ previousSetMs: null, sameExerciseMs: 70000, interveningSets: null })
  expect(setIntervals([exercise('A', 5, 5)]).get('A1')?.sameExerciseMs).toBeNull()
})
