import { describe, expect, it } from 'vitest'
import {
  cookbookManifest,
  createTestVault,
  O3859_CANVAS,
  O3859_MANIFEST
} from '@/__tests__/createTestVault.ts'
import { useAnnotationHelper } from '@/lib/useAnnotationHelper.ts'

// The parts of a loaded annotation these tests look at. Pages from vault.loadObject come back with
// their bodies embedded (ids like vault://…) and motivation normalized to an array.
type Body = {
  type?: string
  purpose?: string
  format?: string
  value?: string
  label?: unknown
  preset?: unknown
}
type LoadedAnnotation = { motivation: unknown; body: Body[]; target: unknown }

const PAGE = (name: string) =>
  `https://iiif.ghentcdh.ugent.be/iiif/manifests/cune-iiif-orm:sde:O.3859/annotation-page/O.3859-${name}.json`

describe('createTestVault', () => {
  it('rejects URLs without a fixture instead of going to the network', async () => {
    const { vault, fetched } = createTestVault()
    await expect(vault.loadManifestObject('https://example.org/unknown.json')).rejects.toThrow(
      'no fixture for https://example.org/unknown.json'
    )
    expect(fetched).toEqual(['https://example.org/unknown.json'])
  })
})

describe('getCanvasAnnotations on a Cune-iiif-orm manifest (O.3859)', () => {
  const loadAnnotations = async () => {
    const { vault, fetched } = createTestVault()
    await vault.loadManifestObject(O3859_MANIFEST)
    const annotations = (await useAnnotationHelper(vault).getCanvasAnnotations(
      O3859_CANVAS
    )) as unknown as LoadedAnnotation[]
    return { annotations, fetched }
  }

  it('fetches the four referenced annotation pages, in manifest order', async () => {
    const { fetched } = await loadAnnotations()
    expect(fetched).toEqual([
      O3859_MANIFEST,
      PAGE('layer-presets'),
      PAGE('translations'),
      PAGE('transliterations'),
      PAGE('signs')
    ])
  })

  it('returns every annotation that targets the canvas, counted per kind', async () => {
    const { annotations } = await loadAnnotations()
    expect(annotations).toHaveLength(326)

    // the source data has motivation as a plain string; the vault normalizes it to an array
    const kinds = annotations.map((annotation) => {
      const b = annotation.body
      if (b.some((body) => body.type === 'LayerPreset')) return 'preset'
      if (b.some((body) => body.type === 'SignPosition')) return 'sign'
      if (b.some((body) => body.purpose === 'transliterating' && body.format === 'text/x-atf'))
        return 'transliteration'
      if (b.some((body) => body.purpose === 'translating')) return 'translation'
      return 'other'
    })
    const count = (kind: string) => kinds.filter((k) => k === kind).length
    expect(count('preset')).toBe(3)
    expect(count('translation')).toBe(1)
    expect(count('transliteration')).toBe(1)
    expect(count('sign')).toBe(321)
    expect(count('other')).toBe(0)
    expect(annotations.every((a) => Array.isArray(a.motivation))).toBe(true)
  })

  // the fields the transliteration, translation and layers panels render
  it('keeps the text of the transliteration and translation bodies', async () => {
    const { annotations } = await loadAnnotations()
    const bodies = annotations.flatMap((a) => a.body)
    const atf = bodies.find((b) => b.format === 'text/x-atf')
    expect(atf).toMatchObject({ type: 'TextualBody', purpose: 'transliterating' })
    expect(atf?.value).toMatch(/^@tablet\n@obverse\n1\. /)
    const translation = bodies.find((b) => b.purpose === 'translating')
    expect(translation).toMatchObject({ type: 'TextualBody', format: 'text/plain', language: 'en' })
    expect(translation?.value).toMatch(/^To the Guardian of life/)
  })

  it('keeps the label and the layer list of a layer preset', async () => {
    const { annotations } = await loadAnnotations()
    const preset = annotations.flatMap((a) => a.body).find((b) => b.type === 'LayerPreset')
    expect(preset?.label).toEqual({ en: ['Color'] })
    expect(preset?.preset).toEqual(
      expect.arrayContaining([
        {
          id: 'https://iiif.ghentcdh.ugent.be/iiif/images/cune-iiif-orm:testset:O.3859:O.3859_ColorA/full/full/0/default.jpg',
          opacity: 1
        }
      ])
    )
  })

  it('keeps the sign text and position bodies of a sign annotation', async () => {
    const { annotations } = await loadAnnotations()
    const sign = annotations.find((a) => a.body.some((b) => b.type === 'SignPosition'))
    expect(sign?.motivation).toEqual(['describing'])
    const [text, position] = sign?.body ?? []
    expect(text).toMatchObject({
      type: 'TextualBody',
      purpose: 'transliterating',
      value: expect.any(String)
    })
    expect(position).toMatchObject({
      type: 'SignPosition',
      side: expect.any(String),
      lineIndex: expect.any(Number),
      wordIndex: expect.any(Number),
      charIndex: expect.any(Number)
    })
    expect(sign?.target).toMatchObject({
      type: 'SpecificResource',
      selector: { type: 'SvgSelector' }
    })
  })
})

describe('getCanvasAnnotations on cookbook manifests', () => {
  const run = async (recipe: string) => {
    const { vault, fetched } = createTestVault()
    const manifest = await vault.loadManifestObject(cookbookManifest(recipe))
    const result = useAnnotationHelper(vault).getCanvasAnnotations(manifest!.items[0]!.id)
    return { result, fetched }
  }

  it('fetches a referenced annotation page (0269)', async () => {
    const { result, fetched } = await run('0269-embedded-or-referenced-annotations')
    expect(await result).toHaveLength(1)
    expect(fetched[1]).toBe(
      'https://iiif.io/api/cookbook/recipe/0269-embedded-or-referenced-annotations/annotationpage.json'
    )
  })

  it('returns nothing for a canvas without annotations (0009)', async () => {
    const { result, fetched } = await run('0009-book-1')
    expect(await result).toEqual([])
    expect(fetched).toHaveLength(1)
  })

  // todo: item 6 changes these deliberately. Today an annotation page that is embedded in the
  // manifest is still fetched by its id, and one failing page rejects the whole call.
  it.each(['0261-non-rectangular-commenting', '0021-tagging'])(
    'fetches the embedded page by id and rejects (%s)',
    async (recipe) => {
      const { result, fetched } = await run(recipe)
      await expect(result).rejects.toThrow(
        `no fixture for https://iiif.io/api/cookbook/recipe/${recipe}/page/p2/1`
      )
      expect(fetched[1]).toBe(`https://iiif.io/api/cookbook/recipe/${recipe}/page/p2/1`)
    }
  )
})
