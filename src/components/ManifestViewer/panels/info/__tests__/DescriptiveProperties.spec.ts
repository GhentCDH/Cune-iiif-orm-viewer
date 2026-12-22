import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { cookbookManifest, createTestVault } from '@/__tests__/createTestVault.ts'
import {
  getDescriptiveProperties,
  type DescriptiveProperties as Properties
} from '@/lib/DescriptiveProperties.ts'
import DescriptiveProperties from '../DescriptiveProperties.vue'

const EMPTY: Properties = getDescriptiveProperties(null, 'en')

const fromRecipe = async (recipe: string) => {
  const { vault } = createTestVault()
  const manifest = await vault.loadManifestObject(cookbookManifest(recipe))
  return getDescriptiveProperties(manifest, 'en')
}

const render = (properties: Properties) => mount(DescriptiveProperties, { props: { properties } })

const terms = (wrapper: ReturnType<typeof render>) => wrapper.findAll('dt').map((dt) => dt.text())

describe('DescriptiveProperties', () => {
  it('renders summary, attribution and rights (0008)', async () => {
    const wrapper = render(await fromRecipe('0008-rights'))
    expect(
      wrapper
        .find('.descriptive-properties__summary a[href="https://github.com/glenrobson"]')
        .exists()
    ).toBe(true)
    expect(terms(wrapper)).toEqual(['Attribution', 'Rights'])
    expect(
      wrapper.find('img[src="https://licensebuttons.net/l/by-sa/3.0/88x31.png"]').exists()
    ).toBe(true)
    const rights = wrapper.find('a[href="https://creativecommons.org/licenses/by-sa/3.0/"]')
    expect(rights.text()).toBe('http://creativecommons.org/licenses/by-sa/3.0/')
    expect(rights.attributes('target')).toBe('_blank')
  })

  it('renders the provider with its logo and homepage (0234)', async () => {
    const wrapper = render(await fromRecipe('0234-provider'))
    expect(terms(wrapper)).toEqual(['Provider'])
    const logo = wrapper.find(
      'img[src="https://iiif.library.ucla.edu/iiif/2/UCLA-Library-Logo-double-line-2/full/max/0/default.png"]'
    )
    expect(logo.attributes('alt')).toBe('UCLA Library')
    expect(wrapper.text()).toContain('UCLA Library')
    expect(wrapper.find('a[href="https://digital.library.ucla.edu/"]').exists()).toBe(true)
  })

  it('renders metadata and homepage in order', () => {
    const wrapper = render({
      ...EMPTY,
      metadata: [
        { label: 'Creator', values: ['X'] },
        { label: 'Date', values: ['1800'] }
      ],
      homepage: [{ id: 'https://x/home', label: 'Home' }]
    })
    expect(terms(wrapper)).toEqual(['Creator', 'Date', 'Homepage'])
  })

  it('shows rights that are not an http(s) uri as text', () => {
    const wrapper = render({ ...EMPTY, rights: 'urn:x-rights:custom' })
    expect(terms(wrapper)).toEqual(['Rights'])
    expect(wrapper.find('dd').text()).toBe('urn:x-rights:custom')
    expect(wrapper.find('dd a').exists()).toBe(false)
  })

  it('sanitizes HTML in the summary', () => {
    const wrapper = render({
      ...EMPTY,
      summary: ['<p>ok<script>alert(1)</script><img src="https://x/y.png" onerror="alert(1)"></p>']
    })
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.find('img').attributes('onerror')).toBeUndefined()
  })

  it('renders nothing for empty properties', () => {
    const wrapper = render(EMPTY)
    expect(wrapper.find('.descriptive-properties__summary').exists()).toBe(false)
    expect(wrapper.findAll('dl > *')).toHaveLength(0)
  })
})
