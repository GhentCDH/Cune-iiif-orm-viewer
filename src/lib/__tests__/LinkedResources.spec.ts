import { describe, expect, it } from 'vitest'
import {
  cookbookManifest,
  createTestVault,
  O3859_CANVAS,
  O3859_MANIFEST
} from '@/__tests__/createTestVault.ts'
import {
  getLinkedResources,
  getResourceLinks,
  hasRightsInformation,
  lastPathSegment
} from '@/lib/DescriptiveProperties.ts'
import { useCanvasHelper } from '@/lib/useCanvasHelper.ts'

const O3859 = 'https://iiif.ghentcdh.ugent.be/iiif/manifests/cune-iiif-orm:sde:O.3859'
const SEE_ALSO_PROFILE = 'https://iiif.io/api/presentation/3/seeAlso.json'

const load = async (url: string) => {
  const { vault } = createTestVault()
  const manifest = await vault.loadManifestObject(url)
  if (!manifest) throw new Error(`no manifest ${url}`)
  const canvas = vault.getObject(manifest.items[0]!.id)
  return { vault, manifest, canvas }
}

describe('getLinkedResources', () => {
  it('reads rendering with label and format (0046)', async () => {
    const { manifest, canvas } = await load(cookbookManifest('0046-rendering'))
    expect(getLinkedResources([manifest, canvas], 'rendering', 'en')).toEqual([
      {
        id: 'https://fixtures.iiif.io/other/UCLA/kabuki_ezukushi_rtl.pdf',
        label: 'PDF version',
        format: 'application/pdf'
      }
    ])
    expect(getLinkedResources([manifest, canvas], 'seeAlso', 'en')).toEqual([])
  })

  it('reads seeAlso with its profile (0053)', async () => {
    const { manifest, canvas } = await load(cookbookManifest('0053-seeAlso'))
    expect(getLinkedResources([manifest, canvas], 'seeAlso', 'en')).toEqual([
      {
        id: 'https://fixtures.iiif.io/other/UCLA/ezukushi_mods.xml',
        label: 'MODS metadata',
        format: 'text/xml',
        profile: 'http://www.loc.gov/mods/v3'
      }
    ])
  })

  it('reads the Cune-iiif-orm data sets (O.3859)', async () => {
    const { manifest, canvas } = await load(O3859_MANIFEST)
    const links = getLinkedResources([manifest, canvas], 'seeAlso', 'en')
    expect(links.map((link) => link.label)).toEqual([
      'Metadata',
      'Transliteration (ATF)',
      'Translation'
    ])
    expect(links[0]).toEqual({
      id: `${O3859}/data/O.3859-data.json`,
      label: 'Metadata',
      format: 'application/json',
      profile: SEE_ALSO_PROFILE
    })
  })

  it('lists manifest links before canvas links, once each, and skips missing resources', () => {
    const manifest = {
      seeAlso: [
        { id: 'https://x/a', type: 'Dataset', label: { en: ['A'] } },
        { id: 'javascript:alert(1)', type: 'Dataset', label: { en: ['Evil'] } }
      ]
    }
    const canvas = {
      seeAlso: [
        { id: 'https://x/b', type: 'Dataset' },
        { id: 'https://x/a', type: 'Dataset', label: { en: ['A again'] } }
      ]
    }
    expect(getLinkedResources([manifest, null, canvas], 'seeAlso', 'en')).toEqual([
      { id: 'https://x/a', label: 'A' },
      { id: 'https://x/b', label: 'https://x/b' }
    ])
  })
})

describe('getResourceLinks', () => {
  it('links every layer image of a Cune-iiif-orm canvas (O.3859)', async () => {
    const { vault } = await load(O3859_MANIFEST)
    const images = useCanvasHelper(vault)
      .getAllImages(O3859_CANVAS)
      .map((id) => vault.getObject(id))
    const links = getResourceLinks(images, 'en')
    expect(links).toHaveLength(11)
    expect(links[0]?.id).toMatch(/O\.3859_Color00\/full\/full\/0\/default\.jpg$/)
    expect(links[0]?.label).not.toBe(links[0]?.id)
    expect(links[0]?.format).toBe('image/jpeg')
  })

  it('labels an unlabelled resource with the fallback, and drops non-http(s) ids', () => {
    const pages = [
      { id: 'https://x/annotations/signs.json', label: { en: ['Signs'] } },
      { id: 'https://x/annotations/page/' },
      { id: 'vault://abc' },
      null
    ]
    expect(getResourceLinks(pages, 'en', lastPathSegment)).toEqual([
      { id: 'https://x/annotations/signs.json', label: 'Signs' },
      { id: 'https://x/annotations/page/', label: 'page' }
    ])
  })

  it('passes the position among the kept links to the fallback', () => {
    const images = [
      { id: 'data:x' },
      { id: 'https://x/1.jpg' },
      { id: 'https://x/2.jpg', label: { en: ['Two'] } },
      { id: 'https://x/3.jpg' }
    ]
    expect(
      getResourceLinks(images, 'en', (_id, index) => `Image ${index + 1}`).map((link) => link.label)
    ).toEqual(['Image 1', 'Two', 'Image 3'])
  })

  it('does not filter by language', () => {
    const images = [{ id: 'https://x/fr.jpg', language: ['fr'] }, { id: 'https://x/none.jpg' }]
    expect(getResourceLinks(images, 'en').map((link) => link.id)).toEqual([
      'https://x/fr.jpg',
      'https://x/none.jpg'
    ])
  })
})

describe('lastPathSegment', () => {
  it('returns the last non-empty part of the path, or the host', () => {
    expect(lastPathSegment('https://x/a/b.json')).toBe('b.json')
    expect(lastPathSegment('https://x/a/page/')).toBe('page')
    expect(lastPathSegment('https://x/a/b.json?x=1#y')).toBe('b.json')
    expect(lastPathSegment('https://x.org/')).toBe('x.org')
    expect(lastPathSegment('not a url')).toBe('not a url')
  })
})

describe('hasRightsInformation', () => {
  it('is true when the manifest or canvas has requiredStatement or rights', async () => {
    const rights = await load(cookbookManifest('0008-rights'))
    expect(hasRightsInformation([rights.manifest, rights.canvas], 'en')).toBe(true)
    expect(
      hasRightsInformation([null, { rights: 'http://rightsstatements.org/vocab/InC/1.0/' }], 'en')
    ).toBe(true)

    const rendering = await load(cookbookManifest('0046-rendering'))
    expect(hasRightsInformation([rendering.manifest, rendering.canvas], 'en')).toBe(false)
    expect(hasRightsInformation([null], 'en')).toBe(false)
  })
})
