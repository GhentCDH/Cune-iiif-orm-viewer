import { describe, expect, it } from 'vitest'
import type { Annotation } from '@iiif/parser/presentation-3/types'
import {
  cookbookManifest,
  createTestVault,
  O3859_CANVAS,
  O3859_MANIFEST
} from '@/__tests__/createTestVault.ts'
import { useAnnotationHelper } from '@/lib/useAnnotationHelper.ts'
import { getTransliterations, isAvailable } from '../content.ts'

const loadAnnotations = async (manifestId: string, canvasId?: string): Promise<Annotation[]> => {
  const { vault } = createTestVault()
  const manifest = await vault.loadManifestObject(manifestId)
  const result = await useAnnotationHelper(vault).getCanvasAnnotations(
    canvasId ?? manifest!.items[0]!.id
  )
  return result.annotations
}

describe('transliteration content', () => {
  it('finds the transliteration of O.3859', async () => {
    const annotations = await loadAnnotations(O3859_MANIFEST, O3859_CANVAS)
    const transliterations = getTransliterations(annotations)
    expect(transliterations).toHaveLength(1)
    for (const item of transliterations) {
      expect(item.id).toBeTruthy()
      expect(item.text).toBeTruthy()
    }
    expect(isAvailable({ hasLayers: false, annotations })).toBe(true)
  })

  it('finds none on cookbook 0009', async () => {
    const annotations = await loadAnnotations(cookbookManifest('0009-book-1'))
    expect(getTransliterations(annotations)).toEqual([])
    expect(isAvailable({ hasLayers: true, annotations })).toBe(false)
  })

  it('skips an annotation whose motivation is a plain string', () => {
    const annotation = {
      id: 'https://example.org/annotation/1',
      type: 'Annotation',
      motivation: 'describing',
      body: { type: 'TextualBody', purpose: 'transliterating', format: 'text/x-atf', value: '1. a' }
    } as unknown as Annotation
    expect(getTransliterations([annotation])).toEqual([])
  })
})
