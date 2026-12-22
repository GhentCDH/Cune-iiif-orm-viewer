import { describe, expect, it } from 'vitest'
import { isFullscreenAllowed } from '@/lib/FullscreenHelper.ts'

describe('isFullscreenAllowed', () => {
  it('follows fullscreenEnabled', () => {
    expect(isFullscreenAllowed({ fullscreenEnabled: true })).toBe(true)
    // e.g. a cross-origin iframe without allow="fullscreen"
    expect(isFullscreenAllowed({ fullscreenEnabled: false })).toBe(false)
  })

  it('falls back to the webkit-prefixed flag', () => {
    expect(isFullscreenAllowed({ webkitFullscreenEnabled: true })).toBe(true)
    expect(isFullscreenAllowed({ webkitFullscreenEnabled: false })).toBe(false)
  })

  it('allows fullscreen when the browser has neither flag', () => {
    expect(isFullscreenAllowed({})).toBe(true)
  })
})
