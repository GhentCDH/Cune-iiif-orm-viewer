// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ensureArray } from '@/lib/ArrayHelper.ts'

describe('ensureArray', () => {
  it('turns null and undefined into an empty array', () => {
    expect(ensureArray(null)).toEqual([])
    expect(ensureArray(undefined)).toEqual([])
  })

  it('wraps a single value', () => {
    expect(ensureArray('foo')).toEqual(['foo'])
    expect(ensureArray(0)).toEqual([0])
  })

  it('returns an array as is (same instance)', () => {
    const value = ['foo', 'bar']
    expect(ensureArray(value)).toBe(value)
  })
})
