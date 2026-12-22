// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { exactMatch, hasAllValues, hasValue, isEmpty } from '@/lib/PropertyHelper.ts'

describe('hasValue', () => {
  it('compares a string value with a string or an array property', () => {
    expect(hasValue('foo', 'foo')).toBe(true)
    expect(hasValue('bar', 'foo')).toBe(false)
    expect(hasValue(['foo', 'bar'], 'foo')).toBe(true)
    expect(hasValue(['bar', 'baz'], 'foo')).toBe(false)
  })

  it('compares an array value with a string or an array property', () => {
    expect(hasValue('foo', ['foo', 'bar'])).toBe(true)
    expect(hasValue('baz', ['foo', 'bar'])).toBe(false)
    expect(hasValue(['foo', 'baz'], ['foo', 'bar'])).toBe(true)
    expect(hasValue(['qux', 'baz'], ['foo', 'bar'])).toBe(false)
  })

  it('stringifies other property types and is false for null', () => {
    expect(hasValue(1, '1')).toBe(true)
    expect(hasValue(1, ['1', '2'])).toBe(true)
    expect(hasValue(null, 'foo')).toBe(false)
    expect(hasValue(undefined, ['foo'])).toBe(false)
  })
})

describe('exactMatch', () => {
  it('matches identical values and arrays with the same items in order', () => {
    expect(exactMatch('foo', 'foo')).toBe(true)
    expect(exactMatch(['foo'], 'foo')).toBe(false)
    expect(exactMatch(['foo', 'bar'], ['foo', 'bar'])).toBe(true)
    expect(exactMatch(['bar', 'foo'], ['foo', 'bar'])).toBe(false)
  })
})

describe('hasAllValues', () => {
  it('needs an array property containing every value', () => {
    expect(hasAllValues(['foo', 'bar', 'baz'], ['foo', 'bar'])).toBe(true)
    expect(hasAllValues(['foo'], ['foo', 'bar'])).toBe(false)
    expect(hasAllValues('foo', ['foo'])).toBe(false)
  })
})

describe('isEmpty', () => {
  it('treats null, blank strings and empty arrays as empty', () => {
    expect(isEmpty(null)).toBe(true)
    expect(isEmpty(undefined)).toBe(true)
    expect(isEmpty('  ')).toBe(true)
    expect(isEmpty([])).toBe(true)
    expect(isEmpty('foo')).toBe(false)
    expect(isEmpty(['foo'])).toBe(false)
    expect(isEmpty({})).toBe(false)
  })
})
