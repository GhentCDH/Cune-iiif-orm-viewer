import { describe, expect, it } from 'vitest'
import { cookbookManifest, createTestVault, O3859_MANIFEST } from '@/__tests__/createTestVault.ts'
import {
  getDescriptiveProperties,
  hasDescriptiveProperties,
  rightsLink
} from '@/lib/DescriptiveProperties.ts'

const loadManifest = async (url: string) => {
  const { vault } = createTestVault()
  const manifest = await vault.loadManifestObject(url)
  if (!manifest) throw new Error(`no manifest ${url}`)
  return { vault, manifest }
}

const load = async (recipe: string, language = 'en') => {
  const { manifest } = await loadManifest(cookbookManifest(recipe))
  return getDescriptiveProperties(manifest, language)
}

describe('getDescriptiveProperties', () => {
  it('reads label, summary, requiredStatement and rights (0008)', async () => {
    const properties = await load('0008-rights')
    expect(properties.label).toBe('Picture of Göttingen taken during the 2019 IIIF Conference')
    expect(properties.summary).toEqual([
      '<p>Picture taken by the <a href="https://github.com/glenrobson">IIIF Technical Coordinator</a></p>'
    ])
    expect(properties.requiredStatement?.label).toBe('Attribution')
    expect(properties.requiredStatement?.values).toHaveLength(1)
    expect(properties.requiredStatement?.values[0]).toMatch(/^<span>Glen Robson/)
    expect(properties.rights).toBe('http://creativecommons.org/licenses/by-sa/3.0/')
    expect(properties.metadata).toEqual([])
    expect(properties.provider).toEqual([])
    expect(properties.homepage).toEqual([])
  })

  it('reads homepage links and a label in the "none" language (0047)', async () => {
    const properties = await load('0047-homepage')
    expect(properties.label).toBe('Laocöon')
    expect(properties.homepage).toEqual([
      {
        id: 'https://www.getty.edu/art/collection/object/103RQQ',
        label: 'Home page at the Getty Museum Collection',
        format: 'text/html'
      }
    ])
  })

  it('picks the viewer language, and shows "none" values (0006)', async () => {
    const en = await load('0006-text-language', 'en')
    expect(en.label).toBe("Whistler's Mother")
    expect(en.requiredStatement).toEqual({
      label: 'Held By',
      values: ["Musée d'Orsay, Paris, France"]
    })
    expect(en.metadata.map((entry) => entry.label)).toEqual(['Creator', 'Subject'])
    expect(en.metadata[0]?.values).toEqual(['Whistler, James Abbott McNeill'])

    const fr = await load('0006-text-language', 'fr')
    expect(fr.label).toBe('La Mère de Whistler')
    expect(fr.requiredStatement?.label).toBe('Détenu par')
    expect(fr.metadata.map((entry) => entry.label)).toEqual(['Auteur', 'Sujet'])
  })

  it('reads the provider with its homepage and logo (0234)', async () => {
    const properties = await load('0234-provider')
    expect(properties.provider).toEqual([
      {
        id: 'https://id.loc.gov/authorities/n79055331',
        label: 'UCLA Library',
        homepage: [
          {
            id: 'https://digital.library.ucla.edu/',
            label: 'UCLA Library Digital Collections',
            format: 'text/html'
          }
        ],
        logo: 'https://iiif.library.ucla.edu/iiif/2/UCLA-Library-Logo-double-line-2/full/max/0/default.png'
      }
    ])
  })

  it('reads manifest and canvas metadata (0029)', async () => {
    const { vault, manifest } = await loadManifest(cookbookManifest('0029-metadata-anywhere'))
    expect(getDescriptiveProperties(manifest, 'en').metadata).toHaveLength(4)

    const canvas = getDescriptiveProperties(vault.getObject(manifest.items[0]!.id), 'en')
    expect(canvas.label).toBe('Painting under natural light')
    expect(canvas.metadata.map((entry) => entry.label)).toEqual(['Description'])
    expect(hasDescriptiveProperties(canvas)).toBe(true)
  })

  it('finds no descriptive properties on a canvas that has none (0008)', async () => {
    const { vault, manifest } = await loadManifest(cookbookManifest('0008-rights'))
    const canvas = getDescriptiveProperties(vault.getObject(manifest.items[0]!.id), 'en')
    expect(canvas.label).toBe('')
    expect(hasDescriptiveProperties(canvas)).toBe(false)
  })

  it('keeps the Cune-iiif-orm metadata in order (O.3859)', async () => {
    const { manifest } = await loadManifest(O3859_MANIFEST)
    expect(getDescriptiveProperties(manifest, 'en').metadata.map((entry) => entry.label)).toEqual([
      'Period',
      'Languages',
      'Material',
      'Object Type',
      'Genres',
      'External ID',
      'Collection'
    ])
  })

  it('drops links and logos that are not http(s), and labels links by id when unlabelled', () => {
    const properties = getDescriptiveProperties(
      {
        homepage: [
          { id: 'javascript:alert(1)', type: 'Text', label: { en: ['Evil'] } },
          { id: 'https://ok.example/', type: 'Text' }
        ],
        provider: [
          {
            id: 'https://example.org/agent',
            type: 'Agent',
            label: { en: ['Agent'] },
            homepage: [{ id: 'data:text/html,x', type: 'Text', label: { en: ['Data'] } }],
            logo: [
              { id: 'data:image/png;base64,x', type: 'Image' },
              { id: 'https://a/1.png', type: 'Image' },
              { id: 'https://a/2.png', type: 'Image' }
            ]
          }
        ]
      },
      'en'
    )
    expect(properties.homepage).toEqual([
      { id: 'https://ok.example/', label: 'https://ok.example/' }
    ])
    expect(properties.provider[0]?.homepage).toEqual([])
    expect(properties.provider[0]?.logo).toBe('https://a/1.png')
  })

  it('chooses languages as IIIF Presentation 3 §4.4 says', () => {
    const summary = (value: Record<string, string[]>, language = 'en') =>
      getDescriptiveProperties({ summary: value }, language).summary
    expect(summary({ fr: ['a'], none: ['b'] })).toEqual(['b'])
    expect([['a'], ['c']]).toContainEqual(summary({ fr: ['a'], de: ['c'] }))
    expect(summary({ none: ['a', 'b'] })).toEqual(['a', 'b'])
    expect(summary({ 'en-GB': ['x'], fr: ['a'] })).toEqual(['x'])
  })

  it('shows homepage links in the viewer language and links without a language', () => {
    const homepage = [
      { id: 'https://x/nl', type: 'Text', label: { nl: ['NL'] }, language: ['nl'] },
      { id: 'https://x/en', type: 'Text', label: { en: ['EN'] }, language: ['en'] },
      { id: 'https://x/any', type: 'Text', label: { none: ['Any'] } }
    ]
    const ids = (language: string, links = homepage) =>
      getDescriptiveProperties({ homepage: links }, language).homepage.map((link) => link.id)
    expect(ids('en')).toEqual(['https://x/en', 'https://x/any'])
    expect(ids('de', homepage.slice(0, 2))).toEqual(['https://x/nl', 'https://x/en'])
  })

  it('returns empty properties for a missing resource', () => {
    const properties = getDescriptiveProperties(null, 'en')
    expect(properties).toEqual({
      label: '',
      summary: [],
      requiredStatement: null,
      rights: null,
      metadata: [],
      provider: [],
      homepage: []
    })
    expect(hasDescriptiveProperties(properties)).toBe(false)
  })
})

describe('rightsLink', () => {
  it('links Creative Commons and RightsStatements.org rights over https', () => {
    expect(rightsLink('http://creativecommons.org/licenses/by-sa/3.0/')).toBe(
      'https://creativecommons.org/licenses/by-sa/3.0/'
    )
    expect(rightsLink('http://rightsstatements.org/vocab/InC/1.0/')).toBe(
      'https://rightsstatements.org/vocab/InC/1.0/'
    )
  })

  it('keeps other http(s) rights and refuses anything else', () => {
    expect(rightsLink('https://example.org/r')).toBe('https://example.org/r')
    expect(rightsLink('http://example.org/r')).toBe('http://example.org/r')
    expect(rightsLink('urn:x')).toBeNull()
    expect(rightsLink('javascript:alert(1)')).toBeNull()
    expect(rightsLink(null)).toBeNull()
  })
})
