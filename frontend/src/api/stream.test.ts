import { describe, expect, it } from 'vitest'
import { backoff } from './stream'

describe('backoff', () => {
  it('doubles per attempt within a jitter window', () => {
    expect(backoff(1, () => 0)).toBe(500)
    expect(backoff(1, () => 1)).toBe(1000)
    expect(backoff(3, () => 1)).toBe(4000)
  })

  it('never waits more than 30 s', () => {
    expect(backoff(20, () => 1)).toBe(30_000)
  })
})
