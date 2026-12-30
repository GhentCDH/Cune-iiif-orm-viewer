import { describe, expect, it } from 'vitest'
import type { Annotation, Manifest } from '@iiif/parser/presentation-3/types'
import {
  cookbookManifest,
  createTestVault,
  O3859_CANVAS,
  O3859_MANIFEST
} from '@/__tests__/createTestVault.ts'
import { useAnnotationHelper } from '@/lib/useAnnotationHelper.ts'
import { getTextualBodies } from '@/lib/AnnotationBodyHelper.ts'

// annotations as the panels get them: loaded through the vault
const loadAnnotations = async (manifestUrl: string, canvasId?: string): Promise<Annotation[]> => {
  const { vault } = createTestVault()
  const manifest = (await vault.loadManifestObject(manifestUrl)) as Manifest
  const id = canvasId ?? manifest.items[0]!.id
  return (await useAnnotationHelper(vault).getCanvasAnnotations(id)).annotations
}

describe('getTextualBodies', () => {
  it('returns the sign text of a Cune-iiif-orm sign and skips its SignPosition body', async () => {
    const annotations = await loadAnnotations(O3859_MANIFEST, O3859_CANVAS)
    const sign = annotations.find((a) => a.id.endsWith('b1191f38-5f6f-434f-b7d1-2fcd7782d416.json'))
    expect(getTextualBodies(sign, 'en')).toEqual([
      { value: 's,i2', html: false, purpose: 'transliterating' }
    ])
  })

  it('returns a plain-text tag (cookbook 0021)', async () => {
    const [tag] = await loadAnnotations(cookbookManifest('0021-tagging'))
    expect(getTextualBodies(tag, 'de')).toEqual([
      { value: 'Gänseliesel-Brunnen', html: false, language: 'de' }
    ])
  })

  it('shows the bodies when no body is in the viewer language', async () => {
    const [tag] = await loadAnnotations(cookbookManifest('0021-tagging'))
    expect(getTextualBodies(tag, 'en')).toEqual([
      { value: 'Gänseliesel-Brunnen', html: false, language: 'de' }
    ])
  })

  it('marks an HTML body (cookbook 0019)', async () => {
    const [comment] = await loadAnnotations(cookbookManifest('0019-html-in-annotations'))
    const bodies = getTextualBodies(comment, 'en')
    expect(bodies).toHaveLength(1)
    expect(bodies[0]!.html).toBe(true)
    expect(bodies[0]!.value.startsWith('<p>Göttinger Marktplatz')).toBe(true)
  })

  it('flattens a Choice and keeps the closest language plus bodies without one', () => {
    const annotation = {
      body: [
        {
          type: 'Choice',
          items: [
            { type: 'TextualBody', value: 'Hello', language: 'en' },
            { type: 'TextualBody', value: 'Hallo', language: 'de' }
          ]
        },
        { type: 'TextualBody', value: 'note' }
      ]
    }
    expect(getTextualBodies(annotation, 'de').map((b) => b.value)).toEqual(['Hallo', 'note'])
  })

  it('treats HTML-looking text as HTML', () => {
    const annotation = { body: { type: 'TextualBody', value: '<b>x</b>' } }
    expect(getTextualBodies(annotation, 'en')).toEqual([{ value: '<b>x</b>', html: true }])
  })

  it('keeps a body declared as plain text plain, even with angle brackets (ATF)', () => {
    const annotation = { body: { type: 'TextualBody', value: '<<ta>>', format: 'text/plain' } }
    expect(getTextualBodies(annotation, 'en')).toEqual([{ value: '<<ta>>', html: false }])
  })

  it('returns nothing for an annotation without textual bodies', () => {
    expect(getTextualBodies({ body: [{ type: 'SignPosition' }] }, 'en')).toEqual([])
    expect(getTextualBodies({ body: 'https://example.org/body.json' }, 'en')).toEqual([])
    expect(getTextualBodies({}, 'en')).toEqual([])
    expect(getTextualBodies({ body: { type: 'TextualBody', value: '' } }, 'en')).toEqual([])
  })
})
