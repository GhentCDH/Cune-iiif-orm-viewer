import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cookbookManifest,
  createTestVault,
  FIXTURES,
  O3859_CANVAS,
  O3859_MANIFEST,
  readFixture,
  SYNTHETIC_MANIFEST,
  syntheticId
} from '@/__tests__/createTestVault.ts'
import { Vault } from '@iiif/helpers/vault'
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

afterEach(() => {
  vi.restoreAllMocks()
})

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
    const result = await useAnnotationHelper(vault).getCanvasAnnotations(O3859_CANVAS)
    const annotations = result.annotations as unknown as LoadedAnnotation[]
    return { annotations, externalPageIds: result.externalPageIds, fetched }
  }

  it('reports the four external page ids, in manifest order', async () => {
    const { externalPageIds } = await loadAnnotations()
    expect(externalPageIds).toEqual([
      PAGE('layer-presets'),
      PAGE('translations'),
      PAGE('transliterations'),
      PAGE('signs')
    ])
  })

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
    const result = await useAnnotationHelper(vault).getCanvasAnnotations(manifest!.items[0]!.id)
    return { result, fetched }
  }

  it('fetches a referenced annotation page (0269)', async () => {
    const page =
      'https://iiif.io/api/cookbook/recipe/0269-embedded-or-referenced-annotations/annotationpage.json'
    const { result, fetched } = await run('0269-embedded-or-referenced-annotations')
    expect(result.annotations).toHaveLength(1)
    expect(result.externalPageIds).toEqual([page])
    expect(fetched[1]).toBe(page)
  })

  it('returns nothing for a canvas without annotations (0009)', async () => {
    const { result, fetched } = await run('0009-book-1')
    expect(result).toEqual({ annotations: [], externalPageIds: [] })
    expect(fetched).toHaveLength(1)
  })

  // the page ids of these recipes are not fetchable (0261 answers with a 301 without CORS)
  it.each(['0261-non-rectangular-commenting', '0021-tagging'])(
    'uses an embedded page without fetching it (%s)',
    async (recipe) => {
      const { result, fetched } = await run(recipe)
      expect(result.annotations).toHaveLength(1)
      expect(result.annotations[0]!.id).toMatch(`/recipe/${recipe}/annotation/`)
      expect(result.externalPageIds).toEqual([])
      expect(fetched).toEqual([cookbookManifest(recipe)])
    }
  )
})

describe('getCanvasAnnotations when annotation pages fail', () => {
  const withoutPages = (...names: string[]) => {
    const fixtures = { ...FIXTURES }
    for (const name of names) delete fixtures[PAGE(name)]
    return fixtures
  }
  const isTranslation = (a: unknown) =>
    (a as LoadedAnnotation).body.some((b) => b.purpose === 'translating')

  it('keeps the other pages when one fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { vault } = createTestVault(withoutPages('translations'))
    await vault.loadManifestObject(O3859_MANIFEST)
    const result = await useAnnotationHelper(vault).getCanvasAnnotations(O3859_CANVAS)
    expect(result.annotations).toHaveLength(325)
    expect(result.annotations.some(isTranslation)).toBe(false)
    expect(result.externalPageIds).toEqual([
      PAGE('layer-presets'),
      PAGE('transliterations'),
      PAGE('signs')
    ])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]).toContain(PAGE('translations'))
  })

  it('does not refetch, and warns again, on a second call', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { vault, fetched } = createTestVault(withoutPages('translations'))
    await vault.loadManifestObject(O3859_MANIFEST)
    const helper = useAnnotationHelper(vault)
    await helper.getCanvasAnnotations(O3859_CANVAS)
    const second = await helper.getCanvasAnnotations(O3859_CANVAS)
    expect(second.annotations).toHaveLength(325)
    expect(fetched.filter((url) => url === PAGE('translations'))).toHaveLength(1)
    expect(fetched.filter((url) => url === PAGE('signs'))).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[1]).toContain(PAGE('translations'))
  })

  it('returns nothing when every page fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { vault } = createTestVault({ [O3859_MANIFEST]: FIXTURES[O3859_MANIFEST]! })
    await vault.loadManifestObject(O3859_MANIFEST)
    const result = await useAnnotationHelper(vault).getCanvasAnnotations(O3859_CANVAS)
    expect(result).toEqual({ annotations: [], externalPageIds: [] })
  })
})

describe('getCanvasAnnotations while the same pages are still loading', () => {
  // two viewers of one manifest share the vault, so a second load can start mid-fetch
  it('gives both of two concurrent calls every annotation, fetching each page once', async () => {
    const fetched: string[] = []
    const vault = new Vault({
      customFetcher: async (url: string) => {
        fetched.push(url)
        await new Promise((resolve) => setTimeout(resolve, 20))
        return readFixture(FIXTURES[url]!)
      }
    })
    await vault.loadManifestObject(O3859_MANIFEST)
    const helper = useAnnotationHelper(vault)
    const [first, second] = await Promise.all([
      helper.getCanvasAnnotations(O3859_CANVAS),
      helper.getCanvasAnnotations(O3859_CANVAS)
    ])
    expect(first.annotations).toHaveLength(326)
    expect(second.annotations).toHaveLength(326)
    expect(fetched.filter((url) => url === PAGE('signs'))).toHaveLength(1)
  })
})

describe('manifest-level annotation pages (synthetic manifest)', () => {
  const load = async () => {
    const { vault, fetched } = createTestVault()
    await vault.loadManifestObject(SYNTHETIC_MANIFEST)
    return { helper: useAnnotationHelper(vault), fetched }
  }

  it('getManifestAnnotations returns manifest-level annotations unfiltered, without fetching', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { helper, fetched } = await load()
    const result = await helper.getManifestAnnotations(SYNTHETIC_MANIFEST)
    expect(result.annotations.map((a) => a.id)).toEqual([
      syntheticId('annotation/manifest-page-c1'),
      syntheticId('annotation/manifest-page-c2'),
      syntheticId('annotation/manifest-page-manifest')
    ])
    expect(result.externalPageIds).toEqual([])
    expect(fetched).toEqual([SYNTHETIC_MANIFEST])
    expect(warn).not.toHaveBeenCalled()
  })

  it('filterAnnotationsByTarget keeps the annotations on one canvas', async () => {
    const { helper } = await load()
    const { annotations } = await helper.getManifestAnnotations(SYNTHETIC_MANIFEST)
    expect(
      helper.filterAnnotationsByTarget(annotations, syntheticId('canvas/c1')).map((a) => a.id)
    ).toEqual([syntheticId('annotation/manifest-page-c1')])
  })

  it('getCanvasAnnotations does not include manifest-level annotations', async () => {
    const { helper } = await load()
    const result = await helper.getCanvasAnnotations(syntheticId('canvas/c1'))
    expect(result.annotations.map((a) => a.id)).toEqual([
      syntheticId('annotation/c1-canvas-page')
    ])
  })
})
