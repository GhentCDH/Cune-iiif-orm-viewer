// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  getAvailableLanguages,
  getFirstLocalizedValue,
  getLocalizedValue,
  getLocalizedValues,
  hasLanguage
} from '@/lib/LocalizationHelper.ts'

const multilingual = { en: ['Hello'], fr: ['Bonjour'], nl: ['Hallo', 'Dag'] }

describe('getLocalizedValue', () => {
  it('picks the preferred language', () => {
    expect(getLocalizedValue(multilingual, 'fr')).toBe('Bonjour')
    expect(getLocalizedValue(multilingual)).toBe('Hello')
  })

  it('joins several values of one language', () => {
    expect(getLocalizedValue(multilingual, 'nl')).toBe('Hallo\nDag')
  })

  it('falls back to another language when the preferred one is missing', () => {
    expect(getLocalizedValue(multilingual, 'de')).toBe('Hello')
    expect(getLocalizedValue({ fr: ['Bonjour'] }, 'de')).toBe('Bonjour')
  })

  it('reads values in the "none" language', () => {
    expect(getLocalizedValue({ none: ['O.3859'] }, 'en')).toBe('O.3859')
  })

  it('returns the fallback for missing or empty values', () => {
    expect(getLocalizedValue(null, 'en', 'Untitled')).toBe('Untitled')
    expect(getLocalizedValue(undefined)).toBe('')
    expect(getLocalizedValue({}, 'en', 'Untitled')).toBe('Untitled')
    expect(getLocalizedValue({ en: [] }, 'en', 'Untitled')).toBe('Untitled')
  })
})

describe('getLocalizedValues', () => {
  it('returns all values of the closest language', () => {
    expect(getLocalizedValues(multilingual, 'nl')).toEqual(['Hallo', 'Dag'])
    expect(getLocalizedValues(multilingual, 'en-GB')).toEqual(['Hello'])
  })

  it('returns [fallback] for missing or empty values', () => {
    expect(getLocalizedValues(null, 'en', 'x')).toEqual(['x'])
    expect(getLocalizedValues({}, 'en', 'x')).toEqual(['x'])
  })

  it('falls back when the preferred language is missing', () => {
    expect(getLocalizedValues({ fr: ['Bonjour'] }, 'de')).toEqual(['Bonjour'])
    expect(getLocalizedValues({ none: ['O.3859'] }, 'en')).toEqual(['O.3859'])
  })
})

describe('getFirstLocalizedValue, getAvailableLanguages, hasLanguage', () => {
  it('reads the first value of the first language', () => {
    expect(getFirstLocalizedValue(multilingual)).toBe('Hello')
    expect(getFirstLocalizedValue({ en: [] }, 'x')).toBe('x')
    expect(getFirstLocalizedValue(null, 'x')).toBe('x')
  })

  it('lists languages and checks for a non-empty one', () => {
    expect(getAvailableLanguages(multilingual)).toEqual(['en', 'fr', 'nl'])
    expect(getAvailableLanguages(null)).toEqual([])
    expect(hasLanguage(multilingual, 'fr')).toBe(true)
    expect(hasLanguage({ fr: [] }, 'fr')).toBe(false)
    expect(hasLanguage(multilingual, 'de')).toBe(false)
  })
})
