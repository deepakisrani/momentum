import { expect, it } from 'vitest'
import { autoDue, autoKey } from './healthAutoSync'

it('requires opt-in on this account and throttles foreground sync for 15 minutes', () => {
  const key = autoKey('test-user')
  try {
    expect(autoDue('test-user')).toBe(false)
    localStorage.setItem(key, 'on')
    expect(autoDue('test-user')).toBe(true)
    expect(autoDue('other-user')).toBe(false)
    localStorage.setItem(key + ':last', '1000')
    expect(autoDue('test-user', 900999)).toBe(false)
    expect(autoDue('test-user', 901000)).toBe(true)
    localStorage.setItem(key, 'off')
    expect(autoDue('test-user', 901000)).toBe(false)
  } finally {
    localStorage.removeItem(key)
    localStorage.removeItem(key + ':last')
  }
})
