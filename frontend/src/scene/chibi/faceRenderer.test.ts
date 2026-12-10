import { describe, expect, it } from 'vitest'
import { type FaceState, faceKey } from './faceRenderer'

const face = (over: Partial<FaceState> = {}): FaceState => ({
  eyes: 'round', mouth: 'smile', extra: '', blush: false, lookX: 0, lookY: 0, open: 1, time: 0, ...over,
})

describe('faceKey', () => {
  it('ignores time for still expressions, so an idle face is painted once', () => {
    expect(faceKey(face({ time: 1 }))).toBe(faceKey(face({ time: 9.7 })))
  })

  it('ticks at 15 fps for self-animated expressions', () => {
    expect(faceKey(face({ eyes: 'heart', time: 1 }))).toBe(faceKey(face({ eyes: 'heart', time: 1.05 })))
    expect(faceKey(face({ eyes: 'heart', time: 1 }))).not.toBe(faceKey(face({ eyes: 'heart', time: 1.1 })))
    expect(faceKey(face({ extra: 'dots', time: 1 }))).not.toBe(faceKey(face({ extra: 'dots', time: 1.1 })))
  })

  it('ignores tiny gaze changes but not visible ones', () => {
    expect(faceKey(face({ lookX: 0.001 }))).toBe(faceKey(face()))
    expect(faceKey(face({ lookX: 0.2 }))).not.toBe(faceKey(face()))
  })

  it('notices blinks and expression changes', () => {
    expect(faceKey(face({ open: 0.1 }))).not.toBe(faceKey(face()))
    expect(faceKey(face({ mouth: 'grin' }))).not.toBe(faceKey(face()))
  })
})
